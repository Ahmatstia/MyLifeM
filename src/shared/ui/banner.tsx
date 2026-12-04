import React from 'react';
import { View, Pressable, type ViewStyle, StyleSheet } from 'react-native';
import { Info, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';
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
  let backgroundColor: string = botanical.tealSoft;
  let onContainerColor: string = botanical.petrol;
  let borderColor: string = 'rgba(26, 138, 129, 0.28)';
  let IconComponent = Info;

  switch (variant) {
    case 'info':
      backgroundColor = botanical.tealSoft;
      onContainerColor = botanical.petrol;
      borderColor = 'rgba(26, 138, 129, 0.28)';
      IconComponent = Info;
      break;
    case 'warning':
      backgroundColor = botanical.citron;
      onContainerColor = botanical.petrol;
      borderColor = 'rgba(18, 61, 74, 0.22)';
      IconComponent = AlertTriangle;
      break;
    case 'error':
      backgroundColor = botanical.peachSoft;
      onContainerColor = botanical.peachInk;
      borderColor = 'rgba(122, 46, 26, 0.24)';
      IconComponent = AlertCircle;
      break;
    case 'success':
      backgroundColor = botanical.tealSoft;
      onContainerColor = botanical.tealInk;
      borderColor = 'rgba(18, 102, 95, 0.26)';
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
