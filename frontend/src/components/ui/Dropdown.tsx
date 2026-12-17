import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';

export interface DropdownItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  divider?: boolean;
}

interface DropdownProps {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  className?: string;
}

export function Dropdown({ trigger, items, align = 'right', className }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  // The menu is positioned with `fixed` so that table / card containers with overflow never clip it.
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [nativeTrigger, setNativeTrigger] = useState(false);
  const { mounted, state } = usePresence(open, 110);

  const selectable = items.filter(item => !item.divider);

  // If the caller already passes a focusable trigger (button, link), leave the
  // wrapper non-interactive so keyboard users get a single tab stop.
  useEffect(() => {
    setNativeTrigger(
      Boolean(ref.current?.querySelector('button, a[href], input, select, [role="button"]')),
    );
  }, []);

  useLayoutEffect(() => {
    if (!open || !mounted || !ref.current || !menuRef.current) return;
    const t = ref.current.getBoundingClientRect();
    const m = menuRef.current.getBoundingClientRect();
    const gap = 4;
    let top = t.bottom + gap;
    if (top + m.height > window.innerHeight - 8) top = Math.max(8, t.top - m.height - gap); // flip up when no room below
    let left = align === 'right' ? t.right - m.width : t.left;
    left = Math.min(Math.max(8, left), window.innerWidth - m.width - 8);
    setPos({ top, left });
  }, [open, mounted, align, selectable.length]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        ref.current?.querySelector<HTMLElement>('button')?.focus();
      }
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Move focus to the first menu item when it opens, and handle arrow keys.
  useEffect(() => {
    if (!open) return;
    const first = itemRefs.current.find(el => el && !el.disabled);
    first?.focus({ preventScroll: true });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !menuRef.current?.contains(active)) return;
      const items = itemRefs.current.filter(el => el && !el.disabled) as HTMLButtonElement[];
      if (items.length === 0) return;
      const current = items.indexOf(active as HTMLButtonElement);
      let next = current;
      if (e.key === 'ArrowDown') next = current + 1;
      else if (e.key === 'ArrowUp') next = current - 1;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = items.length - 1;
      next = (next + items.length) % items.length;
      e.preventDefault();
      items[next].focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!mounted) setPos(null);
  }, [mounted]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const closing = state === 'closed';

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <div
        role={nativeTrigger ? undefined : 'button'}
        tabIndex={nativeTrigger ? undefined : 0}
        aria-haspopup={nativeTrigger ? undefined : 'menu'}
        aria-expanded={nativeTrigger ? undefined : open}
        onClick={() => setOpen(o => !o)}
        onKeyDown={
          nativeTrigger
            ? undefined
            : e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpen(o => !o);
                }
              }
        }
        className={cn(
          'inline-flex items-center cursor-pointer rounded',
          !nativeTrigger && 'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        )}
      >
        {trigger}
      </div>
      {mounted && (
        <div
          ref={menuRef}
          style={{
            position: 'fixed',
            top: pos?.top ?? 0,
            left: pos?.left ?? 0,
            visibility: pos ? 'visible' : 'hidden',
            transformOrigin: align === 'right' ? 'top right' : 'top left',
          }}
          className={cn(
            'z-50 min-w-[200px] max-w-[calc(100vw-1rem)] max-h-[min(420px,calc(100dvh-1rem))] bg-white border border-slate-200 rounded-md overflow-hidden shadow-md flex flex-col',
            closing ? 'ui-menu-out pointer-events-none' : 'ui-menu-in'
          )}
          role="menu"
        >
          <div className="overflow-y-auto py-1">
            {items.map((item, idx) => {
              if (item.divider) {
                return <div key={`div-${idx}`} className="my-1 border-t border-slate-100" />;
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  ref={el => {
                    itemRefs.current[selectable.indexOf(item)] = el;
                  }}
                  disabled={item.disabled}
                  onClick={() => {
                    item.onClick?.();
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-100',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
                    item.disabled
                      ? 'text-slate-400 cursor-not-allowed'
                      : item.destructive
                        ? 'text-rose-700 hover:bg-rose-50 active:bg-rose-100/60'
                        : 'text-slate-700 hover:bg-slate-50 active:bg-slate-100'
                  )}
                  role="menuitem"
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="flex-1">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface DropdownTriggerProps {
  children: ReactNode;
  hasArrow?: boolean;
}

export function DropdownTrigger({ children, hasArrow = true }: DropdownTriggerProps) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      {hasArrow && <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
    </span>
  );
}
