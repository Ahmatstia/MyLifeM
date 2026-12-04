import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckCircle2,
  Target,
  Calendar,
  Lightbulb,
  ChevronRight,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { layout, screenGutter, space, radius } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';

type QuickAddItem = {
  id: string;
  label: string;
  subtitle: string;
  pathname: string;
  icon: LucideIcon;
  color: string;
};

const ITEMS: QuickAddItem[] = [
  {
    id: 'priority',
    label: 'Catat Tugas',
    subtitle: 'Simpan dulu. Tentukan rencananya nanti.',
    pathname: '/tasks/new',
    icon: CheckCircle2,
    color: botanical.citron,
  },
  {
    id: 'target',
    label: 'Target Hidup',
    subtitle: 'Susun tujuan dengan tahapan dan tugas.',
    pathname: '/targets/new',
    icon: Target,
    color: botanical.peach,
  },
  {
    id: 'agenda',
    label: 'Agenda & Kalender',
    subtitle: 'Catat kegiatan pada tanggal tertentu.',
    pathname: '/agenda/new',
    icon: Calendar,
    color: botanical.tealSoft,
  },
  {
    id: 'note',
    label: 'Catatan Ide',
    subtitle: 'Simpan ide cepat sebelum lupa.',
    pathname: '/notes',
    icon: Lightbulb,
    color: botanical.ivorySand,
  },
];

export const QuickAddScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const handleSelect = (item: QuickAddItem) => {
    router.replace(item.pathname as any);
  };

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <Pressable
        accessible={false}
        focusable={false}
        tabIndex={-1}
        style={styles.scrim}
        onPress={() => router.back()}
        accessibilityLabel="Tutup"
      />

      <View
        style={[
          styles.sheet,
          {
            paddingBottom: insets.bottom + space[5],
            paddingHorizontal: screenGutter(width - insets.left - insets.right),
          },
        ]}
      >
        <View style={styles.handleWrap}>
          <View style={styles.handleBar} />
        </View>

        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.sheetTitle}>
            Tambahkan
          </Text>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Tutup"
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          >
            <X size={19} color={botanical.citron} strokeWidth={2.6} />
          </Pressable>
        </View>

        <ScrollView style={styles.actionScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.listGap}>
            {ITEMS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => handleSelect(item)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
              >
                <View style={[styles.leafCap, { backgroundColor: item.color }]}>
                  <item.icon size={20} color={botanical.petrol} strokeWidth={2.3} />
                </View>
                <View style={styles.actionCopy}>
                  <Text style={styles.itemTitle}>{item.label}</Text>
                  <Text style={styles.itemSubtitle}>{item.subtitle}</Text>
                </View>
                <ChevronRight size={18} color={botanical.muted} strokeWidth={2.2} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(13, 47, 58, 0.44)',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: botanical.ivory,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: botanical.ivoryLine,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingTop: 10,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  handleBar: {
    width: 42,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: '#D6CCB6',
  },
  actionScroll: {
    flexShrink: 1,
  },
  listGap: {
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    marginBottom: 14,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: botanical.ink,
    letterSpacing: -0.6,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  leafCap: {
    width: 44,
    height: 44,
    borderTopLeftRadius: 17,
    borderTopRightRadius: 17,
    borderBottomRightRadius: 17,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCopy: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 16,
    lineHeight: 20,
    color: botanical.ink,
  },
  itemSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  pressed: {
    opacity: 0.8,
  },
});
