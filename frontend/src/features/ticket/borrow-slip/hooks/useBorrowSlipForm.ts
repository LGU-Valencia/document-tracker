import { lookupsApi } from '@/features/ticket/shared/services/lookups.service'
import { trackApi } from '@/features/ticket/user/services/track.service'
import { borrowSlipApi } from '@/features/ticket/borrow-slip/services/borrowSlip.service'
import { useEffect, useState } from 'react'
import { PENDING_REF_KEY, SLIP_STORAGE_KEY } from '@/features/ticket/shared/constants/defaults'
import { OFFICES } from '@/features/ticket/shared/constants/offices'
import { getJson, removeKey, setJson } from '@/features/ticket/shared/lib/storage'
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

/** Draft persistence, office loading and submission for the Borrow Slip page. */
export function useBorrowSlipForm() {
  const [slip, setSlip] = useState<BorrowSlip>(loadSlip)
  const [offices, setOffices] = useState<string[]>(OFFICES)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [lastInfo, setLastInfo] = useState<{ ref: string; name: string; office: string } | null>(null)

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
      setSlip((prev) => ({ ...prev, refNo: ref }))
      removeKey(PENDING_REF_KEY)
    }
  }, [])

  const set: SetSlipField = (key, value) => setSlip((prev) => ({ ...prev, [key]: value }))

  const toggleType = (key: EquipmentKey) =>
    setSlip((prev) => {
      const has = prev.equipmentTypes.includes(key)
      return {
        ...prev,
        equipmentTypes: has ? prev.equipmentTypes.filter((k) => k !== key) : [...prev.equipmentTypes, key],
        otherSpecify: key === 'other' && has ? '' : prev.otherSpecify,
      }
    })

  /** Fills Office, Name and Activity from the accepted request letter. */
  const loadRequest = async () => {
    setError('')
    try {
      const r = await trackApi.track(slip.refNo)
      if (r.kind !== 'borrow-slip') throw new Error('That reference number is not a borrow request. It should start with BR-.')
      if (r.status === 'pending') throw new Error('Your request letter has not been accepted by the admin yet.')
      if (r.status === 'rejected') throw new Error(`That request was rejected${r.rejectReason ? `: ${r.rejectReason}` : '.'}`)
      setSlip((prev) => ({
        ...prev,
        refNo: r.refNo,
        office: r.office,
        name: r.name,
        activity: r.activity ?? prev.activity,
        activityDate: r.activityDate ?? prev.activityDate,
        purpose: r.purpose ?? prev.purpose,
      }))
      if (r.status !== 'accepted') setError('A borrow slip was already submitted for this request.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load that request.')
    }
  }

  const handleSubmit = async () => {
    setSubmitted(false)
    if (!slip.refNo.trim()) {
      setError('Enter the reference number of your accepted request letter first (it starts with BR-).')
      return
    }
    if (!slip.office.trim() || !slip.name.trim() || !slip.activity.trim() || slip.equipmentTypes.length === 0) {
      setError('Please fill in Office, Name, Activity, and choose at least one Equipment type first.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await borrowSlipApi.submitBorrowSlip(slip)
      setLastInfo({ ref: slip.refNo.trim().toUpperCase(), name: slip.name, office: slip.office })
      setSlip(emptySlip)
      setSubmitted(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit your borrow slip. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const clearSlip = () => {
    if (window.confirm('Clear every field on this slip?')) {
      setSlip(emptySlip)
      setError('')
      setSubmitted(false)
      setLastInfo(null)
    }
  }

  return { slip, set, toggleType, offices, submitting, submitted, lastInfo, error, handleSubmit, clearSlip, loadRequest }
}
