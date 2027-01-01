import { RepeatIcon as Repeat } from '@phosphor-icons/react';
import type { useAppointmentModal } from './useAppointmentModal';
import type { RecurrenceOption } from './useAppointmentModal';
import FieldLabel from './FieldLabel';

const RECURRENCE_OPTIONS: Array<{ value: RecurrenceOption; label: string }> = [
  { value: 'none', label: 'No se repite' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
];

interface AppointmentRecurrenceProps {
  recurrence: ReturnType<typeof useAppointmentModal>['recurrence'];
  startDate: string;
}

export default function AppointmentRecurrence({
  recurrence: {
    recurrence, endMode, untilDate, maxOccurrences, handleRecurrenceChange,
    handleEndModeChange, handleUntilDateChange, handleMaxOccurrencesChange,
  },
  startDate,
}: AppointmentRecurrenceProps) {
  return (
    <div>
      <FieldLabel icon={<Repeat className="h-3.5 w-3.5 text-brand-text" />}>
        Recurrencia
      </FieldLabel>

      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {RECURRENCE_OPTIONS.map((opt) => {
          const isSelected = recurrence === opt.value;
          return (
            <button
              type="button"
              key={opt.value}
              onClick={() => handleRecurrenceChange(opt.value)}
              className={`px-3 py-1 rounded-lg text-xs font-medium border transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                isSelected
                  ? 'bg-success-tint border-success-border text-brand-text font-semibold ring-2 ring-brand-ring/25'
                  : 'bg-surface border-line text-ink-muted hover:bg-surface-hover hover:border-line-emphasis hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="collapsible" data-open={recurrence !== 'none'}>
        <div>
          <div className="fade-enter mt-3 pt-2 border-t border-line-soft space-y-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Finalización de la serie
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-center gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-[background-color,border-color,box-shadow,opacity] duration-150 active:scale-[0.995] motion-reduce:transform-none ${
                  endMode === 'max_occurrences'
                    ? 'bg-surface border-brand-border ring-1 ring-brand-ring/20'
                    : 'bg-surface border-line hover:border-line-emphasis'
                }`}
              >
                <input
                  type="radio"
                  name="series-end-mode"
                  checked={endMode === 'max_occurrences'}
                  onChange={() => handleEndModeChange('max_occurrences')}
                  className="accent-brand-border"
                />
                <div className="flex-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink">N° sesiones</span>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    disabled={endMode !== 'max_occurrences'}
                    value={maxOccurrences}
                    onChange={(e) => handleMaxOccurrencesChange(e.target.value)}
                    className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink transition-opacity duration-150 disabled:opacity-50 focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                  />
                </div>
              </label>

              <label
                className={`flex items-center gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-[background-color,border-color,box-shadow,opacity] duration-150 active:scale-[0.995] motion-reduce:transform-none ${
                  endMode === 'until_date'
                    ? 'bg-surface border-brand-border ring-1 ring-brand-ring/20'
                    : 'bg-surface border-line hover:border-line-emphasis'
                }`}
              >
                <input
                  type="radio"
                  name="series-end-mode"
                  checked={endMode === 'until_date'}
                  onChange={() => handleEndModeChange('until_date')}
                  className="accent-brand-border"
                />
                <div className="flex-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink whitespace-nowrap">Hasta fecha</span>
                  <input
                    type="date"
                    min={startDate || undefined}
                    disabled={endMode !== 'until_date'}
                    value={untilDate}
                    onChange={(e) => handleUntilDateChange(e.target.value)}
                    className="w-36 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink transition-opacity duration-150 disabled:opacity-50 focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                  />
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
