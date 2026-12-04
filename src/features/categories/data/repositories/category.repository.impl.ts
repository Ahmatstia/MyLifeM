import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, targets, userSettings } from '@/db/schema';
import { NOTES_STORAGE_KEY, parseIdeaNotesJson } from '@/features/notes/domain/note.entity';
import { normalizeCategoryName } from '../../domain/entities/category.entity';
import { categoryAssignmentStore } from '../category-assignment-store';
import { notifyCategoryChanges } from '../category-changes';
import type { CategoryRepository } from '../../domain/repositories/category.repository';
import type {
  CategoryEntity,
  CategoryWithCount,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../../domain/entities/category.entity';

function hasDuplicateName(connection: Pick<typeof db, 'select'>, name: string, excludeId?: string): boolean {
  const normalized = normalizeCategoryName(name);
  return connection.select({ id: categories.id, name: categories.name }).from(categories).all()
    .some(category => category.id !== excludeId && normalizeCategoryName(category.name) === normalized);
}

export class CategoryRepositoryImpl implements CategoryRepository {
  async getAll(): Promise<CategoryWithCount[]> {
    const allCategories = await db.select().from(categories);
    const allTargets = await db.select({ categoryId: targets.categoryId }).from(targets);
    const assignments = categoryAssignmentStore.readAll();

    const targetCounts = new Map<string, number>();
    const totalCounts = new Map<string, number>();
    const bumpTotal = (catId: string | null | undefined) => {
      if (!catId) return;
      totalCounts.set(catId, (totalCounts.get(catId) || 0) + 1);
    };

    for (const t of allTargets) {
      if (t.categoryId) {
        targetCounts.set(t.categoryId, (targetCounts.get(t.categoryId) || 0) + 1);
        bumpTotal(t.categoryId);
      }
    }
    for (const catId of Object.values(assignments.agenda)) bumpTotal(catId);
    for (const catId of Object.values(assignments.weekly)) bumpTotal(catId);
    for (const catId of Object.values(assignments.tasks)) bumpTotal(catId);

    const notesRow = db.select().from(userSettings).where(eq(userSettings.key, NOTES_STORAGE_KEY)).get();
    if (notesRow?.value) {
      try {
        for (const note of parseIdeaNotesJson(notesRow.value)) bumpTotal(note.categoryId);
      } catch {
        // Abaikan jika JSON catatan tidak valid
      }
    }

    return allCategories
      .map((c) => ({
        id: c.id,
        name: c.name,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        targetCount: targetCounts.get(c.id) || 0,
        usageCount: totalCounts.get(c.id) || 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }

  async getById(id: string): Promise<CategoryEntity | null> {
    const rows = await db.select().from(categories).where(eq(categories.id, id));
    if (rows.length === 0) return null;
    const c = rows[0];
    return {
      id: c.id,
      name: c.name,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  async isNameDuplicate(name: string, excludeId?: string): Promise<boolean> {
    return hasDuplicateName(db, name, excludeId);
  }

  async create(input: CreateCategoryInput): Promise<CategoryEntity> {
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new Error('Nama kategori wajib diisi.');
    }

    const now = new Date().toISOString();
    const id = `cat-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const created = db.transaction(tx => {
      if (hasDuplicateName(tx, cleanName)) throw new Error(`Kategori "${cleanName}" sudah ada.`);
      const category = { id, name: cleanName, createdAt: now, updatedAt: now };
      tx.insert(categories).values(category).run();
      return category;
    });
    notifyCategoryChanges();
    return created;
  }

  async update(id: string, input: UpdateCategoryInput): Promise<CategoryEntity> {
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new Error('Nama kategori tidak boleh kosong.');
    }

    const now = new Date().toISOString();
    const updated = db.transaction(tx => {
      const existing = tx.select().from(categories).where(eq(categories.id, id)).get();
      if (!existing) throw new Error('Kategori tidak ditemukan.');
      if (hasDuplicateName(tx, cleanName, id)) throw new Error(`Kategori "${cleanName}" sudah digunakan.`);
      tx.update(categories).set({ name: cleanName, updatedAt: now }).where(eq(categories.id, id)).run();
      return { id, name: cleanName, createdAt: existing.createdAt, updatedAt: now };
    });
    notifyCategoryChanges();
    return updated;
  }

  async delete(id: string): Promise<{ success: boolean; message?: string }> {
    const result = db.transaction((tx): { success: boolean; message?: string } => {
      const usedTargets = tx
        .select({ id: targets.id, title: targets.title })
        .from(targets)
        .where(eq(targets.categoryId, id))
        .all();

      if (usedTargets.length > 0) {
        return {
          success: false,
          message: `Kategori tidak dapat dihapus karena sedang digunakan oleh ${usedTargets.length} target (${usedTargets.map((t) => t.title).slice(0, 2).join(', ')}${usedTargets.length > 2 ? '...' : ''}).`,
        };
      }

      tx.delete(categories).where(eq(categories.id, id)).run();
      categoryAssignmentStore.clearCategoryId(id, tx);

      // Bersihkan referensi categoryId yatim pada Catatan Ide agar backup tetap bersih
      const notesRow = tx.select().from(userSettings).where(eq(userSettings.key, NOTES_STORAGE_KEY)).get();
      if (notesRow?.value) {
        try {
          const parsedNotes = parseIdeaNotesJson(notesRow.value);
          let dirty = false;
          const cleaned = parsedNotes.map((note) => {
            if (note.categoryId === id) {
              dirty = true;
              return { ...note, categoryId: null };
            }
            return note;
          });
          if (dirty) {
            const now = new Date().toISOString();
            tx.update(userSettings)
              .set({ value: JSON.stringify(cleaned), updatedAt: now })
              .where(eq(userSettings.key, NOTES_STORAGE_KEY))
              .run();
          }
        } catch {
          // Abaikan jika JSON catatan tidak dapat diparsing
        }
      }

      return { success: true };
    });

    if (result.success) {
      notifyCategoryChanges();
    }
    return result;
  }
}

export const categoryRepository = new CategoryRepositoryImpl();
