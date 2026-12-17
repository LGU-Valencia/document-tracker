import { useRef, useState } from 'react'

/** Runs one async action at a time and remembers its busy/error state. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const busyRef = useRef(false)

  const run = async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (busyRef.current) return undefined
    busyRef.current = true
    setBusy(true)
    setError('')
    try {
      return await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      return undefined
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return { busy, error, run }
}
