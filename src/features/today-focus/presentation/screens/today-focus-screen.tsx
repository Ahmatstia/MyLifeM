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
  CalendarDays,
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
  SproutCheck,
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

  const progressPercent =
    focusItems.length > 0 ? Math.round((completedCount / focusItems.length) * 100) : 0;

  // Ringkasan jadwal terdekat hari ini
  const activeOccurrences = weeklyOccurrences.filter((occ) => !occ.isCancelled);
  const openEvents = events.filter((ev) => !ev.isCompleted);
  const openRoutines = activeOccurrences.filter((occ) => !occ.isCompleted);
  const totalOpenSchedule = openEvents.length + openRoutines.length;

  const nextScheduleLabel = (() => {
    if (openEvents.length > 0) {
      const ev = openEvents[0];
      const time = ev.isAllDay
        ? 'Sepanjang hari'
        : new Date(ev.startTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      return `${time} · ${ev.title}`;
    }
    if (openRoutines.length > 0) {
      const occ = openRoutines[0];
      return `${occ.schedule.startTime} · ${occ.schedule.title}`;
    }
    return null;
  })();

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
  const visibleTasks = focusItems.filter((item) => matchesFilter(item.isCompleted));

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

            {/* Slim Upcoming Schedule Pill */}
            {nextScheduleLabel && (
              <Pressable
                onPress={() => router.push('/(tabs)/agenda')}
                accessibilityRole="button"
                accessibilityLabel={`Jadwal terdekat hari ini: ${nextScheduleLabel}. Buka kalender.`}
                style={({ pressed }) => [styles.schedulePill, pressed && styles.keyPressed]}
              >
                <View style={styles.scheduleIconWrap}>
                  <CalendarDays size={14} color={c.peachInk} />
                </View>
                <AppText variant="labelMedium" color={c.ink} numberOfLines={1} style={{ flex: 1 }}>
                  {nextScheduleLabel}
                </AppText>
                {totalOpenSchedule > 1 && (
                  <View style={styles.scheduleCountPill}>
                    <AppText variant="labelSmall" color={c.peachInk} tabularNums>
                      +{totalOpenSchedule - 1}
                    </AppText>
                  </View>
                )}
                <ChevronRight size={15} color={c.muted} />
              </Pressable>
            )}

            {/* Task Section Header + Progress */}
            <View style={styles.sectionHeaderBlock}>
              <View style={styles.sectionHeaderRow}>
                <AppText variant="titleLarge" accessibilityRole="header" style={styles.sectionHeading}>
                  Tugas hari ini
                </AppText>
                {focusItems.length > 0 && (
                  <View style={styles.progressBadge}>
                    <AppText variant="labelSmall" color={c.mintInk} tabularNums style={{ fontFamily: fontFamily.semibold }}>
                      {completedCount}/{focusItems.length} tuntas
                    </AppText>
                  </View>
                )}
              </View>
              {focusItems.length > 0 && (
                <View style={styles.headerProgressTrack}>
                  <View
                    style={[
                      styles.headerProgressFill,
                      { width: `${progressPercent}%` },
                    ]}
                  />
                </View>
              )}
            </View>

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

            {/* Task List / Empty State */}
            {visibleTasks.length === 0 ? (
              <View style={styles.emptyPlan}>
                <View style={styles.emptyIcon}>
                  <Check size={22} color={c.mintInk} />
                </View>
                <AppText variant="titleMedium" color={c.ink}>
                  {focusItems.length === 0
                    ? 'Hari ini masih terbuka'
                    : planFilter === 'DONE'
                      ? 'Belum ada yang selesai'
                      : 'Semua tugas hari ini tuntas'}
                </AppText>
                <AppText variant="bodySmall" color={c.muted} align="center">
                  {focusItems.length === 0
                    ? 'Pilih tugas yang sudah ada atau catat satu hal yang ingin kamu selesaikan hari ini.'
                    : planFilter === 'DONE'
                      ? 'Tugas yang kamu centang akan terkumpul di sini.'
                      : 'Waktunya istirahat sejenak atau tambah rencana baru.'}
                </AppText>
                {focusItems.length === 0 && (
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
              <View style={styles.planList}>
                {visibleTasks.map((item) => {
                  const isCompleted = item.isCompleted;
                  const isCancelled = item.task.status === 'CANCELLED';
                  const isActive = timer.activeTask?.id === item.taskId;

                  const durationLabel = !item.task.estimatedMinutes
                    ? ''
                    : item.task.estimatedMinutes >= 60 && item.task.estimatedMinutes % 60 === 0
                      ? `${item.task.estimatedMinutes / 60} jam`
                      : `${item.task.estimatedMinutes} mnt`;

                  let detail = durationLabel;
                  if (isCancelled) detail = 'Dibatalkan';
                  else if (isCompleted) detail = 'Selesai dikerjakan';
                  else if (isActive && timer.isRunning) detail = 'Fokus berjalan';

                  const isFromManagedTask =
                    !item.task.targetId && item.task.id.startsWith('mtask-');
                  const dotColor = item.task.targetId
                    ? c.goldInk
                    : isFromManagedTask
                      ? c.skyInk
                      : c.lilacInk;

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
                    <View
                      key={item.id}
                      style={[
                        styles.taskCard,
                        isActive && timer.isRunning && styles.taskCardRunning,
                        (isCompleted || isCancelled) && styles.completedCard,
                      ]}
                    >
                      <View style={styles.checkWrap}>
                        <SproutCheck
                          checked={isCompleted}
                          onPress={() => toggleTask(item.taskId, isCompleted || isCancelled)}
                          accessibilityLabel={
                            (isCompleted || isCancelled ? 'Buka kembali ' : 'Selesaikan ') +
                            item.task.title
                          }
                          size={22}
                        />
                      </View>

                      <Pressable
                        onPress={handleRowPress}
                        accessibilityRole="button"
                        accessibilityLabel={`Buka ${originKicker}: ${item.task.title}`}
                        style={({ pressed }) => [styles.taskCopy, pressed && styles.keyPressed]}
                      >
                        <AppText
                          style={[
                            styles.taskTitle,
                            isCompleted && styles.taskTitleDone,
                            isCancelled && styles.taskTitleCancelled,
                          ]}
                          numberOfLines={largeText ? undefined : 2}
                        >
                          {item.task.title}
                        </AppText>
                        <View style={styles.metaRow}>
                          <View style={[styles.originDot, { backgroundColor: dotColor }]} />
                          <AppText
                            variant="bodySmall"
                            color={c.muted}
                            style={styles.metaCaption}
                            numberOfLines={1}
                          >
                            {detail ? `${originKicker} · ${detail}` : originKicker}
                          </AppText>
                        </View>
                      </Pressable>

                      <View style={styles.taskActions}>
                        {isCompleted || isCancelled ? null : isActive && timer.isRunning ? (
                          <Pressable
                            onPress={timer.pauseTimer}
                            accessibilityRole="button"
                            accessibilityLabel={'Jeda fokus ' + item.task.title}
                            hitSlop={4}
                            style={[styles.iconActionBtn, styles.iconActionBtnActive]}
                          >
                            <Pause size={15} color={c.ink} strokeWidth={2.5} />
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={() => {
                              if (!timer.hasSession) timer.setActiveTask(item.task);
                              setIsTimerExpanded(true);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={'Mulai fokus ' + item.task.title}
                            hitSlop={4}
                            style={({ pressed }) => [styles.iconActionBtn, pressed && styles.keyPressed]}
                          >
                            <Play size={14} color={c.ink} fill={c.ink} strokeWidth={2} />
                          </Pressable>
                        )}

                        <Pressable
                          onPress={() => removeFromToday(item.id)}
                          accessibilityRole="button"
                          accessibilityLabel={'Hapus ' + item.task.title}
                          hitSlop={4}
                          style={({ pressed }) => [styles.dismissBtn, pressed && styles.keyPressed]}
                        >
                          <X size={15} color={s.inkSubtle} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Quiet Review Footer */}
            {(focusItems.length > 0 || completedMinutes > 0) && (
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

  // Slim Schedule Pill
  schedulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  scheduleIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: c.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleCountPill: {
    backgroundColor: c.peach,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },

  // Task Section Header
  sectionHeaderBlock: {
    gap: space[2],
    marginTop: space[1],
  },
  sectionHeaderRow: {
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
    minHeight: 36,
    borderRadius: 11,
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
    padding: space[5],
    borderRadius: 22,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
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

  // Unified Crisp Task Cards
  planList: { gap: space[2] },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: space[2],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  taskCardRunning: {
    borderColor: c.gold,
    backgroundColor: '#FFFDF7',
  },
  completedCard: {
    backgroundColor: c.completed,
    borderColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  checkWrap: {
    width: 36,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCopy: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    justifyContent: 'center',
    gap: 3,
  },
  taskTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: c.ink,
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: c.muted,
  },
  taskTitleCancelled: {
    textDecorationLine: 'line-through',
    color: c.muted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  originDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  metaCaption: {
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
  taskActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionBtnActive: {
    backgroundColor: c.gold,
    borderColor: c.gold,
  },
  dismissBtn: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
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
