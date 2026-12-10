import { Edit2, Trash2, Copy, Check, X, Loader2 } from 'lucide-react';
import type { QuickNote } from '../../types/patient';
import { PRESET_NOTE_TAGS, getTagConfig } from './tagUtils';

interface NoteCardProps {
  note: QuickNote;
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
  note, compact,
  isEditing, editContent, setEditContent, editTag, setEditTag, isSavingEdit,
  copiedId,
  onStartEdit, onCancelEdit, onSaveEdit, onCopy, onDelete,
}: NoteCardProps) {
  const tagCfg = getTagConfig(note.category_tag);
  const isEdited = Boolean(note.updated_at) && note.updated_at !== note.created_at;

  if (isEditing) {
    return (
      <div className="border-2 border-brand-border/40 bg-surface-raised rounded-lg p-4 space-y-3 animate-fadeIn">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-brand-text flex items-center gap-1.5">
            <Edit2 className="h-3.5 w-3.5 text-brand-text" />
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

        <textarea
          aria-label="Contenido de la nota"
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
            <button
              type="button"
              onClick={() => onSaveEdit(note.id)}
              disabled={isSavingEdit || !editContent.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3F5E4D] text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:outline-none disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed"
            >
              {isSavingEdit ? <><Loader2 className="h-3 w-3 animate-spin" />Guardando...</> : 'Guardar'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative bg-surface border border-line rounded-lg p-4 hover:border-line-emphasis transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] tracking-[0.03em] font-semibold border ${tagCfg.bg} ${tagCfg.text} ${tagCfg.border}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${tagCfg.dot}`} />
            {note.category_tag || 'General'}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-ink-faint">
            {new Date(note.created_at).toLocaleString([], {
              day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
            })}
          </span>
          {isEdited && <span className="text-[10px] text-ink-faint italic">(editado)</span>}
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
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
            {copiedId === note.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onStartEdit(note)}
            className="p-1.5 rounded text-ink-faint hover:text-brand-text hover:bg-surface-hover transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none"
            title="Editar nota"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(note)}
            className="p-1.5 rounded text-ink-faint hover:text-danger-text hover:bg-danger-tint transition-colors focus-visible:ring-2 focus-visible:ring-danger-text/20 focus-visible:outline-none"
            title="Eliminar nota"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs sm:text-sm text-ink leading-relaxed whitespace-pre-wrap select-text">
        {note.content}
      </p>
    </div>
  );
}
