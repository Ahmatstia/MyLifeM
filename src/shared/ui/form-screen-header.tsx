import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { space, touchTarget } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';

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
        <ChevronLeft size={21} color={botanical.ink} strokeWidth={2.4} />
      </Pressable>

      <Text accessibilityRole="header" style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>

      {rightAction}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: touchTarget.min,
    paddingVertical: space[1],
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPressed: {
    backgroundColor: botanical.ivorySand,
    transform: [{ scale: 0.96 }],
  },
  headerTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 26,
    lineHeight: 30,
    color: botanical.ink,
    letterSpacing: -0.5,
    flex: 1,
    textAlign: 'left',
  },
});
