import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useDataRevision } from '@/db/data-revision';
import { useDeviceCalendar } from '@/shared/hooks/use-device-calendar';
import {
  formatLocalDate,
  localTimeToIso,
  parseInstant,
  shiftDate,
} from '@/shared/utils/local-date';
import { taskService, type UnifiedTask } from '@/features/tasks/data/task.service';
import { isTaskOverdue } from '@/features/tasks/domain/deadline';
import { agendaRepository } from '@/features/agenda/data/repositories/agenda.repository.impl';
import { weeklyScheduleRepository } from '@/features/agenda/data/repositories/weekly-schedule.repository.impl';
import { settingsRepository } from '@/features/settings/data/repositories/settings.repository.impl';

export type DeadlineUrgency = 'OVERDUE' | 'TODAY' | 'TOMORROW';

export interface UrgentDeadlineItem {
  id: string;
  taskId: string;
  title: string;
  targetName: string | null;
  dueDate: string;
  deadlineTime: string | null;
  urgency: DeadlineUrgency;
  urgencyLabel: string;
}

export interface UpcomingReminderItem {
  id: string;
  kind: 'TASK_ALARM' | 'AGENDA_REMINDER';
  title: string;
  subtitle: string;
  timeLabel: string;
  triggerMs: number;
  taskId?: string;
  agendaDate?: string;
}

export interface PrayerReminderSummary {
  enabled: boolean;
  minutesBefore: number;
  activeCount: number;
}

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatDayShort(dateStr: string, today: string, tomorrow: string): string {
  if (dateStr === today) return 'Hari ini';
  if (dateStr === tomorrow) return 'Besok';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
}

function diffDays(fromDate: string, toDate: string): number {
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const ms = new Date(ty, tm - 1, td).getTime() - new Date(fy, fm - 1, fd).getTime();
  return Math.round(ms / 86_400_000);
}

function buildUrgentDeadlines(
  allTasks: UnifiedTask[],
  today: string,
  tomorrow: string,
  now: Date
): UrgentDeadlineItem[] {
  const items: UrgentDeadlineItem[] = [];

  for (const t of allTasks) {
    if (!['TODO', 'IN_PROGRESS'].includes(t.status)) continue;
    if (!t.dueDate) continue;
    if (t.dueDate > tomorrow) continue;

    let urgency: DeadlineUrgency;
    let urgencyLabel: string;
    const deadlineTime = t.profile?.deadlineTime ?? null;
    const clockSuffix = deadlineTime ? ` · ${deadlineTime}` : '';
    const overdueNow = isTaskOverdue(t.dueDate, deadlineTime, t.status, now);

    if (overdueNow) {
      urgency = 'OVERDUE';
      if (t.dueDate === today) {
        urgencyLabel = deadlineTime ? `Terlewat hari ini · ${deadlineTime}` : 'Terlewat hari ini';
      } else {
        const lateDays = diffDays(t.dueDate, today);
        urgencyLabel =
          lateDays <= 1
            ? `Terlewat kemarin${clockSuffix}`
            : `Terlewat ${lateDays} hari${clockSuffix}`;
      }
    } else if (t.dueDate === today) {
      urgency = 'TODAY';
      urgencyLabel = `Tenggat hari ini${clockSuffix}`;
    } else {
      urgency = 'TOMORROW';
      urgencyLabel = `Tenggat besok${clockSuffix}`;
    }

    items.push({
      id: `deadline-${t.id}`,
      taskId: t.id,
      title: t.title,
      targetName: t.targetName ?? null,
      dueDate: t.dueDate,
      deadlineTime,
      urgency,
      urgencyLabel,
    });
  }

  return items.sort(
    (a, b) =>
      Number(b.urgency === 'OVERDUE') - Number(a.urgency === 'OVERDUE') ||
      a.dueDate.localeCompare(b.dueDate) ||
      (a.deadlineTime ?? '23:59').localeCompare(b.deadlineTime ?? '23:59')
  );
}

export function useNotificationCenter() {
  const revision = useDataRevision();
  const { date: today } = useDeviceCalendar();

  const [urgentDeadlines, setUrgentDeadlines] = useState<UrgentDeadlineItem[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<UpcomingReminderItem[]>([]);
  const [prayerReminder, setPrayerReminder] = useState<PrayerReminderSummary>({
    enabled: false,
    minutesBefore: 0,
    activeCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const tomorrow = shiftDate(today, 1);
      const nowDate = new Date();
      const nowMs = nowDate.getTime();
      const horizonMs = nowMs + 7 * 86_400_000;

      const [allTasks, reminderEvents, weeklyReminderEvents, settings] = await Promise.all([
        taskService.list(),
        agendaRepository.getReminderEvents(),
        weeklyScheduleRepository.getReminderEvents(nowDate),
        settingsRepository.getSettings(),
      ]);

      setUrgentDeadlines(buildUrgentDeadlines(allTasks, today, tomorrow, nowDate));

      const reminders: UpcomingReminderItem[] = [];

      // 1. Alarm Tugas Aktif
      for (const t of allTasks) {
        if (!['TODO', 'IN_PROGRESS'].includes(t.status)) continue;
        const p = t.profile;
        if (!p || (p.alertMode !== 'ALARM' && p.alertMode !== 'BOTH')) continue;

        let triggerMs = NaN;
        let isSnoozed = false;
        let occurrenceKey = '';
        if (p.snoozedUntilIso) {
          triggerMs = Date.parse(p.snoozedUntilIso);
          isSnoozed = Number.isFinite(triggerMs);
          occurrenceKey = `snooze:${p.snoozedUntilIso}`;
        } else if (p.executionDate && p.executionTime) {
          triggerMs = Date.parse(localTimeToIso(p.executionDate, p.executionTime));
          occurrenceKey = `${p.executionDate}T${p.executionTime}`;
        }

        if (occurrenceKey && p.lastAlarmFiredKey === occurrenceKey) continue;
        if (!Number.isFinite(triggerMs) || triggerMs < nowMs - 60_000 || triggerMs > horizonMs) {
          continue;
        }

        const triggerDate = new Date(triggerMs);
        const dayStr = formatLocalDate(triggerDate);
        const dayLabel = formatDayShort(dayStr, today, tomorrow);

        reminders.push({
          id: `alarm-${t.id}`,
          kind: 'TASK_ALARM',
          title: t.title,
          subtitle: isSnoozed ? `Alarm ditunda · ${dayLabel}` : `Alarm tugas · ${dayLabel}`,
          timeLabel: formatClock(triggerDate),
          triggerMs,
          taskId: t.id,
        });
      }

      // 2. Pengingat Agenda Kalender & Jadwal Rutin Mingguan Mendatang
      for (const ev of [...reminderEvents, ...weeklyReminderEvents]) {
        if (ev.isCompleted || ev.isAllDay || ev.reminderMinutes === null) continue;
        let startDate: Date;
        try {
          startDate = parseInstant(ev.startTime);
        } catch {
          continue;
        }
        const triggerMs = startDate.getTime() - ev.reminderMinutes * 60_000;
        if (!Number.isFinite(triggerMs) || triggerMs < nowMs - 60_000 || triggerMs > horizonMs) {
          continue;
        }

        const dayStr = formatLocalDate(startDate);
        const dayLabel = formatDayShort(dayStr, today, tomorrow);
        const leadText =
          ev.reminderMinutes === 0
            ? 'tepat waktu'
            : `${ev.reminderMinutes} mnt sebelum`;

        reminders.push({
          id: `agenda-${ev.id}`,
          kind: 'AGENDA_REMINDER',
          title: ev.title,
          subtitle: `${dayLabel} · pengingat ${leadText}`,
          timeLabel: formatClock(startDate),
          triggerMs,
          agendaDate: dayStr,
          taskId: ev.taskId ?? undefined,
        });
      }

      reminders.sort((a, b) => a.triggerMs - b.triggerMs);
      setUpcomingReminders(reminders.slice(0, 12));

      setPrayerReminder({
        enabled: Boolean(settings.prayerReminderEnabled),
        minutesBefore: settings.prayerReminderMinutesBefore ?? 0,
        activeCount: settings.prayerReminderKeys?.length ?? 0,
      });
    } catch {
      // Tetap tampilkan kondisi terakhir jika gagal membaca
    } finally {
      setIsLoading(false);
    }
  }, [today]);

  useEffect(() => {
    void load();
  }, [load, revision]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return {
    urgentDeadlines,
    upcomingReminders,
    prayerReminder,
    isLoading,
    refresh: load,
  };
}
