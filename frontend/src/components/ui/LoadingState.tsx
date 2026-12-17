import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LoadingStateProps {
  label?: string;
  className?: string;
  compact?: boolean;
}

/** Consistent inline loading indicator used across DMS and Ticketing screens. */
export function LoadingState({ label = 'Loading…', className, compact = false }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'ui-fade-in flex items-center justify-center gap-2 text-slate-500',
        compact ? 'py-6 text-xs' : 'py-12 text-sm',
        className
      )}
    >
      <Loader2 className="w-4 h-4 shrink-0 text-slate-400 animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
