import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { userSettings } from '@/db/schema';
import {
  MAX_NOTES,
  NOTES_STORAGE_KEY,
  deriveNoteTitle,
  parseIdeaNotesJson,
  sortIdeaNotes,
  type IdeaNoteEntity,
  type SaveNoteInput,
} from '../domain/note.entity';

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readNotesFromTx(connection: Pick<typeof db, 'select'>, strict = false): IdeaNoteEntity[] {
  const row = connection
    .select()
    .from(userSettings)
    .where(eq(userSettings.key, NOTES_STORAGE_KEY))
    .get();
  if (!row || !row.value) return [];
  try {
    return parseIdeaNotesJson(row.value);
  } catch (err) {
    if (strict) {
      throw new Error(
        err instanceof Error ? err.message : 'Data catatan ide rusak. Perubahan dibatalkan agar data tidak hilang.'
      );
    }
    return [];
  }
}

function writeNotesToTx(
  tx: Pick<typeof db, 'insert'>,
  notes: IdeaNoteEntity[],
  nowIso: string
): void {
  const serialized = JSON.stringify(sortIdeaNotes(notes));
  tx.insert(userSettings)
    .values({
      key: NOTES_STORAGE_KEY,
      value: serialized,
      updatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: userSettings.key,
      set: {
        value: serialized,
        updatedAt: nowIso,
      },
    })
    .run();
}

export const noteRepository = {
  async getAll(): Promise<IdeaNoteEntity[]> {
    return readNotesFromTx(db);
  },

  async createNote(input: SaveNoteInput): Promise<IdeaNoteEntity[]> {
    const cleanBody = input.body.trim();
    const cleanTitle = deriveNoteTitle(input.title, cleanBody);
    if (!cleanBody && !cleanTitle) {
      throw new Error('Tuliskan isi ide terlebih dahulu.');
    }
    const nowIso = new Date().toISOString();

    return db.transaction((tx) => {
      const current = readNotesFromTx(tx, true);
      if (current.length >= MAX_NOTES) {
        throw new Error(`Maksimal ${MAX_NOTES} catatan ide. Hapus catatan lama yang tidak terpakai.`);
      }
      const next: IdeaNoteEntity[] = [
        {
          id: generateId(),
          title: cleanTitle,
          body: cleanBody || cleanTitle,
          category: input.category ?? 'GENERAL',
          categoryId: input.categoryId?.trim() || null,
          isPinned: Boolean(input.isPinned),
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        ...current,
      ];
      writeNotesToTx(tx, next, nowIso);
      return sortIdeaNotes(next);
    });
  },

  async updateNote(id: string, input: SaveNoteInput): Promise<IdeaNoteEntity[]> {
    const cleanBody = input.body.trim();
    const cleanTitle = deriveNoteTitle(input.title, cleanBody);
    if (!cleanBody && !cleanTitle) {
      throw new Error('Isi ide tidak boleh kosong.');
    }
    const nowIso = new Date().toISOString();

    return db.transaction((tx) => {
      const current = readNotesFromTx(tx, true);
      const next = current.map((n) =>
        n.id === id
          ? {
              ...n,
              title: cleanTitle,
              body: cleanBody || cleanTitle,
              category: input.category ?? n.category,
              categoryId:
                input.categoryId !== undefined
                  ? (input.categoryId?.trim() || null)
                  : (n.categoryId ?? null),
              isPinned: input.isPinned ?? n.isPinned,
              updatedAt: nowIso,
            }
          : n
      );
      writeNotesToTx(tx, next, nowIso);
      return sortIdeaNotes(next);
    });
  },

  async togglePin(id: string): Promise<IdeaNoteEntity[]> {
    const nowIso = new Date().toISOString();
    return db.transaction((tx) => {
      const current = readNotesFromTx(tx, true);
      const next = current.map((n) =>
        n.id === id ? { ...n, isPinned: !n.isPinned, updatedAt: nowIso } : n
      );
      writeNotesToTx(tx, next, nowIso);
      return sortIdeaNotes(next);
    });
  },

  async deleteNote(id: string): Promise<IdeaNoteEntity[]> {
    const nowIso = new Date().toISOString();
    return db.transaction((tx) => {
      const current = readNotesFromTx(tx, true);
      const next = current.filter((n) => n.id !== id);
      writeNotesToTx(tx, next, nowIso);
      return sortIdeaNotes(next);
    });
  },
};
