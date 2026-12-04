import React, { useEffect, useState } from 'react';
import { Animated, Platform, View, type ViewStyle, StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { motion } from './motion';

export interface ProgressBarProps {
  progress: number; // 0 to 100
  color?: string; // hex or color token
  height?: number; // 6, 8, or 12 dp
  style?: ViewStyle;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  color = colors.primary,
  height = 8,
  style,
}) => {
  const clampedProgress = Math.min(Math.max(progress, 0), 100);
  const reducedMotion = useReducedMotion();
  const [animatedProgress] = useState(() => new Animated.Value(clampedProgress));

  useEffect(() => {
    if (Platform.OS === 'web' || reducedMotion) {
      animatedProgress.setValue(clampedProgress);
      return;
    }
    const anim = Animated.timing(animatedProgress, {
      toValue: clampedProgress,
      duration: motion.duration.slow,
      easing: motion.easing.enter,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [clampedProgress, reducedMotion, animatedProgress]);

  const widthStyle =
    Platform.OS === 'web' || reducedMotion
      ? (`${clampedProgress}%` as const)
      : animatedProgress.interpolate({
          inputRange: [0, 100],
          outputRange: ['0%', '100%'],
          extrapolate: 'clamp',
        });

  return (
    <View
      style={[
        styles.track,
        {
          height,
          backgroundColor: colors.surfaceContainerHighest,
        },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clampedProgress }}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            width: widthStyle,
            backgroundColor: color,
            borderRadius: radius.full,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    width: '100%',
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
