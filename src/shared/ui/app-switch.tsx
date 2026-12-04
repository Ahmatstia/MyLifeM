import React from 'react';
import { Platform, Switch, type SwitchProps } from 'react-native';
import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';
import { hapticSelection } from '@/shared/utils/haptics';

export function AppSwitch({ onValueChange, ...props }: SwitchProps) {
  const thumb = props.value ? botanical.citron : botanical.ivoryCard;
  return (
    <Switch
      trackColor={{ false: botanical.ivorySand, true: botanical.petrol }}
      thumbColor={thumb}
      onValueChange={
        onValueChange
          ? (next) => {
              hapticSelection();
              onValueChange(next);
            }
          : undefined
      }
      {...props}
      {...(Platform.OS === 'web'
        ? { activeThumbColor: props.thumbColor ?? botanical.citron }
        : {})}
    />
  );
}
