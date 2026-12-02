import type { ThemePref } from '@/features/ticket/shared/lib/theme'
import type { IconName } from '@/features/ticket/shared/components/Icon'
import { Icon } from '@/features/ticket/shared/components/Icon'

const OPTIONS: { value: ThemePref; label: string; icon: IconName; hint: string }[] = [
  { value: 'light', label: 'Light', icon: 'sun', hint: 'Always light' },
  { value: 'dark', label: 'Dark', icon: 'moon', hint: 'Always dark' },
  { value: 'system', label: 'Auto', icon: 'monitor', hint: 'Follow this device (automatic)' },
]

/** Manual Light / Dark buttons plus Auto (follows the device setting). Same for all three staff roles. */
export function ThemeSwitch({ pref, onChange, compact = false }: { pref: ThemePref; onChange: (p: ThemePref) => void; compact?: boolean }) {
  return (
    <div className={compact ? 'theme-wrap compact' : 'theme-wrap'}>
      {!compact && <span className="theme-label" id="theme-label">Appearance</span>}
      <div className={compact ? 'theme-switch compact' : 'theme-switch'} role="radiogroup" aria-label="Appearance" aria-labelledby={compact ? undefined : 'theme-label'}>
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={pref === o.value}
            className={pref === o.value ? 'on' : ''}
            title={`${o.label}: ${o.hint}`}
            aria-label={o.label}
            onClick={() => onChange(o.value)}
          >
            <Icon name={o.icon} size={15} />
            <span>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
