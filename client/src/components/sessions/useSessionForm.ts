import { useState, useEffect, type FormEvent } from 'react';
import { sessionService } from '../../services/session.service';
import { sessionTemplateService } from '../../services/session-template.service';
import type { SessionItem, CreateSessionData, UpdateSessionData } from '../../types/session';
import type { SessionTemplate } from '../../types/session-template';
import { formatLocalDateKey } from '../../utils/dateFormat';

interface SessionFormOptions {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (session: SessionItem) => void;
  patientId: number;
  sessionToEdit?: SessionItem | null;
}

export function useSessionForm({ isOpen, onClose, onSaved, patientId, sessionToEdit }: SessionFormOptions) {
  const isEditing = Boolean(sessionToEdit);

  const [formData, setFormData] = useState({
    session_date: formatLocalDateKey(),
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
    general_notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<SessionTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  useEffect(() => {
    if (sessionToEdit) {
      setFormData({
        session_date: sessionToEdit.session_date || formatLocalDateKey(),
        subjective: sessionToEdit.subjective || '',
        objective: sessionToEdit.objective || '',
        assessment: sessionToEdit.assessment || '',
        plan: sessionToEdit.plan || '',
        general_notes: sessionToEdit.general_notes || '',
      });
    } else {
      setFormData({
        session_date: formatLocalDateKey(),
        subjective: '',
        objective: '',
        assessment: '',
        plan: '',
        general_notes: '',
      });
    }
    setError(null);
    setSelectedTemplateId('');
  }, [sessionToEdit, isOpen]);

  useEffect(() => {
    if (isOpen && !sessionToEdit) {
      sessionTemplateService.getAll().then(setTemplates).catch(() => setTemplates([]));
    }
  }, [isOpen, sessionToEdit]);

  function applyTemplate(id: string) {
    setSelectedTemplateId(id);
    if (!id) return;
    const tpl = templates.find((t) => String(t.id) === id);
    if (!tpl) return;
    setFormData((prev) => ({
      ...prev,
      subjective: tpl.subjective ?? '',
      objective: tpl.objective ?? '',
      assessment: tpl.assessment ?? '',
      plan: tpl.plan ?? '',
      general_notes: tpl.notes ?? '',
    }));
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isEditing && sessionToEdit) {
        const updatePayload: UpdateSessionData = {
          session_date: formData.session_date,
          subjective: formData.subjective.trim() || null,
          objective: formData.objective.trim() || null,
          assessment: formData.assessment.trim() || null,
          plan: formData.plan.trim() || null,
          general_notes: formData.general_notes.trim() || null,
        };
        const updated = await sessionService.update(sessionToEdit.id, updatePayload);
        onSaved(updated);
      } else {
        const createPayload: CreateSessionData = {
          patient_id: patientId,
          session_date: formData.session_date,
          subjective: formData.subjective.trim() || null,
          objective: formData.objective.trim() || null,
          assessment: formData.assessment.trim() || null,
          plan: formData.plan.trim() || null,
          general_notes: formData.general_notes.trim() || null,
        };
        const created = await sessionService.create(createPayload);
        onSaved(created);
      }
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error al guardar la sesión clínica';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return {
    isEditing, formData, setFormData, loading, error, setError,
    templates, selectedTemplateId, applyTemplate, handleSubmit,
  };
}
