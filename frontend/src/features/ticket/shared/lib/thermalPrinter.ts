import { qrMatrix } from '@/features/ticket/shared/lib/qr'
import { getJson, setJson } from '@/features/ticket/shared/lib/storage'
import { trackUrl } from '@/features/ticket/shared/lib/ticketPrint'
import type { StubInfo, StubWidth } from '@/features/ticket/shared/lib/ticketPrint'
import { TICKET_ROUTES } from '@/app/ticketRoutes'

/**
 * Direct Bluetooth printing to an ESC/POS thermal printer (58 mm / 80 mm).
 * Uses the browser's built-in Web Bluetooth API: no app, no server, no third-party service.
 * Works in Chrome / Edge on Android and desktop (HTTPS required). NOT available on iPhone/iPad or Firefox.
 * Supports Bluetooth LE printers (most cheap "58mm mini printers" such as MHT-P58, PT-210, GOOJPRT, Xprinter BLE).
 */

// Common BLE "serial" services used by thermal printers.
const SERVICES = [
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000fee7-0000-1000-8000-00805f9b34fb',
]

/* eslint-disable @typescript-eslint/no-explicit-any */
type Gatt = any
type Dev = any
type Chr = any

let device: Dev = null
let writer: Chr = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const subscribePrinter = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export const bluetoothSupported = (): boolean =>
  typeof navigator !== 'undefined' && !!(navigator as any).bluetooth && window.isSecureContext

export const printerName = (): string | null => (device && writer && device.gatt?.connected ? device.name || 'Bluetooth printer' : null)

async function findWriter(gatt: Gatt): Promise<Chr> {
  const services: any[] = await gatt.getPrimaryServices()
  for (const s of services) {
    const chars: any[] = await s.getCharacteristics()
    const c = chars.find((x) => x.properties.writeWithoutResponse || x.properties.write)
    if (c) return c
  }
  throw new Error('This printer has no writable Bluetooth channel. Make sure it is a Bluetooth LE thermal printer.')
}

async function openGatt(dev: Dev): Promise<void> {
  const gatt: Gatt = await dev.gatt.connect()
  writer = await findWriter(gatt)
  emit()
}

/** Must be called from a click. Opens the browser's own device picker. */
export async function connectPrinter(): Promise<string> {
  if (!bluetoothSupported()) throw new Error('Bluetooth printing is not supported in this browser. Use Chrome on Android, or the normal Print dialog.')
  try {
    device = await (navigator as any).bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES })
  } catch (e) {
    if ((e as Error).name === 'NotFoundError') throw new Error('') // user closed the picker
    throw e
  }
  device.addEventListener('gattserverdisconnected', () => { writer = null; emit() })
  await openGatt(device)
  return device.name || 'Bluetooth printer'
}

export function disconnectPrinter(): void {
  try { device?.gatt?.disconnect() } catch { /* ignore */ }
  writer = null
  emit()
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** `sent` is true when part of the ticket already reached the printer (so do not print it again elsewhere). */
export class PrintError extends Error {
  sent: boolean
  constructor(message: string, sent: boolean) {
    super(message)
    this.sent = sent
  }
}

async function send(bytes: Uint8Array, slow = false): Promise<void> {
  if (!device) throw new PrintError('No printer connected.', false)
  if (!writer || !device.gatt?.connected) {
    try { await openGatt(device) } catch (e) {
      console.error('Printer reconnect failed:', e)
      throw new PrintError('Could not reach the printer. Make sure it is on and nearby.', false)
    }
  }
  let size = slow ? 20 : 100
  let sent = 0
  for (let i = 0; i < bytes.length; ) {
    let chunk = bytes.slice(i, i + size)
    let ok = false
    for (let attempt = 0; attempt < 4 && !ok; attempt++) {
      try {
        // Acknowledged writes give the printer a chance to keep up; fall back to unacknowledged ones.
        if (writer.properties.write) await writer.writeValueWithResponse(chunk)
        else await writer.writeValueWithoutResponse(chunk)
        ok = true
      } catch (e) {
        console.warn('Printer write failed (attempt ' + (attempt + 1) + '):', e)
        size = 20 // some printers only accept 20-byte packets
        await sleep(80 * (attempt + 1))
        if (!device.gatt?.connected) { try { await openGatt(device) } catch { /* retry */ } }
        chunk = bytes.slice(i, i + size)
      }
    }
    if (!ok) throw new PrintError('Lost connection to the printer. Move closer, check that it is on, then try again.', sent > 0)
    i += chunk.length
    sent += chunk.length
    await sleep(slow ? 45 : size > 20 ? 25 : 12)
  }
}

/* ---------------------------- QR mode setting ---------------------------- */

/** printer = the printer's own QR command (tiny, most reliable); image = bit-image (slow); off = text only. */
export type QrMode = 'printer' | 'image' | 'off'
const QR_KEY = 'itsd-qr-mode'
export const getQrMode = (): QrMode => {
  const v = getJson<string>(QR_KEY)
  return v === 'image' || v === 'off' ? v : 'printer'
}
export const setQrMode = (m: QrMode) => setJson(QR_KEY, m)

/* ---------------------------- ESC/POS ticket ---------------------------- */

const ascii = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?')

function wrap(text: string, cols: number): string[] {
  const out: string[] = []
  let line = ''
  for (const word of ascii(text).split(/\s+/).filter(Boolean)) {
    let w = word
    while (w.length > cols) { // very long word
      if (line) { out.push(line); line = '' }
      out.push(w.slice(0, cols))
      w = w.slice(cols)
    }
    if (!line) line = w
    else if ((line + ' ' + w).length <= cols) line += ' ' + w
    else { out.push(line); line = w }
  }
  if (line) out.push(line)
  return out
}

class Buf {
  private a: number[] = []
  raw(...b: number[]) { this.a.push(...b); return this }
  init() { return this.raw(0x1b, 0x40) }
  align(n: 0 | 1 | 2) { return this.raw(0x1b, 0x61, n) }
  bold(on: boolean) { return this.raw(0x1b, 0x45, on ? 1 : 0) }
  size(n: number) { return this.raw(0x1d, 0x21, n) } // 0x00 normal, 0x11 double w+h
  feed(n: number) { return this.raw(0x1b, 0x64, n) }
  text(s: string) { for (const ch of ascii(s)) this.a.push(ch.charCodeAt(0)); return this.raw(0x0a) }
  rule(cols: number) { return this.text('-'.repeat(cols)) }
  /**
   * Image using the classic ESC * bit-image command (24-dot double density), which almost every
   * thermal printer understands. Newer raster commands (GS v 0) print as garbage text on cheap printers.
   */
  bitmap(rows: boolean[][], dotsWide: number) {
    this.raw(0x1b, 0x33, 24) // line spacing = 24 dots so the bands touch
    for (let y0 = 0; y0 < rows.length; y0 += 24) {
      this.raw(0x1b, 0x2a, 33, dotsWide & 255, dotsWide >> 8)
      for (let x = 0; x < dotsWide; x++) {
        for (let k = 0; k < 3; k++) {
          let byte = 0
          for (let bit = 0; bit < 8; bit++) {
            const r = rows[y0 + k * 8 + bit]
            if (r && r[x]) byte |= 0x80 >> bit
          }
          this.a.push(byte)
        }
      }
      this.raw(0x0a)
    }
    return this.raw(0x1b, 0x32) // back to default line spacing
  }
  /** Image using the newer GS v 0 raster command (only for the Test print sheet). */
  raster(rows: boolean[][], dotsWide: number) {
    const rowBytes = dotsWide / 8
    for (let y0 = 0; y0 < rows.length; y0 += 24) {
      const band = rows.slice(y0, y0 + 24)
      this.raw(0x1d, 0x76, 0x30, 0x00, rowBytes & 255, rowBytes >> 8, band.length & 255, band.length >> 8)
      for (const r of band) {
        for (let x = 0; x < dotsWide; x += 8) {
          let byte = 0
          for (let k = 0; k < 8; k++) if (r[x + k]) byte |= 0x80 >> k
          this.a.push(byte)
        }
      }
    }
    return this
  }
  /** The printer's built-in QR code (ESC/POS GS ( k). Only ~60 bytes, so nothing can get lost over Bluetooth. */
  nativeQr(text: string, moduleSize: number) {
    const data = Array.from(ascii(text)).map((c) => c.charCodeAt(0))
    const len = data.length + 3
    this.raw(0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00) // model 2
    this.raw(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, moduleSize) // module size
    this.raw(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31) // error correction M
    this.raw(0x1d, 0x28, 0x6b, len & 255, len >> 8, 0x31, 0x50, 0x30, ...data) // store data
    this.raw(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30) // print
    return this
  }
  bytes() { return new Uint8Array(this.a) }
}

function qrRows(text: string, dots: number, fraction = 0.6): boolean[][] {
  const m = qrMatrix(text)
  const quiet = 2
  const n = m.length + quiet * 2
  const scale = Math.max(2, Math.floor((dots * fraction) / n))
  const side = n * scale
  const left = Math.floor((dots - side) / 2)
  const rows: boolean[][] = []
  for (let y = 0; y < side; y++) {
    const row = new Array<boolean>(dots).fill(false)
    const my = Math.floor(y / scale) - quiet
    if (my >= 0 && my < m.length) {
      for (let x = 0; x < side; x++) {
        const mx = Math.floor(x / scale) - quiet
        if (mx >= 0 && mx < m.length && m[my][mx]) row[left + x] = true
      }
    }
    rows.push(row)
  }
  return rows
}

export function buildTicketBytes(info: StubInfo, width: StubWidth, qr: QrMode = 'printer'): Uint8Array {
  const dots = width === '80' ? 576 : 384
  const cols = width === '80' ? 48 : 32
  const d = new Date()
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const h12 = d.getHours() % 12 || 12
  const printed = `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} ${h12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`
  const b = new Buf().init()

  b.align(1).bold(true).text('CITY GOVERNMENT OF VALENCIA').bold(false)
  wrap('Information Technology Services Division', cols).forEach((l) => b.text(l))
  b.rule(cols)
  b.bold(true).text(info.kind === 'borrow-slip' ? 'BORROW REQUEST' : 'SERVICE REQUEST').bold(false)
  b.text('TICKET NO.')
  // Double width + height if the number fits on one line, otherwise double height only.
  const fits = info.ref.length <= Math.floor(cols / 2)
  b.size(fits ? 0x11 : 0x01).bold(true)
  wrap(info.ref, fits ? Math.floor(cols / 2) : cols).forEach((l) => b.text(l))
  b.size(0x00).bold(false)
  b.feed(1)
  if (qr === 'printer') {
    b.align(1)
    b.nativeQr(trackUrl(info.ref), width === '80' ? 8 : 6)
    b.raw(0x0a)
  } else if (qr === 'image') {
    b.align(0)
    b.bitmap(qrRows(trackUrl(info.ref), dots), dots)
  }
  b.align(1)
  if (qr !== 'off') b.text('SCAN TO TRACK YOUR REQUEST')
  b.rule(cols)

  b.align(0)
  if (info.name) wrap('Name: ' + info.name, cols).forEach((l) => b.text(l))
  if (info.office) wrap('Office: ' + info.office, cols).forEach((l) => b.text(l))
  wrap('Printed: ' + printed, cols).forEach((l) => b.text(l))
  b.rule(cols)

  b.align(1)
  wrap('Keep this ticket. Scan the QR code or visit ' + window.location.host + TICKET_ROUTES.track, cols).forEach((l) => b.text(l))
  b.text('ITSD hotline: 0912 196 6207')
  b.feed(4)
  b.raw(0x1d, 0x56, 0x42, 0x00) // partial cut (ignored by printers without a cutter)
  return b.bytes()
}

export async function printTicketBluetooth(info: StubInfo, width: StubWidth): Promise<void> {
  const qr = getQrMode()
  await send(buildTicketBytes(info, width, qr), qr === 'image')
}

/**
 * Short test sheet with the three ways of printing a QR code, so we can see which one this printer understands.
 * A = printer's own QR command, B = image (ESC *), C = image (GS v 0), D = narrow image (ESC *). Uses very little paper.
 */
export async function printTestSheet(width: StubWidth): Promise<void> {
  const dots = width === '80' ? 576 : 384
  const url = trackUrl('TEST')
  const rows = qrRows(url, dots, 0.35)

  const a = new Buf().init().align(1).bold(true).text('TEST A: PRINTER QR').bold(false)
  a.nativeQr(url, width === '80' ? 6 : 4).raw(0x0a).feed(1)
  await send(a.bytes())

  const b = new Buf().init().align(1).bold(true).text('TEST B: IMAGE (ESC *)').bold(false).align(0)
  b.bitmap(rows, dots).align(1).feed(1)
  await send(b.bytes(), true)

  const c = new Buf().init().align(1).bold(true).text('TEST C: IMAGE (GS v 0)').bold(false).align(0)
  c.raster(rows, dots).align(1).feed(1)
  await send(c.bytes(), true)

  // D: same ESC * image but narrower than 256 dots, for printers that only read the low byte of the width.
  const narrow = 240
  const d = new Buf().init().align(1).bold(true).text('TEST D: NARROW IMAGE').bold(false).align(1)
  d.bitmap(qrRows(url, narrow, 0.85), narrow).align(1).feed(1)
  await send(d.bytes(), true)

  const end = new Buf().init().align(1).text('Which one scans? A, B, C or D').feed(4)
  await send(end.bytes())
}
