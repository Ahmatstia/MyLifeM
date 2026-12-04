import React, { useEffect, useState } from 'react';
import {
  Animated,
  View,
  ScrollView,
  Platform,
  StyleSheet,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';
import { layout, screenGutter, space, touchTarget } from '@/theme/tokens';
import { getCachedReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { motion } from './motion';

export interface ScreenProps {
  children: React.ReactNode;
  overlay?: React.ReactNode;
  floatingAction?: React.ReactNode;
  insideTabs?: boolean;
  scrollable?: boolean;
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
}

/**
 * Konten layar "mendarat" lembut saat pertama kali dibuka (sedikit naik + memudar
 * masuk) sehingga perpindahan layar tidak terasa seperti potongan kasar.
 * Dinonaktifkan di web dan saat "kurangi gerakan" aktif.
 */
function shouldAnimateEntrance(): boolean {
  return Platform.OS !== 'web' && getCachedReducedMotion() === false;
}

export const Screen: React.FC<ScreenProps> = ({
  children, overlay, floatingAction, insideTabs = false, scrollable = true,
  style, contentContainerStyle,
}) => {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const [entrance] = useState(() => new Animated.Value(shouldAnimateEntrance() ? 0 : 1));
  const gutter = screenGutter(width - insets.left - insets.right);
  const tabBarClearance = 70 + Math.max(0, fontScale - 1) * 20;
  const bottom = insideTabs ? tabBarClearance + insets.bottom + space[3] : insets.bottom;
  const content = [
    styles.content,
    contentContainerStyle,
    {
      paddingHorizontal: gutter,
      paddingBottom: space[4] + bottom + (floatingAction ? touchTarget.min + space[4] : 0),
    },
  ];

  useEffect(() => {
    const anim = Animated.timing(entrance, {
      toValue: 1,
      duration: motion.duration.slow,
      easing: motion.easing.enter,
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [entrance]);

  const entranceStyle = {
    opacity: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
    transform: [
      { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
    ],
  };

  return (
    <View style={[styles.root, style, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <StatusBar style="dark" />
      <Animated.View style={[styles.column, entranceStyle]}>
        {scrollable ? (
          <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false} contentContainerStyle={content}>
            {children}
          </ScrollView>
        ) : <View style={content}>{children}</View>}
        {floatingAction && (
          <View style={[styles.floating, { right: gutter, bottom: bottom + space[4] }]}>{floatingAction}</View>
        )}
      </Animated.View>
      {overlay}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: botanical.ivory },
  column: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: layout.maxWidth },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingTop: layout.screenTop, gap: layout.sectionGap },
  floating: { position: 'absolute' },
});
