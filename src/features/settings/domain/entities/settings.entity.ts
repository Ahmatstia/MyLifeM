/**
 * Settings Domain Entity & Types
 * Configurable preferences for Pomodoro, Deep Flow, Haptics, Prayer Location & Reminders, and Local-First storage.
 */

import { DEFAULT_BUILT_IN_ALARM_TRACK } from '@/features/task-manager/domain/alarm-sound';
import type { PrayerKey } from '@/features/prayer-times/domain/entities/prayer-times.entity';

export const ALL_PRAYER_KEYS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface UserSettingsEntity {
  pomodoroMinutes: number;
  deepFlowMinutes: number;
  hapticsEnabled: boolean;
  keepAwakeEnabled: boolean;
  prayerCity: string;
  prayerLatitude: number;
  prayerLongitude: number;
  prayerReminderEnabled: boolean;
  prayerReminderMinutesBefore: number;
  prayerReminderKeys: PrayerKey[];
  defaultAlarmTrackId: string;
  defaultAlarmTrackName: string;
  defaultAlarmTrackUri: string | null;
}

export const DEFAULT_SETTINGS: UserSettingsEntity = {
  pomodoroMinutes: 25,
  deepFlowMinutes: 50,
  hapticsEnabled: true,
  keepAwakeEnabled: true,
  prayerCity: 'Jakarta (WIB)',
  prayerLatitude: -6.2088,
  prayerLongitude: 106.8456,
  prayerReminderEnabled: false,
  prayerReminderMinutesBefore: 0,
  prayerReminderKeys: [...ALL_PRAYER_KEYS],
  defaultAlarmTrackId: DEFAULT_BUILT_IN_ALARM_TRACK.id,
  defaultAlarmTrackName: DEFAULT_BUILT_IN_ALARM_TRACK.name,
  defaultAlarmTrackUri: DEFAULT_BUILT_IN_ALARM_TRACK.uri,
};

export interface DatabaseStats {
  targetsCount: number;
  tasksCount: number;
  focusSessionsCount: number;
  agendaEventsCount: number;
}
