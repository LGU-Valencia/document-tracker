import { Link, useLocation } from 'react-router-dom';
import { FileText, Ticket } from 'lucide-react';
import { TICKET_ROUTES, isTicketingOnly } from '@/app/ticketRoutes';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { cn } from '@/lib/utils';

/** Switch between the two systems of this site: Ticketing | Document Tracker (same on both sides). */
export function ModuleSwitch() {
  const { user } = useAuth();
  const path = useLocation().pathname;
  const inTicketing = path.startsWith('/ticketing');
  if (isTicketingOnly(user?.role)) return null; // Technicians and Supervisors only use Ticketing
  const base = 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold';
  const active = `${base} border border-slate-300 bg-white text-slate-900 shadow-sm`;
  const idle = `${base} border border-transparent text-slate-500 hover:text-slate-900`;
  return (
    <nav aria-label="Switch system" className="hidden md:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5">
      {inTicketing ? (
        <span aria-current="page" className={active}><Ticket className="h-3.5 w-3.5" />Ticketing</span>
      ) : (
        <Link to={TICKET_ROUTES.dashboard} className={idle}><Ticket className="h-3.5 w-3.5" />Ticketing</Link>
      )}
      {inTicketing ? (
        <Link to="/dashboard" className={idle}><FileText className="h-3.5 w-3.5" />Document Tracker</Link>
      ) : (
        <span aria-current="page" className={active}><FileText className="h-3.5 w-3.5" />Document Tracker</span>
      )}
    </nav>
  );
}
