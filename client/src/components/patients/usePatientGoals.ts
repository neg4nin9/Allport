import { useCallback, useEffect, useState } from 'react';
import { patientService } from '../../services/patient.service';
import type { TherapeuticGoal } from '../../types/patient';

interface Options {
  patientId: number;
  onNotify?: (message: string) => void;
  onCountChange?: (count: number) => void;
}

export function usePatientGoals({ patientId, onNotify, onCountChange }: Options) {
  const [goals, setGoals] = useState<TherapeuticGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [goalToEdit, setGoalToEdit] = useState<TherapeuticGoal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<TherapeuticGoal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState(false);
  const [updatingGoalId, setUpdatingGoalId] = useState<number | null>(null);

  const loadGoals = useCallback(async () => {
    if (!patientId || Number.isNaN(patientId)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await patientService.getGoals(patientId);
      setGoals(data);
      onCountChange?.(data.length);
    } catch (err: any) {
      setError(err?.message || 'No se pudieron cargar los objetivos terapéuticos.');
    } finally {
      setLoading(false);
    }
  }, [patientId, onCountChange]);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  useEffect(() => {
    onCountChange?.(goals.length);
  }, [goals.length, onCountChange]);

  const handleOpenNew = () => {
    setGoalToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (goal: TherapeuticGoal) => {
    setGoalToEdit(goal);
    setIsModalOpen(true);
  };

  const handleGoalSaved = (saved: TherapeuticGoal) => {
    setGoals((prev) => {
      const exists = prev.some((g) => g.id === saved.id);
      return exists ? prev.map((g) => (g.id === saved.id ? saved : g)) : [saved, ...prev];
    });
    onNotify?.(
      goalToEdit
        ? 'Objetivo terapéutico actualizado.'
        : 'Nuevo objetivo terapéutico registrado.',
    );
    setGoalToEdit(null);
  };

  const handleMarkAchieved = async (goal: TherapeuticGoal) => {
    if (goal.status === 'achieved' || updatingGoalId !== null) return;
    setUpdatingGoalId(goal.id);
    try {
      const updated = await patientService.updateGoal(patientId, goal.id, {
        status: 'achieved',
      });
      setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      onNotify?.('Objetivo marcado como conseguido.');
    } catch (err: any) {
      onNotify?.(err?.message || 'No se pudo actualizar el estado del objetivo.');
    } finally {
      setUpdatingGoalId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!goalToDelete) return;
    setDeletingGoal(true);
    try {
      await patientService.deleteGoal(patientId, goalToDelete.id);
      setGoals((prev) => prev.filter((g) => g.id !== goalToDelete.id));
      onNotify?.('Objetivo terapéutico eliminado.');
      setGoalToDelete(null);
    } catch (err: any) {
      onNotify?.(err?.message || 'No se pudo eliminar el objetivo terapéutico.');
    } finally {
      setDeletingGoal(false);
    }
  };

  return {
    goals, loading, error, loadGoals, isModalOpen, setIsModalOpen, goalToEdit, setGoalToEdit,
    goalToDelete, setGoalToDelete, deletingGoal, updatingGoalId, handleOpenNew, handleOpenEdit,
    handleGoalSaved, handleMarkAchieved, handleConfirmDelete,
  };
}
