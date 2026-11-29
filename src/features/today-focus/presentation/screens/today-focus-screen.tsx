import { NotificationButton } from '@/shared/notifications/notification-button';
import React, { useState, useEffect } from 'react';
import {
  useWindowDimensions,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { DayPlanPanel } from '@/features/tasks/presentation/day-plan-panel';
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
  AppText,
  Banner,
  Screen,
} from '@/shared/ui';
import { useOpenAddFromParam } from '@/shared/hooks/use-open-add-from-param';
import { useAgenda } from '@/features/agenda/presentation/hooks/use-agenda';
import { PrayerTimesWidget } from '@/features/prayer-times/presentation/components/prayer-times-widget';
import { usePrayerTimes } from '@/features/prayer-times/presentation/hooks/use-prayer-times';
import { AddPriorityModal } from '../components/add-priority-modal';
import { MinuteDial } from '../components/minute-dial';
import { FocusTimerWidget } from '../components/focus-timer-widget';
import { SessionReflectionModal } from '../components/session-reflection-modal';
import { useFocusTimer } from '../hooks/use-focus-timer';
import { useTodayFocus } from '../hooks/use-today-focus';

const s = colors.sprout;

const DOT_GOLD = '#D9A441';
const LINE_GOLD = '#E2CEA0';
const DOT_TERRACOTTA = '#D96B48';
const LINE_TERRACOTTA = '#E5AA94';
const ACTIVE_TERRACOTTA = '#C25B3B';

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

function formatDateToHHMM(iso: string): { label: string; minutes: number } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { label: '--:--', minutes: 0 };
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { label: `${hh}:${mm}`, minutes: d.getHours() * 60 + d.getMinutes() };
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
    toggleEvent,
    toggleWeeklyOccurrence,
  } = useAgenda();

  const events = rawEvents.filter((event) => !event.taskId);
  const prayerSchedule = usePrayerTimes();
  const [planFilter, setPlanFilter] = useState<'ALL' | 'OPEN' | 'DONE'>('ALL');
  const [isTimerExpanded, setIsTimerExpanded] = useState(false);
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  useOpenAddFromParam(() => router.push('/today/new'));
  const timer = useFocusTimer({ onSessionRecorded: refresh });
  const { focusTask: requestedTask } = useLocalSearchParams<{ focusTask?: string }>();

  useEffect(() => {
    if (!requestedTask || timer.hasSession) return;
    const chosen = focusItems.find((item) => item.taskId === requestedTask);
    if (chosen) {
      timer.setActiveTask(chosen.task);
      setIsTimerExpanded(true);
      router.setParams({ focusTask: undefined });
    }
  }, [requestedTask, focusItems, timer]);

  const completedCount = focusItems.filter((item) => item.isCompleted).length;
  const activeItems = focusItems.filter((item) => item.task.status !== 'CANCELLED');
  const pending = activeItems.filter((item) => !item.isCompleted);
  const nextTask = pending[0]?.task;

  const activeOccurrences = weeklyOccurrences.filter((occ) => !occ.isCancelled);
  const totalCombinedCount = focusItems.length + events.length + activeOccurrences.length;
  const completedCombinedCount =
    completedCount +
    events.filter((e) => e.isCompleted).length +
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
    if (!timer.hasSession && focusTask && timer.activeTask?.id !== focusTask.id) {
      timer.setActiveTask(focusTask);
    }
    setIsTimerExpanded(true);
  };

  const matchesFilter = (completed: boolean) =>
    planFilter === 'ALL' || (planFilter === 'DONE' ? completed : !completed);

  const tz = getLocalZoneLabel();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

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
        item: (typeof focusItems)[number];
        isOngoing: boolean;
        isCompleted: boolean;
        isCancelled: boolean;
        accent: 'gold' | 'terracotta';
      };

  const timelineEntries: UnifiedTimelineEntry[] = [];

  for (const ev of events) {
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
        onOpen: () => router.push('/(tabs)/agenda'),
      });
    } else {
      const start = formatDateToHHMM(ev.startTime);
      const end = ev.endTime
        ? formatDateToHHMM(ev.endTime)
        : { label: '', minutes: start.minutes + 60 };
      const effectiveEnd = end.minutes > start.minutes ? end.minutes : start.minutes + 60;
      const isOngoing = !ev.isCompleted && nowMinutes >= start.minutes && nowMinutes < effectiveEnd;
      timelineEntries.push({
        kind: 'EVENT',
        key: `ev-${ev.id}`,
        sortOrder: start.minutes,
        timeLabel: tz ? `${start.label} ${tz}` : start.label,
        title: ev.title,
        isOngoing,
        isCompleted: ev.isCompleted,
        accent: isOngoing || ev.eventType === 'MEETING' || ev.eventType === 'WORK' ? 'terracotta' : 'gold',
        onToggle: () => toggleEvent(ev.id, ev.isCompleted),
        onOpen: () => router.push('/(tabs)/agenda'),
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
    if (!matchesFilter(item.isCompleted)) return;
    const isActive = timer.activeTask?.id === item.taskId;
    const isCancelled = item.task.status === 'CANCELLED';
    const isOngoing = !item.isCompleted && !isCancelled && isActive && timer.isRunning;
    const durationLabel = !item.task.estimatedMinutes
      ? 'Tugas'
      : item.task.estimatedMinutes >= 60 && item.task.estimatedMinutes % 60 === 0
        ? `${item.task.estimatedMinutes / 60} jam`
        : `${item.task.estimatedMinutes} mnt`;

    timelineEntries.push({
      kind: 'TASK',
      key: `task-${item.id}`,
      sortOrder: 2000 + index,
      timeLabel: durationLabel,
      item,
      isOngoing,
      isCompleted: item.isCompleted,
      isCancelled,
      accent: isOngoing || item.task.targetId ? 'terracotta' : 'gold',
    });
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
            onClose={() => setIsAddModalVisible(false)}
            onAddQuickTask={addQuickTask}
            onSelectExistingTask={addTaskToToday}
          />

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
            {/* Hero Focus Command Card */}
            {!isTimerExpanded ? (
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
            ) : (
              <FocusTimerWidget
                mode={timer.mode}
                formattedTime={timer.formattedTime}
                seconds={timer.secondsLeft}
                ready={timer.ready}
                hasSession={timer.hasSession}
                preferences={timer.preferences}
                selectedMinutes={timer.selectedMinutes}
                onFinish={timer.finishTimer}
                isRunning={timer.isRunning}
                activeTask={timer.activeTask}
                progressRatio={timer.progressRatio}
                onChangeMode={timer.changeMode}
                onStart={timer.startTimer}
                onPause={timer.pauseTimer}
                onReset={timer.resetTimer}
                onClearActiveTask={() => timer.setActiveTask(null)}
                onMinimize={() => setIsTimerExpanded(false)}
              />
            )}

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

                    // Task Entry rendered in the exact Rutinitas & Timeline style
                    const { item, isCompleted, isCancelled, isOngoing } = entry;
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
                        setIsTimerExpanded(true);
                      }
                    };

                    return (
                      <View key={entry.key} style={styles.tlRow}>
                        <View style={styles.tlTimeCol}>
                          <AppText
                            variant="labelSmall"
                            tabularNums
                            color={isOngoing ? c.ink : c.muted}
                            style={[styles.tlTimeText, isOngoing && styles.tlTimeOngoing]}
                            numberOfLines={1}
                          >
                            {entry.timeLabel}
                          </AppText>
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
                                      setIsTimerExpanded(true);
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
                                  onPress={() => removeFromToday(item.id)}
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

  // Vertical Timeline Rows (matching reference)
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
  reviewFooterBtn: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: space[2],
    marginTop: space[1],
  },
});
