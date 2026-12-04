import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { userSettings } from '@/db/schema';
import { isDateOnly } from '@/shared/utils/local-date';
import {
  HABITS_STORAGE_KEY,
  MAX_HABITS,
  parseHabitsJson,
  toggleHabitDate,
  type CreateHabitInput,
  type HabitEntity,
} from '../domain/habit.entity';

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `habit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readHabitsFromTx(connection: Pick<typeof db, 'select'>, strict = false): HabitEntity[] {
  const row = connection
    .select()
    .from(userSettings)
    .where(eq(userSettings.key, HABITS_STORAGE_KEY))
    .get();
  if (!row || !row.value) return [];
  try {
    return parseHabitsJson(row.value);
  } catch (err) {
    if (strict) {
      throw new Error(
        err instanceof Error ? err.message : 'Data kebiasaan rusak. Perubahan dibatalkan agar data tidak hilang.'
      );
    }
    return [];
  }
}

function writeHabitsToTx(
  tx: Pick<typeof db, 'insert'>,
  habits: HabitEntity[],
  nowIso: string
): void {
  const serialized = JSON.stringify(habits);
  tx.insert(userSettings)
    .values({
      key: HABITS_STORAGE_KEY,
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

export const habitRepository = {
  async getAll(): Promise<HabitEntity[]> {
    return readHabitsFromTx(db);
  },

  async createHabit(input: CreateHabitInput): Promise<HabitEntity[]> {
    const title = input.title.trim();
    if (!title) throw new Error('Nama kebiasaan tidak boleh kosong.');
    const nowIso = new Date().toISOString();

    return db.transaction((tx) => {
      const current = readHabitsFromTx(tx, true);
      if (current.length >= MAX_HABITS) {
        throw new Error(`Maksimal ${MAX_HABITS} kebiasaan harian agar tetap fokus dan ringan.`);
      }
      const next: HabitEntity[] = [
        ...current,
        {
          id: generateId(),
          title,
          icon: input.icon,
          tone: input.tone,
          completedDates: [],
          createdAt: nowIso,
        },
      ];
      writeHabitsToTx(tx, next, nowIso);
      return next;
    });
  },

  async updateHabit(id: string, input: CreateHabitInput): Promise<HabitEntity[]> {
    const title = input.title.trim();
    if (!title) throw new Error('Nama kebiasaan tidak boleh kosong.');
    const nowIso = new Date().toISOString();

    return db.transaction((tx) => {
      const current = readHabitsFromTx(tx, true);
      const next = current.map((h) =>
        h.id === id ? { ...h, title, icon: input.icon, tone: input.tone } : h
      );
      writeHabitsToTx(tx, next, nowIso);
      return next;
    });
  },

  async deleteHabit(id: string): Promise<HabitEntity[]> {
    const nowIso = new Date().toISOString();
    return db.transaction((tx) => {
      const current = readHabitsFromTx(tx, true);
      const next = current.filter((h) => h.id !== id);
      writeHabitsToTx(tx, next, nowIso);
      return next;
    });
  },

  async toggleCompletion(id: string, date: string): Promise<HabitEntity[]> {
    if (!isDateOnly(date)) {
      throw new Error('Format tanggal kebiasaan tidak valid (TTTT-BB-HH).');
    }
    const nowIso = new Date().toISOString();
    return db.transaction((tx) => {
      const current = readHabitsFromTx(tx, true);
      const next = current.map((h) => (h.id === id ? toggleHabitDate(h, date) : h));
      writeHabitsToTx(tx, next, nowIso);
      return next;
    });
  },
};
