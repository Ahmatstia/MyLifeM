import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';

/**
 * Palet & tipografi Botanical Pop khusus halaman Rincian Tugas (MyLife).
 * Warna: Ivory, Petrol, Teal, Citron, Peach, Ink.
 */
export const botanical = {
  ivory: '#F6EFDF',
  ivoryCard: '#FBF8F1',
  ivorySand: '#EBE2CD',
  ivoryLine: '#E4DAC4',
  petrol: '#123D4A',
  petrolDeep: '#0D2F3A',
  petrolArcStrong: 'rgba(30, 138, 140, 0.30)',
  petrolArcSoft: 'rgba(30, 138, 140, 0.16)',
  petrolGlass: 'rgba(255, 255, 255, 0.13)',
  petrolGlassPressed: 'rgba(255, 255, 255, 0.22)',
  petrolOutline: 'rgba(246, 239, 223, 0.28)',
  teal: '#1E8A8C',
  tealSoft: '#DCF0EE',
  tealInk: '#146E70',
  citron: '#DCE45C',
  citronEdge: '#BCC642',
  peach: '#F8B49B',
  peachSoft: '#F9DDD1',
  peachStripe: '#F0C7B6',
  peachInk: '#A3472E',
  coral: '#E46547',
  ink: '#17262B',
  muted: '#647377',
  mutedOnPetrol: 'rgba(246, 239, 223, 0.78)',
  white: '#FFFFFF',
} as const;

export const botanicalFont = {
  displayBold: 'BricolageGrotesque_700Bold',
  displayExtraBold: 'BricolageGrotesque_800ExtraBold',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_800ExtraBold',
} as const;

const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function formatClock(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getShortDayParts(d: Date): { weekday: string; day: string; month: string } {
  return {
    weekday: DAYS_SHORT[d.getDay()] ?? 'Sen',
    day: String(d.getDate()),
    month: MONTHS_SHORT[d.getMonth()] ?? 'Jan',
  };
}

/**
 * Format tanggal relatif pendek gaya Botanical Pop:
 * "Hari ini 05:00", "Besok 05:00", atau "12 Des 05:00"
 */
export function formatRelativeDateTime(
  dateStr: string,
  timeStr?: string | null,
  todayStr = formatLocalDate()
): string {
  const tomorrow = shiftDate(todayStr, 1);
  const yesterday = shiftDate(todayStr, -1);

  let dayLabel: string;
  if (dateStr === todayStr) {
    dayLabel = 'Hari ini';
  } else if (dateStr === tomorrow) {
    dayLabel = 'Besok';
  } else if (dateStr === yesterday) {
    dayLabel = 'Kemarin';
  } else {
    const parts = dateStr.split('-').map(Number);
    const month = MONTHS_SHORT[(parts[1] ?? 1) - 1] ?? '';
    dayLabel = `${parts[2] ?? ''} ${month}`.trim();
  }

  return timeStr ? `${dayLabel} ${timeStr}` : dayLabel;
}

/**
 * Format label keterlambatan tenggat: "Telat 2 jam", "Telat 35 mnt", "Telat 3 hari".
 */
export function formatOverdueDuration(
  dueDate: string,
  deadlineTime?: string | null,
  nowMs = Date.now()
): string {
  const [y, m, d] = dueDate.split('-').map(Number);
  if (!y || !m || !d) return 'Terlewat';
  const [hh, mm] = (deadlineTime ?? '23:59').split(':').map(Number);
  const targetMs = new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 23, Number.isFinite(mm) ? mm : 59, 0, 0).getTime();
  const diffMin = Math.max(1, Math.floor((nowMs - targetMs) / 60_000));
  if (diffMin < 60) return `Telat ${diffMin} mnt`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 48) return `Telat ${diffHours} jam`;
  const diffDays = Math.floor(diffHours / 24);
  return `Telat ${diffDays} hari`;
}

/**
 * Format hitung mundur sebelum sesi mulai: "Dalam 9 jam", "Dalam 25 mnt", "Dalam 2 hari".
 */
export function formatCountdownLabel(startMs: number, nowMs = Date.now()): string {
  const diffMin = Math.max(1, Math.ceil((startMs - nowMs) / 60_000));
  if (diffMin < 60) return `Dalam ${diffMin} mnt`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `Dalam ${diffHours} jam`;
  const diffDays = Math.round(diffHours / 24);
  return `Dalam ${diffDays} hari`;
}

export function formatDurationLabel(startMs: number, endMs: number): string {
  const mins = Math.max(1, Math.round((endMs - startMs) / 60_000));
  if (mins < 60) return `${mins} menit`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hours} jam` : `${hours}j ${rem}m`;
}
