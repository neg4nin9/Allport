import { useState, useEffect } from 'react';
import {
  X,
  StickyNote,
  Paperclip,
  Maximize2,
} from 'lucide-react';
import type { PatientFile, QuickNote } from '../../types/patient';
import QuickNotesManager from './QuickNotesManager';
import AttachmentsManager from './AttachmentsManager';

interface PatientMarginDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: number;
  patientName?: string;
  quickNotes: QuickNote[];
  loadingNotes?: boolean;
  onNoteCreated: (note: QuickNote) => void;
  onNoteUpdated: (note: QuickNote) => void;
  onNoteDeleted: (noteId: number) => void;
  files: PatientFile[];
  loadingFiles?: boolean;
  onFileUploaded: (file: PatientFile) => void;
  onFileDeleted: (fileId: number) => void;
  onNotify?: (message: string) => void;
  onOpenFullTab?: (tab: 'archivos' | 'notas') => void;
}

export default function PatientMarginDrawer({
  isOpen,
  onClose,
  patientId,
  patientName,
  quickNotes,
  loadingNotes = false,
  onNoteCreated,
  onNoteUpdated,
  onNoteDeleted,
  files,
  loadingFiles = false,
  onFileUploaded,
  onFileDeleted,
  onNotify,
  onOpenFullTab,
}: PatientMarginDrawerProps) {
  const [activeSubTab, setActiveSubTab] = useState<'notas' | 'adjuntos'>('notas');

  // Close on ESC
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#2C2824]/45 backdrop-blur-[2px] transition-opacity animate-fadeIn"
      />

      {/* Sliding Margin Drawer */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md sm:max-w-lg bg-[#FDFCFA] flex flex-col border-l border-[#E6E1D8] animate-slideInRight">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#EDE9E0] bg-[#F7F4EE]">
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F2EEE6] border border-[#E6E1D8] text-[#3F5E4D]">
                    <StickyNote className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="text-sm font-serif font-semibold text-[#2C2824] truncate">
                    Panel al Margen
                  </h3>
                </div>
                {patientName && (
                  <p className="text-xs text-[#7A7269] truncate mt-0.5">
                    Expediente: <span className="font-medium text-[#2C2824]">{patientName}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {onOpenFullTab && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenFullTab(activeSubTab === 'notas' ? 'notas' : 'archivos');
                      onClose();
                    }}
                    title="Abrir en pestaña completa"
                    className="p-1.5 rounded-lg text-[#7A7269] hover:text-[#3F5E4D] hover:bg-[#EDE9E0] active:bg-[#E6E1D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-[#7A7269] hover:text-[#2C2824] hover:bg-[#EDE9E0] active:bg-[#E6E1D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
                  title="Cerrar panel (Esc)"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Sub-tabs inside Margin Drawer */}
            <div className="mt-4 flex rounded-lg bg-[#F2EEE6] border border-[#E6E1D8] p-1">
              <button
                type="button"
                onClick={() => setActiveSubTab('notas')}
                className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 ${
                  activeSubTab === 'notas'
                    ? 'bg-[#FDFCFA] text-[#3F5E4D] border border-[#E6E1D8]'
                    : 'text-[#7A7269] hover:text-[#2C2824] border border-transparent'
                }`}
              >
                <StickyNote className="h-3.5 w-3.5" />
                Notas Rápidas
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] font-mono tabular-nums font-bold ${
                    activeSubTab === 'notas'
                      ? 'bg-[#EFF4F0] text-[#3F5E4D]'
                      : 'bg-[#E6E1D8] text-[#5C554E]'
                  }`}
                >
                  {quickNotes.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('adjuntos')}
                className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 ${
                  activeSubTab === 'adjuntos'
                    ? 'bg-[#FDFCFA] text-[#3F5E4D] border border-[#E6E1D8]'
                    : 'text-[#7A7269] hover:text-[#2C2824] border border-transparent'
                }`}
              >
                <Paperclip className="h-3.5 w-3.5" />
                Adjuntos
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] font-mono tabular-nums font-bold ${
                    activeSubTab === 'adjuntos'
                      ? 'bg-[#EFF4F0] text-[#3F5E4D]'
                      : 'bg-[#E6E1D8] text-[#5C554E]'
                  }`}
                >
                  {files.length}
                </span>
              </button>
            </div>
          </div>

          {/* Drawer Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {activeSubTab === 'notas' && (
              <QuickNotesManager
                patientId={patientId}
                notes={quickNotes}
                loading={loadingNotes}
                compact={true}
                onNoteCreated={onNoteCreated}
                onNoteUpdated={onNoteUpdated}
                onNoteDeleted={onNoteDeleted}
                onNotify={onNotify}
              />
            )}

            {activeSubTab === 'adjuntos' && (
              <AttachmentsManager
                patientId={patientId}
                files={files}
                loading={loadingFiles}
                compact={true}
                onFileUploaded={onFileUploaded}
                onFileDeleted={onFileDeleted}
                onNotify={onNotify}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
