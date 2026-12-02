import { Link, useLocation } from 'react-router-dom';
import { FileText, Ticket } from 'lucide-react';
import { TICKET_ROUTES, isTicketingOnly } from '@/app/ticketRoutes';
import { useAuth } from '@/features/authentication/hooks/useAuth';

/** Switch between the two systems of this site: Ticketing | Document Tracker (same on both sides). */
export function ModuleSwitch() {
  const { user } = useAuth();
  const inTicketing = useLocation().pathname.startsWith('/ticketing');
  if (isTicketingOnly(user?.role)) return null; // Technicians and Supervisors only use Ticketing
  const base = 'inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold';
  const active = `${base} bg-primary text-primary-foreground`;
  const idle = `${base} text-foreground hover:bg-muted`;
  return (
    <nav aria-label="Switch system" className="mb-4 inline-flex gap-1 rounded-xl border bg-card p-1">
      {inTicketing ? (
        <span aria-current="page" className={active}><Ticket className="h-4 w-4" />Ticketing</span>
      ) : (
        <Link to={TICKET_ROUTES.dashboard} className={idle}><Ticket className="h-4 w-4" />Ticketing</Link>
      )}
      {inTicketing ? (
        <Link to="/dashboard" className={idle}><FileText className="h-4 w-4" />Document Tracker</Link>
      ) : (
        <span aria-current="page" className={active}><FileText className="h-4 w-4" />Document Tracker</span>
      )}
    </nav>
  );
}
