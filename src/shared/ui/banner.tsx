import React from 'react';
import { View, Pressable, type ViewStyle, StyleSheet } from 'react-native';
import { Info, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { colors } from '@/theme/colors';
import { todayColors as c } from '@/theme/today';
import { radius, space } from '@/theme/tokens';
import { AppText } from './app-text';

export type BannerVariant = 'info' | 'warning' | 'error' | 'success';

export interface BannerProps {
  message: string;
  variant?: BannerVariant;
  actionText?: string;
  onActionPress?: () => void;
  style?: ViewStyle;
}

export const Banner: React.FC<BannerProps> = ({
  message,
  variant = 'info',
  actionText,
  onActionPress,
  style,
}) => {
  let backgroundColor: string = c.sky;
  let onContainerColor: string = c.skyInk;
  let borderColor: string = 'rgba(61, 102, 130, 0.22)';
  let IconComponent = Info;

  switch (variant) {
    case 'info':
      backgroundColor = c.sky;
      onContainerColor = c.skyInk;
      borderColor = 'rgba(61, 102, 130, 0.22)';
      IconComponent = Info;
      break;
    case 'warning':
      backgroundColor = c.goldSoft;
      onContainerColor = c.goldInk;
      borderColor = 'rgba(114, 82, 31, 0.22)';
      IconComponent = AlertTriangle;
      break;
    case 'error':
      backgroundColor = colors.errorContainer;
      onContainerColor = colors.onErrorContainer;
      borderColor = 'rgba(134, 80, 46, 0.24)';
      IconComponent = AlertCircle;
      break;
    case 'success':
      backgroundColor = c.mint;
      onContainerColor = c.mintInk;
      borderColor = 'rgba(44, 107, 79, 0.22)';
      IconComponent = CheckCircle2;
      break;
  }

  const containerStyle: ViewStyle = {
    backgroundColor,
    borderWidth: 1,
    borderColor,
    borderRadius: radius.lg,
    padding: space[4], // 16 dp
    flexDirection: 'row',
    alignItems: 'flex-start',
  };

  return (
    <View style={[containerStyle, style]}>
      {/* Icon 24 dp with on...Container color per DESIGN.md */}
      <View style={styles.iconWrapper}>
        <IconComponent size={24} color={onContainerColor} />
      </View>

      {/* Message Text with on...Container color */}
      <View style={styles.textWrapper}>
        <AppText variant="bodyMedium" style={{ color: onContainerColor }}>
          {message}
        </AppText>
      {/* Keep actions below the message so large text retains readable line widths. */}
      {actionText && onActionPress && (
        <Pressable
          onPress={onActionPress}
          accessibilityRole="button"
          style={styles.actionButton}
        >
          <AppText
            variant="labelLarge"
            style={{ color: onContainerColor, textDecorationLine: 'underline' }}
          >
            {actionText}
          </AppText>
        </Pressable>
      )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  iconWrapper: {
    marginRight: space[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrapper: {
    flex: 1,
    minWidth: 0,
  },
  actionButton: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: space[1],
    paddingHorizontal: space[2],
  },
});
