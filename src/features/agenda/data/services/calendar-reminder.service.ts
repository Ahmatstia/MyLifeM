import { parseInstant } from '@/shared/utils/local-date';
import { agendaRepository } from '../repositories/agenda.repository.impl';
import { weeklyScheduleRepository } from '../repositories/weekly-schedule.repository.impl';
import { AgendaNotificationService } from './agenda-notification.service';
import type { CalendarReminder } from '../../domain/weekly-reminders';

let warning: string | null = null;
const listeners = new Set<(value: string | null) => void>();
export function subscribeCalendarReminderStatus(listener: (value: string | null) => void): () => void {
  listeners.add(listener);
  listener(warning);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Helper murni deduplikasi: jika pengingat notifikasi sesi pengerjaan jatuh di menit yang sama
 * dengan Main Alarm aktif tugasnya, tahan notifikasi sesi tersebut (catatan sesi di DB tetap utuh).
 */
export function filterDuplicateTaskSessionReminders(
  events: CalendarReminder[],
  activeTaskAlarmMsByTaskId: Map<string, number>
): CalendarReminder[] {
  if (activeTaskAlarmMsByTaskId.size === 0) return events;
  return events.filter((event) => {
    if (event.kind !== 'agenda' || !event.taskId || event.reminderMinutes === null) return true;
    const alarmMs = activeTaskAlarmMsByTaskId.get(event.taskId);
    if (alarmMs === undefined) return true;
    try {
      const reminderMs = parseInstant(event.startTime).getTime() - event.reminderMinutes * 60_000;
      return Math.abs(reminderMs - alarmMs) >= 60_000;
    } catch {
      return true;
    }
  });
}

export async function syncCalendarReminders(askPermission = false): Promise<boolean> {
  let ready = false;
  try {
    ready = await AgendaNotificationService.reconcileReminders(async () => {
      const [agenda, weekly] = await Promise.all([
        agendaRepository.getReminderEvents(),
        weeklyScheduleRepository.getReminderEvents(),
      ]);
      return [...agenda, ...weekly];
    }, askPermission);
  } catch {
    /* Native work cannot turn a committed save into a failed save. */
  }
  warning = ready
    ? null
    : 'Jadwal tetap tersimpan. Sebagian pengingat belum aktif atau dapat terlambat. Periksa izin notifikasi/alarm tepat waktu dan dukungan perangkat. Maksimal 50 pengingat terdekat dijadwalkan; web belum mendukung pengingat.';
  for (const listener of listeners) {
    try {
      listener(warning);
    } catch {
      /* One stale listener must not affect saved data or other screens. */
    }
  }
  return ready;
}
