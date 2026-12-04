import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useDataRevision } from '@/db/data-revision';
import { habitRepository } from '../../data/habit.repository';
import {
  toggleHabitDate,
  type CreateHabitInput,
  type HabitEntity,
} from '../../domain/habit.entity';

export function useHabits() {
  const revision = useDataRevision();
  const [habits, setHabits] = useState<HabitEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const items = await habitRepository.getAll();
      setHabits(items);
      setError(null);
    } catch {
      setError('Kebiasaan harian belum dapat dimuat.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, revision]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const addHabit = useCallback(async (input: CreateHabitInput): Promise<boolean> => {
    try {
      const next = await habitRepository.createHabit(input);
      setHabits(next);
      setError(null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kebiasaan belum tersimpan.');
      return false;
    }
  }, []);

  const editHabit = useCallback(async (id: string, input: CreateHabitInput): Promise<boolean> => {
    try {
      const next = await habitRepository.updateHabit(id, input);
      setHabits(next);
      setError(null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Perubahan kebiasaan belum tersimpan.');
      return false;
    }
  }, []);

  const removeHabit = useCallback(async (id: string): Promise<boolean> => {
    try {
      const next = await habitRepository.deleteHabit(id);
      setHabits(next);
      setError(null);
      return true;
    } catch {
      setError('Kebiasaan belum dapat dihapus.');
      return false;
    }
  }, []);

  const toggleHabit = useCallback(
    async (id: string, date: string): Promise<void> => {
      setHabits((prev) => prev.map((h) => (h.id === id ? toggleHabitDate(h, date) : h)));
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      try {
        const committed = await habitRepository.toggleCompletion(id, date);
        setHabits(committed);
        setError(null);
      } catch {
        setError('Status kebiasaan belum tersimpan.');
        await load();
      }
    },
    [load]
  );

  return {
    habits,
    isLoading,
    error,
    refresh: load,
    addHabit,
    editHabit,
    removeHabit,
    toggleHabit,
  };
}
