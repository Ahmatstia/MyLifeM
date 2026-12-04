import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, userSettings } from '@/db/schema';
import {
  CATEGORY_ASSIGNMENTS_KEY,
  EMPTY_CATEGORY_ASSIGNMENTS,
  parseCategoryAssignmentsJson,
  type CategoryAssignments,
} from '../domain/category-assignments';

type DbHandle = Pick<typeof db, 'select' | 'insert' | 'update' | 'delete'>;

function readAssignments(conn: DbHandle = db, strict = false): CategoryAssignments {
  const row = conn
    .select()
    .from(userSettings)
    .where(eq(userSettings.key, CATEGORY_ASSIGNMENTS_KEY))
    .get();
  if (!row?.value) {
    return { agenda: {}, weekly: {}, tasks: {} };
  }
  try {
    return parseCategoryAssignmentsJson(row.value);
  } catch (err) {
    if (strict) {
      throw new Error(
        err instanceof Error ? err.message : 'Pemetaan kategori rusak. Perubahan dibatalkan agar data tidak hilang.'
      );
    }
    return { ...EMPTY_CATEGORY_ASSIGNMENTS, agenda: {}, weekly: {}, tasks: {} };
  }
}

function writeAssignments(next: CategoryAssignments, conn: DbHandle = db): void {
  const now = new Date().toISOString();
  const value = JSON.stringify(next);
  conn
    .insert(userSettings)
    .values({ key: CATEGORY_ASSIGNMENTS_KEY, value, updatedAt: now })
    .onConflictDoUpdate({
      target: userSettings.key,
      set: { value, updatedAt: now },
    })
    .run();
}

export const categoryAssignmentStore = {
  readAll(conn: DbHandle = db): CategoryAssignments {
    return readAssignments(conn);
  },

  getCategoryNameMap(conn: DbHandle = db): Map<string, string> {
    const rows = conn.select({ id: categories.id, name: categories.name }).from(categories).all();
    const map = new Map<string, string>();
    for (const r of rows) {
      map.set(r.id, r.name);
    }
    return map;
  },

  setAgendaCategory(eventId: string, categoryId: string | null, conn: DbHandle = db): void {
    const current = readAssignments(conn, true);
    if (categoryId && categoryId.trim()) {
      current.agenda[eventId] = categoryId.trim();
    } else {
      delete current.agenda[eventId];
    }
    writeAssignments(current, conn);
  },

  removeAgendaCategory(eventId: string, conn: DbHandle = db): void {
    const current = readAssignments(conn);
    if (Object.hasOwn(current.agenda, eventId)) {
      delete current.agenda[eventId];
      writeAssignments(current, conn);
    }
  },

  setWeeklyCategory(scheduleId: string, categoryId: string | null, conn: DbHandle = db): void {
    const current = readAssignments(conn, true);
    if (categoryId && categoryId.trim()) {
      current.weekly[scheduleId] = categoryId.trim();
    } else {
      delete current.weekly[scheduleId];
    }
    writeAssignments(current, conn);
  },

  setWeeklyCategoriesBatch(entries: { scheduleId: string; categoryId: string | null }[], conn: DbHandle = db): void {
    if (entries.length === 0) return;
    const current = readAssignments(conn, true);
    let dirty = false;
    for (const { scheduleId, categoryId } of entries) {
      if (categoryId && categoryId.trim()) {
        current.weekly[scheduleId] = categoryId.trim();
        dirty = true;
      } else if (Object.hasOwn(current.weekly, scheduleId)) {
        delete current.weekly[scheduleId];
        dirty = true;
      }
    }
    if (dirty) writeAssignments(current, conn);
  },

  removeWeeklyCategory(scheduleId: string, conn: DbHandle = db): void {
    const current = readAssignments(conn);
    if (Object.hasOwn(current.weekly, scheduleId)) {
      delete current.weekly[scheduleId];
      writeAssignments(current, conn);
    }
  },

  setTaskCategory(taskId: string, categoryId: string | null, conn: DbHandle = db): void {
    const current = readAssignments(conn, true);
    if (categoryId && categoryId.trim()) {
      current.tasks[taskId] = categoryId.trim();
    } else {
      delete current.tasks[taskId];
    }
    writeAssignments(current, conn);
  },

  removeTaskCategory(taskId: string, conn: DbHandle = db): void {
    const current = readAssignments(conn);
    if (Object.hasOwn(current.tasks, taskId)) {
      delete current.tasks[taskId];
      writeAssignments(current, conn);
    }
  },

  clearCategoryId(categoryId: string, conn: DbHandle = db): void {
    const current = readAssignments(conn);
    let dirty = false;
    for (const [k, v] of Object.entries(current.agenda)) {
      if (v === categoryId) {
        delete current.agenda[k];
        dirty = true;
      }
    }
    for (const [k, v] of Object.entries(current.weekly)) {
      if (v === categoryId) {
        delete current.weekly[k];
        dirty = true;
      }
    }
    for (const [k, v] of Object.entries(current.tasks)) {
      if (v === categoryId) {
        delete current.tasks[k];
        dirty = true;
      }
    }
    if (dirty) writeAssignments(current, conn);
  },
};
