import { useSessionForm } from './useSessionForm';
import { ErrorPopover, SubmitAction, handleFormInvalid } from '../ui/FormFeedback';
import { useEffect } from 'react';
import { CalendarIcon as Calendar, FloppyDiskIcon as FloppyDisk, FileTextIcon as FileText, ClipboardTextIcon as ClipboardText, LayoutIcon as Layout } from '@phosphor-icons/react';
import type { SessionItem } from '../../types/session';
import { modalPrimaryActionClass, modalSecondaryActionClass } from '../ui/modalFormStyles';
import RequiredMark from '../ui/RequiredMark';
import Modal from '../ui/Modal';
import DynamicCollapsible from '../ui/DynamicCollapsible';
import { usePresence } from '../../hooks/usePresence';

interface SessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (session: SessionItem) => void;
  patientId: number;
  sessionToEdit?: SessionItem | null;
}

export default function SessionModal({
  isOpen,
  onClose,
  onSaved,
  patientId,
  sessionToEdit,
}: SessionModalProps) {
  const {
    isEditing, formData, setFormData, loading, error, setError,
    templates, selectedTemplateId, applyTemplate, handleSubmit,
  } = useSessionForm({ isOpen, onClose, onSaved, patientId, sessionToEdit });
  const showTemplates = !isEditing && templates.length > 0;
  const { mounted: templatesMounted, exiting: templatesExiting } = usePresence(showTemplates, 260);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  type SoapKey = 'subjective' | 'objective' | 'assessment' | 'plan';
  const soapFields: Array<{
    key: SoapKey;
    id: string;
    letter: string;
    title: string;
    placeholder: string;
    letterBg: string;
    sectionBg: string;
    sectionBorder: string;
    titleColor: string;
    hintColor: string;
    fieldBorder: string;
    fieldFocusBorder: string;
    fieldFocusRing: string;
  }> = [
    {
      key: 'subjective',
      id: 'soap-subjective',
      letter: 'S',
      title: 'Subjetivo (Relato del Paciente)',
      placeholder: 'Motivo de consulta, síntomas, evolución y estado emocional...',
      letterBg: 'bg-[#3F5E4D]',
      sectionBg: 'bg-surface-muted',
      sectionBorder: 'border-line-emphasis',
      titleColor: 'text-ink',
      hintColor: 'text-ink-ghost',
      fieldBorder: 'border-line-strong',
      fieldFocusBorder: 'focus:border-brand-border',
      fieldFocusRing: 'focus:ring-brand-ring/20',
    },
    {
      key: 'objective',
      id: 'soap-objective',
      letter: 'O',
      title: 'Objetivo (Observaciones Clínicas)',
      placeholder: 'Conducta observable, signos clínicos, afecto, lenguaje y postura...',
      letterBg: 'bg-[#4A7260]',
      sectionBg: 'bg-success-tint',
      sectionBorder: 'border-success-border',
      titleColor: 'text-brand-deep-text',
      hintColor: 'text-brand-mid-text',
      fieldBorder: 'border-success-border',
      fieldFocusBorder: 'focus:border-brand-border',
      fieldFocusRing: 'focus:ring-brand-ring/20',
    },
    {
      key: 'assessment',
      id: 'soap-assessment',
      letter: 'A',
      title: 'Evaluación / Diagnóstico',
      placeholder: 'Hipótesis diagnóstica, progreso y respuesta terapéutica...',
      letterBg: 'bg-[#7A6035]',
      sectionBg: 'bg-surface-muted',
      sectionBorder: 'border-line-emphasis',
      titleColor: 'text-warning-deep-text',
      hintColor: 'text-warning-muted-text',
      fieldBorder: 'border-warning-border',
      fieldFocusBorder: 'focus:border-warning-border',
      fieldFocusRing: 'focus:ring-warning-text/20',
    },
    {
      key: 'plan',
      id: 'soap-plan',
      letter: 'P',
      title: 'Plan de Intervención',
      placeholder: 'Metas, tareas entre sesiones y recomendaciones...',
      letterBg: 'bg-[#5C554E]',
      sectionBg: 'bg-surface-elevated',
      sectionBorder: 'border-line-emphasis',
      titleColor: 'text-ink',
      hintColor: 'text-ink-ghost',
      fieldBorder: 'border-line-strong',
      fieldFocusBorder: 'focus:border-line-emphasis',
      fieldFocusRing: 'focus:ring-ink-soft/20',
    },
  ];

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      titleId="session-modal-title"
      title={isEditing ? `Editar sesión clínica #${sessionToEdit?.id}` : 'Nueva sesión clínica'}
      icon={<ClipboardText className="h-4 w-4" />}
      maxWidth="max-w-3xl"
      closeDisabled={loading}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button type="button" onClick={onClose} disabled={loading} className={modalSecondaryActionClass}>
            Cancelar
          </button>
          <SubmitAction reason={!formData.session_date ? 'Selecciona la fecha de la sesión.' : ''}
            type="submit" form="session-form" disabled={loading} className={modalPrimaryActionClass}>
            <FloppyDisk className="h-4 w-4" />
            <span>{loading ? 'Guardando...' : isEditing ? 'Actualizar sesión' : 'Guardar sesión'}</span>
          </SubmitAction>
        </div>
      }
    >
        <form
          id="session-form"
          onInvalidCapture={(event) => handleFormInvalid(event, setError)}
          onChangeCapture={() => { if (error) setError(null); }}
          onSubmit={handleSubmit} className="space-y-5">
          <ErrorPopover message={error || ''} />

          {templatesMounted && (
            <DynamicCollapsible open={showTemplates}>
              <div className="flex items-center gap-2">
                <Layout className="h-4 w-4 text-ink-faint flex-shrink-0" />
                <label htmlFor="template-select" className="field-label mb-0 whitespace-nowrap">
                  Cargar plantilla
                </label>
                <select
                  id="template-select"
                  value={selectedTemplateId}
                  onChange={(e) => applyTemplate(e.target.value)}
                  disabled={templatesExiting}
                  className="flex-1 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                >
                  <option value="">— Seleccionar plantilla —</option>
                  {templates.map((t) => (
                    <option key={t.id} value={String(t.id)}>{t.name}</option>
                  ))}
                </select>
              </div>
            </DynamicCollapsible>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="session-date" className="field-label mb-1.5">
                <Calendar className="h-3.5 w-3.5 text-ink-faint" />
                Fecha de la Consulta
                <RequiredMark />
              </label>
              <input
                id="session-date"
                type="date"
                required
                value={formData.session_date}
                onChange={(e) => setFormData({ ...formData, session_date: e.target.value })}
                className="w-full rounded-lg border border-line-strong px-3 py-2.5 text-sm text-ink bg-surface hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 font-mono tabular-nums transition-colors"
              />
            </div>
          </div>

          <div className="space-y-5">
            {soapFields.map((f) => (
              <div key={f.key} className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold text-white ${f.letterBg}`}
                  >
                    {f.letter}
                  </span>
                  <label
                    htmlFor={f.id}
                    className="field-label mb-0 block flex-1 min-w-0"
                  >
                    {f.title}
                  </label>
                </div>
                <textarea
                  autoComplete="off"
                  id={f.id}
                  rows={3}
                  placeholder={f.placeholder}
                  value={formData[f.key]}
                  onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                  className="form-input resize-y leading-relaxed"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-5 w-5 items-center justify-center rounded bg-surface-chip flex-shrink-0">
                <FileText className="h-3 w-3 text-ink-muted" />
              </div>
              <label
                htmlFor="session-general-notes"
                className="field-label mb-0 block flex-1 min-w-0"
              >
                Notas Libres y Anotaciones Adicionales
              </label>
            </div>
            <textarea
              autoComplete="off"
              id="session-general-notes"
              rows={2}
              placeholder="Anotaciones complementarias o notas internas..."
              value={formData.general_notes}
              onChange={(e) => setFormData({ ...formData, general_notes: e.target.value })}
              className="form-input resize-y leading-relaxed"
            />
          </div>
        </form>
    </Modal>
  );
}
