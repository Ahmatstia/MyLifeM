import React, { useCallback, useState, useRef } from 'react';
import {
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
import { Screen, AppText, Button, Banner, FormScreenHeader } from '@/shared/ui';
import {
  VisualDatePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { taskService, type UnifiedTask } from '../data/task.service';
import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';
import { backOrHome } from '@/shared/utils/back-or-home';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const loadedDay = useRef<string | null>(null);
  const currentDay = useRef(day);

  const selectDay = (nextDay: string) => {
    if (saving.current) return;
    currentDay.current = nextDay;
    loadedDay.current = null;
    setData(undefined);
    setNotes({ accomplishment: '', obstacle: '', nextAction: '' });
    setDay(nextDay);
    setSaved(false);
  };

  const load = useCallback(async () => {
    try {
      const [review, all] = await Promise.all([taskService.review(day), taskService.list()]);
      if (currentDay.current !== day) return;
      setData(review);
      setItems(all);
      if (loadedDay.current !== day) {
        loadedDay.current = day;
        setNotes({
          accomplishment: review.note?.accomplishment ?? '',
          obstacle: review.note?.obstacle ?? '',
          nextAction: review.note?.nextAction ?? '',
        });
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
        <AppText variant="bodySmall" color={c.muted}>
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
          <ChevronLeft size={18} color={c.ink} />
        </Pressable>

        <Pressable
          disabled={busy}
          onPress={() => setDatePickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Pilih tanggal tinjauan"
          style={({ pressed }) => [styles.dateCenterBtn, pressed && styles.pressed]}
        >
          <CalendarDays size={15} color={c.goldInk} />
          <AppText variant="labelLarge" color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
            {formatIndonesianDateShort(day)}
          </AppText>
          {day === today ? (
            <AppText variant="labelSmall" color={c.goldInk} style={{ fontFamily: fontFamily.semibold }}>
              · Hari ini
            </AppText>
          ) : (
            <AppText variant="bodySmall" color={c.muted} tabularNums>
              ({day})
            </AppText>
          )}
        </Pressable>

        <Pressable
          disabled={busy}
          onPress={() => selectDay(shiftDate(day, 1))}
          accessibilityRole="button"
          accessibilityLabel="Hari berikutnya"
          style={({ pressed }) => [styles.dateArrowBtn, pressed && styles.pressed]}
        >
          <ChevronRight size={18} color={c.ink} />
        </Pressable>
      </View>

      {day !== today && (
        <View style={{ alignItems: 'center' }}>
          <Pressable
            disabled={busy}
            onPress={() => selectDay(today)}
            accessibilityRole="button"
            style={({ pressed }) => [
              {
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: radius.pill,
                backgroundColor: c.goldSoft,
                borderWidth: 1,
                borderColor: c.gold,
              },
              pressed && styles.pressed,
            ]}
          >
            <AppText variant="labelSmall" color={c.goldInk} style={{ fontFamily: fontFamily.semibold }}>
              Kembali ke hari ini
            </AppText>
          </Pressable>
        </View>
      )}

      {error ? (
        <Banner variant="error" message={error} actionText="Coba lagi" onActionPress={load} />
      ) : null}

      {/* 2-Column Bento Stats: 7 Hari Terakhir */}
      {data && (
        <>
          <View style={[styles.bentoGrid, largeText && styles.bentoStacked]}>
            <View style={styles.bentoTile}>
              <View style={[styles.iconBadge, { backgroundColor: c.mint }]}>
                <CheckCircle2 size={15} color={c.mintInk} />
              </View>
              <AppText variant="headlineSmall" tabularNums style={styles.bentoValue}>
                {data.completed.length}
              </AppText>
              <AppText variant="labelSmall" color={c.muted}>
                Tugas selesai (7 hari)
              </AppText>
            </View>

            <View style={styles.bentoTile}>
              <View style={[styles.iconBadge, { backgroundColor: c.sky }]}>
                <Clock size={15} color={c.skyInk} />
              </View>
              <AppText variant="headlineSmall" tabularNums style={styles.bentoValue}>
                {totalFocusMinutes}m
              </AppText>
              <AppText variant="labelSmall" color={c.muted}>
                Menit fokus tercatat
              </AppText>
            </View>
          </View>

          {data.completed.length > 0 && (
            <View style={styles.card}>
              <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
                SELESAI 7 HARI TERAKHIR
              </AppText>
              <View style={styles.completedList}>
                {data.completed.slice(0, 6).map((t) => (
                  <View key={t.id} style={styles.completedRow}>
                    <View style={styles.miniCheck}>
                      <Check size={10} color={c.mintInk} strokeWidth={3} />
                    </View>
                    <AppText variant="bodySmall" color={c.ink} style={{ flex: 1 }} numberOfLines={1}>
                      {t.title}
                    </AppText>
                  </View>
                ))}
              </View>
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
              <AppText variant="labelSmall" tabularNums color={c.peachInk} style={{ fontFamily: fontFamily.semibold }}>
                {unfinished.length}
              </AppText>
            </View>
          )}
        </View>

        {unfinished.length === 0 ? (
          <AppText variant="bodySmall" color={c.muted}>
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
                    onPress={() =>
                      void act(() => taskService.moveDay(item.id, day, shiftDate(day, 1)))
                    }
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.triagePrimaryChip, pressed && styles.pressed]}
                  >
                    <ArrowRight size={12} color={c.card} />
                    <AppText variant="labelSmall" color={c.card} style={{ fontFamily: fontFamily.semibold }}>
                      Lanjut besok
                    </AppText>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: item.id } })}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.triageSecondaryChip, pressed && styles.pressed]}
                  >
                    <AppText variant="labelSmall" color={c.ink}>
                      Pecah langkah
                    </AppText>
                  </Pressable>

                  <Pressable
                    disabled={busy}
                    onPress={() => void act(() => taskService.park(item.id, 'SOMEDAY'))}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.triageSecondaryChip, pressed && styles.pressed]}
                  >
                    <AppText variant="labelSmall" color={c.muted}>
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
          <Sparkles size={15} color={c.goldInk} />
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
            <AppText variant="labelMedium" color={c.muted}>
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
              placeholderTextColor={c.muted}
              multiline
              editable={!busy}
              style={styles.reflectionInput}
            />
          </View>
        ))}

        <Button
          title="Simpan tinjauan"
          loading={busy}
          onPress={() =>
            void act(async () => {
              await taskService.saveReview(day, notes.accomplishment, notes.obstacle, notes.nextAction);
              setSaved(true);
            })
          }
        />

        {saved ? (
          <View style={styles.savedBanner} accessibilityLiveRegion="polite">
            <Check size={14} color={c.mintInk} />
            <AppText variant="labelMedium" color={c.mintInk}>
              Tinjauan tersimpan.
            </AppText>
          </View>
        ) : null}
      </View>

      {/* Recent Actions Timeline */}
      {data?.actions.length ? (
        <View style={styles.card}>
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            KEPUTUSAN TERAKHIR
          </AppText>
          <View style={styles.actionsList}>
            {data.actions.slice(0, 12).map((item) => (
              <View key={item.id} style={styles.actionRow}>
                <View style={styles.actionDot} />
                <AppText variant="bodySmall" color={c.muted} style={{ flex: 1 }} numberOfLines={2}>
                  <AppText variant="labelSmall" color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
                    {ACTION_LABELS[item.action] ?? item.action}
                  </AppText>
                  {`: ${item.taskTitle}`}
                </AppText>
                <AppText variant="labelSmall" tabularNums color={c.muted} style={{ fontSize: 10 }}>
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
  screenBg: { backgroundColor: c.paper },
  introCopy: { gap: 4 },
  introHeading: { fontFamily: fontFamily.display, color: c.ink },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  dateArrowBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenterBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 14,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  bentoGrid: {
    flexDirection: 'row',
    gap: space[3],
  },
  bentoStacked: {
    flexDirection: 'column',
  },
  bentoTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 20,
    padding: 14,
    gap: 4,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  bentoValue: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  sectionTitle: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  countPill: {
    backgroundColor: c.peach,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  completedList: {
    gap: 8,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniCheck: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: c.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triageList: {
    gap: space[2],
  },
  triageItem: {
    backgroundColor: c.paper,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.line,
    padding: 12,
    gap: 10,
  },
  triageTitle: {
    fontFamily: fontFamily.semibold,
    color: c.ink,
  },
  triageChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  triagePrimaryChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: c.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  triageSecondaryChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reflectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reflectionField: {
    gap: 6,
  },
  reflectionInput: {
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 68,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: c.ink,
    textAlignVertical: 'top',
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.mint,
    borderRadius: radius.pill,
    paddingVertical: 8,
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
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: c.line,
  },
  pressed: { opacity: 0.72 },
});
