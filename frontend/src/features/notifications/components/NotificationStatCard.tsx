import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface NotificationStatCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  accent?: 'slate' | 'brand' | 'indigo' | 'amber' | 'blue';
}

const ACCENT_STYLES: Record<NonNullable<NotificationStatCardProps['accent']>, string> = {
  slate: 'bg-slate-50 text-slate-700 border-slate-200',
  brand: 'bg-slate-50 text-slate-700 border-slate-200',
  indigo: 'bg-slate-50 text-slate-700 border-slate-200',
  amber: 'bg-slate-50 text-slate-700 border-slate-200',
  blue: 'bg-slate-50 text-slate-700 border-slate-200',
};

export function NotificationStatCard({
  label,
  value,
  icon,
  accent = 'slate',
}: NotificationStatCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center gap-3">
      <div
        className={cn(
          'w-10 h-10 rounded-md border flex items-center justify-center',
          ACCENT_STYLES[accent],
        )}
      >
        {icon}
      </div>
      <div>
        <p className="text-2xl font-semibold text-slate-900">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}