import { useState, useEffect, useRef } from 'react';
import { XIcon as X, NoteIcon as Note, PaperclipIcon as Paperclip } from '@phosphor-icons/react';
import type { PatientFile, QuickNote } from '../../types/patient';
import QuickNotesManager from './QuickNotesManager';
import AttachmentsManager from './AttachmentsManager';
import { createPortal } from 'react-dom';
import { usePresence } from '../../hooks/usePresence';
import { useFormDialogFocus } from '../ui/useFormDialogFocus';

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
}: PatientMarginDrawerProps) {
  const [activeSubTab, setActiveSubTab] = useState<'notas' | 'adjuntos'>('notas');
  const { mounted, exiting } = usePresence(isOpen, 200);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeDialog = Array.from(document.querySelectorAll('[aria-modal="true"]')).pop();
      if (e.key === 'Escape' && (!activeDialog || activeDialog === drawerRef.current)) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);
  useFormDialogFocus(isOpen, 'patient-margin-title');

  if (!mounted) return null;

  return createPortal((
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
      onClick={exiting ? undefined : onClose}
      className={`fixed inset-0 bg-[#2C2824]/45 backdrop-blur-[2px] ${
        exiting ? 'drawer-backdrop-exit' : 'drawer-backdrop-enter'
      }`}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
      <div
        role="dialog"
        aria-modal={!exiting}
        aria-labelledby="patient-margin-title"
        aria-hidden={exiting || undefined}
        ref={(element) => {
          drawerRef.current = element;
          element?.toggleAttribute('inert', exiting);
        }}
        className={`w-screen max-w-md sm:max-w-lg bg-surface flex flex-col border-l border-line ${
        exiting ? 'drawer-panel-exit' : 'drawer-panel-enter'
      }`}>
          <div className="p-4 sm:p-5 border-b border-line-soft bg-surface-raised">
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted border border-line text-brand-text">
                    <Note className="h-3.5 w-3.5" />
                  </span>
                  <h3 id="patient-margin-title" className="text-sm font-serif font-semibold text-ink truncate">
                    Panel al Margen
                  </h3>
                </div>
                {patientName && (
                  <p className="text-xs text-ink-muted truncate mt-0.5">
                    Expediente: <span className="font-medium text-ink">{patientName}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
                  title="Cerrar panel (Esc)"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex rounded-lg bg-surface-muted border border-line p-1">
              <button
                type="button"
                onClick={() => setActiveSubTab('notas')}
                className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                  activeSubTab === 'notas'
                    ? 'bg-surface text-brand-text border border-line'
                    : 'text-ink-muted hover:text-ink border border-transparent'
                }`}
              >
                <Note className="h-3.5 w-3.5" />
                Notas rápidas
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] font-mono tabular-nums font-bold ${
                    activeSubTab === 'notas'
                      ? 'bg-success-tint text-brand-text'
                      : 'bg-surface-chip text-ink-soft'
                  }`}
                >
                  {quickNotes.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('adjuntos')}
                className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                  activeSubTab === 'adjuntos'
                    ? 'bg-surface text-brand-text border border-line'
                    : 'text-ink-muted hover:text-ink border border-transparent'
                }`}
              >
                <Paperclip className="h-3.5 w-3.5" />
                Adjuntos
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] font-mono tabular-nums font-bold ${
                    activeSubTab === 'adjuntos'
                      ? 'bg-success-tint text-brand-text'
                      : 'bg-surface-chip text-ink-soft'
                  }`}
                >
                  {files.length}
                </span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {activeSubTab === 'notas' && (
              <div key="notas" className="fade-enter">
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
              </div>
            )}

            {activeSubTab === 'adjuntos' && (
              <div key="adjuntos" className="fade-enter">
              <AttachmentsManager
                patientId={patientId}
                files={files}
                loading={loadingFiles}
                compact={true}
                onFileUploaded={onFileUploaded}
                onFileDeleted={onFileDeleted}
                onNotify={onNotify}
              />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  ), document.body);
}
