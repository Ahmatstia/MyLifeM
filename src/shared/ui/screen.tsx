import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';
import { layout, screenGutter, space, touchTarget } from '@/theme/tokens';

export interface ScreenProps {
  children: React.ReactNode;
  overlay?: React.ReactNode;
  floatingAction?: React.ReactNode;
  insideTabs?: boolean;
  scrollable?: boolean;
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
}

export const Screen: React.FC<ScreenProps> = ({
  children, overlay, floatingAction, insideTabs = false, scrollable = true,
  style, contentContainerStyle,
}) => {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const gutter = screenGutter(width - insets.left - insets.right);
  const tabBarClearance = 70 + Math.max(0, fontScale - 1) * 20;
  const bottom = insideTabs ? tabBarClearance + insets.bottom + space[3] : insets.bottom;
  const content = [
    styles.content,
    contentContainerStyle,
    {
      paddingHorizontal: gutter,
      paddingBottom: space[4] + bottom + (floatingAction ? touchTarget.min + space[4] : 0),
    },
  ];

  return (
    <View style={[styles.root, style, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <StatusBar style="dark" />
      <View style={styles.column}>
        {scrollable ? (
          <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false} contentContainerStyle={content}>
            {children}
          </ScrollView>
        ) : <View style={content}>{children}</View>}
        {floatingAction && (
          <View style={[styles.floating, { right: gutter, bottom: bottom + space[4] }]}>{floatingAction}</View>
        )}
      </View>
      {overlay}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: botanical.ivory },
  column: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: layout.maxWidth },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingTop: layout.screenTop, gap: layout.sectionGap },
  floating: { position: 'absolute' },
});
