export const CATEGORY_ASSIGNMENTS_KEY = 'category_assignments_v1';

export interface CategoryAssignments {
  agenda: Record<string, string>;
  weekly: Record<string, string>;
  tasks: Record<string, string>;
}

export const EMPTY_CATEGORY_ASSIGNMENTS: CategoryAssignments = {
  agenda: {},
  weekly: {},
  tasks: {},
};

const MAX_ASSIGNMENT_ENTRIES = 5000;

function parseIdRecord(value: unknown, label: string): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Pemetaan kategori ${label} tidak valid.`);
  }
  const out: Record<string, string> = {};
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_ASSIGNMENT_ENTRIES) {
    throw new Error(`Pemetaan kategori ${label} melebihi batas aman.`);
  }
  for (const [itemId, catId] of entries) {
    if (typeof itemId !== 'string' || !itemId.trim() || typeof catId !== 'string' || !catId.trim()) {
      throw new Error(`ID pemetaan kategori ${label} tidak valid.`);
    }
    out[itemId] = catId;
  }
  return out;
}

export function parseCategoryAssignmentsJson(raw: string): CategoryAssignments {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Pemetaan kategori bukan JSON yang valid.');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Format pemetaan kategori tidak valid.');
  }
  const rec = parsed as Record<string, unknown>;
  return {
    agenda: rec.agenda === undefined ? {} : parseIdRecord(rec.agenda, 'agenda'),
    weekly: rec.weekly === undefined ? {} : parseIdRecord(rec.weekly, 'jadwal rutin'),
    tasks: rec.tasks === undefined ? {} : parseIdRecord(rec.tasks, 'tugas'),
  };
}
