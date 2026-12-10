import React, { useState, useEffect, useRef } from 'react';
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
    session_date: new Date().toISOString().split('T')[0],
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
  const [pendingTemplateId, setPendingTemplateId] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [baseline, setBaseline] = useState(formData);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const nextForm = sessionToEdit ? {
        session_date: sessionToEdit.session_date || new Date().toISOString().split('T')[0],
        subjective: sessionToEdit.subjective || '',
        objective: sessionToEdit.objective || '',
        assessment: sessionToEdit.assessment || '',
        plan: sessionToEdit.plan || '',
        general_notes: sessionToEdit.general_notes || '',
      } : {
        session_date: new Date().toISOString().split('T')[0],
        subjective: '',
        objective: '',
        assessment: '',
        plan: '',
        general_notes: '',
      };
    setFormData(nextForm);
    setBaseline(nextForm);
    setError(null);
    setSavedNotice(null);
    setSelectedTemplateId('');
    setPendingTemplateId('');
    window.requestAnimationFrame(() => titleRef.current?.focus());
  }, [sessionToEdit, isOpen]);

  useEffect(() => {
    if (isOpen && !sessionToEdit) {
      sessionTemplateService.getAll().then(setTemplates).catch(() => setTemplates([]));
    }
  }, [isOpen, sessionToEdit]);

  function loadTemplate(id: string) {
    setSelectedTemplateId(id);
    setPendingTemplateId('');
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
    setSavedNotice(`Plantilla "${tpl.name}" cargada.`);
  }

  function applyTemplate(id: string) {
    setSelectedTemplateId(id);
    setPendingTemplateId('');
    if (!id) return;
    const hasWrittenContent = Boolean(
      formData.subjective || formData.objective || formData.assessment ||
      formData.plan || formData.general_notes
    );
    if (hasWrittenContent) {
      setPendingTemplateId(id);
      return;
    }
    loadTemplate(id);
  }

  function cancelTemplate() {
    setPendingTemplateId('');
    setSelectedTemplateId('');
  }

  function requestClose() {
    if (loading) return;
    const isDirty = JSON.stringify(formData) !== JSON.stringify(baseline);
    if (isDirty && !window.confirm('Tienes cambios sin guardar. ¿Cerrar de todas formas?')) {
      return;
    }
    onClose();
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        requestClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, loading, formData, baseline]);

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
      setBaseline(formData);
      setSavedNotice(isEditing ? 'Sesión clínica actualizada.' : 'Sesión clínica guardada.');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop — tinta espresso translúcida */}
      <div
        className="fixed inset-0 bg-[#2C2824]/40 backdrop-blur-[2px] transition-opacity"
        onClick={requestClose}
      />

      {/* Hoja clínica SOAP */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-modal-title"
        className="relative w-full max-w-3xl rounded-lg bg-surface border border-line overflow-hidden my-8 z-10 flex flex-col max-h-[90vh] shadow-[0_4px_24px_-4px_rgba(44,40,36,0.14)]"
        style={{ borderTop: '3px solid rgba(63,94,77,0.65)' }}
      >
        {/* Cabecera — ficha clínica */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4 bg-surface-raised">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted border border-line">
              <ClipboardList className="h-4.5 w-4.5 text-brand-text" />
            </div>
            <div>
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-ink-faint">
                Ficha SOAP
              </p>
              <h3
                id="session-modal-title"
                ref={titleRef}
                tabIndex={-1}
                className="text-base font-semibold text-ink leading-tight"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                {isEditing
                  ? `Editar Sesión Clínica #${sessionToEdit?.id}`
                  : 'Nueva Sesión Clínica'}
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                {isEditing
                  ? 'Modifica los campos clínicos estructurados o las notas complementarias'
                  : 'Documenta la evolución estructurada del paciente'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Cerrar modal"
            className="rounded-md p-2 text-ink-faint hover:bg-surface-hover hover:text-ink-soft active:bg-surface-chip transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo del formulario */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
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

          {savedNotice && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-success-border bg-success-tint px-3 py-2.5 text-xs text-success-text"
            >
              {savedNotice}
            </div>
          )}

          {/* Selector de plantilla — solo en creación */}
          {!isEditing && templates.length > 0 && (
            <div className="space-y-2">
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
              {pendingTemplateId && (
                <div className="rounded-lg border border-warning-border bg-warning-tint p-3">
                  <p className="text-xs leading-relaxed text-warning-deep-text">
                    Cargar esta plantilla reemplazará el texto SOAP y las notas libres escritos.
                    No se puede deshacer.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => loadTemplate(pendingTemplateId)}
                      className="rounded-md border border-warning-border bg-surface px-3 py-1.5 text-xs font-semibold text-warning-deep-text"
                    >
                      Reemplazar contenido
                    </button>
                    <button
                      type="button"
                      onClick={cancelTemplate}
                      className="rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft"
                    >
                      Conservar texto
                    </button>
                  </div>
                </div>
              )}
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

          {/* Pie de acciones */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-line-soft">
            <p className="text-[10px] tracking-[0.1em] uppercase text-ink-faint">
              Los campos con <span className="text-xs font-semibold leading-none text-danger-bright-text">*</span> son obligatorios
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={requestClose}
                disabled={loading}
                className="rounded-lg border border-line px-4 py-2.5 text-xs font-semibold text-ink-soft hover:bg-surface-muted active:bg-surface-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 rounded-lg bg-[#3F5E4D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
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
