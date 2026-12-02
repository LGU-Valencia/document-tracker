import { useEffect, useRef } from 'react'

/**
 * Calls `load` every `ms` while the tab is visible, and again right when the person comes back to the tab.
 * Used by the staff panels so new requests show up without pressing Refresh.
 */
export function useAutoRefresh(load: () => void | Promise<unknown>, ms = 15000) {
  const latest = useRef(load)
  useEffect(() => {
    latest.current = load
  })

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') void latest.current()
    }
    const id = window.setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [ms])
}
