import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Save,
  AlertCircle,
  FileText,
  ClipboardList,
} from 'lucide-react';
import { sessionService } from '../../services/session.service';
import type { SessionItem, CreateSessionData, UpdateSessionData } from '../../types/session';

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

  useEffect(() => {
    if (sessionToEdit) {
      setFormData({
        session_date: sessionToEdit.session_date || new Date().toISOString().split('T')[0],
        subjective: sessionToEdit.subjective || '',
        objective: sessionToEdit.objective || '',
        assessment: sessionToEdit.assessment || '',
        plan: sessionToEdit.plan || '',
        general_notes: sessionToEdit.general_notes || '',
      });
    } else {
      setFormData({
        session_date: new Date().toISOString().split('T')[0],
        subjective: '',
        objective: '',
        assessment: '',
        plan: '',
        general_notes: '',
      });
    }
    setError(null);
  }, [sessionToEdit, isOpen]);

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
      sectionBg: 'bg-[#F2EEE6]',
      sectionBorder: 'border-[#DED7C9]',
      titleColor: 'text-[#2C2824]',
      hintColor: 'text-[#8A8278]',
      fieldBorder: 'border-[#DDD5C7]',
      fieldFocusBorder: 'focus:border-[#3F5E4D]',
      fieldFocusRing: 'focus:ring-[#3F5E4D]/20',
    },
    {
      key: 'objective',
      id: 'soap-objective',
      letter: 'O',
      title: 'Objetivo (Observaciones Clínicas)',
      hint: 'Conducta observable, signos clínicos, afecto congruente, lenguaje y postura.',
      placeholder: 'Orientado en tiempo y espacio, contacto visual sostenido, discurso coherente sin fuga de ideas...',
      letterBg: 'bg-[#4A7260]',
      sectionBg: 'bg-[#EFF4F0]',
      sectionBorder: 'border-[#C9D9CB]',
      titleColor: 'text-[#2E4739]',
      hintColor: 'text-[#6A9B80]',
      fieldBorder: 'border-[#C9D9CB]',
      fieldFocusBorder: 'focus:border-[#4A7260]',
      fieldFocusRing: 'focus:ring-[#4A7260]/20',
    },
    {
      key: 'assessment',
      id: 'soap-assessment',
      letter: 'A',
      title: 'Evaluación / Diagnóstico',
      hint: 'Hipótesis diagnóstica, análisis de progreso y respuesta terapéutica observada.',
      placeholder: 'F32.1 Episodio depresivo moderado en fase de remisión parcial. Buena adherencia a tareas conductuales...',
      letterBg: 'bg-[#7A6035]',
      sectionBg: 'bg-[#F7F5EE]',
      sectionBorder: 'border-[#E0D8C6]',
      titleColor: 'text-[#5C4A2A]',
      hintColor: 'text-[#9A8560]',
      fieldBorder: 'border-[#DDD3B8]',
      fieldFocusBorder: 'focus:border-[#7A6035]',
      fieldFocusRing: 'focus:ring-[#7A6035]/20',
    },
    {
      key: 'plan',
      id: 'soap-plan',
      letter: 'P',
      title: 'Plan de Intervención',
      hint: 'Metas para la próxima sesión, tareas entre sesiones y recomendaciones.',
      placeholder: 'Continuar con registro de pensamientos automáticos disfuncionales. Próxima sesión en 7 días...',
      letterBg: 'bg-[#5C554E]',
      sectionBg: 'bg-[#F4F3F0]',
      sectionBorder: 'border-[#D8D3CB]',
      titleColor: 'text-[#2C2824]',
      hintColor: 'text-[#8A8278]',
      fieldBorder: 'border-[#DDD5C7]',
      fieldFocusBorder: 'focus:border-[#5C554E]',
      fieldFocusRing: 'focus:ring-[#5C554E]/20',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop — tinta espresso translúcida */}
      <div
        className="fixed inset-0 bg-[#2C2824]/40 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Hoja clínica SOAP */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-modal-title"
        className="relative w-full max-w-3xl rounded-lg bg-[#FDFCFA] border border-[#E6E1D8] overflow-hidden my-8 z-10 flex flex-col max-h-[90vh] shadow-[0_4px_24px_-4px_rgba(44,40,36,0.14)]"
        style={{ borderTop: '3px solid rgba(63,94,77,0.65)' }}
      >
        {/* Cabecera — ficha clínica */}
        <div className="flex items-center justify-between border-b border-[#E6E1D8] px-5 py-4 bg-[#F7F4EE]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F2EEE6] border border-[#E6E1D8]">
              <ClipboardList className="h-4.5 w-4.5 text-[#3F5E4D]" />
            </div>
            <div>
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#A39B91]">
                Ficha SOAP
              </p>
              <h3
                id="session-modal-title"
                className="text-base font-semibold text-[#2C2824] leading-tight"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                {isEditing
                  ? `Editar Sesión Clínica #${sessionToEdit?.id}`
                  : 'Nueva Sesión Clínica'}
              </h3>
              <p className="text-xs text-[#7A7269] mt-0.5">
                {isEditing
                  ? 'Modifica los campos clínicos estructurados o las notas complementarias'
                  : 'Documenta la evolución estructurada del paciente'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-md p-2 text-[#A39B91] hover:bg-[#EDE9E0] hover:text-[#5C554E] active:bg-[#E6E1D8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30"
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
              className="flex items-center gap-2 rounded-lg bg-[#F9ECEA] border border-[#E7C8C3] p-3 text-xs text-[#8E3B33]"
            >
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Fecha de la sesión */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="session-date"
                className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#7A7269] mb-2"
              >
                <Calendar className="h-3.5 w-3.5 text-[#A39B91]" />
                Fecha de la Consulta
                <span className="text-[#8E3B33]">*</span>
              </label>
              <input
                id="session-date"
                type="date"
                required
                value={formData.session_date}
                onChange={(e) => setFormData({ ...formData, session_date: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3 py-2.5 text-sm text-[#2C2824] bg-white hover:border-[#C9C0B1] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20 font-mono tabular-nums transition-colors"
              />
            </div>
          </div>

          {/* Divisor con rótulo de sección */}
          <div className="flex items-center gap-3 pt-1">
            <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#8A8278]">
              Estructura SOAP
            </span>
            <div className="flex-1 h-px bg-[#EDE9E0]" />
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
                  className={`w-full rounded-lg border ${f.fieldBorder} bg-white px-3 py-2 text-sm text-[#2C2824] placeholder-[#C9C2B8] ${f.fieldFocusBorder} focus:outline-none focus:ring-2 ${f.fieldFocusRing} resize-none transition-colors leading-relaxed`}
                />
              </div>
            ))}
          </div>

          {/* Notas libres — nota al margen */}
          <div className="rounded-lg border border-[#E6E1D8] bg-[#F7F4EE] p-4 space-y-2.5 border-l-2 border-l-[#C9C2B8]">
            <div className="flex items-start gap-2.5">
              <div className="flex h-5 w-5 items-center justify-center rounded bg-[#DED7C9] flex-shrink-0 mt-0.5">
                <FileText className="h-3 w-3 text-[#7A7269]" />
              </div>
              <div>
                <label
                  htmlFor="session-general-notes"
                  className="text-xs font-semibold text-[#2C2824] block"
                >
                  Notas Libres y Anotaciones Adicionales
                </label>
                <span className="text-[11px] text-[#8A8278]">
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
              className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#2C2824] placeholder-[#C9C2B8] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20 resize-none transition-colors leading-relaxed"
            />
          </div>

          {/* Pie de acciones */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EDE9E0]">
            <p className="text-[10px] tracking-[0.1em] uppercase text-[#A39B91]">
              Los campos con <span className="text-[#8E3B33]">*</span> son obligatorios
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-lg border border-[#E6E1D8] px-4 py-2.5 text-xs font-semibold text-[#5C554E] hover:bg-[#F2EEE6] active:bg-[#E9E4D9] disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 rounded-lg bg-[#3F5E4D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] disabled:bg-[#EDE9E0] disabled:text-[#A39B91] disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA]"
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
