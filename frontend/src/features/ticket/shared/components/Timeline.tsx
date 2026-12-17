import { formatStamp } from '@/features/ticket/shared/lib/format'

export type TimelineStepState = 'done' | 'current' | 'upcoming'

export interface TimelineStep {
  label: string
  time?: string | null
  done?: boolean
  state?: TimelineStepState
}

export function Timeline({ steps }: { steps: TimelineStep[] }) {
  const currentIndex = steps.findIndex((s) => !s.done)
  return (
    <ol className="timeline">
      {steps.map((s, i) => {
        const state: TimelineStepState = s.state ?? (s.done ? 'done' : i === currentIndex ? 'current' : 'upcoming')
        return (
          <li
            key={s.label}
            className={state}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className="dot" aria-hidden="true">{state === 'done' ? '✓' : ''}</span>
            <span className="tl-label">{s.label}</span>
            {s.time && <small>{formatStamp(s.time)}</small>}
          </li>
        )
      })}
    </ol>
  )
}
