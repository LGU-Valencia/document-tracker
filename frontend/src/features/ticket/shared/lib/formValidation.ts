import { useCallback, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

export type FieldErrors<K extends string> = Partial<Record<K, string>>
export type FieldValidator<T, K extends string> = (values: T) => string | undefined
export type ValidationSchema<T, K extends string> = Record<K, FieldValidator<T, K>>

/** Required text field validator. */
export function validateRequired(value: string, message: string): string | undefined {
  return value.trim() ? undefined : message
}

/** Required non-empty array validator (e.g. checkbox groups). */
export function validateRequiredList(items: readonly unknown[], message: string): string | undefined {
  return items.length > 0 ? undefined : message
}

/**
 * Optional contact number validator.
 * Empty values are always valid; non-empty values must contain only phone characters and at least 7 digits.
 */
export function validateOptionalContactNumber(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (!/^[+\d\s().\/-]+$/.test(trimmed)) {
    return 'Enter a valid contact number (digits and phone symbols only).'
  }
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7) {
    return 'Enter a valid contact number (at least 7 digits).'
  }
  return undefined
}

/** Required borrow request reference validator (must start with BR-). */
export function validateBorrowRefNo(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) {
    return 'Enter the reference number of your accepted request letter (starts with BR-).'
  }
  if (!/^BR-/i.test(trimmed)) {
    return 'Reference number must start with BR-.'
  }
  if (trimmed.length <= 3) {
    return 'Enter a complete reference number (e.g. BR-2026-0001).'
  }
  return undefined
}

/** Optional date-order validator (empty dates are always valid). */
export function validateDateNotBefore(
  endDate: string,
  startDate: string,
  message: string,
): string | undefined {
  if (!endDate.trim() || !startDate.trim()) return undefined
  return endDate < startDate ? message : undefined
}

/**
 * Shared validation state hook for public forms.
 * - Does not show errors for untouched fields before blur or submit.
 * - Validates individual fields on blur.
 * - Clears/updates field errors immediately on change when a field becomes valid.
 * - Validates all fields on submission.
 */
export function useFormValidation<T, K extends string>(
  schema: ValidationSchema<T, K>,
  dependencies?: Partial<Record<K, readonly K[]>>,
) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<K>>({})
  const [touched, setTouched] = useState<Partial<Record<K, boolean>>>({})
  const [submittedOnce, setSubmittedOnce] = useState(false)

  const validateSingle = useCallback(
    (key: K, values: T): string | undefined => schema[key](values),
    [schema],
  )

  const validateFieldOnBlur = useCallback(
    (key: K, values: T) => {
      setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }))
      setFieldErrors((prev) => {
        const next = { ...prev }
        const msg = validateSingle(key, values)
        if (msg) next[key] = msg
        else delete next[key]

        const deps = dependencies?.[key]
        if (deps) {
          for (const dep of deps) {
            if (touched[dep] || submittedOnce || prev[dep]) {
              const depMsg = validateSingle(dep, values)
              if (depMsg) next[dep] = depMsg
              else delete next[dep]
            }
          }
        }
        return next
      })
    },
    [dependencies, submittedOnce, touched, validateSingle],
  )

  /**
   * Re-validates a field during onChange only when it already has an error
   * (or when `revalidateIfTouched` is true, e.g. for checkboxes/selects after touch).
   */
  const syncFieldOnChange = useCallback(
    (key: K, nextValues: T, options?: { revalidateIfTouched?: boolean }) => {
      setFieldErrors((prev) => {
        let changed = false
        const next = { ...prev }

        const shouldCheckPrimary =
          Boolean(prev[key]) || (Boolean(options?.revalidateIfTouched) && (Boolean(touched[key]) || submittedOnce))

        if (shouldCheckPrimary) {
          const msg = validateSingle(key, nextValues)
          if (msg !== prev[key]) {
            changed = true
            if (msg) next[key] = msg
            else delete next[key]
          }
        }

        const deps = dependencies?.[key]
        if (deps) {
          for (const dep of deps) {
            if (prev[dep] || (Boolean(options?.revalidateIfTouched) && (Boolean(touched[dep]) || submittedOnce))) {
              const depMsg = validateSingle(dep, nextValues)
              if (depMsg !== prev[dep]) {
                changed = true
                if (depMsg) next[dep] = depMsg
                else delete next[dep]
              }
            }
          }
        }

        return changed ? next : prev
      })
    },
    [dependencies, submittedOnce, touched, validateSingle],
  )

  /** Re-validates any currently errored fields after a bulk update (e.g. loading an accepted request). */
  const syncErroredFields = useCallback(
    (nextValues: T) => {
      setFieldErrors((prev) => {
        const keys = Object.keys(prev) as K[]
        if (keys.length === 0) return prev
        let changed = false
        const next = { ...prev }
        for (const key of keys) {
          const msg = validateSingle(key, nextValues)
          if (msg !== prev[key]) {
            changed = true
            if (msg) next[key] = msg
            else delete next[key]
          }
        }
        return changed ? next : prev
      })
    },
    [validateSingle],
  )

  const validateAll = useCallback(
    (values: T): FieldErrors<K> => {
      setSubmittedOnce(true)
      const allKeys = Object.keys(schema) as K[]
      const nextTouched: Partial<Record<K, boolean>> = {}
      const nextErrors: FieldErrors<K> = {}
      for (const key of allKeys) {
        nextTouched[key] = true
        const msg = schema[key](values)
        if (msg) nextErrors[key] = msg
      }
      setTouched(nextTouched)
      setFieldErrors(nextErrors)
      return nextErrors
    },
    [schema],
  )

  const resetValidation = useCallback(() => {
    setFieldErrors({})
    setTouched({})
    setSubmittedOnce(false)
  }, [])

  /**
   * Subtle positive feedback helper: a field is valid once the user has
   * interacted with it (or submitted), it has a meaningful value, and its
   * current validator passes with no visible error.
   */
  const isFieldValid = useCallback(
    (key: K, values: T): boolean => {
      if (fieldErrors[key]) return false
      if (!touched[key] && !submittedOnce) return false
      if (schema[key](values) !== undefined) return false
      const value = (values as Record<string, unknown>)[key as string]
      if (typeof value === 'string') return value.trim().length > 0
      if (Array.isArray(value)) return value.length > 0
      return value !== undefined && value !== null
    },
    [fieldErrors, schema, submittedOnce, touched],
  )

  return {
    fieldErrors,
    touched,
    validateFieldOnBlur,
    syncFieldOnChange,
    syncErroredFields,
    validateAll,
    resetValidation,
    isFieldValid,
  }
}

/** Scrolls smoothly to and focuses the first invalid field element inside a form. */
export function focusFirstInvalidField(fieldIds: readonly string[]) {
  for (const id of fieldIds) {
    const el = document.getElementById(id)
    if (!el) continue
    el.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'center',
    })
    if (el instanceof HTMLElement) {
      const focusable = el.matches('input, select, textarea, button')
        ? el
        : el.querySelector<HTMLElement>('input, select, textarea, button')
      focusable?.focus({ preventScroll: true })
    }
    break
  }
}
