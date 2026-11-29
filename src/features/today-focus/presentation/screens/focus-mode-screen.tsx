import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen, AppText, FormScreenHeader, Banner } from '@/shared/ui';
import { todayColors as c } from '@/theme/today';
import { space } from '@/theme/tokens';
import { backOrHome } from '@/shared/utils/back-or-home';
import { FocusTimerWidget } from '../components/focus-timer-widget';
import { SessionReflectionModal } from '../components/session-reflection-modal';
import { useFocusTimer } from '../hooks/use-focus-timer';
import { useTodayFocus } from '../hooks/use-today-focus';

export const FocusModeScreen: React.FC = () => {
  const { taskId, taskTitle } = useLocalSearchParams<{
    taskId?: string;
    taskTitle?: string;
  }>();

  const { focusItems, refresh } = useTodayFocus();
  const timer = useFocusTimer({ onSessionRecorded: refresh });

  useEffect(() => {
    if (!taskId || timer.hasSession) return;
    if (timer.activeTask?.id === taskId) return;

    const matched = focusItems.find((item) => item.taskId === taskId);
    if (matched) {
      timer.setActiveTask(matched.task);
    } else if (taskTitle) {
      timer.setActiveTask({ id: taskId, title: taskTitle });
    }
  }, [taskId, taskTitle, focusItems, timer]);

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
              timer.dismissReflection();
              backOrHome();
            }}
            onSubmit={async (reflection) => {
              await timer.saveReflection(reflection);
              backOrHome();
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
          onClearActiveTask={() => timer.setActiveTask(null)}
        />

        <AppText variant="bodySmall" color={c.muted} align="center" style={styles.whisperText}>
          {timer.isRunning
            ? 'Fokus pada satu hal di depanmu. Dunia luar bisa menunggu sebentar.'
            : 'Atur durasi di atas, lalu tekan Mulai Fokus saat kamu siap.'}
        </AppText>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: c.paper,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    gap: space[4],
    paddingVertical: space[2],
  },
  whisperText: {
    paddingHorizontal: space[4],
    lineHeight: 20,
  },
});
