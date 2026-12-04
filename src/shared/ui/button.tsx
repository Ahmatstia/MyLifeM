import React from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  type ViewStyle,
  StyleSheet,
} from 'react-native';
import { radius, space, touchTarget } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { PressableScale } from './pressable-scale';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger' | 'accent';
export type ButtonSize = 'standard' | 'cta' | 'compact';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'filled',
  size = 'standard',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  style,
}) => {
  const isInteractive = !disabled && !loading;

  const height =
    size === 'cta'
      ? 54
      : size === 'compact'
        ? 44
        : 50;

  let backgroundColor: string = 'transparent';
  let borderColor: string | undefined;
  let borderWidth = 0;
  let borderBottomWidth = 0;
  let borderBottomColor: string | undefined;
  let textColor: string = botanical.ivory;
  let loaderColor: string = botanical.ivory;

  switch (variant) {
    case 'accent':
      backgroundColor = botanical.citron;
      borderBottomWidth = 3;
      borderBottomColor = botanical.citronEdge;
      textColor = botanical.petrol;
      loaderColor = botanical.petrol;
      break;
    case 'filled':
      backgroundColor = botanical.petrol;
      borderBottomWidth = 3;
      borderBottomColor = botanical.petrolDeep;
      textColor = botanical.citron;
      loaderColor = botanical.citron;
      break;
    case 'tonal':
      backgroundColor = botanical.tealSoft;
      textColor = botanical.petrol;
      loaderColor = botanical.petrol;
      break;
    case 'outlined':
      backgroundColor = botanical.ivoryCard;
      borderColor = botanical.petrol;
      borderWidth = 1.6;
      textColor = botanical.petrol;
      loaderColor = botanical.petrol;
      break;
    case 'text':
      backgroundColor = 'transparent';
      textColor = botanical.petrol;
      loaderColor = botanical.petrol;
      break;
    case 'danger':
      backgroundColor = botanical.coral;
      textColor = botanical.ivory;
      loaderColor = botanical.ivory;
      break;
  }

  const containerStyle: ViewStyle = {
    minHeight: height,
    minWidth: fullWidth ? '100%' : touchTarget.min,
    backgroundColor,
    borderRadius: radius.pill,
    borderWidth,
    borderColor,
    ...(borderBottomWidth > 0 ? { borderBottomWidth, borderBottomColor } : {}),
    paddingHorizontal: size === 'compact' ? space[4] : space[5],
    paddingVertical: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: disabled ? 0.48 : 1,
  };

  return (
    <PressableScale
      onPress={isInteractive ? onPress : undefined}
      disabled={!isInteractive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !isInteractive, busy: loading }}
      scaleTo={fullWidth ? 0.975 : 0.955}
      style={[containerStyle, style]}
      pressedStyle={styles.pressed}
      hitSlop={size === 'compact' ? { top: 4, bottom: 4, left: 4, right: 4 } : undefined}
    >
      {loading ? (
        <ActivityIndicator size="small" color={loaderColor} />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon ? <View style={styles.iconMargin}>{leftIcon}</View> : null}
          <Text
            style={[
              styles.label,
              size === 'compact' ? styles.labelCompact : styles.labelStandard,
              { color: textColor },
            ]}
          >
            {title}
          </Text>
          {rightIcon ? <View style={styles.rightIconMargin}>{rightIcon}</View> : null}
        </View>
      )}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  label: {
    flexShrink: 1,
    fontFamily: botanicalFont.extrabold,
    textAlign: 'center',
  },
  labelStandard: {
    fontSize: 15,
    lineHeight: 20,
  },
  labelCompact: {
    fontSize: 13,
    lineHeight: 18,
  },
  iconMargin: {
    marginRight: space[2],
  },
  rightIconMargin: {
    marginLeft: space[2],
  },
  pressed: {
    opacity: 0.9,
  },
});
