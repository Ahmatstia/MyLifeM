import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BellRing, ShieldCheck } from 'lucide-react-native';
import { Screen, FormScreenHeader, Button } from '@/shared/ui';
import { backOrHome } from '@/shared/utils/back-or-home';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useNotificationStore } from '@/shared/notifications/notification-store';
import { syncCalendarReminders } from '@/features/agenda/data/services/calendar-reminder.service';
import { AgendaNotificationService } from '@/features/agenda/data/services/agenda-notification.service';
import { TaskAlarmNotificationService } from '@/features/task-manager/data/services/task-alarm-notification.service';
import { managedTaskRepository } from '@/features/task-manager/data/repositories/managed-task.repository';
import { WEEKLY_REMINDER_DAYS } from '@/features/agenda/domain/weekly-reminders';

export default function ReminderStatusScreen() {
  const { kind, notice } = useLocalSearchParams<{ kind?: string; notice?: string }>();
  const isTask = kind === 'tasks';
  const item = useNotificationStore((state) =>
    state.notices.find(
      (n) => n.id === notice || n.id === (isTask ? 'task-reminders' : 'calendar-reminders')
    )
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const retry = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback('');
    try {
      let ready: boolean;
      if (isTask) {
        await TaskAlarmNotificationService.requestExactAlarmPermission();
        await managedTaskRepository.syncAlarms(true);
        ready = !useNotificationStore.getState().notices.some((n) => n.id === 'task-reminders');
      } else {
        await AgendaNotificationService.requestExactAlarmPermission();
        ready = await syncCalendarReminders(true);
      }
      setFeedback(
        ready
          ? 'Pengingat sudah diperbarui.'
          : 'Pengingat belum sepenuhnya aktif. Periksa izin notifikasi dan alarm tepat waktu di pengaturan perangkat. Pada web, pengingat perangkat belum tersedia.'
      );
    } catch {
      setFeedback('Pengingat belum dapat diperiksa. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scrollable style={styles.screenBg}>
      <FormScreenHeader
        title={isTask ? 'Pengingat tugas' : 'Pengingat kalender'}
        onBack={backOrHome}
        rightAction={null}
      />

      <View style={[styles.heroCard, item ? styles.heroWarn : styles.heroPetrol]}>
        <View style={[styles.heroIcon, item ? styles.heroIconWarn : styles.heroIconPetrol]}>
          {item ? (
            <BellRing size={20} color={botanical.petrol} strokeWidth={2.3} />
          ) : (
            <ShieldCheck size={20} color={botanical.petrol} strokeWidth={2.3} />
          )}
        </View>
        <Text style={[styles.heroTitle, !item && styles.heroTitleLight]}>
          {item ? 'Perlu diperiksa' : 'Tentang pengingat'}
        </Text>
        <Text style={[styles.heroDesc, !item && styles.heroDescLight]}>
          {item?.message ??
            'Status pengingat diperbarui saat aplikasi dibuka atau jadwal berubah.'}
        </Text>
      </View>

      <View style={styles.detailCard}>
        {!isTask ? (
          <Text style={styles.detailText}>
            {`Pengingat disiapkan untuk ${WEEKLY_REMINDER_DAYS} hari ke depan, maksimal 50 pengingat kalender terdekat. Buka aplikasi secara berkala untuk memperbaruinya.`}
          </Text>
        ) : (
          <Text style={styles.detailText}>
            Lagu dan layar alarm tersedia saat aplikasi aktif. Di latar belakang, pengingat memakai
            suara notifikasi perangkat. Ketuk notifikasi untuk membuka tugas.
          </Text>
        )}
        <View style={styles.divider} />
        <Text style={styles.detailText}>
          Jadwal tetap tersimpan. Ketepatan pengingat mengikuti izin notifikasi, izin alarm tepat
          waktu, dan pembatasan baterai perangkat.
        </Text>
      </View>

      <Button
        title={busy ? 'Memeriksa…' : 'Periksa izin pengingat'}
        variant="accent"
        disabled={busy}
        onPress={retry}
      />

      {feedback ? (
        <View style={styles.feedbackCard} accessibilityLiveRegion="polite">
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      ) : null}

      <Button
        title={isTask ? 'Buka daftar tugas' : 'Buka kalender'}
        variant="outlined"
        onPress={() => router.navigate(isTask ? '/(tabs)/tasks' : '/(tabs)/agenda')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  heroCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomLeftRadius: 10,
    padding: 20,
    gap: 10,
  },
  heroPetrol: {
    backgroundColor: botanical.petrol,
  },
  heroWarn: {
    backgroundColor: botanical.peach,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIconPetrol: {
    backgroundColor: botanical.citron,
  },
  heroIconWarn: {
    backgroundColor: botanical.ivoryCard,
  },
  heroTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 26,
    color: botanical.petrol,
    letterSpacing: -0.4,
  },
  heroTitleLight: {
    color: botanical.ivory,
  },
  heroDesc: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 20,
    color: botanical.ink,
  },
  heroDescLight: {
    color: botanical.mutedOnPetrol,
  },
  detailCard: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: 18,
    gap: 12,
  },
  detailText: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 20,
    color: botanical.muted,
  },
  divider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
  },
  feedbackCard: {
    backgroundColor: botanical.tealSoft,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  feedbackText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.petrol,
  },
});
