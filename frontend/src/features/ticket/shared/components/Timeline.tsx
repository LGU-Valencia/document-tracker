import { formatStamp } from '@/features/ticket/shared/lib/format'

export interface TimelineStep {
  label: string
  time?: string | null
  done: boolean
}

export function Timeline({ steps }: { steps: TimelineStep[] }) {
  const currentIndex = steps.findIndex((s) => !s.done)
  return (
    <ol className="timeline">
      {steps.map((s, i) => (
        <li key={s.label} className={s.done ? 'done' : i === currentIndex ? 'current' : ''}>
          <span className="dot" aria-hidden="true">{s.done ? '✓' : ''}</span>
          <span className="tl-label">{s.label}</span>
          {s.time && <small>{formatStamp(s.time)}</small>}
        </li>
      ))}
    </ol>
  )
}
