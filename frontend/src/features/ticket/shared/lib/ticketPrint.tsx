import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { getJson, setJson } from '@/features/ticket/shared/lib/storage'
import { qrMatrix } from '@/features/ticket/shared/lib/qr'
import { TICKET_ROUTES, trackPath } from '@/app/ticketRoutes'

export interface StubInfo {
  ref: string
  kind: 'service-request' | 'borrow-slip'
  name?: string | null
  office?: string | null
}
export type StubWidth = '58' | '80'

const WIDTH_KEY = 'itsd-stub-width'

export const getStubWidth = (): StubWidth => (getJson<string>(WIDTH_KEY) === '80' ? '80' : '58')
export const setStubWidth = (w: StubWidth) => setJson(WIDTH_KEY, w)

/** The link the QR code opens: this site's Track page for one request. */
export const trackUrl = (ref: string) => `${window.location.origin}${trackPath(ref)}`

function QrSvg({ text }: { text: string }) {
  const m = qrMatrix(text)
  const quiet = 3
  const size = m.length + quiet * 2
  let d = ''
  m.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) d += `M${x + quiet},${y + quiet}h1v1h-1z`
    }),
  )
  return (
    <svg className="ts-qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label="QR code to track this request">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  )
}

/** Black-and-white ticket for 58 mm / 80 mm thermal (heat) paper. */
function TicketStub({ info, width }: { info: StubInfo; width: StubWidth }) {
  const printed = new Date().toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  return (
    <div className={`ticket-stub w${width}`}>
      <div className="ts-org">CITY GOVERNMENT OF VALENCIA</div>
      <div className="ts-sub">Information Technology Services Division</div>
      <div className="ts-rule" />
      <div className="ts-kind">{info.kind === 'borrow-slip' ? 'Borrow Request' : 'Service Request'}</div>
      <div className="ts-label">TICKET NO.</div>
      <div className="ts-no">{info.ref}</div>
      <QrSvg text={trackUrl(info.ref)} />
      <div className="ts-scan">SCAN TO TRACK YOUR REQUEST</div>
      <div className="ts-rule" />
      {info.name && <div className="ts-line"><b>Name:</b> {info.name}</div>}
      {info.office && <div className="ts-line"><b>Office:</b> {info.office}</div>}
      <div className="ts-line"><b>Printed:</b> {printed}</div>
      <div className="ts-rule" />
      <div className="ts-foot">Keep this ticket. Scan the QR code or visit {window.location.host}{TICKET_ROUTES.track}</div>
      <div className="ts-foot">ITSD hotline: 0912 196 6207</div>
    </div>
  )
}

let host: HTMLDivElement | null = null
let root: Root | null = null

/** Opens the browser print dialog with only the ticket on the page. Choose the thermal printer there. */
export function printTicket(info: StubInfo): void {
  if (!host || !root) {
    host = document.createElement('div')
    host.className = 'stub-root'
    document.body.appendChild(host)
    root = createRoot(host)
  }
  root.render(<TicketStub info={info} width={getStubWidth()} />)

  const html = document.documentElement
  const done = () => {
    html.classList.remove('print-stub')
    window.removeEventListener('afterprint', done)
  }
  window.addEventListener('afterprint', done)
  html.classList.add('print-stub')
  // Give React a moment to draw the ticket before the dialog opens.
  window.setTimeout(() => window.print(), 200)
}
