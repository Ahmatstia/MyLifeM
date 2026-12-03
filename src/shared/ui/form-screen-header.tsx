import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { fontFamily, space, touchTarget } from '@/theme/tokens';
import { todayColors as c } from '@/theme/today';
import { AppText } from './app-text';

export interface FormScreenHeaderProps {
  title: string;
  onBack: () => void;
  rightAction?: React.ReactNode;
}

export const FormScreenHeader: React.FC<FormScreenHeaderProps> = ({
  title,
  onBack,
  rightAction,
}) => {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        style={({ pressed }) => [styles.backBtn, pressed && styles.backBtnPressed]}
      >
        <ArrowLeft size={19} color={c.ink} strokeWidth={2.4} />
      </Pressable>

      <AppText accessibilityRole="header" variant="titleLarge" style={styles.headerTitle}>
        {title}
      </AppText>

      {rightAction}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: touchTarget.min,
    paddingVertical: space[1],
  },
  backBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    borderRadius: 16,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPressed: {
    backgroundColor: c.completed,
    transform: [{ scale: 0.96 }],
  },
  headerTitle: {
    fontFamily: fontFamily.display,
    color: c.ink,
    flex: 1,
    textAlign: 'left',
  },
});
