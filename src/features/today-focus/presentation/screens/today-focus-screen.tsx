import { NotificationButton } from '@/shared/notifications/notification-button';
import React, { useState, useEffect } from 'react';
import {
  useWindowDimensions,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { DayPlanPanel } from '@/features/tasks/presentation/day-plan-panel';
import { taskService } from '@/features/tasks/data/task.service';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Check,
  ChevronRight,
  Clock,
  ListChecks,
  Pause,
  Play,
  Plus,
  SkipForward,
  X,
} from 'lucide-react-native';
import { colors } from '@/theme/colors';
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
import { PrayerTimesWidget } from '@/features/prayer-times/presentation/components/prayer-times-widget';
import { usePrayerTimes } from '@/features/prayer-times/presentation/hooks/use-prayer-times';
import { shiftDate, formatLocalDate, isTimeOnly, localDayBounds, localTimeToIso } from '@/shared/utils/local-date';
import { AddPriorityModal } from '../components/add-priority-modal';
import { MinuteDial } from '../components/minute-dial';
import { SessionReflectionModal } from '../components/session-reflection-modal';
import { useFocusTimer } from '../hooks/use-focus-timer';
import { useTodayFocus } from '../hooks/use-today-focus';

const s = colors.sprout;

const DOT_GOLD = '#D9A441';
const LINE_GOLD = '#E2CEA0';
const DOT_TERRACOTTA = '#D96B48';
const LINE_TERRACOTTA = '#E5AA94';
const ACTIVE_TERRACOTTA = '#C25B3B';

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
  // Event non-tugas atau event tugas yang belum ada di focusItems tetap tampil di timeline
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
  const progressPercent =
    totalCombinedCount > 0 ? Math.round((completedCombinedCount / totalCombinedCount) * 100) : 0;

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

  const statusTone = timer.isRunning
    ? { bg: c.goldSoft, dot: c.goldInk, text: c.goldInk }
    : timer.hasSession
      ? { bg: c.peach, dot: c.peachInk, text: c.peachInk }
      : { bg: c.sky, dot: c.skyInk, text: c.skyInk };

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

  const matchesFilter = (completed: boolean) =>
    planFilter === 'ALL' || (planFilter === 'DONE' ? completed : !completed);

  const tz = getLocalZoneLabel();
  const now = new Date();
  const nowMs = now.getTime();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const dayStartMs = todayDate ? localDayBounds(todayDate).start.getTime() : 0;

  // Gabungkan Agenda, Jadwal Rutin, dan Tugas Hari Ini menjadi satu Timeline terpadu
  type UnifiedTimelineEntry =
    | {
        kind: 'EVENT';
        key: string;
        sortOrder: number;
        timeLabel: string;
        title: string;
        isOngoing: boolean;
        isCompleted: boolean;
        accent: 'gold' | 'terracotta';
        onToggle: () => void;
        onOpen: () => void;
      }
    | {
        kind: 'ROUTINE';
        key: string;
        sortOrder: number;
        timeLabel: string;
        title: string;
        isOngoing: boolean;
        isCompleted: boolean;
        accent: 'gold' | 'terracotta';
        onToggle: () => void;
        onOpen: () => void;
      }
    | {
        kind: 'TASK';
        key: string;
        sortOrder: number;
        timeLabel: string;
        hasScheduledTime: boolean;
        blockId?: string;
        scheduledStart?: string;
        scheduledDuration: number;
        item: (typeof focusItems)[number];
        isOngoing: boolean;
        isCompleted: boolean;
        isCancelled: boolean;
        accent: 'gold' | 'terracotta';
      };

  const timelineEntries: UnifiedTimelineEntry[] = [];

  for (const ev of standaloneEvents) {
    if (!matchesFilter(ev.isCompleted)) continue;
    if (ev.isAllDay) {
      timelineEntries.push({
        kind: 'EVENT',
        key: `ev-${ev.id}`,
        sortOrder: -10,
        timeLabel: 'Harian',
        title: ev.title,
        isOngoing: false,
        isCompleted: ev.isCompleted,
        accent: 'gold',
        onToggle: () => toggleEvent(ev.id, ev.isCompleted),
        onOpen: () =>
          ev.taskId
            ? router.push({ pathname: '/tasks/[id]', params: { id: ev.taskId } })
            : router.push('/(tabs)/agenda'),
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
        timeLabel: startedBeforeToday ? 'Lanjutan' : tz ? `${start.label} ${tz}` : start.label,
        title: ev.title,
        isOngoing,
        isCompleted: ev.isCompleted,
        accent: isOngoing || ev.eventType === 'MEETING' || ev.eventType === 'WORK' ? 'terracotta' : 'gold',
        onToggle: () => toggleEvent(ev.id, ev.isCompleted),
        onOpen: () =>
          ev.taskId
            ? router.push({ pathname: '/tasks/[id]', params: { id: ev.taskId } })
            : router.push('/(tabs)/agenda'),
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
      timeLabel: tz ? `${occ.schedule.startTime} ${tz}` : occ.schedule.startTime,
      title: occ.schedule.title,
      isOngoing,
      isCompleted: occ.isCompleted,
      accent:
        isOngoing || occ.schedule.scheduleType === 'WORK' || occ.schedule.scheduleType === 'COLLEGE'
          ? 'terracotta'
          : 'gold',
      onToggle: () => toggleWeeklyOccurrence(occ.schedule.id, occ.isCompleted),
      onOpen: () => router.push('/(tabs)/agenda'),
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
        timeLabel: startedBeforeToday ? 'Lanjutan' : tz ? `${start.label} ${tz}` : start.label,
        hasScheduledTime: true,
        blockId: block.id,
        scheduledStart: start.label,
        scheduledDuration: Math.max(15, durationMins),
        item,
        isOngoing,
        isCompleted: item.isCompleted,
        isCancelled,
        accent: isOngoing || item.task.targetId ? 'terracotta' : 'gold',
      });
    } else {
      const isOngoing = !item.isCompleted && !isCancelled && isActive && timer.isRunning;
      timelineEntries.push({
        kind: 'TASK',
        key: `task-${item.id}`,
        sortOrder: 2000 + index,
        timeLabel: '+ Jam',
        hasScheduledTime: false,
        scheduledDuration: item.task.estimatedMinutes && item.task.estimatedMinutes > 0 ? item.task.estimatedMinutes : 60,
        item,
        isOngoing,
        isCompleted: item.isCompleted,
        isCancelled,
        accent: isOngoing || item.task.targetId ? 'terracotta' : 'gold',
      });
    }
  });

  timelineEntries.sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <Screen
      scrollable
      insideTabs
      style={styles.screenBg}
      floatingAction={
        <Pressable
          onPress={() => router.push({ pathname: '/tasks/new', params: { today: '1' } })}
          accessibilityRole="button"
          accessibilityLabel="Tambah Tugas Hari Ini"
          style={({ pressed }) => [styles.fabSquare, pressed && styles.keyPressed]}
        >
          <Plus size={space[6]} color={c.card} />
        </Pressable>
      }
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
                            color={active ? c.card : c.ink}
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
                            color={active ? c.card : c.ink}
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
      {/* Editorial Header */}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          {dateLabel ? (
            <AppText variant="labelSmall" style={styles.dateEyebrow}>
              {dateLabel.toUpperCase()}
            </AppText>
          ) : null}
          <AppText variant="displayMedium" accessibilityRole="header" style={styles.greetingTitle}>
            Hari ini
          </AppText>
        </View>
        <View style={styles.headerRight}>
          {completedMinutes > 0 && (
            <View style={styles.focusMinutesBadge}>
              <Clock size={12} color={c.mintInk} />
              <AppText variant="labelSmall" tabularNums color={c.mintInk} style={{ fontFamily: fontFamily.semibold }}>
                {completedMinutes}m
              </AppText>
            </View>
          )}
          <NotificationButton />
        </View>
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
            {/* Hero Focus Command Card (Compact — Full Timer opens on /focus) */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <View style={[styles.statusPill, { backgroundColor: statusTone.bg }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusTone.dot }]} />
                  <AppText variant="labelSmall" color={statusTone.text} style={styles.statusText}>
                    {focusState}
                  </AppText>
                </View>
                {timer.hasSession || hasEstimate ? (
                  <View style={styles.timePill}>
                    <AppText variant="labelMedium" tabularNums color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
                      {timer.hasSession ? timer.formattedTime : `${estimate} mnt`}
                    </AppText>
                  </View>
                ) : null}
              </View>

              <View style={[styles.heroBody, largeText && styles.heroBodyLarge]}>
                <MinuteDial
                  size={50}
                  minutes={timer.hasSession ? timer.secondsLeft / 60 : hasEstimate ? estimate : undefined}
                />
                <View
                  style={styles.heroCopy}
                  accessibilityLiveRegion={timer.hasSession ? 'none' : 'polite'}
                >
                  <AppText variant="titleLarge" style={styles.heroTitle} numberOfLines={largeText ? undefined : 2}>
                    {focusTitle}
                  </AppText>
                  <AppText variant="bodySmall" color={c.muted} numberOfLines={1}>
                    {timer.hasSession
                      ? timer.mode === 'STOPWATCH'
                        ? 'Stopwatch sedang aktif'
                        : 'Sesi fokus sedang aktif'
                      : focusTask
                        ? 'Ketuk tombol di bawah untuk mulai fokus'
                        : 'Tambahkan satu tugas untuk memulai'}
                  </AppText>
                </View>
              </View>

              <View style={styles.heroActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={focusAction}
                  accessibilityHint={focusTitle}
                  onPress={handleHeroPress}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.keyPressed]}
                >
                  {focusTask || timer.hasSession ? (
                    <Play size={15} color={c.card} fill={colors.onPrimary} />
                  ) : (
                    <Plus size={17} color={c.card} />
                  )}
                  <AppText variant="labelLarge" color={c.card} style={{ fontFamily: fontFamily.semibold }}>
                    {focusAction}
                  </AppText>
                </Pressable>
                {!timer.hasSession && followingTask ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ganti tugas fokus"
                    accessibilityHint={followingTask.title}
                    onPress={() => timer.setActiveTask(followingTask)}
                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.keyPressed]}
                  >
                    <SkipForward size={15} color={c.ink} />
                    <AppText variant="labelMedium" color={c.ink}>
                      Ganti
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* 2-Column Bento Grid: Azan + Kapasitas */}
            <View style={[styles.bentoGrid, largeText && styles.bentoGridStacked]}>
              <PrayerTimesWidget schedule={prayerSchedule} />
              <DayPlanPanel
                revision={focusItems.map((item) => item.taskId + item.isCompleted).join(',')}
                onChange={refresh}
              />
            </View>

            {/* Rutinitas & Timeline — Unified Today Section */}
            <View style={styles.timelineCard}>
              <View style={styles.timelineHeaderRow}>
                <AppText variant="titleLarge" accessibilityRole="header" style={styles.sectionHeading}>
                  Rutinitas & Timeline
                </AppText>
                {totalCombinedCount > 0 && (
                  <View style={styles.progressBadge}>
                    <AppText variant="labelSmall" color={c.mintInk} tabularNums style={{ fontFamily: fontFamily.semibold }}>
                      {completedCombinedCount}/{totalCombinedCount}
                    </AppText>
                  </View>
                )}
              </View>

              {totalCombinedCount > 0 && (
                <View style={styles.headerProgressTrack}>
                  <View style={[styles.headerProgressFill, { width: `${progressPercent}%` }]} />
                </View>
              )}

              {/* Recessed Segmented Filter Control */}
              <View style={styles.segmentedTray}>
                {(
                  [
                    ['ALL', 'Semua'],
                    ['OPEN', 'Belum selesai'],
                    ['DONE', 'Selesai'],
                  ] as const
                ).map(([value, label]) => {
                  const selected = planFilter === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setPlanFilter(value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.segmentItem,
                        selected && styles.segmentItemActive,
                        pressed && styles.keyPressed,
                      ]}
                    >
                      <AppText
                        variant="labelMedium"
                        color={selected ? c.ink : c.muted}
                        style={selected ? { fontFamily: fontFamily.semibold } : undefined}
                        numberOfLines={1}
                      >
                        {label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              {timelineEntries.length === 0 ? (
                <View style={styles.emptyPlan}>
                  <View style={styles.emptyIcon}>
                    <Check size={22} color={c.mintInk} />
                  </View>
                  <AppText variant="titleMedium" color={c.ink}>
                    {totalCombinedCount === 0
                      ? 'Hari ini masih terbuka'
                      : planFilter === 'DONE'
                        ? 'Belum ada yang selesai'
                        : 'Semua rencana hari ini tuntas'}
                  </AppText>
                  <AppText variant="bodySmall" color={c.muted} align="center">
                    {totalCombinedCount === 0
                      ? 'Pilih tugas yang sudah ada atau buat jadwal baru untuk mengisi timeline hari ini.'
                      : planFilter === 'DONE'
                        ? 'Aktivitas yang kamu centang akan terkumpul di sini.'
                        : 'Waktunya istirahat sejenak atau tambah rencana baru.'}
                  </AppText>
                  {totalCombinedCount === 0 && (
                    <View style={styles.emptyActionsRow}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setIsAddModalVisible(true)}
                        style={({ pressed }) => [styles.emptyAction, pressed && styles.keyPressed]}
                      >
                        <ListChecks size={16} color={c.card} />
                        <AppText variant="labelLarge" color={c.card} style={{ fontFamily: fontFamily.semibold }}>
                          Pilih tugas
                        </AppText>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push('/today/new')}
                        style={({ pressed }) => [styles.emptyActionSecondary, pressed && styles.keyPressed]}
                      >
                        <Plus size={16} color={c.ink} />
                        <AppText variant="labelLarge" color={c.ink}>
                          Buat baru
                        </AppText>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.timelineList}>
                  {timelineEntries.map((entry, idx) => {
                    const isLast = idx === timelineEntries.length - 1;
                    const dotColor = entry.isCompleted
                      ? c.mintInk
                      : entry.isOngoing
                        ? ACTIVE_TERRACOTTA
                        : entry.accent === 'terracotta'
                          ? DOT_TERRACOTTA
                          : DOT_GOLD;
                    const lineColor = entry.accent === 'terracotta' ? LINE_TERRACOTTA : LINE_GOLD;

                    if (entry.kind !== 'TASK') {
                      return (
                        <View key={entry.key} style={styles.tlRow}>
                          <View style={styles.tlTimeCol}>
                            <AppText
                              variant="labelSmall"
                              tabularNums
                              color={entry.isOngoing ? c.ink : c.muted}
                              style={[styles.tlTimeText, entry.isOngoing && styles.tlTimeOngoing]}
                              numberOfLines={1}
                            >
                              {entry.timeLabel}
                            </AppText>
                          </View>

                          <View style={styles.tlRailCol}>
                            <Pressable
                              onPress={entry.onToggle}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: entry.isCompleted }}
                              aria-checked={entry.isCompleted}
                              accessibilityLabel={`${entry.isCompleted ? 'Buka kembali' : 'Selesaikan'} ${entry.title}`}
                              hitSlop={8}
                              style={styles.tlDotHit}
                            >
                              {entry.isCompleted ? (
                                <View style={styles.tlDotDone}>
                                  <Check size={9} color={c.mintInk} strokeWidth={3} />
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.tlDot,
                                    { backgroundColor: dotColor },
                                    entry.isOngoing && styles.tlDotOngoing,
                                  ]}
                                />
                              )}
                            </Pressable>
                            {!isLast && <View style={[styles.tlConnector, { backgroundColor: lineColor }]} />}
                          </View>

                          <View style={[styles.tlContentCol, !isLast && styles.tlContentSpacing]}>
                            {entry.isOngoing ? (
                              <Pressable
                                onPress={entry.onOpen}
                                accessibilityRole="button"
                                accessibilityLabel={`${entry.title}, sedang berjalan`}
                                style={({ pressed }) => [styles.ongoingPill, pressed && styles.keyPressed]}
                              >
                                <AppText variant="titleSmall" style={styles.ongoingTitle} numberOfLines={2}>
                                  {entry.title}
                                </AppText>
                                <AppText variant="bodySmall" style={styles.ongoingSub}>
                                  Sedang Berjalan
                                </AppText>
                              </Pressable>
                            ) : (
                              <Pressable
                                onPress={entry.onOpen}
                                accessibilityRole="button"
                                accessibilityLabel={`Buka jadwal ${entry.title}`}
                                style={({ pressed }) => [styles.tlItemPress, pressed && styles.keyPressed]}
                              >
                                <AppText
                                  style={[styles.tlTitle, entry.isCompleted && styles.tlTitleDone]}
                                  numberOfLines={largeText ? undefined : 2}
                                >
                                  {entry.title}
                                </AppText>
                              </Pressable>
                            )}
                          </View>
                        </View>
                      );
                    }

                    // Task Entry rendered in Rutinitas & Timeline style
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

                    return (
                      <View key={entry.key} style={styles.tlRow}>
                        <View style={styles.tlTimeCol}>
                          {isCompleted || isCancelled ? (
                            <AppText
                              variant="labelSmall"
                              tabularNums
                              color={c.muted}
                              style={styles.tlTimeText}
                              numberOfLines={1}
                            >
                              {hasScheduledTime ? entry.timeLabel : '—'}
                            </AppText>
                          ) : hasScheduledTime ? (
                            <Pressable
                              onPress={openScheduleSheet}
                              accessibilityRole="button"
                              accessibilityLabel={`Ubah jam pengerjaan ${item.task.title}, saat ini ${entry.timeLabel}`}
                              hitSlop={6}
                              style={({ pressed }) => [pressed && styles.keyPressed]}
                            >
                              <AppText
                                variant="labelSmall"
                                tabularNums
                                color={isOngoing ? c.ink : c.muted}
                                style={[styles.tlTimeText, isOngoing && styles.tlTimeOngoing]}
                                numberOfLines={1}
                              >
                                {entry.timeLabel}
                              </AppText>
                            </Pressable>
                          ) : (
                            <Pressable
                              onPress={openScheduleSheet}
                              accessibilityRole="button"
                              accessibilityLabel={`Atur jam pengerjaan ${item.task.title}`}
                              hitSlop={6}
                              style={({ pressed }) => [styles.addTimePill, pressed && styles.keyPressed]}
                            >
                              <AppText variant="labelSmall" color={c.skyInk} style={styles.addTimePillText}>
                                + Jam
                              </AppText>
                            </Pressable>
                          )}
                        </View>

                        <View style={styles.tlRailCol}>
                          <Pressable
                            onPress={() => toggleTask(item.taskId, isCompleted || isCancelled)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: isCompleted }}
                            aria-checked={isCompleted}
                            accessibilityLabel={
                              (isCompleted || isCancelled ? 'Buka kembali ' : 'Selesaikan ') +
                              item.task.title
                            }
                            hitSlop={8}
                            style={styles.tlDotHit}
                          >
                            {isCompleted ? (
                              <View style={styles.tlDotDone}>
                                <Check size={9} color={c.mintInk} strokeWidth={3} />
                              </View>
                            ) : (
                              <View
                                style={[
                                  styles.tlDot,
                                  { backgroundColor: isCancelled ? c.line : dotColor },
                                  isOngoing && styles.tlDotOngoing,
                                ]}
                              />
                            )}
                          </Pressable>
                          {!isLast && <View style={[styles.tlConnector, { backgroundColor: lineColor }]} />}
                        </View>

                        <View style={[styles.tlContentCol, !isLast && styles.tlContentSpacing]}>
                          <View style={styles.tlTaskBodyRow}>
                            <Pressable
                              onPress={handleRowPress}
                              accessibilityRole="button"
                              accessibilityLabel={`Buka ${originKicker}: ${item.task.title}`}
                              style={({ pressed }) => [
                                isOngoing ? styles.ongoingPill : styles.tlItemPress,
                                { flex: 1 },
                                pressed && styles.keyPressed,
                              ]}
                            >
                              <AppText
                                style={[
                                  isOngoing ? styles.ongoingTitle : styles.tlTitle,
                                  !isOngoing && isCompleted && styles.tlTitleDone,
                                  !isOngoing && isCancelled && styles.tlTitleDone,
                                ]}
                                numberOfLines={largeText ? undefined : 2}
                              >
                                {item.task.title}
                              </AppText>
                              {isOngoing ? (
                                <AppText variant="bodySmall" style={styles.ongoingSub}>
                                  Sedang Berjalan
                                </AppText>
                              ) : isCancelled ? (
                                <AppText variant="bodySmall" color={c.muted} style={styles.tlSub}>
                                  Dibatalkan
                                </AppText>
                              ) : null}
                            </Pressable>

                            {!isCompleted && !isCancelled && (
                              <View style={styles.tlTaskActions}>
                                {isActive && timer.isRunning ? (
                                  <Pressable
                                    onPress={timer.pauseTimer}
                                    accessibilityRole="button"
                                    accessibilityLabel={'Jeda fokus ' + item.task.title}
                                    hitSlop={6}
                                    style={[styles.tlMiniBtn, styles.tlMiniBtnActive]}
                                  >
                                    <Pause size={12} color={c.ink} strokeWidth={2.5} />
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
                                    hitSlop={6}
                                    style={({ pressed }) => [styles.tlMiniBtn, pressed && styles.keyPressed]}
                                  >
                                    <Play size={11} color={c.ink} fill={c.ink} />
                                  </Pressable>
                                )}
                                <Pressable
                                  onPress={() =>
                                    void (async () => {
                                      await removeFromToday(item.id);
                                      await Promise.all([
                                        refreshAgenda ? refreshAgenda() : Promise.resolve(),
                                        syncReminders ? syncReminders(false) : Promise.resolve(),
                                      ]);
                                    })()
                                  }
                                  accessibilityRole="button"
                                  accessibilityLabel={'Hapus ' + item.task.title}
                                  hitSlop={6}
                                  style={({ pressed }) => [styles.tlDismissBtn, pressed && styles.keyPressed]}
                                >
                                  <X size={13} color={s.inkSubtle} />
                                </Pressable>
                              </View>
                            )}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Quiet Review Footer */}
            {(totalCombinedCount > 0 || completedMinutes > 0) && (
              <Pressable
                onPress={() => router.push('/review')}
                accessibilityRole="button"
                accessibilityLabel="Tinjau hari ini dan minggu ini"
                style={({ pressed }) => [styles.reviewFooterBtn, pressed && styles.keyPressed]}
              >
                <AppText variant="labelMedium" color={c.muted}>
                  Tinjau hari ini & minggu ini
                </AppText>
                <ChevronRight size={15} color={c.muted} />
              </Pressable>
            )}
          </>
        )
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: { backgroundColor: c.paper },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  headerCopy: { flex: 1, gap: 2 },
  dateEyebrow: {
    color: c.muted,
    letterSpacing: 0.9,
    fontFamily: fontFamily.semibold,
  },
  greetingTitle: { fontFamily: fontFamily.display, color: c.ink },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  focusMinutesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.mint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  notice: { marginBottom: space[2] },
  loading: { gap: space[3], paddingVertical: space[4] },
  skeletonLong: { width: '75%', height: space[3], borderRadius: radius.sm, backgroundColor: c.line },
  skeletonShort: { width: '50%', height: space[3], borderRadius: radius.sm, backgroundColor: c.line },

  // Hero Focus Card
  heroCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 24,
    padding: 16,
    gap: space[3],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: fontFamily.semibold,
    letterSpacing: 0.3,
  },
  timePill: {
    backgroundColor: c.paper,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  heroBodyLarge: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  heroTitle: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.pill,
    paddingHorizontal: space[4],
    backgroundColor: c.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
  secondaryBtn: {
    minHeight: 44,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  keyPressed: { opacity: 0.72 },

  // 2-Column Bento Grid
  bentoGrid: {
    flexDirection: 'row',
    gap: space[3],
    alignItems: 'stretch',
  },
  bentoGridStacked: {
    flexDirection: 'column',
  },

  // Unified Rutinitas & Timeline Card
  timelineCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 24,
    padding: 16,
    gap: space[3],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  timelineHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  sectionHeading: {
    color: c.ink,
    fontFamily: fontFamily.display,
  },
  progressBadge: {
    backgroundColor: c.mint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  headerProgressTrack: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: c.line,
    overflow: 'hidden',
  },
  headerProgressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: c.mintInk,
  },

  // Recessed Segmented Control
  segmentedTray: {
    flexDirection: 'row',
    backgroundColor: '#EFE6D5',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2],
  },
  segmentItemActive: {
    backgroundColor: c.card,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },

  // Empty State
  emptyPlan: {
    paddingVertical: space[4],
    paddingHorizontal: space[2],
    alignItems: 'center',
    gap: space[2],
  },
  emptyIcon: {
    backgroundColor: c.mint,
    borderRadius: radius.full,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space[2],
    marginTop: space[2],
  },
  emptyAction: {
    minHeight: 42,
    borderRadius: radius.pill,
    backgroundColor: c.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space[4],
  },
  emptyActionSecondary: {
    minHeight: 42,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space[4],
  },

  // Vertical Timeline Rows
  timelineList: {
    paddingTop: space[1],
  },
  tlRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tlTimeCol: {
    width: 66,
    paddingTop: 5,
    paddingRight: 6,
  },
  tlTimeText: {
    fontSize: 11,
    lineHeight: 15,
  },
  tlTimeOngoing: {
    fontFamily: fontFamily.semibold,
  },
  addTimePill: {
    alignSelf: 'flex-start',
    backgroundColor: c.sky,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  addTimePillText: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: fontFamily.semibold,
  },
  tlRailCol: {
    width: 22,
    alignItems: 'center',
  },
  tlDotHit: {
    height: 26,
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tlDotOngoing: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  tlDotDone: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: c.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlConnector: {
    width: 2,
    flex: 1,
    minHeight: 20,
    borderRadius: 1,
    marginVertical: 2,
  },
  tlContentCol: {
    flex: 1,
    minWidth: 0,
    paddingLeft: 8,
  },
  tlContentSpacing: {
    paddingBottom: 14,
  },
  tlTaskBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tlItemPress: {
    minHeight: 26,
    justifyContent: 'center',
    paddingVertical: 2,
  },
  tlTitle: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: c.ink,
  },
  tlTitleDone: {
    textDecorationLine: 'line-through',
    color: c.muted,
  },
  tlSub: {
    fontSize: 11,
    lineHeight: 15,
  },
  ongoingPill: {
    backgroundColor: ACTIVE_TERRACOTTA,
    borderRadius: radius.lg,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 2,
    shadowColor: ACTIVE_TERRACOTTA,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 2,
  },
  ongoingTitle: {
    color: '#FFFBF3',
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 19,
  },
  ongoingSub: {
    color: 'rgba(255, 251, 243, 0.85)',
    fontSize: 12,
    lineHeight: 16,
  },
  tlTaskActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tlMiniBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlMiniBtnActive: {
    backgroundColor: c.gold,
    borderColor: c.gold,
  },
  tlDismissBtn: {
    width: 24,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Schedule Task Time Sheet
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
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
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
  fabSquare: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
});
