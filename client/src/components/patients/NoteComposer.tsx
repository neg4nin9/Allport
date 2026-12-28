import { ErrorPopover, SubmitAction } from '../ui/FormFeedback';
import React from 'react';
import { NoteIcon as Note, PlusIcon as Plus, TagIcon as Tag, CheckIcon as Check, XIcon as X } from '@phosphor-icons/react';
import { LoadingSpinner } from '../ui/Loading';
import { PRESET_NOTE_TAGS } from './tagUtils';

interface NoteComposerProps {
  error?: string;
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
  error, content, setContent,
  selectedTag, setSelectedTag,
  customTagInput, setCustomTagInput,
  isAddingCustomTag, setIsAddingCustomTag,
  isCreating,
  compact,
  onSubmit,
  onConfirmCustomTag,
}: NoteComposerProps) {
  const submitRef = React.useRef<HTMLDivElement>(null);
  const isPresetTag = PRESET_NOTE_TAGS.some((tag) => tag.name === selectedTag);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      submitRef.current?.querySelector('button')?.click();
    }
  };

  const handleCustomTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); onConfirmCustomTag(); }
    else if (e.key === 'Escape') { e.preventDefault(); setIsAddingCustomTag(false); setCustomTagInput(''); }
  };

  return (
    <div className="rounded-lg border border-line bg-surface p-4 space-y-3">
      <ErrorPopover message={error || ''} />
      <div className="flex items-center justify-between">
        <label htmlFor="quick-note-textarea" className="flex items-center gap-2 text-[10px] tracking-[0.14em] uppercase font-medium text-ink-muted">
          <Note className="h-3.5 w-3.5 text-ink-faint" />
          Nueva anotación rápida
        </label>
        <span className="text-[11px] text-ink-faint hidden sm:inline">
          Presiona <kbd className="px-1 py-0.5 rounded bg-surface-hover font-mono text-[10px] text-ink-soft">Ctrl+Enter</kbd> para guardar
        </span>
      </div>

      <textarea
        autoComplete="off"
        id="quick-note-textarea"
        rows={compact ? 2 : 3}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Escribe un apunte, observación conductual o recordatorio para este paciente..."
        className="w-full rounded-lg border border-line-strong bg-surface p-3 text-xs sm:text-sm text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-all resize-none leading-relaxed"
      />

      <div className="space-y-2 pt-1 border-t border-line-soft">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="quick-note-tag" className="text-[10px] tracking-[0.14em] uppercase font-medium text-ink-muted flex items-center gap-1">
            <Tag className="h-3 w-3 text-ink-faint" />
            Etiqueta:
          </label>
          <select
            id="quick-note-tag"
            value={isAddingCustomTag ? 'custom:' : `tag:${selectedTag}`}
            onChange={(e) => {
              if (e.target.value === 'custom:') {
                setIsAddingCustomTag(true);
              } else {
                setSelectedTag(e.target.value.slice(4));
                setIsAddingCustomTag(false);
                setCustomTagInput('');
              }
            }}
            className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
          >
            {PRESET_NOTE_TAGS.map((tag) => <option key={tag.name} value={`tag:${tag.name}`}>{tag.name}</option>)}
            {!isPresetTag && <option value={`tag:${selectedTag}`}>{selectedTag}</option>}
            <option value="custom:">Personalizada…</option>
          </select>
          {isAddingCustomTag && (
            <div className="inline-flex items-center gap-1 bg-success-tint border border-success-border rounded-lg p-0.5">
              <input
                autoComplete="off"
                type="text"
                placeholder="Nombre etiqueta..."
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
                aria-label="Confirmar etiqueta"
                className="p-1 text-brand-text hover:text-brand-deep-text disabled:opacity-40 focus-visible:ring-1 focus-visible:ring-brand-ring/30 focus-visible:outline-none rounded"
              >
                <Check className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => { setIsAddingCustomTag(false); setCustomTagInput(''); }}
                title="Cancelar"
                aria-label="Cancelar etiqueta personalizada"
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
          <div ref={submitRef}>
          <SubmitAction reason={!content.trim() ? 'Escribe el contenido de la nota.' : ''}
            type="button"
            onClick={() => onSubmit()}
            disabled={isCreating}
            className="primary-action disabled:bg-surface-hover disabled:text-ink-faint"
          >
            {isCreating ? (
              <><LoadingSpinner size="sm" className="text-current" />Guardando...</>
            ) : (
              <><Plus className="h-3.5 w-3.5" />Guardar Nota</>
            )}
          </SubmitAction>
          </div>
        </div>
      </div>
    </div>
  );
}
