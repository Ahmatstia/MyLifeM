import React from 'react';
import { View, Pressable, Text, StyleSheet, type ViewStyle, type StyleProp } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { radius } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import type { TargetEntity } from '../../domain/entities/target.entity';

export interface TargetCardProps {
  target: TargetEntity;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

const RING_SIZE = 68;
const RING_STROKE = 6;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const TargetCard: React.FC<TargetCardProps> = ({ target, onPress, style }) => {
  const progress = Math.min(100, Math.max(0, target.progressPercent || 0));
  const done = target.status === 'COMPLETED';
  const paused = target.status === 'PAUSED';
  const cancelled = target.status === 'CANCELLED';

  const statusLabel = done
    ? 'Tercapai'
    : cancelled
      ? 'Dibatalkan'
      : paused
        ? 'Dijeda'
        : target.priority === 'HIGH'
          ? 'Prioritas utama'
          : 'Dalam proses';

  const subtitleLabel = target.totalTasks
    ? `${target.completedTasks}/${target.totalTasks} tugas selesai`
    : 'Belum ada rencana';

  const ctaLabel = done
    ? 'Lihat hasil'
    : target.totalTasks === 0
      ? 'Buat rencana'
      : 'Lanjutkan';

  const dashOffset = RING_CIRCUMFERENCE * (1 - progress / 100);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Buka detail target ${target.title}`}
      accessibilityHint={`${statusLabel}. ${progress} persen selesai.`}
      style={({ pressed }) => [
        styles.card,
        (done || cancelled) && styles.cardDim,
        pressed && styles.pressed,
        style,
      ]}
    >
      {/* Aksen lingkaran konsentris kanan atas */}
      <View pointerEvents="none" style={styles.arcOuter} />
      <View pointerEvents="none" style={styles.arcInner} />

      <View style={styles.topRow}>
        {/* Kiri: Pill kategori + status + judul + subjudul */}
        <View style={styles.leftCol}>
          <View style={styles.badgesRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText} numberOfLines={1}>
                {target.categoryName || 'Umum'}
              </Text>
            </View>
            <View
              style={[
                styles.statusOutlinePill,
                paused && styles.statusOutlinePeach,
                cancelled && styles.statusOutlineMuted,
              ]}
            >
              <Text
                style={[
                  styles.statusOutlineText,
                  paused && styles.statusTextPeach,
                  cancelled && styles.statusTextMuted,
                ]}
                numberOfLines={1}
              >
                {statusLabel}
              </Text>
            </View>
          </View>

          <Text
            style={[styles.title, (done || cancelled) && styles.titleDone]}
            numberOfLines={2}
          >
            {target.title}
          </Text>

          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitleLabel}
          </Text>
        </View>

        {/* Kanan: Cincin Progres */}
        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke="rgba(246, 239, 223, 0.22)"
              strokeWidth={RING_STROKE}
              fill="none"
            />
            {progress > 0 ? (
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={botanical.citron}
                strokeWidth={RING_STROKE}
                strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                fill="none"
                rotation={-90}
                origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
              />
            ) : (
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_STROKE / 2}
                r={3.2}
                fill={botanical.citron}
              />
            )}
          </Svg>
          <View style={styles.ringCenter} pointerEvents="none">
            <Text style={styles.ringValue}>{`${progress}%`}</Text>
          </View>
        </View>
      </View>

      {/* Baris Bawah: Estimasi / tombol CTA Citron */}
      <View style={styles.footerRow}>
        {target.totalEstimatedHours > 0 ? (
          <View style={styles.hoursChip}>
            <Text style={styles.hoursChipText}>{`${target.totalEstimatedHours} jam`}</Text>
          </View>
        ) : (
          <View />
        )}

        <View style={styles.ctaLip}>
          <View style={styles.ctaFace}>
            <Text style={styles.ctaText}>{ctaLabel}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: botanical.petrol,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomLeftRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 14,
    overflow: 'hidden',
  },
  cardDim: {
    opacity: 0.78,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  arcOuter: {
    position: 'absolute',
    top: -42,
    right: -32,
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: botanical.petrolArcSoft,
  },
  arcInner: {
    position: 'absolute',
    top: -14,
    right: -8,
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: botanical.petrolArcStrong,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    marginBottom: 4,
  },
  categoryPill: {
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  categoryPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
  },
  statusOutlinePill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1.4,
    borderColor: botanical.citron,
    backgroundColor: 'rgba(220, 228, 92, 0.08)',
  },
  statusOutlinePeach: {
    borderColor: botanical.peach,
    backgroundColor: 'rgba(248, 180, 155, 0.1)',
  },
  statusOutlineMuted: {
    borderColor: 'rgba(246, 239, 223, 0.35)',
    backgroundColor: 'transparent',
  },
  statusOutlineText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.citron,
  },
  statusTextPeach: {
    color: botanical.peach,
  },
  statusTextMuted: {
    color: botanical.mutedOnPetrol,
  },
  title: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: botanical.ivory,
    letterSpacing: -0.5,
  },
  titleDone: {
    textDecorationLine: 'line-through',
    opacity: 0.85,
  },
  subtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 19,
    color: botanical.mutedOnPetrol,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringValue: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 15,
    lineHeight: 18,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  hoursChip: {
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  hoursChipText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  ctaLip: {
    paddingBottom: 3,
    backgroundColor: botanical.citronEdge,
    borderRadius: radius.pill,
  },
  ctaFace: {
    minHeight: 40,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.petrol,
  },
});
