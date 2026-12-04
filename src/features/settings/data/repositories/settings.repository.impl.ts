import * as SQLite from 'expo-sqlite';
import { db, getSqliteDb, TABLES_DDL, INDEXES_DDL } from '@/db/client';
import {
  userSettings,
} from '@/db/schema';
import type { SettingsRepository } from '../../domain/repositories/settings.repository';
import {
  ALL_PRAYER_KEYS,
  UserSettingsEntity,
  DEFAULT_SETTINGS,
  DatabaseStats,
} from '../../domain/entities/settings.entity';
import type { PrayerKey } from '@/features/prayer-times/domain/entities/prayer-times.entity';
import { parseBackup, serializeBackup } from '../backup-format';
import { readBackupData, replaceBackupData, replaceIfUnchanged } from '../backup-store';
import { INTEGRITY_DDL } from '@/db/integrity';
import { setPrayerLocation } from '@/features/prayer-times/data/prayer-location-store';
import { consolidateProjects } from '@/db/project-consolidation';
import { migrateTaskPlanning } from '@/db/task-planning-migration';
import { setHapticsPreference } from '@/shared/utils/haptics-preference';

export class SettingsRepositoryImpl implements SettingsRepository {
  private readSettings(connection: Pick<typeof db, 'select'>): UserSettingsEntity {
    const rows = connection.select().from(userSettings).all();
    const settingsMap = new Map<string, string>();
    for (const row of rows) {
      settingsMap.set(row.key, row.value);
    }

    const pomodoroMinutes = settingsMap.has('pomodoro_minutes')
      ? parseInt(settingsMap.get('pomodoro_minutes')!, 10)
      : DEFAULT_SETTINGS.pomodoroMinutes;

    const deepFlowMinutes = settingsMap.has('deep_flow_minutes')
      ? parseInt(settingsMap.get('deep_flow_minutes')!, 10)
      : DEFAULT_SETTINGS.deepFlowMinutes;

    const hapticsEnabled = settingsMap.has('haptics_enabled')
      ? settingsMap.get('haptics_enabled') === 'true'
      : DEFAULT_SETTINGS.hapticsEnabled;

    const keepAwakeEnabled = settingsMap.has('keep_awake_enabled')
      ? settingsMap.get('keep_awake_enabled') === 'true'
      : DEFAULT_SETTINGS.keepAwakeEnabled;

    const prayerCity = settingsMap.get('prayer_city') || DEFAULT_SETTINGS.prayerCity;

    const parsedLat = settingsMap.has('prayer_latitude')
      ? parseFloat(settingsMap.get('prayer_latitude')!)
      : NaN;
    const prayerLatitude = Number.isFinite(parsedLat)
      ? parsedLat
      : DEFAULT_SETTINGS.prayerLatitude;

    const parsedLng = settingsMap.has('prayer_longitude')
      ? parseFloat(settingsMap.get('prayer_longitude')!)
      : NaN;
    const prayerLongitude = Number.isFinite(parsedLng)
      ? parsedLng
      : DEFAULT_SETTINGS.prayerLongitude;

    const prayerReminderEnabled = settingsMap.has('prayer_reminder_enabled')
      ? settingsMap.get('prayer_reminder_enabled') === 'true'
      : DEFAULT_SETTINGS.prayerReminderEnabled;

    const parsedPrayerMin = settingsMap.has('prayer_reminder_minutes_before')
      ? parseInt(settingsMap.get('prayer_reminder_minutes_before')!, 10)
      : NaN;
    const prayerReminderMinutesBefore =
      Number.isFinite(parsedPrayerMin) && parsedPrayerMin >= 0 && parsedPrayerMin <= 60
        ? parsedPrayerMin
        : DEFAULT_SETTINGS.prayerReminderMinutesBefore;

    const rawPrayerKeys = settingsMap.get('prayer_reminder_keys');
    const validKeySet = new Set<string>(ALL_PRAYER_KEYS);
    let prayerReminderKeys: PrayerKey[] = [...DEFAULT_SETTINGS.prayerReminderKeys];
    if (rawPrayerKeys !== undefined) {
      prayerReminderKeys = rawPrayerKeys
        .split(',')
        .map((k) => k.trim())
        .filter((k): k is PrayerKey => validKeySet.has(k));
    }

    const defaultAlarmTrackId =
      settingsMap.get('default_alarm_track_id') || DEFAULT_SETTINGS.defaultAlarmTrackId;
    const defaultAlarmTrackName =
      settingsMap.get('default_alarm_track_name') || DEFAULT_SETTINGS.defaultAlarmTrackName;
    const rawDefaultUri = settingsMap.get('default_alarm_track_uri');
    const defaultAlarmTrackUri =
      rawDefaultUri !== undefined
        ? rawDefaultUri || null
        : DEFAULT_SETTINGS.defaultAlarmTrackUri;

    return {
      pomodoroMinutes,
      deepFlowMinutes,
      hapticsEnabled,
      keepAwakeEnabled,
      prayerCity,
      prayerLatitude,
      prayerLongitude,
      prayerReminderEnabled,
      prayerReminderMinutesBefore,
      prayerReminderKeys,
      defaultAlarmTrackId,
      defaultAlarmTrackName,
      defaultAlarmTrackUri,
    };
  }

  async getSettings(): Promise<UserSettingsEntity> {
    const settings = this.readSettings(db);
    setPrayerLocation({ cityName: settings.prayerCity, latitude: settings.prayerLatitude, longitude: settings.prayerLongitude });
    setHapticsPreference(settings.hapticsEnabled);
    return settings;
  }

  async saveSettings(
    partial: Partial<UserSettingsEntity>
  ): Promise<UserSettingsEntity> {
    try {
      const now = new Date().toISOString();

      const updated = db.transaction(tx => {
        if (partial.pomodoroMinutes !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'pomodoro_minutes',
              value: partial.pomodoroMinutes.toString(),
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.pomodoroMinutes.toString(),
                updatedAt: now,
              },
            }).run();
        }

        if (partial.deepFlowMinutes !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'deep_flow_minutes',
              value: partial.deepFlowMinutes.toString(),
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.deepFlowMinutes.toString(),
                updatedAt: now,
              },
            }).run();
        }

        if (partial.hapticsEnabled !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'haptics_enabled',
              value: partial.hapticsEnabled ? 'true' : 'false',
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.hapticsEnabled ? 'true' : 'false',
                updatedAt: now,
              },
            }).run();
        }

        if (partial.keepAwakeEnabled !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'keep_awake_enabled',
              value: partial.keepAwakeEnabled ? 'true' : 'false',
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.keepAwakeEnabled ? 'true' : 'false',
                updatedAt: now,
              },
            }).run();
        }

        if (partial.prayerCity !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'prayer_city',
              value: partial.prayerCity,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.prayerCity,
                updatedAt: now,
              },
            }).run();
        }

        if (partial.prayerLatitude !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'prayer_latitude',
              value: partial.prayerLatitude.toString(),
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.prayerLatitude.toString(),
                updatedAt: now,
              },
            }).run();
        }

        if (partial.prayerLongitude !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'prayer_longitude',
              value: partial.prayerLongitude.toString(),
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.prayerLongitude.toString(),
                updatedAt: now,
              },
            }).run();
        }

        if (partial.prayerReminderEnabled !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'prayer_reminder_enabled',
              value: partial.prayerReminderEnabled ? 'true' : 'false',
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.prayerReminderEnabled ? 'true' : 'false',
                updatedAt: now,
              },
            }).run();
        }

        if (partial.prayerReminderMinutesBefore !== undefined) {
          const safeMinutes = Math.max(0, Math.min(60, Math.round(partial.prayerReminderMinutesBefore)));
          tx
            .insert(userSettings)
            .values({
              key: 'prayer_reminder_minutes_before',
              value: String(safeMinutes),
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: String(safeMinutes),
                updatedAt: now,
              },
            }).run();
        }

        if (partial.prayerReminderKeys !== undefined) {
          const validKeySet = new Set<string>(ALL_PRAYER_KEYS);
          const serialized = partial.prayerReminderKeys
            .filter((k) => validKeySet.has(k))
            .join(',');
          tx
            .insert(userSettings)
            .values({
              key: 'prayer_reminder_keys',
              value: serialized,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: serialized,
                updatedAt: now,
              },
            }).run();
        }

        if (partial.defaultAlarmTrackId !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'default_alarm_track_id',
              value: partial.defaultAlarmTrackId,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.defaultAlarmTrackId,
                updatedAt: now,
              },
            }).run();
        }

        if (partial.defaultAlarmTrackName !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'default_alarm_track_name',
              value: partial.defaultAlarmTrackName,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.defaultAlarmTrackName,
                updatedAt: now,
              },
            }).run();
        }

        if (partial.defaultAlarmTrackUri !== undefined) {
          tx
            .insert(userSettings)
            .values({
              key: 'default_alarm_track_uri',
              value: partial.defaultAlarmTrackUri ?? '',
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userSettings.key,
              set: {
                value: partial.defaultAlarmTrackUri ?? '',
                updatedAt: now,
              },
            }).run();
        }

        return this.readSettings(tx);
      });
      setPrayerLocation({ cityName: updated.prayerCity, latitude: updated.prayerLatitude, longitude: updated.prayerLongitude });
      setHapticsPreference(updated.hapticsEnabled);
      return updated;
    } catch (error) {
      console.error('[SettingsRepositoryImpl] saveSettings error:', error);
      throw error;
    }
  }

  async getDatabaseStats(): Promise<DatabaseStats> {
    try {
      const connection = getSqliteDb();
      const count = (table: string) =>
        connection.getFirstSync<{ n: number }>(`SELECT count(*) AS n FROM "${table}"`)?.n ?? 0;

      return {
        targetsCount: count('targets'),
        tasksCount: count('tasks'),
        focusSessionsCount: count('focus_sessions'),
        agendaEventsCount: count('agenda_events'),
      };
    } catch (error) {
      console.error('[SettingsRepositoryImpl] getDatabaseStats error:', error);
      return {
        targetsCount: 0,
        tasksCount: 0,
        focusSessionsCount: 0,
        agendaEventsCount: 0,
      };
    }
  }

  async exportBackupJson(): Promise<string> {
    const connection = getSqliteDb();
    let json = '';
    connection.withTransactionSync(() => { json = serializeBackup(readBackupData(connection)); });
    return json;
  }

  async restoreBackupJson(json: string, safetyJson: string): Promise<void> {
    const backup = parseBackup(json);
    const staging = SQLite.openDatabaseSync(':memory:', { useNewConnection: true });
    try {
      staging.execSync('PRAGMA foreign_keys = ON;');
      staging.execSync(TABLES_DDL + INDEXES_DDL);
      staging.execSync(INTEGRITY_DDL);
      staging.withTransactionSync(() => {
        replaceBackupData(staging, backup.data);
        consolidateProjects(staging);
        migrateTaskPlanning(staging);
        parseBackup(serializeBackup(readBackupData(staging)));
      });
    } finally {
      staging.closeSync();
    }
    const connection = getSqliteDb();
    replaceIfUnchanged(connection, backup.data, safetyJson);
    try {
      const rows = connection.getAllSync<{ key: string; value: string }>(
        "SELECT key, value FROM user_settings WHERE key IN ('prayer_city', 'prayer_latitude', 'prayer_longitude')"
      );
      const map = new Map(rows.map((r) => [r.key, r.value]));
      const lat = parseFloat(map.get('prayer_latitude') ?? '');
      const lng = parseFloat(map.get('prayer_longitude') ?? '');
      setPrayerLocation({
        cityName: map.get('prayer_city') || DEFAULT_SETTINGS.prayerCity,
        latitude: Number.isFinite(lat) ? lat : DEFAULT_SETTINGS.prayerLatitude,
        longitude: Number.isFinite(lng) ? lng : DEFAULT_SETTINGS.prayerLongitude,
      });
    } catch {
      // Abaikan jika tabel tidak memiliki baris lokasi; nilai default sudah aman.
    }
  }
}

export const settingsRepository = new SettingsRepositoryImpl();
