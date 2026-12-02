import { useCallback, useEffect, useState } from 'react'
import { getJson, setJson } from '@/features/ticket/shared/lib/storage'

/** "system" follows the phone/computer setting automatically; "light" / "dark" are manual. */
export type ThemePref = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = 'itsd-theme'
const SYNC = 'itsd-theme-change'
const DARK_QUERY = '(prefers-color-scheme: dark)'

const readPref = (): ThemePref => {
  const v = getJson<string>(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}
const systemTheme = (): Theme =>
  typeof window !== 'undefined' && window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light'

/** The person's choice (Light / Dark / Auto) and a setter. Any number of components can use it; they stay in sync. */
export function useThemePref(): { pref: ThemePref; setPref: (p: ThemePref) => void } {
  const [pref, setPrefState] = useState<ThemePref>(readPref)

  useEffect(() => {
    const on = () => setPrefState(readPref())
    window.addEventListener(SYNC, on)
    window.addEventListener('storage', on) // other tabs
    return () => {
      window.removeEventListener(SYNC, on)
      window.removeEventListener('storage', on)
    }
  }, [])

  const setPref = useCallback((p: ThemePref) => {
    setJson(KEY, p)
    setPrefState(p)
    window.dispatchEvent(new Event(SYNC))
  }, [])

  return { pref, setPref }
}

/**
 * The theme that is in use right now ("light" or "dark"). In Auto mode it follows the device live
 * (e.g. automatic dark mode at night). The ticketing wrapper puts it in data-theme, so the dark
 * colours only affect the ticketing pages and never the rest of CityDocs DMS.
 */
export function useResolvedTheme(): Theme {
  const { pref } = useThemePref()
  const [system, setSystem] = useState<Theme>(systemTheme)

  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY)
    if (!mq) return
    const on = () => setSystem(mq.matches ? 'dark' : 'light')
    on()
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  return pref === 'system' ? system : pref
}
