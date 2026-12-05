import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  View,
  Pressable,
  PanResponder,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  useWindowDimensions,
  type DimensionValue,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout, screenGutter, radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { AppText } from './app-text';
import { motion } from './motion';
import { PressableScale } from './pressable-scale';

const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 1.1;

export interface AppBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxHeight?: DimensionValue;
  scrollable?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

/**
 * Bottom sheet Botanical Pop dengan gerak native-driver:
 * - meluncur dari bawah dengan pegas lembut (tidak memantul berlebihan),
 * - scrim memudar mengikuti posisi sheet,
 * - bisa diusap ke bawah dari pegangan/header untuk menutup (kembali memantul
 *   ke posisi bila usapan kurang jauh atau penutupan sedang diblokir).
 */
export const AppBottomSheet: React.FC<AppBottomSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  icon,
  headerRight,
  children,
  footer,
  maxHeight = '100%',
  scrollable = true,
  contentContainerStyle,
  style,
}) => {
  const insets = useSafeAreaInsets();
  const { width, height: windowHeight } = useWindowDimensions();
  const gutter = screenGutter(width - insets.left - insets.right);
  const reducedMotion = useReducedMotion();
  const useNativeDriver = Platform.OS !== 'web';

  const [mounted, setMounted] = useState(visible);
  const startHiddenOnNative = Platform.OS !== 'web';
  // progress: 0 = tertutup, 1 = terbuka penuh. drag: offset usapan jari (px).
  const [progress] = useState(() => new Animated.Value(visible && !startHiddenOnNative ? 1 : 0));
  const [drag] = useState(() => new Animated.Value(0));
  const [sheetHeight, setSheetHeight] = useState(Math.round(windowHeight * 0.6));
  const wasVisibleRef = useRef(visible && !startHiddenOnNative);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4,
        onPanResponderGrant: () => {
          drag.stopAnimation();
        },
        onPanResponderMove: (_evt, g) => {
          // Usapan ke atas diberi hambatan kuat agar terasa "menempel".
          drag.setValue(g.dy >= 0 ? g.dy : g.dy * 0.15);
        },
        onPanResponderRelease: (_evt, g) => {
          const shouldDismiss =
            g.dy > Math.min(DISMISS_DISTANCE, sheetHeight * 0.35) || g.vy > DISMISS_VELOCITY;
          if (shouldDismiss) onClose();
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
    [drag, onClose, sheetHeight]
  );

  useEffect(() => {
    if (visible) {
      const alreadyOpen = wasVisibleRef.current;
      wasVisibleRef.current = true;
      setMounted(true);
      if (reducedMotion) {
        progress.setValue(1);
        drag.setValue(0);
        return;
      }
      if (!alreadyOpen) {
        progress.stopAnimation();
        drag.setValue(0);
        progress.setValue(0);
        const openAnim = Animated.spring(progress, {
          toValue: 1,
          useNativeDriver,
          ...motion.spring.sheet,
          restDisplacementThreshold: 0.001,
          restSpeedThreshold: 0.001,
        });
        openAnim.start();
        return () => openAnim.stop();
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
    const closeAnim = Animated.timing(progress, {
      toValue: 0,
      duration: motion.duration.base,
      easing: motion.easing.exit,
      useNativeDriver,
    });
    closeAnim.start(({ finished }) => {
      if (finished && !wasVisibleRef.current) {
        drag.setValue(0);
        setMounted(false);
      }
    });
    return () => closeAnim.stop();
  }, [visible, reducedMotion, progress, drag, useNativeDriver]);

  const shouldRender = visible || mounted;
  if (!shouldRender) return null;

  const hiddenOffset = sheetHeight + 48;
  const clampedDrag = drag.interpolate({
    inputRange: [-200, 0, 2000],
    outputRange: [-30, 0, 2000],
    extrapolate: 'clamp',
  });

  const backdropStyle = {
    opacity: Animated.multiply(
      progress,
      drag.interpolate({
        inputRange: [0, hiddenOffset],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      })
    ),
  };

  const sheetAnimatedStyle = {
    transform: [
      {
        translateY: Animated.add(
          progress.interpolate({
            inputRange: [0, 1],
            outputRange: [hiddenOffset, 0],
          }),
          clampedDrag
        ),
      },
    ],
  };

  const handleSheetLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0 && Math.abs(next - sheetHeight) > 4) setSheetHeight(next);
  };

  return (
    <Modal
      visible={shouldRender}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            accessible={false}
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.keyboardAvoid, { paddingTop: insets.top + space[2] }]}
          pointerEvents="box-none"
        >
          <Animated.View
            onLayout={handleSheetLayout}
            style={[
              styles.sheetContainer,
              sheetAnimatedStyle,
              {
                maxHeight,
                paddingLeft: insets.left,
                paddingRight: insets.right,
                paddingBottom: footer ? 0 : Math.max(insets.bottom, space[3]),
              },
              style,
            ]}
          >
            {/* Area usap: pegangan + header bisa ditarik ke bawah untuk menutup */}
            <View {...panResponder.panHandlers}>
              <View style={styles.handleWrap}>
                <View style={styles.handleBar} />
              </View>

              {/* Editorial Sheet Header */}
              {(title || icon || headerRight !== undefined) && (
                <View style={[styles.header, { paddingHorizontal: gutter }]}>
                  <View style={styles.headerLeft}>
                    {icon && <View style={styles.iconCircle}>{icon}</View>}
                    <View style={styles.titleCol}>
                      {title && (
                        <AppText
                          accessibilityRole="header"
                          variant="titleLarge"
                          color={botanical.ink}
                          style={styles.titleText}
                        >
                          {title}
                        </AppText>
                      )}
                      {subtitle && (
                        <AppText variant="bodySmall" color={botanical.muted} numberOfLines={2}>
                          {subtitle}
                        </AppText>
                      )}
                    </View>
                  </View>

                  {headerRight !== undefined ? (
                    headerRight
                  ) : (
                    <PressableScale
                      onPress={onClose}
                      accessibilityRole="button"
                      accessibilityLabel="Tutup modal"
                      hitSlop={6}
                      scaleTo={0.88}
                      style={styles.closeBtn}
                      pressedStyle={styles.closeBtnPressed}
                    >
                      <X size={18} color={botanical.citron} strokeWidth={2.6} />
                    </PressableScale>
                  )}
                </View>
              )}
            </View>

            {/* Content Area */}
            {scrollable ? (
              <ScrollView
                style={styles.scroll}
                bounces={false}
                overScrollMode="never"
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[
                  styles.scrollContent,
                  contentContainerStyle,
                  { paddingHorizontal: gutter },
                ]}
              >
                {children}
              </ScrollView>
            ) : (
              <View style={[styles.staticContent, contentContainerStyle, { paddingHorizontal: gutter }]}>
                {children}
              </View>
            )}

            {footer && (
              <View
                style={[
                  styles.footer,
                  {
                    paddingHorizontal: gutter,
                    paddingBottom: Math.max(insets.bottom, space[3]),
                  },
                ]}
              >
                {footer}
              </View>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(13, 47, 58, 0.44)',
  },
  keyboardAvoid: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    alignSelf: 'center',
    maxWidth: layout.maxWidth,
    width: '100%',
    backgroundColor: botanical.ivory,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
    shadowColor: botanical.petrolDeep,
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 12,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handleBar: {
    width: 42,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: '#D6CCB6',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: space[1],
    paddingBottom: space[3],
    borderBottomWidth: 1,
    borderBottomColor: botanical.ivoryLine,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: space[3],
    marginRight: space[2],
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderBottomLeftRadius: 6,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  titleText: {
    fontFamily: botanicalFont.displayExtraBold,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: botanical.petrol,
  },
  closeBtnPressed: {
    opacity: 0.9,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingTop: space[4],
    paddingBottom: space[5],
    gap: space[3],
  },
  staticContent: {
    paddingTop: space[4],
    paddingBottom: space[4],
    gap: space[3],
  },
  footer: {
    paddingTop: space[3],
    borderTopWidth: 1,
    borderTopColor: botanical.ivoryLine,
    backgroundColor: botanical.ivory,
  },
});
