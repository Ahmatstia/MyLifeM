import React, { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { PlatformPressable } from 'expo-router/react-navigation';
import type { BottomTabBarButtonProps } from 'expo-router/js-tabs';
import type { LucideIcon } from 'lucide-react-native';
import { touchTarget } from '@/theme/tokens';
import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { motion } from './motion';

export function BottomNavButton(props: BottomTabBarButtonProps) {
  const selected = Boolean(
    props.accessibilityState?.selected || props['aria-selected']
  );

  return (
    <PlatformPressable
      {...props}
      testID={props.testID ?? 'bottom-nav-tab'}
      pressOpacity={0.88}
      pressColor="transparent"
      android_ripple={{ color: 'transparent', borderless: false }}
      hoverEffect={{ color: 'transparent', hoverOpacity: 0, activeOpacity: 0 }}
      style={[
        props.style,
        styles.button,
        selected && styles.buttonActive,
      ]}
    />
  );
}

interface BottomNavIconProps {
  icon: LucideIcon;
  focused: boolean;
  tint?: string;
}

/**
 * Ikon tab dengan animasi "pop" pegas saat menjadi aktif: sedikit mengecil lalu
 * memantul ke ukuran penuh sambil terangkat 1px, memberi rasa tab "terpilih".
 */
export function BottomNavIcon({ icon: Icon, focused }: BottomNavIconProps) {
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!focused || reducedMotion) {
      scale.setValue(1);
      return;
    }
    scale.setValue(0.78);
    const anim = Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: Platform.OS !== 'web',
      ...motion.spring.pop,
    });
    anim.start();
    return () => anim.stop();
  }, [focused, reducedMotion, scale]);

  return (
    <Animated.View style={[styles.icon, { transform: [{ scale }] }]}>
      <Icon
        size={20}
        color={focused ? botanical.ink : 'rgba(246, 239, 223, 0.88)'}
        strokeWidth={focused ? 2.3 : 1.9}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTarget.min,
    backgroundColor: 'transparent',
    borderRadius: 28,
    marginVertical: 2,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonActive: {
    backgroundColor: botanical.citron,
  },
  icon: {
    width: 32,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
