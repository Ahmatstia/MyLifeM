import { NotificationButton } from '@/shared/notifications/notification-button';
import React, { useState, useEffect } from 'react';
import {
  Alert,
  useWindowDimensions,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { IdeaNotesWidget } from '@/features/notes/presentation/components/idea-notes-widget';
import { taskService } from '@/features/tasks/data/task.service';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Check,
  ChevronRight,
  ListChecks,
  Pause,
  Play,
  Plus,
  SkipForward,
} from 'lucide-react-native';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import {
  AppBottomSheet,
  AppText,
  Banner,
  Button,
  Screen,
} from '@/shared/ui';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { useOpenAddFromParam } from '@/shared/hooks/use-open-add-from-param';
import { useAgenda } from '@/features/agenda/presentation/hooks/use-agenda';
import { HabitTrackerCard } from '@/features/habits/presentation/components/habit-tracker-card';
import { useHabits } from '@/features/habits/presentation/hooks/use-habits';
import { PrayerTimesWidget } from '@/features/prayer-times/presentation/components/prayer-times-widget';
import { usePrayerTimes } from '@/features/prayer-times/presentation/hooks/use-prayer-times';
import { shiftDate, formatLocalDate, isTimeOnly, localDayBounds, localTimeToIso } from '@/shared/utils/local-date';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { animateLayout } from '@/shared/ui/motion';
import { hapticLight, hapticSelection } from '@/shared/utils/haptics';
import { AddPriorityModal } from '../components/add-priority-modal';
import { FocusHeroDial } from '../components/focus-hero-dial';
import { SessionReflectionModal } from '../components/session-reflection-modal';
import { useFocusTimer } from '../hooks/use-focus-timer';
import { useTodayFocus } from '../hooks/use-today-focus';

const QUICK_START_TIMES = ['08:00', '10:00', '13:00', '15:00', '19:00', '20:00'] as const;
const QUICK_DURATIONS = [
  { label: '30m', minutes: 30 },
  { label: '1 jam', minutes: 60 },
  { label: '1,5 jam', minutes: 90 },
  { label: '2 jam', minutes: 120 },
] as const;

function getLocalZoneLabel(): string {
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  if (offsetHours === 7) return 'WIB';
  if (offsetHours === 8) return 'WITA';
  if (offsetHours === 9) return 'WIT';
  return '';
}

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

function formatDateToHHMM(iso: string): { label: string; minutes: number } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { label: '--:--', minutes: 0 };
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { label: `${hh}:${mm}`, minutes: d.getHours() * 60 + d.getMinutes() };
}

function defaultNextHourHHMM(): string {
  const d = new Date();
  if (d.getHours() >= 23) {
    return d.getMinutes() < 30 ? '23:30' : '23:45';
  }
  const nextHour = d.getHours() + 1;
  return `${String(nextHour).padStart(2, '0')}:00`;
}

interface ScheduleDraft {
  taskId: string;
  taskTitle: string;
  blockId?: string;
  startTime: string;
  durationMinutes: number;
}

export const TodayFocusScreen: React.FC = () => {
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;
  const {
    focusItems,
    todayDate,
    completedMinutes,
    availableTasks,
    isLoading,
    error,
    refresh,
    toggleTask,
    addQuickTask,
    addTaskToToday,
    removeFromToday,
  } = useTodayFocus();

  const {
    events: rawEvents = [],
    weeklyOccurrences = [],
    refresh: refreshAgenda,
    syncReminders,
    toggleEvent,
    toggleWeeklyOccurrence,
  } = useAgenda();

  const prayerSchedule = usePrayerTimes();
  const {
    habits,
    error: habitsError,
    addHabit,
    editHabit,
    removeHabit,
    toggleHabit,
  } = useHabits();
  const [planFilter, setPlanFilter] = useState<'ALL' | 'OPEN' | 'DONE'>('ALL');
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [scheduleDraft, setScheduleDraft] = useState<ScheduleDraft | null>(null);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [scheduleError, setScheduleError] = useState('');

  useOpenAddFromParam(() => router.push({ pathname: '/tasks/new', params: { today: '1' } }));
  const timer = useFocusTimer({ onSessionRecorded: refresh });
  const { focusTask: requestedTask } = useLocalSearchParams<{ focusTask?: string }>();

  useEffect(() => {
    if (!requestedTask) return;
    if (timer.hasSession) {
      router.setParams({ focusTask: undefined });
      return;
    }
    const chosen = focusItems.find((item) => item.taskId === requestedTask);
    if (chosen) {
      timer.setActiveTask(chosen.task);
      router.setParams({ focusTask: undefined });
      router.push({
        pathname: '/focus',
        params: { taskId: chosen.task.id, taskTitle: chosen.task.title },
      });
    }
  }, [requestedTask, focusItems, timer]);

  // Peta blok waktu (jam pengerjaan) yang sudah dijadwalkan untuk tugas hari ini
  const focusTaskIds = new Set(focusItems.map((item) => item.taskId));
  const taskBlockByTaskId = new Map<string, (typeof rawEvents)[number]>();
  for (const ev of rawEvents) {
    if (ev.taskId && !ev.isAllDay && !taskBlockByTaskId.has(ev.taskId)) {
      taskBlockByTaskId.set(ev.taskId, ev);
    }
  }
  const standaloneEvents = rawEvents.filter(
    (event) => !event.taskId || !focusTaskIds.has(event.taskId)
  );

  const activeItems = focusItems.filter((item) => item.task.status !== 'CANCELLED');
  const completedCount = activeItems.filter((item) => item.isCompleted).length;
  const pending = activeItems.filter((item) => !item.isCompleted);
  const nextTask = pending[0]?.task;

  const activeOccurrences = weeklyOccurrences.filter((occ) => !occ.isCancelled);
  const totalCombinedCount = activeItems.length + standaloneEvents.length + activeOccurrences.length;
  const completedCombinedCount =
    completedCount +
    standaloneEvents.filter((e) => e.isCompleted).length +
    activeOccurrences.filter((o) => o.isCompleted).length;
  const pendingCombinedCount = Math.max(0, totalCombinedCount - completedCombinedCount);

  const picked = pending.find((item) => item.taskId === timer.activeTask?.id)?.task;
  const focusTask = timer.hasSession ? timer.activeTask : picked ?? nextTask;
  const followingTask =
    pending.length > 1
      ? pending[(pending.findIndex((item) => item.taskId === focusTask?.id) + 1) % pending.length].task
      : null;
  const emptyTitle = activeItems.length ? 'Semua tugas selesai' : 'Pilih tugas pertama';
  const focusTitle = focusTask?.title ?? (timer.hasSession ? 'Fokus mandiri' : emptyTitle);
  const estimate = pending.find((item) => item.taskId === focusTask?.id)?.task.estimatedMinutes;
  const hasEstimate = estimate !== undefined && Number.isFinite(estimate) && estimate > 0;
  const focusState = timer.reflection
    ? 'Sesi tercatat'
    : timer.isRunning
      ? 'Sesi berjalan'
      : timer.hasSession
        ? 'Sesi dijeda'
        : 'Fokus berikutnya';
  const focusAction = timer.hasSession ? 'Lihat sesi fokus' : focusTask ? 'Buka fokus' : 'Pilih tugas';

  const dateLabel = todayDate
    ? new Date(`${todayDate}T12:00:00`).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
      })
    : '';

  const heroStatusTone = timer.reflection
    ? { bg: botanical.teal, text: botanical.ivory }
    : timer.hasSession && !timer.isRunning
      ? { bg: botanical.peach, text: botanical.ink }
      : { bg: botanical.citron, text: botanical.ink };

  const dialMainLabel = timer.hasSession
    ? timer.formattedTime
    : String(hasEstimate ? estimate : 25);
  const dialSubLabel = timer.hasSession
    ? timer.isRunning
      ? 'fokus'
      : 'dijeda'
    : 'menit';
  const dialRatio = timer.hasSession
    ? timer.progressRatio > 0
      ? timer.progressRatio
      : 0.25
    : Math.min(1, (hasEstimate ? estimate : 25) / 60);

  const heroTitleSize = focusTitle.length > 22 ? 24 : focusTitle.length > 14 ? 28 : 34;

  const handleHeroPress = () => {
    if (!focusTask && !timer.hasSession) {
      setIsAddModalVisible(true);
      return;
    }
    const targetTask = timer.hasSession ? timer.activeTask : focusTask;
    if (!timer.hasSession && targetTask && timer.activeTask?.id !== targetTask.id) {
      timer.setActiveTask(targetTask);
    }
    router.push({
      pathname: '/focus',
      params: targetTask ? { taskId: targetTask.id, taskTitle: targetTask.title } : undefined,
    });
  };

  const handleSaveTaskTime = async () => {
    if (!scheduleDraft || scheduleBusy) return;
    const startTrim = scheduleDraft.startTime.trim();
    if (!isTimeOnly(startTrim)) {
      setScheduleError('Format jam mulai harus HH:mm, misalnya 14:00.');
      return;
    }
    setScheduleBusy(true);
    setScheduleError('');
    try {
      const day = todayDate || formatLocalDate();
      const startMins = parseHHMMToMinutes(startTrim);
      const endMinsTotal = startMins + scheduleDraft.durationMinutes;
      const crossesMidnight = endMinsTotal >= 1440;
      const endDay = crossesMidnight ? shiftDate(day, 1) : day;
      const endTime = minutesToHHMM(endMinsTotal);
      const startMs = Date.parse(localTimeToIso(day, startTrim));
      const safeReminder =
        Number.isFinite(startMs) && startMs - 10 * 60_000 > Date.now()
          ? 10
          : Number.isFinite(startMs) && startMs > Date.now()
            ? 0
            : null;

      await taskService.schedule(
        scheduleDraft.taskId,
        day,
        startTrim,
        endDay,
        endTime,
        safeReminder,
        scheduleDraft.blockId
      );
      await Promise.all([refresh(), refreshAgenda ? refreshAgenda() : Promise.resolve()]);
      setScheduleDraft(null);
    } catch (e) {
      setScheduleError(e instanceof Error ? e.message : 'Jam pengerjaan belum tersimpan.');
    } finally {
      setScheduleBusy(false);
    }
  };

  const handleDeleteTaskTime = async () => {
    if (!scheduleDraft?.blockId || scheduleBusy) return;
    setScheduleBusy(true);
    setScheduleError('');
    try {
      await taskService.deleteBlock(scheduleDraft.blockId);
      await Promise.all([refresh(), refreshAgenda ? refreshAgenda() : Promise.resolve()]);
      setScheduleDraft(null);
    } catch (e) {
      setScheduleError(e instanceof Error ? e.message : 'Jadwal belum dapat dihapus.');
    } finally {
      setScheduleBusy(false);
    }
  };

  const confirmRemoveFromToday = (dailyId: string, title: string) => {
    Alert.alert('Keluarkan dari Hari ini?', `"${title}" akan dihapus dari daftar fokus hari ini.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluarkan',
        style: 'destructive',
        onPress: () =>
          void (async () => {
            await removeFromToday(dailyId);
            await Promise.all([
              refreshAgenda ? refreshAgenda() : Promise.resolve(),
              syncReminders ? syncReminders(false) : Promise.resolve(),
            ]);
          })(),
      },
    ]);
  };

  const matchesFilter = (completed: boolean) =>
    planFilter === 'ALL' || (planFilter === 'DONE' ? completed : !completed);

  const tz = getLocalZoneLabel();
  const now = new Date();
  const nowMs = now.getTime();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const dayStartMs = todayDate ? localDayBounds(todayDate).start.getTime() : 0;

  type UnifiedTimelineEntry =
    | {
        kind: 'EVENT' | 'ROUTINE';
        key: string;
        sortOrder: number;
        timePrimary: string;
        timeZone?: string;
        title: string;
        subtitle?: string;
        isOngoing: boolean;
        isCompleted: boolean;
        onToggle: () => void;
        onOpen: () => void;
        onFocus: () => void;
      }
    | {
        kind: 'TASK';
        key: string;
        sortOrder: number;
        timePrimary: string;
        timeZone?: string;
        hasScheduledTime: boolean;
        blockId?: string;
        scheduledStart?: string;
        scheduledDuration: number;
        item: (typeof focusItems)[number];
        isOngoing: boolean;
        isCompleted: boolean;
        isCancelled: boolean;
      };

  const timelineEntries: UnifiedTimelineEntry[] = [];

  for (const ev of standaloneEvents) {
    if (!matchesFilter(ev.isCompleted)) continue;
    if (ev.isAllDay) {
      timelineEntries.push({
        kind: 'EVENT',
        key: `ev-${ev.id}`,
        sortOrder: -10,
        timePrimary: 'Harian',
        title: ev.title,
        isOngoing: false,
        isCompleted: ev.isCompleted,
        onToggle: () => toggleEvent(ev.id, ev.isCompleted),
        onOpen: () =>
          ev.taskId
            ? router.push({ pathname: '/tasks/[id]', params: { id: ev.taskId } })
            : router.push({ pathname: '/(tabs)/agenda', params: { date: todayDate } }),
        onFocus: () =>
          router.push({ pathname: '/focus', params: { taskTitle: ev.title } }),
      });
    } else {
      const start = formatDateToHHMM(ev.startTime);
      const startMs = Date.parse(ev.startTime);
      const endMs = ev.endTime ? Date.parse(ev.endTime) : startMs + 60 * 60_000;
      const startedBeforeToday = Number.isFinite(startMs) && dayStartMs > 0 && startMs < dayStartMs;
      const isOngoing =
        !ev.isCompleted &&
        Number.isFinite(startMs) &&
        Number.isFinite(endMs) &&
        nowMs >= startMs &&
        nowMs < endMs;
      timelineEntries.push({
        kind: 'EVENT',
        key: `ev-${ev.id}`,
        sortOrder: startedBeforeToday ? 0 : start.minutes,
        timePrimary: startedBeforeToday ? 'Lanjutan' : start.label,
        timeZone: startedBeforeToday ? undefined : tz || undefined,
        title: ev.title,
        isOngoing,
        isCompleted: ev.isCompleted,
        onToggle: () => toggleEvent(ev.id, ev.isCompleted),
        onOpen: () =>
          ev.taskId
            ? router.push({ pathname: '/tasks/[id]', params: { id: ev.taskId } })
            : router.push({ pathname: '/(tabs)/agenda', params: { date: todayDate } }),
        onFocus: () =>
          router.push({ pathname: '/focus', params: { taskTitle: ev.title } }),
      });
    }
  }

  for (const occ of activeOccurrences) {
    if (!matchesFilter(occ.isCompleted)) continue;
    const startMinutes = parseHHMMToMinutes(occ.schedule.startTime);
    const endMinutes = parseHHMMToMinutes(occ.schedule.endTime);
    const effectiveEnd = endMinutes > startMinutes ? endMinutes : startMinutes + 60;
    const isOngoing = !occ.isCompleted && nowMinutes >= startMinutes && nowMinutes < effectiveEnd;
    timelineEntries.push({
      kind: 'ROUTINE',
      key: `wk-${occ.schedule.id}`,
      sortOrder: startMinutes,
      timePrimary: occ.schedule.startTime,
      timeZone: tz || undefined,
      title: occ.schedule.title,
      isOngoing,
      isCompleted: occ.isCompleted,
      onToggle: () => toggleWeeklyOccurrence(occ.schedule.id, occ.isCompleted),
      onOpen: () => router.push({ pathname: '/(tabs)/agenda', params: { date: todayDate } }),
      onFocus: () =>
        router.push({ pathname: '/focus', params: { taskTitle: occ.schedule.title } }),
    });
  }

  focusItems.forEach((item, index) => {
    const isCancelled = item.task.status === 'CANCELLED';
    if (planFilter === 'OPEN' && (item.isCompleted || isCancelled)) return;
    if (planFilter === 'DONE' && !item.isCompleted) return;
    const isActive = timer.activeTask?.id === item.taskId;
    const block = taskBlockByTaskId.get(item.taskId);

    if (block) {
      const start = formatDateToHHMM(block.startTime);
      const startMs = Date.parse(block.startTime);
      const endMs = block.endTime
        ? Date.parse(block.endTime)
        : startMs + (item.task.estimatedMinutes || 60) * 60_000;
      const startedBeforeToday = Number.isFinite(startMs) && dayStartMs > 0 && startMs < dayStartMs;
      const durationMins =
        Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
          ? Math.round((endMs - startMs) / 60_000)
          : item.task.estimatedMinutes || 60;
      const isOngoing =
        !item.isCompleted &&
        !isCancelled &&
        ((isActive && timer.isRunning) ||
          (Number.isFinite(startMs) && Number.isFinite(endMs) && nowMs >= startMs && nowMs < endMs));

      timelineEntries.push({
        kind: 'TASK',
        key: `task-${item.id}`,
        sortOrder: startedBeforeToday ? 0 : start.minutes,
        timePrimary: startedBeforeToday ? 'Lanjutan' : start.label,
        timeZone: startedBeforeToday ? undefined : tz || undefined,
        hasScheduledTime: true,
        blockId: block.id,
        scheduledStart: start.label,
        scheduledDuration: Math.max(15, durationMins),
        item,
        isOngoing,
        isCompleted: item.isCompleted,
        isCancelled,
      });
    } else {
      const isOngoing = !item.isCompleted && !isCancelled && isActive && timer.isRunning;
      timelineEntries.push({
        kind: 'TASK',
        key: `task-${item.id}`,
        sortOrder: 2000 + index,
        timePrimary: '+ Jam',
        hasScheduledTime: false,
        scheduledDuration:
          item.task.estimatedMinutes && item.task.estimatedMinutes > 0
            ? item.task.estimatedMinutes
            : 60,
        item,
        isOngoing,
        isCompleted: item.isCompleted,
        isCancelled,
      });
    }
  });

  timelineEntries.sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <Screen
      scrollable
      insideTabs
      style={styles.screenBg}
      overlay={
        <>
          <AddPriorityModal
            visible={isAddModalVisible}
            availableTasks={availableTasks}
            currentCount={focusItems.length}
            selectedTaskIds={focusItems.map((i) => i.taskId)}
            onClose={() => setIsAddModalVisible(false)}
            onAddQuickTask={addQuickTask}
            onSelectExistingTask={addTaskToToday}
          />

          <AppBottomSheet
            visible={Boolean(scheduleDraft)}
            onClose={() => {
              if (!scheduleBusy) {
                setScheduleDraft(null);
                setScheduleError('');
              }
            }}
            title="Atur jam pengerjaan"
            subtitle={scheduleDraft?.taskTitle}
          >
            {scheduleDraft && (
              <View style={styles.scheduleSheetContent}>
                {scheduleError ? <Banner variant="error" message={scheduleError} /> : null}

                <View style={styles.sheetFieldGroup}>
                  <AppText variant="labelMedium" color={c.muted}>
                    Mulai jam berapa?
                  </AppText>
                  <View style={styles.presetChipsRow}>
                    {QUICK_START_TIMES.map((preset) => {
                      const active = scheduleDraft.startTime === preset;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() => setScheduleDraft({ ...scheduleDraft, startTime: preset })}
                          accessibilityRole="button"
                          style={[styles.presetChip, active && styles.presetChipActive]}
                        >
                          <AppText
                            variant="labelMedium"
                            tabularNums
                            color={active ? botanical.ivory : botanical.ink}
                            style={active ? { fontFamily: fontFamily.semibold } : undefined}
                          >
                            {preset}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                  <TextInput
                    accessibilityLabel="Jam mulai pengerjaan format HH:mm"
                    value={scheduleDraft.startTime}
                    onChangeText={(val) => setScheduleDraft({ ...scheduleDraft, startTime: val })}
                    placeholder="14:00"
                    placeholderTextColor={c.muted}
                    style={formInputBase}
                  />
                </View>

                <View style={styles.sheetFieldGroup}>
                  <AppText variant="labelMedium" color={c.muted}>
                    Durasi pengerjaan
                  </AppText>
                  <View style={styles.presetChipsRow}>
                    {QUICK_DURATIONS.map((opt) => {
                      const active = scheduleDraft.durationMinutes === opt.minutes;
                      return (
                        <Pressable
                          key={opt.minutes}
                          onPress={() =>
                            setScheduleDraft({ ...scheduleDraft, durationMinutes: opt.minutes })
                          }
                          accessibilityRole="button"
                          style={[styles.presetChip, active && styles.presetChipActive]}
                        >
                          <AppText
                            variant="labelMedium"
                            color={active ? botanical.ivory : botanical.ink}
                            style={active ? { fontFamily: fontFamily.semibold } : undefined}
                          >
                            {opt.label}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.sheetActions}>
                  <Button
                    title={scheduleBusy ? 'Menyimpan…' : 'Simpan jam pengerjaan'}
                    disabled={scheduleBusy}
                    onPress={() => void handleSaveTaskTime()}
                  />
                  {scheduleDraft.blockId && (
                    <Button
                      title="Hapus jam"
                      variant="text"
                      disabled={scheduleBusy}
                      onPress={() => void handleDeleteTaskTime()}
                    />
                  )}
                </View>
              </View>
            )}
          </AppBottomSheet>

          {timer.reflection && (
            <SessionReflectionModal
              key={timer.reflection.id}
              visible
              durationMinutes={Math.floor(timer.reflection.elapsedMs / 60_000)}
              taskTitle={timer.reflection.taskTitle ?? undefined}
              onClose={timer.dismissReflection}
              onSubmit={timer.saveReflection}
            />
          )}
        </>
      }
    >
      {/* 1. Header Botanical Pop */}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          {dateLabel ? <Text style={styles.dateEyebrow}>{dateLabel}</Text> : null}
          <Text accessibilityRole="header" style={styles.greetingTitle}>
            Hari ini
          </Text>
        </View>
        <NotificationButton />
      </View>

      {timer.error && (
        <Banner
          variant="error"
          message={timer.error}
          actionText="Coba lagi"
          onActionPress={timer.retry}
          style={styles.notice}
        />
      )}
      {error && (
        <Banner
          variant="error"
          message={error}
          actionText="Coba lagi"
          onActionPress={refresh}
          style={styles.notice}
        />
      )}

      {isLoading ? (
        <View style={styles.loading} accessibilityLiveRegion="polite">
          <AppText variant="titleMedium">Memuat tugas hari ini…</AppText>
          <View accessible={false} style={styles.skeletonLong} />
          <View accessible={false} style={styles.skeletonShort} />
        </View>
      ) : (
        !error && (
          <>
            {/* 2. Kartu Panggung Fokus Petrol dengan Lengkungan Kanan Atas & Dial Jam */}
            <View style={styles.heroCard}>
              {/* Lingkaran dekoratif Teal berlapis di sisi kanan kartu Petrol */}
              <View pointerEvents="none" style={styles.heroDecorLayer}>
                <View style={styles.heroArcOuter} />
                <View style={styles.heroArcInner} />
              </View>

              <View style={[styles.heroTopContent, largeText && styles.heroTopStacked]}>
                <View
                  style={styles.heroCopy}
                  accessibilityLiveRegion={timer.hasSession ? 'none' : 'polite'}
                >
                  <View style={[styles.heroStatusPill, { backgroundColor: heroStatusTone.bg }]}>
                    <Text style={[styles.heroStatusText, { color: heroStatusTone.text }]}>
                      {focusState}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.heroTitle,
                      { fontSize: heroTitleSize, lineHeight: Math.round(heroTitleSize * 1.12) },
                    ]}
                    numberOfLines={largeText ? undefined : 2}
                  >
                    {focusTitle}
                  </Text>

                  <Text style={styles.heroSubtitle} numberOfLines={largeText ? undefined : 2}>
                    {timer.hasSession
                      ? timer.mode === 'STOPWATCH'
                        ? 'Stopwatch sedang aktif'
                        : 'Sesi fokus sedang aktif'
                      : focusTask
                        ? 'Ketuk untuk mulai fokus'
                        : 'Tambahkan satu tugas untuk memulai'}
                  </Text>
                </View>

                <FocusHeroDial
                  size={largeText ? 84 : 96}
                  ratio={dialRatio}
                  mainLabel={dialMainLabel}
                  subLabel={dialSubLabel}
                  compactText={timer.hasSession}
                />
              </View>

              <View style={[styles.heroActions, largeText && styles.heroActionsStacked]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={focusAction}
                  accessibilityHint={focusTitle}
                  onPress={handleHeroPress}
                  style={({ pressed }) => [
                    styles.heroPrimaryBtn,
                    largeText && styles.stackedFill,
                    pressed && styles.dockPressed,
                  ]}
                >
                  {focusTask || timer.hasSession ? (
                    <Play size={15} color={botanical.ink} fill={botanical.ink} />
                  ) : (
                    <Plus size={17} color={botanical.ink} strokeWidth={2.5} />
                  )}
                  <Text style={styles.heroPrimaryText}>{focusAction}</Text>
                </Pressable>

                {!timer.hasSession && followingTask ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ganti tugas fokus"
                    accessibilityHint={followingTask.title}
                    onPress={() => timer.setActiveTask(followingTask)}
                    style={({ pressed }) => [
                      styles.heroSecondaryBtn,
                      largeText && styles.stackedFill,
                      pressed && styles.keyPressed,
                    ]}
                  >
                    <SkipForward size={16} color={botanical.ivory} strokeWidth={2.1} />
                    <Text style={styles.heroSecondaryText}>Ganti</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* 3. Baris 2 Blob Organik: Azan (Peach) & Catatan Ide (Citron) */}
            <View style={[styles.blobGrid, largeText && styles.blobGridStacked]}>
              <PrayerTimesWidget schedule={prayerSchedule} />
              <IdeaNotesWidget />
            </View>

            {/* 4. Rutinitas dan timeline (Langsung di atas kanvas Ivory) */}
            <View style={styles.timelineSection}>
              <View style={styles.timelineHeaderRow}>
                <Text accessibilityRole="header" style={styles.sectionHeading}>
                  Rutinitas dan timeline
                </Text>
                <Pressable
                  onPress={() => router.push({ pathname: '/tasks/new', params: { today: '1' } })}
                  accessibilityRole="button"
                  accessibilityLabel="Tambah Tugas Hari Ini"
                  style={({ pressed }) => [styles.headerAddBtn, pressed && styles.keyPressed]}
                >
                  <Plus size={22} color={botanical.ivory} strokeWidth={2.4} />
                </Pressable>
              </View>

              {/* Pill Segmented Control: Semua | Belum N | Selesai M */}
              <View style={styles.segmentedTray}>
                {(
                  [
                    ['ALL', 'Semua'],
                    ['OPEN', `Belum ${pendingCombinedCount}`],
                    ['DONE', `Selesai ${completedCombinedCount}`],
                  ] as const
                ).map(([value, label]) => {
                  const selected = planFilter === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => {
                        if (planFilter !== value) {
                          hapticSelection();
                          animateLayout();
                        }
                        setPlanFilter(value);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.segmentItem,
                        selected && styles.segmentItemActive,
                        pressed && styles.keyPressed,
                      ]}
                    >
                      <Text
                        style={[styles.segmentText, selected && styles.segmentTextActive]}
                        numberOfLines={1}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {timelineEntries.length === 0 ? (
                <View style={styles.emptyPlan}>
                  <View style={styles.emptyIcon}>
                    <Check size={22} color={botanical.tealInk} strokeWidth={2.5} />
                  </View>
                  <Text style={styles.emptyTitle}>
                    {totalCombinedCount === 0
                      ? 'Hari ini masih terbuka'
                      : planFilter === 'DONE'
                        ? 'Belum ada yang selesai'
                        : 'Semua rencana hari ini tuntas'}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {totalCombinedCount === 0
                      ? 'Pilih tugas yang sudah ada atau buat jadwal baru untuk mengisi timeline hari ini.'
                      : planFilter === 'DONE'
                        ? 'Aktivitas yang kamu centang akan terkumpul di sini.'
                        : 'Waktunya istirahat sejenak atau tambah rencana baru.'}
                  </Text>
                  {totalCombinedCount === 0 && (
                    <View style={styles.emptyActionsRow}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setIsAddModalVisible(true)}
                        style={({ pressed }) => [styles.emptyAction, pressed && styles.keyPressed]}
                      >
                        <ListChecks size={16} color={botanical.ivory} />
                        <Text style={styles.emptyActionText}>Pilih tugas</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push('/today/new')}
                        style={({ pressed }) => [
                          styles.emptyActionSecondary,
                          pressed && styles.keyPressed,
                        ]}
                      >
                        <Plus size={16} color={botanical.ink} />
                        <Text style={styles.emptyActionSecondaryText}>Buat baru</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.timelineList}>
                  {timelineEntries.map((entry, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === timelineEntries.length - 1;

                    if (entry.kind !== 'TASK') {
                      return (
                        <View key={entry.key} style={styles.tlRow}>
                          <View style={styles.tlTimeCol}>
                            <Text style={styles.tlTimePrimary} numberOfLines={1}>
                              {entry.timePrimary}
                            </Text>
                            {entry.timeZone ? (
                              <Text style={styles.tlTimeZone}>{entry.timeZone}</Text>
                            ) : null}
                          </View>

                          <View style={styles.tlRailCol}>
                            <View
                              style={[
                                styles.tlRailSegment,
                                isFirst && styles.tlRailHidden,
                              ]}
                            />
                            <Pressable
                              onPress={() => {
                                hapticLight();
                                animateLayout();
                                entry.onToggle();
                              }}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: entry.isCompleted }}
                              aria-checked={entry.isCompleted}
                              accessibilityLabel={`${entry.isCompleted ? 'Buka kembali' : 'Selesaikan'} ${entry.title}`}
                              hitSlop={10}
                              style={({ pressed }) => [
                                styles.tlDotHit,
                                pressed && { transform: [{ scale: 0.86 }] },
                              ]}
                            >
                              {entry.isCompleted ? (
                                <View style={styles.tlDotDone}>
                                  <Check size={10} color={botanical.ivory} strokeWidth={3} />
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.tlDot,
                                    entry.isOngoing && styles.tlDotOngoing,
                                  ]}
                                />
                              )}
                            </Pressable>
                            <View
                              style={[
                                styles.tlRailSegment,
                                isLast && styles.tlRailHidden,
                              ]}
                            />
                          </View>

                          <View style={styles.tlCardWrap}>
                            <View
                              style={[
                                styles.tlPillCard,
                                entry.isOngoing && styles.tlPillCardOngoing,
                              ]}
                            >
                              <Pressable
                                onPress={entry.onOpen}
                                accessibilityRole="button"
                                accessibilityLabel={`Buka jadwal ${entry.title}`}
                                style={({ pressed }) => [styles.tlCardCopy, pressed && styles.keyPressed]}
                              >
                                <Text
                                  style={[
                                    styles.tlCardTitle,
                                    entry.isCompleted && styles.tlCardTitleDone,
                                  ]}
                                  numberOfLines={largeText ? undefined : 2}
                                >
                                  {entry.title}
                                </Text>
                                {entry.isOngoing ? (
                                  <Text style={styles.tlCardSubOngoing}>Sedang Berjalan</Text>
                                ) : null}
                              </Pressable>

                              {!entry.isCompleted ? (
                                <Pressable
                                  onPress={entry.onFocus}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Mulai fokus ${entry.title}`}
                                  style={({ pressed }) => [
                                    styles.tlPlayCircle,
                                    pressed && styles.dockPressed,
                                  ]}
                                >
                                  <Play size={15} color={botanical.petrol} fill={botanical.petrol} />
                                </Pressable>
                              ) : null}
                            </View>
                          </View>
                        </View>
                      );
                    }

                    // Task Entry
                    const { item, isCompleted, isCancelled, isOngoing, hasScheduledTime } = entry;
                    const isActive = timer.activeTask?.id === item.taskId;
                    const isFromManagedTask =
                      !item.task.targetId && item.task.id.startsWith('mtask-');

                    const originKicker = item.task.targetId
                      ? item.task.targetTitle
                        ? `Target, ${item.task.targetTitle}`
                        : 'Dari Target'
                      : isFromManagedTask
                        ? 'Tugas terjadwal'
                        : item.task.quickCategory || 'Tugas hari ini';

                    const handleRowPress = () => {
                      if (item.task.targetId) {
                        router.push({
                          pathname: '/targets/[id]',
                          params: { id: item.task.targetId },
                        });
                      } else if (isFromManagedTask) {
                        router.push('/task-manager' as any);
                      } else if (!isCompleted && !isCancelled) {
                        if (!timer.hasSession) timer.setActiveTask(item.task);
                      }
                    };

                    const openScheduleSheet = () => {
                      if (isCompleted || isCancelled) return;
                      setScheduleError('');
                      setScheduleDraft({
                        taskId: item.taskId,
                        taskTitle: item.task.title,
                        blockId: entry.blockId,
                        startTime: entry.scheduledStart ?? defaultNextHourHHMM(),
                        durationMinutes: entry.scheduledDuration,
                      });
                    };

                    const taskSubLabel = isOngoing
                      ? 'Sedang Berjalan'
                      : isCancelled
                        ? 'Dibatalkan'
                        : item.task.estimatedMinutes && item.task.estimatedMinutes > 0
                          ? `${item.task.estimatedMinutes} menit`
                          : null;

                    return (
                      <View key={entry.key} style={styles.tlRow}>
                        <View style={styles.tlTimeCol}>
                          {isCompleted || isCancelled ? (
                            <Text style={styles.tlTimeMuted} numberOfLines={1}>
                              {hasScheduledTime ? entry.timePrimary : '—'}
                            </Text>
                          ) : hasScheduledTime ? (
                            <Pressable
                              onPress={openScheduleSheet}
                              accessibilityRole="button"
                              accessibilityLabel={`Ubah jam pengerjaan ${item.task.title}, saat ini ${entry.timePrimary}`}
                              hitSlop={8}
                              style={({ pressed }) => [styles.tlTimeBtn, pressed && styles.keyPressed]}
                            >
                              <Text style={styles.tlTimePrimary} numberOfLines={1}>
                                {entry.timePrimary}
                              </Text>
                              {entry.timeZone ? (
                                <Text style={styles.tlTimeZone}>{entry.timeZone}</Text>
                              ) : null}
                            </Pressable>
                          ) : (
                            <Pressable
                              onPress={openScheduleSheet}
                              accessibilityRole="button"
                              accessibilityLabel={`Atur jam pengerjaan ${item.task.title}`}
                              hitSlop={6}
                              style={({ pressed }) => [styles.addTimePill, pressed && styles.keyPressed]}
                            >
                              <Text style={styles.addTimePillText}>+ Jam</Text>
                            </Pressable>
                          )}
                        </View>

                        <View style={styles.tlRailCol}>
                          <View
                            style={[
                              styles.tlRailSegment,
                              isFirst && styles.tlRailHidden,
                            ]}
                          />
                          <Pressable
                            onPress={() => {
                              hapticLight();
                              animateLayout();
                              toggleTask(item.taskId, isCompleted || isCancelled);
                            }}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: isCompleted }}
                            aria-checked={isCompleted}
                            accessibilityLabel={
                              (isCompleted || isCancelled ? 'Buka kembali ' : 'Selesaikan ') +
                              item.task.title
                            }
                            hitSlop={10}
                            style={({ pressed }) => [
                              styles.tlDotHit,
                              pressed && { transform: [{ scale: 0.86 }] },
                            ]}
                          >
                            {isCompleted ? (
                              <View style={styles.tlDotDone}>
                                <Check size={10} color={botanical.ivory} strokeWidth={3} />
                              </View>
                            ) : (
                              <View
                                style={[
                                  styles.tlDot,
                                  isCancelled && styles.tlDotCancelled,
                                  isOngoing && styles.tlDotOngoing,
                                ]}
                              />
                            )}
                          </Pressable>
                          <View
                            style={[
                              styles.tlRailSegment,
                              isLast && styles.tlRailHidden,
                            ]}
                          />
                        </View>

                        <View style={styles.tlCardWrap}>
                          <View
                            style={[
                              styles.tlPillCard,
                              isOngoing && styles.tlPillCardOngoing,
                            ]}
                          >
                            <Pressable
                              onPress={handleRowPress}
                              onLongPress={() => confirmRemoveFromToday(item.id, item.task.title)}
                              accessibilityRole="button"
                              accessibilityLabel={`Buka ${originKicker}: ${item.task.title}`}
                              style={({ pressed }) => [styles.tlCardCopy, pressed && styles.keyPressed]}
                            >
                              <Text
                                style={[
                                  styles.tlCardTitle,
                                  (isCompleted || isCancelled) && styles.tlCardTitleDone,
                                ]}
                                numberOfLines={largeText ? undefined : 2}
                              >
                                {item.task.title}
                              </Text>
                              {taskSubLabel ? (
                                <Text
                                  style={[
                                    styles.tlCardSub,
                                    isOngoing && styles.tlCardSubOngoing,
                                  ]}
                                  numberOfLines={1}
                                >
                                  {taskSubLabel}
                                </Text>
                              ) : null}
                            </Pressable>

                            {!isCompleted && !isCancelled ? (
                              isActive && timer.isRunning ? (
                                <Pressable
                                  onPress={timer.pauseTimer}
                                  accessibilityRole="button"
                                  accessibilityLabel={'Jeda fokus ' + item.task.title}
                                  style={({ pressed }) => [
                                    styles.tlPlayCircle,
                                    styles.tlPlayCircleRunning,
                                    pressed && styles.dockPressed,
                                  ]}
                                >
                                  <Pause size={15} color={botanical.ivory} fill={botanical.ivory} />
                                </Pressable>
                              ) : (
                                <Pressable
                                  onPress={() => {
                                    if (!timer.hasSession) timer.setActiveTask(item.task);
                                    router.push({
                                      pathname: '/focus',
                                      params: { taskId: item.task.id, taskTitle: item.task.title },
                                    });
                                  }}
                                  accessibilityRole="button"
                                  accessibilityLabel={'Mulai fokus ' + item.task.title}
                                  style={({ pressed }) => [
                                    styles.tlPlayCircle,
                                    pressed && styles.dockPressed,
                                  ]}
                                >
                                  <Play size={15} color={botanical.petrol} fill={botanical.petrol} />
                                </Pressable>
                              )
                            ) : null}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Kebiasaan Harian (Dot Tracker 7 Hari) */}
            <HabitTrackerCard
              habits={habits}
              today={todayDate || formatLocalDate()}
              error={habitsError}
              onToggleHabit={toggleHabit}
              onAddHabit={addHabit}
              onEditHabit={editHabit}
              onDeleteHabit={removeHabit}
            />

            {/* Quiet Review Footer */}
            {(totalCombinedCount > 0 || completedMinutes > 0) && (
              <Pressable
                onPress={() => router.push('/review')}
                accessibilityRole="button"
                accessibilityLabel="Tinjau hari ini dan minggu ini"
                style={({ pressed }) => [styles.reviewFooterBtn, pressed && styles.keyPressed]}
              >
                <Text style={styles.reviewFooterText}>Tinjau hari ini & minggu ini</Text>
                <ChevronRight size={15} color={botanical.muted} />
              </Pressable>
            )}
          </>
        )
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: botanical.ivory,
  },

  /* ── HEADER ────────────────────────────────────────────────── */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  dateEyebrow: {
    fontFamily: botanicalFont.semibold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.muted,
  },
  greetingTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 40,
    lineHeight: 44,
    color: botanical.ink,
    letterSpacing: -1.0,
  },

  notice: { marginBottom: space[2] },
  loading: { gap: space[3], paddingVertical: space[4] },
  skeletonLong: { width: '75%', height: space[3], borderRadius: radius.sm, backgroundColor: botanical.ivoryLine },
  skeletonShort: { width: '50%', height: space[3], borderRadius: radius.sm, backgroundColor: botanical.ivoryLine },

  /* ── PETROL HERO FOCUS CARD ────────────────────────────────── */
  heroCard: {
    backgroundColor: botanical.petrol,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 84,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  heroDecorLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  heroArcOuter: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: botanical.petrolArcSoft,
    right: -34,
    top: -16,
  },
  heroArcInner: {
    position: 'absolute',
    width: 158,
    height: 158,
    borderRadius: 79,
    backgroundColor: botanical.petrolArcStrong,
    right: -12,
    top: 4,
  },
  heroTopContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroTopStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  heroStatusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  heroStatusText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 15,
  },
  heroTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    color: botanical.ivory,
    letterSpacing: -0.7,
  },
  heroSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 19,
    color: botanical.mutedOnPetrol,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroActionsStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  stackedFill: {
    flex: 0,
    width: '100%',
  },
  heroPrimaryBtn: {
    flex: 1.45,
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: botanical.citron,
    borderBottomWidth: 3,
    borderBottomColor: botanical.citronEdge,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  heroPrimaryText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    color: botanical.ink,
  },
  heroSecondaryBtn: {
    flex: 0.9,
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1.4,
    borderColor: 'rgba(246, 239, 223, 0.36)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  heroSecondaryText: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ivory,
  },

  /* ── 2-COLUMN ORGANIC BLOB GRID ────────────────────────────── */
  blobGrid: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  blobGridStacked: {
    flexDirection: 'column',
  },

  /* ── RUTINITAS DAN TIMELINE ────────────────────────────────── */
  timelineSection: {
    gap: 14,
    marginTop: 4,
  },
  timelineHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  sectionHeading: {
    flex: 1,
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 23,
    lineHeight: 28,
    color: botanical.ink,
    letterSpacing: -0.4,
  },
  headerAddBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── PILL SEGMENTED FILTER ─────────────────────────────────── */
  segmentedTray: {
    flexDirection: 'row',
    backgroundColor: botanical.ivorySand,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentItemActive: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  segmentText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    color: botanical.muted,
  },
  segmentTextActive: {
    fontFamily: botanicalFont.bold,
    color: botanical.ink,
  },

  /* ── EMPTY STATE ───────────────────────────────────────────── */
  emptyPlan: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    backgroundColor: botanical.tealSoft,
    borderRadius: radius.full,
    width: 46,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 17,
    color: botanical.ink,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    textAlign: 'center',
  },
  emptyActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space[2],
    marginTop: space[2],
  },
  emptyAction: {
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: botanical.petrol,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 18,
  },
  emptyActionText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    color: botanical.ivory,
  },
  emptyActionSecondary: {
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivory,
    borderWidth: 1.5,
    borderColor: botanical.ivoryLine,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  emptyActionSecondaryText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    color: botanical.ink,
  },

  /* ── VERTICAL TIMELINE ROWS ────────────────────────────────── */
  timelineList: {
    paddingTop: 2,
  },
  tlRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tlTimeCol: {
    width: 72,
    justifyContent: 'center',
    paddingRight: 6,
  },
  tlTimeBtn: {
    minHeight: 48,
    justifyContent: 'center',
  },
  tlTimePrimary: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 15,
    lineHeight: 18,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  tlTimeZone: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 14,
    color: botanical.muted,
  },
  tlTimeMuted: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    color: botanical.muted,
    fontVariant: ['tabular-nums'],
  },
  addTimePill: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    minHeight: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addTimePillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 15,
    color: botanical.tealInk,
  },
  tlRailCol: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlRailSegment: {
    width: 2.5,
    flex: 1,
    backgroundColor: '#DECDB3',
  },
  tlRailHidden: {
    backgroundColor: 'transparent',
  },
  tlDotHit: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: botanical.peach,
  },
  tlDotOngoing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: botanical.coral,
  },
  tlDotCancelled: {
    backgroundColor: '#CEC4B2',
  },
  tlDotDone: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: botanical.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlCardWrap: {
    flex: 1,
    minWidth: 0,
    paddingLeft: 8,
    paddingVertical: 6,
  },
  tlPillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingLeft: 18,
    paddingRight: 9,
    paddingVertical: 9,
    minHeight: 62,
  },
  tlPillCardOngoing: {
    borderColor: botanical.petrol,
    borderWidth: 1.5,
  },
  tlCardCopy: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    justifyContent: 'center',
    gap: 1,
  },
  tlCardTitle: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 17,
    lineHeight: 21,
    color: botanical.ink,
  },
  tlCardTitleDone: {
    textDecorationLine: 'line-through',
    color: botanical.muted,
  },
  tlCardSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 17,
    color: botanical.muted,
  },
  tlCardSubOngoing: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.tealInk,
  },
  tlPlayCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: botanical.citron,
    borderBottomWidth: 2.5,
    borderBottomColor: botanical.citronEdge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  tlPlayCircleRunning: {
    backgroundColor: botanical.petrol,
    borderBottomColor: botanical.petrolDeep,
    paddingLeft: 0,
  },

  /* ── SCHEDULE SHEET & FOOTER ───────────────────────────────── */
  scheduleSheetContent: {
    gap: space[3],
  },
  sheetFieldGroup: {
    gap: space[2],
  },
  presetChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  presetChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  sheetActions: {
    gap: space[2],
    paddingTop: space[1],
  },
  reviewFooterBtn: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: space[2],
    marginTop: space[1],
  },
  reviewFooterText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    color: botanical.muted,
  },
  keyPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.965 }],
  },
  dockPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.93 }],
  },
});
