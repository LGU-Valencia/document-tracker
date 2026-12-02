import { useId } from 'react'

interface CellProps {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  className?: string
  disabled?: boolean
  placeholder?: string
}

export function Cell({ label, value, onChange, type = 'text', className = '', disabled, placeholder }: CellProps) {
  const id = useId()
  return (
    <div className={`cell ${className}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} disabled={disabled} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function TextArea({ label, value, onChange, className = '' }: Omit<CellProps, 'type'>) {
  const id = useId()
  return (
    <div className={`cell ${className}`}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function SelectCell({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div className="cell">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select…</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  )
}
