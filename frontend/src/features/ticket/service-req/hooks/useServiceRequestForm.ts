import { lookupsApi } from '@/features/ticket/shared/services/lookups.service'
import { serviceRequestApi } from '@/features/ticket/service-req/services/serviceRequest.service'
import { rememberRequest } from '@/features/ticket/user/services/myRequests'
import { useEffect, useState } from 'react'
import { DEFAULT_CATEGORIES, FORM_STORAGE_KEY } from '@/features/ticket/shared/constants/defaults'
import { OFFICES } from '@/features/ticket/shared/constants/offices'
import { getJson, setJson } from '@/features/ticket/shared/lib/storage'
import { emptyForm } from '@/features/ticket/service-req/types/RequestForm'
import type { RequestForm, SetField } from '@/features/ticket/service-req/types/RequestForm'

function loadForm(): RequestForm {
  const saved = getJson<Partial<RequestForm>>(FORM_STORAGE_KEY)
  return saved ? { ...emptyForm, ...saved } : emptyForm
}

/** Draft persistence, option loading and submission for the form page. */
export function useServiceRequestForm() {
  const [form, setForm] = useState<RequestForm>(loadForm)
  const [offices, setOffices] = useState<string[]>(OFFICES)
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES)
  const [sealMissing, setSealMissing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [ticketNo, setTicketNo] = useState('')
  const [lastInfo, setLastInfo] = useState<{ name: string; office: string } | null>(null)
  const [error, setError] = useState('')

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

  const set: SetField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async () => {
    setSubmitted(false)
    if (!form.office.trim() || !form.name.trim() || !form.requestDetails.trim()) {
      setError('Please fill in Office, Name, and Request Details first.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const no = await serviceRequestApi.submitRequest(form)
      setTicketNo(no)
      setLastInfo({ name: form.name, office: form.office })
      rememberRequest(no, 'service-request')
      setForm(emptyForm)
      setSubmitted(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit your request. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const clearForm = () => {
    if (window.confirm('Clear every field on this form?')) setForm(emptyForm)
  }

  return {
    form,
    set,
    offices,
    categories,
    sealMissing,
    onSealError: () => setSealMissing(true),
    submitting,
    submitted,
    ticketNo,
    lastInfo,
    error,
    handleSubmit,
    clearForm,
  }
}
