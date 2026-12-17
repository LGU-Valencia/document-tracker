import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { PhoneContact } from '@/features/ticket/shared/components/PhoneContact'
import { TICKET_ROUTES } from '@/app/ticketRoutes'
import '@/features/ticket/shared/styles/ticket.css'

const FORMS = [
  { to: TICKET_ROUTES.serviceRequestForm, label: 'Service Request Form' },
  { to: TICKET_ROUTES.borrowSlipForm, label: 'Borrow Slip' },
]

/**
 * Pages for requesters (no login): the two forms and the Track page.
 * They live in the same site as CityDocs DMS, under /ticketing.
 */
export function TicketPublicLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const isForm = FORMS.some((f) => f.to === pathname)
  const isTrack = pathname.startsWith(TICKET_ROUTES.track)

  useEffect(() => {
    const previousTitle = document.title
    document.title = isTrack ? 'Track your request' : pathname === TICKET_ROUTES.borrowSlipForm ? 'ITSD Borrow Slip' : 'ICT/ITSD Service Request Form'
    return () => {
      document.title = previousTitle
    }
  }, [pathname, isTrack])

  return (
    <div className="ticket-scope" style={{ minHeight: '100vh' }}>
      <nav className="form-picker no-print" aria-label="Primary navigation">
        <div className="picker-inner">
          <div className="picker-left">
            <label htmlFor="form-select">Select Form</label>
            <div className="picker-select-wrap">
              <select
                id="form-select"
                value={isForm ? pathname : ''}
                onChange={(e) => navigate(e.target.value)}
              >
                {!isForm && <option value="" disabled>Select form…</option>}
                {FORMS.map((f) => (
                  <option key={f.to} value={f.to}>{f.label}</option>
                ))}
              </select>
              <ChevronDown className="picker-select-icon" size={16} aria-hidden="true" />
            </div>
          </div>

          <div className="picker-right">
            <div className="picker-links">
              <NavLink to={TICKET_ROUTES.track} className={({ isActive }) => (isActive ? 'active' : '')}>
                Track Request
              </NavLink>
            </div>
          </div>
        </div>
      </nav>
      {isForm && <PhoneContact />}
      <div key={pathname} className="ui-page-enter">
        <Outlet />
      </div>
    </div>
  )
}
