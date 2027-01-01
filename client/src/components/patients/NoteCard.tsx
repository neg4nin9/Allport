import { ErrorPopover, SubmitAction } from '../ui/FormFeedback';
import { PencilSimpleIcon as PencilSimple, TrashIcon as Trash, CopyIcon as Copy, CheckIcon as Check, XIcon as X } from '@phosphor-icons/react';
import { LoadingSpinner } from '../ui/Loading';
import type { QuickNote } from '../../types/patient';
import { PRESET_NOTE_TAGS, getTagConfig } from './tagUtils';
import { formatDateTime } from '../../utils/dateFormat';

interface NoteCardProps {
  note: QuickNote;
  error?: string;
  compact?: boolean;
  isEditing: boolean;
  editContent: string;
  setEditContent: (v: string) => void;
  editTag: string;
  setEditTag: (v: string) => void;
  isSavingEdit: boolean;
  copiedId: number | null;
  onStartEdit: (note: QuickNote) => void;
  onCancelEdit: () => void;
  onSaveEdit: (noteId: number) => void;
  onCopy: (note: QuickNote) => void;
  onDelete: (note: QuickNote) => void;
}

export function NoteCard({
  note, compact, error,
  isEditing, editContent, setEditContent, editTag, setEditTag, isSavingEdit,
  copiedId,
  onStartEdit, onCancelEdit, onSaveEdit, onCopy, onDelete,
}: NoteCardProps) {
  const tagCfg = getTagConfig(note.category_tag);
  const isEdited = Boolean(note.updated_at) && note.updated_at !== note.created_at;

  if (isEditing) {
    return (
      <div className="border-2 border-brand-border/40 bg-surface-raised rounded-lg p-4 space-y-3 fade-enter">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-brand-text flex items-center gap-1.5">
            <PencilSimple className="h-3.5 w-3.5 text-brand-text" />
            Editando nota
          </span>
          <button
            type="button"
            onClick={onCancelEdit}
            className="p-1 rounded text-ink-faint hover:text-ink-soft hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ErrorPopover message={error || ''} />
        <textarea
          autoComplete="off"
          rows={compact ? 2 : 3}
          value={editContent}
          onChange={(e) => setEditContent(e.target.value)}
          className="w-full rounded-lg border border-line-strong bg-surface p-3 text-xs sm:text-sm text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 resize-none leading-relaxed"
          autoFocus
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] tracking-[0.14em] uppercase font-medium text-ink-muted">Etiqueta:</span>
            {PRESET_NOTE_TAGS.slice(0, 5).map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => setEditTag(t.name)}
                className={`px-2 py-0.5 rounded text-xs border font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none ${
                  editTag === t.name
                    ? `${t.bg} ${t.text} ${t.border} ring-2 ring-brand-ring/30 font-semibold`
                    : 'bg-surface border-line text-ink-muted hover:border-line-emphasis'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={isSavingEdit}
              className="px-3 py-1.5 rounded-lg border border-line bg-surface text-xs font-medium text-ink-soft hover:bg-surface-muted hover:border-line-emphasis active:bg-surface-muted transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none"
            >
              Cancelar
            </button>
            <SubmitAction reason={!editContent.trim() ? 'Escribe el contenido de la nota.' : ''}
              type="button"
              onClick={() => onSaveEdit(note.id)}
              disabled={isSavingEdit}
              className="primary-action disabled:bg-surface-hover disabled:text-ink-faint"
            >
              {isSavingEdit ? <><LoadingSpinner size="sm" className="text-current" />Guardando...</> : 'Guardar'}
            </SubmitAction>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group card-interactive relative rounded-lg border border-line bg-surface p-4 hover:border-line-emphasis">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1 rounded border border-l-[3px] px-2.5 py-0.5 text-[11px] tracking-[0.03em] font-semibold ${tagCfg.accent} ${tagCfg.bg} ${tagCfg.text} ${tagCfg.border}`}>
            {note.category_tag || 'General'}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-ink-faint">
            {formatDateTime(note.created_at)}
          </span>
          {isEdited && <span className="text-[10px] text-ink-faint italic">(editado)</span>}
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity duration-150">
          <button
            type="button"
            onClick={() => onCopy(note)}
            className={`p-1.5 rounded transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none ${
              copiedId === note.id
                ? 'bg-success-tint text-brand-text'
                : 'text-ink-faint hover:text-brand-text hover:bg-success-tint'
            }`}
            title="Copiar texto"
          >
            {copiedId === note.id
              ? <Check key="copied" className="badge-pop h-3.5 w-3.5" />
              : <Copy key="copy" className="badge-pop h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onStartEdit(note)}
            className="p-1.5 rounded text-ink-faint hover:text-brand-text hover:bg-surface-hover transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none"
            title="Editar nota"
          >
            <PencilSimple className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(note)}
            className="p-1.5 rounded text-ink-faint hover:text-danger-text hover:bg-danger-tint transition-colors focus-visible:ring-2 focus-visible:ring-danger-text/20 focus-visible:outline-none"
            title="Eliminar nota"
          >
            <Trash className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs sm:text-sm text-ink leading-relaxed whitespace-pre-wrap select-text">
        {note.content}
      </p>
    </div>
  );
}
