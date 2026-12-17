import { lookupsApi } from '@/features/ticket/shared/services/lookups.service'
import { trackApi } from '@/features/ticket/user/services/track.service'
import { borrowSlipApi } from '@/features/ticket/borrow-slip/services/borrowSlip.service'
import { useEffect, useRef, useState } from 'react'
import { PENDING_REF_KEY, SLIP_STORAGE_KEY } from '@/features/ticket/shared/constants/defaults'
import { OFFICES } from '@/features/ticket/shared/constants/offices'
import { getJson, removeKey, setJson } from '@/features/ticket/shared/lib/storage'
import {
  useFormValidation,
  validateBorrowRefNo,
  validateRequired,
  validateRequiredList,
} from '@/features/ticket/shared/lib/formValidation'
import type { FieldErrors, ValidationSchema } from '@/features/ticket/shared/lib/formValidation'
import { emptySlip } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import type { BorrowSlip, EquipmentKey, SetSlipField } from '@/features/ticket/borrow-slip/types/BorrowSlip'

function loadSlip(): BorrowSlip {
  const saved = getJson<Partial<BorrowSlip>>(SLIP_STORAGE_KEY)
  if (!saved) return emptySlip
  return {
    ...emptySlip,
    ...saved,
    equipmentTypes: Array.isArray(saved.equipmentTypes) ? saved.equipmentTypes : [],
  }
}

export type BorrowSlipErrorKey = 'refNo' | 'office' | 'name' | 'equipmentTypes' | 'activity'
export type BorrowSlipFieldErrors = FieldErrors<BorrowSlipErrorKey>

const BORROW_SLIP_SCHEMA: ValidationSchema<BorrowSlip, BorrowSlipErrorKey> = {
  refNo: (s) => validateBorrowRefNo(s.refNo),
  office: (s) => validateRequired(s.office, 'Please select an office.'),
  name: (s) => validateRequired(s.name, 'Please enter the borrower name.'),
  equipmentTypes: (s) => validateRequiredList(s.equipmentTypes, 'Please select at least one equipment type.'),
  activity: (s) => validateRequired(s.activity, 'Please enter the activity.'),
}

function isValidatedSlipKey(key: keyof BorrowSlip): key is BorrowSlipErrorKey {
  return key === 'refNo' || key === 'office' || key === 'name' || key === 'equipmentTypes' || key === 'activity'
}

/** Draft persistence, office loading and submission for the Borrow Slip page. */
export function useBorrowSlipForm() {
  const [slip, setSlip] = useState<BorrowSlip>(loadSlip)
  const slipRef = useRef(slip)
  slipRef.current = slip

  const [offices, setOffices] = useState<string[]>(OFFICES)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [loadingRequest, setLoadingRequest] = useState(false)
  const [loadNotice, setLoadNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [successOpen, setSuccessOpen] = useState(false)
  const [apiError, setApiError] = useState('')
  const [validationError, setValidationError] = useState('')
  const [lastInfo, setLastInfo] = useState<{ ref: string; name: string; office: string } | null>(null)

  const {
    fieldErrors,
    validateFieldOnBlur,
    syncFieldOnChange,
    syncErroredFields,
    validateAll,
    resetValidation,
    isFieldValid,
  } = useFormValidation(BORROW_SLIP_SCHEMA)

  useEffect(() => {
    lookupsApi.listOffices().then((os) => os.length && setOffices(os)).catch(() => {
      /* keep the built-in office list when the API is unavailable */
    })
  }, [])

  useEffect(() => {
    setJson(SLIP_STORAGE_KEY, slip)
  }, [slip])

  // Coming from the Track page: open with the accepted reference number filled in.
  useEffect(() => {
    const ref = getJson<string>(PENDING_REF_KEY)
    if (ref) {
      const nextSlip = { ...slipRef.current, refNo: ref }
      slipRef.current = nextSlip
      setSlip(nextSlip)
      removeKey(PENDING_REF_KEY)
    }
  }, [])

  useEffect(() => {
    if (validationError && Object.keys(fieldErrors).length === 0) {
      setValidationError('')
    }
  }, [fieldErrors, validationError])

  const set: SetSlipField = (key, value) => {
    const nextSlip = { ...slipRef.current, [key]: value }
    slipRef.current = nextSlip
    setSlip(nextSlip)
    if (key === 'refNo') {
      setLoadNotice('')
      setLoadError('')
    }
    if (apiError) setApiError('')
    if (isValidatedSlipKey(key)) {
      syncFieldOnChange(key, nextSlip, { revalidateIfTouched: key === 'office' })
    }
  }

  const toggleType = (key: EquipmentKey) => {
    const prev = slipRef.current
    const has = prev.equipmentTypes.includes(key)
    const nextTypes = has ? prev.equipmentTypes.filter((k) => k !== key) : [...prev.equipmentTypes, key]
    const nextSlip: BorrowSlip = {
      ...prev,
      equipmentTypes: nextTypes,
      otherSpecify: key === 'other' && has ? '' : prev.otherSpecify,
    }
    slipRef.current = nextSlip
    setSlip(nextSlip)
    syncFieldOnChange('equipmentTypes', nextSlip, { revalidateIfTouched: true })
  }

  const onBlur = (key: BorrowSlipErrorKey) => {
    validateFieldOnBlur(key, slipRef.current)
  }

  /** Fills Office, Name and Activity from the accepted request letter. */
  const loadRequest = async () => {
    if (loadingRequest) return
    setApiError('')
    setLoadError('')
    setLoadNotice('')
    setLoadingRequest(true)
    try {
      const r = await trackApi.track(slipRef.current.refNo)
      if (r.kind !== 'borrow-slip') throw new Error('That reference number is not a borrow request. It should start with BR-.')
      if (r.status === 'pending') throw new Error('Your request letter has not been accepted by the admin yet.')
      if (r.status === 'rejected') throw new Error(`That request was rejected${r.rejectReason ? `: ${r.rejectReason}` : '.'}`)
      const prev = slipRef.current
      const nextSlip: BorrowSlip = {
        ...prev,
        refNo: r.refNo,
        office: r.office,
        name: r.name,
        activity: r.activity ?? prev.activity,
        activityDate: r.activityDate ?? prev.activityDate,
        purpose: r.purpose ?? prev.purpose,
      }
      slipRef.current = nextSlip
      setSlip(nextSlip)
      syncErroredFields(nextSlip)
      if (r.status !== 'accepted') {
        setLoadError('A borrow slip was already submitted for this request.')
      } else {
        setLoadNotice(`Details loaded from accepted request ${r.refNo}.`)
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load that request.')
    } finally {
      setLoadingRequest(false)
    }
  }

  const handleSubmit = async (): Promise<BorrowSlipFieldErrors | null> => {
    setSubmitted(false)
    setSuccessOpen(false)
    setApiError('')
    const current = slipRef.current
    const nextErrors = validateAll(current)
    const errorCount = Object.keys(nextErrors).length

    if (errorCount > 0) {
      if (nextErrors.refNo) {
        setValidationError('Enter the reference number of your accepted request letter first (it starts with BR-).')
      } else {
        setValidationError(
          errorCount === 1
            ? 'Please fix the highlighted field before submitting.'
            : `Please fix the ${errorCount} highlighted fields before submitting.`,
        )
      }
      return nextErrors
    }

    setValidationError('')
    return null
  }

  /** The actual API call, executed only after the user confirms the submission. Returns true on success. */
  const confirmSubmit = async (): Promise<boolean> => {
    if (submittingRef.current) return false
    submittingRef.current = true
    setSubmitted(false)
    setApiError('')
    const current = slipRef.current
    setSubmitting(true)
    try {
      await borrowSlipApi.submitBorrowSlip(current)
      setLastInfo({ ref: current.refNo.trim().toUpperCase(), name: current.name, office: current.office })
      slipRef.current = emptySlip
      setSlip(emptySlip)
      resetValidation()
      setValidationError('')
      setLoadNotice('')
      setLoadError('')
      setSubmitted(true)
      setSuccessOpen(true)
      return true
    } catch (e) {
      setApiError(e instanceof Error ? e.message : 'Could not submit your borrow slip. Please try again.')
      return false
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const resetSubmitted = () => setSuccessOpen(false)

  const clearSlip = () => {
    slipRef.current = emptySlip
    setSlip(emptySlip)
    resetValidation()
    setValidationError('')
    setApiError('')
    setLoadNotice('')
    setLoadError('')
    setSubmitted(false)
    setSuccessOpen(false)
    setLastInfo(null)
  }

  return {
    slip,
    set,
    toggleType,
    onBlur,
    offices,
    submitting,
    loadingRequest,
    loadNotice,
    loadError,
    submitted,
    successOpen,
    lastInfo,
    error: validationError || apiError,
    apiError,
    fieldErrors,
    isFieldValid,
    handleSubmit,
    confirmSubmit,
    resetSubmitted,
    clearSlip,
    loadRequest,
  }
}
