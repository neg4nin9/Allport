import { ErrorPopover, SubmitAction, handleFormInvalid } from '../ui/FormFeedback';
import React, { useState, useEffect } from 'react';
import { CalendarIcon as Calendar, FloppyDiskIcon as FloppyDisk, FileTextIcon as FileText, ClipboardTextIcon as ClipboardText, LayoutIcon as Layout } from '@phosphor-icons/react';
import { sessionService } from '../../services/session.service';
import { sessionTemplateService } from '../../services/session-template.service';
import type { SessionItem, CreateSessionData, UpdateSessionData } from '../../types/session';
import type { SessionTemplate } from '../../types/session-template';
import { formatLocalDateKey } from '../../utils/dateFormat';
import { modalPrimaryActionClass, modalSecondaryActionClass } from '../ui/modalFormStyles';
import RequiredMark from '../ui/RequiredMark';
import Modal from '../ui/Modal';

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
  const isEditing = Boolean(sessionToEdit);

  const [formData, setFormData] = useState({
    session_date: formatLocalDateKey(),
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
    general_notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<SessionTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  useEffect(() => {
    if (sessionToEdit) {
      setFormData({
        session_date: sessionToEdit.session_date || formatLocalDateKey(),
        subjective: sessionToEdit.subjective || '',
        objective: sessionToEdit.objective || '',
        assessment: sessionToEdit.assessment || '',
        plan: sessionToEdit.plan || '',
        general_notes: sessionToEdit.general_notes || '',
      });
    } else {
      setFormData({
        session_date: formatLocalDateKey(),
        subjective: '',
        objective: '',
        assessment: '',
        plan: '',
        general_notes: '',
      });
    }
    setError(null);
    setSelectedTemplateId('');
  }, [sessionToEdit, isOpen]);

  useEffect(() => {
    if (isOpen && !sessionToEdit) {
      sessionTemplateService.getAll().then(setTemplates).catch(() => setTemplates([]));
    }
  }, [isOpen, sessionToEdit]);

  function applyTemplate(id: string) {
    setSelectedTemplateId(id);
    if (!id) return;
    const tpl = templates.find((t) => String(t.id) === id);
    if (!tpl) return;
    setFormData((prev) => ({
      ...prev,
      subjective: tpl.subjective ?? '',
      objective: tpl.objective ?? '',
      assessment: tpl.assessment ?? '',
      plan: tpl.plan ?? '',
      general_notes: tpl.notes ?? '',
    }));
  }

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

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isEditing && sessionToEdit) {
        const updatePayload: UpdateSessionData = {
          session_date: formData.session_date,
          subjective: formData.subjective.trim() || null,
          objective: formData.objective.trim() || null,
          assessment: formData.assessment.trim() || null,
          plan: formData.plan.trim() || null,
          general_notes: formData.general_notes.trim() || null,
        };
        const updated = await sessionService.update(sessionToEdit.id, updatePayload);
        onSaved(updated);
      } else {
        const createPayload: CreateSessionData = {
          patient_id: patientId,
          session_date: formData.session_date,
          subjective: formData.subjective.trim() || null,
          objective: formData.objective.trim() || null,
          assessment: formData.assessment.trim() || null,
          plan: formData.plan.trim() || null,
          general_notes: formData.general_notes.trim() || null,
        };
        const created = await sessionService.create(createPayload);
        onSaved(created);
      }
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error al guardar la sesión clínica';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  type SoapKey = 'subjective' | 'objective' | 'assessment' | 'plan';
  const soapFields: Array<{
    key: SoapKey;
    id: string;
    letter: string;
    title: string;
    hint: string;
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
      hint: 'Motivo de consulta, síntomas expresados, evolución referida y estado emocional.',
      placeholder: 'El paciente refiere mejoría en el estado de ánimo, refiere dificultades para conciliar el sueño...',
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
      hint: 'Conducta observable, signos clínicos, afecto congruente, lenguaje y postura.',
      placeholder: 'Orientado en tiempo y espacio, contacto visual sostenido, discurso coherente sin fuga de ideas...',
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
      hint: 'Hipótesis diagnóstica, análisis de progreso y respuesta terapéutica observada.',
      placeholder: 'F32.1 Episodio depresivo moderado en fase de remisión parcial. Buena adherencia a tareas conductuales...',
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
      hint: 'Metas para la próxima sesión, tareas entre sesiones y recomendaciones.',
      placeholder: 'Continuar con registro de pensamientos automáticos disfuncionales. Próxima sesión en 7 días...',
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

          {!isEditing && templates.length > 0 && (
            <div className="flex items-center gap-2">
              <Layout className="h-4 w-4 text-ink-faint flex-shrink-0" />
              <label htmlFor="template-select" className="field-label mb-0 whitespace-nowrap">
                Cargar plantilla
              </label>
              <select
                id="template-select"
                value={selectedTemplateId}
                onChange={(e) => applyTemplate(e.target.value)}
                className="flex-1 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
              >
                <option value="">— Seleccionar plantilla —</option>
                {templates.map((t) => (
                  <option key={t.id} value={String(t.id)}>{t.name}</option>
                ))}
              </select>
            </div>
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

          <div className="flex items-center gap-3 pt-1">
            <span className="field-label mb-0">
              Estructura SOAP
            </span>
            <div className="flex-1 h-px bg-surface-hover" />
          </div>

          <div className="space-y-3">
            {soapFields.map((f) => (
              <div
                key={f.key}
                className="space-y-2 rounded-lg border border-line bg-surface p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-success-tint font-mono text-[10px] font-bold text-brand-text"
                  >
                    {f.letter}
                  </span>
                  <div>
                    <label
                      htmlFor={f.id}
                      className="field-label mb-0 block"
                    >
                      {f.title}
                    </label>
                    <span className="text-[11px] text-ink-muted">{f.hint}</span>
                  </div>
                </div>
                <textarea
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

          <div className="space-y-2 rounded-lg border border-line bg-surface p-3.5">
            <div className="flex items-start gap-2.5">
              <div className="flex h-5 w-5 items-center justify-center rounded bg-surface-chip flex-shrink-0 mt-0.5">
                <FileText className="h-3 w-3 text-ink-muted" />
              </div>
              <div>
                <label
                  htmlFor="session-general-notes"
                  className="field-label mb-0 block"
                >
                  Notas Libres y Anotaciones Adicionales
                </label>
                <span className="text-[11px] text-ink-ghost">
                  Comentarios confidenciales del terapeuta, recordatorios o contexto logístico.
                </span>
              </div>
            </div>
            <textarea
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
