import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useDataRevision } from '@/db/data-revision';
import { noteRepository } from '../../data/note.repository';
import type { IdeaNoteEntity, SaveNoteInput } from '../../domain/note.entity';

export function useNotes() {
  const revision = useDataRevision();
  const [notes, setNotes] = useState<IdeaNoteEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const items = await noteRepository.getAll();
      setNotes(items);
      setError(null);
    } catch {
      setError('Catatan ide belum dapat dimuat.');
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

  const addNote = useCallback(async (input: SaveNoteInput): Promise<boolean> => {
    try {
      const next = await noteRepository.createNote(input);
      setNotes(next);
      setError(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Catatan ide belum tersimpan.');
      return false;
    }
  }, []);

  const editNote = useCallback(async (id: string, input: SaveNoteInput): Promise<boolean> => {
    try {
      const next = await noteRepository.updateNote(id, input);
      setNotes(next);
      setError(null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Perubahan catatan belum tersimpan.');
      return false;
    }
  }, []);

  const togglePin = useCallback(
    async (id: string): Promise<void> => {
      try {
        const next = await noteRepository.togglePin(id);
        setNotes(next);
        setError(null);
        void Haptics.selectionAsync().catch(() => {});
      } catch {
        setError('Status sematan belum dapat diubah.');
        await load();
      }
    },
    [load]
  );

  const removeNote = useCallback(async (id: string): Promise<boolean> => {
    try {
      const next = await noteRepository.deleteNote(id);
      setNotes(next);
      setError(null);
      return true;
    } catch {
      setError('Catatan ide belum dapat dihapus.');
      return false;
    }
  }, []);

  return {
    notes,
    isLoading,
    error,
    refresh: load,
    addNote,
    editNote,
    togglePin,
    removeNote,
  };
}
