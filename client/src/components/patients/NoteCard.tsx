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
      <div className="border-2 border-[#3F5E4D]/40 bg-[#F7F4EE] rounded-lg p-4 space-y-3 animate-fadeIn">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#3F5E4D] flex items-center gap-1.5">
            <Edit2 className="h-3.5 w-3.5 text-[#3F5E4D]" />
            Editando nota
          </span>
          <button
            type="button"
            onClick={onCancelEdit}
            className="p-1 rounded text-[#A39B91] hover:text-[#5C554E] hover:bg-[#EDE9E0] focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <textarea
          rows={compact ? 2 : 3}
          value={editContent}
          onChange={(e) => setEditContent(e.target.value)}
          className="w-full rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] p-3 text-xs sm:text-sm text-[#2C2824] placeholder-[#A39B91] hover:border-[#C9C0B1] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20 resize-none leading-relaxed"
          autoFocus
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] tracking-[0.14em] uppercase font-medium text-[#7A7269]">Etiqueta:</span>
            {PRESET_NOTE_TAGS.slice(0, 5).map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => setEditTag(t.name)}
                className={`px-2 py-0.5 rounded text-xs border font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none ${
                  editTag === t.name
                    ? `${t.bg} ${t.text} ${t.border} ring-2 ring-[#3F5E4D]/30 font-semibold`
                    : 'bg-[#FDFCFA] border-[#E6E1D8] text-[#7A7269] hover:border-[#C9C0B1]'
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
              className="px-3 py-1.5 rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] text-xs font-medium text-[#5C554E] hover:bg-[#F2EEE6] hover:border-[#D5CEC2] active:bg-[#E9E4D9] transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onSaveEdit(note.id)}
              disabled={isSavingEdit || !editContent.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3F5E4D] text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:outline-none disabled:bg-[#EDE9E0] disabled:text-[#A39B91] disabled:cursor-not-allowed"
            >
              {isSavingEdit ? <><Loader2 className="h-3 w-3 animate-spin" />Guardando...</> : 'Guardar'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative bg-[#FDFCFA] border border-[#E6E1D8] rounded-lg p-4 hover:border-[#D5CEC2] transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] tracking-[0.03em] font-semibold border ${tagCfg.bg} ${tagCfg.text} ${tagCfg.border}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${tagCfg.dot}`} />
            {note.category_tag || 'General'}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-[#A39B91]">
            {new Date(note.created_at).toLocaleString([], {
              day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
            })}
          </span>
          {isEdited && <span className="text-[10px] text-[#A39B91] italic">(editado)</span>}
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onCopy(note)}
            className={`p-1.5 rounded transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none ${
              copiedId === note.id
                ? 'bg-[#EFF4F0] text-[#3F5E4D]'
                : 'text-[#A39B91] hover:text-[#3F5E4D] hover:bg-[#EFF4F0]'
            }`}
            title="Copiar texto"
          >
            {copiedId === note.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onStartEdit(note)}
            className="p-1.5 rounded text-[#A39B91] hover:text-[#3F5E4D] hover:bg-[#EDE9E0] transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none"
            title="Editar nota"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(note)}
            className="p-1.5 rounded text-[#A39B91] hover:text-[#8E3B33] hover:bg-[#F9ECEA] transition-colors focus-visible:ring-2 focus-visible:ring-[#8E3B33]/20 focus-visible:outline-none"
            title="Eliminar nota"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs sm:text-sm text-[#2C2824] leading-relaxed whitespace-pre-wrap select-text">
        {note.content}
      </p>
    </div>
  );
}
