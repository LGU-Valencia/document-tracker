/** "2026-11-18" -> "18/11/2026" (leaves anything else untouched). */
export function formatDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value
}

/** "2026-11-18T09:30" -> "18/11/2026 09:30". */
export function formatDateTime(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(value)
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : value
}

/** ISO timestamp from the API -> "18/11/2026 09:30" in the viewer's local time. */
export function formatStamp(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "2 h 15 min" style text for a number of minutes. */
export function formatMinutes(m: number | null | undefined): string {
  if (m == null) return '—'
  if (m < 1) return 'less than 1 min'
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60
  return [d ? d + ' d' : '', h ? h + ' h' : '', r ? r + ' min' : ''].filter(Boolean).join(' ')
}
