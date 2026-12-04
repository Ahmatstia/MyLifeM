import React from 'react';
import { Pressable, View, StyleSheet, Text } from 'react-native';
import { Bell } from 'lucide-react-native';
import { router } from 'expo-router';
import { useNotificationStore } from './notification-store';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { hapticSelection } from '@/shared/utils/haptics';

export function NotificationButton() {
  const unread = useNotificationStore((state) => state.notices.filter((item) => !item.read).length);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
      onPress={() => {
        hapticSelection();
        router.push('/notifications');
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Bell size={22} color={botanical.ink} strokeWidth={2.1} />
      {unread > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 50,
    height: 48,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 26,
    borderBottomLeftRadius: 12,
    backgroundColor: botanical.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.85,
  },
  badge: {
    position: 'absolute',
    right: -4,
    top: -4,
    minWidth: 23,
    height: 23,
    borderRadius: 12,
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: botanical.ivory,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: botanicalFont.bold,
    fontSize: 11,
    lineHeight: 13,
    color: botanical.ivory,
  },
});
