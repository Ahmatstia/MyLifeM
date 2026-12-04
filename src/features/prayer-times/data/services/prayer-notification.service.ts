import { formatLocalDate } from '@/shared/utils/local-date';
import { getTodayPrayerTimes } from './prayer-times.service';
import type { PrayerKey } from '../../domain/entities/prayer-times.entity';
import type { UserSettingsEntity } from '@/features/settings/domain/entities/settings.entity';

export const PRAYER_NOTIFICATION_PREFIX = 'prayer-';
export const PRAYER_NOTIFICATION_CHANNEL_ID = 'prayer-times';
export const PRAYER_SCHEDULE_DAYS_AHEAD = 3;

export interface PlannedPrayerNotification {
  identifier: string;
  key: PrayerKey;
  prayerName: string;
  formattedTime: string;
  triggerDate: Date;
  title: string;
  body: string;
}

export interface PrayerReminderConfig {
  enabled: boolean;
  minutesBefore: number;
  keys: PrayerKey[];
  cityName: string;
  latitude: number;
  longitude: number;
}

export interface PrayerSyncResult {
  ok: boolean;
  scheduledCount: number;
  warning: string | null;
}

function cleanCityShort(cityName: string): string {
  return cityName.replace(/\s*\((WIB|WITA|WIT)\)\s*/i, '').trim() || cityName;
}

/**
 * Menghitung daftar notifikasi pengingat waktu shalat (Kemenag RI) untuk N hari ke depan.
 * Fungsi murni tanpa efek samping sehingga mudah diuji.
 */
export function buildUpcomingPrayerReminders(
  config: PrayerReminderConfig,
  now: Date = new Date(),
  daysAhead: number = PRAYER_SCHEDULE_DAYS_AHEAD
): PlannedPrayerNotification[] {
  if (!config.enabled || config.keys.length === 0) return [];

  const enabledSet = new Set<PrayerKey>(config.keys);
  const minutesBefore = Math.max(0, Math.min(60, Math.round(config.minutesBefore || 0)));
  const nowMs = now.getTime();
  const cityShort = cleanCityShort(config.cityName);
  const planned: PlannedPrayerNotification[] = [];

  for (let offset = 0; offset < daysAhead; offset++) {
    const dayDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      12,
      0,
      0,
      0
    );
    const dateKey = formatLocalDate(dayDate);
    const schedule = getTodayPrayerTimes(
      dayDate,
      config.latitude,
      config.longitude,
      config.cityName
    );

    for (const prayer of schedule.prayers) {
      if (!enabledSet.has(prayer.key)) continue;
      const triggerMs = prayer.time.getTime() - minutesBefore * 60_000;
      if (!Number.isFinite(triggerMs) || triggerMs <= nowMs) continue;

      planned.push({
        identifier: `${PRAYER_NOTIFICATION_PREFIX}${dateKey}-${prayer.key}`,
        key: prayer.key,
        prayerName: prayer.name,
        formattedTime: prayer.formattedTime,
        triggerDate: new Date(triggerMs),
        title:
          minutesBefore === 0
            ? `Waktu ${prayer.name} · ${cityShort}`
            : `Menjelang ${prayer.name} · ${cityShort}`,
        body:
          minutesBefore === 0
            ? `Saatnya menunaikan shalat ${prayer.name} (${prayer.formattedTime}).`
            : `Waktu ${prayer.name} (${prayer.formattedTime}) dalam ${minutesBefore} menit.`,
      });
    }
  }

  return planned.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
}

function getPlatformOs(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn: { Platform?: { OS?: string } } = require('react-native');
    return rn.Platform?.OS ?? 'web';
  } catch {
    return 'web';
  }
}

let notificationsModule: typeof import('expo-notifications') | null = null;
let isLoaded = false;

function getNotifications() {
  if (isLoaded) return notificationsModule;
  isLoaded = true;
  const os = getPlatformOs();
  if (os === 'web') return null;
  try {
    if (os === 'android') {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const expoMod: { requireOptionalNativeModule?: (name: string) => unknown } = require('expo');
      if (expoMod.requireOptionalNativeModule && !expoMod.requireOptionalNativeModule('ExpoNotificationScheduler')) {
        return null;
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod: typeof import('expo-notifications') = require('expo-notifications');
    notificationsModule = mod;
  } catch {
    // Platform/build tidak mendukung notifikasi lokal.
  }
  return notificationsModule;
}

let lastStatusWarning: string | null = null;
const statusListeners = new Set<(warning: string | null) => void>();

export function subscribePrayerReminderStatus(
  listener: (warning: string | null) => void
): () => void {
  statusListeners.add(listener);
  listener(lastStatusWarning);
  return () => {
    statusListeners.delete(listener);
  };
}

function publishStatusWarning(warning: string | null): void {
  lastStatusWarning = warning;
  for (const listener of statusListeners) {
    try {
      listener(warning);
    } catch {
      // Abaikan listener yang sudah tidak aktif.
    }
  }
}

export class PrayerNotificationService {
  private static queue: Promise<unknown> = Promise.resolve();

  private static async requestPermissions(request: boolean): Promise<boolean> {
    const notifications = getNotifications();
    if (!notifications) return false;
    try {
      if (getPlatformOs() === 'android') {
        await notifications.setNotificationChannelAsync(PRAYER_NOTIFICATION_CHANNEL_ID, {
          name: 'Pengingat waktu shalat (Azan)',
          importance: notifications.AndroidImportance.HIGH,
          sound: 'default',
        });
      }
      let permission = await notifications.getPermissionsAsync();
      if (permission.status !== 'granted' && request && permission.canAskAgain !== false) {
        permission = await notifications.requestPermissionsAsync();
      }
      return (
        permission.status === 'granted' ||
        (permission.ios !== undefined &&
          permission.ios.status === notifications.IosAuthorizationStatus.PROVISIONAL)
      );
    } catch {
      return false;
    }
  }

  static reconcilePrayerReminders(
    config: PrayerReminderConfig,
    requestPermission = false
  ): Promise<PrayerSyncResult> {
    const operation = this.queue
      .catch(() => {})
      .then(async (): Promise<PrayerSyncResult> => {
        const planned = buildUpcomingPrayerReminders(config);
        const notifications = getNotifications();

        if (!notifications) {
          if (!config.enabled) {
            publishStatusWarning(null);
            return { ok: true, scheduledCount: 0, warning: null };
          }
          const msg =
            getPlatformOs() === 'web'
              ? 'Pengaturan tersimpan. Notifikasi pengingat shalat hanya tersedia di perangkat Android/iOS.'
              : 'Pengaturan tersimpan. Modul notifikasi lokal belum tersedia pada build ini.';
          publishStatusWarning(msg);
          return { ok: false, scheduledCount: 0, warning: msg };
        }

        try {
          const scheduled = await notifications.getAllScheduledNotificationsAsync();
          for (const item of scheduled) {
            if (item.identifier.startsWith(PRAYER_NOTIFICATION_PREFIX)) {
              await notifications.cancelScheduledNotificationAsync(item.identifier);
            }
          }

          if (!config.enabled || planned.length === 0) {
            publishStatusWarning(null);
            return { ok: true, scheduledCount: 0, warning: null };
          }

          const granted = await this.requestPermissions(requestPermission);
          if (!granted) {
            const msg =
              'Pengaturan tersimpan, tetapi izin notifikasi belum aktif. Aktifkan izin notifikasi MyLife di pengaturan perangkat.';
            publishStatusWarning(msg);
            return { ok: false, scheduledCount: 0, warning: msg };
          }

          let scheduledCount = 0;
          for (const item of planned) {
            if (item.triggerDate.getTime() <= Date.now()) continue;
            try {
              await notifications.scheduleNotificationAsync({
                identifier: item.identifier,
                content: {
                  title: item.title,
                  body: item.body,
                  sound: 'default',
                  data: { kind: 'prayer', prayerKey: item.key },
                },
                trigger: {
                  type: notifications.SchedulableTriggerInputTypes.DATE,
                  date: item.triggerDate,
                  channelId: PRAYER_NOTIFICATION_CHANNEL_ID,
                },
              });
              scheduledCount++;
            } catch {
              // Lewati item tunggal yang gagal agar jadwal waktu shalat lain tetap terpasang
            }
          }

          publishStatusWarning(null);
          return { ok: true, scheduledCount, warning: null };
        } catch {
          const msg = 'Pengingat waktu shalat belum dapat dijadwalkan. Coba lagi nanti.';
          publishStatusWarning(msg);
          return { ok: false, scheduledCount: 0, warning: msg };
        }
      });

    this.queue = operation;
    return operation;
  }
}

export function toPrayerReminderConfig(settings: UserSettingsEntity): PrayerReminderConfig {
  return {
    enabled: settings.prayerReminderEnabled,
    minutesBefore: settings.prayerReminderMinutesBefore,
    keys: settings.prayerReminderKeys,
    cityName: settings.prayerCity,
    latitude: settings.prayerLatitude,
    longitude: settings.prayerLongitude,
  };
}

export async function syncPrayerRemindersWithReader(
  readSettings: () => Promise<UserSettingsEntity>,
  requestPermission = false
): Promise<PrayerSyncResult> {
  try {
    const settings = await readSettings();
    return await PrayerNotificationService.reconcilePrayerReminders(
      toPrayerReminderConfig(settings),
      requestPermission
    );
  } catch {
    return { ok: false, scheduledCount: 0, warning: null };
  }
}
