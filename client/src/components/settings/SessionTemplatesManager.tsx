import { useFormDialogFocus } from '../ui/useFormDialogFocus';
import { ErrorPopover, SubmitAction, handleFormInvalid } from '../ui/FormFeedback';
import React, { useEffect, useState } from 'react';
import { PlusIcon as Plus, PencilIcon as Pencil, TrashIcon as Trash, XIcon as X, FloppyDiskIcon as FloppyDisk, LayoutIcon as Layout } from '@phosphor-icons/react';
import { sessionTemplateService } from '../../services/session-template.service';
import type { SessionTemplate, CreateSessionTemplateData } from '../../types/session-template';
import EmptyState from '../EmptyState';
import { createPortal } from 'react-dom';
import RequiredMark from '../ui/RequiredMark';
import { LoadingStatus } from '../ui/Loading';
import { usePresence } from '../../hooks/usePresence';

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
  isOpen: boolean;
  exiting: boolean;
  onClose: () => void;
  onSaved: (t: SessionTemplate) => void;
}

function TemplateModal({ template, isOpen, exiting, onClose, onSaved }: TemplateModalProps) {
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

  useEffect(() => {
    if (!isOpen) return;
    setForm(template
      ? {
          name: template.name,
          subjective: template.subjective ?? '',
          objective: template.objective ?? '',
          assessment: template.assessment ?? '',
          plan: template.plan ?? '',
          notes: template.notes ?? '',
        }
      : EMPTY_FORM);
    setLoading(false);
    setError(null);
  }, [isOpen, template]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload: CreateSessionTemplateData = {
        name: form.name.trim(),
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
      setError(err instanceof Error ? err.message : 'Error al guardar la plantilla');
    } finally {
      setLoading(false);
    }
  };

  const fields: Array<{ key: keyof Omit<TemplateFormData, 'name'>; label: string; placeholder: string }> = [
    { key: 'subjective', label: 'Subjetivo (S)', placeholder: 'Relato del paciente...' },
    { key: 'objective', label: 'Objetivo (O)', placeholder: 'Observaciones clínicas...' },
    { key: 'assessment', label: 'Evaluación (A)', placeholder: 'Hipótesis diagnóstica...' },
    { key: 'plan', label: 'Plan (P)', placeholder: 'Plan de intervención...' },
    { key: 'notes', label: 'Notas libres', placeholder: 'Anotaciones adicionales...' },
  ];

  useFormDialogFocus(isOpen, 'template-modal-title');

  return createPortal((
    <div
      aria-hidden={exiting}
      ref={(element) => {
        if (!element) return;
        element.inert = exiting;
        if (exiting && document.activeElement instanceof HTMLElement && element.contains(document.activeElement)) {
          document.activeElement.blur();
        }
      }}
      className={`${exiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'} fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]`}
    >
      <div
        role="dialog"
        aria-modal={!exiting}
        aria-hidden={exiting}
        aria-labelledby="template-modal-title"
        className={`${exiting ? 'modal-panel-exit' : 'modal-panel-enter'} relative flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]`}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <Layout className="h-4 w-4" />
            </div>
            <h3 id="template-modal-title" className="font-serif text-xl leading-snug tracking-tight text-ink">
              {isEditing ? 'Editar plantilla' : 'Nueva plantilla SOAP'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
          >
            <X className="h-4 w-4" weight="regular" />
          </button>
        </div>

        <form
          onInvalidCapture={(event) => handleFormInvalid(event, setError)}
          onChangeCapture={() => { if (error) setError(null); }}
          onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
            <ErrorPopover message={error || ''} />

            <div>
              <label htmlFor="tpl-name" className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                Nombre <RequiredMark />
              </label>
              <input
                autoComplete="off"
                id="tpl-name"
                type="text"
                required
                maxLength={200}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                placeholder="Ej. Sesión de seguimiento estándar"
              />
            </div>

            {fields.map(({ key, label, placeholder }) => (
              <div key={key}>
                <label htmlFor={`tpl-${key}`} className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                  {label}
                </label>
                <textarea
                  autoComplete="off"
                  id={`tpl-${key}`}
                  rows={3}
                  maxLength={MAX_FIELD}
                  placeholder={placeholder}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 resize-none"
                />
              </div>
            ))}

          </div>
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-line bg-surface-raised/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancelar
            </button>
            <SubmitAction reason={!form.name.trim() ? 'Completa el nombre de la plantilla.' : ''}
              type="submit"
              disabled={loading}
          className="primary-action disabled:bg-surface-hover disabled:text-ink-faint"
            >
              <FloppyDisk className="h-4 w-4" />
              {loading ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear plantilla'}
            </SubmitAction>
          </div>
        </form>
      </div>
    </div>
  ), document.body);
}

export default function SessionTemplatesManager() {
  const [templates, setTemplates] = useState<SessionTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalKey, setModalKey] = useState(0);
  const [editing, setEditing] = useState<SessionTemplate | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    sessionTemplateService
      .getAll()
      .then(setTemplates)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Error al cargar plantillas'))
      .finally(() => setLoading(false));
  }, []);

  const openCreate = () => { setEditing(null); setModalKey((key) => key + 1); setModalOpen(true); };
  const openEdit = (t: SessionTemplate) => { setEditing(t); setModalKey((key) => key + 1); setModalOpen(true); };
  const { mounted, exiting } = usePresence(modalOpen, 140);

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

  const handleDelete = async (id: number) => {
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-ink-muted">
          Las plantillas son privadas y se cargan al crear una nueva sesión.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="primary-action"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva plantilla
        </button>
      </div>

      <ErrorPopover message={error || ''} />

      {loading ? (
        <LoadingStatus label="Cargando plantillas…" className="py-4" />
      ) : templates.length === 0 ? (
        <EmptyState
          compact
          icon={Layout}
          title="Aún no tienes plantillas SOAP"
          description="Crea una plantilla con textos clínicos reutilizables para agilizar el registro de sesiones."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="primary-action"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Crear primera plantilla
            </button>
          }
        />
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
                  onClick={() => handleDelete(t.id)}
                  disabled={deletingId === t.id}
                  aria-label={`Eliminar plantilla ${t.name}`}
                  className="rounded-md p-1.5 text-ink-faint hover:bg-danger-tint hover:text-danger-text disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                >
                  <Trash className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {mounted && (
        <TemplateModal
          key={modalKey}
          template={editing}
          isOpen={modalOpen}
          exiting={exiting}
          onClose={() => setModalOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
