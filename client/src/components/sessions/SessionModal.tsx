import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Save,
  AlertCircle,
  FileText,
  ClipboardList,
  LayoutTemplate,
} from 'lucide-react';
import { sessionService } from '../../services/session.service';
import { sessionTemplateService } from '../../services/session-template.service';
import type { SessionItem, CreateSessionData, UpdateSessionData } from '../../types/session';
import type { SessionTemplate } from '../../types/session-template';
import { formatLocalDateKey } from '../../utils/dateFormat';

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

  /* ── Definición de cuadrantes SOAP ── */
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
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px] sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <ClipboardList className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="session-modal-title"
                className="font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing
                  ? `Editar Sesión Clínica #${sessionToEdit?.id}`
                  : 'Nueva Sesión Clínica'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Cuerpo del formulario */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
          {/* Error clínico contenido */}
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg bg-danger-tint border border-danger-border p-3 text-xs text-danger-text"
            >
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Selector de plantilla — solo en creación */}
          {!isEditing && templates.length > 0 && (
            <div className="flex items-center gap-2">
              <LayoutTemplate className="h-4 w-4 text-ink-faint flex-shrink-0" />
              <label htmlFor="template-select" className="text-xs text-ink-muted whitespace-nowrap">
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

          {/* Fecha de la sesión */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="session-date"
                className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-ink-muted mb-2"
              >
                <Calendar className="h-3.5 w-3.5 text-ink-faint" />
                Fecha de la Consulta
                <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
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

          {/* Divisor con rótulo de sección */}
          <div className="flex items-center gap-3 pt-1">
            <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-ink-ghost">
              Estructura SOAP
            </span>
            <div className="flex-1 h-px bg-surface-hover" />
          </div>

          {/* Cuadrantes SOAP */}
          <div className="space-y-3">
            {soapFields.map((f) => (
              <div
                key={f.key}
                className={`rounded-lg border ${f.sectionBorder} ${f.sectionBg} p-4 space-y-2.5`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded ${f.letterBg} text-white font-bold text-[10px] font-mono flex-shrink-0 mt-0.5`}
                  >
                    {f.letter}
                  </span>
                  <div>
                    <label
                      htmlFor={f.id}
                      className={`text-xs font-semibold ${f.titleColor} block`}
                    >
                      {f.title}
                    </label>
                    <span className={`text-[11px] ${f.hintColor}`}>{f.hint}</span>
                  </div>
                </div>
                <textarea
                  id={f.id}
                  rows={3}
                  placeholder={f.placeholder}
                  value={formData[f.key]}
                  onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                  className={`w-full rounded-lg border ${f.fieldBorder} bg-surface px-3 py-2 text-sm text-ink placeholder-ink-ghost ${f.fieldFocusBorder} focus:outline-none focus:ring-2 ${f.fieldFocusRing} resize-none transition-colors leading-relaxed`}
                />
              </div>
            ))}
          </div>

          {/* Notas libres — nota al margen */}
          <div className="rounded-lg border border-line bg-surface-raised p-4 space-y-2.5 border-l-2 border-l-line-emphasis">
            <div className="flex items-start gap-2.5">
              <div className="flex h-5 w-5 items-center justify-center rounded bg-surface-chip flex-shrink-0 mt-0.5">
                <FileText className="h-3 w-3 text-ink-muted" />
              </div>
              <div>
                <label
                  htmlFor="session-general-notes"
                  className="text-xs font-semibold text-ink block"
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
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder-ink-ghost focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 resize-none transition-colors leading-relaxed"
            />
          </div>

          </div>
          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:order-1">
              Los campos con <span className="text-xs font-semibold leading-none text-danger-bright-text">*</span> son obligatorios
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                <Save className="h-4 w-4" />
                <span>{loading ? 'Guardando...' : isEditing ? 'Actualizar Sesión' : 'Guardar Sesión'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
