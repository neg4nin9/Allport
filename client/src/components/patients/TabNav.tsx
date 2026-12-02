import { FileText, CalendarDays, Paperclip, StickyNote } from 'lucide-react';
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
  counts: { sessions: number; appointments: number; files: number; notes: number };
}

export function TabNav({ activeTab, onTabChange, counts }: TabNavProps) {
  const tabs: Tab[] = [
    { id: 'expediente', label: 'Expediente (SOAP)', icon: <FileText className="h-4 w-4" strokeWidth={1.75} />, count: counts.sessions },
    { id: 'citas',      label: 'Citas',              icon: <CalendarDays className="h-4 w-4" strokeWidth={1.75} />, count: counts.appointments },
    { id: 'archivos',   label: 'Archivos y Documentos', icon: <Paperclip className="h-4 w-4" strokeWidth={1.75} />, count: counts.files },
    { id: 'notas',      label: 'Notas Rápidas',      icon: <StickyNote className="h-4 w-4" strokeWidth={1.75} />, count: counts.notes },
  ];

  return (
    <div className="border-b border-[#E6E1D8]">
      <nav className="flex gap-1 overflow-x-auto whitespace-nowrap" aria-label="Pestañas del paciente">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group -mb-px flex items-center gap-2 border-b-2 px-3 py-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3F5E4D]/30 ${
                isActive
                  ? 'border-[#3F5E4D] text-[#2E4739]'
                  : 'border-transparent text-[#7A7269] hover:border-[#D5CEC2] hover:text-[#2C2824] active:bg-[#F2EEE6]'
              }`}
            >
              <span
                className={`transition-colors ${
                  isActive ? 'text-[#3F5E4D]' : 'text-[#A39B91] group-hover:text-[#7A7269]'
                }`}
              >
                {tab.icon}
              </span>
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums transition-colors ${
                    isActive
                      ? 'border-[#3F5E4D]/30 bg-[#EFF4F0] text-[#2E4739]'
                      : 'border-[#E6E1D8] bg-[#F2EEE6] text-[#8A8278] group-hover:text-[#5C554E]'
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
