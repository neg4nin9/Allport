import { FileText, CalendarDots, Paperclip, Note, Target, ClockCounterClockwise } from '@phosphor-icons/react';
import type { TabType } from '../../hooks/usePatientDetail';

interface Tab {
  id: TabType;
  label: string;
  icon: React.ReactNode;
  count: number;
}

interface TabNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  counts: { sessions: number; appointments: number; files: number; notes: number; goals?: number };
  showHistory?: boolean;
}

export function TabNav({ activeTab, onTabChange, counts, showHistory = false }: TabNavProps) {
  const tabs: Tab[] = [
    { id: 'expediente', label: 'Expediente (SOAP)', icon: <FileText className="h-4 w-4" weight="regular" />, count: counts.sessions },
    { id: 'citas',      label: 'Citas',              icon: <CalendarDots className="h-4 w-4" weight="regular" />, count: counts.appointments },
    { id: 'archivos',   label: 'Archivos y Documentos', icon: <Paperclip className="h-4 w-4" weight="regular" />, count: counts.files },
    { id: 'notas',      label: 'Notas rápidas',      icon: <Note className="h-4 w-4" weight="regular" />, count: counts.notes },
    { id: 'objetivos',  label: 'Objetivos',          icon: <Target className="h-4 w-4" weight="regular" />, count: counts.goals ?? 0 },
    ...(showHistory
      ? [{ id: 'historial' as const, label: 'Historial', icon: <ClockCounterClockwise className="h-4 w-4" weight="regular" />, count: 0 }]
      : []),
  ];

  return (
    <div className="border-b border-line">
      <nav className="flex gap-1 overflow-x-auto whitespace-nowrap" aria-label="Pestañas del paciente">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group -mb-px flex items-center gap-2 border-b-2 px-3 py-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30 ${
                isActive
                  ? 'border-brand-border text-brand-deep-text'
                  : 'border-transparent text-ink-muted hover:border-line-emphasis hover:text-ink active:bg-surface-muted'
              }`}
            >
              <span
                className={`transition-colors ${
                  isActive ? 'text-brand-text' : 'text-ink-faint group-hover:text-ink-muted'
                }`}
              >
                {tab.icon}
              </span>
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums transition-colors ${
                    isActive
                      ? 'border-brand-border/30 bg-success-tint text-brand-deep-text'
                      : 'border-line bg-surface-muted text-ink-ghost group-hover:text-ink-soft'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
