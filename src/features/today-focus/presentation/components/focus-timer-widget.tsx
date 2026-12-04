import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  View,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import {
  Play,
  Pause,
  RotateCcw,
  X,
  ChevronUp,
  Check,
  Lock,
  Sparkles,
} from 'lucide-react-native';
import { todayColors as c } from '@/theme/today';
import { space, fontFamily, radius, touchTarget } from '@/theme/tokens';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import type { UserSettingsEntity } from '@/features/settings/domain/entities/settings.entity';
import { DEFAULT_SETTINGS } from '@/features/settings/domain/entities/settings.entity';
import { AppText } from '@/shared/ui/app-text';
import type {
  FocusTimerMode,
  TaskEntity,
} from '../../domain/entities/daily-focus.entity';

export interface FocusTimerWidgetProps {
  ready?: boolean;
  hasSession?: boolean;
  selectedMinutes?: number;
  preferences?: UserSettingsEntity;
  onFinish?: () => void;
  mode: FocusTimerMode;
  formattedTime: string;
  seconds?: number;
  isRunning: boolean;
  activeTask: Pick<TaskEntity, 'id' | 'title'> | null;
  progressRatio: number;
  onChangeMode: (mode: FocusTimerMode, minutes?: number) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onCancel?: () => void;
  onClearActiveTask?: () => void;
  onMinimize?: () => void;
  style?: ViewStyle;
}

const DIAL_SIZE = 224;
const DIAL_CENTER = DIAL_SIZE / 2;
const RING_RADIUS = 92;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const dialTicks = Array.from({ length: 48 }, (_, i) => {
  const angle = (i * 360) / 48;
  const major = i % 4 === 0;
  return (
    <Line
      key={i}
      x1={DIAL_CENTER}
      y1={major ? 8 : 11}
      x2={DIAL_CENTER}
      y2={major ? 16 : 15}
      transform={`rotate(${angle} ${DIAL_CENTER} ${DIAL_CENTER})`}
      stroke={major ? c.muted : c.line}
      strokeWidth={major ? 2 : 1.2}
      strokeLinecap="round"
      opacity={major ? 0.55 : 0.7}
    />
  );
});

export const FocusTimerWidget: React.FC<FocusTimerWidgetProps> = ({
  ready = true,
  hasSession = false,
  selectedMinutes,
  preferences = DEFAULT_SETTINGS,
  onFinish,
  mode,
  formattedTime,
  seconds,
  isRunning,
  activeTask,
  progressRatio,
  onChangeMode,
  onStart,
  onPause,
  onReset,
  onCancel,
  onClearActiveTask,
  onMinimize,
  style,
}) => {
  const { width, fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;
  const reducedMotion = useReducedMotion();

  const [pulseAnim] = useState(() => new Animated.Value(0));
  const [orbitAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!isRunning || reducedMotion) {
      pulseAnim.setValue(0);
      orbitAnim.setValue(0);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const orbitLoop = Animated.loop(
      Animated.timing(orbitAnim, {
        toValue: 1,
        duration: 12000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    pulseLoop.start();
    orbitLoop.start();

    return () => {
      pulseLoop.stop();
      orbitLoop.stop();
    };
  }, [isRunning, reducedMotion, pulseAnim, orbitAnim]);

  const auraScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.07],
  });
  const auraOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.22, 0.55],
  });
  const orbitRotate = orbitAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const pomodoroMins =
    mode === 'POMODORO' && selectedMinutes !== undefined
      ? selectedMinutes
      : preferences.pomodoroMinutes;
  const deepFlowMins =
    mode === 'DEEP_FLOW' && selectedMinutes !== undefined
      ? selectedMinutes
      : preferences.deepFlowMinutes;

  const clampedProgress =
    mode === 'STOPWATCH'
      ? isRunning || hasSession
        ? ((seconds ?? 0) % 60) / 60
        : 0
      : Math.min(1, Math.max(0, progressRatio));

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - clampedProgress);

  // Tip dot coordinates along the circular progress ring
  const tipAngle = clampedProgress * 2 * Math.PI - Math.PI / 2;
  const tipX = DIAL_CENTER + RING_RADIUS * Math.cos(tipAngle);
  const tipY = DIAL_CENTER + RING_RADIUS * Math.sin(tipAngle);

  const digitFontSize = Math.min(
    42,
    Math.max(26, (Math.min(width - 80, 200)) / (Math.max(5, formattedTime.length) * 0.68 * Math.max(1, fontScale * 0.85)))
  );

  const statusBadge = isRunning
    ? { label: 'Fokus berjalan', bg: c.goldSoft, dot: c.goldInk, text: c.goldInk }
    : hasSession
      ? { label: 'Dijeda', bg: c.peach, dot: c.peachInk, text: c.peachInk }
      : { label: 'Siap fokus', bg: c.mint, dot: c.mintInk, text: c.mintInk };

  const arcColor = isRunning ? c.goldInk : hasSession ? c.peachInk : c.ink;

  return (
    <View style={[styles.container, style]}>
      {/* Clean Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.taskBadge}>
          <View style={[styles.taskDot, { backgroundColor: isRunning ? c.goldInk : c.lilacInk }]} />
          <AppText
            variant="labelLarge"
            color={c.ink}
            numberOfLines={1}
            style={styles.taskTitle}
          >
            {activeTask ? activeTask.title : 'Fokus Mandiri'}
          </AppText>
        </View>

        <View style={styles.topActions}>
          {activeTask && onClearActiveTask && !hasSession && (
            <Pressable
              onPress={onClearActiveTask}
              accessibilityRole="button"
              accessibilityLabel="Lepas tugas"
              style={({ pressed }) => [styles.iconCircleBtn, pressed && styles.pressed]}
            >
              <X size={15} color={c.muted} />
            </Pressable>
          )}
          {onMinimize && (
            <Pressable
              onPress={onMinimize}
              accessibilityRole="button"
              accessibilityLabel="Ciutkan tampilan timer"
              style={({ pressed }) => [styles.iconCircleBtn, pressed && styles.pressed]}
            >
              <ChevronUp size={17} color={c.ink} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Studio Focus Dial Centerpiece */}
      <View style={styles.dialStage}>
        <View style={styles.dialFrame}>
          {isRunning && !reducedMotion && (
            <>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pulseAuraRing,
                  {
                    transform: [{ scale: auraScale }],
                    opacity: auraOpacity,
                  },
                ]}
              />
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.orbitRing,
                  {
                    transform: [{ rotate: orbitRotate }],
                  },
                ]}
              >
                <View style={styles.orbitBead} />
              </Animated.View>
            </>
          )}
          <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
            <Svg
              width={DIAL_SIZE}
              height={DIAL_SIZE}
              viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
            >
            {dialTicks}
            {/* Recessed inner face */}
            <Circle
              cx={DIAL_CENTER}
              cy={DIAL_CENTER}
              r={RING_RADIUS - 12}
              fill={c.paper}
              opacity={0.65}
            />
            {/* Track ring */}
            <Circle
              cx={DIAL_CENTER}
              cy={DIAL_CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke="#EFE5D3"
              strokeWidth={10}
            />
            {/* Active progress arc */}
            {clampedProgress > 0 && (
              <Circle
                cx={DIAL_CENTER}
                cy={DIAL_CENTER}
                r={RING_RADIUS}
                fill="none"
                stroke={arcColor}
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                strokeDashoffset={strokeDashoffset}
                transform={`rotate(-90 ${DIAL_CENTER} ${DIAL_CENTER})`}
              />
            )}
            {/* Luminous tip indicator */}
            {clampedProgress > 0.01 && (
              <Circle
                cx={tipX}
                cy={tipY}
                r={6}
                fill={c.card}
                stroke={arcColor}
                strokeWidth={3}
              />
            )}
          </Svg>
          </View>

          {/* Centered Timer Readout inside Ring */}
          <View style={styles.dialCenterOverlay} pointerEvents="box-none">
            <View style={[styles.statusPill, { backgroundColor: statusBadge.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: statusBadge.dot }]} />
              <AppText variant="labelSmall" color={statusBadge.text} style={styles.statusText}>
                {statusBadge.label}
              </AppText>
            </View>

            <AppText
              variant="timer"
              tabularNums
              style={[styles.timerDigits, { fontSize: digitFontSize, lineHeight: digitFontSize * 1.15 }]}
            >
              {formattedTime}
            </AppText>

            {!hasSession ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Siapkan fokus 5 menit"
                onPress={() => onChangeMode('POMODORO', 5)}
                style={({ pressed }) => [styles.quickFivePill, pressed && styles.pressed]}
              >
                <Sparkles size={11} color={c.skyInk} />
                <AppText variant="labelSmall" color={c.skyInk} style={{ fontFamily: fontFamily.semibold }}>
                  5m cepat
                </AppText>
              </Pressable>
            ) : (
              <View style={styles.lockedMiniPill}>
                <Lock size={10} color={c.muted} />
                <AppText variant="labelSmall" color={c.muted} style={{ fontSize: 10 }}>
                  Mode dan tugas dikunci
                </AppText>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Pure Duration Selector — No Cluttered Descriptions */}
      <View style={[styles.durationTray, largeText && styles.stackedRow]}>
        <Pressable
          onPress={() => onChangeMode('POMODORO')}
          disabled={hasSession || !ready}
          accessibilityRole="button"
          accessibilityLabel={`Pomodoro ${pomodoroMins}m`}
          accessibilityState={{
            selected: mode === 'POMODORO',
            disabled: hasSession || !ready,
          }}
          style={({ pressed }) => [
            styles.durationPill,
            mode === 'POMODORO' && styles.durationPillActive,
            (hasSession || !ready) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <AppText variant="labelSmall" color={mode === 'POMODORO' ? c.goldInk : c.muted} style={{ fontSize: 10 }}>
            Pomodoro
          </AppText>
          <AppText
            variant="titleSmall"
            tabularNums
            color={mode === 'POMODORO' ? c.ink : c.muted}
            style={mode === 'POMODORO' ? styles.durationTextActive : styles.durationText}
          >
            {`${pomodoroMins}m`}
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => onChangeMode('DEEP_FLOW')}
          disabled={hasSession || !ready}
          accessibilityRole="button"
          accessibilityLabel={`Deep Flow ${deepFlowMins}m`}
          accessibilityState={{
            selected: mode === 'DEEP_FLOW',
            disabled: hasSession || !ready,
          }}
          style={({ pressed }) => [
            styles.durationPill,
            mode === 'DEEP_FLOW' && styles.durationPillActive,
            (hasSession || !ready) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <AppText variant="labelSmall" color={mode === 'DEEP_FLOW' ? c.skyInk : c.muted} style={{ fontSize: 10 }}>
            Deep Flow
          </AppText>
          <AppText
            variant="titleSmall"
            tabularNums
            color={mode === 'DEEP_FLOW' ? c.ink : c.muted}
            style={mode === 'DEEP_FLOW' ? styles.durationTextActive : styles.durationText}
          >
            {`${deepFlowMins}m`}
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => onChangeMode('STOPWATCH')}
          disabled={hasSession || !ready}
          accessibilityRole="button"
          accessibilityLabel="Timer Bebas"
          accessibilityState={{
            selected: mode === 'STOPWATCH',
            disabled: hasSession || !ready,
          }}
          style={({ pressed }) => [
            styles.durationPill,
            mode === 'STOPWATCH' && styles.durationPillActive,
            (hasSession || !ready) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <AppText
            variant="titleSmall"
            color={mode === 'STOPWATCH' ? c.ink : c.muted}
            style={mode === 'STOPWATCH' ? styles.durationTextActive : styles.durationText}
          >
            Bebas
          </AppText>
        </Pressable>
      </View>

      {/* Tactile Action Controls */}
      <View style={styles.controlsDock}>
        <Pressable
          disabled={!ready}
          accessibilityState={{ disabled: !ready, busy: !ready }}
          onPress={isRunning ? onPause : onStart}
          accessibilityRole="button"
          accessibilityLabel={
            isRunning
              ? 'Jeda sesi fokus'
              : hasSession
                ? 'Lanjutkan sesi fokus'
                : 'Mulai sesi fokus'
          }
          style={({ pressed }) => [
            styles.primaryActionBtn,
            isRunning ? styles.primaryRunning : styles.primaryIdle,
            !ready && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {isRunning ? (
            <Pause size={18} color={c.ink} strokeWidth={2.5} />
          ) : (
            <Play size={18} color={c.card} fill={c.card} />
          )}
          <AppText
            variant="titleSmall"
            color={isRunning ? c.ink : c.card}
            style={{ fontFamily: fontFamily.semibold }}
          >
            {!ready
              ? 'Memuat…'
              : isRunning
                ? 'Jeda'
                : hasSession
                  ? 'Lanjutkan'
                  : 'Mulai Fokus'}
          </AppText>
        </Pressable>

        {(hasSession || mode !== 'POMODORO') && (
          <View style={[styles.secondaryRow, largeText && styles.stackedRow]}>
            {hasSession && onFinish && (
              <Pressable
                onPress={onFinish}
                accessibilityRole="button"
                accessibilityLabel="Akhiri dan catat sesi"
                style={({ pressed }) => [styles.finishPillBtn, pressed && styles.pressed]}
              >
                <Check size={15} color={c.mintInk} strokeWidth={2.6} />
                <AppText variant="labelLarge" color={c.mintInk} style={{ fontFamily: fontFamily.semibold }}>
                  Akhiri & catat
                </AppText>
              </Pressable>
            )}
            {hasSession && onCancel ? (
              <Pressable
                onPress={() =>
                  Alert.alert(
                    'Batalkan sesi fokus?',
                    'Waktu fokus pada sesi ini tidak akan dicatat.',
                    [
                      { text: 'Lanjut fokus', style: 'cancel' },
                      { text: 'Batalkan sesi', style: 'destructive', onPress: onCancel },
                    ]
                  )
                }
                disabled={!ready}
                accessibilityRole="button"
                accessibilityLabel="Batalkan sesi fokus"
                style={({ pressed }) => [
                  styles.cancelPillBtn,
                  !ready && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                <X size={15} color="#C25B3B" strokeWidth={2.3} />
                <AppText variant="labelMedium" color="#C25B3B" style={{ fontFamily: fontFamily.semibold }}>
                  Batalkan
                </AppText>
              </Pressable>
            ) : (
              <Pressable
                onPress={onReset}
                disabled={!ready}
                accessibilityRole="button"
                accessibilityLabel="Atur ulang timer"
                style={({ pressed }) => [
                  styles.resetPillBtn,
                  !ready && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                <RotateCcw size={15} color={c.muted} />
                <AppText variant="labelMedium" color={c.muted}>
                  Reset
                </AppText>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 28,
    padding: 18,
    gap: space[4],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  taskBadge: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.paper,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  taskDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    flexShrink: 0,
  },
  taskTitle: {
    flex: 1,
    fontFamily: fontFamily.semibold,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space[1],
  },
  dialFrame: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseAuraRing: {
    position: 'absolute',
    width: DIAL_SIZE + 12,
    height: DIAL_SIZE + 12,
    borderRadius: (DIAL_SIZE + 12) / 2,
    backgroundColor: c.goldSoft,
    borderWidth: 1.5,
    borderColor: c.gold,
  },
  orbitRing: {
    position: 'absolute',
    width: DIAL_SIZE + 6,
    height: DIAL_SIZE + 6,
    alignItems: 'center',
  },
  orbitBead: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: c.goldInk,
    marginTop: -4,
  },
  dialCenterOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    letterSpacing: 0.3,
  },
  timerDigits: {
    fontFamily: fontFamily.display,
    color: c.ink,
    letterSpacing: 1,
  },
  quickFivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.sky,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  lockedMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  durationTray: {
    flexDirection: 'row',
    backgroundColor: '#EFE6D5',
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  stackedRow: {
    flexDirection: 'column',
  },
  durationPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2],
  },
  durationPillActive: {
    backgroundColor: c.card,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  durationText: {
    fontFamily: fontFamily.medium,
  },
  durationTextActive: {
    fontFamily: fontFamily.display,
  },
  controlsDock: {
    gap: space[2],
  },
  primaryActionBtn: {
    minHeight: 50,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    paddingHorizontal: space[5],
  },
  primaryIdle: {
    backgroundColor: c.ink,
  },
  primaryRunning: {
    backgroundColor: c.gold,
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  finishPillBtn: {
    flex: 1,
    minHeight: touchTarget.min,
    borderRadius: radius.pill,
    backgroundColor: c.mint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space[3],
  },
  resetPillBtn: {
    minHeight: touchTarget.min,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space[4],
  },
  cancelPillBtn: {
    minHeight: touchTarget.min,
    borderRadius: radius.pill,
    backgroundColor: c.peach,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: space[4],
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
