import React from 'react';
import { View, Pressable, StyleSheet, type ViewStyle, type StyleProp } from 'react-native';
import { Check, Pause, Flag, Ban, ChevronRight, Clock } from 'lucide-react-native';
import { fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import { todayColors as c } from '@/theme/today';
import { AppText, ProgressRing } from '@/shared/ui';
import type { TargetEntity } from '../../domain/entities/target.entity';

export interface TargetCardProps {
  target: TargetEntity;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

export const TargetCard: React.FC<TargetCardProps> = ({ target, onPress, style }) => {
  const progress = Math.min(100, Math.max(0, target.progressPercent || 0));
  const done = target.status === 'COMPLETED';
  const paused = target.status === 'PAUSED';
  const cancelled = target.status === 'CANCELLED';
  const StatusIcon = done ? Check : cancelled ? Ban : paused ? Pause : Flag;
  const status = done
    ? 'Tercapai'
    : cancelled
      ? 'Dibatalkan'
      : paused
        ? 'Dijeda'
        : target.priority === 'HIGH'
          ? 'Prioritas utama'
          : 'Dalam proses';

  const categoryTone =
    target.categoryId === 'cat-olahraga'
      ? { bg: c.mint, ink: c.mintInk }
      : target.categoryId === 'cat-karier'
        ? { bg: c.peach, ink: c.peachInk }
        : target.categoryId === 'cat-belajar'
          ? { bg: c.sky, ink: c.skyInk }
          : { bg: c.lilac, ink: c.lilacInk };

  const statusTone = done
    ? { bg: c.mint, ink: c.mintInk }
    : cancelled
      ? { bg: c.completed, ink: c.muted }
      : paused
        ? { bg: c.goldSoft, ink: c.goldInk }
        : target.priority === 'HIGH'
          ? { bg: c.peach, ink: '#C25B3B' }
          : { bg: c.paper, ink: c.muted };

  const ringColor = done ? c.mintInk : target.priority === 'HIGH' ? '#C25B3B' : c.ink;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Buka detail target ${target.title}`}
      accessibilityHint={`${status}. ${progress} persen selesai.`}
      style={({ pressed }) => [
        styles.card,
        (done || cancelled) && styles.cardDim,
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.mainCopy}>
          <View style={styles.badgesRow}>
            <View style={[styles.badgePill, { backgroundColor: categoryTone.bg }]}>
              <AppText
                variant="labelSmall"
                color={categoryTone.ink}
                style={{ fontFamily: fontFamily.semibold }}
                numberOfLines={1}
              >
                {target.categoryName || 'Umum'}
              </AppText>
            </View>
            <View style={[styles.badgePill, { backgroundColor: statusTone.bg }]}>
              <StatusIcon size={11} color={statusTone.ink} />
              <AppText
                variant="labelSmall"
                color={statusTone.ink}
                style={{ fontFamily: fontFamily.semibold }}
                numberOfLines={1}
              >
                {status}
              </AppText>
            </View>
          </View>

          <AppText
            variant="titleLarge"
            style={[styles.title, (done || cancelled) && styles.titleDone]}
            numberOfLines={2}
          >
            {target.title}
          </AppText>

          {target.description ? (
            <AppText variant="bodySmall" color={c.muted} numberOfLines={2}>
              {target.description}
            </AppText>
          ) : null}
        </View>

        <View style={styles.ringWrap}>
          <ProgressRing
            value={progress}
            total={100}
            size={48}
            strokeWidth={5}
            label="Progres"
          />
        </View>
      </View>

      {target.totalTasks > 0 && (
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${progress}%`, backgroundColor: ringColor }]} />
        </View>
      )}

      <View style={styles.footerRow}>
        <AppText variant="bodySmall" color={c.muted} tabularNums style={{ flex: 1 }}>
          {target.totalTasks
            ? `${target.completedTasks}/${target.totalTasks} tugas selesai`
            : 'Belum ada rencana'}
        </AppText>

        <View style={styles.footerRight}>
          {target.totalEstimatedHours > 0 && (
            <View style={styles.hoursPill}>
              <Clock size={11} color={c.muted} />
              <AppText variant="labelSmall" tabularNums color={c.muted}>
                {target.totalEstimatedHours}j
              </AppText>
            </View>
          )}
          <ChevronRight size={16} color={c.muted} />
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    minHeight: touchTarget.min,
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
  cardDim: {
    backgroundColor: c.completed,
    borderColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  pressed: {
    opacity: 0.78,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
  },
  mainCopy: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  title: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  titleDone: {
    textDecorationLine: 'line-through',
    color: c.muted,
  },
  ringWrap: {
    paddingTop: 2,
  },
  barTrack: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hoursPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.paper,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
});
