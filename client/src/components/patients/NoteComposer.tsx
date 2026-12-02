import React from 'react';
import { StickyNote, Plus, Tag, Check, X, Loader2 } from 'lucide-react';
import { PRESET_NOTE_TAGS } from './tagUtils';

interface NoteComposerProps {
  content: string;
  setContent: (v: string) => void;
  selectedTag: string;
  setSelectedTag: (v: string) => void;
  customTagInput: string;
  setCustomTagInput: (v: string) => void;
  isAddingCustomTag: boolean;
  setIsAddingCustomTag: (v: boolean) => void;
  isCreating: boolean;
  compact?: boolean;
  onSubmit: (e?: React.FormEvent) => void;
  onConfirmCustomTag: () => void;
}

export function NoteComposer({
  content, setContent,
  selectedTag, setSelectedTag,
  customTagInput, setCustomTagInput,
  isAddingCustomTag, setIsAddingCustomTag,
  isCreating,
  compact,
  onSubmit,
  onConfirmCustomTag,
}: NoteComposerProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onSubmit();
    }
  };

  const handleCustomTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); onConfirmCustomTag(); }
    else if (e.key === 'Escape') { e.preventDefault(); setIsAddingCustomTag(false); setCustomTagInput(''); }
  };

  return (
    <div className="rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <label htmlFor="quick-note-textarea" className="flex items-center gap-2 text-[10px] tracking-[0.14em] uppercase font-medium text-[#7A7269]">
          <StickyNote className="h-3.5 w-3.5 text-[#A39B91]" />
          Nueva anotación rápida
        </label>
        <span className="text-[11px] text-[#A39B91] hidden sm:inline">
          Presiona <kbd className="px-1 py-0.5 rounded bg-[#EDE9E0] font-mono text-[10px] text-[#5C554E]">Ctrl+Enter</kbd> para guardar
        </span>
      </div>

      <textarea
        id="quick-note-textarea"
        rows={compact ? 2 : 3}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Escribe un apunte, observación conductual o recordatorio para este paciente..."
        className="w-full rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] p-3 text-xs sm:text-sm text-[#2C2824] placeholder-[#A39B91] hover:border-[#C9C0B1] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20 transition-all resize-none leading-relaxed"
      />

      <div className="space-y-2 pt-1 border-t border-[#EDE9E0]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] tracking-[0.14em] uppercase font-medium text-[#7A7269] flex items-center gap-1 mr-1">
            <Tag className="h-3 w-3 text-[#A39B91]" />
            Etiqueta:
          </span>

          {PRESET_NOTE_TAGS.map((t) => {
            const isSelected = !isAddingCustomTag && selectedTag === t.name;
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => { setIsAddingCustomTag(false); setSelectedTag(t.name); }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none ${
                  isSelected
                    ? `${t.bg} ${t.text} ${t.border} ring-2 ring-[#3F5E4D]/30 font-semibold`
                    : 'bg-[#FDFCFA] border-[#E6E1D8] text-[#7A7269] hover:border-[#C9C0B1] hover:bg-[#F7F4EE]'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${t.dot}`} />
                {t.name}
              </button>
            );
          })}

          {!isAddingCustomTag ? (
            <button
              type="button"
              onClick={() => setIsAddingCustomTag(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-dashed border-[#DDD5C7] text-[#7A7269] hover:text-[#3F5E4D] hover:border-[#C9D9CB] hover:bg-[#EFF4F0] transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none"
            >
              <Plus className="h-3 w-3" />
              Personalizada
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 bg-[#EFF4F0] border border-[#C9D9CB] rounded-lg p-0.5">
              <input
                type="text"
                placeholder="Nombre etiqueta..."
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={handleCustomTagKeyDown}
                className="px-2 py-0.5 text-xs bg-[#FDFCFA] border border-[#DDD5C7] rounded text-[#2C2824] placeholder-[#A39B91] focus:border-[#3F5E4D] focus:outline-none focus:ring-1 focus:ring-[#3F5E4D]/20 w-28"
                autoFocus
              />
              <button
                type="button"
                onClick={onConfirmCustomTag}
                disabled={!customTagInput.trim()}
                title="Confirmar etiqueta"
                className="p-1 text-[#3F5E4D] hover:text-[#2E4739] disabled:opacity-40 focus-visible:ring-1 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none rounded"
              >
                <Check className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => { setIsAddingCustomTag(false); setCustomTagInput(''); }}
                title="Cancelar"
                className="p-1 text-[#A39B91] hover:text-[#5C554E] hover:bg-[#EDE9E0] rounded focus-visible:ring-1 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-mono tabular-nums text-[#A39B91]">
            {content.length > 0 ? `${content.length} caracteres` : ''}
          </span>
          <button
            type="button"
            onClick={() => onSubmit()}
            disabled={isCreating || !content.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F5E4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:outline-none disabled:bg-[#EDE9E0] disabled:text-[#A39B91] disabled:cursor-not-allowed"
          >
            {isCreating ? (
              <><Loader2 className="h-3.5 w-3.5 animate-spin" />Guardando...</>
            ) : (
              <><Plus className="h-3.5 w-3.5" />Guardar Nota</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
