import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Bell, CalendarDays, ChevronRight, CheckCheck, Clock3 } from 'lucide-react-native';
import { router } from 'expo-router';
import { Screen, FormScreenHeader } from '@/shared/ui';
import { space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useNotificationStore } from '@/shared/notifications/notification-store';
import { backOrHome } from '@/shared/utils/back-or-home';

export default function NotificationsScreen() {
  const { notices, markRead } = useNotificationStore();
  const unread = notices.filter((item) => !item.read).length;

  return (
    <Screen scrollable style={styles.screenBg}>
      <FormScreenHeader title="Notifikasi" onBack={backOrHome} rightAction={null} />

      <View style={styles.heading}>
        <Text style={styles.headingTitle}>
          {unread ? `${unread} perlu dilihat` : 'Kabar untukmu'}
        </Text>
        {unread > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tandai semua dibaca"
            onPress={() => markRead()}
            style={({ pressed }) => [styles.markBtn, pressed && styles.pressed]}
          >
            <CheckCheck size={19} color={botanical.citron} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.introSub}>
        Info pengingat berkumpul di sini. Ketuk untuk melihat detail dan menindaklanjutinya.
      </Text>

      {notices.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyStamp}>
            <Bell size={28} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <Text style={styles.emptyTitle}>Tidak ada peringatan</Text>
          <Text style={styles.emptySub}>
            Jika ada pengingat yang perlu diperiksa, kamu akan menemukannya di sini.
          </Text>
        </View>
      ) : null}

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
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  headingTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 26,
    color: botanical.ink,
    letterSpacing: -0.4,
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
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: botanical.tealSoft,
  },
  infoText: {
    flex: 1,
    fontFamily: botanicalFont.extrabold,
    fontSize: 14,
    lineHeight: 19,
    color: botanical.petrol,
  },
  pressed: {
    opacity: 0.8,
  },
});
