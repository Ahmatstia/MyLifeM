import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { Screen, AppText, FormScreenHeader, Banner, SproutCheck } from '@/shared/ui';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import { backOrHome } from '@/shared/utils/back-or-home';
import { taskService } from '@/features/tasks/data/task.service';
import { FocusTimerWidget } from '../components/focus-timer-widget';
import { SessionReflectionModal } from '../components/session-reflection-modal';
import { useFocusTimer } from '../hooks/use-focus-timer';
import { useTodayFocus } from '../hooks/use-today-focus';

interface StepRow {
  id: string;
  title: string;
  isCompleted: number;
}

export const FocusModeScreen: React.FC = () => {
  const { taskId, taskTitle } = useLocalSearchParams<{
    taskId?: string;
    taskTitle?: string;
  }>();

  const { focusItems, refresh } = useTodayFocus();
  const timer = useFocusTimer({ onSessionRecorded: refresh });
  const appliedParamRef = useRef<{ taskId?: string; hadMatch: boolean }>({ hadMatch: false });
  const userClearedTaskRef = useRef(false);
  const reflectionSubmittedRef = useRef(false);
  const [steps, setSteps] = useState<StepRow[]>([]);
  const [taskMarkedDone, setTaskMarkedDone] = useState(false);

  const activeTaskId = timer.activeTask?.id ?? null;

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
    appliedParamRef.current = { hadMatch: false };
    setTaskMarkedDone(false);
  }, [taskId]);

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

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      overlay={
        timer.reflection ? (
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
        ) : undefined
      }
    >
      <FormScreenHeader title="Ruang Fokus" onBack={backOrHome} />

      {timer.error && (
        <Banner
          variant="error"
          message={timer.error}
          actionText="Coba lagi"
          onActionPress={timer.retry}
        />
      )}

      <View style={styles.centerStage}>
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
          onCancel={() => {
            timer.cancelTimer();
            backOrHome();
          }}
          onClearActiveTask={() => {
            userClearedTaskRef.current = true;
            timer.setActiveTask(null);
          }}
        />

        {/* Panel Langkah Kecil saat fokus pada sebuah tugas */}
        {activeTaskId && (
          <View style={styles.companionCard}>
            <View style={styles.companionHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
                  PANDUAN TUGAS AKTIF
                </AppText>
                <AppText variant="titleSmall" color={c.ink} numberOfLines={1}>
                  {steps.length > 0
                    ? `Langkah kecil · ${completedStepsCount}/${steps.length} selesai`
                    : 'Selesaikan tugas saat sesi tuntas'}
                </AppText>
              </View>

              {!taskMarkedDone ? (
                <Pressable
                  onPress={() => void handleMarkTaskDone()}
                  accessibilityRole="button"
                  accessibilityLabel="Tandai tugas aktif selesai"
                  style={({ pressed }) => [styles.doneChip, pressed && styles.pressed]}
                >
                  <CheckCircle2 size={14} color={c.mintInk} strokeWidth={2.3} />
                  <AppText variant="labelSmall" color={c.mintInk} style={styles.doneChipText}>
                    Selesai
                  </AppText>
                </Pressable>
              ) : (
                <View style={styles.doneChip}>
                  <CheckCircle2 size={14} color={c.mintInk} strokeWidth={2.5} />
                  <AppText variant="labelSmall" color={c.mintInk} style={styles.doneChipText}>
                    Tuntas
                  </AppText>
                </View>
              )}
            </View>

            {steps.length > 0 && (
              <View style={styles.stepList}>
                {steps.map((step) => {
                  const done = Boolean(step.isCompleted);
                  return (
                    <View key={step.id} style={styles.stepRow}>
                      <SproutCheck
                        checked={done}
                        onPress={() => void handleToggleStep(step.id)}
                        accessibilityLabel={(done ? 'Buka kembali langkah ' : 'Selesaikan langkah ') + step.title}
                        size={20}
                      />
                      <AppText
                        variant="bodySmall"
                        color={done ? c.muted : c.ink}
                        style={[styles.stepText, done && styles.strike]}
                      >
                        {step.title}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        <AppText variant="bodySmall" color={c.muted} align="center" style={styles.whisperText}>
          {timer.isRunning
            ? 'Fokus pada satu hal di depanmu. Dunia luar bisa menunggu sebentar.'
            : 'Pilih durasi yang nyaman di atas, lalu tekan Mulai Fokus saat siap.'}
        </AppText>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: c.paper,
  },
  pressed: {
    opacity: 0.78,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    gap: space[4],
    paddingVertical: space[2],
  },
  companionCard: {
    backgroundColor: c.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.line,
    padding: 16,
    gap: 12,
  },
  companionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  eyebrow: {
    letterSpacing: 0.8,
    fontFamily: fontFamily.semibold,
  },
  doneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.mint,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  doneChipText: {
    fontFamily: fontFamily.semibold,
  },
  stepList: {
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepText: {
    flex: 1,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  whisperText: {
    paddingHorizontal: space[4],
    lineHeight: 20,
  },
});
