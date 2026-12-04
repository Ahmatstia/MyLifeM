import React, { useState } from 'react';
import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react-native';
import { layout, screenGutter, radius, touchTarget } from '@/theme/tokens';
import { formatLocalDate } from '@/shared/utils/local-date';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { animateLayout } from '@/shared/ui/motion';
import { hapticSelection } from '@/shared/utils/haptics';

export interface DateStripHeaderProps {
  selectedDate: string;
  todayDate?: string;
  onSelectDate: (date: string) => void;
  /** Sembunyikan bar bulan/navigasi bawaan saat parent merender header atas sendiri. */
  hideTopBar?: boolean;
  /** Kontrol eksternal untuk expand bulan penuh (opsional). */
  expanded?: boolean;
  onToggleExpanded?: () => void;
  /** Jumlah kegiatan pada tanggal terpilih (menampilkan 1–3 titik Citron pada kapsul aktif). */
  selectedDayCount?: number;
  style?: ViewStyle;
}

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const DateStripHeader: React.FC<DateStripHeaderProps> = ({
  selectedDate,
  todayDate,
  onSelectDate,
  hideTopBar = false,
  expanded: controlledExpanded,
  onToggleExpanded,
  selectedDayCount = 0,
  style,
}) => {
  const { width, fontScale } = useWindowDimensions();
  const [internalExpanded, setInternalExpanded] = useState(false);
  const expanded = controlledExpanded ?? internalExpanded;
  const toggleExpanded = () => {
    hapticSelection();
    animateLayout();
    if (onToggleExpanded) onToggleExpanded();
    else setInternalExpanded((value) => !value);
  };

  const cellWidth = Math.max(42, Math.ceil(fontScale * 42));
  const gridMinWidth = 7 * cellWidth + 6 * 5;
  const insets = useSafeAreaInsets();
  const available = width - insets.left - insets.right;
  const columnWidth = Math.min(available, layout.maxWidth) - 2 * screenGutter(available);
  const narrow = columnWidth < gridMinWidth;
  const wrapWeek = narrow && !expanded && fontScale >= 1.5;

  const [year, month, day] = selectedDate.split('-').map(Number);
  const selected = new Date(year, month - 1, day);
  const today = todayDate || formatLocalDate();

  const firstOfMonth = new Date(year, month - 1, 1);
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(1 - ((firstOfMonth.getDay() + 6) % 7));

  const daysInMonth = new Date(year, month, 0).getDate();
  const rows = Math.ceil((((firstOfMonth.getDay() + 6) % 7) + daysInMonth) / 7);
  const monthWeeks = Array.from({ length: rows }, (_, w) =>
    Array.from({ length: 7 }, (__, d) => {
      const cell = new Date(gridStart);
      cell.setDate(gridStart.getDate() + w * 7 + d);
      return {
        key: formatLocalDate(cell),
        day: cell.getDate(),
        inMonth: cell.getMonth() === month - 1,
      };
    })
  );

  const visibleWeeks = expanded
    ? monthWeeks
    : monthWeeks.filter((week) => week.some((date) => date.key === selectedDate));

  const move = (direction: number) => {
    hapticSelection();
    animateLayout();
    const date = new Date(selected);
    if (expanded) {
      const lastDay = new Date(year, month + direction, 0).getDate();
      date.setMonth(month - 1 + direction, Math.min(day, lastDay));
    } else {
      date.setDate(date.getDate() + direction * 7);
    }
    onSelectDate(formatLocalDate(date));
  };

  const monthTitle = selected.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const dotCount = Math.min(3, Math.max(0, selectedDayCount));

  const monthGrid = (
    <View style={!wrapWeek && expanded ? { minWidth: gridMinWidth } : undefined}>
      {expanded ? (
        <View style={styles.weekdayRow}>
          {WEEKDAY_LABELS.map((lbl) => (
            <View key={lbl} style={styles.weekdayCell}>
              <Text style={styles.weekdayText}>{lbl}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.gridContainer}>
        {visibleWeeks.map((week, wIdx) => (
          <View key={wIdx} style={[styles.weekRow, wrapWeek && styles.wrapWeek]}>
            {week.map((item, weekday) => {
              const isSelected = item.key === selectedDate;
              const isToday = item.key === today;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    if (!isSelected) hapticSelection();
                    onSelectDate(item.key);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={item.key + (isToday ? ', hari ini' : '')}
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    expanded ? styles.monthDayCell : styles.weekCapsule,
                    wrapWeek && styles.wrappedDay,
                    isSelected && (expanded ? styles.monthDayCellSelected : styles.weekCapsuleSelected),
                    !isSelected && isToday && styles.dayCellToday,
                    pressed && styles.pressed,
                  ]}
                >
                  {!expanded ? (
                    <Text
                      style={[
                        styles.capsuleWeekday,
                        isSelected && styles.capsuleWeekdaySelected,
                        !isSelected && isToday && styles.capsuleWeekdayToday,
                      ]}
                      numberOfLines={1}
                    >
                      {WEEKDAY_LABELS[weekday]}
                    </Text>
                  ) : null}

                  <Text
                    style={[
                      expanded ? styles.monthDayNumber : styles.capsuleNumber,
                      !item.inMonth && styles.dayNumberOutside,
                      isSelected && styles.dayNumberSelected,
                    ]}
                  >
                    {item.day}
                  </Text>

                  {!expanded && isSelected && dotCount > 0 ? (
                    <View style={styles.capsuleDotsRow} accessible={false}>
                      {Array.from({ length: dotCount }, (_, i) => (
                        <View key={i} style={styles.capsuleDot} />
                      ))}
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={[styles.wrap, style]}>
      {!hideTopBar ? (
        <View style={styles.monthPillBar}>
          <Pressable
            onPress={toggleExpanded}
            accessibilityRole="button"
            accessibilityLabel={expanded ? 'Tampilkan satu minggu' : 'Tampilkan satu bulan'}
            accessibilityState={{ expanded }}
            style={({ pressed }) => [styles.monthCenter, pressed && styles.pressed]}
          >
            <Text style={styles.monthTitleText}>{monthTitle}</Text>
            {expanded ? (
              <ChevronUp size={16} color={botanical.petrol} />
            ) : (
              <ChevronDown size={16} color={botanical.petrol} />
            )}
          </Pressable>

          {selectedDate !== today ? (
            <Pressable
              onPress={() => onSelectDate(today)}
              accessibilityRole="button"
              accessibilityLabel="Kembali ke hari ini"
              style={({ pressed }) => [styles.todayPill, pressed && styles.pressed]}
            >
              <Text style={styles.todayPillText}>Hari ini</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => move(-1)}
            accessibilityRole="button"
            accessibilityLabel={expanded ? 'Bulan sebelumnya' : 'Minggu sebelumnya'}
            style={({ pressed }) => [styles.navArrow, pressed && styles.pressed]}
          >
            <ChevronLeft size={18} color={botanical.ink} />
          </Pressable>

          <Pressable
            onPress={() => move(1)}
            accessibilityRole="button"
            accessibilityLabel={expanded ? 'Bulan berikutnya' : 'Minggu berikutnya'}
            style={({ pressed }) => [styles.navArrow, pressed && styles.pressed]}
          >
            <ChevronRight size={18} color={botanical.ink} />
          </Pressable>
        </View>
      ) : null}

      {narrow && expanded ? (
        <ScrollView horizontal showsHorizontalScrollIndicator style={styles.narrowMonthScroll}>
          {monthGrid}
        </ScrollView>
      ) : (
        monthGrid
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  narrowMonthScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  monthPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  monthCenter: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: touchTarget.min,
    gap: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  monthTitleText: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.muted,
  },
  todayPill: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: botanical.citron,
    borderBottomWidth: 2.5,
    borderBottomColor: botanical.citronEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayPillText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 13,
    color: botanical.ink,
  },
  navArrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: 5,
    paddingBottom: 6,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    color: botanical.muted,
  },
  gridContainer: {
    gap: 6,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 5,
  },
  wrapWeek: {
    flexWrap: 'wrap',
    gap: 6,
  },
  wrappedDay: {
    flexBasis: '22%',
    flexGrow: 1,
  },
  weekCapsule: {
    flex: 1,
    minWidth: 42,
    minHeight: 74,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 3,
  },
  weekCapsuleSelected: {
    backgroundColor: botanical.petrol,
    borderWidth: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomLeftRadius: 10,
  },
  monthDayCell: {
    flex: 1,
    minWidth: 42,
    minHeight: 46,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  monthDayCellSelected: {
    backgroundColor: botanical.petrol,
    borderWidth: 0,
    borderBottomLeftRadius: 8,
  },
  dayCellToday: {
    backgroundColor: 'transparent',
    borderWidth: 1.6,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
  },
  capsuleWeekday: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 14,
    color: botanical.muted,
  },
  capsuleWeekdaySelected: {
    color: 'rgba(246, 239, 223, 0.84)',
  },
  capsuleWeekdayToday: {
    color: botanical.tealInk,
    fontFamily: botanicalFont.bold,
  },
  capsuleNumber: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 18,
    lineHeight: 22,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  monthDayNumber: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 15,
    lineHeight: 19,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  dayNumberOutside: {
    color: '#A2ACA9',
  },
  dayNumberSelected: {
    color: botanical.citron,
  },
  capsuleDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  capsuleDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: botanical.citron,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.94 }],
  },
});
