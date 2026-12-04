import { AppSwitch as Switch } from '@/shared/ui/app-switch';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';
import { colors } from '@/theme/colors';
import { formInputBase, formLabelSpacing } from '@/shared/ui/form-control-styles';
import { touchTarget, radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { AppText } from '@/shared/ui/app-text';
import { Button } from '@/shared/ui/button';
import { AppBottomSheet } from '@/shared/ui/app-bottom-sheet';
import { VisualTimePickerSheet } from '@/shared/ui/date-time-picker-sheet';
import type {
  WeeklyScheduleEntity,
  WeeklyScheduleType,
  CreateWeeklyScheduleInput,
} from '../../domain/entities/weekly-schedule.entity';
import { DAY_NAMES, DAY_SHORT_NAMES } from '../../domain/entities/weekly-schedule.entity';
import { useCategories } from '@/features/categories/presentation/hooks/use-categories';
import {
  getCategoryTone,
  mapCategoryNameToWeeklyType,
} from '@/features/categories/domain/category-palette';

export interface AddEditWeeklyScheduleModalProps {
  visible: boolean;
  initialData?: WeeklyScheduleEntity;
  defaultDayOfWeek?: number;
  initialScheduleType?: WeeklyScheduleType;
  onClose: () => void;
  onSubmit: (input: CreateWeeklyScheduleInput, days?: number[]) => Promise<boolean>;
}

const SCHEDULE_TYPES: { type: WeeklyScheduleType; label: string; color: string }[] = [
  { type: 'COLLEGE', label: 'Kuliah / Kelas', color: colors.primary },
  { type: 'WORK', label: 'Kerja', color: colors.secondary },
  { type: 'ROUTINE', label: 'Rutinitas', color: colors.primary },
  { type: 'STUDY', label: 'Belajar', color: colors.tertiary },
  { type: 'PERSONAL', label: 'Pribadi', color: colors.onSurfaceVariant },
];

const REMINDER_OPTIONS = [
  { minutes: null, label: 'Nonaktif' },
  { minutes: 0, label: 'Tepat Waktu' },
  { minutes: 10, label: '10 mnt' },
  { minutes: 15, label: '15 mnt' },
  { minutes: 30, label: '30 mnt' },
];

export const AddEditWeeklyScheduleModal: React.FC<AddEditWeeklyScheduleModalProps> = ({
  visible,
  initialData,
  defaultDayOfWeek = 1,
  initialScheduleType,
  onClose,
  onSubmit,
}) => {
  const { categories = [] } = useCategories();
  const [dayOfWeek, setDayOfWeek] = useState(defaultDayOfWeek);
  const [selectedDays, setSelectedDays] = useState<number[]>([defaultDayOfWeek]);
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('10:00');
  const [scheduleType, setScheduleType] = useState<WeeklyScheduleType>(initialScheduleType || 'COLLEGE');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(15);
  const [isActive, setIsActive] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timePickerKind, setTimePickerKind] = useState<'START' | 'END' | null>(null);
  const submitting = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      if (initialData) {
        setDayOfWeek(initialData.dayOfWeek);
        setSelectedDays([initialData.dayOfWeek]);
        setTitle(initialData.title);
        setStartTime(initialData.startTime);
        setEndTime(initialData.endTime);
        setScheduleType(initialData.scheduleType);
        setSelectedCategoryId(initialData.categoryId ?? null);
        setLocation(initialData.location || '');
        setNotes(initialData.notes || '');
        setReminderMinutes(initialData.reminderMinutes);
        setIsActive(initialData.isActive);
      } else {
        setDayOfWeek(defaultDayOfWeek);
        setSelectedDays([defaultDayOfWeek]);
        setTitle('');
        setStartTime(initialScheduleType === 'ROUTINE' ? '05:00' : '08:00');
        setEndTime(initialScheduleType === 'ROUTINE' ? '06:00' : '10:00');
        setScheduleType(initialScheduleType || 'COLLEGE');
        setSelectedCategoryId(null);
        setLocation('');
        setNotes('');
        setReminderMinutes(initialScheduleType === 'ROUTINE' ? null : 15);
        setIsActive(true);
      }
      setErrorMessage(null);
    }
  }, [visible, initialData, defaultDayOfWeek, initialScheduleType]);

  useEffect(() => {
    if (
      visible &&
      !initialData &&
      initialScheduleType !== 'ROUTINE' &&
      selectedCategoryId === null &&
      categories.length > 0
    ) {
      setSelectedCategoryId(categories[0].id);
    }
  }, [visible, initialData, initialScheduleType, selectedCategoryId, categories]);

  const validateTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t.trim());

  const handleToggleDay = (day: number) => {
    if (initialData) {
      setDayOfWeek(day);
      setSelectedDays([day]);
      return;
    }
    if (selectedDays.includes(day)) {
      if (selectedDays.length > 1) {
        setSelectedDays(selectedDays.filter((d) => d !== day));
      }
    } else {
      setSelectedDays([...selectedDays, day].sort((a, b) => a - b));
    }
  };

  const handleSelectPreset = (days: number[]) => {
    setSelectedDays(days);
    if (!days.includes(dayOfWeek)) {
      setDayOfWeek(days[0]);
    }
  };

  const handleSubmit = async () => {
    if (submitting.current) return;
    if (!title.trim()) {
      setErrorMessage('Judul agenda mingguan tidak boleh kosong.');
      return;
    }
    if (!validateTime(startTime) || !validateTime(endTime)) {
      setErrorMessage('Format jam harus JJ:MM (misal 08:00 atau 14:30).');
      return;
    }
    if (startTime.trim() >= endTime.trim()) {
      setErrorMessage('Jam mulai harus lebih awal dari jam selesai.');
      return;
    }

    setErrorMessage(null);
    submitting.current = true;
    setIsSubmitting(true);
    const selectedCategory = categories.find((c) => c.id === selectedCategoryId) ?? null;
    const resolvedScheduleType = selectedCategory
      ? mapCategoryNameToWeeklyType(selectedCategory.name)
      : scheduleType;

    const input: CreateWeeklyScheduleInput = {
      dayOfWeek: selectedDays[0] || dayOfWeek,
      title: title.trim(),
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      scheduleType: resolvedScheduleType,
      categoryId: selectedCategory ? selectedCategory.id : null,
      location: location.trim() || null,
      notes: notes.trim() || null,
      reminderMinutes,
      isActive,
    };

    try {
      const ok = await onSubmit(input, initialData ? undefined : selectedDays);
      if (ok) onClose();
      else setErrorMessage('Jadwal belum tersimpan. Silakan coba lagi.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Jadwal belum tersimpan. Silakan coba lagi.');
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  const handleClose = () => { if (!submitting.current) onClose(); };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={handleClose}
      title={initialData ? 'Ubah Jadwal Rutin' : 'Jadwal Rutin Baru'}
      subtitle="Jadwal kegiatan atau jam kerja yang berulang setiap minggu."
    >
      <View style={styles.scrollContent}>
        {errorMessage && (
          <View style={styles.errorBox}>
            <AppText variant="bodySmall" color={botanical.peachInk}>
              {errorMessage}
            </AppText>
          </View>
        )}

        {/* 1. Pilih Hari (Senin - Minggu) */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <AppText variant="labelMedium" color={botanical.muted} style={styles.label}>
              Hari jadwal rutin
            </AppText>
            {!initialData && (
              <View style={styles.presetRow}>
                <Pressable
                  onPress={() => handleSelectPreset([1, 2, 3, 4, 5, 6, 7])}
                  style={[
                    styles.presetChip,
                    selectedDays.length === 7 && styles.presetChipActive,
                  ]}
                >
                  <AppText
                    variant="labelSmall"
                    color={selectedDays.length === 7 ? botanical.citron : botanical.muted}
                  >
                    Setiap Hari
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => handleSelectPreset([1, 2, 3, 4, 5])}
                  style={[
                    styles.presetChip,
                    selectedDays.length === 5 && selectedDays.every((d) => d <= 5) && styles.presetChipActive,
                  ]}
                >
                  <AppText
                    variant="labelSmall"
                    color={
                      selectedDays.length === 5 && selectedDays.every((d) => d <= 5)
                        ? botanical.citron
                        : botanical.muted
                    }
                  >
                    Hari Kerja
                  </AppText>
                </Pressable>
              </View>
            )}
          </View>
          <View style={styles.daySelectorRow}>
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const selected = initialData ? day === dayOfWeek : selectedDays.includes(day);
              return (
                <Pressable accessibilityState={{ selected: selected }}
                  key={day}
                  onPress={() => handleToggleDay(day)}
                  accessibilityRole="button"
                  accessibilityLabel={DAY_NAMES[day]}
                  style={[styles.dayChip, selected && styles.dayChipSelected]}
                >
                  <AppText
                    variant="labelMedium"
                    color={selected ? botanical.citron : botanical.ink}
                    style={selected ? styles.dayTextSelected : undefined}
                  >
                    {DAY_SHORT_NAMES[day]}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppText variant="bodySmall" color="primary" style={styles.dayHint}>
            {initialData
              ? `Jadwal berlaku setiap hari ${DAY_NAMES[dayOfWeek]}`
              : selectedDays.length === 7
              ? 'Jadwal berlaku setiap hari (Senin s.d. Minggu)'
              : selectedDays.length === 5 && selectedDays.every((d) => d <= 5)
              ? 'Jadwal berlaku setiap hari kerja (Senin s.d. Jumat)'
              : `Jadwal berlaku pada: ${selectedDays.map((d) => DAY_SHORT_NAMES[d]).join(', ')}`}
          </AppText>
        </View>

        {/* 2. Judul Jadwal */}
        <View style={styles.fieldGroup}>
          <AppText variant="labelMedium" color={botanical.muted} style={styles.label}>
            {scheduleType === 'ROUTINE' ? 'Nama rutinitas keseharian *' : 'Nama jadwal / kegiatan *'}
          </AppText>
          <TextInput accessibilityLabel="Nama kegiatan"
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder={
              scheduleType === 'ROUTINE'
                ? 'Masukkan nama rutinitas'
                : 'Masukkan nama kegiatan'
            }
            placeholderTextColor={botanical.muted}
          />
        </View>

        {/* 3. Kategori Kegiatan (Master Kategori dari Pengaturan) */}
        <View style={styles.fieldGroup}>
          <AppText variant="labelMedium" color={botanical.muted} style={styles.label}>
            Kategori kegiatan
          </AppText>
          <View style={styles.typeRow}>
            {categories.length > 0
              ? categories.map((cat) => {
                  const selected = cat.id === selectedCategoryId;
                  const tone = getCategoryTone(cat.name);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        setSelectedCategoryId(cat.id);
                        setScheduleType(mapCategoryNameToWeeklyType(cat.name));
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.typeChip,
                        selected && { backgroundColor: tone.bg, borderColor: tone.border },
                      ]}
                    >
                      <AppText
                        variant="labelSmall"
                        color={selected ? tone.ink : botanical.ink}
                        style={{ fontFamily: selected ? botanicalFont.extrabold : botanicalFont.bold }}
                      >
                        {cat.name}
                      </AppText>
                    </Pressable>
                  );
                })
              : SCHEDULE_TYPES.map((t) => {
                  const selected = t.type === scheduleType;
                  return (
                    <Pressable
                      key={t.type}
                      onPress={() => {
                        setSelectedCategoryId(null);
                        setScheduleType(t.type);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.typeChip,
                        selected && { backgroundColor: t.color, borderColor: t.color },
                      ]}
                    >
                      <AppText
                        variant="labelSmall"
                        color={selected ? 'onPrimary' : 'onSurface'}
                      >
                        {t.label}
                      </AppText>
                    </Pressable>
                  );
                })}
          </View>
        </View>

        {/* 4. Rentang Waktu (Jam Mulai - Selesai) */}
        <View style={styles.fieldGroup}>
          <AppText variant="labelMedium" color={botanical.muted} style={styles.label}>
            Jam mulai & selesai (24 jam)
          </AppText>
          <View style={styles.timeRow}>
            <Pressable
              onPress={() => setTimePickerKind('START')}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Jam mulai"
              style={({ pressed }) => [styles.timeTileBtn, pressed && { opacity: 0.78 }]}
            >
              <AppText variant="labelSmall" color={botanical.muted}>
                Mulai
              </AppText>
              <AppText variant="titleLarge" tabularNums style={styles.timeTileValue}>
                {startTime}
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => setTimePickerKind('END')}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Jam selesai"
              style={({ pressed }) => [styles.timeTileBtn, pressed && { opacity: 0.78 }]}
            >
              <AppText variant="labelSmall" color={botanical.muted}>
                Selesai
              </AppText>
              <AppText variant="titleLarge" tabularNums style={styles.timeTileValue}>
                {endTime}
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* 5. Lokasi / Ruangan */}
        <View style={styles.fieldGroup}>
          <AppText variant="labelMedium" color={botanical.muted} style={styles.label}>
            Ruang / lokasi (opsional)
          </AppText>
          <TextInput accessibilityLabel="Lokasi atau tautan"
            style={styles.input}
            value={location}
            onChangeText={setLocation}
            placeholder="Masukkan lokasi (opsional)"
            placeholderTextColor={botanical.muted}
          />
        </View>

        {/* 6. Catatan */}
        <View style={styles.fieldGroup}>
          <AppText variant="labelMedium" color={botanical.muted} style={styles.label}>
            Catatan (opsional)
          </AppText>
          <TextInput accessibilityLabel="Catatan"
            style={styles.input}
            value={notes}
            onChangeText={setNotes}
            placeholder="Masukkan catatan (opsional)"
            placeholderTextColor={botanical.muted}
          />
        </View>

        {/* 7. Pengingat Otomatis */}
        <View style={styles.fieldGroup}>
          <AppText variant="labelMedium" color={botanical.muted} style={styles.label}>
            Pengingat sebelum mulai
          </AppText>
          <View style={styles.reminderRow}>
            {REMINDER_OPTIONS.map((opt) => {
              const selected = opt.minutes === reminderMinutes;
              return (
                <Pressable accessibilityState={{ selected: selected }}
                  key={String(opt.minutes)}
                  onPress={() => setReminderMinutes(opt.minutes)}
                  accessibilityRole="button"
                  style={[styles.reminderChip, selected && styles.reminderChipSelected]}
                >
                  <AppText variant="labelSmall" color={selected ? botanical.citron : botanical.ink}>
                    {opt.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 8. Status Aktif Switch */}
        <View style={styles.switchRow}>
          <View style={styles.switchTextCol}>
            <AppText variant="titleSmall">Status Jadwal Aktif</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Jika nonaktif, jadwal tidak akan muncul di timeline harian.
            </AppText>
          </View>
          <Switch
            value={isActive}
            onValueChange={setIsActive}
          />
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <Button
            title="Batal"
            variant="outlined"
            onPress={handleClose}
            disabled={isSubmitting}
            style={styles.actionBtn}
          />
          <Button
            title={isSubmitting ? 'Menyimpan...' : initialData ? 'Simpan Perubahan' : 'Buat Jadwal Tetap'}
            variant="accent"
            onPress={handleSubmit}
            disabled={isSubmitting}
            style={styles.actionBtn}
          />
        </View>
      </View>

      <VisualTimePickerSheet
        visible={timePickerKind !== null}
        value={timePickerKind === 'START' ? startTime : endTime}
        title={timePickerKind === 'START' ? 'Jam mulai' : 'Jam selesai'}
        allowClear={false}
        onClose={() => setTimePickerKind(null)}
        onSelect={(next) => {
          if (!next) return;
          if (timePickerKind === 'START') {
            setStartTime(next);
            if (next >= endTime) {
              const [h, m] = next.split(':').map(Number);
              if (Number.isFinite(h) && Number.isFinite(m)) {
                const endTotal = Math.min(23 * 60 + 59, h * 60 + m + 60);
                const eh = Math.floor(endTotal / 60);
                const em = endTotal % 60;
                setEndTime(`${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`);
              }
            }
          } else {
            setEndTime(next);
          }
        }}
      />
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: space[6],
    gap: space[4],
  },
  errorBox: {
    backgroundColor: botanical.peachSoft,
    padding: space[3],
    borderRadius: 18,
  },
  fieldGroup: {
    gap: space[2],
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: botanicalFont.bold,
    color: botanical.muted,
    ...formLabelSpacing,
  },
  presetRow: {
    flexDirection: 'row',
    gap: space[1],
  },
  presetChip: {
    minHeight: touchTarget.min,
    minWidth: touchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: space[3],
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  presetChipActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  daySelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayChip: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: botanical.ivoryCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  dayChipSelected: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  dayTextSelected: {
    fontFamily: botanicalFont.extrabold,
  },
  dayHint: {
    marginTop: space[1],
    fontFamily: botanicalFont.medium,
  },
  input: {
    ...formInputBase,
    minHeight: 48,
    fontSize: 15,
  },
  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  typeChip: {
    minHeight: 42,
    minWidth: touchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    backgroundColor: botanical.ivoryCard,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timeTileBtn: {
    flex: 1,
    minHeight: 62,
    backgroundColor: botanical.tealSoft,
    borderWidth: 1,
    borderColor: botanical.teal,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    gap: 2,
  },
  timeTileValue: {
    fontFamily: botanicalFont.displayExtraBold,
    color: botanical.petrol,
  },
  reminderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  reminderChip: {
    minHeight: 42,
    minWidth: touchTarget.min,
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    backgroundColor: botanical.ivoryCard,
  },
  reminderChipSelected: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: space[4],
    borderRadius: 22,
    gap: space[3],
  },
  switchTextCol: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: space[3],
    marginTop: space[3],
  },
  actionBtn: {
    flex: 1,
  },
});
