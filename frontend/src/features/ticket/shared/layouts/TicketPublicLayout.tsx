import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ThemeSwitch } from '@/features/ticket/shared/components/ThemeSwitch'
import { useResolvedTheme, useThemePref } from '@/features/ticket/shared/lib/theme'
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
  const theme = useResolvedTheme()
  const { pref, setPref } = useThemePref()
  const isTrack = pathname.startsWith(TICKET_ROUTES.track)

  useEffect(() => {
    const previousTitle = document.title
    document.title = isTrack ? 'Track your request' : pathname === TICKET_ROUTES.borrowSlipForm ? 'ITSD Borrow Slip' : 'ICT/ITSD Service Request Form'
    return () => {
      document.title = previousTitle
    }
  }, [pathname, isTrack])

  return (
    <div className="ticket-scope" data-theme={theme} style={{ minHeight: '100vh' }}>
      <nav className="form-picker no-print" aria-label="Choose form">
        <div>
          <label htmlFor="form-select">Select form</label>
          <select id="form-select" value={isForm ? pathname : ''} onChange={(e) => navigate(e.target.value)}>
            {!isForm && <option value="" disabled>Select form…</option>}
            {FORMS.map((f) => (
              <option key={f.to} value={f.to}>{f.label}</option>
            ))}
          </select>
          <span className="picker-links">
            <NavLink to={TICKET_ROUTES.track} className={({ isActive }) => (isActive ? 'active' : '')}>Track request</NavLink>
            <Link to={TICKET_ROUTES.dashboard}>Staff portal</Link>
            <Link to="/dashboard">CityDocs DMS</Link>
          </span>
          <ThemeSwitch pref={pref} onChange={setPref} compact />
        </div>
      </nav>
      {isForm && <PhoneContact />}
      <Outlet />
    </div>
  )
}
