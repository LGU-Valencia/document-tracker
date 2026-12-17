import { trackApi } from '@/features/ticket/user/services/track.service'
import { useCallback, useEffect, useState } from 'react'
import { useAutoRefresh } from '@/features/ticket/shared/hooks/useAutoRefresh'
import { forgetRequest, getMyRequests } from '@/features/ticket/user/services/myRequests'
import { BR_STATUS_LABELS, SR_STATUS_LABELS } from '@/features/ticket/shared/types/Tickets'
import type { TrackResult } from '@/features/ticket/shared/types/Tickets'
import { StatusBadge } from '@/features/ticket/shared/components/StatusBadge'

/** The requests this browser submitted or tracked, with their live status. */
export function MyRequests({ refreshKey, onOpen }: { refreshKey: number; onOpen: (ref: string) => void }) {
  const [mine, setMine] = useState(getMyRequests)
  const [rows, setRows] = useState<Record<string, TrackResult>>({})

  const load = useCallback(async () => {
    const list = getMyRequests()
    setMine(list)
    const results = await Promise.allSettled(list.slice(0, 8).map((m) => trackApi.track(m.ref)))
    setRows((prev) => {
      const next = { ...prev }
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') next[list[i]!.ref] = r.value
      })
      return next
    })
  }, [])

  useEffect(() => {
    void load()
  }, [load, refreshKey])
  useAutoRefresh(load, 20000)

  if (mine.length === 0) return null
  return (
    <section className="admin-card my-requests">
      <header>
        <strong>Requests</strong>
        <small>Saved on this device</small>
      </header>
      <ul className="my-list">
        {mine.slice(0, 8).map((m) => {
          const r = rows[m.ref]
          return (
            <li key={m.ref}>
              <button type="button" className="my-open" onClick={() => onOpen(m.ref)}>
                <span className="my-ref">{m.ref}</span>
                <span className="my-kind">{m.kind === 'borrow-slip' ? 'Borrow request' : 'Service request'}</span>
              </button>
              {r ? <StatusBadge status={r.status} labels={r.kind === 'borrow-slip' ? BR_STATUS_LABELS : SR_STATUS_LABELS} /> : <span className="my-wait" aria-label="Loading status">…</span>}
              <button
                type="button"
                className="my-x"
                aria-label={`Remove ${m.ref} from this list`}
                onClick={() => {
                  forgetRequest(m.ref)
                  void load()
                }}
              >
                &times;
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
