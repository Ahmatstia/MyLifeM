import { AppSwitch as Switch } from '@/shared/ui/app-switch';
import React, { useState, useRef } from 'react';
import {
  View,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { backOrHome } from '@/shared/utils/back-or-home';
import {
  Briefcase,
  Users,
  GraduationCap,
  Heart,
  Clock,
  CalendarDays,
  MapPin,
  ChevronRight,
} from 'lucide-react-native';
import { todayColors as c } from '@/theme/today';
import { radius, space, fontFamily } from '@/theme/tokens';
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
import { localTimeToIso, shiftDate, formatLocalDate, isDateOnly } from '@/shared/utils/local-date';
import { useAgenda } from '../hooks/use-agenda';
import type { AgendaEventType } from '../../domain/entities/agenda.entity';

const EVENT_TYPES: {
  type: AgendaEventType;
  label: string;
  icon: typeof Briefcase;
  bg: string;
  ink: string;
}[] = [
  { type: 'LEARNING', label: 'Belajar', icon: GraduationCap, bg: c.sky, ink: c.skyInk },
  { type: 'PERSONAL', label: 'Pribadi', icon: Heart, bg: c.peach, ink: c.peachInk },
  { type: 'WORK', label: 'Kerja', icon: Briefcase, bg: c.mint, ink: c.mintInk },
  { type: 'MEETING', label: 'Rapat', icon: Users, bg: c.lilac, ink: c.lilacInk },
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

  const params = useLocalSearchParams<{ date?: string }>();
  const initialDate =
    typeof params.date === 'string' && isDateOnly(params.date)
      ? params.date
      : formatLocalDate(new Date());

  const { addEvent } = useAgenda();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState<AgendaEventType>('LEARNING');
  const [isAllDay, setIsAllDay] = useState(false);
  const [endsTomorrow, setEndsTomorrow] = useState(false);
  const [formDate, setFormDate] = useState(initialDate);
  const [startTimeStr, setStartTimeStr] = useState('09:00');
  const [endTimeStr, setEndTimeStr] = useState('10:00');
  const [location, setLocation] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(10);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submitting = useRef(false);

  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [timePickerKind, setTimePickerKind] = useState<'START' | 'END' | null>(null);

  const handleSubmit = async () => {
    if (submitting.current) return;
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

      const success = await addEvent({
        title: title.trim(),
        description: description.trim() || undefined,
        startTime: startIso,
        endTime: endIso,
        isAllDay,
        eventType,
        location: location.trim() || undefined,
        reminderMinutes: isAllDay ? null : reminderMinutes,
      });

      if (success) {
        backOrHome();
      } else {
        setErrorMessage('Gagal menyimpan agenda. Silakan coba lagi.');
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
              if (timePickerKind === 'START') setStartTimeStr(next);
              else setEndTimeStr(next);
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
          title="Buat agenda"
          onBack={() => {
            if (!submitting.current) backOrHome();
          }}
        />

        {errorMessage ? <Banner variant="error" message={errorMessage} /> : null}

        {/* Card 1: Judul & Catatan */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            DETAIL KEGIATAN
          </AppText>
          <TextInput
            accessibilityLabel="Judul agenda"
            value={title}
            onChangeText={setTitle}
            placeholder="Apa agenda yang dijadwalkan?"
            placeholderTextColor={c.muted}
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
            placeholderTextColor={c.muted}
            editable={!isSubmitting}
            multiline
            style={styles.notesInput}
          />
        </View>

        {/* Card 2: Kategori */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            KATEGORI
          </AppText>
          <View style={styles.categoryGrid}>
            {EVENT_TYPES.map((et) => {
              const Icon = et.icon;
              const active = eventType === et.type;
              return (
                <Pressable
                  key={et.type}
                  onPress={() => setEventType(et.type)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.catPill,
                    active && { backgroundColor: et.bg, borderColor: et.ink },
                  ]}
                >
                  <Icon size={15} color={active ? et.ink : c.muted} />
                  <AppText
                    variant="labelMedium"
                    color={active ? et.ink : c.ink}
                    style={active ? { fontFamily: fontFamily.semibold } : undefined}
                  >
                    {et.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Card 3: Tanggal & Waktu (Native Pickers) */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            WAKTU & PENGINGAT
          </AppText>

          <Pressable
            onPress={() => setDatePickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Pilih tanggal agenda"
            style={({ pressed }) => [styles.dateRowBtn, pressed && styles.pressed]}
          >
            <View style={[styles.iconBadge, { backgroundColor: c.peach }]}>
              <CalendarDays size={15} color={c.peachInk} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="labelSmall" color={c.muted}>
                Tanggal
              </AppText>
              <AppText variant="titleSmall" style={styles.pickerValue}>
                {formatIndonesianDateShort(formDate)}
              </AppText>
            </View>
            <ChevronRight size={16} color={c.muted} />
          </Pressable>

          <View style={styles.switchRow}>
            <View style={styles.switchLeft}>
              <Clock size={16} color={c.ink} />
              <AppText variant="bodyMedium" color={c.ink} style={{ fontFamily: fontFamily.medium }}>
                Sepanjang hari
              </AppText>
            </View>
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
                  <AppText variant="labelSmall" color={c.muted}>
                    Jam mulai
                  </AppText>
                  <AppText variant="headlineSmall" tabularNums style={styles.pickerValue}>
                    {startTimeStr}
                  </AppText>
                </Pressable>

                <Pressable
                  onPress={() => setTimePickerKind('END')}
                  accessibilityRole="button"
                  accessibilityLabel="Jam selesai"
                  style={({ pressed }) => [styles.timeTile, pressed && styles.pressed]}
                >
                  <AppText variant="labelSmall" color={c.muted}>
                    Jam selesai
                  </AppText>
                  <AppText variant="headlineSmall" tabularNums style={styles.pickerValue}>
                    {endTimeStr}
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.switchRow}>
                <AppText variant="bodySmall" color={c.muted}>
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
                        color={selected ? c.card : c.ink}
                        style={selected ? { fontFamily: fontFamily.semibold } : undefined}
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
          <View style={styles.locationRow}>
            <MapPin size={16} color={c.muted} />
            <TextInput
              accessibilityLabel="Lokasi atau tautan"
              value={location}
              onChangeText={setLocation}
              placeholder="Lokasi atau tautan meeting (opsional)"
              placeholderTextColor={c.muted}
              style={styles.locationInput}
            />
          </View>
        </View>

        <View style={styles.ctaWrap}>
          <Button title="Simpan agenda" loading={isSubmitting} onPress={handleSubmit} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: { backgroundColor: c.paper },
  keyboardContainer: { flex: 1, gap: space[3] },
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 22,
    padding: 16,
    gap: space[3],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  eyebrow: {
    letterSpacing: 0.8,
    fontFamily: fontFamily.semibold,
  },
  heroInput: {
    fontFamily: fontFamily.display,
    fontSize: 20,
    lineHeight: 26,
    color: c.ink,
    minHeight: 36,
  },
  hairline: {
    height: 1,
    backgroundColor: c.line,
    opacity: 0.7,
  },
  notesInput: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: c.ink,
    minHeight: 48,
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
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
  },
  dateRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 12,
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerValue: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  switchLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  reminderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reminderChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderChipActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationInput: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: c.ink,
    paddingVertical: 4,
  },
  ctaWrap: {
    paddingTop: space[1],
    paddingBottom: space[4],
  },
  pressed: { opacity: 0.72 },
});
