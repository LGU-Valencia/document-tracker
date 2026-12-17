import { forwardRef, useId } from 'react';
import type { SelectHTMLAttributes, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  /** Subtle positive feedback after a valid selection. Ignored when `error` is set. */
  valid?: boolean;
  hint?: string;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  children?: ReactNode;
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      valid,
      hint,
      required,
      options,
      children,
      placeholder,
      className,
      id,
      'aria-describedby': describedBy,
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const baseId = id ?? rest.name ?? generatedId;
    const inputId = baseId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const describedById = error ? errorId : hint ? hintId : describedBy;
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-slate-700 mb-1.5">
            {label}
            {required && <span className="text-rose-500 ml-0.5" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={inputId}
            className={cn(
              'appearance-none w-full h-10 rounded-md border bg-white text-sm text-slate-900',
              'pl-3 pr-9 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500',
              'disabled:bg-slate-50 disabled:text-slate-500',
              error ? 'border-rose-400' : valid ? 'border-emerald-300' : 'border-slate-300',
              className
            )}
            {...rest}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedById || undefined}
            required={required}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options?.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
            {children}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
        </div>
        {error ? (
          <p id={errorId} role="alert" className="ui-fade-in mt-1.5 text-xs text-rose-600">{error}</p>
        ) : hint ? (
          <p id={hintId} className="mt-1.5 text-xs text-slate-500">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
