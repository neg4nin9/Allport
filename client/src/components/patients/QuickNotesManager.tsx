import { useState, useMemo } from 'react';
import { MagnifyingGlassIcon as MagnifyingGlass, NoteIcon as Note, PlusIcon as Plus, XIcon as X } from '@phosphor-icons/react';
import type { QuickNote } from '../../types/patient';
import { getTagConfig } from './tagUtils';
import { useQuickNotes } from './useQuickNotes';
import { NoteComposer } from './NoteComposer';
import { NoteCard } from './NoteCard';
import { DeleteModal } from './DeleteModal';
import { Skeleton } from '../ui/Loading';
import { usePresence } from '../../hooks/usePresence';
import DynamicCollapsible from '../ui/DynamicCollapsible';

interface QuickNotesManagerProps {
  patientId: number;
  title?: string;
  notes: QuickNote[];
  loading?: boolean;
  compact?: boolean;
  onNoteCreated?: (note: QuickNote) => void;
  onNoteUpdated?: (note: QuickNote) => void;
  onNoteDeleted?: (noteId: number) => void;
  onNotify?: (message: string) => void;
}

export default function QuickNotesManager({
  patientId, title, notes, loading = false, compact = false,
  onNoteCreated, onNoteUpdated, onNoteDeleted, onNotify,
}: QuickNotesManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [tagFilter, setTagFilter] = useState('all');
  const [showComposer, setShowComposer] = useState(false);
  const composerPresence = usePresence(showComposer, 260);

  const qn = useQuickNotes({ patientId, onNoteCreated: (note) => { onNoteCreated?.(note); setShowComposer(false); }, onNoteUpdated, onNoteDeleted, onNotify });

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => { if (n.category_tag?.trim()) set.add(n.category_tag.trim()); });
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter((note) => {
        if (tagFilter !== 'all') {
          const tag = note.category_tag || 'General';
          if (tag.toLowerCase() !== tagFilter.toLowerCase()) return false;
        }
        if (searchTerm.trim()) {
          const term = searchTerm.toLowerCase();
          if (!note.content.toLowerCase().includes(term) && !(note.category_tag || '').toLowerCase().includes(term))
            return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [notes, tagFilter, searchTerm]);

  const noteCountsByTag = useMemo(() => {
    const counts = new Map<string, number>();
    notes.forEach((note) => {
      const tag = (note.category_tag || '').toLowerCase();
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    });
    return counts;
  }, [notes]);

  return (
    <div className="fade-enter space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        {title && <h3 className="text-base font-semibold text-ink">{title}</h3>}
        <button type="button" onClick={() => setShowComposer(!showComposer)} disabled={qn.isCreating}
          aria-expanded={showComposer} aria-controls="quick-note-composer" className="primary-action self-start flex-shrink-0 sm:self-auto">
          {showComposer ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          {showComposer ? 'Cerrar nota' : 'Nueva nota'}
        </button>
      </div>
      <div id="quick-note-composer">
        <DynamicCollapsible open={showComposer}>
          <div aria-hidden={!showComposer || composerPresence.exiting}>
            {composerPresence.mounted && (
              <NoteComposer
                error={qn.createError}
                content={qn.content} setContent={qn.setContent}
                selectedTag={qn.selectedTag} setSelectedTag={qn.setSelectedTag}
                customTagInput={qn.customTagInput} setCustomTagInput={qn.setCustomTagInput}
                isAddingCustomTag={qn.isAddingCustomTag} setIsAddingCustomTag={qn.setIsAddingCustomTag}
                isCreating={qn.isCreating}
                compact={compact}
                onSubmit={qn.handleCreateNote}
                onConfirmCustomTag={qn.handleConfirmCustomTag}
              />
            )}
          </div>
        </DynamicCollapsible>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <div className="relative flex-1 max-w-sm">
          <MagnifyingGlass className="absolute left-3 top-2.5 h-4 w-4 text-ink-faint" />
          <input
            autoComplete="off"
            type="text"
            aria-label="Buscar en notas rápidas"
            placeholder="Buscar en notas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-10 w-full pl-9 pr-10 py-2 rounded-lg border border-line-strong bg-surface text-xs text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Limpiar búsqueda de notas"
              className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded text-ink-faint hover:text-ink-soft text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              ×
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTagFilter('all')}
            aria-pressed={tagFilter === 'all'}
            className={`pressable min-h-9 shrink-0 rounded-md border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
              tagFilter === 'all'
                ? 'border-success-border bg-success-tint font-semibold text-brand-deep-text'
                : 'border-line bg-surface font-medium text-ink-muted hover:border-line-emphasis hover:bg-surface-raised'
            }`}
          >
            Todas ({notes.length})
          </button>
          {availableTags.map((tagName) => {
            const count = noteCountsByTag.get(tagName.toLowerCase()) ?? 0;
            const tagCfg = getTagConfig(tagName);
            const isSelected = tagFilter.toLowerCase() === tagName.toLowerCase();
            return (
              <button
                key={tagName}
                type="button"
                onClick={() => setTagFilter(tagName)}
                aria-pressed={isSelected}
                className={`pressable inline-flex min-h-9 items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border border-l-[3px] ${tagCfg.accent} transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-brand-ring/30 focus-visible:outline-none ${
                  isSelected
                    ? `${tagCfg.bg} ${tagCfg.text} ${tagCfg.border} ring-2 ring-brand-ring/30 font-semibold`
                    : 'bg-surface border-line text-ink-muted hover:bg-surface-raised hover:border-line-emphasis'
                }`}
              >
                {tagName} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" role="status" aria-label="Cargando notas">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-lg border border-line bg-surface p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-20" />
                <Skeleton tone="muted" className="h-3 w-24" />
              </div>
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="fade-enter rounded-lg border border-dashed border-line-emphasis bg-surface p-8 sm:p-12 text-center">
          <div className="mx-auto mb-3 w-10 h-10 rounded-lg bg-surface-muted border border-line flex items-center justify-center">
            <Note className="h-5 w-5 text-ink-faint" />
          </div>
          <h4 className="text-sm font-semibold text-ink mt-0">
            {searchTerm || tagFilter !== 'all' ? 'No hay notas con los filtros seleccionados' : 'Sin notas rápidas registradas'}
          </h4>
          <p className="mt-1.5 text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
            {searchTerm || tagFilter !== 'all'
              ? 'Intenta restablecer la búsqueda o el filtro de etiquetas.'
              : 'Escribe recordatorios rápidos, acuerdos con el paciente o pendientes que quieras consultar al instante.'}
          </p>
          {(searchTerm || tagFilter !== 'all') && <button type="button" onClick={() => { setSearchTerm(''); setTagFilter('all'); }} className="mt-3 min-h-[44px] rounded-md border border-line px-3 text-sm font-medium text-brand-deep-text focus-visible:ring-2 focus-visible:ring-brand-ring/40">
            Limpiar filtros
          </button>}
        </div>
      ) : (
        <div className="stagger-list space-y-3">
          {filteredNotes.map((note) => (
            <NoteCard
                error={qn.editingNoteId === note.id ? qn.editError : undefined}
              key={note.id}
              note={note}
              compact={compact}
              isEditing={qn.editingNoteId === note.id}
              editContent={qn.editContent}
              setEditContent={qn.setEditContent}
              editTag={qn.editTag}
              setEditTag={qn.setEditTag}
              isSavingEdit={qn.isSavingEdit}
              copiedId={qn.copiedId}
              onStartEdit={qn.handleStartEdit}
              onCancelEdit={qn.handleCancelEdit}
              onSaveEdit={qn.handleSaveEdit}
              onCopy={qn.handleCopyNote}
              onDelete={qn.setNoteToDelete}
            />
          ))}
        </div>
      )}

      {qn.noteToDelete && (
        <DeleteModal
          note={qn.noteToDelete}
          isDeleting={qn.isDeleting}
          onConfirm={qn.handleDeleteConfirm}
          onCancel={() => qn.setNoteToDelete(null)}
        />
      )}
    </div>
  );
}
