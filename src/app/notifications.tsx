import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import {
  AlarmClock,
  Bell,
  CalendarDays,
  ChevronRight,
  CheckCheck,
  Clock3,
  Flame,
  Moon,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { Screen, FormScreenHeader } from '@/shared/ui';
import { radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useNotificationStore } from '@/shared/notifications/notification-store';
import { useNotificationCenter } from '@/features/notifications/presentation/hooks/use-notification-center';
import { backOrHome } from '@/shared/utils/back-or-home';

export default function NotificationsScreen() {
  const { notices, markRead } = useNotificationStore();
  const { urgentDeadlines, upcomingReminders, prayerReminder, isLoading } = useNotificationCenter();

  const unread = notices.filter((item) => !item.read).length;
  const overdueCount = urgentDeadlines.filter((item) => item.urgency === 'OVERDUE').length;
  const totalReminderCount = upcomingReminders.length + (prayerReminder.enabled && prayerReminder.activeCount > 0 ? 1 : 0);
  const isCompletelyEmpty =
    !isLoading &&
    notices.length === 0 &&
    urgentDeadlines.length === 0 &&
    upcomingReminders.length === 0 &&
    !(prayerReminder.enabled && prayerReminder.activeCount > 0);

  return (
    <Screen scrollable style={styles.screenBg}>
      <FormScreenHeader
        title="Notifikasi"
        onBack={backOrHome}
        rightAction={
          unread > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tandai semua dibaca"
              onPress={() => markRead()}
              style={({ pressed }) => [styles.markBtn, pressed && styles.pressed]}
            >
              <CheckCheck size={19} color={botanical.citron} strokeWidth={2.4} />
            </Pressable>
          ) : null
        }
      />

      <Text style={styles.introSub}>
        Pusat tenggat mendekat, alarm tugas, pengingat kalender, dan status izin pengingat.
      </Text>

      {/* Ringkasan Cepat 2 Kartu */}
      <View style={styles.summaryRow}>
        <View
          style={[
            styles.summaryTile,
            overdueCount > 0 ? styles.summaryTileCoral : styles.summaryTileCitron,
          ]}
        >
          <Text style={[styles.summaryCount, overdueCount > 0 && styles.summaryTextLight]}>
            {urgentDeadlines.length}
          </Text>
          <Text
            style={[styles.summaryLabel, overdueCount > 0 && styles.summaryTextLight]}
            numberOfLines={1}
          >
            {overdueCount > 0
              ? overdueCount === urgentDeadlines.length
                ? 'Tenggat terlewat'
                : `Tenggat (${overdueCount} terlewat)`
              : 'Tenggat dekat'}
          </Text>
        </View>

        <View style={[styles.summaryTile, styles.summaryTileTeal]}>
          <Text style={styles.summaryCount}>{totalReminderCount}</Text>
          <Text style={styles.summaryLabel} numberOfLines={1}>
            Pengingat aktif
          </Text>
        </View>
      </View>

      {/* 1. Peringatan Sistem / Izin (jika ada) */}
      {notices.length > 0 ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>
            {unread > 0 ? `Perlu diperiksa (${unread})` : 'Status sistem pengingat'}
          </Text>
          <View style={styles.listWrap}>
            {notices.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}${item.read ? '' : ', belum dibaca'}`}
                onPress={() => {
                  markRead(item.id);
                  router.push({ pathname: '/reminders', params: { kind: item.kind, notice: item.id } });
                }}
                style={({ pressed }) => [
                  styles.card,
                  !item.read && styles.cardUnread,
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.leafIcon,
                    { backgroundColor: item.kind === 'calendar' ? botanical.tealSoft : botanical.peach },
                  ]}
                >
                  {item.kind === 'calendar' ? (
                    <CalendarDays size={20} color={botanical.petrol} strokeWidth={2.2} />
                  ) : (
                    <Clock3 size={20} color={botanical.petrol} strokeWidth={2.2} />
                  )}
                </View>
                <View style={styles.copy}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardSub} numberOfLines={2}>
                    {item.message}
                  </Text>
                </View>
                <ChevronRight size={18} color={botanical.muted} strokeWidth={2.2} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* 2. Tenggat Terlewat & Mendekat */}
      {urgentDeadlines.length > 0 ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Tenggat terlewat & mendekat</Text>
          <View style={styles.listWrap}>
            {urgentDeadlines.map((item) => {
              const isOverdue = item.urgency === 'OVERDUE';
              const isToday = item.urgency === 'TODAY';
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}, ${item.urgencyLabel}`}
                  onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: item.taskId } })}
                  style={({ pressed }) => [
                    styles.card,
                    isOverdue && styles.cardOverdue,
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[
                      styles.leafIcon,
                      {
                        backgroundColor: isOverdue
                          ? botanical.coral
                          : isToday
                            ? botanical.citron
                            : botanical.tealSoft,
                      },
                    ]}
                  >
                    <Flame
                      size={19}
                      color={isOverdue ? botanical.ivory : botanical.petrol}
                      strokeWidth={2.3}
                    />
                  </View>
                  <View style={styles.copy}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text
                        style={[
                          styles.urgencyMeta,
                          isOverdue && styles.urgencyMetaOverdue,
                        ]}
                        numberOfLines={1}
                      >
                        {item.urgencyLabel}
                      </Text>
                      {item.targetName ? (
                        <Text style={styles.cardSub} numberOfLines={1}>
                          {` · ${item.targetName}`}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <ChevronRight size={18} color={botanical.muted} strokeWidth={2.2} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* 3. Alarm & Pengingat Mendatang */}
      {upcomingReminders.length > 0 || (prayerReminder.enabled && prayerReminder.activeCount > 0) ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Alarm & pengingat aktif</Text>
          <View style={styles.listWrap}>
            {upcomingReminders.map((item) => {
              const isAlarm = item.kind === 'TASK_ALARM';
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}, ${item.timeLabel}, ${item.subtitle}`}
                  onPress={() => {
                    if (item.taskId) {
                      router.push({ pathname: '/tasks/[id]', params: { id: item.taskId } });
                    } else if (item.agendaDate) {
                      router.push({ pathname: '/(tabs)/agenda', params: { date: item.agendaDate } });
                    }
                  }}
                  style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                >
                  <View
                    style={[
                      styles.leafIcon,
                      { backgroundColor: isAlarm ? botanical.citron : botanical.tealSoft },
                    ]}
                  >
                    {isAlarm ? (
                      <AlarmClock size={19} color={botanical.petrol} strokeWidth={2.3} />
                    ) : (
                      <CalendarDays size={19} color={botanical.petrol} strokeWidth={2.3} />
                    )}
                  </View>
                  <View style={styles.copy}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.cardSub} numberOfLines={1}>
                      {item.subtitle}
                    </Text>
                  </View>
                  <View style={styles.timePill}>
                    <Text style={styles.timePillText}>{item.timeLabel}</Text>
                  </View>
                </Pressable>
              );
            })}

            {prayerReminder.enabled && prayerReminder.activeCount > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Pengingat waktu shalat aktif"
                onPress={() => router.push('/settings')}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <View style={[styles.leafIcon, { backgroundColor: botanical.peach }]}>
                  <Moon size={19} color={botanical.petrol} strokeWidth={2.2} />
                </View>
                <View style={styles.copy}>
                  <Text style={styles.cardTitle}>Pengingat waktu shalat aktif</Text>
                  <Text style={styles.cardSub} numberOfLines={1}>
                    {`${prayerReminder.activeCount} waktu shalat · ${
                      prayerReminder.minutesBefore === 0
                        ? 'tepat saat azan'
                        : `${prayerReminder.minutesBefore} mnt sebelum azan`
                    }`}
                  </Text>
                </View>
                <ChevronRight size={18} color={botanical.muted} strokeWidth={2.2} />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Empty State saat semua tenang */}
      {isCompletelyEmpty ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyStamp}>
            <Bell size={28} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <Text style={styles.emptyTitle}>Semua aman & terkendali</Text>
          <Text style={styles.emptySub}>
            Belum ada tenggat mendesak, alarm aktif, atau peringatan pengingat saat ini.
          </Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cara kerja pengingat kalender"
        onPress={() => router.push({ pathname: '/reminders', params: { kind: 'calendar' } })}
        style={({ pressed }) => [styles.infoCard, pressed && styles.pressed]}
      >
        <View style={[styles.leafIconSmall, { backgroundColor: botanical.petrol }]}>
          <CalendarDays size={16} color={botanical.citron} strokeWidth={2.3} />
        </View>
        <Text style={styles.infoText}>Cara kerja pengingat kalender</Text>
        <ChevronRight size={18} color={botanical.petrol} strokeWidth={2.2} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  markBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: botanical.petrol,
  },
  introSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    marginTop: -4,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryTile: {
    flex: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 2,
  },
  summaryTileCitron: {
    backgroundColor: botanical.citron,
  },
  summaryTileCoral: {
    backgroundColor: botanical.coral,
  },
  summaryTileTeal: {
    backgroundColor: botanical.tealSoft,
  },
  summaryCount: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },
  summaryTextLight: {
    color: botanical.ivory,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 17,
    lineHeight: 22,
    color: botanical.ink,
    letterSpacing: -0.2,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 32,
    paddingHorizontal: 20,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  emptyStamp: {
    width: 62,
    height: 62,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomLeftRadius: 8,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 19,
    lineHeight: 24,
    color: botanical.ink,
  },
  emptySub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    textAlign: 'center',
  },
  listWrap: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 24,
    backgroundColor: botanical.ivoryCard,
  },
  cardUnread: {
    borderColor: botanical.teal,
    borderWidth: 1.5,
  },
  cardOverdue: {
    borderColor: botanical.coral,
    borderWidth: 1.4,
  },
  leafIcon: {
    width: 42,
    height: 42,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leafIconSmall: {
    width: 34,
    height: 34,
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    borderBottomRightRadius: 13,
    borderBottomLeftRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  cardTitle: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 19,
    color: botanical.ink,
  },
  cardSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  urgencyMeta: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 17,
    color: botanical.petrol,
  },
  urgencyMetaOverdue: {
    color: botanical.coral,
  },
  timePill: {
    backgroundColor: botanical.petrol,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  timePillText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.citron,
    fontVariant: ['tabular-nums'],
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: botanical.tealSoft,
    marginTop: space[1],
  },
  infoText: {
    flex: 1,
    fontFamily: botanicalFont.extrabold,
    fontSize: 14,
    lineHeight: 19,
    color: botanical.petrol,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
