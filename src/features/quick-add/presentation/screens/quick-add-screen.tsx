import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckCircle2,
  Target,
  Calendar,
  Lightbulb,
  ChevronRight,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { layout, screenGutter, space, radius } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { motion } from '@/shared/ui/motion';
import { hapticSelection } from '@/shared/utils/haptics';

type QuickAddItem = {
  id: string;
  label: string;
  subtitle: string;
  pathname: string;
  icon: LucideIcon;
  color: string;
};

const ITEMS: QuickAddItem[] = [
  {
    id: 'priority',
    label: 'Catat Tugas',
    subtitle: 'Simpan dulu. Tentukan rencananya nanti.',
    pathname: '/tasks/new',
    icon: CheckCircle2,
    color: botanical.citron,
  },
  {
    id: 'target',
    label: 'Target Hidup',
    subtitle: 'Susun tujuan dengan tahapan dan tugas.',
    pathname: '/targets/new',
    icon: Target,
    color: botanical.peach,
  },
  {
    id: 'agenda',
    label: 'Agenda & Kalender',
    subtitle: 'Catat kegiatan pada tanggal tertentu.',
    pathname: '/agenda/new',
    icon: Calendar,
    color: botanical.tealSoft,
  },
  {
    id: 'note',
    label: 'Catatan Ide',
    subtitle: 'Simpan ide cepat sebelum lupa.',
    pathname: '/notes',
    icon: Lightbulb,
    color: botanical.ivorySand,
  },
];

export const QuickAddScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { width, height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const useNativeDriver = Platform.OS !== 'web';
  const startAnimated = Platform.OS !== 'web';
  const [progress] = useState(() => new Animated.Value(startAnimated ? 0 : 1));
  const [drag] = useState(() => new Animated.Value(0));
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (!startAnimated || reducedMotion) {
      progress.setValue(1);
      return;
    }
    const open = Animated.spring(progress, {
      toValue: 1,
      useNativeDriver,
      ...motion.spring.sheet,
    });
    open.start();
    return () => open.stop();
  }, [progress, reducedMotion, startAnimated, useNativeDriver]);

  const dismiss = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    hapticSelection();
    if (!startAnimated || reducedMotion) {
      router.back();
      return;
    }
    Animated.timing(progress, {
      toValue: 0,
      duration: motion.duration.fast,
      easing: motion.easing.exit,
      useNativeDriver,
    }).start(() => {
      router.back();
    });
  }, [isClosing, progress, reducedMotion, startAnimated, useNativeDriver]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4,
        onPanResponderGrant: () => {
          drag.stopAnimation();
        },
        onPanResponderMove: (_evt, g) => {
          drag.setValue(g.dy >= 0 ? g.dy : g.dy * 0.15);
        },
        onPanResponderRelease: (_evt, g) => {
          if (g.dy > 96 || g.vy > 1.0) {
            dismiss();
            return;
          }
          Animated.spring(drag, {
            toValue: 0,
            useNativeDriver: Platform.OS !== 'web',
            ...motion.spring.sheet,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(drag, {
            toValue: 0,
            useNativeDriver: Platform.OS !== 'web',
            ...motion.spring.sheet,
          }).start();
        },
      }),
    [dismiss, drag]
  );

  const handleSelect = (item: QuickAddItem) => {
    hapticSelection();
    router.replace(item.pathname as any);
  };

  const slideDistance = Math.round(windowHeight * 0.55);
  const sheetTranslateY = Animated.add(
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [slideDistance, 0],
    }),
    drag.interpolate({
      inputRange: [-160, 0, 1200],
      outputRange: [-24, 0, 1200],
      extrapolate: 'clamp',
    })
  );

  const scrimOpacity = Animated.multiply(
    progress,
    drag.interpolate({
      inputRange: [0, slideDistance],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    })
  );

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <Animated.View style={[styles.scrim, { opacity: scrimOpacity }]}>
        <Pressable
          accessible={false}
          focusable={false}
          tabIndex={-1}
          style={StyleSheet.absoluteFill}
          onPress={dismiss}
          accessibilityLabel="Tutup"
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          {
            paddingBottom: insets.bottom + space[5],
            paddingHorizontal: screenGutter(width - insets.left - insets.right),
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        <View {...panResponder.panHandlers}>
          <View style={styles.handleWrap}>
            <View style={styles.handleBar} />
          </View>

          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>
              Tambahkan
            </Text>
            <Pressable
              onPress={dismiss}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              style={({ pressed }) => [styles.closeButton, pressed && styles.closePressed]}
            >
              <X size={19} color={botanical.citron} strokeWidth={2.6} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.actionScroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          <View style={styles.listGap}>
            {ITEMS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => handleSelect(item)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
              >
                <View style={[styles.leafCap, { backgroundColor: item.color }]}>
                  <item.icon size={20} color={botanical.petrol} strokeWidth={2.3} />
                </View>
                <View style={styles.actionCopy}>
                  <Text style={styles.itemTitle}>{item.label}</Text>
                  <Text style={styles.itemSubtitle}>{item.subtitle}</Text>
                </View>
                <ChevronRight size={18} color={botanical.muted} strokeWidth={2.2} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(13, 47, 58, 0.44)',
  },
  sheet: {
    maxHeight: '100%',
    backgroundColor: botanical.ivory,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: botanical.ivoryLine,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingTop: 10,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  handleBar: {
    width: 42,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: '#D6CCB6',
  },
  actionScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  listGap: {
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    marginBottom: 14,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: botanical.ink,
    letterSpacing: -0.6,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closePressed: {
    opacity: 0.85,
    transform: [{ scale: 0.92 }],
  },
  actionRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  leafCap: {
    width: 44,
    height: 44,
    borderTopLeftRadius: 17,
    borderTopRightRadius: 17,
    borderBottomRightRadius: 17,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCopy: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 16,
    lineHeight: 20,
    color: botanical.ink,
  },
  itemSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  pressed: {
    backgroundColor: botanical.ivorySand,
    transform: [{ scale: 0.975 }],
  },
});
