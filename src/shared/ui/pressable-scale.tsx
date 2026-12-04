import React, { useEffect, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { hapticLight, hapticSelection } from '@/shared/utils/haptics';
import { motion } from './motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Gaya tambahan saat ditekan (warna/opasitas). Skala sudah ditangani otomatis. */
  pressedStyle?: StyleProp<ViewStyle>;
  /** Skala saat ditekan. Default 0.96 (tombol). Gunakan ~0.98 untuk baris/kartu lebar. */
  scaleTo?: number;
  /** Getaran ringan saat ditekan. */
  haptic?: 'selection' | 'light' | false;
}

/**
 * Pressable dengan umpan balik "squish" berbasis pegas (native driver):
 * menyusut cepat saat disentuh, kembali dengan pantulan kecil saat dilepas.
 * Otomatis menjadi statis bila pengguna mengaktifkan "kurangi gerakan".
 */
export function PressableScale({
  children,
  style,
  pressedStyle,
  scaleTo = motion.scale.button,
  haptic = false,
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: PressableScaleProps) {
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const useNativeDriver = Platform.OS !== 'web';

  useEffect(() => () => scale.stopAnimation(), [scale]);

  const animateTo = (toValue: number, config: { speed: number; bounciness: number }) => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, { toValue, useNativeDriver, ...config }).start();
  };

  const handlePressIn = (event: GestureResponderEvent) => {
    setPressed(true);
    animateTo(scaleTo, motion.spring.pressIn);
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    setPressed(false);
    animateTo(1, motion.spring.pressOut);
    onPressOut?.(event);
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (haptic === 'selection') hapticSelection();
    else if (haptic === 'light') hapticLight();
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPress={onPress ? handlePress : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, pressed && !disabled ? pressedStyle : null, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}
