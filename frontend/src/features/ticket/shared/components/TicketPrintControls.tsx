import { useEffect, useState } from 'react'
import { getStubWidth, printTicket, setStubWidth } from '@/features/ticket/shared/lib/ticketPrint'
import type { StubInfo, StubWidth } from '@/features/ticket/shared/lib/ticketPrint'
import type { QrMode } from '@/features/ticket/shared/lib/thermalPrinter'
import { PrintError, bluetoothSupported, connectPrinter, disconnectPrinter, getQrMode, printTestSheet, printerName, setQrMode, printTicketBluetooth, subscribePrinter } from '@/features/ticket/shared/lib/thermalPrinter'
import { Icon } from '@/features/ticket/shared/components/Icon'

/**
 * Print button (thermal ticket with QR code), paper size and a Bluetooth printer connection.
 * Connected: "Print ticket" goes straight to the thermal printer. Not connected: the normal browser print dialog opens.
 * Used on the Service Request Form and the Borrow Slip pages after the requester submitted.
 */
export function TicketPrintControls({ info }: { info: StubInfo }) {
  const [width, setWidth] = useState<StubWidth>(getStubWidth)
  const [qr, setQr] = useState<QrMode>(getQrMode)
  const [name, setName] = useState<string | null>(printerName)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const supported = bluetoothSupported()

  useEffect(() => subscribePrinter(() => setName(printerName())), [])

  const toggleConnection = async () => {
    setMsg('')
    if (name) { disconnectPrinter(); return }
    setBusy(true)
    try { await connectPrinter() } catch (e) {
      console.error('Printer connect failed:', e)
      const m = (e as Error).message || ''
      setMsg(m.length > 0 && m.length <= 140 ? m : 'Could not connect to the printer. Turn it on, keep it close, then try again.')
    } finally { setBusy(false) }
  }

  const print = async () => {
    setMsg('')
    if (!name) { printTicket(info); return }
    setBusy(true)
    try {
      await printTicketBluetooth(info, width)
    } catch (e) {
      console.error('Bluetooth print failed:', e)
      if (e instanceof PrintError && e.sent) {
        setMsg('Printing was interrupted. Check the paper and connection, then tap Print ticket again.')
      } else {
        setMsg('Could not print by Bluetooth. Opening the normal print dialog instead.')
        printTicket(info)
      }
    } finally { setBusy(false) }
  }

  const test = async () => {
    setMsg('')
    setBusy(true)
    try { await printTestSheet(width) } catch (e) {
      console.error('Test print failed:', e)
      setMsg('Test print failed. Check that the printer is on and connected.')
    } finally { setBusy(false) }
  }

  return (
    <span className="admin-print">
      <select
        aria-label="Paper size"
        value={width}
        onChange={(e) => {
          const w: StubWidth = e.target.value === '80' ? '80' : '58'
          setWidth(w)
          setStubWidth(w)
        }}
      >
        <option value="58">58 mm</option>
        <option value="80">80 mm</option>
      </select>
      {supported && (
        <select
          aria-label="QR code mode for the Bluetooth printer"
          title="If the QR code does not print correctly, try another mode"
          value={qr}
          onChange={(e) => {
            const m = e.target.value as QrMode
            setQr(m)
            setQrMode(m)
          }}
        >
          <option value="printer">QR: Printer</option>
          <option value="image">QR: Image</option>
          <option value="off">QR: None</option>
        </select>
      )}
      <button
        type="button"
        className={`btn secondary btn-sm printer-btn${name ? ' on' : ''}`}
        onClick={toggleConnection}
        disabled={busy || !supported}
        title={!supported ? 'Bluetooth printing needs Chrome on Android (HTTPS). Use Print ticket for the normal print dialog.' : name ? `Connected to ${name}. Tap to disconnect.` : 'Connect a Bluetooth thermal printer'}
        aria-label={name ? `Printer connected: ${name}. Tap to disconnect` : 'Connect Bluetooth printer'}
      >
        <Icon name="printer" size={15} />
        <span className="printer-state">{name ? name : supported ? 'Connect' : 'N/A'}</span>
      </button>
      {name && <button type="button" className="btn secondary btn-sm" onClick={test} disabled={busy} title="Prints 4 small QR samples to find which one works on this printer">Test</button>}
      <button type="button" className="btn secondary btn-sm" onClick={print} disabled={busy}>{busy ? 'Printing…' : 'Print ticket'}</button>
      {msg && <small className="printer-msg" role="alert">{msg}</small>}
    </span>
  )
}
