import React, { useState } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  Alert,
  Text,
} from 'react-native';
import { ChevronRight, MoreHorizontal, Plus } from 'lucide-react-native';
import { radius, space } from '@/theme/tokens';
import { AppBottomSheet } from '@/shared/ui/app-bottom-sheet';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { getCategoryTone } from '@/features/categories/domain/category-palette';
import type {
  WeeklyScheduleEntity,
  WeeklyScheduleType,
} from '../../domain/entities/weekly-schedule.entity';
import { DAY_NAMES, DAY_SHORT_NAMES } from '../../domain/entities/weekly-schedule.entity';

export interface WeeklyScheduleManagerProps {
  schedulesByDay: Record<number, WeeklyScheduleEntity[]>;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  onAddSchedule: (day: number) => void;
  onEditSchedule: (schedule: WeeklyScheduleEntity) => void;
  onToggleActive?: (schedule: WeeklyScheduleEntity) => void | Promise<unknown>;
  onDeleteSchedule: (id: string, title: string) => void;
}

const TYPE_PILL: Record<WeeklyScheduleType, { label: string; bg: string; text: string }> = {
  COLLEGE: { label: 'Kuliah / Kelas', bg: botanical.tealSoft, text: botanical.tealInk },
  WORK: { label: 'Kerja', bg: botanical.tealSoft, text: botanical.tealInk },
  STUDY: { label: 'Belajar', bg: '#EFF2B6', text: botanical.ink },
  PERSONAL: { label: 'Pribadi', bg: botanical.peachSoft, text: botanical.peachInk },
  ROUTINE: { label: 'Rutinitas', bg: botanical.tealSoft, text: botanical.tealInk },
};

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function formatTotalHours(schedules: WeeklyScheduleEntity[]): string {
  const totalMin = schedules.reduce((sum, item) => {
    const start = parseMinutes(item.startTime);
    const end = parseMinutes(item.endTime);
    return sum + Math.max(0, end - start);
  }, 0);
  if (totalMin <= 0) return '0 jam';
  if (totalMin < 60) return `${totalMin} menit`;
  const hours = totalMin / 60;
  const rounded = Math.round(hours * 10) / 10;
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : String(rounded).replace('.', ',');
  return `${formatted} jam`;
}

export const WeeklyScheduleManager: React.FC<WeeklyScheduleManagerProps> = ({
  schedulesByDay,
  selectedDay,
  onSelectDay,
  onAddSchedule,
  onEditSchedule,
  onToggleActive,
  onDeleteSchedule,
}) => {
  const [menuItem, setMenuItem] = useState<WeeklyScheduleEntity | null>(null);
  const currentDaySchedules = schedulesByDay[selectedDay] || [];
  const activeSchedules = currentDaySchedules.filter((item) => item.isActive);
  const currentDayName = DAY_NAMES[selectedDay] || 'Hari';
  const totalDurationLabel = formatTotalHours(activeSchedules);

  const confirmDelete = (item: WeeklyScheduleEntity) => {
    Alert.alert(
      'Hapus Jadwal Rutin?',
      `Hapus "${item.title}" dari jadwal rutin setiap hari ${DAY_NAMES[item.dayOfWeek]}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => onDeleteSchedule(item.id, item.title),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* 1. 7-Day Full Row Capsule Strip (Sen – Min) */}
      <View style={styles.dayTabsRow}>
        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
          const selected = day === selectedDay;
          const count = schedulesByDay[day]?.length || 0;
          return (
            <Pressable
              key={day}
              onPress={() => onSelectDay(day)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${DAY_NAMES[day]} (${count} agenda)`}
              style={({ pressed }) => [
                styles.dayPill,
                selected && styles.dayPillSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[styles.dayShortText, selected && styles.dayShortTextSelected]}
                numberOfLines={1}
              >
                {DAY_SHORT_NAMES[day]}
              </Text>

              {selected ? (
                <View style={styles.selectedCountCircle}>
                  <Text style={styles.selectedCountText}>{count}</Text>
                </View>
              ) : count > 0 ? (
                <Text style={styles.inactiveCountText}>{count}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {/* 2. Header "Setiap Selasa" + Citron "+ Tambah" Pill */}
      <View style={styles.headerRow}>
        <View style={styles.headerInfo}>
          <Text style={styles.dayTitle}>{`Setiap ${currentDayName}`}</Text>
          <Text style={styles.daySubtitle}>
            {currentDaySchedules.length === 0
              ? `Belum ada jadwal rutin hari ${currentDayName}`
              : `${currentDaySchedules.length} jadwal rutin, ${totalDurationLabel}`}
          </Text>
        </View>

        <Pressable
          onPress={() => onAddSchedule(selectedDay)}
          accessibilityRole="button"
          accessibilityLabel={`Tambah jadwal rutin hari ${currentDayName}`}
          style={({ pressed }) => [styles.addCitronBtn, pressed && styles.dockPressed]}
        >
          <Plus size={16} color={botanical.ink} strokeWidth={2.6} />
          <Text style={styles.addCitronText}>Tambah</Text>
        </Pressable>
      </View>

      {/* 3. Kartu Jadwal Rutin */}
      {currentDaySchedules.length > 0 ? (
        <View style={styles.list}>
          {currentDaySchedules.map((item) => {
            const typeInfo = TYPE_PILL[item.scheduleType] || TYPE_PILL.COLLEGE;
            const badgeLabel = item.categoryName || typeInfo.label;
            const customTone = item.categoryName ? getCategoryTone(item.categoryName) : null;
            const badgeBg = customTone ? customTone.bg : typeInfo.bg;
            const badgeText = customTone ? customTone.ink : typeInfo.text;
            return (
              <View key={item.id} style={styles.routineCard}>
                {/* Blok Jam Petrol Vertikal di Kiri */}
                <View style={[styles.timeBlock, !item.isActive && styles.timeBlockInactive]}>
                  <Text
                    style={[styles.timeStart, !item.isActive && styles.timeTextInactive]}
                    numberOfLines={1}
                  >
                    {item.startTime}
                  </Text>
                  <View
                    style={[
                      styles.timeDash,
                      !item.isActive && styles.timeDashInactive,
                    ]}
                  />
                  <Text
                    style={[styles.timeEnd, !item.isActive && styles.timeTextInactive]}
                    numberOfLines={1}
                  >
                    {item.endTime}
                  </Text>
                </View>

                {/* Konten Tengah: Judul, Pill Kategori, Toggle Aktif */}
                <View style={styles.cardBody}>
                  <Text
                    style={[styles.cardTitle, !item.isActive && styles.cardTitleInactive]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>

                  <View style={[styles.typeBadge, { backgroundColor: badgeBg }]}>
                    <Text style={[styles.typeLabel, { color: badgeText }]}>
                      {badgeLabel}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => {
                      if (onToggleActive) {
                        void onToggleActive(item);
                      } else {
                        onEditSchedule(item);
                      }
                    }}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: item.isActive }}
                    accessibilityLabel={`${item.title}, ${item.isActive ? 'Aktif' : 'Nonaktif'}`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.toggleRow, pressed && styles.pressed]}
                  >
                    <View style={[styles.switchTrack, item.isActive && styles.switchTrackOn]}>
                      <View style={[styles.switchThumb, item.isActive && styles.switchThumbOn]} />
                    </View>
                    <Text style={[styles.toggleLabel, !item.isActive && styles.toggleLabelOff]}>
                      {item.isActive ? 'Aktif' : 'Nonaktif'}
                    </Text>
                  </Pressable>
                </View>

                {/* Tombol Menu Titik Tiga */}
                <Pressable
                  onPress={() => setMenuItem(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Menu aksi ${item.title}`}
                  hitSlop={8}
                  style={({ pressed }) => [styles.menuBtn, pressed && styles.pressed]}
                >
                  <MoreHorizontal size={17} color={botanical.ink} />
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* 4. Tombol Garis Putus-putus "+ Tambah rutin [Hari]" */}
      <Pressable
        onPress={() => onAddSchedule(selectedDay)}
        accessibilityRole="button"
        accessibilityLabel={`Tambah rutin ${currentDayName}`}
        style={({ pressed }) => [styles.dashedAddBtn, pressed && styles.pressed]}
      >
        <Plus size={17} color={botanical.tealInk} strokeWidth={2.5} />
        <Text style={styles.dashedAddText}>{`Tambah rutin ${currentDayName}`}</Text>
      </Pressable>

      {/* Sheet Menu Aksi Jadwal Rutin */}
      <AppBottomSheet
        visible={menuItem !== null}
        onClose={() => setMenuItem(null)}
        title="Aksi jadwal rutin"
        subtitle={
          menuItem
            ? `${menuItem.title} · ${menuItem.startTime}–${menuItem.endTime}`
            : undefined
        }
      >
        {menuItem ? (
          <View style={styles.menuCard}>
            <Pressable
              onPress={() => {
                const target = menuItem;
                setMenuItem(null);
                onEditSchedule(target);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
            >
              <View style={styles.menuCopy}>
                <Text style={styles.menuTitle}>Ubah jadwal rutin</Text>
                <Text style={styles.menuSub}>Edit judul, jam, kategori, atau lokasi</Text>
              </View>
              <ChevronRight size={16} color={botanical.muted} />
            </Pressable>

            <View style={styles.menuDivider} />
            <Pressable
              onPress={() => {
                const target = menuItem;
                setMenuItem(null);
                confirmDelete(target);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
            >
              <View style={styles.menuCopy}>
                <Text style={[styles.menuTitle, { color: botanical.coral }]}>Hapus jadwal</Text>
                <Text style={styles.menuSub}>
                  {`Hapus dari jadwal setiap hari ${DAY_NAMES[menuItem.dayOfWeek]}`}
                </Text>
              </View>
            </Pressable>
          </View>
        ) : null}
      </AppBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  dayTabsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  dayPill: {
    flex: 1,
    minHeight: 72,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 5,
  },
  dayPillSelected: {
    backgroundColor: botanical.petrol,
    borderWidth: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomLeftRadius: 10,
  },
  dayShortText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 16,
    color: botanical.ink,
  },
  dayShortTextSelected: {
    color: botanical.ivory,
    fontSize: 12,
  },
  selectedCountCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCountText: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 13,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  inactiveCountText: {
    fontFamily: botanicalFont.bold,
    fontSize: 11,
    color: botanical.muted,
    fontVariant: ['tabular-nums'],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerInfo: {
    flex: 1,
    gap: 2,
  },
  dayTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 27,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  daySubtitle: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  addCitronBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: botanical.citron,
    borderBottomWidth: 3,
    borderBottomColor: botanical.citronEdge,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    minHeight: 44,
  },
  addCitronText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 14,
    color: botanical.ink,
  },
  list: {
    gap: 12,
  },
  routineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 26,
    padding: 14,
  },
  timeBlock: {
    width: 72,
    minHeight: 88,
    backgroundColor: botanical.petrol,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    borderBottomLeftRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  timeBlockInactive: {
    backgroundColor: botanical.ivorySand,
  },
  timeStart: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 17,
    lineHeight: 20,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  timeDash: {
    width: 2,
    height: 10,
    borderRadius: 1,
    backgroundColor: botanical.citron,
    marginVertical: 4,
  },
  timeDashInactive: {
    backgroundColor: botanical.muted,
    opacity: 0.45,
  },
  timeEnd: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(246, 239, 223, 0.86)',
    fontVariant: ['tabular-nums'],
  },
  timeTextInactive: {
    color: botanical.muted,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    gap: 7,
  },
  cardTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 17,
    lineHeight: 21,
    color: botanical.ink,
  },
  cardTitleInactive: {
    color: botanical.muted,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  typeLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 15,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  switchTrack: {
    width: 48,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.8,
    borderColor: botanical.petrol,
    backgroundColor: botanical.ivorySand,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  switchTrackOn: {
    backgroundColor: botanical.citron,
    alignItems: 'flex-end',
  },
  switchThumb: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: botanical.muted,
  },
  switchThumbOn: {
    backgroundColor: botanical.petrol,
  },
  toggleLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.ink,
  },
  toggleLabelOff: {
    fontFamily: botanicalFont.semibold,
    color: botanical.muted,
  },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: botanical.ivorySand,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  dashedAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 54,
    borderRadius: radius.pill,
    borderWidth: 1.6,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
    backgroundColor: 'transparent',
    paddingHorizontal: space[4],
  },
  dashedAddText: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.tealInk,
  },
  menuCard: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 13,
    minHeight: 54,
  },
  menuCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  menuTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ink,
  },
  menuSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    color: botanical.muted,
  },
  menuDivider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    opacity: 0.9,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  dockPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.94 }],
  },
});
