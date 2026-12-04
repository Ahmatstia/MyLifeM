import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';
import type { AgendaEventType } from '@/features/agenda/domain/entities/agenda.entity';
import type { WeeklyScheduleType } from '@/features/agenda/domain/entities/weekly-schedule.entity';

export interface CategoryTone {
  bg: string;
  ink: string;
  border: string;
}

const BOTANICAL_CATEGORY_TONES: CategoryTone[] = [
  { bg: botanical.tealSoft, ink: botanical.petrol, border: botanical.teal },
  { bg: botanical.citron, ink: botanical.petrol, border: botanical.petrol },
  { bg: botanical.peach, ink: botanical.petrol, border: botanical.petrol },
  { bg: botanical.petrol, ink: botanical.citron, border: botanical.petrol },
];

export const NEUTRAL_CATEGORY_TONE: CategoryTone = {
  bg: botanical.ivorySand,
  ink: botanical.ink,
  border: botanical.ivoryLine,
};

function hashKey(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Mengembalikan pasangan warna Botanical Pop yang konsisten untuk sebuah kategori
 * di semua layar (Target, Kalender, Rutin, Tugas Cepat, dan Catatan Ide).
 */
export function getCategoryTone(key: string | null | undefined): CategoryTone {
  const clean = (key ?? '').trim().toLowerCase();
  if (!clean || clean === 'umum' || clean === 'general') {
    return NEUTRAL_CATEGORY_TONE;
  }
  if (clean.includes('belajar') || clean.includes('learning') || clean.includes('studi') || clean.includes('kuliah')) {
    return BOTANICAL_CATEGORY_TONES[0];
  }
  if (clean.includes('karier') || clean.includes('kerja') || clean.includes('work') || clean.includes('bisnis') || clean.includes('ide')) {
    return BOTANICAL_CATEGORY_TONES[1];
  }
  if (clean.includes('pribadi') || clean.includes('olahraga') || clean.includes('kesehatan') || clean.includes('personal') || clean.includes('keluarga')) {
    return BOTANICAL_CATEGORY_TONES[2];
  }
  return BOTANICAL_CATEGORY_TONES[hashKey(clean) % BOTANICAL_CATEGORY_TONES.length];
}

export function mapCategoryNameToEventType(name: string): AgendaEventType {
  const n = name.trim().toLowerCase();
  if (n.includes('belajar') || n.includes('kuliah') || n.includes('studi') || n.includes('baca') || n.includes('skripsi')) {
    return 'LEARNING';
  }
  if (n.includes('rapat') || n.includes('meeting') || n.includes('diskusi')) {
    return 'MEETING';
  }
  if (n.includes('pribadi') || n.includes('olahraga') || n.includes('kesehatan') || n.includes('keluarga') || n.includes('ibadah') || n.includes('hobi')) {
    return 'PERSONAL';
  }
  return 'WORK';
}

export function mapCategoryNameToWeeklyType(name: string): WeeklyScheduleType {
  const n = name.trim().toLowerCase();
  if (n.includes('kuliah') || n.includes('kelas') || n.includes('kampus')) {
    return 'COLLEGE';
  }
  if (n.includes('belajar') || n.includes('studi') || n.includes('kursus') || n.includes('skripsi')) {
    return 'STUDY';
  }
  if (n.includes('kerja') || n.includes('karier') || n.includes('bisnis') || n.includes('proyek') || n.includes('kantor')) {
    return 'WORK';
  }
  if (n.includes('pribadi') || n.includes('keluarga') || n.includes('hobi')) {
    return 'PERSONAL';
  }
  return 'ROUTINE';
}
