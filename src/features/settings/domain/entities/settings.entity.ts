/**
 * Settings Domain Entity & Types
 * Configurable preferences for Pomodoro, Deep Flow, Haptics, Prayer Location, and Local-First storage.
 */

import { DEFAULT_BUILT_IN_ALARM_TRACK } from '@/features/task-manager/domain/alarm-sound';

export interface UserSettingsEntity {
  pomodoroMinutes: number;
  deepFlowMinutes: number;
  hapticsEnabled: boolean;
  keepAwakeEnabled: boolean;
  prayerCity: string;
  prayerLatitude: number;
  prayerLongitude: number;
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
