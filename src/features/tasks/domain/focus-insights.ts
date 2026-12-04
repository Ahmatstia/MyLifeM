import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';

export interface FocusSessionLike {
  id: string;
  taskId?: string | null;
  taskTitle?: string | null;
  mode?: string | null;
  startedAt: string;
  endedAt?: string | null;
  durationMinutes: number;
  rating?: number | null;
  obstacle?: string | null;
  nextAction?: string | null;
}

export interface DailyFocusBar {
  date: string;
  dayShort: string;
  dayNum: string;
  minutes: number;
  sessionCount: number;
  isEndDay: boolean;
}

export type FocusTimeSlot = 'Pagi' | 'Siang' | 'Sore' | 'Malam';

export interface SessionReflectionEntry {
  id: string;
  taskTitle: string;
  modeLabel: string;
  durationMinutes: number;
  dateLabel: string;
  clockLabel: string;
  rating: number | null;
  obstacle: string | null;
  nextAction: string | null;
}

export interface WeeklyFocusInsights {
  days: DailyFocusBar[];
  maxMinutes: number;
  totalMinutes: number;
  totalLabel: string;
  sessionCount: number;
  activeDaysCount: number;
  averageRating: number | null;
  ratedCount: number;
  peakTimeSlot: FocusTimeSlot | null;
  bestDay: DailyFocusBar | null;
  modeSummary: { mode: string; label: string; minutes: number; count: number }[];
  recentSessions: SessionReflectionEntry[];
}

const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
const MONTH_SHORT = [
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

const MODE_LABEL: Record<string, string> = {
  POMODORO: 'Pomodoro',
  DEEP_FLOW: 'Deep Flow',
  STOPWATCH: 'Stopwatch',
};

export function formatMinutesCompact(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} mnt`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h} jam` : `${h}j ${m}m`;
}

function getTimeSlot(hour: number): FocusTimeSlot {
  if (hour >= 4 && hour < 11) return 'Pagi';
  if (hour >= 11 && hour < 15) return 'Siang';
  if (hour >= 15 && hour < 19) return 'Sore';
  return 'Malam';
}

function parseLocalDateParts(dateStr: string): { dayShort: string; dayNum: string; monthShort: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return { dayShort: 'Sen', dayNum: '1', monthShort: 'Jan' };
  const dateObj = new Date(y, m - 1, d, 12, 0, 0);
  return {
    dayShort: WEEKDAY_SHORT[dateObj.getDay()] ?? 'Sen',
    dayNum: String(d),
    monthShort: MONTH_SHORT[m - 1] ?? 'Jan',
  };
}

export function buildWeeklyFocusInsights(
  sessions: FocusSessionLike[],
  endDay: string
): WeeklyFocusInsights {
  const dayMap = new Map<string, DailyFocusBar>();
  const dayOrder: string[] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const d = shiftDate(endDay, offset);
    const { dayShort, dayNum } = parseLocalDateParts(d);
    dayOrder.push(d);
    dayMap.set(d, {
      date: d,
      dayShort,
      dayNum,
      minutes: 0,
      sessionCount: 0,
      isEndDay: offset === 0,
    });
  }

  const slotMinutes: Record<FocusTimeSlot, number> = {
    Pagi: 0,
    Siang: 0,
    Sore: 0,
    Malam: 0,
  };
  const modeAgg = new Map<string, { minutes: number; count: number }>();

  let totalMinutes = 0;
  let ratingSum = 0;
  let ratedCount = 0;

  const sortedSessions = [...sessions].sort((a, b) => {
    const aMs = Date.parse(a.startedAt);
    const bMs = Date.parse(b.startedAt);
    if (Number.isFinite(aMs) && Number.isFinite(bMs)) return bMs - aMs;
    return b.startedAt.localeCompare(a.startedAt);
  });

  const recentSessions: SessionReflectionEntry[] = [];

  for (const s of sortedSessions) {
    const dur = Math.max(0, Math.round(s.durationMinutes || 0));
    const parsed = new Date(s.startedAt);
    const validDate = !Number.isNaN(parsed.getTime());
    const localDay = validDate ? formatLocalDate(parsed) : endDay;
    const bucket = dayMap.get(localDay);
    if (bucket) {
      bucket.minutes += dur;
      bucket.sessionCount += 1;
    }

    totalMinutes += dur;

    if (validDate) {
      const slot = getTimeSlot(parsed.getHours());
      slotMinutes[slot] += Math.max(1, dur);
    }

    const modeKey = s.mode || 'POMODORO';
    const prevMode = modeAgg.get(modeKey) ?? { minutes: 0, count: 0 };
    prevMode.minutes += dur;
    prevMode.count += 1;
    modeAgg.set(modeKey, prevMode);

    const hasValidRating = typeof s.rating === 'number' && s.rating >= 1 && s.rating <= 5;
    if (hasValidRating) {
      ratingSum += s.rating!;
      ratedCount += 1;
    }

    const parts = parseLocalDateParts(localDay);
    const clockLabel = validDate
      ? `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`
      : '';

    recentSessions.push({
      id: s.id,
      taskTitle: s.taskTitle?.trim() || 'Sesi fokus mandiri',
      modeLabel: MODE_LABEL[modeKey] ?? 'Fokus',
      durationMinutes: dur,
      dateLabel: `${parts.dayShort}, ${parts.dayNum} ${parts.monthShort}`,
      clockLabel,
      rating: hasValidRating ? s.rating! : null,
      obstacle: s.obstacle?.trim() || null,
      nextAction: s.nextAction?.trim() || null,
    });
  }

  const days = dayOrder.map((d) => dayMap.get(d)!);
  const maxMinutes = Math.max(0, ...days.map((d) => d.minutes));
  const activeDaysCount = days.filter((d) => d.sessionCount > 0).length;

  let bestDay: DailyFocusBar | null = null;
  for (const d of days) {
    if (d.minutes > 0 && (!bestDay || d.minutes > bestDay.minutes)) {
      bestDay = d;
    }
  }

  let peakTimeSlot: FocusTimeSlot | null = null;
  let peakWeight = 0;
  for (const slot of ['Pagi', 'Siang', 'Sore', 'Malam'] as const) {
    if (slotMinutes[slot] > peakWeight) {
      peakWeight = slotMinutes[slot];
      peakTimeSlot = slot;
    }
  }

  const modeSummary = Array.from(modeAgg.entries())
    .map(([mode, agg]) => ({
      mode,
      label: MODE_LABEL[mode] ?? mode,
      minutes: agg.minutes,
      count: agg.count,
    }))
    .sort((a, b) => b.minutes - a.minutes || b.count - a.count);

  const averageRating = ratedCount > 0 ? Math.round((ratingSum / ratedCount) * 10) / 10 : null;

  return {
    days,
    maxMinutes,
    totalMinutes,
    totalLabel: formatMinutesCompact(totalMinutes),
    sessionCount: sortedSessions.length,
    activeDaysCount,
    averageRating,
    ratedCount,
    peakTimeSlot,
    bestDay,
    modeSummary,
    recentSessions,
  };
}
