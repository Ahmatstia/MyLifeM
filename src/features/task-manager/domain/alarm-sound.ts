import { BUILT_IN_ALARM_TRACKS, type CustomAlarmTrack } from './entities/managed-task.entity';

/**
 * Sentinel yang disimpan pada task_profiles.alarm_track_id ketika tugas
 * mengikuti suara alarm default global MyLife (kompatibel penuh dengan skema NOT NULL & backup v3).
 */
export const FOLLOW_DEFAULT_ALARM_TRACK_ID = 'FOLLOW_DEFAULT';
export const FOLLOW_DEFAULT_ALARM_TRACK_NAME = 'Mengikuti default';

export const DEFAULT_BUILT_IN_ALARM_TRACK: CustomAlarmTrack =
  BUILT_IN_ALARM_TRACKS.find((track) => track.id === 'builtin-morning-chime') ??
  BUILT_IN_ALARM_TRACKS[0]!;

export interface AlarmSoundRef {
  id?: string | null;
  name?: string | null;
  uri?: string | null;
}

export interface ResolvedAlarmSound {
  id: string;
  name: string;
  uri: string;
  isBuiltIn: boolean;
  source: 'task' | 'global' | 'fallback';
  fallbackUri: string;
}

export function isFollowingDefaultAlarmSound(trackId?: string | null): boolean {
  return !trackId || trackId === FOLLOW_DEFAULT_ALARM_TRACK_ID;
}

export function findBuiltInAlarmTrack(trackId?: string | null): CustomAlarmTrack | undefined {
  if (!trackId) return undefined;
  return BUILT_IN_ALARM_TRACKS.find((track) => track.id === trackId);
}

function resolveRef(ref?: AlarmSoundRef | null): CustomAlarmTrack | null {
  if (!ref || !ref.id || ref.id === FOLLOW_DEFAULT_ALARM_TRACK_ID) return null;
  const builtIn = findBuiltInAlarmTrack(ref.id);
  if (builtIn) return builtIn;
  if (ref.uri && ref.uri.trim()) {
    return {
      id: ref.id,
      name: ref.name?.trim() || 'Audio Perangkat',
      uri: ref.uri.trim(),
      isBuiltIn: false,
    };
  }
  return null;
}

/**
 * Urutan resolusi suara alarm utama (single source of truth):
 * 1. Override suara khusus tugas (jika diatur)
 * 2. Suara default global MyLife (di Pengaturan)
 * 3. Fallback bawaan MyLife (tidak pernah crash atau sunyi diam-diam)
 */
export function resolveEffectiveAlarmSound(
  taskOverride?: AlarmSoundRef | null,
  globalDefault?: AlarmSoundRef | null
): ResolvedAlarmSound {
  const globalTrack = resolveRef(globalDefault) ?? DEFAULT_BUILT_IN_ALARM_TRACK;
  const taskTrack = resolveRef(taskOverride);

  if (taskTrack) {
    return {
      id: taskTrack.id,
      name: taskTrack.name,
      uri: taskTrack.uri,
      isBuiltIn: taskTrack.isBuiltIn,
      source: 'task',
      fallbackUri: globalTrack.uri,
    };
  }

  const fromGlobal = resolveRef(globalDefault);
  if (fromGlobal) {
    return {
      id: fromGlobal.id,
      name: fromGlobal.name,
      uri: fromGlobal.uri,
      isBuiltIn: fromGlobal.isBuiltIn,
      source: 'global',
      fallbackUri: DEFAULT_BUILT_IN_ALARM_TRACK.uri,
    };
  }

  return {
    id: DEFAULT_BUILT_IN_ALARM_TRACK.id,
    name: DEFAULT_BUILT_IN_ALARM_TRACK.name,
    uri: DEFAULT_BUILT_IN_ALARM_TRACK.uri,
    isBuiltIn: true,
    source: 'fallback',
    fallbackUri: DEFAULT_BUILT_IN_ALARM_TRACK.uri,
  };
}
