import { AppSwitch as Switch } from '@/shared/ui/app-switch';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, CheckSquare } from 'lucide-react-native';
import { backOrHome } from '@/shared/utils/back-or-home';
import { radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import {
  Screen,
  AppText,
  FormScreenHeader,
  Button,
  Banner,
} from '@/shared/ui';
import {
  VisualDatePickerSheet,
  VisualTimePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import {
  localTimeToIso,
  shiftDate,
  formatLocalDate,
  isDateOnly,
  parseInstant,
} from '@/shared/utils/local-date';
import { agendaRepository } from '../../data/repositories/agenda.repository.impl';
import { useAgenda } from '../hooks/use-agenda';
import type { AgendaEventType } from '../../domain/entities/agenda.entity';
import { useCategories } from '@/features/categories/presentation/hooks/use-categories';
import { CategoryManagerModal } from '@/features/categories/presentation/components/category-manager-modal';
import {
  getCategoryTone,
  mapCategoryNameToEventType,
} from '@/features/categories/domain/category-palette';

function formatClockHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

const EVENT_TYPES: {
  type: AgendaEventType;
  label: string;
  bg: string;
  ink: string;
}[] = [
  { type: 'LEARNING', label: 'Belajar', bg: botanical.tealSoft, ink: botanical.petrol },
  { type: 'PERSONAL', label: 'Pribadi', bg: botanical.peach, ink: botanical.petrol },
  { type: 'WORK', label: 'Kerja', bg: botanical.citron, ink: botanical.petrol },
  { type: 'MEETING', label: 'Rapat', bg: botanical.petrol, ink: botanical.citron },
];

const REMINDER_OPTIONS = [
  { minutes: null, label: 'Nonaktif' },
  { minutes: 0, label: 'Tepat waktu' },
  { minutes: 10, label: '10 mnt' },
  { minutes: 30, label: '30 mnt' },
];

export const CreateAgendaScreen: React.FC = () => {
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;

  const params = useLocalSearchParams<{ date?: string; id?: string }>();
  const editingId = typeof params.id === 'string' && params.id.trim() ? params.id.trim() : null;
  const isEditMode = editingId !== null;
  const initialDate =
    typeof params.date === 'string' && isDateOnly(params.date)
      ? params.date
      : formatLocalDate(new Date());

  const { addEvent, editEvent } = useAgenda();
  const { categories = [] } = useCategories();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState<AgendaEventType>('LEARNING');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [isAllDay, setIsAllDay] = useState(false);
  const [endsTomorrow, setEndsTomorrow] = useState(false);
  const [formDate, setFormDate] = useState(initialDate);
  const [startTimeStr, setStartTimeStr] = useState('09:00');
  const [endTimeStr, setEndTimeStr] = useState('10:00');
  const [location, setLocation] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(10);
  const [alsoCreateTask, setAlsoCreateTask] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState<string | null>(null);
  const [isLoadingInitial, setIsLoadingInitial] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submitting = useRef(false);

  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [timePickerKind, setTimePickerKind] = useState<'START' | 'END' | null>(null);

  useEffect(() => {
    if (!editingId) {
      setIsLoadingInitial(false);
      return;
    }
    let active = true;
    setIsLoadingInitial(true);
    agendaRepository
      .getEventById(editingId)
      .then((ev) => {
        if (!active) return;
        if (!ev) {
          setErrorMessage('Agenda tidak ditemukan atau sudah dihapus.');
          setIsLoadingInitial(false);
          return;
        }
        setTitle(ev.title);
        setDescription(ev.description ?? '');
        setEventType(ev.eventType);
        setSelectedCategoryId(ev.categoryId ?? null);
        setIsAllDay(ev.isAllDay);
        setLocation(ev.location ?? '');
        setReminderMinutes(ev.isAllDay ? null : ev.reminderMinutes);
        setLinkedTaskId(ev.taskId);
        setAlsoCreateTask(Boolean(ev.taskId));

        if (ev.isAllDay) {
          setFormDate(isDateOnly(ev.startTime) ? ev.startTime : formatLocalDate(parseInstant(ev.startTime)));
          setEndsTomorrow(false);
        } else {
          const startDate = parseInstant(ev.startTime);
          const endDate = parseInstant(ev.endTime);
          const startLocalDay = formatLocalDate(startDate);
          const endLocalDay = formatLocalDate(endDate);
          setFormDate(startLocalDay);
          setStartTimeStr(formatClockHHMM(startDate));
          setEndTimeStr(formatClockHHMM(endDate));
          setEndsTomorrow(endLocalDay > startLocalDay);
        }
        setErrorMessage(null);
        setIsLoadingInitial(false);
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage('Gagal memuat detail agenda.');
        setIsLoadingInitial(false);
      });
    return () => {
      active = false;
    };
  }, [editingId]);

  useEffect(() => {
    if (!isEditMode && selectedCategoryId === null && categories.length > 0) {
      setSelectedCategoryId(categories[0].id);
      setEventType(mapCategoryNameToEventType(categories[0].name));
    }
  }, [isEditMode, selectedCategoryId, categories]);

  const handleSubmit = async () => {
    if (submitting.current || isLoadingInitial) return;
    if (!title.trim()) {
      setErrorMessage('Judul agenda tidak boleh kosong.');
      return;
    }

    try {
      const startIso = isAllDay ? formDate : localTimeToIso(formDate, startTimeStr);
      const endIso = isAllDay
        ? shiftDate(formDate, 1)
        : localTimeToIso(endsTomorrow ? shiftDate(formDate, 1) : formDate, endTimeStr);

      if (endIso <= startIso) {
        throw new Error(
          'Waktu selesai harus setelah mulai. Untuk lintas malam, aktifkan "Berlanjut lintas tengah malam".'
        );
      }

      setErrorMessage(null);
      submitting.current = true;
      setIsSubmitting(true);

      const selectedCategory = categories.find((c) => c.id === selectedCategoryId) ?? null;
      const resolvedEventType = selectedCategory
        ? mapCategoryNameToEventType(selectedCategory.name)
        : eventType;

      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        startTime: startIso,
        endTime: endIso,
        isAllDay,
        eventType: resolvedEventType,
        categoryId: selectedCategory ? selectedCategory.id : null,
        location: location.trim() || undefined,
        reminderMinutes: isAllDay ? null : reminderMinutes,
        alsoCreateTask: linkedTaskId ? false : alsoCreateTask,
      };

      const success = editingId
        ? await editEvent(editingId, payload)
        : await addEvent(payload);

      if (success) {
        backOrHome();
      } else {
        setErrorMessage(
          editingId
            ? 'Gagal menyimpan perubahan agenda. Silakan coba lagi.'
            : 'Gagal menyimpan agenda. Silakan coba lagi.'
        );
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Format waktu tidak valid. Gunakan JJ:MM.'
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      overlay={
        <>
          <VisualDatePickerSheet
            visible={datePickerOpen}
            value={formDate}
            title="Tanggal agenda"
            allowClear={false}
            onClose={() => setDatePickerOpen(false)}
            onSelect={(next) => {
              if (next) setFormDate(next);
            }}
          />

          <VisualTimePickerSheet
            visible={timePickerKind !== null}
            value={timePickerKind === 'START' ? startTimeStr : endTimeStr}
            title={timePickerKind === 'START' ? 'Jam mulai' : 'Jam selesai'}
            allowClear={false}
            onClose={() => setTimePickerKind(null)}
            onSelect={(next) => {
              if (!next) return;
              if (timePickerKind === 'START') {
                setStartTimeStr(next);
                if (!endsTomorrow && next >= endTimeStr) {
                  const [h, m] = next.split(':').map(Number);
                  if (Number.isFinite(h) && Number.isFinite(m)) {
                    const endTotal = Math.min(23 * 60 + 59, h * 60 + m + 60);
                    const eh = Math.floor(endTotal / 60);
                    const em = endTotal % 60;
                    setEndTimeStr(`${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`);
                  }
                }
              } else {
                setEndTimeStr(next);
              }
            }}
          />

          <CategoryManagerModal
            visible={categoryModalOpen}
            onClose={() => setCategoryModalOpen(false)}
            onSelectCategory={(catId) => {
              setSelectedCategoryId(catId);
              const found = categories.find((c) => c.id === catId);
              if (found) setEventType(mapCategoryNameToEventType(found.name));
              setCategoryModalOpen(false);
            }}
          />
        </>
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <FormScreenHeader
          title={isEditMode ? 'Ubah agenda' : 'Buat agenda'}
          onBack={() => {
            if (!submitting.current) backOrHome();
          }}
        />

        {errorMessage ? <Banner variant="error" message={errorMessage} /> : null}

        {isLoadingInitial ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={botanical.petrol} />
            <AppText variant="bodySmall" color={botanical.muted}>
              Memuat detail agenda…
            </AppText>
          </View>
        ) : null}

        {/* Card 1: Judul & Catatan */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            Detail kegiatan
          </AppText>
          <TextInput
            accessibilityLabel="Judul agenda"
            value={title}
            onChangeText={setTitle}
            placeholder="Apa agenda yang dijadwalkan?"
            placeholderTextColor={botanical.muted}
            editable={!isSubmitting}
            multiline
            style={styles.heroInput}
          />
          <View style={styles.hairline} />
          <TextInput
            accessibilityLabel="Catatan agenda"
            value={description}
            onChangeText={setDescription}
            placeholder="Tambahkan catatan atau tautan rapat (opsional)…"
            placeholderTextColor={botanical.muted}
            editable={!isSubmitting}
            multiline
            style={styles.notesInput}
          />
        </View>

        {/* Card 2: Kategori */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
              Kategori
            </AppText>
            <Pressable
              onPress={() => setCategoryModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Kelola kategori"
              style={({ pressed }) => [styles.manageCatPill, pressed && styles.pressed]}
            >
              <AppText variant="labelSmall" color={botanical.petrol} style={styles.manageCatPillText}>
                + Kelola
              </AppText>
            </Pressable>
          </View>
          <View style={styles.categoryGrid}>
            {categories.length > 0
              ? categories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  const tone = getCategoryTone(cat.name);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        setSelectedCategoryId(cat.id);
                        setEventType(mapCategoryNameToEventType(cat.name));
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.catPill,
                        active && { backgroundColor: tone.bg, borderColor: tone.border },
                      ]}
                    >
                      <AppText
                        variant="labelMedium"
                        color={active ? tone.ink : botanical.ink}
                        style={{ fontFamily: active ? botanicalFont.extrabold : botanicalFont.bold }}
                      >
                        {cat.name}
                      </AppText>
                    </Pressable>
                  );
                })
              : EVENT_TYPES.map((et) => {
                  const active = eventType === et.type;
                  return (
                    <Pressable
                      key={et.type}
                      onPress={() => {
                        setSelectedCategoryId(null);
                        setEventType(et.type);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.catPill,
                        active && { backgroundColor: et.bg, borderColor: botanical.petrol },
                      ]}
                    >
                      <AppText
                        variant="labelMedium"
                        color={active ? et.ink : botanical.ink}
                        style={{ fontFamily: active ? botanicalFont.extrabold : botanicalFont.bold }}
                      >
                        {et.label}
                      </AppText>
                    </Pressable>
                  );
                })}
          </View>
        </View>

        {/* Card 3: Tanggal & Waktu */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            Waktu & pengingat
          </AppText>

          <Pressable
            onPress={() => setDatePickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Pilih tanggal agenda"
            style={({ pressed }) => [styles.dateRowBtn, pressed && styles.pressed]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="labelSmall" color={botanical.muted}>
                Tanggal
              </AppText>
              <AppText variant="titleSmall" style={styles.pickerValue}>
                {formatIndonesianDateShort(formDate)}
              </AppText>
            </View>
            <View style={styles.inlineChangePill}>
              <AppText variant="labelSmall" color={botanical.petrol} style={{ fontFamily: botanicalFont.bold }}>
                Ubah
              </AppText>
            </View>
          </Pressable>

          <View style={styles.switchRow}>
            <AppText variant="bodyMedium" color={botanical.ink} style={{ fontFamily: botanicalFont.bold }}>
              Sepanjang hari
            </AppText>
            <Switch value={isAllDay} onValueChange={setIsAllDay} />
          </View>

          {!isAllDay && (
            <>
              <View style={[styles.bentoRow, largeText && styles.bentoStack]}>
                <Pressable
                  onPress={() => setTimePickerKind('START')}
                  accessibilityRole="button"
                  accessibilityLabel="Jam mulai"
                  style={({ pressed }) => [styles.timeTile, pressed && styles.pressed]}
                >
                  <AppText variant="labelSmall" color={botanical.muted}>
                    Jam mulai
                  </AppText>
                  <AppText variant="titleLarge" tabularNums style={styles.pickerValue}>
                    {startTimeStr}
                  </AppText>
                </Pressable>

                <Pressable
                  onPress={() => setTimePickerKind('END')}
                  accessibilityRole="button"
                  accessibilityLabel="Jam selesai"
                  style={({ pressed }) => [styles.timeTile, pressed && styles.pressed]}
                >
                  <AppText variant="labelSmall" color={botanical.muted}>
                    Jam selesai
                  </AppText>
                  <AppText variant="titleLarge" tabularNums style={styles.pickerValue}>
                    {endTimeStr}
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.switchRow}>
                <AppText variant="bodySmall" color={botanical.muted}>
                  Berlanjut lintas tengah malam
                </AppText>
                <Switch value={endsTomorrow} onValueChange={setEndsTomorrow} />
              </View>

              <View style={styles.reminderRow}>
                {REMINDER_OPTIONS.map((opt) => {
                  const selected = reminderMinutes === opt.minutes;
                  return (
                    <Pressable
                      key={String(opt.minutes)}
                      onPress={() => setReminderMinutes(opt.minutes)}
                      accessibilityRole="button"
                      accessibilityLabel={opt.label}
                      accessibilityState={{ selected }}
                      style={[styles.reminderChip, selected && styles.reminderChipActive]}
                    >
                      <AppText
                        variant="labelSmall"
                        color={selected ? botanical.citron : botanical.ink}
                        style={{ fontFamily: selected ? botanicalFont.extrabold : botanicalFont.bold }}
                      >
                        {opt.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </View>

        {/* Card 4: Lokasi */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            Lokasi / tautan (opsional)
          </AppText>
          <TextInput
            accessibilityLabel="Lokasi atau tautan"
            value={location}
            onChangeText={setLocation}
            placeholder="Masukkan lokasi atau tautan meeting"
            placeholderTextColor={botanical.muted}
            style={styles.locationInput}
          />
        </View>

        {/* Card 5: Sinkron ke Manajemen Tugas */}
        <View style={styles.card}>
          {linkedTaskId ? (
            <View style={styles.linkedTaskRow}>
              <View style={styles.linkedIconBadge}>
                <CheckSquare size={18} color={botanical.petrol} strokeWidth={2.3} />
              </View>
              <View style={styles.linkedCopy}>
                <AppText variant="bodyMedium" color={botanical.ink} style={styles.switchTitle}>
                  Terhubung ke Manajemen Tugas
                </AppText>
                <AppText variant="bodySmall" color={botanical.muted}>
                  Judul dan status selesai tersinkron dua arah otomatis.
                </AppText>
              </View>
              <Pressable
                onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: linkedTaskId } })}
                accessibilityRole="button"
                accessibilityLabel="Buka rincian tugas terhubung"
                style={({ pressed }) => [styles.openTaskPill, pressed && styles.pressed]}
              >
                <AppText variant="labelSmall" color={botanical.petrol} style={styles.openTaskPillText}>
                  Buka
                </AppText>
                <ArrowRight size={13} color={botanical.petrol} strokeWidth={2.5} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.switchRow}>
              <View style={styles.linkedCopy}>
                <AppText variant="bodyMedium" color={botanical.ink} style={styles.switchTitle}>
                  Masukkan ke Manajemen Tugas
                </AppText>
                <AppText variant="bodySmall" color={botanical.muted}>
                  Simpan juga sebagai tugas aktif agar bisa diberi checklist, alarm, atau Timer Fokus.
                </AppText>
              </View>
              <Switch
                value={alsoCreateTask}
                onValueChange={setAlsoCreateTask}
                disabled={isSubmitting}
              />
            </View>
          )}
        </View>

        <View style={styles.ctaWrap}>
          <Button
            title={isEditMode ? 'Simpan perubahan' : 'Simpan agenda'}
            variant="accent"
            loading={isSubmitting}
            disabled={isLoadingInitial}
            onPress={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: { backgroundColor: botanical.ivory },
  keyboardContainer: { flex: 1, gap: space[3] },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 22,
    padding: 16,
  },
  card: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 26,
    padding: 18,
    gap: space[3],
  },
  eyebrow: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  manageCatPill: {
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  manageCatPillText: {
    fontFamily: botanicalFont.extrabold,
  },
  heroInput: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 21,
    lineHeight: 27,
    color: botanical.ink,
    minHeight: 34,
  },
  hairline: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    opacity: 0.8,
  },
  notesInput: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 20,
    color: botanical.ink,
    minHeight: 46,
    textAlignVertical: 'top',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catPill: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: botanical.ivory,
    borderWidth: 1.2,
    borderColor: botanical.ivoryLine,
  },
  dateRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 56,
  },
  inlineChangePill: {
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  pickerValue: {
    fontFamily: botanicalFont.displayExtraBold,
    color: botanical.petrol,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  bentoRow: {
    flexDirection: 'row',
    gap: space[2],
  },
  bentoStack: {
    flexDirection: 'column',
  },
  timeTile: {
    flex: 1,
    backgroundColor: botanical.tealSoft,
    borderWidth: 1,
    borderColor: botanical.teal,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  reminderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reminderChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderChipActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  locationInput: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    color: botanical.ink,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 48,
  },
  ctaWrap: {
    paddingTop: space[1],
    paddingBottom: space[4],
  },
  switchTitle: {
    fontFamily: botanicalFont.bold,
  },
  linkedTaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  linkedIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkedCopy: {
    flex: 1,
    gap: 2,
  },
  openTaskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  openTaskPillText: {
    fontFamily: botanicalFont.extrabold,
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.96 }] },
});
