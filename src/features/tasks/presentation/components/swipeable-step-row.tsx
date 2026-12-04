import React, { useCallback, useMemo, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Check, Trash2 } from 'lucide-react-native';
import { botanical, botanicalFont } from './botanical-tokens';

const REVEAL_WIDTH = 96;

export interface StepItem {
  id: string;
  title: string;
  isCompleted: number | boolean;
}

export interface SwipeableStepRowProps {
  item: StepItem;
  isLast: boolean;
  disabled?: boolean;
  onToggle: (id: string) => void;
  onEdit: (item: StepItem) => void;
  onDelete: (id: string) => void;
}

/**
 * Baris Langkah Kecil gaya Botanical Pop:
 * - Tanpa tombol X di tiap baris
 * - Geser ke kiri untuk menampilkan tombol Hapus berwarna Coral
 * - Ketuk teks untuk mengubah (sheet ubah juga memuat tombol Hapus)
 */
export function SwipeableStepRow({
  item,
  isLast,
  disabled = false,
  onToggle,
  onEdit,
  onDelete,
}: SwipeableStepRowProps) {
  const checked = Boolean(item.isCompleted);
  const [translateX] = useState(() => new Animated.Value(0));
  const [swipedOpen, setSwipedOpen] = useState(false);

  const snapTo = useCallback(
    (open: boolean) => {
      setSwipedOpen(open);
      Animated.spring(translateX, {
        toValue: open ? -REVEAL_WIDTH : 0,
        useNativeDriver: true,
        tension: 110,
        friction: 14,
      }).start();
    },
    [translateX]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          !disabled && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onPanResponderMove: (_, g) => {
          const base = swipedOpen ? -REVEAL_WIDTH : 0;
          const next = Math.max(-REVEAL_WIDTH - 14, Math.min(8, base + g.dx));
          translateX.setValue(next);
        },
        onPanResponderRelease: (_, g) => {
          const base = swipedOpen ? -REVEAL_WIDTH : 0;
          const finalX = base + g.dx;
          const shouldOpen = finalX < -REVEAL_WIDTH * 0.42 || g.vx < -0.45;
          snapTo(shouldOpen);
        },
        onPanResponderTerminate: () => {
          snapTo(swipedOpen);
        },
      }),
    [disabled, swipedOpen, translateX, snapTo]
  );

  return (
    <View style={styles.wrapper}>
      {/* Lapisan belakang: tombol Hapus yang muncul saat digeser ke kiri */}
      <View style={styles.deleteBackdrop} pointerEvents={swipedOpen ? 'auto' : 'none'}>
        <Pressable
          disabled={disabled}
          onPress={() => {
            snapTo(false);
            onDelete(item.id);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Hapus langkah ${item.title}`}
          style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
        >
          <Trash2 size={15} color={botanical.white} strokeWidth={2.2} />
          <Text style={styles.deleteText}>Hapus</Text>
        </Pressable>
      </View>

      {/* Lapisan depan: baris langkah yang dapat digeser */}
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.rowSurface,
          swipedOpen && styles.rowSurfaceSwiped,
          { transform: [{ translateX }] },
        ]}
      >
        <Pressable
          disabled={disabled}
          onPress={() => {
            if (swipedOpen) {
              snapTo(false);
              return;
            }
            onToggle(item.id);
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked, disabled }}
          accessibilityLabel={`Langkah ${item.title}`}
          style={({ pressed }) => [styles.checkTouchTarget, pressed && styles.pressed]}
        >
          <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
            {checked ? <Check size={15} color={botanical.petrol} strokeWidth={3} /> : null}
          </View>
        </Pressable>

        <Pressable
          disabled={disabled}
          onPress={() => {
            if (swipedOpen) {
              snapTo(false);
              return;
            }
            onEdit(item);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Ubah langkah ${item.title}`}
          style={({ pressed }) => [styles.labelTouchTarget, pressed && styles.pressed]}
        >
          <Text
            style={[styles.stepLabel, checked && styles.stepLabelChecked]}
            numberOfLines={3}
          >
            {item.title}
          </Text>
        </Pressable>
      </Animated.View>

      {!isLast && !swipedOpen ? <View style={styles.indentedDivider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  deleteBackdrop: {
    position: 'absolute',
    right: 0,
    top: 4,
    bottom: 4,
    width: REVEAL_WIDTH - 4,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  deleteBtn: {
    width: REVEAL_WIDTH - 6,
    height: '100%',
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: botanical.coral,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
  },
  deleteText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.white,
  },
  rowSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: botanical.ivory,
    minHeight: 56,
    paddingVertical: 4,
    borderRadius: 14,
  },
  rowSurfaceSwiped: {
    backgroundColor: botanical.ivoryCard,
    paddingRight: 10,
    shadowColor: botanical.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  checkTouchTarget: {
    width: 48,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: botanical.petrol,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
  },
  labelTouchTarget: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  stepLabel: {
    fontFamily: botanicalFont.medium,
    fontSize: 16,
    lineHeight: 22,
    color: botanical.ink,
  },
  stepLabelChecked: {
    textDecorationLine: 'line-through',
    color: botanical.muted,
  },
  indentedDivider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    marginLeft: 48,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.95 }],
  },
});
