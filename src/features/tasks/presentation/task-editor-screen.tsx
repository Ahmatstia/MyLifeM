import { settingsRepository } from '@/features/settings/data/repositories/settings.repository.impl';
import { DEFAULT_SETTINGS } from '@/features/settings/domain/entities/settings.entity';
import {
  subscribeTaskAlarmStatus,
} from '@/features/task-manager/data/services/task-alarm-notification.service';
import {
  FOLLOW_DEFAULT_ALARM_TRACK_ID,
  FOLLOW_DEFAULT_ALARM_TRACK_NAME,
  isFollowingDefaultAlarmSound,
} from '@/features/task-manager/domain/alarm-sound';
import { AppText, Banner, Button, FormScreenHeader, Screen } from '@/shared/ui';
import { AppSwitch } from '@/shared/ui/app-switch';
import {
  VisualDatePickerSheet,
  VisualTimePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { backOrHome } from '@/shared/utils/back-or-home';
import { formatLocalDate, localTimeToIso, shiftDate } from '@/shared/utils/local-date';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from './components/botanical-tokens';
import { useCategories } from '@/features/categories/presentation/hooks/use-categories';
import { CategoryManagerModal } from '@/features/categories/presentation/components/category-manager-modal';
import { getCategoryTone } from '@/features/categories/domain/category-palette';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { taskService, type TaskDraft } from '../data/task.service';
import {
  AlarmSoundPickerSheet,
  type SelectedAlarmSoundValue,
} from './components/alarm-sound-picker-sheet';

const PRIORITY_OPTIONS: {
  value: NonNullable<TaskDraft['priority']>;
  label: string;
  accent: string;
  bg: string;
}[] = [
  { value: 'LOW', label: 'Santai', accent: botanical.petrol, bg: botanical.tealSoft },
  { value: 'MEDIUM', label: 'Utama', accent: botanical.petrol, bg: botanical.citron },
  { value: 'HIGH', label: 'Penting', accent: botanical.petrol, bg: botanical.peach },
  { value: 'URGENT', label: 'Mendesak', accent: botanical.ivory, bg: botanical.coral },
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

function suggestInitialAlarm(
  dueDate?: string | null,
  deadlineTime?: string | null,
  todayWorkStart?: string | null
): { date: string; time: string } {
  const now = new Date();
  const todayStr = formatLocalDate(now);
  if (todayWorkStart) {
    const workMs = Date.parse(localTimeToIso(todayStr, todayWorkStart));
    if (Number.isFinite(workMs) && workMs > now.getTime() + 60_000) {
      return { date: todayStr, time: todayWorkStart };
    }
  }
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
  const { id, today, target, prefillTitle, prefillNotes } = useLocalSearchParams<{
    id?: string;
    today?: string;
    target?: string;
    prefillTitle?: string;
    prefillNotes?: string;
  }>();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;
  const { categories = [] } = useCategories();
  const isTodayMode = today === '1' && !id;
  const [initialEditItem] = useState(() => (id ? taskService.getSnapshotSync?.(id)?.task ?? null : null));
  const saving = useRef(false);
  const alarmCustomized = useRef(
    Boolean(
      initialEditItem?.profile?.executionDate &&
        initialEditItem?.profile?.executionTime &&
        (initialEditItem?.profile?.alertMode === 'ALARM' || initialEditItem?.profile?.alertMode === 'BOTH')
    )
  );
  const loadedIdRef = useRef<string | null>(initialEditItem ? id ?? null : null);
  const createdTaskIdRef = useRef<string | null>(null);

  const [draft, setDraft] = useState<TaskDraft>(() => {
    if (initialEditItem) {
      const hasActiveAlarm =
        Boolean(initialEditItem.profile?.executionDate && initialEditItem.profile?.executionTime) &&
        (initialEditItem.profile?.alertMode === 'ALARM' || initialEditItem.profile?.alertMode === 'BOTH');
      return {
        title: initialEditItem.title,
        description: initialEditItem.description ?? '',
        targetId: initialEditItem.owner,
        categoryId: initialEditItem.categoryId ?? null,
        estimatedMinutes: initialEditItem.estimate,
        dueDate: initialEditItem.dueDate,
        deadlineTime: initialEditItem.profile?.deadlineTime,
        priority: (initialEditItem.priority as TaskDraft['priority']) ?? 'MEDIUM',
        alarmEnabled: hasActiveAlarm,
        alarmDate: hasActiveAlarm ? (initialEditItem.profile?.executionDate ?? null) : null,
        alarmTime: hasActiveAlarm ? (initialEditItem.profile?.executionTime ?? null) : null,
        alarmTrackId: initialEditItem.profile?.alarmTrackId ?? FOLLOW_DEFAULT_ALARM_TRACK_ID,
        alarmTrackName: initialEditItem.profile?.alarmTrackName ?? FOLLOW_DEFAULT_ALARM_TRACK_NAME,
        alarmTrackUri: initialEditItem.profile?.alarmTrackUri ?? null,
      };
    }
    return {
      title: typeof prefillTitle === 'string' ? prefillTitle : '',
      description: typeof prefillNotes === 'string' ? prefillNotes : '',
      targetId: target ?? null,
      categoryId: null,
      priority: 'MEDIUM',
      estimatedMinutes: isTodayMode ? 25 : null,
      alarmEnabled: false,
      alarmDate: null,
      alarmTime: null,
      alarmTrackId: FOLLOW_DEFAULT_ALARM_TRACK_ID,
      alarmTrackName: FOLLOW_DEFAULT_ALARM_TRACK_NAME,
      alarmTrackUri: null,
    };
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

  const [datePickerKind, setDatePickerKind] = useState<'DEADLINE' | 'ALARM' | null>(null);
  const [timePickerKind, setTimePickerKind] = useState<'WORK' | 'DEADLINE' | 'ALARM' | null>(null);
  const [soundSheetOpen, setSoundSheetOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const unsubscribeWarning = subscribeTaskAlarmStatus((warning) => {
        if (alive) setAlarmStatusWarning(warning);
      });
      void (async () => {
        try {
          const [settings, existingItem] = await Promise.all([
            settingsRepository.getSettings().catch(() => DEFAULT_SETTINGS),
            id ? taskService.list().then((all) => all.find((t) => t.id === id) ?? null) : Promise.resolve(null),
          ]);
          const targetList = await taskService.targets(existingItem?.owner ?? target ?? null);
          if (alive) {
            setOwners(targetList);
            setGlobalDefaultSound({
              id: settings.defaultAlarmTrackId,
              name: settings.defaultAlarmTrackName,
              uri: settings.defaultAlarmTrackUri,
            });
          }
          if (id) {
            if (!existingItem) throw new Error('Tugas tidak ditemukan.');
            if (loadedIdRef.current !== id) {
              loadedIdRef.current = id;
              const hasActiveAlarm =
                Boolean(existingItem.profile?.executionDate && existingItem.profile?.executionTime) &&
                (existingItem.profile?.alertMode === 'ALARM' || existingItem.profile?.alertMode === 'BOTH');
              if (hasActiveAlarm) alarmCustomized.current = true;
              if (alive) {
                setDraft({
                  title: existingItem.title,
                  description: existingItem.description ?? '',
                  targetId: existingItem.owner,
                  categoryId: existingItem.categoryId ?? null,
                  estimatedMinutes: existingItem.estimate,
                  dueDate: existingItem.dueDate,
                  deadlineTime: existingItem.profile?.deadlineTime,
                  priority: (existingItem.priority as TaskDraft['priority']) ?? 'MEDIUM',
                  alarmEnabled: hasActiveAlarm,
                  alarmDate: hasActiveAlarm ? (existingItem.profile?.executionDate ?? null) : null,
                  alarmTime: hasActiveAlarm ? (existingItem.profile?.executionTime ?? null) : null,
                  alarmTrackId: existingItem.profile?.alarmTrackId ?? FOLLOW_DEFAULT_ALARM_TRACK_ID,
                  alarmTrackName: existingItem.profile?.alarmTrackName ?? FOLLOW_DEFAULT_ALARM_TRACK_NAME,
                  alarmTrackUri: existingItem.profile?.alarmTrackUri ?? null,
                });
              }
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
    }, [id, target])
  );

  const handleToggleAlarm = (nextEnabled: boolean) => {
    setError('');
    if (!nextEnabled) {
      setDraft((d) => ({ ...d, alarmEnabled: false }));
      return;
    }
    setDraft((d) => {
      if (d.alarmDate && d.alarmTime) {
        const existingMs = Date.parse(localTimeToIso(d.alarmDate, d.alarmTime));
        if (Number.isFinite(existingMs) && existingMs > Date.now()) {
          return { ...d, alarmEnabled: true };
        }
      }
      const suggested = suggestInitialAlarm(
        d.dueDate,
        d.deadlineTime,
        isTodayMode ? workStartTime : null
      );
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
      const targetEditId = id ?? createdTaskIdRef.current;
      const taskId = targetEditId
        ? (await taskService.update(targetEditId, draft), targetEditId)
        : await taskService.create(draft, isTodayMode ? todayDate : undefined);
      if (!id) createdTaskIdRef.current = taskId;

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

      if (isTodayMode || id) {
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
                const todayStr = formatLocalDate();
                const candidateTodayMs = Date.parse(localTimeToIso(todayStr, nextTime));
                const resolvedAlarmDate = isTodayMode
                  ? Number.isFinite(candidateTodayMs) && candidateTodayMs <= Date.now()
                    ? shiftDate(todayStr, 1)
                    : todayStr
                  : (draft.alarmDate ?? todayStr);
                setDraft((d) => ({
                  ...d,
                  alarmDate: resolvedAlarmDate,
                  alarmTime: nextTime,
                }));
              } else if (timePickerKind === 'DEADLINE') {
                setDraft((d) => ({
                  ...d,
                  dueDate: isTodayMode
                    ? nextTime
                      ? formatLocalDate()
                      : null
                    : nextTime && !d.dueDate
                      ? formatLocalDate()
                      : d.dueDate,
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

          <CategoryManagerModal
            visible={categoryModalOpen}
            onClose={() => setCategoryModalOpen(false)}
            onSelectCategory={(catId) => {
              setDraft((d) => ({ ...d, categoryId: catId }));
              setCategoryModalOpen(false);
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
      {draft.alarmEnabled && alarmStatusWarning ? (
        <Banner variant="info" message={alarmStatusWarning} />
      ) : null}

      {/* Card 1: Detail Utama */}
      <View style={styles.card}>
        <View style={styles.cardEyebrowRow}>
          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            {isTodayMode ? 'Rencana hari ini' : 'Detail utama'}
          </AppText>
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
          placeholder="Tambahkan catatan"
          placeholderTextColor={c.muted}
          editable={!busy}
          multiline
          style={styles.notesInput}
        />
      </View>

      {/* Card 2: Waktu, Durasi & Alarm Utama */}
      <View style={styles.card}>
        <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
          Waktu & durasi
        </AppText>

        {isTodayMode ? (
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
              <AppText variant="labelSmall" color={c.muted}>
                Jam kerjakan
              </AppText>
              <AppText
                variant="titleMedium"
                tabularNums
                color={workStartTime ? c.ink : c.muted}
                style={styles.pickerValue}
                numberOfLines={1}
              >
                {workStartTime ?? 'Pilih jam'}
              </AppText>
            </Pressable>

            <View style={[styles.pickerTile, draft.estimatedMinutes != null && styles.pickerTileFilled]}>
              <AppText variant="labelSmall" color={c.muted}>
                Estimasi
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
        ) : (
          <View style={styles.fieldBlock}>
            <AppText variant="labelMedium" color={c.muted}>
              Estimasi durasi (opsional)
            </AppText>
            <View style={styles.durationStandaloneBox}>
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

        {/* Tenggat */}
        {isTodayMode ? (
          <Pressable
            onPress={() => setTimePickerKind('DEADLINE')}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Pilih jam tenggat hari ini"
            style={({ pressed }) => [
              styles.soundRow,
              draft.deadlineTime && styles.pickerTileFilled,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.soundRowCopy}>
              <AppText variant="labelSmall" color={c.muted}>
                Jam tenggat hari ini (opsional)
              </AppText>
              <AppText
                variant="titleSmall"
                tabularNums
                color={draft.deadlineTime ? c.ink : c.muted}
                style={styles.pickerValue}
              >
                {draft.deadlineTime ?? 'Tanpa batas jam'}
              </AppText>
            </View>
            <AppText variant="labelMedium" color={c.muted} style={{ fontFamily: fontFamily.semibold }}>
              {draft.deadlineTime ? 'Ubah' : 'Atur'}
            </AppText>
          </Pressable>
        ) : (
          <>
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
                <AppText variant="labelSmall" color={c.muted}>
                  Tanggal
                </AppText>
                <AppText
                  variant="titleSmall"
                  color={draft.dueDate ? c.ink : c.muted}
                  style={styles.pickerValue}
                  numberOfLines={1}
                >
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
                <AppText variant="labelSmall" color={c.muted}>
                  Jam tenggat
                </AppText>
                <AppText
                  variant="titleSmall"
                  tabularNums
                  color={draft.deadlineTime ? c.ink : c.muted}
                  style={styles.pickerValue}
                  numberOfLines={1}
                >
                  {draft.deadlineTime ?? 'Pilih jam'}
                </AppText>
              </Pressable>
            </View>
          </>
        )}

        <View style={styles.hairline} />

        {/* Alarm Utama */}
        <View style={styles.alarmToggleRow}>
          <View style={styles.alarmToggleCopy}>
            <AppText variant="titleSmall" color={botanical.ink} style={{ fontFamily: botanicalFont.bold }}>
              Aktifkan Alarm
            </AppText>
          </View>
          <AppSwitch
            accessibilityLabel="Aktifkan Alarm"
            disabled={busy}
            value={Boolean(draft.alarmEnabled)}
            onValueChange={handleToggleAlarm}
          />
        </View>

        {draft.alarmEnabled && (
          <View style={styles.alarmExpandedBox}>
            {isTodayMode ? (
              <Pressable
                onPress={() => setTimePickerKind('ALARM')}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Pilih jam alarm"
                style={({ pressed }) => [
                  styles.soundRow,
                  draft.alarmTime && styles.pickerTileFilled,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.soundRowCopy}>
                  <AppText variant="labelSmall" color={c.muted}>
                    Jam alarm · {draft.alarmDate && draft.alarmDate !== formatLocalDate() ? formatIndonesianDateShort(draft.alarmDate) : 'Hari ini'}
                  </AppText>
                  <AppText
                    variant="titleSmall"
                    tabularNums
                    color={draft.alarmTime ? c.ink : c.muted}
                    style={styles.pickerValue}
                  >
                    {draft.alarmTime ?? 'Pilih jam'}
                  </AppText>
                </View>
                <AppText variant="labelMedium" color={c.muted} style={{ fontFamily: fontFamily.semibold }}>
                  Ubah
                </AppText>
              </Pressable>
            ) : (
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
                  <AppText variant="labelSmall" color={c.muted}>
                    Tanggal alarm
                  </AppText>
                  <AppText
                    variant="titleSmall"
                    color={draft.alarmDate ? c.ink : c.muted}
                    style={styles.pickerValue}
                    numberOfLines={1}
                  >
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
                  <AppText variant="labelSmall" color={c.muted}>
                    Jam alarm
                  </AppText>
                  <AppText
                    variant="titleSmall"
                    tabularNums
                    color={draft.alarmTime ? c.ink : c.muted}
                    style={styles.pickerValue}
                    numberOfLines={1}
                  >
                    {draft.alarmTime ?? 'Pilih jam'}
                  </AppText>
                </Pressable>
              </View>
            )}

            <Pressable
              onPress={() => setSoundSheetOpen(true)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Pilih suara alarm"
              style={({ pressed }) => [styles.soundRow, pressed && styles.pressed]}
            >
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
              <AppText variant="labelMedium" color={c.muted} style={{ fontFamily: fontFamily.semibold }}>
                Ubah
              </AppText>
            </Pressable>

            {alarmAfterDeadlineWarning && (
              <View style={styles.softWarnStrip}>
                <AppText variant="bodySmall" color={c.goldInk}>
                  Jadwal alarm berada setelah tenggat tugas. Pastikan memang sesuai kebutuhanmu.
                </AppText>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Card 3: Prioritas, Kategori & Target */}
      <View style={styles.card}>
        <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
          Prioritas, kategori & target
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
                  active && { backgroundColor: opt.bg, borderColor: opt.accent },
                ]}
              >
                <AppText
                  variant="labelMedium"
                  color={active ? opt.accent : c.ink}
                  style={active ? { fontFamily: fontFamily.semibold } : undefined}
                >
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Master Kategori (opsional) */}
        <View style={styles.fieldBlock}>
          <View style={styles.categoryHeaderRow}>
            <AppText variant="labelMedium" color={botanical.muted}>
              Kategori (opsional)
            </AppText>
            <Pressable
              disabled={busy}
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
          <View style={styles.categoryWrap}>
            <Pressable
              disabled={busy}
              onPress={() => setDraft((d) => ({ ...d, categoryId: null }))}
              accessibilityRole="button"
              accessibilityState={{ selected: !draft.categoryId }}
              style={[styles.categoryChip, !draft.categoryId && styles.choiceChipActive]}
            >
              <AppText
                variant="labelMedium"
                color={!draft.categoryId ? botanical.citron : botanical.ink}
                style={{ fontFamily: !draft.categoryId ? botanicalFont.extrabold : botanicalFont.bold }}
              >
                Umum
              </AppText>
            </Pressable>
            {categories.map((cat) => {
              const active = draft.categoryId === cat.id;
              const tone = getCategoryTone(cat.name);
              return (
                <Pressable
                  key={cat.id}
                  disabled={busy}
                  onPress={() => setDraft((d) => ({ ...d, categoryId: cat.id }))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.categoryChip,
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
            })}
          </View>
        </View>

        {owners.length > 0 && (
          <View style={styles.fieldBlock}>
            <AppText variant="labelMedium" color={c.muted}>
              Hubungkan ke Target
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.targetScrollView}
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
          variant="accent"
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
    backgroundColor: botanical.ivory,
  },
  card: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 26,
    padding: 18,
    gap: space[3],
  },
  cardEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  eyebrow: {
    letterSpacing: 0.5,
    fontFamily: botanicalFont.bold,
  },
  todayChip: {
    backgroundColor: botanical.citron,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  heroTitleInput: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 21,
    lineHeight: 27,
    color: botanical.ink,
    paddingVertical: 2,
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
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
    minHeight: 58,
    justifyContent: 'center',
  },
  pickerTileFilled: {
    borderColor: botanical.teal,
    backgroundColor: botanical.tealSoft,
  },
  pickerValue: {
    fontFamily: botanicalFont.displayExtraBold,
  },
  durationInputRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  durationTileInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 17,
    lineHeight: 22,
    color: botanical.petrol,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  durationStandaloneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  durationStandaloneInput: {
    flex: 1,
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ink,
    paddingVertical: 8,
  },
  alarmToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  alarmToggleCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  alarmExpandedBox: {
    gap: space[2],
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 54,
  },
  soundRowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  softWarnStrip: {
    backgroundColor: botanical.peachSoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  fieldBlock: {
    gap: space[2],
  },
  choiceChipActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  priorityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  priorityPill: {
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
  targetScrollView: {
    flexGrow: 0,
    flexShrink: 0,
  },
  categoryHeaderRow: {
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
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  targetChip: {
    height: 40,
    maxWidth: 200,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  footerCta: {
    paddingTop: space[1],
    paddingBottom: space[4],
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
