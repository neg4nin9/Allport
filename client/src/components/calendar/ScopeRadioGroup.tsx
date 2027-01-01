import type { AppointmentScope } from '../../types/appointment';

export interface ScopeOption {
  value: AppointmentScope;
  label: string;
  description: string;
}

interface ScopeRadioGroupProps {
  name: string;
  options: ScopeOption[];
  value: AppointmentScope;
  onChange: (scope: AppointmentScope) => void;
  tone?: 'brand' | 'danger';
}

const TONE_STYLES = {
  brand: {
    container: 'space-y-2',
    option: 'p-3',
    active: 'bg-success-tint/60 border-brand-border ring-1 ring-brand-ring/25',
    idle: 'bg-surface-raised border-line hover:border-line-emphasis',
    accent: 'accent-brand-border',
    description: 'mt-0.5 text-[11px] text-ink-muted',
  },
  danger: {
    container: 'space-y-1.5',
    option: 'p-2.5',
    active: 'bg-surface border-danger-border ring-1 ring-danger-text/30',
    idle: 'bg-surface/80 border-danger-border/50 hover:bg-surface',
    accent: 'accent-[#8E3B33]',
    description: 'text-[11px] text-ink-muted',
  },
} as const;

export default function ScopeRadioGroup({
  name,
  options,
  value,
  onChange,
  tone = 'brand',
}: ScopeRadioGroupProps) {
  const styles = TONE_STYLES[tone];

  return (
    <div className={styles.container}>
      {options.map((opt) => (
        <label
          key={opt.value}
          className={`flex items-start gap-2.5 rounded-lg border cursor-pointer transition-[background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.995] motion-reduce:transform-none ${styles.option} ${
            value === opt.value ? styles.active : styles.idle
          }`}
        >
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
            className={`mt-0.5 ${styles.accent}`}
          />
          <div>
            <div className="text-xs font-semibold text-ink">{opt.label}</div>
            <div className={styles.description}>{opt.description}</div>
          </div>
        </label>
      ))}
    </div>
  );
}
