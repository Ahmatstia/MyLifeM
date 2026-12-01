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
  AlertTriangle,
  BellRing,
  CalendarDays,
  ChevronRight,
  Clock,
  Flag,
  Timer,
  Volume2,
} from 'lucide-react-native';
import { Screen, AppText, FormScreenHeader, Button, Banner } from '@/shared/ui';
import { AppSwitch } from '@/shared/ui/app-switch';
import {
  VisualDatePickerSheet,
  VisualTimePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import { taskService, type TaskDraft } from '../data/task.service';
import { formatLocalDate, localTimeToIso, shiftDate } from '@/shared/utils/local-date';
import { backOrHome } from '@/shared/utils/back-or-home';
import { settingsRepository } from '@/features/settings/data/repositories/settings.repository.impl';
import { DEFAULT_SETTINGS } from '@/features/settings/domain/entities/settings.entity';
import {
  FOLLOW_DEFAULT_ALARM_TRACK_ID,
  FOLLOW_DEFAULT_ALARM_TRACK_NAME,
  isFollowingDefaultAlarmSound,
} from '@/features/task-manager/domain/alarm-sound';
import {
  subscribeTaskAlarmStatus,
} from '@/features/task-manager/data/services/task-alarm-notification.service';
import {
  AlarmSoundPickerSheet,
  type SelectedAlarmSoundValue,
} from './components/alarm-sound-picker-sheet';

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

/**
 * Prefill cerdas saat pengguna menyalakan toggle Alarm untuk pertama kali:
 * gunakan tenggat bila masih di masa depan; jika tidak, sarankan 1 jam dari sekarang.
 */
function suggestInitialAlarm(dueDate?: string | null, deadlineTime?: string | null): { date: string; time: string } {
  const now = new Date();
  if (dueDate) {
    const candidateTime = deadlineTime || '09:00';
    const candidateMs = Date.parse(localTimeToIso(dueDate, candidateTime));
    if (Number.isFinite(candidateMs) && candidateMs > now.getTime() + 60_000) {
      return { date: dueDate, time: candidateTime };
    }
  }
  const next = new Date(now.getTime() + 60 * 60_000);
  next.setMinutes(0, 0, 0);
  if (next.getTime() <= now.getTime() + 60_000) {
    next.setHours(next.getHours() + 1);
  }
  const hh = String(next.getHours()).padStart(2, '0');
  const mm = String(next.getMinutes()).padStart(2, '0');
  return { date: formatLocalDate(next), time: `${hh}:${mm}` };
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
  const alarmCustomized = useRef(false);

  const [draft, setDraft] = useState<TaskDraft>({
    title: '',
    targetId: target ?? null,
    priority: 'MEDIUM',
    estimatedMinutes: isTodayMode ? 25 : null,
    alarmEnabled: false,
    alarmDate: null,
    alarmTime: null,
    alarmTrackId: FOLLOW_DEFAULT_ALARM_TRACK_ID,
    alarmTrackName: FOLLOW_DEFAULT_ALARM_TRACK_NAME,
    alarmTrackUri: null,
  });
  const [workStartTime, setWorkStartTime] = useState<string | null>(null);
  const [owners, setOwners] = useState<{ id: string; title: string }[]>([]);
  const [globalDefaultSound, setGlobalDefaultSound] = useState({
    id: DEFAULT_SETTINGS.defaultAlarmTrackId,
    name: DEFAULT_SETTINGS.defaultAlarmTrackName,
    uri: DEFAULT_SETTINGS.defaultAlarmTrackUri,
  });
  const [alarmStatusWarning, setAlarmStatusWarning] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!id);

  // Picker modals
  const [datePickerKind, setDatePickerKind] = useState<'DEADLINE' | 'ALARM' | null>(null);
  const [timePickerKind, setTimePickerKind] = useState<'WORK' | 'DEADLINE' | 'ALARM' | null>(null);
  const [soundSheetOpen, setSoundSheetOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const unsubscribeWarning = subscribeTaskAlarmStatus((warning) => {
        if (alive) setAlarmStatusWarning(warning);
      });
      void (async () => {
        try {
          const [targetList, settings] = await Promise.all([
            taskService.targets(),
            settingsRepository.getSettings().catch(() => DEFAULT_SETTINGS),
          ]);
          if (alive) {
            setOwners(targetList);
            setGlobalDefaultSound({
              id: settings.defaultAlarmTrackId,
              name: settings.defaultAlarmTrackName,
              uri: settings.defaultAlarmTrackUri,
            });
          }
          if (id) {
            const item = (await taskService.list()).find((t) => t.id === id);
            if (!item) throw new Error('Tugas tidak ditemukan.');
            const hasActiveAlarm =
              Boolean(item.profile?.executionDate && item.profile?.executionTime) &&
              (item.profile?.alertMode === 'ALARM' || item.profile?.alertMode === 'BOTH');
            if (hasActiveAlarm) alarmCustomized.current = true;
            if (alive) {
              setDraft({
                title: item.title,
                description: item.description ?? '',
                targetId: item.owner,
                estimatedMinutes: item.estimate,
                dueDate: item.dueDate,
                deadlineTime: item.profile?.deadlineTime,
                priority: (item.priority as TaskDraft['priority']) ?? 'MEDIUM',
                alarmEnabled: hasActiveAlarm,
                alarmDate: hasActiveAlarm ? (item.profile?.executionDate ?? null) : null,
                alarmTime: hasActiveAlarm ? (item.profile?.executionTime ?? null) : null,
                alarmTrackId: item.profile?.alarmTrackId ?? FOLLOW_DEFAULT_ALARM_TRACK_ID,
                alarmTrackName: item.profile?.alarmTrackName ?? FOLLOW_DEFAULT_ALARM_TRACK_NAME,
                alarmTrackUri: item.profile?.alarmTrackUri ?? null,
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
        unsubscribeWarning();
      };
    }, [id])
  );

  const handleToggleAlarm = (nextEnabled: boolean) => {
    setError('');
    if (!nextEnabled) {
      setDraft((d) => ({ ...d, alarmEnabled: false }));
      return;
    }
    setDraft((d) => {
      if (d.alarmDate && d.alarmTime) {
        return { ...d, alarmEnabled: true };
      }
      const suggested = suggestInitialAlarm(d.dueDate, d.deadlineTime);
      return {
        ...d,
        alarmEnabled: true,
        alarmDate: suggested.date,
        alarmTime: suggested.time,
      };
    });
  };

  const alarmAfterDeadlineWarning = (() => {
    if (!draft.alarmEnabled || !draft.alarmDate || !draft.alarmTime || !draft.dueDate) return false;
    try {
      const alarmMs = Date.parse(localTimeToIso(draft.alarmDate, draft.alarmTime));
      const deadlineMs = Date.parse(localTimeToIso(draft.dueDate, draft.deadlineTime || '23:59'));
      return Number.isFinite(alarmMs) && Number.isFinite(deadlineMs) && alarmMs > deadlineMs;
    } catch {
      return false;
    }
  })();

  const soundSummaryLabel = isFollowingDefaultAlarmSound(draft.alarmTrackId)
    ? `Mengikuti default (${globalDefaultSound.name})`
    : draft.alarmTrackName || 'Audio khusus';

  const handleSelectAlarmSound = (value: SelectedAlarmSoundValue) => {
    setDraft((d) => ({
      ...d,
      alarmTrackId: value.trackId,
      alarmTrackName: value.trackName,
      alarmTrackUri: value.trackUri,
    }));
  };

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

      // Jika pengguna memilih jam pengerjaan hari ini, jadwalkan sesi pengerjaan dengan pengingat biasa
      if (isTodayMode && workStartTime) {
        const duration = draft.estimatedMinutes && draft.estimatedMinutes > 0 ? draft.estimatedMinutes : 60;
        const startMins = parseHHMMToMinutes(workStartTime);
        const endTotal = startMins + duration;
        const endDay = endTotal >= 1440 ? shiftDate(todayDate, 1) : todayDate;
        const endTime = minutesToHHMM(endTotal);
        const startMs = Date.parse(localTimeToIso(todayDate, workStartTime));
        const safeReminder =
          Number.isFinite(startMs) && startMs - 10 * 60_000 > Date.now()
            ? 10
            : Number.isFinite(startMs) && startMs > Date.now()
              ? 0
              : null;
        await taskService.schedule(taskId, todayDate, workStartTime, endDay, endTime, safeReminder);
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
            visible={datePickerKind !== null}
            value={datePickerKind === 'ALARM' ? draft.alarmDate : draft.dueDate}
            title={datePickerKind === 'ALARM' ? 'Tanggal alarm' : 'Tanggal tenggat'}
            allowClear={datePickerKind !== 'ALARM'}
            onClose={() => setDatePickerKind(null)}
            onSelect={(nextDate) => {
              if (datePickerKind === 'ALARM') {
                if (!nextDate) return;
                alarmCustomized.current = true;
                setDraft((d) => ({ ...d, alarmDate: nextDate }));
              } else {
                setDraft((d) => ({
                  ...d,
                  dueDate: nextDate,
                  deadlineTime: nextDate ? d.deadlineTime : null,
                }));
              }
            }}
          />

          <VisualTimePickerSheet
            visible={timePickerKind !== null}
            value={
              timePickerKind === 'WORK'
                ? workStartTime
                : timePickerKind === 'ALARM'
                  ? draft.alarmTime
                  : draft.deadlineTime
            }
            title={
              timePickerKind === 'WORK'
                ? 'Jam mulai pengerjaan'
                : timePickerKind === 'ALARM'
                  ? 'Jam alarm'
                  : 'Jam tenggat'
            }
            allowClear={timePickerKind !== 'ALARM'}
            onClose={() => setTimePickerKind(null)}
            onSelect={(nextTime) => {
              if (timePickerKind === 'WORK') {
                setWorkStartTime(nextTime);
              } else if (timePickerKind === 'ALARM') {
                if (!nextTime) return;
                alarmCustomized.current = true;
                setDraft((d) => ({ ...d, alarmTime: nextTime }));
              } else if (timePickerKind === 'DEADLINE') {
                setDraft((d) => ({
                  ...d,
                  dueDate: nextTime && !d.dueDate ? formatLocalDate() : d.dueDate,
                  deadlineTime: nextTime,
                }));
              }
            }}
          />

          <AlarmSoundPickerSheet
            visible={soundSheetOpen}
            mode="task"
            selectedTrackId={draft.alarmTrackId ?? FOLLOW_DEFAULT_ALARM_TRACK_ID}
            selectedTrackName={draft.alarmTrackName ?? FOLLOW_DEFAULT_ALARM_TRACK_NAME}
            selectedTrackUri={draft.alarmTrackUri ?? null}
            globalDefault={globalDefaultSound}
            onClose={() => setSoundSheetOpen(false)}
            onSelect={handleSelectAlarmSound}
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
      {draft.alarmEnabled && alarmStatusWarning ? (
        <Banner variant="info" message={alarmStatusWarning} />
      ) : null}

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

      {/* Card 2: Waktu, Durasi & Alarm Utama (Progressive Disclosure) */}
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
            onPress={() => setDatePickerKind('DEADLINE')}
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

        <View style={styles.hairline} />

        {/* Main Alarm Toggle (Progressive Disclosure) */}
        <View style={styles.alarmToggleRow}>
          <View style={[styles.iconBadge, { backgroundColor: draft.alarmEnabled ? c.goldSoft : c.paper }]}>
            <BellRing size={14} color={draft.alarmEnabled ? c.goldInk : c.muted} />
          </View>
          <View style={styles.alarmToggleCopy}>
            <AppText variant="titleSmall" color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
              Aktifkan Alarm
            </AppText>
            <AppText variant="bodySmall" color={c.muted}>
              Satu alarm utama opsional, berbunyi maks. 2 menit
            </AppText>
          </View>
          <AppSwitch
            accessibilityLabel="Aktifkan Alarm"
            disabled={busy}
            value={Boolean(draft.alarmEnabled)}
            onValueChange={handleToggleAlarm}
            trackColor={{ false: c.line, true: c.ink }}
            thumbColor={c.card}
          />
        </View>

        {draft.alarmEnabled && (
          <View style={styles.alarmExpandedBox}>
            <View style={[styles.bentoRow, largeText && styles.bentoStack]}>
              <Pressable
                onPress={() => setDatePickerKind('ALARM')}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Pilih tanggal alarm"
                style={({ pressed }) => [
                  styles.pickerTile,
                  draft.alarmDate && styles.pickerTileFilled,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.pickerTileTop}>
                  <View style={[styles.iconBadge, { backgroundColor: c.goldSoft }]}>
                    <CalendarDays size={14} color={c.goldInk} />
                  </View>
                  <ChevronRight size={14} color={c.muted} />
                </View>
                <AppText variant="labelSmall" color={c.muted}>
                  Tanggal alarm
                </AppText>
                <AppText variant="titleSmall" style={styles.pickerValue} numberOfLines={1}>
                  {draft.alarmDate ? formatIndonesianDateShort(draft.alarmDate) : 'Pilih tanggal'}
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => setTimePickerKind('ALARM')}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Pilih jam alarm"
                style={({ pressed }) => [
                  styles.pickerTile,
                  draft.alarmTime && styles.pickerTileFilled,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.pickerTileTop}>
                  <View style={[styles.iconBadge, { backgroundColor: c.goldSoft }]}>
                    <Clock size={14} color={c.goldInk} />
                  </View>
                  <ChevronRight size={14} color={c.muted} />
                </View>
                <AppText variant="labelSmall" color={c.muted}>
                  Jam alarm
                </AppText>
                <AppText variant="titleSmall" tabularNums style={styles.pickerValue} numberOfLines={1}>
                  {draft.alarmTime ?? 'Pilih jam'}
                </AppText>
              </Pressable>
            </View>

            {/* Baris ringkas Suara Alarm tepat di bawah tanggal & jam alarm */}
            <Pressable
              onPress={() => setSoundSheetOpen(true)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Pilih suara alarm"
              style={({ pressed }) => [styles.soundRow, pressed && styles.pressed]}
            >
              <View style={[styles.iconBadge, { backgroundColor: c.sky }]}>
                <Volume2 size={14} color={c.skyInk} />
              </View>
              <View style={styles.soundRowCopy}>
                <AppText variant="labelSmall" color={c.muted}>
                  Suara Alarm
                </AppText>
                <AppText
                  variant="labelLarge"
                  color={c.ink}
                  numberOfLines={1}
                  style={{ fontFamily: fontFamily.semibold }}
                >
                  {soundSummaryLabel}
                </AppText>
              </View>
              <ChevronRight size={16} color={c.muted} />
            </Pressable>

            {alarmAfterDeadlineWarning && (
              <View style={styles.softWarnStrip}>
                <AlertTriangle size={14} color={c.goldInk} />
                <AppText variant="bodySmall" color={c.goldInk} style={{ flex: 1 }}>
                  Jadwal alarm berada setelah tenggat tugas. Pastikan memang sesuai kebutuhanmu.
                </AppText>
              </View>
            )}
          </View>
        )}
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
  alarmToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alarmToggleCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  alarmExpandedBox: {
    gap: space[2],
    paddingTop: space[1],
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 54,
  },
  soundRowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  softWarnStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: c.goldSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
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
  footerCta: {
    paddingTop: space[1],
    paddingBottom: space[4],
  },
  pressed: {
    opacity: 0.72,
  },
});
