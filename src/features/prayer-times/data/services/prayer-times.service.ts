import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import type { PrayerKey, PrayerTimeItem, TodayPrayerSchedule } from '../../domain/entities/prayer-times.entity';

function resolveCityOffsetHours(cityName: string, longitude: number): number | null {
  if (/\bWIB\b/i.test(cityName)) return 7;
  if (/\bWITA\b/i.test(cityName)) return 8;
  if (/\bWIT\b/i.test(cityName)) return 9;
  if (longitude >= 95 && longitude <= 141.5) {
    if (longitude >= 127) return 9;
    if (longitude >= 115) return 8;
    return 7;
  }
  return null;
}

function formatTime(date: Date, offsetHours: number | null): string {
  if (offsetHours === null) {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
  const shifted = new Date(date.getTime() + offsetHours * 3_600_000);
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function getTodayPrayerTimes(
  date: Date = new Date(),
  latitude = -6.2088,
  longitude = 106.8456,
  cityName = 'Jakarta (WIB)'
): TodayPrayerSchedule {
  const coordinates = new Coordinates(latitude, longitude);
  const offsetHours = resolveCityOffsetHours(cityName, longitude);
  // Singapore calculation method has Fajr 20° and Isha 18° which matches Kemenag RI
  const params = CalculationMethod.Singapore();
  params.madhab = 'shafi';

  const pt = new PrayerTimes(coordinates, date, params);
  const nowMs = date.getTime();

  const PRAYER_LIST: { key: PrayerKey; name: string; arabicName: string; time: Date }[] = [
    { key: 'fajr', name: 'Subuh', arabicName: 'الفجر', time: pt.fajr },
    { key: 'dhuhr', name: 'Dzuhur', arabicName: 'الظهر', time: pt.dhuhr },
    { key: 'asr', name: 'Ashar', arabicName: 'العصر', time: pt.asr },
    { key: 'maghrib', name: 'Maghrib', arabicName: 'المغرب', time: pt.maghrib },
    { key: 'isha', name: 'Isya', arabicName: 'العشاء', time: pt.isha },
  ];

  // Determine current and next prayer
  const next = PRAYER_LIST.find(prayer => prayer.time.getTime() > nowMs);
  const current = [...PRAYER_LIST].reverse().find(prayer => prayer.time.getTime() <= nowMs);

  let nextPrayerItem: PrayerTimeItem | null = null;
  let currentPrayerItem: PrayerTimeItem | null = null;
  let remainingText: string | null = null;

  const prayers: PrayerTimeItem[] = PRAYER_LIST.map((p) => {
    const isPassed = nowMs > p.time.getTime();
    const isNext = next?.key === p.key;
    const isCurrent = current?.key === p.key;

    const item: PrayerTimeItem = {
      key: p.key,
      name: p.name,
      arabicName: p.arabicName,
      time: p.time,
      formattedTime: formatTime(p.time, offsetHours),
      isNext,
      isPassed,
      isCurrent,
    };

    if (isNext) nextPrayerItem = item;
    if (isCurrent) currentPrayerItem = item;

    return item;
  });

  // If next is tomorrow's Fajr (e.g. after Isha)
  if (!nextPrayerItem) {
    const tomorrow = new Date(date);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowPt = new PrayerTimes(coordinates, tomorrow, params);
    nextPrayerItem = {
      key: 'fajr',
      name: 'Subuh',
      arabicName: 'الفجر',
      time: tomorrowPt.fajr,
      formattedTime: formatTime(tomorrowPt.fajr, offsetHours),
      isNext: true,
      isPassed: false,
      isCurrent: false,
    };
  }

  if (nextPrayerItem) {
    const diffMs = nextPrayerItem.time.getTime() - nowMs;
    if (diffMs > 0) {
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      if (diffHours > 0) {
        remainingText = `${diffHours}j ${diffMinutes}m lagi`;
      } else if (diffMinutes > 0) {
        remainingText = `${diffMinutes}m lagi`;
      } else {
        remainingText = '< 1m lagi';
      }
    }
  }

  return {
    prayers,
    nextPrayer: nextPrayerItem,
    currentPrayer: currentPrayerItem,
    remainingText,
    cityName,
  };
}

