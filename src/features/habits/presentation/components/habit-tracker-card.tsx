import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, Alert, StyleSheet } from 'react-native';
import { Check, Plus } from 'lucide-react-native';
import { AppBottomSheet, Banner, Button } from '@/shared/ui';
import { animateLayout } from '@/shared/ui/motion';
import { hapticSelection, hapticSuccess } from '@/shared/utils/haptics';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { radius } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import {
  HABIT_TEMPLATES,
  calculateHabitStreak,
  getLast7Days,
  type CreateHabitInput,
  type HabitEntity,
} from '../../domain/habit.entity';

export interface HabitTrackerCardProps {
  habits: HabitEntity[];
  today: string;
  error?: string | null;
  onToggleHabit: (id: string, date: string) => void | Promise<void>;
  onAddHabit: (input: CreateHabitInput) => Promise<boolean>;
  onEditHabit: (id: string, input: CreateHabitInput) => Promise<boolean>;
  onDeleteHabit: (id: string) => Promise<boolean>;
}

export const HabitTrackerCard: React.FC<HabitTrackerCardProps> = ({
  habits,
  today,
  error,
  onToggleHabit,
  onAddHabit,
  onEditHabit,
  onDeleteHabit,
}) => {
  const days = getLast7Days(today);
  const doneTodayCount = habits.filter((h) => h.completedDates.includes(today)).length;
  const allDoneToday = habits.length > 0 && doneTodayCount === habits.length;

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitEntity | null>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);

  const openCreate = () => {
    hapticSelection();
    setEditingHabit(null);
    setTitle('');
    setFormError('');
    setSaveFailed(false);
    setSheetOpen(true);
  };

  const openEdit = (habit: HabitEntity) => {
    hapticSelection();
    setEditingHabit(habit);
    setTitle(habit.title);
    setFormError('');
    setSaveFailed(false);
    setSheetOpen(true);
  };

  const handleSave = async () => {
    if (busy) return;
    if (!title.trim()) {
      setFormError('Nama kebiasaan tidak boleh kosong.');
      return;
    }
    setBusy(true);
    setFormError('');
    setSaveFailed(false);
    const payload: CreateHabitInput = {
      title: title.trim(),
      icon: editingHabit?.icon ?? 'sparkles',
      tone: editingHabit?.tone ?? 'citron',
    };
    const ok = editingHabit
      ? await onEditHabit(editingHabit.id, payload)
      : await onAddHabit(payload);
    setBusy(false);
    if (ok) {
      hapticSuccess();
      animateLayout();
      setSaveFailed(false);
      setSheetOpen(false);
    } else {
      setSaveFailed(true);
    }
  };

  const activeSheetError =
    formError || (saveFailed ? error || 'Kebiasaan belum tersimpan. Coba lagi.' : '');

  const handleDelete = () => {
    if (!editingHabit) return;
    const target = editingHabit;
    Alert.alert(
      'Hapus kebiasaan?',
      `Hapus "${target.title}" beserta riwayat centang 7 harinya?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void onDeleteHabit(target.id).then((ok) => {
              if (ok) {
                animateLayout();
                setSheetOpen(false);
              }
            });
          },
        },
      ]
    );
  };

  return (
    <View style={styles.section}>
      {/* Header Kebiasaan Harian */}
      <View style={styles.sectionHeader}>
        <View style={styles.headerLeft}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Kebiasaan harian
          </Text>
          {habits.length > 0 ? (
            <View style={[styles.summaryPill, allDoneToday && styles.summaryPillDone]}>
              <Text style={[styles.summaryPillText, allDoneToday && styles.summaryPillTextDone]}>
                {`${doneTodayCount}/${habits.length}`}
              </Text>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={openCreate}
          accessibilityRole="button"
          accessibilityLabel="Tambah kebiasaan harian"
          style={({ pressed }) => [styles.addCircleBtn, pressed && styles.pressed]}
        >
          <Plus size={18} color={botanical.ivory} strokeWidth={2.6} />
        </Pressable>
      </View>

      {!sheetOpen && error ? <Banner variant="error" message={error} /> : null}

      {/* Empty State dengan Template 1-Ketuk */}
      {habits.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyCopy}>
            Bangun ritme kecil setiap hari. Ketuk saran di bawah atau buat kebiasaanmu sendiri.
          </Text>
          <View style={styles.templateRow}>
            {HABIT_TEMPLATES.map((tpl) => (
              <Pressable
                key={tpl.title}
                onPress={() => {
                  hapticSelection();
                  animateLayout();
                  void onAddHabit(tpl);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Tambah kebiasaan ${tpl.title}`}
                style={({ pressed }) => [styles.templatePill, pressed && styles.pressed]}
              >
                <Plus size={12} color={botanical.petrol} strokeWidth={2.7} />
                <Text style={styles.templatePillText}>{tpl.title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.listCard}>
          {habits.map((habit, index) => {
            const checkedToday = habit.completedDates.includes(today);
            const streak = calculateHabitStreak(habit.completedDates, today);
            const dateSet = new Set(habit.completedDates);

            return (
              <View key={habit.id}>
                {index > 0 ? <View style={styles.divider} /> : null}

                <View style={styles.habitBlock}>
                  {/* Nama, progres, dan centang hari ini */}
                  <View style={styles.habitTopRow}>
                    <Pressable
                      onPress={() => openEdit(habit)}
                      accessibilityRole="button"
                      accessibilityLabel={`Ubah kebiasaan ${habit.title}`}
                      style={({ pressed }) => [styles.habitInfoBtn, pressed && styles.pressed]}
                    >
                      <View style={styles.habitCopy}>
                        <Text
                          style={[styles.habitTitle, checkedToday && styles.habitTitleDone]}
                          numberOfLines={1}
                        >
                          {habit.title}
                        </Text>
                        <View style={styles.streakRow}>
                          {streak > 0 ? (
                            <Text style={styles.streakText}>{`${streak} hari beruntun`}</Text>
                          ) : (
                            <Text style={styles.streakMuted}>Ketuk kotak untuk centang hari ini</Text>
                          )}
                        </View>
                      </View>
                    </Pressable>

                    <Pressable
                      onPress={() => void onToggleHabit(habit.id, today)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: checkedToday }}
                      accessibilityLabel={`${checkedToday ? 'Batalkan' : 'Centang'} kebiasaan ${habit.title} hari ini`}
                      hitSlop={8}
                      style={({ pressed }) => [
                        styles.todayCheckBtn,
                        checkedToday && styles.todayCheckBtnDone,
                        pressed && styles.pressed,
                      ]}
                    >
                      {checkedToday ? (
                        <Check size={16} color={botanical.petrol} strokeWidth={3} />
                      ) : null}
                    </Pressable>
                  </View>

                  {/* Strip 7 Hari Interaktif */}
                  <View style={styles.dotsRow}>
                    {days.map((d) => {
                      const doneOnDay = dateSet.has(d.date);
                      return (
                        <Pressable
                          key={d.date}
                          onPress={() => void onToggleHabit(habit.id, d.date)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: doneOnDay }}
                          accessibilityLabel={`${habit.title} ${d.dayShort} tanggal ${d.dayNum}`}
                          hitSlop={4}
                          style={({ pressed }) => [styles.dotCol, pressed && styles.pressed]}
                        >
                          <View
                            style={[
                              styles.dotPill,
                              doneOnDay && styles.dotPillDone,
                              !doneOnDay && d.isToday && styles.dotPillToday,
                            ]}
                          >
                            {doneOnDay ? (
                              <Check size={11} color={botanical.citron} strokeWidth={3} />
                            ) : null}
                          </View>
                          <Text style={[styles.dotDayText, d.isToday && styles.dotDayToday]}>
                            {d.dayShort.slice(0, 2)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Sheet Tambah / Ubah Kebiasaan */}
      <AppBottomSheet
        visible={sheetOpen}
        onClose={() => {
          if (!busy) {
            setFormError('');
            setSaveFailed(false);
            setSheetOpen(false);
          }
        }}
        title={editingHabit ? 'Ubah kebiasaan' : 'Kebiasaan baru'}
        subtitle="Pilih kebiasaan ringan yang ingin kamu jaga setiap hari."
        footer={
          <View style={styles.sheetFooter}>
            {editingHabit ? (
              <Button
                title="Hapus"
                variant="danger"
                disabled={busy}
                onPress={handleDelete}
                style={styles.deleteBtn}
              />
            ) : null}
            <Button
              title={busy ? 'Menyimpan…' : editingHabit ? 'Simpan' : 'Tambah kebiasaan'}
              variant="accent"
              disabled={busy}
              onPress={() => void handleSave()}
              style={styles.saveBtn}
            />
          </View>
        }
      >
        <View style={styles.sheetBody}>
          {activeSheetError ? (
            <View style={styles.errorStrip}>
              <Text style={styles.errorText}>{activeSheetError}</Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Nama kebiasaan</Text>
            <TextInput
              accessibilityLabel="Nama kebiasaan"
              value={title}
              onChangeText={(val) => {
                setTitle(val);
                if (formError) setFormError('');
                if (saveFailed) setSaveFailed(false);
              }}
              placeholder="Masukkan nama kebiasaan"
              placeholderTextColor={botanical.muted}
              editable={!busy}
              style={formInputBase}
            />
          </View>
        </View>
      </AppBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: 12,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.94 }],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 20,
    lineHeight: 24,
    color: botanical.ink,
    letterSpacing: -0.4,
  },
  summaryPill: {
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  summaryPillDone: {
    backgroundColor: botanical.citron,
  },
  summaryPillText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  summaryPillTextDone: {
    color: botanical.petrol,
  },
  addCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty State
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C4BA9F',
    backgroundColor: botanical.ivoryCard,
    padding: 16,
    gap: 12,
  },
  emptyCopy: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
  },
  templateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  templatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  templatePillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },

  // Populated Habit List Card
  listCard: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  divider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    opacity: 0.75,
    marginVertical: 6,
  },
  habitBlock: {
    paddingVertical: 8,
    gap: 10,
  },
  habitTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  habitInfoBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  habitCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  habitTitle: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 19,
    color: botanical.ink,
  },
  habitTitleDone: {
    color: botanical.tealInk,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.tealInk,
    fontVariant: ['tabular-nums'],
  },
  streakMuted: {
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
  },
  todayCheckBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: botanical.petrol,
    backgroundColor: botanical.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCheckBtnDone: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
  },

  // 7-Day Dot Strip
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    paddingHorizontal: 2,
  },
  dotCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  dotPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: botanical.ivorySand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotPillDone: {
    backgroundColor: botanical.petrol,
  },
  dotPillToday: {
    backgroundColor: botanical.ivory,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
  },
  dotDayText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 10,
    lineHeight: 13,
    color: botanical.muted,
  },
  dotDayToday: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.petrol,
  },

  // Bottom Sheet Form
  sheetBody: {
    gap: 14,
  },
  errorStrip: {
    backgroundColor: botanical.peachSoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.peachInk,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: 10,
  },
  deleteBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 2,
  },
});
