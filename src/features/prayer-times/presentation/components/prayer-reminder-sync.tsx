import { useEffect } from 'react';
import { useDeviceCalendar } from '@/shared/hooks/use-device-calendar';
import { settingsRepository } from '@/features/settings/data/repositories/settings.repository.impl';
import { syncPrayerRemindersWithReader } from '../../data/services/prayer-notification.service';

/** Mounted once after database readiness; keeps 3-day prayer reminders fresh across calendar/resume changes. */
export function PrayerReminderSync() {
  const calendar = useDeviceCalendar();

  useEffect(() => {
    void syncPrayerRemindersWithReader(() => settingsRepository.getSettings(), false);
  }, [calendar.key]);

  return null;
}
