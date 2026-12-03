import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  Animated,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Sun,
  ListTodo,
  Flag,
  CalendarDays,
  Sparkles,
  Bell,
  Settings,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react-native';
import { colors } from '@/theme/colors';
import { todayColors as c } from '@/theme/today';
import { layout, fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { AppText } from './app-text';

let externalOpenListener: (() => void) | null = null;

export function registerSidebarOpener(fn: (() => void) | null): void {
  externalOpenListener = fn;
}

export function openAppSidebar(): void {
  externalOpenListener?.();
}

export interface AppSidebarDrawerProps {
  visible: boolean;
  onClose: () => void;
}

export const AppSidebarDrawer: React.FC<AppSidebarDrawerProps> = ({
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(308, Math.round(width * 0.82));
  const reducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const startHiddenOnNative = Platform.OS !== 'web';
  const [progress] = useState(() => new Animated.Value(visible && !startHiddenOnNative ? 1 : 0));
  const wasVisibleRef = useRef(visible && !startHiddenOnNative);

  useEffect(() => {
    if (visible) {
      const alreadyOpen = wasVisibleRef.current;
      wasVisibleRef.current = true;
      setMounted(true);
      if (reducedMotion) {
        progress.setValue(1);
        return;
      }
      if (!alreadyOpen) {
        progress.stopAnimation();
        progress.setValue(0);
        const open = Animated.timing(progress, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });
        open.start();
        return () => open.stop();
      }
      return;
    }

    if (!wasVisibleRef.current) return;
    wasVisibleRef.current = false;
    if (reducedMotion) {
      progress.setValue(0);
      setMounted(false);
      return;
    }

    progress.stopAnimation();
    const close = Animated.timing(progress, {
      toValue: 0,
      duration: 190,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    close.start(({ finished }) => {
      if (finished && !wasVisibleRef.current) setMounted(false);
    });
    return () => close.stop();
  }, [visible, reducedMotion, progress]);

  const shouldRender = visible || mounted;
  if (!shouldRender) return null;

  const slideX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth, 0],
  });

  const navigateTo = (href: string) => {
    onClose();
    setTimeout(() => {
      router.push(href as any);
    }, 60);
  };

  return (
    <Modal
      visible={shouldRender}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: progress }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessible={false}
            focusable={false}
            tabIndex={-1}
            onPress={onClose}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawerPanel,
            {
              width: drawerWidth,
              paddingTop: insets.top + layout.screenTop,
              paddingLeft: layout.phoneGutter + insets.left,
              paddingBottom: insets.bottom + space[4],
              transform: [{ translateX: slideX }],
            },
          ]}
        >
          {/* Editorial Header */}
          <View style={styles.drawerHeader}>
            <View style={styles.brandBlock}>
              <AppText variant="labelSmall" style={styles.eyebrow}>
                MYLIFE
              </AppText>
              <AppText accessibilityRole="header" variant="headlineSmall" style={styles.drawerTitle}>
                Menu
              </AppText>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup menu"
              style={({ pressed }) => [styles.closeCircleBtn, pressed && styles.pressed]}
            >
              <X size={18} color={c.ink} strokeWidth={2.3} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Primary Navigation */}
            <AppText variant="labelSmall" color={c.muted} style={styles.sectionLabel}>
              FITUR UTAMA
            </AppText>
            <View style={styles.menuCardGroup}>
              <SidebarMenuItem
                icon={Sun}
                iconBg={c.goldSoft}
                iconColor={c.goldInk}
                title="Hari Ini"
                onPress={() => navigateTo('/(tabs)')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={ListTodo}
                iconBg={c.lilac}
                iconColor={c.lilacInk}
                title="Semua Tugas"
                onPress={() => navigateTo('/(tabs)/tasks')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={Flag}
                iconBg={c.peach}
                iconColor={c.peachInk}
                title="Target & Peta Jalan"
                onPress={() => navigateTo('/targets')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={CalendarDays}
                iconBg={c.sky}
                iconColor={c.skyInk}
                title="Kalender & Jadwal Rutin"
                onPress={() => navigateTo('/(tabs)/agenda')}
              />
            </View>

            {/* Secondary Navigation */}
            <AppText variant="labelSmall" color={c.muted} style={styles.sectionLabel}>
              TINJAUAN & SISTEM
            </AppText>
            <View style={styles.menuCardGroup}>
              <SidebarMenuItem
                icon={Sparkles}
                iconBg={c.mint}
                iconColor={c.mintInk}
                title="Tinjauan"
                onPress={() => navigateTo('/review')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={Bell}
                iconBg={c.goldSoft}
                iconColor={c.goldInk}
                title="Notifikasi"
                onPress={() => navigateTo('/notifications')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={Settings}
                iconBg={c.paper}
                iconColor={c.ink}
                title="Pengaturan"
                onPress={() => navigateTo('/settings')}
              />
            </View>
          </ScrollView>

          {/* Quiet Footer Badge */}
          <View style={styles.footerBadge}>
            <ShieldCheck size={14} color={c.mintInk} />
            <AppText variant="labelSmall" color={c.muted}>
              100% Penyimpanan Lokal
            </AppText>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

interface SidebarMenuItemProps {
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  iconBg: string;
  iconColor: string;
  title: string;
  onPress: () => void;
}

const SidebarMenuItem: React.FC<SidebarMenuItemProps> = ({
  icon: Icon,
  iconBg,
  iconColor,
  title,
  onPress,
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={title}
    style={({ pressed }) => [styles.menuItemRow, pressed && styles.menuItemPressed]}
  >
    <View style={[styles.menuIconBox, { backgroundColor: iconBg }]}>
      <Icon size={17} color={iconColor} strokeWidth={2.2} />
    </View>
    <AppText variant="titleSmall" style={styles.menuItemTitle} numberOfLines={1}>
      {title}
    </AppText>
    <ChevronRight size={16} color={c.muted} strokeWidth={2} />
  </Pressable>
);

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  drawerPanel: {
    height: '100%',
    backgroundColor: c.paper,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    paddingRight: layout.phoneGutter,
    gap: space[3],
    shadowColor: c.ink,
    shadowOffset: { width: 6, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 10,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    paddingBottom: space[1],
  },
  brandBlock: {
    flex: 1,
    gap: 1,
  },
  eyebrow: {
    color: c.muted,
    letterSpacing: 1.2,
    fontFamily: fontFamily.semibold,
  },
  drawerTitle: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  closeCircleBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    borderRadius: 16,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: space[2],
    paddingBottom: space[4],
  },
  sectionLabel: {
    letterSpacing: 0.9,
    fontFamily: fontFamily.semibold,
    marginTop: space[1],
    marginLeft: 4,
  },
  menuCardGroup: {
    backgroundColor: c.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 6,
    paddingVertical: 4,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  divider: {
    height: 1,
    backgroundColor: c.line,
    opacity: 0.55,
    marginHorizontal: 10,
  },
  menuItemRow: {
    flexDirection: 'row',
    minHeight: touchTarget.min,
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 14,
  },
  menuItemPressed: {
    backgroundColor: c.paper,
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemTitle: {
    flex: 1,
    fontFamily: fontFamily.semibold,
    color: c.ink,
  },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  pressed: { opacity: 0.72 },
});
