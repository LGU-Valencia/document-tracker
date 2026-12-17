import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null | undefined;
  /** Pin the column to the right edge so row actions stay visible while the table scrolls horizontally. */
  stickyRight?: boolean;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyState?: ReactNode;
  className?: string;
  rowClassName?: (row: T) => string;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  compact?: boolean;
}

export function Table<T>({
  columns,
  data,
  keyExtractor,
  onRowClick,
  emptyState,
  className,
  rowClassName,
  sortKey,
  sortDirection,
  onSort,
  compact = false,
}: TableProps<T>) {
  const cellPadding = compact ? 'px-3 py-2' : 'px-4 py-3';
  const headPadding = compact ? 'px-3 py-2' : 'px-4 py-3';
  const hasSticky = columns.some(col => col.stickyRight);
  return (
    <div className={cn('ui-scroll-x max-w-full overflow-x-auto border border-slate-200 rounded-lg bg-white', className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50/80 border-b border-slate-200">
            {columns.map(col => (
              <th
                key={col.key}
                style={{ width: col.width }}
                className={cn(
                  headPadding,
                  'text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500',
                  col.align === 'center' && 'text-center',
                  col.align === 'right' && 'text-right',
                  !col.align && 'text-left',
                  col.sortable && onSort && 'cursor-pointer select-none transition-colors duration-150 hover:text-slate-700',
                  col.stickyRight &&
                    cn('sticky right-0 z-10 bg-slate-50', hasSticky && col.key === columns[columns.length - 1]?.key && 'shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.12)]')
                )}
                onClick={col.sortable && onSort ? () => onSort(col.key) : undefined}
              >
                <span className="inline-flex items-center gap-1.5">
                  {col.header}
                  {col.sortable && onSort && sortKey === col.key && (
                    <span className="text-slate-400 text-[10px]">
                      {sortDirection === 'asc' ? '▲' : '▼'}
                    </span>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.length === 0 ? (
            <tr className="ui-row-in">
              <td colSpan={columns.length} className="p-0">
                {emptyState ?? (
                  <div className="py-12 text-center text-sm text-slate-500">
                    No records found.
                  </div>
                )}
              </td>
            </tr>
          ) : (
            data.map((row, idx) => (
              <tr
                key={keyExtractor(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'ui-row-in transition-colors duration-150',
                  onRowClick && 'cursor-pointer hover:bg-slate-50 active:bg-slate-100/70',
                  rowClassName?.(row)
                )}
              >
                {columns.map(col => (
                  <td
                    key={col.key}
                    className={cn(
                      cellPadding,
                      'text-slate-700 align-top',
                      col.align === 'center' && 'text-center',
                      col.align === 'right' && 'text-right',
                      col.stickyRight &&
                        cn('sticky right-0 z-10 bg-white', hasSticky && col.key === columns[columns.length - 1]?.key && 'shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.12)]')
                    )}
                  >
                    {col.cell(row, idx)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
