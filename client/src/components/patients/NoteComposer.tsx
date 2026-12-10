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
    <div className="rounded-lg border border-line bg-surface p-4 space-y-3">
      <div className="flex items-center justify-between">
        <label htmlFor="quick-note-textarea" className="flex items-center gap-2 text-[10px] tracking-[0.14em] uppercase font-medium text-ink-muted">
          <StickyNote className="h-3.5 w-3.5 text-ink-faint" />
          Nueva anotación rápida
        </label>
        <span className="text-[11px] text-ink-faint hidden sm:inline">
          También puedes usar <kbd className="px-1 py-0.5 rounded bg-surface-hover font-mono text-[10px] text-ink-soft">Ctrl+Enter</kbd>
        </span>
      </div>

      <textarea
        id="quick-note-textarea"
        rows={compact ? 2 : 3}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Escribe un apunte, observación conductual o recordatorio para este paciente..."
        className="w-full rounded-lg border border-line-strong bg-surface p-3 text-xs sm:text-sm text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-all resize-none leading-relaxed"
      />

      <div className="space-y-2 pt-1 border-t border-line-soft">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] tracking-[0.14em] uppercase font-medium text-ink-muted flex items-center gap-1 mr-1">
            <Tag className="h-3 w-3 text-ink-faint" />
            Etiqueta:
          </span>

          {PRESET_NOTE_TAGS.map((t) => {
            const isSelected = !isAddingCustomTag && selectedTag === t.name;
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => { setIsAddingCustomTag(false); setSelectedTag(t.name); }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none ${
                  isSelected
                    ? `${t.bg} ${t.text} ${t.border} ring-2 ring-brand-ring/30 font-semibold`
                    : 'bg-surface border-line text-ink-muted hover:border-line-emphasis hover:bg-surface-raised'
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
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-dashed border-line-strong text-ink-muted hover:text-brand-text hover:border-success-border hover:bg-success-tint transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none"
            >
              <Plus className="h-3 w-3" />
              Personalizada
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 bg-success-tint border border-success-border rounded-lg p-0.5">
              <input
                type="text"
                placeholder="Nombre etiqueta..."
                aria-label="Nombre de etiqueta personalizada"
                aria-describedby="custom-tag-preview"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={handleCustomTagKeyDown}
                className="px-2 py-0.5 text-xs bg-surface border border-line-strong rounded text-ink placeholder-ink-faint focus:border-brand-border focus:outline-none focus:ring-1 focus:ring-brand-ring/20 w-28"
                autoFocus
              />
              <button
                type="button"
                onClick={onConfirmCustomTag}
                disabled={!customTagInput.trim()}
                title="Confirmar etiqueta"
                className="p-1 text-brand-text hover:text-brand-deep-text disabled:opacity-40 focus-visible:ring-1 focus-visible:ring-brand-ring/30 focus-visible:outline-none rounded"
              >
                <Check className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => { setIsAddingCustomTag(false); setCustomTagInput(''); }}
                title="Cancelar"
                className="p-1 text-ink-faint hover:text-ink-soft hover:bg-surface-hover rounded focus-visible:ring-1 focus-visible:ring-brand-ring/30 focus-visible:outline-none"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-mono tabular-nums text-ink-faint">
            {content.length > 0 ? `${content.length} caracteres` : ''}
          </span>
          <button
            type="button"
            onClick={() => onSubmit()}
            disabled={isCreating || !content.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F5E4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:outline-none disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed"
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
