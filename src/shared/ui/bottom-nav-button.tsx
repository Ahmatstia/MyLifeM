import React from 'react';
import { View, StyleSheet } from 'react-native';
import { PlatformPressable } from 'expo-router/react-navigation';
import type { BottomTabBarButtonProps } from 'expo-router/js-tabs';
import type { LucideIcon } from 'lucide-react-native';
import { touchTarget } from '@/theme/tokens';
import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';

export function BottomNavButton(props: BottomTabBarButtonProps) {
  const selected = Boolean(
    props.accessibilityState?.selected || props['aria-selected']
  );

  return (
    <PlatformPressable
      {...props}
      testID={props.testID ?? 'bottom-nav-tab'}
      pressOpacity={1}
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

export function BottomNavIcon({ icon: Icon, focused }: BottomNavIconProps) {
  return (
    <View style={styles.icon}>
      <Icon
        size={20}
        color={focused ? botanical.ink : 'rgba(246, 239, 223, 0.88)'}
        strokeWidth={focused ? 2.3 : 1.9}
      />
    </View>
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
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  icon: {
    width: 32,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
