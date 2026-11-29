import React, { useCallback, useState, useRef } from 'react';
import {
  View,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import {
  AlarmClock,
  CalendarDays,
  ChevronRight,
  Clock,
  Flag,
  Sparkles,
  Timer,
} from 'lucide-react-native';
import { Screen, AppText, FormScreenHeader, Button, Banner } from '@/shared/ui';
import {
  VisualDatePickerSheet,
  VisualTimePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import { taskService, type TaskDraft } from '../data/task.service';
import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';
import { backOrHome } from '@/shared/utils/back-or-home';

const PRIORITY_OPTIONS: {
  value: NonNullable<TaskDraft['priority']>;
  label: string;
  dot: string;
  bg: string;
}[] = [
  { value: 'LOW', label: 'Santai', dot: c.mintInk, bg: c.mint },
  { value: 'MEDIUM', label: 'Utama', dot: c.skyInk, bg: c.sky },
  { value: 'HIGH', label: 'Penting', dot: c.goldInk, bg: c.goldSoft },
  { value: 'URGENT', label: 'Mendesak', dot: '#C25B3B', bg: c.peach },
];

function parseHHMMToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function minutesToHHMM(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function TaskEditorScreen() {
  const { id, today, target } = useLocalSearchParams<{
    id?: string;
    today?: string;
    target?: string;
  }>();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;
  const isTodayMode = today === '1' && !id;
  const saving = useRef(false);

  const [draft, setDraft] = useState<TaskDraft>({
    title: '',
    targetId: target ?? null,
    priority: 'MEDIUM',
    estimatedMinutes: isTodayMode ? 25 : null,
  });
  const [workStartTime, setWorkStartTime] = useState<string | null>(null);
  const [owners, setOwners] = useState<{ id: string; title: string }[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!id);

  // Picker modals
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [timePickerKind, setTimePickerKind] = useState<'WORK' | 'DEADLINE' | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void (async () => {
        try {
          const targetList = await taskService.targets();
          if (alive) setOwners(targetList);
          if (id) {
            const item = (await taskService.list()).find((t) => t.id === id);
            if (!item) throw new Error('Tugas tidak ditemukan.');
            if (alive) {
              setDraft({
                title: item.title,
                description: item.description ?? '',
                targetId: item.owner,
                estimatedMinutes: item.estimate,
                dueDate: item.dueDate,
                deadlineTime: item.profile?.deadlineTime,
                nextAction: item.profile?.nextAction ?? '',
                priority: (item.priority as TaskDraft['priority']) ?? 'MEDIUM',
              });
            }
          }
        } catch (e) {
          if (alive) setError(e instanceof Error ? e.message : 'Tugas belum dapat dimuat.');
        } finally {
          if (alive) setLoading(false);
        }
      })();
      return () => {
        alive = false;
      };
    }, [id])
  );

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const todayDate = formatLocalDate();
      const taskId = id
        ? (await taskService.update(id, draft), id)
        : await taskService.create(draft, isTodayMode ? todayDate : undefined);

      // Jika pengguna memilih jam pengerjaan hari ini, langsung jadwalkan blok waktunya
      if (isTodayMode && workStartTime) {
        const duration = draft.estimatedMinutes && draft.estimatedMinutes > 0 ? draft.estimatedMinutes : 60;
        const startMins = parseHHMMToMinutes(workStartTime);
        const endTotal = startMins + duration;
        const endDay = endTotal >= 1440 ? shiftDate(todayDate, 1) : todayDate;
        const endTime = minutesToHHMM(endTotal);
        await taskService.schedule(taskId, todayDate, workStartTime, endDay, endTime, 10);
      }

      if (isTodayMode) {
        backOrHome();
      } else {
        router.replace({ pathname: '/tasks/[id]', params: { id: taskId } });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tugas belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const handleDurationChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    setDraft((d) => ({
      ...d,
      estimatedMinutes: cleaned ? Number(cleaned) : null,
    }));
  };

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      overlay={
        <>
          <VisualDatePickerSheet
            visible={datePickerOpen}
            value={draft.dueDate}
            title="Tanggal tenggat"
            onClose={() => setDatePickerOpen(false)}
            onSelect={(nextDate) =>
              setDraft((d) => ({
                ...d,
                dueDate: nextDate,
                deadlineTime: nextDate ? d.deadlineTime : null,
              }))
            }
          />

          <VisualTimePickerSheet
            visible={timePickerKind !== null}
            value={timePickerKind === 'WORK' ? workStartTime : draft.deadlineTime}
            title={timePickerKind === 'WORK' ? 'Jam mulai pengerjaan' : 'Jam tenggat'}
            onClose={() => setTimePickerKind(null)}
            onSelect={(nextTime) => {
              if (timePickerKind === 'WORK') {
                setWorkStartTime(nextTime);
              } else if (timePickerKind === 'DEADLINE') {
                setDraft((d) => ({
                  ...d,
                  dueDate: nextTime && !d.dueDate ? formatLocalDate() : d.dueDate,
                  deadlineTime: nextTime,
                }));
              }
            }}
          />
        </>
      }
    >
      <FormScreenHeader
        title={id ? 'Ubah tugas' : isTodayMode ? 'Tugas hari ini' : 'Catat tugas'}
        onBack={() => {
          if (!saving.current) backOrHome();
        }}
      />

      {error ? <Banner variant="error" message={error} /> : null}

      {/* Card 1: Hero Input Card */}
      <View style={styles.card}>
        <View style={styles.cardEyebrowRow}>
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            {isTodayMode ? 'RENCANA HARI INI' : 'DETAIL UTAMA'}
          </AppText>
          {isTodayMode && (
            <View style={styles.todayChip}>
              <AppText variant="labelSmall" color={c.goldInk} style={{ fontFamily: fontFamily.semibold }}>
                Hari ini
              </AppText>
            </View>
          )}
        </View>

        <TextInput
          accessibilityLabel="Nama tugas"
          value={draft.title}
          onChangeText={(title) => setDraft((d) => ({ ...d, title }))}
          placeholder="Apa yang ingin kamu selesaikan?"
          placeholderTextColor={c.muted}
          editable={!busy}
          multiline
          style={styles.heroTitleInput}
        />

        <View style={styles.hairline} />

        <TextInput
          accessibilityLabel="Catatan"
          value={draft.description ?? ''}
          onChangeText={(description) => setDraft((d) => ({ ...d, description }))}
          placeholder="Tambahkan catatan atau hasil yang ingin dicapai (opsional)…"
          placeholderTextColor={c.muted}
          editable={!busy}
          multiline
          style={styles.notesInput}
        />
      </View>

      {/* Card 2: Waktu Pengerjaan & Durasi (2-Column Bento) */}
      <View style={styles.card}>
        <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
          WAKTU & DURASI
        </AppText>

        {isTodayMode && (
          <View style={[styles.bentoRow, largeText && styles.bentoStack]}>
            <Pressable
              onPress={() => setTimePickerKind('WORK')}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Pilih jam pengerjaan hari ini"
              style={({ pressed }) => [
                styles.pickerTile,
                workStartTime && styles.pickerTileFilled,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.pickerTileTop}>
                <View style={[styles.iconBadge, { backgroundColor: c.sky }]}>
                  <Clock size={14} color={c.skyInk} />
                </View>
                <ChevronRight size={14} color={c.muted} />
              </View>
              <AppText variant="labelSmall" color={c.muted}>
                Jam kerjakan
              </AppText>
              <AppText variant="titleMedium" tabularNums style={styles.pickerValue} numberOfLines={1}>
                {workStartTime ?? 'Pilih jam'}
              </AppText>
            </Pressable>

            <View style={[styles.pickerTile, draft.estimatedMinutes != null && styles.pickerTileFilled]}>
              <View style={styles.pickerTileTop}>
                <View style={[styles.iconBadge, { backgroundColor: c.mint }]}>
                  <Timer size={14} color={c.mintInk} />
                </View>
              </View>
              <AppText variant="labelSmall" color={c.muted}>
                Estimasi (menit)
              </AppText>
              <View style={styles.durationInputRow}>
                <TextInput
                  accessibilityLabel="Estimasi durasi dalam menit"
                  keyboardType="number-pad"
                  value={draft.estimatedMinutes == null ? '' : String(draft.estimatedMinutes)}
                  onChangeText={handleDurationChange}
                  placeholder="25"
                  placeholderTextColor={c.muted}
                  editable={!busy}
                  style={styles.durationTileInput}
                />
                <AppText variant="labelSmall" color={c.muted}>
                  mnt
                </AppText>
              </View>
            </View>
          </View>
        )}

        {!isTodayMode && (
          <View style={styles.fieldBlock}>
            <AppText variant="labelMedium" color={c.muted}>
              Estimasi durasi (menit, opsional)
            </AppText>
            <View style={styles.durationStandaloneBox}>
              <View style={[styles.iconBadge, { backgroundColor: c.mint }]}>
                <Timer size={14} color={c.mintInk} />
              </View>
              <TextInput
                accessibilityLabel="Estimasi durasi dalam menit"
                keyboardType="number-pad"
                value={draft.estimatedMinutes == null ? '' : String(draft.estimatedMinutes)}
                onChangeText={handleDurationChange}
                placeholder="Contoh: 30"
                placeholderTextColor={c.muted}
                editable={!busy}
                style={styles.durationStandaloneInput}
              />
              <AppText variant="labelMedium" color={c.muted}>
                menit
              </AppText>
            </View>
          </View>
        )}

        <View style={styles.hairline} />

        {/* Deadline Date & Time Visual Pickers */}
        <AppText variant="labelMedium" color={c.muted}>
          Tenggat / Deadline (opsional)
        </AppText>
        <View style={[styles.bentoRow, largeText && styles.bentoStack]}>
          <Pressable
            onPress={() => setDatePickerOpen(true)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Pilih tanggal tenggat"
            style={({ pressed }) => [
              styles.pickerTile,
              draft.dueDate && styles.pickerTileFilled,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.pickerTileTop}>
              <View style={[styles.iconBadge, { backgroundColor: c.peach }]}>
                <CalendarDays size={14} color={c.peachInk} />
              </View>
              <ChevronRight size={14} color={c.muted} />
            </View>
            <AppText variant="labelSmall" color={c.muted}>
              Tanggal
            </AppText>
            <AppText variant="titleSmall" style={styles.pickerValue} numberOfLines={1}>
              {draft.dueDate ? formatIndonesianDateShort(draft.dueDate) : 'Pilih tanggal'}
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => setTimePickerKind('DEADLINE')}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Pilih jam tenggat"
            style={({ pressed }) => [
              styles.pickerTile,
              draft.deadlineTime && styles.pickerTileFilled,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.pickerTileTop}>
              <View style={[styles.iconBadge, { backgroundColor: c.goldSoft }]}>
                <AlarmClock size={14} color={c.goldInk} />
              </View>
              <ChevronRight size={14} color={c.muted} />
            </View>
            <AppText variant="labelSmall" color={c.muted}>
              Jam tenggat
            </AppText>
            <AppText variant="titleSmall" tabularNums style={styles.pickerValue} numberOfLines={1}>
              {draft.deadlineTime ?? 'Pilih jam'}
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* Card 3: Prioritas & Target */}
      <View style={styles.card}>
        <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
          PRIORITAS & TARGET
        </AppText>

        <View style={styles.priorityGrid}>
          {PRIORITY_OPTIONS.map((opt) => {
            const active = (draft.priority ?? 'MEDIUM') === opt.value;
            return (
              <Pressable
                key={opt.value}
                disabled={busy}
                onPress={() => setDraft((d) => ({ ...d, priority: opt.value }))}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.priorityPill,
                  active && { backgroundColor: opt.bg, borderColor: opt.dot },
                ]}
              >
                <View style={[styles.priorityDot, { backgroundColor: opt.dot }]} />
                <AppText
                  variant="labelMedium"
                  color={c.ink}
                  style={active ? { fontFamily: fontFamily.semibold } : undefined}
                >
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {owners.length > 0 && (
          <View style={styles.fieldBlock}>
            <AppText variant="labelMedium" color={c.muted}>
              Hubungkan ke Target
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.targetScroll}
            >
              <Pressable
                disabled={busy}
                onPress={() => setDraft((d) => ({ ...d, targetId: null }))}
                accessibilityRole="button"
                style={[styles.targetChip, !draft.targetId && styles.choiceChipActive]}
              >
                <AppText
                  variant="labelMedium"
                  color={!draft.targetId ? c.card : c.ink}
                  style={!draft.targetId ? { fontFamily: fontFamily.semibold } : undefined}
                >
                  Mandiri
                </AppText>
              </Pressable>
              {owners.map((t) => {
                const active = draft.targetId === t.id;
                return (
                  <Pressable
                    key={t.id}
                    disabled={busy}
                    onPress={() => setDraft((d) => ({ ...d, targetId: t.id }))}
                    accessibilityRole="button"
                    style={[styles.targetChip, active && styles.choiceChipActive]}
                  >
                    <Flag size={13} color={active ? c.card : c.peachInk} />
                    <AppText
                      variant="labelMedium"
                      color={active ? c.card : c.ink}
                      style={active ? { fontFamily: fontFamily.semibold } : undefined}
                      numberOfLines={1}
                    >
                      {t.title}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Card 4: Langkah Pertama (Optional Micro-Action) */}
      <View style={styles.card}>
        <View style={styles.nextActionHeader}>
          <Sparkles size={14} color={c.skyInk} />
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            LANGKAH PERTAMA (OPSIONAL)
          </AppText>
        </View>
        <TextInput
          accessibilityLabel="Langkah pertama"
          value={draft.nextAction ?? ''}
          onChangeText={(nextAction) => setDraft((d) => ({ ...d, nextAction }))}
          placeholder="Contoh: buka dokumen & tulis 3 poin utama"
          placeholderTextColor={c.muted}
          editable={!busy}
          style={styles.nextActionInput}
        />
      </View>

      {/* Primary Save CTA */}
      <View style={styles.footerCta}>
        <Button
          title={id ? 'Simpan perubahan' : isTodayMode ? 'Simpan ke Hari Ini' : 'Simpan tugas'}
          loading={busy}
          disabled={loading}
          onPress={save}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: c.paper,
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
  cardEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  eyebrow: {
    letterSpacing: 0.8,
    fontFamily: fontFamily.semibold,
  },
  todayChip: {
    backgroundColor: c.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  heroTitleInput: {
    fontFamily: fontFamily.display,
    fontSize: 20,
    lineHeight: 26,
    color: c.ink,
    paddingVertical: 2,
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
    minHeight: 54,
    textAlignVertical: 'top',
  },
  bentoRow: {
    flexDirection: 'row',
    gap: space[2],
  },
  bentoStack: {
    flexDirection: 'column',
  },
  pickerTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 18,
    padding: 12,
    gap: 4,
  },
  pickerTileFilled: {
    borderColor: c.ink,
    backgroundColor: '#FFFDF7',
  },
  pickerTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerValue: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  durationInputRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  durationTileInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fontFamily.display,
    fontSize: 18,
    lineHeight: 24,
    color: c.ink,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  durationStandaloneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  durationStandaloneInput: {
    flex: 1,
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: c.ink,
    paddingVertical: 8,
  },
  fieldBlock: {
    gap: space[2],
  },
  choiceChipActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
  priorityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  priorityPill: {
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
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  targetScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  targetChip: {
    minHeight: 38,
    maxWidth: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
  },
  nextActionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nextActionInput: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: c.ink,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  footerCta: {
    paddingTop: space[1],
    paddingBottom: space[4],
  },
  pressed: {
    opacity: 0.72,
  },
});
