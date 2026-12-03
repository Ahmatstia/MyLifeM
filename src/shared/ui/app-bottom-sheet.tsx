import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  View,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  useWindowDimensions,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { todayColors as c } from '@/theme/today';
import { layout, screenGutter, fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { AppText } from './app-text';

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
 * Bottom sheet Editorial Bento dengan transisi buka/tutup halus berbasis native-driver:
 * scrim hangat memudar lembut dan kartu muncul/menghilang dengan kurva kubik tanpa jatuh kaku.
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
  maxHeight = '88%',
  scrollable = true,
  contentContainerStyle,
  style,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gutter = screenGutter(width - insets.left - insets.right);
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
        const openAnim = Animated.timing(progress, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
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
      duration: 185,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    closeAnim.start(({ finished }) => {
      if (finished && !wasVisibleRef.current) setMounted(false);
    });
    return () => closeAnim.stop();
  }, [visible, reducedMotion, progress]);

  const shouldRender = visible || mounted;
  if (!shouldRender) return null;

  const backdropStyle = {
    opacity: progress,
  };

  const sheetAnimatedStyle = {
    opacity: progress.interpolate({
      inputRange: [0, 0.35, 1],
      outputRange: [0, 0.92, 1],
    }),
    transform: [
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [22, 0],
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.97, 1],
        }),
      },
    ],
  };

  return (
    <Modal
      visible={shouldRender}
      transparent
      animationType="none"
      statusBarTranslucent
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
          style={styles.keyboardAvoid}
          pointerEvents="box-none"
        >
          <Animated.View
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
            {/* Subtle Grabber Handle */}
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
                        color={c.ink}
                        style={styles.titleText}
                      >
                        {title}
                      </AppText>
                    )}
                    {subtitle && (
                      <AppText variant="bodySmall" color={c.muted} numberOfLines={2}>
                        {subtitle}
                      </AppText>
                    )}
                  </View>
                </View>

                {headerRight !== undefined ? (
                  headerRight
                ) : (
                  <Pressable
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Tutup modal"
                    style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                  >
                    <X size={18} color={c.ink} strokeWidth={2.4} />
                  </Pressable>
                )}
              </View>
            )}

            {/* Content Area */}
            {scrollable ? (
              <ScrollView
                style={styles.scroll}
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
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(38, 32, 24, 0.42)',
  },
  keyboardAvoid: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    alignSelf: 'center',
    maxWidth: layout.maxWidth,
    width: '100%',
    backgroundColor: c.paper,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: c.line,
    overflow: 'hidden',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 12,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: c.line,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: space[1],
    paddingBottom: space[3],
    borderBottomWidth: 1,
    borderBottomColor: c.line,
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
    borderRadius: radius.pill,
    backgroundColor: c.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  titleText: {
    fontFamily: fontFamily.display,
  },
  closeBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
  },
  closeBtnPressed: {
    backgroundColor: c.completed,
    transform: [{ scale: 0.96 }],
  },
  scroll: {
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
    borderTopColor: c.line,
    backgroundColor: c.paper,
  },
});
