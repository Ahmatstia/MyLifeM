export const NOTES_STORAGE_KEY = 'idea_notes_v1';
export const MAX_NOTES = 200;

export type NoteCategory = 'IDEA' | 'WORK' | 'LEARNING' | 'GENERAL';

export interface IdeaNoteEntity {
  id: string;
  title: string;
  body: string;
  category: NoteCategory;
  /** ID kategori master dari Pengaturan (null = Umum / belum dikategorikan). */
  categoryId?: string | null;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveNoteInput {
  title?: string;
  body: string;
  category?: NoteCategory;
  categoryId?: string | null;
  isPinned?: boolean;
}

export const NOTE_CATEGORIES: {
  key: NoteCategory;
  label: string;
}[] = [
  { key: 'IDEA', label: 'Ide' },
  { key: 'WORK', label: 'Karya' },
  { key: 'LEARNING', label: 'Belajar' },
  { key: 'GENERAL', label: 'Umum' },
];

const VALID_CATEGORIES = new Set<string>(['IDEA', 'WORK', 'LEARNING', 'GENERAL']);

/**
 * Jika pengguna hanya menulis isi singkat (quick capture) tanpa judul terpisah,
 * ambil baris pertama sebagai judul tampilan agar kartu tetap rapi dan mudah dipindai.
 */
export function deriveNoteTitle(title: string | undefined, body: string): string {
  const cleanTitle = (title ?? '').trim();
  if (cleanTitle) return cleanTitle;
  const firstLine = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean);
  if (!firstLine) return '';
  return firstLine.length > 64 ? `${firstLine.slice(0, 61).trimEnd()}…` : firstLine;
}

export function sortIdeaNotes(notes: IdeaNoteEntity[]): IdeaNoteEntity[] {
  return [...notes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function filterIdeaNotes(
  notes: IdeaNoteEntity[],
  query: string,
  filter: 'ALL' | 'PINNED' | 'UNCATEGORIZED' | string,
  validCategoryIds?: Set<string>
): IdeaNoteEntity[] {
  const q = query.trim().toLowerCase();
  return sortIdeaNotes(notes).filter((note) => {
    if (filter === 'PINNED' && !note.isPinned) return false;
    if (filter === 'UNCATEGORIZED') {
      const hasValidMaster =
        Boolean(note.categoryId) &&
        (!validCategoryIds || validCategoryIds.has(note.categoryId!));
      if (hasValidMaster) return false;
    } else if (filter !== 'ALL' && filter !== 'PINNED') {
      if (note.categoryId !== filter && note.category !== filter) return false;
    }
    if (!q) return true;
    return (
      note.title.toLowerCase().includes(q) ||
      note.body.toLowerCase().includes(q)
    );
  });
}

export function parseIdeaNotesJson(raw: string): IdeaNoteEntity[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Catatan ide bukan JSON yang valid.');
  }
  if (!Array.isArray(parsed)) {
    throw new Error('Catatan ide harus berupa daftar.');
  }
  if (parsed.length > MAX_NOTES * 2) {
    throw new Error('Jumlah catatan ide melebihi batas aman.');
  }

  const seenIds = new Set<string>();
  const notes: IdeaNoteEntity[] = [];

  for (const item of parsed) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new Error('Format catatan ide tidak valid.');
    }
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    const rawBody = typeof rec.body === 'string' ? rec.body.trim() : '';
    const rawTitle = typeof rec.title === 'string' ? rec.title.trim() : '';
    const title = deriveNoteTitle(rawTitle, rawBody);
    const body = rawBody || rawTitle;

    if (!id || seenIds.has(id) || !body) {
      throw new Error('Catatan ide memerlukan ID unik dan isi yang tidak kosong.');
    }

    const category: NoteCategory =
      typeof rec.category === 'string' && VALID_CATEGORIES.has(rec.category)
        ? (rec.category as NoteCategory)
        : 'GENERAL';
    const categoryId =
      typeof rec.categoryId === 'string' && rec.categoryId.trim()
        ? rec.categoryId.trim()
        : null;
    const isPinned = Boolean(rec.isPinned);
    const createdAt =
      typeof rec.createdAt === 'string' && rec.createdAt.trim()
        ? rec.createdAt
        : new Date().toISOString();
    const updatedAt =
      typeof rec.updatedAt === 'string' && rec.updatedAt.trim()
        ? rec.updatedAt
        : createdAt;

    seenIds.add(id);
    notes.push({
      id,
      title,
      body,
      category,
      categoryId,
      isPinned,
      createdAt,
      updatedAt,
    });
  }

  return sortIdeaNotes(notes);
}
