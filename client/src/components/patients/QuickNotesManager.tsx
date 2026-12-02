import { useState, useMemo } from 'react';
import { Search, StickyNote } from 'lucide-react';
import type { QuickNote } from '../../types/patient';
import { getTagConfig } from './tagUtils';
import { useQuickNotes } from './useQuickNotes';
import { NoteComposer } from './NoteComposer';
import { NoteCard } from './NoteCard';
import { DeleteModal } from './DeleteModal';

interface QuickNotesManagerProps {
  patientId: number;
  notes: QuickNote[];
  loading?: boolean;
  compact?: boolean;
  onNoteCreated?: (note: QuickNote) => void;
  onNoteUpdated?: (note: QuickNote) => void;
  onNoteDeleted?: (noteId: number) => void;
  onNotify?: (message: string) => void;
}

export default function QuickNotesManager({
  patientId, notes, loading = false, compact = false,
  onNoteCreated, onNoteUpdated, onNoteDeleted, onNotify,
}: QuickNotesManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [tagFilter, setTagFilter] = useState('all');

  const qn = useQuickNotes({ patientId, onNoteCreated, onNoteUpdated, onNoteDeleted, onNotify });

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

  return (
    <div className="space-y-4">
      <NoteComposer
        content={qn.content} setContent={qn.setContent}
        selectedTag={qn.selectedTag} setSelectedTag={qn.setSelectedTag}
        customTagInput={qn.customTagInput} setCustomTagInput={qn.setCustomTagInput}
        isAddingCustomTag={qn.isAddingCustomTag} setIsAddingCustomTag={qn.setIsAddingCustomTag}
        isCreating={qn.isCreating}
        compact={compact}
        onSubmit={qn.handleCreateNote}
        onConfirmCustomTag={qn.handleConfirmCustomTag}
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A39B91]" />
          <input
            type="text"
            placeholder="Buscar en notas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] text-xs text-[#2C2824] placeholder-[#A39B91] hover:border-[#C9C0B1] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2 text-[#A39B91] hover:text-[#5C554E] text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F5E4D]/30 rounded"
            >
              ×
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTagFilter('all')}
            className={`px-2.5 py-1 rounded text-xs transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none ${
              tagFilter === 'all'
                ? 'font-semibold bg-[#3F5E4D] text-white'
                : 'font-medium bg-[#FDFCFA] border border-[#E6E1D8] text-[#7A7269] hover:bg-[#F7F4EE] hover:border-[#D5CEC2]'
            }`}
          >
            Todas ({notes.length})
          </button>
          {availableTags.map((tagName) => {
            const count = notes.filter((n) => (n.category_tag || '').toLowerCase() === tagName.toLowerCase()).length;
            const tagCfg = getTagConfig(tagName);
            const isSelected = tagFilter.toLowerCase() === tagName.toLowerCase();
            return (
              <button
                key={tagName}
                type="button"
                onClick={() => setTagFilter(tagName)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus-visible:outline-none ${
                  isSelected
                    ? `${tagCfg.bg} ${tagCfg.text} ${tagCfg.border} ring-2 ring-[#3F5E4D]/30 font-semibold`
                    : 'bg-[#FDFCFA] border-[#E6E1D8] text-[#7A7269] hover:bg-[#F7F4EE] hover:border-[#D5CEC2]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${tagCfg.dot}`} />
                {tagName} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Notes List */}
      {loading ? (
        <div className="space-y-3" role="status" aria-label="Cargando notas">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-4 animate-pulse space-y-2">
              <div className="flex items-center justify-between">
                <div className="h-4 w-20 rounded bg-[#EDE9E0]" />
                <div className="h-3 w-24 rounded bg-[#F2EEE6]" />
              </div>
              <div className="h-10 w-full rounded bg-[#EDE9E0]" />
            </div>
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D5CEC2] bg-[#FDFCFA] p-8 sm:p-12 text-center">
          <div className="mx-auto mb-3 w-10 h-10 rounded-lg bg-[#F2EEE6] border border-[#E6E1D8] flex items-center justify-center">
            <StickyNote className="h-5 w-5 text-[#A39B91]" />
          </div>
          <h4 className="text-sm font-semibold text-[#2C2824] mt-0">
            {searchTerm || tagFilter !== 'all' ? 'No hay notas con los filtros seleccionados' : 'Sin notas rápidas registradas'}
          </h4>
          <p className="mt-1.5 text-xs text-[#7A7269] max-w-sm mx-auto leading-relaxed">
            {searchTerm || tagFilter !== 'all'
              ? 'Intenta restablecer la búsqueda o el filtro de etiquetas.'
              : 'Escribe recordatorios rápidos, acuerdos con el paciente o pendientes que quieras consultar al instante.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotes.map((note) => (
            <NoteCard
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
