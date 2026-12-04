import { isDateOnly, shiftDate } from '@/shared/utils/local-date';

export const HABITS_STORAGE_KEY = 'daily_habits_v1';
export const MAX_HABITS = 24;

export type HabitTone = 'citron' | 'teal' | 'peach';
export type HabitIconKey = 'sparkles' | 'book' | 'heart' | 'droplet' | 'dumbbell' | 'moon';

export interface HabitEntity {
  id: string;
  title: string;
  icon: HabitIconKey;
  tone: HabitTone;
  completedDates: string[];
  createdAt: string;
}

export interface CreateHabitInput {
  title: string;
  icon: HabitIconKey;
  tone: HabitTone;
}

export interface HabitTemplate {
  title: string;
  icon: HabitIconKey;
  tone: HabitTone;
}

export const HABIT_TEMPLATES: HabitTemplate[] = [
  { title: 'Baca 15 menit', icon: 'book', tone: 'citron' },
  { title: 'Tilawah harian', icon: 'moon', tone: 'teal' },
  { title: 'Olahraga ringan', icon: 'dumbbell', tone: 'peach' },
  { title: 'Minum 8 gelas', icon: 'droplet', tone: 'teal' },
];

const VALID_TONES = new Set<string>(['citron', 'teal', 'peach']);
const VALID_ICONS = new Set<string>(['sparkles', 'book', 'heart', 'droplet', 'dumbbell', 'moon']);
const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export function parseHabitsJson(raw: string): HabitEntity[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Daftar kebiasaan harian bukan JSON yang valid.');
  }
  if (!Array.isArray(parsed)) {
    throw new Error('Daftar kebiasaan harian harus berupa array.');
  }
  if (parsed.length > MAX_HABITS * 2) {
    throw new Error('Jumlah kebiasaan harian melebihi batas aman.');
  }

  const seenIds = new Set<string>();
  const habits: HabitEntity[] = [];

  for (const item of parsed) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new Error('Format item kebiasaan tidak valid.');
    }
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    const icon = typeof rec.icon === 'string' && VALID_ICONS.has(rec.icon)
      ? (rec.icon as HabitIconKey)
      : 'sparkles';
    const tone = typeof rec.tone === 'string' && VALID_TONES.has(rec.tone)
      ? (rec.tone as HabitTone)
      : 'citron';
    const createdAt =
      typeof rec.createdAt === 'string' && rec.createdAt.trim()
        ? rec.createdAt
        : new Date().toISOString();

    if (!id || seenIds.has(id) || !title) {
      throw new Error('Kebiasaan memerlukan ID unik dan judul yang tidak kosong.');
    }
    if (!Array.isArray(rec.completedDates)) {
      throw new Error('Riwayat tanggal kebiasaan harus berupa daftar.');
    }

    const uniqueDates = new Set<string>();
    for (const d of rec.completedDates) {
      if (typeof d !== 'string' || !isDateOnly(d)) {
        throw new Error('Tanggal kebiasaan harus berformat YYYY-MM-DD.');
      }
      uniqueDates.add(d);
    }

    seenIds.add(id);
    habits.push({
      id,
      title,
      icon,
      tone,
      completedDates: Array.from(uniqueDates).sort(),
      createdAt,
    });
  }

  return habits;
}

export function getLast7Days(today: string): {
  date: string;
  dayShort: string;
  dayNum: string;
  isToday: boolean;
}[] {
  const result: { date: string; dayShort: string; dayNum: string; isToday: boolean }[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const date = shiftDate(today, offset);
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
    result.push({
      date,
      dayShort: WEEKDAY_SHORT[dt.getDay()] ?? 'Sen',
      dayNum: String(d || 1),
      isToday: offset === 0,
    });
  }
  return result;
}

/**
 * Menghitung streak lembut: mulai dari hari ini bila sudah dicentang,
 * atau dari kemarin bila hari ini belum dicentang agar tidak terasa menghukum di pagi hari.
 */
export function calculateHabitStreak(completedDates: string[], today: string): number {
  if (completedDates.length === 0) return 0;
  const set = new Set(completedDates);
  let cursor = set.has(today) ? today : shiftDate(today, -1);
  if (!set.has(cursor)) return 0;

  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = shiftDate(cursor, -1);
    if (streak > 3660) break;
  }
  return streak;
}

export function toggleHabitDate(habit: HabitEntity, date: string): HabitEntity {
  const exists = habit.completedDates.includes(date);
  const nextDates = exists
    ? habit.completedDates.filter((d) => d !== date)
    : [...habit.completedDates, date].sort();
  return {
    ...habit,
    completedDates: nextDates,
  };
}
