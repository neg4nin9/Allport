import { useState } from 'react';
import type { QuickNote } from '../../types/patient';
import { patientService } from '../../services/patient.service';

interface UseQuickNotesOptions {
  patientId: number;
  onNoteCreated?: (note: QuickNote) => void;
  onNoteUpdated?: (note: QuickNote) => void;
  onNoteDeleted?: (noteId: number) => void;
  onNotify?: (message: string) => void;
}

export function useQuickNotes({
  patientId,
  onNoteCreated,
  onNoteUpdated,
  onNoteDeleted,
  onNotify,
}: UseQuickNotesOptions) {
  const [content, setContent] = useState('');
  const [selectedTag, setSelectedTag] = useState('General');
  const [customTagInput, setCustomTagInput] = useState('');
  const [isAddingCustomTag, setIsAddingCustomTag] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editTag, setEditTag] = useState('General');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [noteToDelete, setNoteToDelete] = useState<QuickNote | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [createError, setCreateError] = useState('');
  const [editError, setEditError] = useState('');

  const handleConfirmCustomTag = () => {
    const trimmed = customTagInput.trim();
    if (trimmed) setSelectedTag(trimmed);
    setCustomTagInput('');
    setIsAddingCustomTag(false);
  };

  const handleCreateNote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!content.trim() || isCreating) return;

    const finalTag = isAddingCustomTag && customTagInput.trim()
      ? customTagInput.trim()
      : selectedTag;

    setCreateError('');
    setIsCreating(true);
    try {
      const created = await patientService.createQuickNote(patientId, {
        content: content.trim(),
        category_tag: finalTag,
      });
      onNoteCreated?.(created);
      onNotify?.('Nota rápida guardada.');
      setContent('');
      if (isAddingCustomTag) {
        setCustomTagInput('');
        setIsAddingCustomTag(false);
      }
    } catch (err: any) {
      setCreateError(err?.message || 'Error al guardar la nota.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleStartEdit = (note: QuickNote) => {
    setEditError('');
    setEditingNoteId(note.id);
    setEditContent(note.content);
    setEditTag(note.category_tag || 'General');
  };

  const handleCancelEdit = () => {
    setEditError('');
    setEditingNoteId(null);
    setEditContent('');
    setEditTag('General');
  };

  const handleSaveEdit = async (noteId: number) => {
    if (!editContent.trim() || isSavingEdit) return;
    setEditError('');
    setIsSavingEdit(true);
    try {
      const updated = await patientService.updateQuickNote(noteId, {
        content: editContent.trim(),
        category_tag: editTag.trim(),
      });
      onNoteUpdated?.(updated);
      onNotify?.('Nota actualizada.');
      setEditingNoteId(null);
    } catch (err: any) {
      setEditError(err?.message || 'Error al actualizar la nota.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!noteToDelete) return;
    setIsDeleting(true);
    try {
      await patientService.deleteQuickNote(noteToDelete.id);
      onNoteDeleted?.(noteToDelete.id);
      onNotify?.('Nota rápida eliminada.');
      setNoteToDelete(null);
    } catch (err: any) {
      onNotify?.(err?.message || 'Error al eliminar la nota.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyNote = async (note: QuickNote) => {
    const flash = () => {
      setCopiedId(note.id);
      setTimeout(() => setCopiedId(null), 2000);
    };
    try {
      await navigator.clipboard.writeText(note.content);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = note.content;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    flash();
    onNotify?.('Nota copiada al portapapeles.');
  };

  return {
    content, setContent,
    selectedTag, setSelectedTag,
    customTagInput, setCustomTagInput,
    isAddingCustomTag, setIsAddingCustomTag,
    isCreating,
    createError, editError,
    handleCreateNote,
    handleConfirmCustomTag,
    editingNoteId,
    editContent, setEditContent,
    editTag, setEditTag,
    isSavingEdit,
    handleStartEdit,
    handleCancelEdit,
    handleSaveEdit,
    noteToDelete, setNoteToDelete,
    isDeleting,
    handleDeleteConfirm,
    copiedId,
    handleCopyNote,
  };
}
