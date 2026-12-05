import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Platform,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Sunrise,
  ListTodo,
  Flag,
  CalendarDays,
  Lightbulb,
  Sparkles,
  Bell,
  Settings,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react-native';
import { layout, space, touchTarget } from '@/theme/tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { hapticSelection } from '@/shared/utils/haptics';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { motion } from './motion';
import { MyLifeLogo } from './mylife-logo';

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
  const drawerWidth = Math.min(316, Math.round(width * 0.84));
  const reducedMotion = useReducedMotion();
  const useNativeDriver = Platform.OS !== 'web';
  const [mounted, setMounted] = useState(visible);
  const startHiddenOnNative = Platform.OS !== 'web';
  const [progress] = useState(() => new Animated.Value(visible && !startHiddenOnNative ? 1 : 0));
  const [dragX] = useState(() => new Animated.Value(0));
  const wasVisibleRef = useRef(visible && !startHiddenOnNative);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) =>
          g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
        onPanResponderGrant: () => {
          dragX.stopAnimation();
        },
        onPanResponderMove: (_evt, g) => {
          dragX.setValue(g.dx <= 0 ? g.dx : g.dx * 0.12);
        },
        onPanResponderRelease: (_evt, g) => {
          const dismiss = g.dx < -drawerWidth * 0.28 || g.vx < -0.8;
          if (dismiss) onClose();
          Animated.spring(dragX, {
            toValue: 0,
            useNativeDriver: Platform.OS !== 'web',
            ...motion.spring.sheet,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(dragX, {
            toValue: 0,
            useNativeDriver: Platform.OS !== 'web',
            ...motion.spring.sheet,
          }).start();
        },
      }),
    [dragX, drawerWidth, onClose]
  );

  useEffect(() => {
    if (visible) {
      const alreadyOpen = wasVisibleRef.current;
      wasVisibleRef.current = true;
      setMounted(true);
      if (reducedMotion) {
        progress.setValue(1);
        dragX.setValue(0);
        return;
      }
      if (!alreadyOpen) {
        progress.stopAnimation();
        dragX.setValue(0);
        progress.setValue(0);
        const open = Animated.spring(progress, {
          toValue: 1,
          useNativeDriver,
          ...motion.spring.sheet,
          restDisplacementThreshold: 0.001,
          restSpeedThreshold: 0.001,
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
      duration: motion.duration.base,
      easing: motion.easing.exit,
      useNativeDriver,
    });
    close.start(({ finished }) => {
      if (finished && !wasVisibleRef.current) {
        dragX.setValue(0);
        setMounted(false);
      }
    });
    return () => close.stop();
  }, [visible, reducedMotion, progress, dragX, useNativeDriver]);

  const shouldRender = visible || mounted;
  if (!shouldRender) return null;

  const clampedDragX = dragX.interpolate({
    inputRange: [-drawerWidth, 0, 120],
    outputRange: [-drawerWidth, 0, 16],
    extrapolate: 'clamp',
  });

  const slideX = Animated.add(
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [-drawerWidth, 0],
    }),
    clampedDragX
  );

  const backdropOpacity = Animated.multiply(
    progress,
    dragX.interpolate({
      inputRange: [-drawerWidth, 0],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    })
  );

  const navigateTo = (href: string) => {
    hapticSelection();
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
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessible={false}
            focusable={false}
            tabIndex={-1}
            onPress={onClose}
          />
        </Animated.View>

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.drawerPanel,
            {
              width: drawerWidth,
              paddingTop: insets.top + 18,
              paddingLeft: layout.phoneGutter + insets.left,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
              transform: [{ translateX: slideX }],
            },
          ]}
        >
          {/* Header Botanical Pop */}
          <View style={styles.drawerHeader}>
            <MyLifeLogo size={40} />
            <Text accessibilityRole="header" style={styles.drawerTitle}>
              Menu
            </Text>

            <Pressable
              onPress={() => {
                hapticSelection();
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel="Tutup menu"
              style={({ pressed }) => [styles.closeCircleBtn, pressed && styles.pressed]}
            >
              <X size={20} color={botanical.citron} strokeWidth={2.6} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Fitur utama */}
            <Text style={styles.sectionLabel}>Fitur utama</Text>
            <View style={styles.menuCardGroup}>
              <SidebarMenuItem
                icon={Sunrise}
                iconBg={botanical.citron}
                iconColor={botanical.petrol}
                title="Hari ini"
                onPress={() => navigateTo('/(tabs)')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={ListTodo}
                iconBg={botanical.tealSoft}
                iconColor={botanical.petrol}
                title="Semua tugas"
                onPress={() => navigateTo('/(tabs)/tasks')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={Flag}
                iconBg={botanical.tealSoft}
                iconColor={botanical.petrol}
                title="Target & Peta Jalan"
                onPress={() => navigateTo('/targets')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={CalendarDays}
                iconBg={botanical.tealSoft}
                iconColor={botanical.petrol}
                title="Kalender & Jadwal"
                onPress={() => navigateTo('/(tabs)/agenda')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={Lightbulb}
                iconBg={botanical.peach}
                iconColor={botanical.petrol}
                title="Catatan Ide"
                onPress={() => navigateTo('/notes')}
              />
            </View>

            {/* Sistem */}
            <Text style={[styles.sectionLabel, styles.sectionLabelSpaced]}>Sistem</Text>
            <View style={styles.menuCardGroup}>
              <SidebarMenuItem
                icon={Sparkles}
                iconBg={botanical.tealSoft}
                iconColor={botanical.petrol}
                title="Tinjauan"
                onPress={() => navigateTo('/review')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={Bell}
                iconBg={botanical.tealSoft}
                iconColor={botanical.petrol}
                title="Notifikasi"
                onPress={() => navigateTo('/notifications')}
              />
              <View style={styles.divider} />
              <SidebarMenuItem
                icon={Settings}
                iconBg={botanical.tealSoft}
                iconColor={botanical.petrol}
                title="Pengaturan"
                onPress={() => navigateTo('/settings')}
              />
            </View>
          </ScrollView>

          {/* Footer Lokal */}
          <View style={styles.footerRow}>
            <ShieldCheck size={16} color={botanical.tealInk} strokeWidth={2.2} />
            <Text style={styles.footerText}>100% penyimpanan lokal</Text>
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
      <Icon size={18} color={iconColor} strokeWidth={2.2} />
    </View>
    <Text style={styles.menuItemTitle} numberOfLines={1}>
      {title}
    </Text>
    <ChevronRight size={17} color={botanical.muted} strokeWidth={2.2} />
  </Pressable>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(13, 47, 58, 0.44)',
  },
  drawerPanel: {
    height: '100%',
    backgroundColor: botanical.ivory,
    borderTopRightRadius: 32,
    borderBottomRightRadius: 32,
    paddingRight: layout.phoneGutter,
    gap: 14,
    shadowColor: botanical.petrolDeep,
    shadowOffset: { width: 8, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 22,
    elevation: 12,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 4,
  },
  drawerTitle: {
    flex: 1,
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 36,
    lineHeight: 40,
    color: botanical.ink,
    letterSpacing: -0.8,
  },
  closeCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 8,
    paddingBottom: space[4],
  },
  sectionLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.muted,
    marginLeft: 2,
    marginBottom: 2,
  },
  sectionLabelSpaced: {
    marginTop: 14,
  },
  menuCardGroup: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  divider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    opacity: 0.75,
    marginHorizontal: 10,
  },
  menuItemRow: {
    flexDirection: 'row',
    minHeight: touchTarget.min + 4,
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 8,
    paddingVertical: 9,
    borderRadius: 18,
  },
  menuItemPressed: {
    backgroundColor: botanical.ivory,
    transform: [{ scale: 0.975 }],
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemTitle: {
    flex: 1,
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 20,
    color: botanical.ink,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 6,
  },
  footerText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.tealInk,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.92 }],
  },
});
