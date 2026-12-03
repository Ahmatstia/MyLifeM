import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { weeklyScheduleRepository } from '../../data/repositories/weekly-schedule.repository.impl';
import { syncCalendarReminders, subscribeCalendarReminderStatus } from '../../data/services/calendar-reminder.service';
import { AgendaNotificationService } from '../../data/services/agenda-notification.service';
import {
  getDayOfWeekFromDate,
  type WeeklyScheduleEntity,
  type CreateWeeklyScheduleInput,
  type UpdateWeeklyScheduleInput,
} from '../../domain/entities/weekly-schedule.entity';
import { formatLocalDate } from '@/shared/utils/local-date';

export function useWeeklySchedules() {
  const [schedules, setSchedules] = useState<WeeklyScheduleEntity[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(() => getDayOfWeekFromDate(formatLocalDate()));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reminderWarning, setReminderWarning] = useState<string | null>(null);
  const hasLoaded = useRef(false);
  useEffect(() => subscribeCalendarReminderStatus(setReminderWarning), []);

  const fetchSchedules = useCallback(async () => {
    if (!hasLoaded.current) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const data = await weeklyScheduleRepository.getAllWeeklySchedules();
      hasLoaded.current = true;
      setSchedules(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal mingguan.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchSchedules();
    }, [fetchSchedules])
  );

  const schedulesByDay = useMemo(() => {
    const map: Record<number, WeeklyScheduleEntity[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
    };
    for (const item of schedules) {
      if (map[item.dayOfWeek]) {
        map[item.dayOfWeek].push(item);
      }
    }
    return map;
  }, [schedules]);

  const addSchedule = useCallback(
    async (input: CreateWeeklyScheduleInput): Promise<boolean> => {
      try {
        await weeklyScheduleRepository.createWeeklySchedule(input);
        await syncCalendarReminders(true);
        await fetchSchedules();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menambah jadwal.');
        return false;
      }
    },
    [fetchSchedules]
  );

  const addSchedulesForDays = useCallback(
    async (days: number[], input: Omit<CreateWeeklyScheduleInput, 'dayOfWeek'>): Promise<boolean> => {
      try {
        await weeklyScheduleRepository.createWeeklySchedulesForDays(days, input);
        await syncCalendarReminders(true);
        await fetchSchedules();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menambah jadwal.');
        return false;
      }
    },
    [fetchSchedules]
  );

  const editSchedule = useCallback(
    async (id: string, input: UpdateWeeklyScheduleInput): Promise<boolean> => {
      try {
        await weeklyScheduleRepository.updateWeeklySchedule(id, input);
        await syncCalendarReminders(true);
        await fetchSchedules();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memperbarui jadwal.');
        return false;
      }
    },
    [fetchSchedules]
  );

  const removeSchedule = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await weeklyScheduleRepository.deleteWeeklySchedule(id);
        await syncCalendarReminders();
        await fetchSchedules();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menghapus jadwal.');
        return false;
      }
    },
    [fetchSchedules]
  );

  return {
    schedules,
    schedulesByDay,
    selectedDay,
    setSelectedDay,
    isLoading,
    error,
    reminderWarning,
    retryReminders: async () => {
      await AgendaNotificationService.requestExactAlarmPermission();
      await syncCalendarReminders(true);
    },
    refresh: fetchSchedules,
    addSchedule,
    addSchedulesForDays,
    editSchedule,
    removeSchedule,
  };
}
