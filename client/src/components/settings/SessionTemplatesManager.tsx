import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Save, AlertCircle, LayoutTemplate } from 'lucide-react';
import { sessionTemplateService } from '../../services/session-template.service';
import type { SessionTemplate, CreateSessionTemplateData } from '../../types/session-template';

const MAX_FIELD = 20_000;

interface TemplateFormData {
  name: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  notes: string;
}

const EMPTY_FORM: TemplateFormData = {
  name: '',
  subjective: '',
  objective: '',
  assessment: '',
  plan: '',
  notes: '',
};

interface TemplateModalProps {
  template: SessionTemplate | null;
  onClose: () => void;
  onSaved: (t: SessionTemplate) => void;
}

function TemplateModal({ template, onClose, onSaved }: TemplateModalProps) {
  const isEditing = Boolean(template);
  const [form, setForm] = useState<TemplateFormData>(
    template
      ? {
          name: template.name,
          subjective: template.subjective ?? '',
          objective: template.objective ?? '',
          assessment: template.assessment ?? '',
          plan: template.plan ?? '',
          notes: template.notes ?? '',
        }
      : EMPTY_FORM,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initialForm = template
    ? {
        name: template.name,
        subjective: template.subjective ?? '',
        objective: template.objective ?? '',
        assessment: template.assessment ?? '',
        plan: template.plan ?? '',
        notes: template.notes ?? '',
      }
    : EMPTY_FORM;
  const [baseline] = useState<TemplateFormData>(initialForm);

  const requestClose = () => {
    if (loading) return;
    const isDirty = JSON.stringify(form) !== JSON.stringify(baseline);
    if (isDirty && !window.confirm('Tienes cambios sin guardar. ¿Cerrar de todas formas?')) return;
    onClose();
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const normalizedName = form.name.trim().replace(/\s+/g, ' ');
      if (!normalizedName) {
        setError('Escribe un nombre para identificar la plantilla.');
        setLoading(false);
        return;
      }
      const payload: CreateSessionTemplateData = {
        name: normalizedName,
        subjective: form.subjective.trim() || null,
        objective: form.objective.trim() || null,
        assessment: form.assessment.trim() || null,
        plan: form.plan.trim() || null,
        notes: form.notes.trim() || null,
      };
      const saved = isEditing && template
        ? await sessionTemplateService.update(template.id, payload)
        : await sessionTemplateService.create(payload);
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      if (/duplic|already exists|unique/i.test(message)) {
        setError(`Ya existe una plantilla llamada "${form.name.trim()}". Elige otro nombre.`);
      } else {
        setError(message || 'No se pudo guardar la plantilla. Revisa los datos y vuelve a intentarlo.');
      }
    } finally {
      setLoading(false);
    }
  };

  const fields: Array<{ key: keyof Omit<TemplateFormData, 'name'>; label: string; placeholder: string }> = [
    { key: 'subjective', label: 'Subjetivo — relato del paciente', placeholder: 'Relato del paciente...' },
    { key: 'objective', label: 'Objetivo — observaciones clínicas', placeholder: 'Observaciones clínicas...' },
    { key: 'assessment', label: 'Evaluación — análisis clínico', placeholder: 'Hipótesis diagnóstica...' },
    { key: 'plan', label: 'Plan — intervención', placeholder: 'Plan de intervención...' },
    { key: 'notes', label: 'Notas libres', placeholder: 'Anotaciones adicionales...' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-[#2C2824]/40 backdrop-blur-[2px]" onClick={requestClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-modal-title"
        className="relative w-full max-w-2xl rounded-lg bg-surface border border-line overflow-hidden my-8 z-10 flex flex-col max-h-[90vh] shadow-lg"
        style={{ borderTop: '3px solid rgba(63,94,77,0.65)' }}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4 bg-surface-raised">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted border border-line">
              <LayoutTemplate className="h-4.5 w-4.5 text-brand-text" />
            </div>
            <h3 id="template-modal-title" className="text-base font-semibold text-ink">
              {isEditing ? 'Editar plantilla' : 'Nueva plantilla SOAP'}
            </h3>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Cerrar"
            className="rounded-md p-2 text-ink-faint hover:bg-surface-hover hover:text-ink-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-lg bg-danger-tint border border-danger-border p-3 text-xs text-danger-text">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="tpl-name" className="block text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              Nombre <span className="text-danger-bright-text">*</span>
            </label>
            <input
              id="tpl-name"
              type="text"
              required
              maxLength={200}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-line-strong px-3 py-2.5 text-sm text-ink bg-surface focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
              placeholder="Ej. Sesión de seguimiento estándar"
            />
          </div>

          {fields.map(({ key, label, placeholder }) => (
            <div key={key}>
              <label htmlFor={`tpl-${key}`} className="block text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                {label}
              </label>
              <textarea
                id={`tpl-${key}`}
                rows={3}
                maxLength={MAX_FIELD}
                placeholder={placeholder}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder-ink-ghost focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 resize-none transition-colors"
              />
            </div>
          ))}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-line-soft">
            <button
              type="button"
              onClick={requestClose}
              disabled={loading}
              className="rounded-lg border border-line px-4 py-2.5 text-xs font-semibold text-ink-soft hover:bg-surface-muted disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-[#3F5E4D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#35503F] disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              <Save className="h-4 w-4" />
              {loading ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear plantilla'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SessionTemplatesManager() {
  const [templates, setTemplates] = useState<SessionTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SessionTemplate | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    sessionTemplateService
      .getAll()
      .then(setTemplates)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Error al cargar plantillas'))
      .finally(() => setLoading(false));
  }, []);

  const openCreate = () => { setEditing(null); setModalOpen(true); };
  const openEdit = (t: SessionTemplate) => { setEditing(t); setModalOpen(true); };

  const handleSaved = (saved: SessionTemplate) => {
    setTemplates((prev) => {
      const idx = prev.findIndex((t) => t.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved].sort((a, b) => a.name.localeCompare(b.name));
    });
  };

  const handleDelete = async (template: SessionTemplate) => {
    if (!window.confirm(`¿Eliminar la plantilla "${template.name}"? Esta acción no se puede deshacer.`)) return;
    const id = template.id;
    setDeletingId(id);
    try {
      await sessionTemplateService.delete(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar la plantilla');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-ink-muted">
          Las plantillas son privadas y se cargan al crear una nueva sesión.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-1.5 rounded-md border border-brand-border bg-[#3F5E4D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#35503F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva plantilla
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg bg-danger-tint border border-danger-border p-3 text-xs text-danger-text">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-ink-muted py-4 text-center">Cargando plantillas…</p>
      ) : templates.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line py-8 text-center">
          <LayoutTemplate className="mx-auto h-8 w-8 text-ink-faint mb-2" />
          <p className="text-sm text-ink-muted">Aún no tienes plantillas SOAP.</p>
          <p className="text-xs text-ink-faint mt-1">Crea una para reutilizarla al registrar sesiones.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line-soft">
          {templates.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink truncate">{t.name}</p>
                {t.user_name && (
                  <p className="text-xs text-ink-faint truncate">{t.user_name}</p>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(t)}
                  aria-label={`Editar plantilla ${t.name}`}
                  className="rounded-md p-1.5 text-ink-faint hover:bg-surface-hover hover:text-ink-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t)}
                  disabled={deletingId === t.id}
                  aria-label={`Eliminar plantilla ${t.name}`}
                  className="rounded-md p-1.5 text-ink-faint hover:bg-danger-tint hover:text-danger-text disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {modalOpen && (
        <TemplateModal
          template={editing}
          onClose={() => setModalOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
