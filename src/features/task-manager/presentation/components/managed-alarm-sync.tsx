import { subscribeTaskChanges } from '@/shared/data/task-changes';
import {
  subscribeAlarmResync,
  subscribeClearRingingAlarm,
  subscribeClearSilencedAlarm,
} from '@/shared/data/reminder-sync-bus';
import { useEffect } from 'react';
import { router } from 'expo-router';
import { useDeviceCalendar } from '@/shared/hooks/use-device-calendar';
import {
  clearRingingAlarmIfMatches,
  clearSilencedOccurrence,
  managedTaskRepository,
} from '../../data/repositories/managed-task.repository';
import { TaskAlarmNotificationService } from '../../data/services/task-alarm-notification.service';
import { syncCalendarReminders } from '@/features/agenda/data/services/calendar-reminder.service';

/** The root mounts this only after the database is ready, including after a restore. */
export function ManagedAlarmSync() {
  const calendar = useDeviceCalendar();
  useEffect(() => {
    const offTask = subscribeTaskChanges(() => {
      void managedTaskRepository.syncAlarms().then(() => syncCalendarReminders());
    });
    const offAlarm = subscribeAlarmResync(() => {
      void managedTaskRepository.syncAlarms().then(() => syncCalendarReminders());
    });
    const offRinging = subscribeClearRingingAlarm((taskId) => {
      clearRingingAlarmIfMatches(taskId);
    });
    const offSilenced = subscribeClearSilencedAlarm((taskId) => {
      clearSilencedOccurrence(taskId);
    });
    return () => {
      offTask();
      offAlarm();
      offRinging();
      offSilenced();
    };
  }, []);
  useEffect(() => {
    let alive = true;
    void managedTaskRepository.syncAlarms().then(async () => {
      if (!alive) return;
      await syncCalendarReminders();
      if (alive) await managedTaskRepository.checkDueAlarmsNow();
    }).catch(error => { console.warn('[ManagedAlarmSync] Pengingat belum dapat diperbarui:', error); });
    return () => { alive = false; };
  }, [calendar.key]);
  useEffect(() => TaskAlarmNotificationService.observeResponses(async response => {
    if (!response.isAlarm || !await managedTaskRepository.openAlarmFromNotification(response.taskId, response.occurrence)) {
      router.push({pathname:'/tasks/[id]',params:{id:response.taskId}});
    }
  }), []);
  return null;
}
