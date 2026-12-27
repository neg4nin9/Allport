import { useRef, type KeyboardEvent } from 'react';
import { FileTextIcon as FileText, CalendarDotsIcon as CalendarDots, PaperclipIcon as Paperclip, NoteIcon as Note, TargetIcon as Target, ClockCounterClockwiseIcon as ClockCounterClockwise } from '@phosphor-icons/react';
import type { TabType } from '../../hooks/usePatientDetail';

interface TabNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  counts: { sessions: number; appointments: number; files: number; notes: number; goals?: number };
  showHistory?: boolean;
}

export function TabNav({ activeTab, onTabChange, counts, showHistory = false }: TabNavProps) {
  const buttons = useRef<Partial<Record<TabType, HTMLButtonElement | null>>>({});
  const tabs = [
    { id: 'expediente' as const, label: 'Expediente', icon: FileText, count: counts.sessions },
    { id: 'citas' as const, label: 'Citas', icon: CalendarDots, count: counts.appointments },
    { id: 'archivos' as const, label: 'Archivos', icon: Paperclip, count: counts.files },
    { id: 'notas' as const, label: 'Notas rápidas', icon: Note, count: counts.notes },
    { id: 'objetivos' as const, label: 'Objetivos', icon: Target, count: counts.goals ?? 0 },
    ...(showHistory ? [{ id: 'historial' as const, label: 'Historial de cambios', icon: ClockCounterClockwise, count: 0 }] : []),
  ];

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    onTabChange(tabs[next].id);
    buttons.current[tabs[next].id]?.focus({ preventScroll: true });
  };

  return (
    <div role="tablist" aria-label="Secciones del expediente" className="flex justify-around border-b border-line lg:justify-start">
      {tabs.map(({ id, label, icon: Icon, count }, index) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            ref={(element) => { buttons.current[id] = element; }}
            id={`patient-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls="patient-section-panel"
            aria-label={label}
            title={label}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onTabChange(id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`-mb-px flex min-h-[48px] flex-1 items-center justify-center gap-2 border-b-2 px-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40 lg:flex-initial lg:px-3 ${
              isActive ? 'border-brand-border text-brand-deep-text' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Icon className="h-5 w-5 shrink-0 lg:h-4 lg:w-4" aria-hidden="true" />
            <span className="hidden whitespace-nowrap lg:inline">{label}</span>
            {count > 0 && <span className="rounded bg-surface-muted px-1.5 py-0.5 text-xs tabular-nums">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
