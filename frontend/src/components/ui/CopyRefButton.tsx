import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CopyRefButtonProps {
  value: string;
  /** Extra class names for the button. */
  className?: string;
  /** Render a visible label instead of just the copy icon. */
  label?: boolean;
}

type CopyState = 'idle' | 'copied' | 'failed';

/** Fallback when navigator.clipboard is unavailable (insecure context, etc.). */
async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  // legacy fallback: hidden textarea + execCommand
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    const ok = document.execCommand('copy');
    if (!ok) throw new Error('copy command rejected');
  } finally {
    document.body.removeChild(textarea);
  }
}

/**
 * A small button that copies a ticket reference to the clipboard.
 * Shows a temporary "Copied" checkmark and a message; never blocks the flow
 * when the clipboard is unavailable.
 */
export function CopyRefButton({ value, className, label = false }: CopyRefButtonProps) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<number | null>(null);
  const copied = state === 'copied';

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const resetLater = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2400);
  };

  const copy = async () => {
    try {
      await copyText(value);
      setState('copied');
      resetLater();
    } catch {
      // Keep the flow going; announce that manual copy is needed.
      setState('failed');
      resetLater();
    }
  };

  const visibleLabel =
    state === 'copied'
      ? 'Copied!'
      : state === 'failed'
        ? 'Copy failed'
        : label
          ? 'Copy reference'
          : '';

  return (
    <>
      <button
        type="button"
        onClick={() => void copy()}
        title={
          state === 'copied'
            ? 'Copied!'
            : state === 'failed'
              ? 'Could not copy automatically. Select the reference and copy it manually.'
              : 'Copy reference number'
        }
        aria-label={
          state === 'copied'
            ? 'Copied'
            : state === 'failed'
              ? 'Copy failed'
              : 'Copy reference number'
        }
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700',
          'transition-colors duration-150 hover:bg-slate-50 hover:text-brand-700 active:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
          copied ? 'border-emerald-300 text-emerald-700' : '',
          state === 'failed' ? 'border-rose-300 text-rose-700' : '',
          className,
        )}
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {visibleLabel}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {state === 'copied'
          ? 'Reference number copied to clipboard.'
          : state === 'failed'
            ? 'Could not copy automatically. Select the reference and copy it manually.'
            : ''}
      </span>
    </>
  );
}
