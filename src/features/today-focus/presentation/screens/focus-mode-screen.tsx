import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react-native';
import { AppBottomSheet, Banner } from '@/shared/ui';
import { layout, radius } from '@/theme/tokens';
import { backOrHome } from '@/shared/utils/back-or-home';
import { taskService } from '@/features/tasks/data/task.service';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { FocusLiquidBlob } from '../components/focus-liquid-blob';
import { SessionReflectionModal } from '../components/session-reflection-modal';
import { useFocusTimer } from '../hooks/use-focus-timer';
import { useTodayFocus } from '../hooks/use-today-focus';

interface StepRow {
  id: string;
  title: string;
  isCompleted: number;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const FocusModeScreen: React.FC = () => {
  const { taskId, taskTitle } = useLocalSearchParams<{
    taskId?: string;
    taskTitle?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const { focusItems, refresh } = useTodayFocus();
  const timer = useFocusTimer({ onSessionRecorded: refresh });
  const appliedParamRef = useRef<{ taskId?: string; hadMatch: boolean }>({ hadMatch: false });
  const userClearedTaskRef = useRef(false);
  const [userClearedTask, setUserClearedTask] = useState(false);
  const reflectionSubmittedRef = useRef(false);

  const [steps, setSteps] = useState<StepRow[]>(() => {
    const initialId = taskId ?? timer.activeTask?.id;
    return initialId ? (taskService.getSnapshotSync?.(initialId)?.steps ?? []) : [];
  });
  const [taskMarkedDone, setTaskMarkedDone] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [modeSheetOpen, setModeSheetOpen] = useState(false);
  const [finishSheetOpen, setFinishSheetOpen] = useState(false);

  const activeTaskId = timer.activeTask?.id ?? null;
  const fallbackParamTitle =
    !userClearedTask && typeof taskTitle === 'string' && taskTitle.trim()
      ? taskTitle.trim()
      : null;
  const displayTaskTitle = timer.activeTask?.title || fallbackParamTitle;

  const loadSteps = useCallback(async (id: string) => {
    try {
      if (!taskService.steps) return;
      const rows = await taskService.steps(id);
      setSteps(rows);
    } catch {
      setSteps([]);
    }
  }, []);

  useEffect(() => {
    userClearedTaskRef.current = false;
    setUserClearedTask(false);
    appliedParamRef.current = { hadMatch: false };
    setTaskMarkedDone(false);
  }, [taskId, taskTitle]);

  useEffect(() => {
    if (!activeTaskId) {
      setSteps([]);
      return;
    }
    void loadSteps(activeTaskId);
  }, [activeTaskId, loadSteps]);

  useEffect(() => {
    if (!taskId || timer.hasSession || userClearedTaskRef.current) return;
    const matched = focusItems.find((item) => item.taskId === taskId);
    if (appliedParamRef.current.taskId === taskId && appliedParamRef.current.hadMatch) return;

    if (matched) {
      appliedParamRef.current = { taskId, hadMatch: true };
      timer.setActiveTask(matched.task);
    } else if (taskTitle && appliedParamRef.current.taskId !== taskId) {
      appliedParamRef.current = { taskId, hadMatch: false };
      timer.setActiveTask({ id: taskId, title: taskTitle });
    }
  }, [taskId, taskTitle, focusItems, timer]);

  const handleToggleStep = async (stepId: string) => {
    if (!activeTaskId || !taskService.toggleStep) return;
    try {
      await taskService.toggleStep(stepId);
      await loadSteps(activeTaskId);
    } catch {
      // Abaikan kegagalan sementara
    }
  };

  const handleMarkTaskDone = async () => {
    if (!activeTaskId || !taskService.setStatus) return;
    try {
      await taskService.setStatus(activeTaskId, 'COMPLETED');
      setTaskMarkedDone(true);
      await refresh();
    } catch {
      // Abaikan jika tugas tidak ditemukan di tabel tasks
    }
  };

  const completedStepsCount = steps.filter((s) => Boolean(s.isCompleted)).length;
  const horizontalPad = width >= layout.wideBreakpoint ? 24 : 20;

  // Label mode untuk pil kaca di bawah header ("Pomodoro 45m", "Deep Flow 50m", "Bebas")
  const pomodoroMins =
    timer.mode === 'POMODORO' && timer.selectedMinutes
      ? timer.selectedMinutes
      : timer.preferences.pomodoroMinutes;
  const deepFlowMins =
    timer.mode === 'DEEP_FLOW' && timer.selectedMinutes
      ? timer.selectedMinutes
      : timer.preferences.deepFlowMinutes;

  const modeBadgeLabel =
    timer.mode === 'STOPWATCH'
      ? 'Bebas'
      : timer.mode === 'DEEP_FLOW'
        ? `Deep Flow ${deepFlowMins}m`
        : `Pomodoro ${pomodoroMins}m`;

  const statusLabel = timer.isRunning
    ? 'Fokus berjalan'
    : timer.hasSession
      ? 'Fokus dijeda'
      : 'Siap fokus';

  const subLabel = timer.mode === 'STOPWATCH' ? 'berjalan' : 'tersisa';

  const totalSec = Math.max(0, Math.round((timer.selectedMinutes || 0) * 60));
  const elapsedSec =
    timer.elapsedSeconds !== undefined
      ? timer.elapsedSeconds
      : timer.mode === 'STOPWATCH'
        ? timer.secondsLeft
        : Math.max(0, totalSec - timer.secondsLeft);

  // Fraksi tinggi cairan Citron (tersisa saat countdown; penuh lembut saat idle; progres halus saat stopwatch)
  const liquidFraction =
    timer.mode === 'STOPWATCH'
      ? timer.hasSession
        ? Math.min(0.8, 0.35 + (elapsedSec / 3600) * 0.45)
        : 0.62
      : timer.hasSession
        ? Math.max(0.08, Math.min(0.84, 1 - timer.progressRatio))
        : 0.72;

  const progressCaption =
    timer.mode === 'STOPWATCH'
      ? timer.hasSession
        ? `Berjalan ${formatMMSS(elapsedSec)} (mode bebas)`
        : 'Mode bebas · Ketuk Mulai fokus'
      : timer.hasSession
        ? `Berjalan ${formatMMSS(elapsedSec)} dari ${formatMMSS(totalSec)}`
        : `Durasi target ${formatMMSS(totalSec)}`;

  const blobSize = Math.min(286, Math.max(236, Math.round(Math.min(width - 76, height * 0.35))));
  const visibleSteps = drawerExpanded ? steps : steps.slice(0, 1);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <View style={styles.column}>
        {/* PANGGUNG UTAMA DEEP PETROL */}
        <View
          style={[
            styles.sanctuary,
            {
              paddingTop: insets.top + 10,
              paddingHorizontal: horizontalPad,
            },
          ]}
        >
          {/* 1. Header (< Ruang fokus) */}
          <View style={styles.topBar}>
            <Pressable
              onPress={backOrHome}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              hitSlop={6}
              style={({ pressed }) => [styles.backCircleBtn, pressed && styles.glassPressed]}
            >
              <ChevronLeft size={22} color={botanical.ivory} strokeWidth={2.4} />
            </Pressable>
            <Text accessibilityRole="header" style={styles.topTitle}>
              Ruang fokus
            </Text>
          </View>

          {/* 2. Pil Kaca Tugas & Mode (• belajar  Pomodoro 45m) */}
          <Pressable
            onPress={() => {
              if (!timer.hasSession) setModeSheetOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${displayTaskTitle ?? 'Fokus mandiri'}, ${modeBadgeLabel}${
              timer.hasSession ? ', mode dikunci selama sesi berjalan' : ', ketuk untuk ubah mode'
            }`}
            style={({ pressed }) => [
              styles.contextPill,
              !timer.hasSession && pressed && styles.glassPressed,
            ]}
          >
            <View style={styles.contextDot} />
            <Text style={styles.contextTask} numberOfLines={1}>
              {displayTaskTitle ?? 'Fokus mandiri'}
            </Text>
            <Text style={styles.contextMode} numberOfLines={1}>
              {modeBadgeLabel}
            </Text>
          </Pressable>

          {timer.error ? (
            <View style={styles.errorWrap}>
              <Banner
                variant="error"
                message={timer.error}
                actionText="Coba lagi"
                onActionPress={timer.retry}
              />
            </View>
          ) : null}

          {/* 3. Wadah Cairan 10-Kelopak & Keterangan Waktu Berjalan */}
          <View style={styles.vesselCenter}>
            <FocusLiquidBlob
              size={blobSize}
              liquidFraction={liquidFraction}
              statusLabel={statusLabel}
              formattedTime={timer.formattedTime}
              subLabel={subLabel}
              isRunning={timer.isRunning}
            />

            <Text style={styles.elapsedCaption} numberOfLines={1}>
              {progressCaption}
            </Text>
          </View>

          {/* 4. Bar Kontrol Utama ([ ⏸ Jeda ] | [ Akhiri ]) */}
          <View style={styles.controlsRow}>
            <Pressable
              disabled={!timer.ready}
              onPress={timer.isRunning ? timer.pauseTimer : timer.startTimer}
              accessibilityRole="button"
              accessibilityLabel={
                timer.isRunning
                  ? 'Jeda sesi fokus'
                  : timer.hasSession
                    ? 'Lanjutkan sesi fokus'
                    : 'Mulai sesi fokus'
              }
              style={({ pressed }) => [
                styles.primaryCitronBtn,
                !timer.ready && styles.disabled,
                pressed && styles.dockPressed,
              ]}
            >
              {timer.isRunning ? (
                <Pause size={18} color={botanical.petrol} fill={botanical.petrol} />
              ) : (
                <Play size={18} color={botanical.petrol} fill={botanical.petrol} />
              )}
              <Text style={styles.primaryCitronText}>
                {!timer.ready
                  ? 'Memuat…'
                  : timer.isRunning
                    ? 'Jeda'
                    : timer.hasSession
                      ? 'Lanjut'
                      : 'Mulai fokus'}
              </Text>
            </Pressable>

            {timer.hasSession ? (
              <Pressable
                disabled={!timer.ready}
                onPress={() => setFinishSheetOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Akhiri sesi fokus"
                style={({ pressed }) => [
                  styles.secondaryOutlineBtn,
                  !timer.ready && styles.disabled,
                  pressed && styles.glassPressed,
                ]}
              >
                <Text style={styles.secondaryOutlineText}>Akhiri</Text>
              </Pressable>
            ) : (
              <Pressable
                disabled={!timer.ready}
                onPress={() => setModeSheetOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Atur mode dan durasi fokus"
                style={({ pressed }) => [
                  styles.secondaryOutlineBtn,
                  !timer.ready && styles.disabled,
                  pressed && styles.glassPressed,
                ]}
              >
                <Text style={styles.secondaryOutlineText}>Durasi</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* 5. LACI BAWAH IVORY: LANGKAH KECIL */}
        <View
          style={[
            styles.stepsDrawer,
            {
              paddingHorizontal: horizontalPad + 2,
              paddingBottom: Math.max(insets.bottom, 14) + 6,
            },
          ]}
        >
          <Pressable
            onPress={() => setDrawerExpanded((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={
              drawerExpanded ? 'Ciutkan daftar langkah kecil' : 'Perluas daftar langkah kecil'
            }
            style={styles.drawerHandleHit}
          >
            <View style={styles.drawerHandle} />
          </Pressable>

          <Pressable
            onPress={() => setDrawerExpanded((v) => !v)}
            accessibilityRole="button"
            style={styles.drawerHeaderRow}
          >
            <View style={styles.drawerHeaderCopy}>
              <Text style={styles.drawerTitle}>Langkah kecil</Text>
              <Text style={styles.drawerSubtitle}>
                {steps.length > 0
                  ? `${completedStepsCount} dari ${steps.length} selesai`
                  : activeTaskId
                    ? 'Belum ada langkah kecil untuk tugas ini'
                    : 'Fokus mandiri tanpa daftar langkah'}
              </Text>
            </View>

            {drawerExpanded && activeTaskId ? (
              <Pressable
                disabled={taskMarkedDone}
                onPress={() => void handleMarkTaskDone()}
                accessibilityRole="button"
                accessibilityLabel="Tandai tugas aktif selesai"
                style={({ pressed }) => [
                  styles.taskDonePill,
                  taskMarkedDone && styles.taskDonePillFinished,
                  pressed && styles.pressed,
                ]}
              >
                <Check size={14} color={botanical.petrol} strokeWidth={2.7} />
                <Text style={styles.taskDonePillText}>
                  {taskMarkedDone ? 'Tuntas' : 'Selesai'}
                </Text>
              </Pressable>
            ) : null}
          </Pressable>

          {visibleSteps.length > 0 ? (
            <ScrollView
              style={drawerExpanded ? styles.drawerScrollExpanded : undefined}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={styles.stepsList}>
                {visibleSteps.map((step) => {
                  const done = Boolean(step.isCompleted);
                  return (
                    <Pressable
                      key={step.id}
                      onPress={() => void handleToggleStep(step.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: done }}
                      accessibilityLabel={
                        (done ? 'Buka kembali langkah ' : 'Selesaikan langkah ') + step.title
                      }
                      style={({ pressed }) => [styles.stepRow, pressed && styles.pressed]}
                    >
                      <View style={[styles.stepCheckbox, done && styles.stepCheckboxChecked]}>
                        {done ? (
                          <Check size={15} color={botanical.petrol} strokeWidth={3} />
                        ) : null}
                      </View>
                      <Text
                        style={[styles.stepLabel, done && styles.stepLabelDone]}
                        numberOfLines={drawerExpanded ? 3 : 1}
                      >
                        {step.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          ) : null}
        </View>
      </View>

      {/* SHEET: PENGATURAN MODE & DURASI (SAAT IDLE) */}
      <AppBottomSheet
        visible={modeSheetOpen}
        onClose={() => setModeSheetOpen(false)}
        title="Mode & durasi fokus"
        subtitle={
          timer.activeTask
            ? `Tugas aktif: ${timer.activeTask.title}`
            : 'Pilih ritme fokus yang paling nyaman'
        }
      >
        <View style={styles.sheetStack}>
          <View style={styles.modeGrid}>
            {[
              {
                key: 'QUICK_5',
                title: '5m cepat',
                sub: 'Mulai ringan',
                active: timer.mode === 'POMODORO' && timer.selectedMinutes === 5,
                onPress: () => {
                  timer.changeMode('POMODORO', 5);
                  setModeSheetOpen(false);
                },
              },
              {
                key: 'POMODORO',
                title: `Pomodoro ${timer.preferences.pomodoroMinutes}m`,
                sub: 'Ritme standar',
                active:
                  timer.mode === 'POMODORO' &&
                  timer.selectedMinutes === timer.preferences.pomodoroMinutes,
                onPress: () => {
                  timer.changeMode('POMODORO', timer.preferences.pomodoroMinutes);
                  setModeSheetOpen(false);
                },
              },
              {
                key: 'DEEP_FLOW',
                title: `Deep Flow ${timer.preferences.deepFlowMinutes}m`,
                sub: 'Fokus mendalam',
                active: timer.mode === 'DEEP_FLOW',
                onPress: () => {
                  timer.changeMode('DEEP_FLOW', timer.preferences.deepFlowMinutes);
                  setModeSheetOpen(false);
                },
              },
              {
                key: 'STOPWATCH',
                title: 'Bebas',
                sub: 'Tanpa batas waktu',
                active: timer.mode === 'STOPWATCH',
                onPress: () => {
                  timer.changeMode('STOPWATCH');
                  setModeSheetOpen(false);
                },
              },
            ].map((opt) => (
              <Pressable
                key={opt.key}
                onPress={opt.onPress}
                accessibilityRole="button"
                accessibilityState={{ selected: opt.active }}
                style={({ pressed }) => [
                  styles.modeOption,
                  opt.active && styles.modeOptionActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.modeOptionTitle, opt.active && styles.modeOptionTitleActive]}>
                  {opt.title}
                </Text>
                <Text style={[styles.modeOptionSub, opt.active && styles.modeOptionSubActive]}>
                  {opt.sub}
                </Text>
              </Pressable>
            ))}
          </View>

          {displayTaskTitle ? (
            <Pressable
              onPress={() => {
                userClearedTaskRef.current = true;
                setUserClearedTask(true);
                timer.setActiveTask(null);
                setModeSheetOpen(false);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.clearTaskRow, pressed && styles.pressed]}
            >
              <Text style={styles.clearTaskText}>Lepas tugas (fokus mandiri)</Text>
              <ChevronRight size={16} color={botanical.muted} />
            </Pressable>
          ) : null}
        </View>
      </AppBottomSheet>

      {/* SHEET: AKHIRI SESI FOKUS */}
      <AppBottomSheet
        visible={finishSheetOpen}
        onClose={() => setFinishSheetOpen(false)}
        title="Akhiri sesi fokus?"
        subtitle={progressCaption}
      >
        <View style={styles.menuCard}>
          <Pressable
            onPress={() => {
              setFinishSheetOpen(false);
              timer.finishTimer();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuCopy}>
              <Text style={styles.menuTitle}>Akhiri & catat sesi</Text>
              <Text style={styles.menuSub}>Simpan durasi fokus dan isi refleksi singkat</Text>
            </View>
            <ChevronRight size={16} color={botanical.muted} />
          </Pressable>

          <View style={styles.menuDivider} />

          <Pressable
            onPress={() => {
              setFinishSheetOpen(false);
              Alert.alert(
                'Batalkan sesi fokus?',
                'Waktu fokus pada sesi ini tidak akan dicatat.',
                [
                  { text: 'Lanjut fokus', style: 'cancel' },
                  {
                    text: 'Batalkan sesi',
                    style: 'destructive',
                    onPress: () => {
                      timer.cancelTimer();
                      backOrHome();
                    },
                  },
                ]
              );
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuCopy}>
              <Text style={[styles.menuTitle, { color: botanical.coral }]}>Batalkan sesi</Text>
              <Text style={styles.menuSub}>Keluar tanpa mencatat waktu fokus</Text>
            </View>
          </Pressable>
        </View>
      </AppBottomSheet>

      {/* REFLECTION MODAL */}
      {timer.reflection ? (
        <SessionReflectionModal
          key={timer.reflection.id}
          visible
          durationMinutes={Math.floor(timer.reflection.elapsedMs / 60_000)}
          taskTitle={timer.reflection.taskTitle ?? undefined}
          onClose={() => {
            if (!reflectionSubmittedRef.current) {
              timer.dismissReflection();
            }
            reflectionSubmittedRef.current = false;
            backOrHome();
          }}
          onSubmit={async (reflection) => {
            await timer.saveReflection(reflection);
            reflectionSubmittedRef.current = true;
          }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: botanical.petrol,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    justifyContent: 'space-between',
  },
  sanctuary: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'space-between',
    paddingBottom: 22,
  },

  /* ── TOP BAR & CONTEXT PILL ────────────────────────────────── */
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  backCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: botanical.petrolGlass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 24,
    lineHeight: 28,
    color: botanical.ivory,
    letterSpacing: -0.4,
  },
  contextPill: {
    alignSelf: 'flex-start',
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: botanical.petrolOutline,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxWidth: '100%',
  },
  contextDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: botanical.peach,
  },
  contextTask: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 19,
    color: botanical.ivory,
    flexShrink: 1,
  },
  contextMode: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 19,
    color: botanical.mutedOnPetrol,
  },
  errorWrap: {
    marginTop: 10,
  },

  /* ── CENTER VESSEL & ELAPSED ───────────────────────────────── */
  vesselCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 8,
  },
  elapsedCaption: {
    fontFamily: botanicalFont.semibold,
    fontSize: 14,
    lineHeight: 19,
    color: 'rgba(246, 239, 223, 0.88)',
    fontVariant: ['tabular-nums'],
    zIndex: 2,
  },

  /* ── CONTROLS ROW ──────────────────────────────────────────── */
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 2,
  },
  primaryCitronBtn: {
    flex: 1.45,
    minHeight: 58,
    borderRadius: radius.pill,
    backgroundColor: botanical.citron,
    borderBottomWidth: 3.5,
    borderBottomColor: botanical.citronEdge,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  primaryCitronText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 17,
    color: botanical.petrol,
  },
  secondaryOutlineBtn: {
    flex: 0.9,
    minHeight: 58,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(13, 47, 58, 0.35)',
    borderWidth: 1.5,
    borderColor: 'rgba(246, 239, 223, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryOutlineText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 16,
    color: botanical.ivory,
  },

  /* ── IVORY BOTTOM STEPS DRAWER ─────────────────────────────── */
  stepsDrawer: {
    backgroundColor: botanical.ivory,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingTop: 10,
  },
  drawerHandleHit: {
    alignItems: 'center',
    paddingVertical: 6,
    marginBottom: 4,
  },
  drawerHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#D5C9B0',
  },
  drawerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  drawerHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  drawerTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 26,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  drawerSubtitle: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 17,
    color: botanical.muted,
  },
  taskDonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: botanical.citron,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  taskDonePillFinished: {
    backgroundColor: botanical.tealSoft,
  },
  taskDonePillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.petrol,
  },
  drawerScrollExpanded: {
    maxHeight: 220,
  },
  stepsList: {
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 46,
    paddingVertical: 4,
  },
  stepCheckbox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: botanical.petrol,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCheckboxChecked: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
  },
  stepLabel: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 17,
    lineHeight: 22,
    color: botanical.ink,
  },
  stepLabelDone: {
    textDecorationLine: 'line-through',
    color: botanical.muted,
  },

  /* ── SHEETS ────────────────────────────────────────────────── */
  sheetStack: {
    gap: 12,
  },
  modeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  modeOption: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 72,
    borderRadius: 20,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'center',
    gap: 2,
  },
  modeOptionActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  modeOptionTitle: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 15,
    color: botanical.ink,
  },
  modeOptionTitleActive: {
    color: botanical.citron,
  },
  modeOptionSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    color: botanical.muted,
  },
  modeOptionSubActive: {
    color: botanical.mutedOnPetrol,
  },
  clearTaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  clearTaskText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    color: botanical.ink,
  },
  menuCard: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 13,
    minHeight: 54,
  },
  menuCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  menuTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ink,
  },
  menuSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    color: botanical.muted,
  },
  menuDivider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    opacity: 0.9,
  },
  disabled: {
    opacity: 0.5,
  },
  glassPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.93 }],
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }],
  },
  dockPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.94 }],
  },
});
