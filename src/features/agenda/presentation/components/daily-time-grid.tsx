import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { Check, RefreshCw } from 'lucide-react-native';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { layout, radius, screenGutter } from '@/theme/tokens';
import { localDayBounds, parseInstant } from '@/shared/utils/local-date';
import type { AgendaEventEntity, AgendaEventType } from '../../domain/entities/agenda.entity';
import type {
  ProjectedWeeklyOccurrence,
  WeeklyScheduleType,
} from '../../domain/entities/weekly-schedule.entity';

const HOUR_HEIGHT = 82;
const TIME_COL_WIDTH = 52;
const MIN_BLOCK_HEIGHT = 58;
const COMPACT_HEIGHT_THRESHOLD = 86;
const MIN_VISUAL_MINUTES = Math.ceil((MIN_BLOCK_HEIGHT / HOUR_HEIGHT) * 60);
const COL_GAP = 6;

export type TimeBlockTone = 'petrol' | 'teal' | 'peach' | 'cancelled';

export interface UnifiedCalendarBlock {
  id: string;
  kind: 'EVENT' | 'WEEKLY';
  title: string;
  categoryLabel: string;
  timeRangeLabel: string;
  isRecurring: boolean;
  isCompleted: boolean;
  isCancelled: boolean;
  startedBeforeToday: boolean;
  hasConflict: boolean;
  startMin: number;
  endMin: number;
  tone: TimeBlockTone;
  location: string | null;
  notes: string | null;
  event?: AgendaEventEntity;
  occurrence?: ProjectedWeeklyOccurrence;
}

interface PositionedBlock extends UnifiedCalendarBlock {
  col: number;
  totalCols: number;
}

interface ConflictZone {
  key: string;
  startMin: number;
  endMin: number;
}

export interface DailyTimeGridProps {
  selectedDate: string;
  allDayEvents: AgendaEventEntity[];
  timedEvents: AgendaEventEntity[];
  weeklyOccurrences: ProjectedWeeklyOccurrence[];
  conflictIds: Set<string>;
  onToggleEvent: (event: AgendaEventEntity) => void;
  onToggleWeekly: (occurrence: ProjectedWeeklyOccurrence) => void;
  onPressBlock: (block: UnifiedCalendarBlock) => void;
  onPressAllDay: (event: AgendaEventEntity) => void;
}

const EVENT_TYPE_LABEL: Record<AgendaEventType, string> = {
  WORK: 'Kerja',
  MEETING: 'Pertemuan',
  PERSONAL: 'Pribadi',
  LEARNING: 'Belajar',
};

const WEEKLY_TYPE_LABEL: Record<WeeklyScheduleType, string> = {
  COLLEGE: 'Kuliah',
  WORK: 'Kerja',
  STUDY: 'Belajar',
  PERSONAL: 'Pribadi',
  ROUTINE: 'Rutinitas',
};

function formatHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function parseClockMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function pickTone(
  isPrimaryCommitment: boolean,
  isCancelled: boolean,
  commitmentIndex: number
): TimeBlockTone {
  if (isCancelled) return 'cancelled';
  if (!isPrimaryCommitment) return 'peach';
  return commitmentIndex % 2 === 0 ? 'petrol' : 'teal';
}

function layoutBlocks(blocks: UnifiedCalendarBlock[]): {
  positioned: PositionedBlock[];
  conflictZones: ConflictZone[];
} {
  const visualEnd = (b: UnifiedCalendarBlock) =>
    Math.max(b.endMin, b.startMin + MIN_VISUAL_MINUTES);

  const sorted = [...blocks].sort(
    (a, b) => a.startMin - b.startMin || visualEnd(b) - visualEnd(a)
  );

  // Kelompokkan blok yang saling bertumpuk secara visual agar blok pendek (1–30 mnt) tidak saling menutup
  const groups: UnifiedCalendarBlock[][] = [];
  let currentGroup: UnifiedCalendarBlock[] = [];
  let groupEnd = -1;

  for (const block of sorted) {
    const vEnd = visualEnd(block);
    if (currentGroup.length === 0) {
      currentGroup = [block];
      groupEnd = vEnd;
    } else if (block.startMin < groupEnd) {
      currentGroup.push(block);
      groupEnd = Math.max(groupEnd, vEnd);
    } else {
      groups.push(currentGroup);
      currentGroup = [block];
      groupEnd = vEnd;
    }
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  const positioned: PositionedBlock[] = [];
  const conflictZones: ConflictZone[] = [];

  for (const group of groups) {
    const colEnds: number[] = [];
    const assigned: { block: UnifiedCalendarBlock; col: number }[] = [];

    for (const block of group) {
      const vEnd = visualEnd(block);
      let colIdx = colEnds.findIndex((end) => end <= block.startMin);
      if (colIdx === -1) {
        colIdx = colEnds.length;
        colEnds.push(vEnd);
      } else {
        colEnds[colIdx] = vEnd;
      }
      assigned.push({ block, col: colIdx });
    }

    const totalCols = Math.max(1, colEnds.length);
    for (const { block, col } of assigned) {
      positioned.push({ ...block, col, totalCols });
    }

    if (totalCols > 1) {
      // Zona arsir konflik hanya untuk bentrok waktu nyata (bukan blok pendek berurutan)
      let overlapStart = Infinity;
      let overlapEnd = -Infinity;
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          if (!group[i].hasConflict || !group[j].hasConflict) continue;
          const s = Math.max(group[i].startMin, group[j].startMin);
          const e = Math.min(group[i].endMin, group[j].endMin);
          if (s < e) {
            overlapStart = Math.min(overlapStart, s);
            overlapEnd = Math.max(overlapEnd, e);
          }
        }
      }
      if (overlapStart < overlapEnd) {
        conflictZones.push({
          key: `conflict-${overlapStart}-${overlapEnd}`,
          startMin: overlapStart,
          endMin: overlapEnd,
        });
      }
    }
  }

  return { positioned, conflictZones };
}

export const DailyTimeGrid: React.FC<DailyTimeGridProps> = ({
  selectedDate,
  allDayEvents,
  timedEvents,
  weeklyOccurrences,
  conflictIds,
  onToggleEvent,
  onToggleWeekly,
  onPressBlock,
  onPressAllDay,
}) => {
  const { width } = useWindowDimensions();
  const fallbackCanvasWidth = Math.max(
    200,
    Math.min(width, layout.maxWidth) - 2 * screenGutter(width) - TIME_COL_WIDTH
  );
  const [canvasWidth, setCanvasWidth] = useState(fallbackCanvasWidth);
  const effectiveWidth = canvasWidth > 0 ? canvasWidth : fallbackCanvasWidth;

  const { start: dayStart, end: dayEnd } = localDayBounds(selectedDate);
  const dayStartMs = dayStart.getTime();
  const dayEndMs = dayEnd.getTime();

  // Bangun daftar blok terpadu (Jadwal Rutin + Agenda Waktu Khusus)
  const rawBlocks: UnifiedCalendarBlock[] = [];
  let commitmentCounter = 0;

  // 1. Weekly Occurrences
  const sortedWeekly = [...weeklyOccurrences].sort((a, b) =>
    a.schedule.startTime.localeCompare(b.schedule.startTime)
  );
  for (const occ of sortedWeekly) {
    const startMin = parseClockMinutes(occ.schedule.startTime);
    const rawEnd = parseClockMinutes(occ.schedule.endTime);
    const endMin = rawEnd > startMin ? rawEnd : startMin + 60;
    const isCommitment = occ.schedule.scheduleType === 'COLLEGE' || occ.schedule.scheduleType === 'WORK';
    const tone = pickTone(isCommitment, occ.isCancelled, commitmentCounter);
    if (isCommitment && !occ.isCancelled) commitmentCounter++;

    rawBlocks.push({
      id: `weekly-${occ.schedule.id}`,
      kind: 'WEEKLY',
      title: occ.schedule.title,
      categoryLabel: WEEKLY_TYPE_LABEL[occ.schedule.scheduleType] ?? 'Rutin',
      timeRangeLabel: `${occ.schedule.startTime}–${occ.schedule.endTime}`,
      isRecurring: true,
      isCompleted: occ.isCompleted,
      isCancelled: occ.isCancelled,
      startedBeforeToday: false,
      hasConflict: !occ.isCancelled && conflictIds.has(`weekly-${occ.schedule.id}`),
      startMin,
      endMin,
      tone,
      location: occ.schedule.location,
      notes: occ.schedule.notes,
      occurrence: occ,
    });
  }

  // 2. Timed Events
  for (const ev of timedEvents) {
    const startDate = parseInstant(ev.startTime);
    const endDate = parseInstant(ev.endTime);
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();
    const startedBeforeToday = startMs < dayStartMs;
    const clampedStartMs = Math.max(startMs, dayStartMs);
    const clampedEndMs = Math.min(Math.max(endMs, clampedStartMs + 60_000), dayEndMs);

    const startMin = Math.floor((clampedStartMs - dayStartMs) / 60_000);
    const endMin = Math.max(startMin + 1, Math.ceil((clampedEndMs - dayStartMs) / 60_000));
    const isCommitment = ev.eventType === 'WORK' || ev.eventType === 'MEETING';
    const tone = pickTone(isCommitment, false, commitmentCounter);
    if (isCommitment) commitmentCounter++;

    rawBlocks.push({
      id: ev.id,
      kind: 'EVENT',
      title: ev.title,
      categoryLabel: EVENT_TYPE_LABEL[ev.eventType] ?? 'Agenda',
      timeRangeLabel: `${formatHHMM(startDate)}–${formatHHMM(endDate)}`,
      isRecurring: false,
      isCompleted: ev.isCompleted,
      isCancelled: false,
      startedBeforeToday,
      hasConflict: conflictIds.has(ev.id),
      startMin,
      endMin,
      tone,
      location: ev.location,
      notes: ev.description,
      event: ev,
    });
  }

  const { positioned, conflictZones } = layoutBlocks(rawBlocks);

  // Tentukan rentang jam grid secara dinamis mengikuti kegiatan hari ini
  let minHour = 8;
  let maxHour = 12;
  if (positioned.length > 0) {
    const earliest = Math.min(...positioned.map((b) => b.startMin));
    const latest = Math.max(...positioned.map((b) => b.endMin));
    minHour = Math.max(0, Math.floor(earliest / 60));
    maxHour = Math.min(24, Math.max(minHour + 4, Math.ceil(latest / 60)));
  }

  const hours = Array.from({ length: maxHour - minHour + 1 }, (_, i) => minHour + i);
  const gridHeight = (maxHour - minHour) * HOUR_HEIGHT + 24;

  const minToY = (min: number) => ((min - minHour * 60) / 60) * HOUR_HEIGHT + 8;

  return (
    <View style={styles.container}>
      {/* Strip Agenda Sepanjang Hari (bila ada) */}
      {allDayEvents.length > 0 ? (
        <View style={styles.allDayList}>
          {allDayEvents.map((ev) => (
            <View key={ev.id} style={styles.allDayPill}>
              <View style={styles.allDayBadge}>
                <Text style={styles.allDayBadgeText}>Sepanjang hari</Text>
              </View>
              <Pressable
                onPress={() => onPressAllDay(ev)}
                accessibilityRole="button"
                accessibilityLabel={`Agenda sepanjang hari ${ev.title}`}
                style={styles.allDayCopy}
              >
                <Text
                  style={[styles.allDayTitle, ev.isCompleted && styles.textStrike]}
                  numberOfLines={1}
                >
                  {ev.title}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onToggleEvent(ev)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: ev.isCompleted }}
                accessibilityLabel={`Selesaikan ${ev.title}`}
                hitSlop={8}
                style={[styles.checkboxBox, styles.checkboxDark, ev.isCompleted && styles.checkboxChecked]}
              >
                {ev.isCompleted ? <Check size={14} color={botanical.petrol} strokeWidth={3} /> : null}
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {/* Grid Jam Proporsional */}
      {positioned.length > 0 ? (
        <View style={[styles.gridWrap, { height: gridHeight }]}>
          {/* Garis Jam Horizontal & Label Sumbu Kiri */}
          {hours.map((hour) => {
            const top = (hour - minHour) * HOUR_HEIGHT + 8;
            return (
              <View key={hour} style={[styles.hourRow, { top }]} pointerEvents="none">
                <Text style={styles.hourLabel}>{`${String(hour).padStart(2, '0')}:00`}</Text>
                <View style={styles.hourDashedLine} />
              </View>
            );
          })}

          {/* Kanvas Blok Acara */}
          <View
            style={styles.eventsCanvas}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - canvasWidth) > 2) setCanvasWidth(w);
            }}
          >
            {/* Zona Arsir Diagonal untuk Waktu Bertumpuk */}
            {conflictZones.map((zone) => {
              const top = minToY(zone.startMin);
              const height = Math.max(44, ((zone.endMin - zone.startMin) / 60) * HOUR_HEIGHT);
              return (
                <View
                  key={zone.key}
                  pointerEvents="none"
                  style={[styles.conflictZone, { top, height }]}
                >
                  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 300 100" preserveAspectRatio="none">
                    {Array.from({ length: 24 }, (_, idx) => {
                      const x = idx * 18 - 80;
                      return (
                        <Line
                          key={idx}
                          x1={x}
                          y1={100}
                          x2={x + 80}
                          y2={0}
                          stroke={botanical.peachStripe}
                          strokeWidth={7}
                          opacity={0.55}
                        />
                      );
                    })}
                  </Svg>
                </View>
              );
            })}

            {/* Blok Acara Proporsional */}
            {positioned.map((block) => {
              const top = minToY(block.startMin);
              const rawHeight = ((block.endMin - block.startMin) / 60) * HOUR_HEIGHT;
              const height = Math.max(MIN_BLOCK_HEIGHT, rawHeight - 2);
              const isCompact = height < COMPACT_HEIGHT_THRESHOLD;
              const totalGap = (block.totalCols - 1) * COL_GAP;
              const colWidth = Math.max(88, (effectiveWidth - totalGap) / block.totalCols);
              const left = block.col * (colWidth + COL_GAP);

              const isLightText = block.tone === 'petrol' || block.tone === 'teal';
              const isPeach = block.tone === 'peach';
              const isCancelled = block.tone === 'cancelled';

              const blockBg =
                block.tone === 'petrol'
                  ? botanical.petrol
                  : block.tone === 'teal'
                    ? botanical.teal
                    : block.tone === 'peach'
                      ? botanical.peach
                      : botanical.ivoryCard;

              const a11yParts = [
                block.title,
                block.timeRangeLabel,
                block.categoryLabel,
                block.hasConflict ? 'Waktu bertumpuk' : null,
                block.startedBeforeToday ? 'Berlanjut dari hari sebelumnya' : null,
                block.isCancelled ? 'Diliburkan hari ini' : null,
              ].filter(Boolean);

              const checkboxEl = !isCancelled ? (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    if (block.kind === 'EVENT' && block.event) {
                      onToggleEvent(block.event);
                    } else if (block.kind === 'WEEKLY' && block.occurrence) {
                      onToggleWeekly(block.occurrence);
                    }
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: block.isCompleted }}
                  accessibilityLabel={`${block.isCompleted ? 'Buka kembali' : 'Selesaikan'} ${block.title}`}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.checkboxBox,
                    block.tone === 'petrol' ? styles.checkboxLight : styles.checkboxDark,
                    block.isCompleted && styles.checkboxChecked,
                    pressed && styles.pressed,
                  ]}
                >
                  {block.isCompleted ? (
                    <Check size={14} color={botanical.petrol} strokeWidth={3} />
                  ) : null}
                </Pressable>
              ) : null;

              return (
                <View
                  key={block.id}
                  style={[
                    styles.blockShell,
                    {
                      top,
                      left,
                      width: colWidth,
                      height,
                      backgroundColor: blockBg,
                    },
                    isPeach && block.hasConflict && styles.blockConflictBorder,
                    isCancelled && styles.blockCancelled,
                    block.isCompleted && styles.blockCompleted,
                  ]}
                >
                  <Pressable
                    onPress={() => onPressBlock(block)}
                    accessibilityRole="button"
                    accessibilityLabel={a11yParts.join(', ')}
                    style={({ pressed }) => [
                      isCompact ? styles.blockInnerCompact : styles.blockInner,
                      pressed && styles.pressed,
                    ]}
                  >
                    {isCompact ? (
                      <>
                        {/* Mode Ringkas (1–60 menit): teks kiri + checkbox kanan sejajar tengah agar tidak pernah terpotong */}
                        <View style={styles.compactCopy}>
                          <View style={styles.compactMetaRow}>
                            {block.isRecurring ? (
                              <RefreshCw
                                size={10}
                                color={
                                  block.tone === 'petrol'
                                    ? botanical.citron
                                    : block.tone === 'teal'
                                      ? botanical.petrolDeep
                                      : botanical.ink
                                }
                                strokeWidth={2.3}
                              />
                            ) : null}
                            <Text
                              style={[
                                styles.blockTime,
                                isLightText ? styles.textLightMuted : styles.textDarkMuted,
                              ]}
                              numberOfLines={1}
                            >
                              {`${block.timeRangeLabel} · ${block.categoryLabel}`}
                            </Text>
                          </View>

                          <Text
                            style={[
                              styles.blockTitleCompact,
                              isLightText ? styles.textLight : styles.textDark,
                              (block.isCompleted || isCancelled) && styles.textStrike,
                            ]}
                            numberOfLines={1}
                          >
                            {block.title}
                          </Text>

                          {block.startedBeforeToday ? (
                            <Text
                              style={[
                                styles.blockOvernight,
                                isLightText ? styles.textLightMuted : styles.textDarkMuted,
                              ]}
                              numberOfLines={1}
                            >
                              Berlanjut dari hari sebelumnya
                            </Text>
                          ) : isCancelled ? (
                            <Text style={styles.blockOvernight} numberOfLines={1}>
                              Diliburkan hari ini
                            </Text>
                          ) : null}
                        </View>
                        {checkboxEl}
                      </>
                    ) : (
                      <>
                        <View style={styles.blockTop}>
                          <Text
                            style={[
                              styles.blockTime,
                              isLightText ? styles.textLightMuted : styles.textDarkMuted,
                            ]}
                            numberOfLines={1}
                          >
                            {block.timeRangeLabel}
                          </Text>

                          <Text
                            style={[
                              styles.blockTitle,
                              isLightText ? styles.textLight : styles.textDark,
                              (block.isCompleted || isCancelled) && styles.textStrike,
                            ]}
                            numberOfLines={height >= 110 ? 3 : 2}
                          >
                            {block.title}
                          </Text>

                          {block.startedBeforeToday ? (
                            <Text
                              style={[
                                styles.blockOvernight,
                                isLightText ? styles.textLightMuted : styles.textDarkMuted,
                              ]}
                              numberOfLines={1}
                            >
                              Berlanjut dari hari sebelumnya
                            </Text>
                          ) : isCancelled ? (
                            <Text style={styles.blockOvernight} numberOfLines={1}>
                              Diliburkan hari ini
                            </Text>
                          ) : null}
                        </View>

                        <View style={styles.blockFooter}>
                          <View style={styles.blockCategoryRow}>
                            {block.isRecurring ? (
                              <RefreshCw
                                size={12}
                                color={
                                  block.tone === 'petrol'
                                    ? botanical.citron
                                    : block.tone === 'teal'
                                      ? botanical.petrolDeep
                                      : botanical.ink
                                }
                                strokeWidth={2.3}
                              />
                            ) : null}
                            <Text
                              style={[
                                styles.blockCategory,
                                isLightText ? styles.textLightSubtle : styles.textDarkSubtle,
                              ]}
                              numberOfLines={1}
                            >
                              {block.categoryLabel}
                            </Text>
                          </View>

                          {checkboxEl}
                        </View>
                      </>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  allDayList: {
    gap: 8,
  },
  allDayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  allDayBadge: {
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  allDayBadgeText: {
    fontFamily: botanicalFont.bold,
    fontSize: 11,
    color: botanical.tealInk,
  },
  allDayCopy: {
    flex: 1,
    minWidth: 0,
  },
  allDayTitle: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 15,
    color: botanical.ink,
  },
  gridWrap: {
    position: 'relative',
    width: '100%',
  },
  hourRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hourLabel: {
    width: TIME_COL_WIDTH - 8,
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
    fontVariant: ['tabular-nums'],
    marginTop: -8,
  },
  hourDashedLine: {
    flex: 1,
    height: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: botanical.ivoryLine,
    marginTop: -8,
  },
  eventsCanvas: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: TIME_COL_WIDTH,
    right: 0,
  },
  conflictZone: {
    position: 'absolute',
    left: -6,
    right: -4,
    borderRadius: 20,
    backgroundColor: 'rgba(249, 221, 209, 0.55)',
    overflow: 'hidden',
  },
  blockShell: {
    position: 'absolute',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 22,
    borderBottomLeftRadius: 10,
    overflow: 'hidden',
  },
  blockConflictBorder: {
    borderWidth: 2,
    borderColor: botanical.coral,
  },
  blockCancelled: {
    borderWidth: 1.4,
    borderStyle: 'dashed',
    borderColor: botanical.ivoryLine,
    opacity: 0.78,
  },
  blockCompleted: {
    opacity: 0.72,
  },
  blockInner: {
    flex: 1,
    paddingHorizontal: 13,
    paddingVertical: 8,
    justifyContent: 'space-between',
  },
  blockInnerCompact: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  compactCopy: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 1,
  },
  compactMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  blockTitleCompact: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 15,
    lineHeight: 19,
    letterSpacing: -0.2,
  },
  blockTop: {
    gap: 1,
  },
  blockTime: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
  blockTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 16,
    lineHeight: 19,
    letterSpacing: -0.2,
  },
  blockOvernight: {
    fontFamily: botanicalFont.semibold,
    fontSize: 10,
    lineHeight: 14,
    color: botanical.muted,
    marginTop: 2,
  },
  blockFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 2,
  },
  blockCategoryRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  blockCategory: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  checkboxBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxLight: {
    borderColor: 'rgba(246, 239, 223, 0.72)',
    backgroundColor: 'transparent',
  },
  checkboxDark: {
    borderColor: 'rgba(18, 61, 74, 0.7)',
    backgroundColor: 'transparent',
  },
  checkboxChecked: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
  },
  textLight: {
    color: botanical.ivory,
  },
  textLightMuted: {
    color: 'rgba(246, 239, 223, 0.78)',
  },
  textLightSubtle: {
    color: 'rgba(246, 239, 223, 0.88)',
  },
  textDark: {
    color: botanical.ink,
  },
  textDarkMuted: {
    color: 'rgba(23, 38, 43, 0.72)',
  },
  textDarkSubtle: {
    color: 'rgba(23, 38, 43, 0.85)',
  },
  textStrike: {
    textDecorationLine: 'line-through',
  },
  pressed: {
    opacity: 0.82,
  },
});
