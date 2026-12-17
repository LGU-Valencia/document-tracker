import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  error?: string;
  /** Subtle positive feedback after a valid entry. Ignored when `error` is set. */
  valid?: boolean;
  label?: string;
  hint?: string;
  required?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ leftIcon, rightIcon, error, valid, label, hint, required, className, id, 'aria-describedby': describedBy, ...rest }, ref) => {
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
          {leftIcon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full h-10 rounded-md border bg-white text-sm text-slate-900 placeholder:text-slate-400',
              'transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500',
              'disabled:bg-slate-50 disabled:text-slate-500',
              error ? 'border-rose-400' : valid ? 'border-emerald-300' : 'border-slate-300',
              leftIcon ? 'pl-10 pr-3' : 'px-3',
              rightIcon ? 'pr-10' : '',
              className
            )}
            {...rest}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedById || undefined}
            required={required}
          />
          {rightIcon && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
              {rightIcon}
            </div>
          )}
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

Input.displayName = 'Input';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  /** Subtle positive feedback after a valid entry. Ignored when `error` is set. */
  valid?: boolean;
  hint?: string;
  required?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, valid, hint, required, className, id, 'aria-describedby': describedBy, ...rest }, ref) => {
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
        <textarea
          ref={ref}
          id={inputId}
          className={cn(
            'w-full min-h-[88px] rounded-md border bg-white text-sm text-slate-900 placeholder:text-slate-400 px-3 py-2.5',
            'transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500',
            'disabled:bg-slate-50 disabled:text-slate-500 resize-y',
            error ? 'border-rose-400' : valid ? 'border-emerald-300' : 'border-slate-300',
            className
          )}
          {...rest}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedById || undefined}
          required={required}
        />
        {error ? (
          <p id={errorId} role="alert" className="ui-fade-in mt-1.5 text-xs text-rose-600">{error}</p>
        ) : hint ? (
          <p id={hintId} className="mt-1.5 text-xs text-slate-500">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
