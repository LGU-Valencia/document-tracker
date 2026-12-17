import { lookupsApi } from '@/features/ticket/shared/services/lookups.service'
import { serviceRequestApi } from '@/features/ticket/service-req/services/serviceRequest.service'
import { rememberRequest } from '@/features/ticket/user/services/myRequests'
import { useEffect, useRef, useState } from 'react'
import { DEFAULT_CATEGORIES, FORM_STORAGE_KEY } from '@/features/ticket/shared/constants/defaults'
import { OFFICES } from '@/features/ticket/shared/constants/offices'
import { getJson, setJson } from '@/features/ticket/shared/lib/storage'
import {
  useFormValidation,
  validateOptionalContactNumber,
  validateRequired,
} from '@/features/ticket/shared/lib/formValidation'
import type { FieldErrors, ValidationSchema } from '@/features/ticket/shared/lib/formValidation'
import { emptyForm } from '@/features/ticket/service-req/types/RequestForm'
import type { RequestForm, SetField } from '@/features/ticket/service-req/types/RequestForm'

function loadForm(): RequestForm {
  const saved = getJson<Partial<RequestForm>>(FORM_STORAGE_KEY)
  return saved ? { ...emptyForm, ...saved } : emptyForm
}

export type ServiceRequestErrorKey = 'office' | 'contactNumber' | 'name' | 'requestDetails'
export type ServiceRequestFieldErrors = FieldErrors<ServiceRequestErrorKey>

const SERVICE_REQUEST_SCHEMA: ValidationSchema<RequestForm, ServiceRequestErrorKey> = {
  office: (f) => validateRequired(f.office, 'Please select an office.'),
  contactNumber: (f) => validateOptionalContactNumber(f.contactNumber),
  name: (f) => validateRequired(f.name, 'Please enter the requester name.'),
  requestDetails: (f) => validateRequired(f.requestDetails, 'Please describe the service request.'),
}

function isValidatedKey(key: keyof RequestForm): key is ServiceRequestErrorKey {
  return key === 'office' || key === 'contactNumber' || key === 'name' || key === 'requestDetails'
}

/** Draft persistence, option loading and submission for the form page. */
export function useServiceRequestForm() {
  const [form, setForm] = useState<RequestForm>(loadForm)
  const formRef = useRef(form)
  formRef.current = form

  const [offices, setOffices] = useState<string[]>(OFFICES)
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES)
  const [sealMissing, setSealMissing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [submitted, setSubmitted] = useState(false)
  const [successOpen, setSuccessOpen] = useState(false)
  const [ticketNo, setTicketNo] = useState('')
  const [apiError, setApiError] = useState('')
  const [validationError, setValidationError] = useState('')

  const {
    fieldErrors,
    validateFieldOnBlur,
    syncFieldOnChange,
    validateAll,
    resetValidation,
    isFieldValid,
  } = useFormValidation(SERVICE_REQUEST_SCHEMA)

  useEffect(() => {
    lookupsApi.listOffices().then((os) => os.length && setOffices(os)).catch(() => {
      /* keep the built-in office list when the API is unavailable */
    })
    lookupsApi.listCategories().then((cs) => cs.length && setCategories(cs)).catch(() => {
      /* keep the built-in category list when the API is unavailable */
    })
  }, [])

  useEffect(() => {
    setJson(FORM_STORAGE_KEY, form)
  }, [form])

  useEffect(() => {
    if (validationError && Object.keys(fieldErrors).length === 0) {
      setValidationError('')
    }
  }, [fieldErrors, validationError])

  const set: SetField = (key, value) => {
    const nextForm = { ...formRef.current, [key]: value }
    formRef.current = nextForm
    setForm(nextForm)
    if (apiError) setApiError('')
    if (isValidatedKey(key)) {
      syncFieldOnChange(key, nextForm, { revalidateIfTouched: key === 'office' })
    }
  }

  const onBlur = (key: ServiceRequestErrorKey) => {
    validateFieldOnBlur(key, formRef.current)
  }

  const handleSubmit = async (): Promise<ServiceRequestFieldErrors | null> => {
    setSubmitted(false)
    setSuccessOpen(false)
    setApiError('')
    const current = formRef.current
    const nextErrors = validateAll(current)
    const errorCount = Object.keys(nextErrors).length

    if (errorCount > 0) {
      setValidationError(
        errorCount === 1
          ? 'Please fix the highlighted field before submitting.'
          : `Please fix the ${errorCount} highlighted fields before submitting.`,
      )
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
    const current = formRef.current
    setSubmitting(true)
    try {
      const no = await serviceRequestApi.submitRequest(current)
      setTicketNo(no)
      rememberRequest(no, 'service-request')
      formRef.current = emptyForm
      setForm(emptyForm)
      resetValidation()
      setValidationError('')
      setSubmitted(true)
      setSuccessOpen(true)
      return true
    } catch (e) {
      setApiError(e instanceof Error ? e.message : 'Could not submit your request. Please try again.')
      return false
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const resetSubmitted = () => setSuccessOpen(false)

  const clearForm = () => {
    formRef.current = emptyForm
    setForm(emptyForm)
    resetValidation()
    setValidationError('')
    setApiError('')
    setSubmitted(false)
    setSuccessOpen(false)
  }

  return {
    form,
    set,
    onBlur,
    offices,
    categories,
    sealMissing,
    onSealError: () => setSealMissing(true),
    submitting,
    submitted,
    successOpen,
    ticketNo,
    error: validationError || apiError,
    apiError,
    fieldErrors,
    isFieldValid,
    handleSubmit,
    confirmSubmit,
    resetSubmitted,
    clearForm,
  }
}
