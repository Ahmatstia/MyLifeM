import React, { useCallback, useState, useRef } from 'react';
import {
  Alert,
  View,
  TextInput,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
} from 'lucide-react-native';
import { Screen, AppText, Button, Banner, FormScreenHeader, animateLayout } from '@/shared/ui';
import { hapticSelection, hapticSuccess } from '@/shared/utils/haptics';
import {
  VisualDatePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { taskService, type UnifiedTask } from '../data/task.service';
import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';
import { backOrHome } from '@/shared/utils/back-or-home';
import { radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from './components/botanical-tokens';
import { WeeklyFocusInsightsCard } from './components/weekly-focus-insights';

const ACTION_LABELS: Record<string, string> = {
  SELECT: 'Dipilih',
  REMOVE: 'Dilepas',
  COMPLETE: 'Selesai',
  REOPEN: 'Dibuka kembali',
  SOMEDAY: 'Untuk nanti',
  WAITING: 'Menunggu',
  CANCEL: 'Dibatalkan',
  SCHEDULE: 'Dijadwalkan',
};

export function ReviewScreen() {
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;

  const today = formatLocalDate();
  const saving = useRef(false);
  const [data, setData] = useState<Awaited<ReturnType<typeof taskService.review>>>();
  const [items, setItems] = useState<UnifiedTask[]>([]);
  const [day, setDay] = useState(today);
  const [notes, setNotes] = useState({ accomplishment: '', obstacle: '', nextAction: '' });
  const [savedBaseline, setSavedBaseline] = useState({
    accomplishment: '',
    obstacle: '',
    nextAction: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [showAllCompleted, setShowAllCompleted] = useState(false);

  const loadedDay = useRef<string | null>(null);
  const currentDay = useRef(day);

  const hasUnsavedNotes =
    notes.accomplishment !== savedBaseline.accomplishment ||
    notes.obstacle !== savedBaseline.obstacle ||
    notes.nextAction !== savedBaseline.nextAction;

  const commitSelectDay = (nextDay: string) => {
    hapticSelection();
    animateLayout();
    currentDay.current = nextDay;
    loadedDay.current = null;
    setData(undefined);
    const empty = { accomplishment: '', obstacle: '', nextAction: '' };
    setNotes(empty);
    setSavedBaseline(empty);
    setDay(nextDay);
    setSaved(false);
  };

  const selectDay = (nextDay: string) => {
    if (saving.current || nextDay === day) return;
    if (hasUnsavedNotes) {
      Alert.alert(
        'Refleksi belum disimpan',
        'Pindah tanggal akan menghapus draf refleksi yang belum disimpan.',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Pindah tanggal',
            style: 'destructive',
            onPress: () => commitSelectDay(nextDay),
          },
        ]
      );
      return;
    }
    commitSelectDay(nextDay);
  };

  const load = useCallback(async () => {
    try {
      const [review, all] = await Promise.all([taskService.review(day), taskService.list()]);
      if (currentDay.current !== day) return;
      setData(review);
      setItems(all);
      if (loadedDay.current !== day) {
        loadedDay.current = day;
        const loadedNotes = {
          accomplishment: review.note?.accomplishment ?? '',
          obstacle: review.note?.obstacle ?? '',
          nextAction: review.note?.nextAction ?? '',
        };
        setNotes(loadedNotes);
        setSavedBaseline(loadedNotes);
      }
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tinjauan belum dapat dimuat.');
    }
  }, [day]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const act = async (work: () => Promise<unknown>) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await work();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Keputusan belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const unfinished = items.filter(
    (t) =>
      ['TODO', 'IN_PROGRESS'].includes(t.status) &&
      !['SOMEDAY', 'WAITING'].includes(t.planningState) &&
      t.selectedDates.includes(day)
  );
  const totalFocusMinutes = data?.sessions.reduce((sum, item) => sum + item.durationMinutes, 0) ?? 0;

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      overlay={
        <VisualDatePickerSheet
          visible={datePickerOpen}
          value={day}
          title="Tanggal tinjauan"
          allowClear={false}
          onClose={() => setDatePickerOpen(false)}
          onSelect={(next) => {
            if (next) selectDay(next);
          }}
        />
      }
    >
      <FormScreenHeader title="Tinjauan" onBack={backOrHome} />

      <View style={styles.introCopy}>
        <AppText accessibilityRole="header" variant="headlineSmall" style={styles.introHeading}>
          Apa yang sudah bergerak?
        </AppText>
        <AppText variant="bodySmall" color={botanical.muted}>
          Lihat hasil 7 hari terakhir, lalu putuskan langkah berikutnya dengan tenang.
        </AppText>
      </View>

      {/* Date Navigation Strip */}
      <View style={styles.dateBar}>
        <Pressable
          disabled={busy}
          onPress={() => selectDay(shiftDate(day, -1))}
          accessibilityRole="button"
          accessibilityLabel="Hari sebelumnya"
          style={({ pressed }) => [styles.dateArrowBtn, pressed && styles.pressed]}
        >
          <ChevronLeft size={18} color={botanical.ink} strokeWidth={2.4} />
        </Pressable>

        <Pressable
          disabled={busy}
          onPress={() => setDatePickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Pilih tanggal tinjauan"
          style={({ pressed }) => [styles.dateCenterBtn, pressed && styles.pressed]}
        >
          <CalendarDays size={15} color={botanical.tealInk} strokeWidth={2.3} />
          <AppText variant="labelLarge" color={botanical.ink} style={{ fontFamily: botanicalFont.bold }}>
            {formatIndonesianDateShort(day)}
          </AppText>
          {day === today ? (
            <AppText variant="labelSmall" color={botanical.tealInk} style={{ fontFamily: botanicalFont.extrabold }}>
              · Hari ini
            </AppText>
          ) : null}
        </Pressable>

        <Pressable
          disabled={busy}
          onPress={() => selectDay(shiftDate(day, 1))}
          accessibilityRole="button"
          accessibilityLabel="Hari berikutnya"
          style={({ pressed }) => [styles.dateArrowBtn, pressed && styles.pressed]}
        >
          <ChevronRight size={18} color={botanical.ink} strokeWidth={2.4} />
        </Pressable>
      </View>

      {day !== today && (
        <View style={{ alignItems: 'center' }}>
          <Pressable
            disabled={busy}
            onPress={() => selectDay(today)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.backTodayPill, pressed && styles.pressed]}
          >
            <AppText variant="labelSmall" color={botanical.petrol} style={{ fontFamily: botanicalFont.extrabold }}>
              Kembali ke hari ini
            </AppText>
          </Pressable>
        </View>
      )}

      {error ? (
        <Banner variant="error" message={error} actionText="Coba lagi" onActionPress={load} />
      ) : null}

      {/* 2-Column Botanical Bento Stats + Grafik & Insight Fokus 7 Hari */}
      {data && (
        <>
          <WeeklyFocusInsightsCard sessions={data.sessions} endDay={day} />

          <View style={[styles.bentoGrid, largeText && styles.bentoStacked]}>
            <View style={styles.bentoCitron}>
              <View style={[styles.iconBadge, { backgroundColor: botanical.petrol }]}>
                <CheckCircle2 size={15} color={botanical.citron} strokeWidth={2.4} />
              </View>
              <AppText variant="headlineSmall" tabularNums style={styles.bentoValue}>
                {data.completed.length}
              </AppText>
              <AppText variant="labelSmall" color={botanical.petrol} style={{ fontFamily: botanicalFont.bold }}>
                Tugas selesai (7 hari)
              </AppText>
            </View>

            <View style={styles.bentoTeal}>
              <View style={[styles.iconBadge, { backgroundColor: botanical.petrol }]}>
                <Clock size={15} color={botanical.tealSoft} strokeWidth={2.4} />
              </View>
              <AppText variant="headlineSmall" tabularNums style={styles.bentoValue}>
                {totalFocusMinutes}m
              </AppText>
              <AppText variant="labelSmall" color={botanical.petrol} style={{ fontFamily: botanicalFont.bold }}>
                Menit fokus tercatat
              </AppText>
            </View>
          </View>

          {data.completed.length > 0 && (
            <View style={styles.card}>
              <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
                Selesai 7 hari terakhir
              </AppText>
              <View style={styles.completedList}>
                {(showAllCompleted ? data.completed : data.completed.slice(0, 6)).map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: t.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`Buka tugas selesai ${t.title}`}
                    style={({ pressed }) => [styles.completedRow, pressed && styles.pressed]}
                  >
                    <View style={styles.miniCheck}>
                      <Check size={11} color={botanical.petrol} strokeWidth={3} />
                    </View>
                    <AppText variant="bodySmall" color={botanical.ink} style={{ flex: 1, fontFamily: botanicalFont.semibold }} numberOfLines={1}>
                      {t.title}
                    </AppText>
                    <ChevronRight size={15} color={botanical.muted} />
                  </Pressable>
                ))}
              </View>
              {data.completed.length > 6 ? (
                <Pressable
                  onPress={() => setShowAllCompleted((v) => !v)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.expandBtn, pressed && styles.pressed]}
                >
                  <AppText variant="labelSmall" color={botanical.petrol} style={{ fontFamily: botanicalFont.extrabold }}>
                    {showAllCompleted
                      ? 'Tampilkan lebih sedikit'
                      : `Lihat semua (${data.completed.length})`}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          )}
        </>
      )}

      {/* Unfinished Plans Triage */}
      <View style={styles.card}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="titleMedium" style={styles.sectionTitle}>
            Rencana belum selesai
          </AppText>
          {unfinished.length > 0 && (
            <View style={styles.countPill}>
              <AppText variant="labelSmall" tabularNums color={botanical.petrol} style={{ fontFamily: botanicalFont.extrabold }}>
                {unfinished.length}
              </AppText>
            </View>
          )}
        </View>

        {unfinished.length === 0 ? (
          <AppText variant="bodySmall" color={botanical.muted}>
            Tidak ada tugas aktif yang tersisa pada tanggal ini.
          </AppText>
        ) : (
          <View style={styles.triageList}>
            {unfinished.map((item) => (
              <View key={item.id} style={styles.triageItem}>
                <AppText variant="titleSmall" style={styles.triageTitle}>
                  {item.title}
                </AppText>
                <View style={styles.triageChipsRow}>
                  <Pressable
                    disabled={busy}
                    onPress={() => {
                      const targetDay = day < today ? today : shiftDate(day, 1);
                      void act(() => taskService.moveDay(item.id, day, targetDay));
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.triagePrimaryChip, pressed && styles.pressed]}
                  >
                    <ArrowRight size={12} color={botanical.citron} strokeWidth={2.5} />
                    <AppText variant="labelSmall" color={botanical.citron} style={{ fontFamily: botanicalFont.extrabold }}>
                      {day < today ? 'Pindah ke hari ini' : 'Lanjut besok'}
                    </AppText>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: item.id } })}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.triageSecondaryChip, pressed && styles.pressed]}
                  >
                    <AppText variant="labelSmall" color={botanical.petrol} style={{ fontFamily: botanicalFont.bold }}>
                      Pecah langkah
                    </AppText>
                  </Pressable>

                  <Pressable
                    disabled={busy}
                    onPress={() => void act(() => taskService.park(item.id, 'SOMEDAY'))}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.triageSecondaryChip, pressed && styles.pressed]}
                  >
                    <AppText variant="labelSmall" color={botanical.muted} style={{ fontFamily: botanicalFont.bold }}>
                      Nanti
                    </AppText>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Reflection Card */}
      <View style={styles.card}>
        <View style={styles.reflectionHeader}>
          <View style={styles.reflectionIconBadge}>
            <Sparkles size={15} color={botanical.petrol} strokeWidth={2.3} />
          </View>
          <AppText variant="titleMedium" style={styles.sectionTitle}>
            Refleksi harian
          </AppText>
        </View>

        {(
          [
            ['accomplishment', 'Hasil yang berarti', 'Apa pencapaian kecil atau besar hari ini?'],
            ['obstacle', 'Hambatan', 'Apa yang sempat menghambat fokusmu?'],
            ['nextAction', 'Langkah berikutnya', 'Satu hal paling penting untuk esok hari'],
          ] as const
        ).map(([key, label, placeholder]) => (
          <View key={key} style={styles.reflectionField}>
            <AppText variant="labelMedium" color={botanical.muted} style={{ fontFamily: botanicalFont.bold }}>
              {label}
            </AppText>
            <TextInput
              accessibilityLabel={label}
              value={notes[key]}
              onChangeText={(value) => {
                setNotes((n) => ({ ...n, [key]: value }));
                setSaved(false);
              }}
              placeholder={placeholder}
              placeholderTextColor={botanical.muted}
              multiline
              editable={!busy}
              style={styles.reflectionInput}
            />
          </View>
        ))}

        <Button
          title="Simpan tinjauan"
          variant="accent"
          loading={busy}
          onPress={() =>
            void act(async () => {
              const snapshot = { ...notes };
              await taskService.saveReview(
                day,
                snapshot.accomplishment,
                snapshot.obstacle,
                snapshot.nextAction
              );
              hapticSuccess();
              setSavedBaseline(snapshot);
              setSaved(true);
            })
          }
        />

        {saved ? (
          <View style={styles.savedBanner} accessibilityLiveRegion="polite">
            <Check size={14} color={botanical.tealInk} strokeWidth={2.8} />
            <AppText variant="labelMedium" color={botanical.tealInk} style={{ fontFamily: botanicalFont.bold }}>
              Tinjauan tersimpan.
            </AppText>
          </View>
        ) : null}
      </View>

      {/* Recent Actions Timeline */}
      {data?.actions.length ? (
        <View style={styles.card}>
          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            Keputusan terakhir
          </AppText>
          <View style={styles.actionsList}>
            {data.actions.slice(0, 12).map((item) => (
              <View key={item.id} style={styles.actionRow}>
                <View style={styles.actionDot} />
                <AppText variant="bodySmall" color={botanical.muted} style={{ flex: 1 }} numberOfLines={2}>
                  <AppText variant="labelSmall" color={botanical.ink} style={{ fontFamily: botanicalFont.bold }}>
                    {ACTION_LABELS[item.action] ?? item.action}
                  </AppText>
                  {`: ${item.taskTitle}`}
                </AppText>
                <AppText variant="labelSmall" tabularNums color={botanical.muted} style={{ fontSize: 10 }}>
                  {item.date.slice(5)}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBg: { backgroundColor: botanical.ivory },
  introCopy: { gap: 4 },
  introHeading: {
    fontFamily: botanicalFont.displayExtraBold,
    color: botanical.ink,
    letterSpacing: -0.4,
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  dateArrowBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenterBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  backTodayPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: botanical.citron,
  },
  bentoGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoStacked: {
    flexDirection: 'column',
  },
  bentoCitron: {
    flex: 1,
    minWidth: 0,
    backgroundColor: botanical.citron,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    borderBottomLeftRadius: 10,
    padding: 16,
    gap: 6,
  },
  bentoTeal: {
    flex: 1,
    minWidth: 0,
    backgroundColor: botanical.tealSoft,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 10,
    padding: 16,
    gap: 6,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
    borderBottomLeftRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  bentoValue: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: botanical.petrol,
    letterSpacing: -0.5,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  sectionTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  countPill: {
    backgroundColor: botanical.peach,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  completedList: {
    gap: 8,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  expandBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: botanical.tealSoft,
    marginTop: 2,
  },
  miniCheck: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triageList: {
    gap: space[2],
  },
  triageItem: {
    backgroundColor: botanical.ivory,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: 14,
    gap: 10,
  },
  triageTitle: {
    fontFamily: botanicalFont.bold,
    color: botanical.ink,
  },
  triageChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  triagePrimaryChip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: botanical.petrol,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  triageSecondaryChip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reflectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reflectionIconBadge: {
    width: 34,
    height: 34,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
    borderBottomLeftRadius: 5,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reflectionField: {
    gap: 6,
  },
  reflectionInput: {
    backgroundColor: botanical.ivory,
    borderWidth: 1.2,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 72,
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 20,
    color: botanical.ink,
    textAlignVertical: 'top',
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: botanical.tealSoft,
    borderRadius: radius.pill,
    paddingVertical: 9,
  },
  actionsList: {
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: botanical.teal,
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.96 }] },
});
