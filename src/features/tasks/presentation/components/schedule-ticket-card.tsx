import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { Bell, MoreHorizontal, RotateCcw } from 'lucide-react-native';
import {
  botanical,
  botanicalFont,
  formatClock,
  formatCountdownLabel,
  formatDurationLabel,
  getShortDayParts,
} from './botanical-tokens';

export interface ScheduleBlockItem {
  id: string;
  startTime: string;
  endTime: string;
  reminderMinutes: number | null;
}

export interface ScheduleTicketCardProps {
  block: ScheduleBlockItem;
  nowMs: number;
  disabled?: boolean;
  onOpenMenu: (block: ScheduleBlockItem) => void;
  onReschedule: (block: ScheduleBlockItem) => void;
}

/**
 * Tiket Jadwal — komponen Botanical Pop untuk blok Waktu Pengerjaan.
 * 3 status otomatis: Akan datang (Petrol), Berlangsung (Citron), Terlewat (Peach bergaris).
 */
export function ScheduleTicketCard({
  block,
  nowMs,
  disabled = false,
  onOpenMenu,
  onReschedule,
}: ScheduleTicketCardProps) {
  const from = new Date(block.startTime);
  const to = new Date(block.endTime);
  const startMs = from.getTime();
  const endMs = to.getTime();
  const { weekday, day, month } = getShortDayParts(from);

  const status: 'UPCOMING' | 'ONGOING' | 'OVERDUE' =
    nowMs >= endMs ? 'OVERDUE' : nowMs >= startMs ? 'ONGOING' : 'UPCOMING';

  const reminderLabel =
    block.reminderMinutes === null
      ? 'Tanpa pengingat'
      : block.reminderMinutes === 0
        ? 'Notifikasi tepat waktu'
        : `Pengingat ${block.reminderMinutes} mnt sebelum`;

  const remainingMin = Math.max(1, Math.ceil((endMs - nowMs) / 60_000));

  return (
    <View style={styles.ticketCard}>
      {/* Blok Tanggal Kiri */}
      <View
        style={[
          styles.dateBlock,
          status === 'UPCOMING' && styles.dateBlockUpcoming,
          status === 'ONGOING' && styles.dateBlockOngoing,
          status === 'OVERDUE' && styles.dateBlockOverdue,
        ]}
      >
        {status === 'OVERDUE' ? (
          <Svg style={StyleSheet.absoluteFill} viewBox="0 0 64 84" preserveAspectRatio="none">
            {[-40, -24, -8, 8, 24, 40, 56, 72].map((offset) => (
              <Line
                key={offset}
                x1={offset}
                y1={84}
                x2={offset + 64}
                y2={0}
                stroke={botanical.peachStripe}
                strokeWidth={5.5}
                opacity={0.62}
              />
            ))}
          </Svg>
        ) : null}

        <Text
          style={[
            styles.dateWeekday,
            status === 'UPCOMING' && styles.dateTextLightMuted,
            status === 'ONGOING' && styles.dateTextInkMuted,
            status === 'OVERDUE' && styles.dateTextOverdueMuted,
          ]}
        >
          {weekday}
        </Text>
        <Text
          style={[
            styles.dateNumber,
            status === 'UPCOMING' && styles.dateTextLight,
            status === 'ONGOING' && styles.dateTextInk,
            status === 'OVERDUE' && styles.dateTextOverdue,
          ]}
        >
          {day}
        </Text>
        <Text
          style={[
            styles.dateMonth,
            status === 'UPCOMING' && styles.dateTextLightMuted,
            status === 'ONGOING' && styles.dateTextInkMuted,
            status === 'OVERDUE' && styles.dateTextOverdueMuted,
          ]}
        >
          {month}
        </Text>
      </View>

      {/* Isi Tengah */}
      <View style={styles.ticketBody}>
        <Text
          style={[styles.timeRange, status === 'OVERDUE' && styles.timeRangeOverdue]}
          numberOfLines={1}
        >
          {`${formatClock(from)}–${formatClock(to)}`}
        </Text>

        <View style={styles.reminderRow}>
          <Bell size={12} color={botanical.muted} strokeWidth={2} />
          <Text style={styles.reminderText} numberOfLines={1}>
            {reminderLabel}
          </Text>
        </View>

        <View style={styles.statusRow}>
          {status === 'UPCOMING' ? (
            <>
              <View style={styles.upcomingPill}>
                <Text style={styles.upcomingPillText}>
                  {formatCountdownLabel(startMs, nowMs)}
                </Text>
              </View>
              <Text style={styles.metaText}>{formatDurationLabel(startMs, endMs)}</Text>
            </>
          ) : status === 'ONGOING' ? (
            <>
              <View style={styles.ongoingPill}>
                <View style={styles.ongoingDot} />
                <Text style={styles.ongoingPillText}>Berlangsung</Text>
              </View>
              <Text style={styles.metaTextStrong}>{`sisa ${remainingMin} menit`}</Text>
            </>
          ) : (
            <>
              <View style={styles.overduePill}>
                <Text style={styles.overduePillText}>Terlewat</Text>
              </View>
              <Pressable
                disabled={disabled}
                onPress={() => onReschedule(block)}
                accessibilityRole="button"
                accessibilityLabel="Jadwalkan ulang sesi"
                hitSlop={8}
                style={({ pressed }) => [styles.rescheduleBtn, pressed && styles.pressed]}
              >
                <RotateCcw size={13} color={botanical.teal} strokeWidth={2.4} />
                <Text style={styles.rescheduleText}>Jadwalkan ulang</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>

      {/* Tombol Menu Titik Tiga */}
      <Pressable
        disabled={disabled}
        onPress={() => onOpenMenu(block)}
        accessibilityRole="button"
        accessibilityLabel="Menu aksi jadwal"
        hitSlop={8}
        style={({ pressed }) => [styles.menuBtn, pressed && styles.pressed]}
      >
        <MoreHorizontal size={17} color={botanical.ink} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  ticketCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: 14,
  },
  dateBlock: {
    width: 62,
    minHeight: 78,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    overflow: 'hidden',
  },
  dateBlockUpcoming: {
    backgroundColor: botanical.petrol,
  },
  dateBlockOngoing: {
    backgroundColor: botanical.citron,
  },
  dateBlockOverdue: {
    backgroundColor: botanical.peachSoft,
  },
  dateWeekday: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 14,
  },
  dateNumber: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 25,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
  dateMonth: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 14,
  },
  dateTextLight: {
    color: botanical.ivory,
  },
  dateTextLightMuted: {
    color: 'rgba(246, 239, 223, 0.82)',
  },
  dateTextInk: {
    color: botanical.ink,
  },
  dateTextInkMuted: {
    color: 'rgba(23, 38, 43, 0.72)',
  },
  dateTextOverdue: {
    color: '#733F31',
  },
  dateTextOverdueMuted: {
    color: '#8D5849',
  },
  ticketBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  timeRange: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 19,
    lineHeight: 23,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  timeRangeOverdue: {
    color: '#4F5F63',
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reminderText: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  upcomingPill: {
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  upcomingPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 11,
    color: botanical.tealInk,
  },
  ongoingPill: {
    backgroundColor: botanical.petrol,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ongoingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: botanical.citron,
  },
  ongoingPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 11,
    color: botanical.ivory,
  },
  overduePill: {
    backgroundColor: botanical.peachSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  overduePillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 11,
    color: botanical.peachInk,
  },
  metaText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    color: botanical.muted,
  },
  metaTextStrong: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    color: botanical.ink,
  },
  rescheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  rescheduleText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    color: botanical.teal,
  },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: botanical.ivorySand,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.93 }],
  },
});
