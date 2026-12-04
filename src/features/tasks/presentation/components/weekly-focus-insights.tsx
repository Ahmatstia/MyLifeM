import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Flame, Play, Star } from 'lucide-react-native';
import { radius } from '@/theme/tokens';
import { botanical, botanicalFont } from './botanical-tokens';
import {
  buildWeeklyFocusInsights,
  formatMinutesCompact,
  type FocusSessionLike,
} from '../../domain/focus-insights';

export interface WeeklyFocusInsightsProps {
  sessions: FocusSessionLike[];
  endDay: string;
}

const CHART_BAR_MAX_HEIGHT = 86;
const CHART_BAR_MIN_ACTIVE = 14;

export const WeeklyFocusInsightsCard: React.FC<WeeklyFocusInsightsProps> = ({
  sessions,
  endDay,
}) => {
  const insights = buildWeeklyFocusInsights(sessions, endDay);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showAllReflections, setShowAllReflections] = useState(false);

  const activeDate =
    selectedDate && insights.days.some((d) => d.date === selectedDate)
      ? selectedDate
      : insights.bestDay?.date ?? endDay;

  const focusedDay =
    insights.days.find((d) => d.date === activeDate) ?? insights.days[insights.days.length - 1];

  const visibleSessions = showAllReflections
    ? insights.recentSessions
    : insights.recentSessions.slice(0, 4);

  return (
    <View style={styles.container}>
      {/* Deep Petrol 7-Day Focus Chart Card */}
      <View style={styles.heroCard}>
        <View pointerEvents="none" style={styles.arcOuter} />
        <View pointerEvents="none" style={styles.arcInner} />

        {/* Header Row */}
        <View style={styles.heroTopRow}>
          <View style={styles.citronTag}>
            <Flame size={13} color={botanical.petrol} strokeWidth={2.5} />
            <Text style={styles.citronTagText}>Fokus 7 hari</Text>
          </View>

          {insights.averageRating !== null ? (
            <View style={styles.ratingPill}>
              <Star size={12} color={botanical.citron} fill={botanical.citron} />
              <Text style={styles.ratingPillText}>{`${insights.averageRating}/5`}</Text>
            </View>
          ) : (
            <View style={styles.glassPill}>
              <Text style={styles.glassPillText}>{`${insights.sessionCount} sesi`}</Text>
            </View>
          )}
        </View>

        {/* Big Metric */}
        <View style={styles.metricBlock}>
          <Text style={styles.metricValue}>{insights.totalLabel}</Text>
          <Text style={styles.metricSubtitle}>
            {insights.sessionCount > 0
              ? `${insights.sessionCount} sesi · ${insights.activeDaysCount} dari 7 hari aktif`
              : 'Belum ada sesi fokus tercatat di 7 hari ini'}
          </Text>
        </View>

        {/* 7-Day Interactive Bar Chart */}
        <View style={styles.chartWrap}>
          {insights.days.map((d) => {
            const isSelected = d.date === activeDate;
            const ratio = insights.maxMinutes > 0 ? d.minutes / insights.maxMinutes : 0;
            const fillHeight =
              d.minutes > 0
                ? Math.max(CHART_BAR_MIN_ACTIVE, Math.round(ratio * CHART_BAR_MAX_HEIGHT))
                : 0;

            return (
              <Pressable
                key={d.date}
                onPress={() => setSelectedDate(d.date)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${d.dayShort} tanggal ${d.dayNum}, ${d.minutes} menit fokus, ${d.sessionCount} sesi`}
                style={({ pressed }) => [styles.barCol, pressed && styles.pressed]}
              >
                <Text
                  style={[
                    styles.barTopLabel,
                    isSelected && d.minutes > 0 && styles.barTopLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {d.minutes > 0 && (isSelected || d.date === insights.bestDay?.date)
                    ? `${d.minutes}m`
                    : ' '}
                </Text>

                <View style={styles.barTrack}>
                  {fillHeight > 0 ? (
                    <View
                      style={[
                        styles.barFill,
                        { height: fillHeight },
                        isSelected ? styles.barFillSelected : styles.barFillNormal,
                      ]}
                    />
                  ) : null}
                </View>

                <Text style={[styles.barDayShort, isSelected && styles.barDayShortSelected]}>
                  {d.dayShort}
                </Text>
                <Text style={[styles.barDayNum, isSelected && styles.barDayNumSelected]}>
                  {d.dayNum}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Selected Day Readout / Empty CTA */}
        {insights.sessionCount > 0 ? (
          <View style={styles.insightsFooter}>
            {focusedDay ? (
              <View style={styles.selectedDayStrip}>
                <Text style={styles.selectedDayText}>
                  {`${focusedDay.dayShort} ${focusedDay.dayNum}: ${formatMinutesCompact(
                    focusedDay.minutes
                  )} · ${focusedDay.sessionCount} sesi`}
                </Text>
              </View>
            ) : null}

            <View style={styles.insightChipsRow}>
              {insights.peakTimeSlot ? (
                <View style={styles.insightChip}>
                  <View style={[styles.chipDot, { backgroundColor: botanical.peach }]} />
                  <Text style={styles.insightChipText}>
                    {`Paling fokus: ${insights.peakTimeSlot}`}
                  </Text>
                </View>
              ) : null}

              {insights.bestDay ? (
                <View style={styles.insightChip}>
                  <View style={[styles.chipDot, { backgroundColor: botanical.citron }]} />
                  <Text style={styles.insightChipText}>
                    {`Hari terbaik: ${insights.bestDay.dayShort} (${insights.bestDay.minutes}m)`}
                  </Text>
                </View>
              ) : null}

              {insights.modeSummary.length > 0 ? (
                <View style={styles.insightChip}>
                  <View style={[styles.chipDot, { backgroundColor: botanical.tealSoft }]} />
                  <Text style={styles.insightChipText} numberOfLines={1}>
                    {insights.modeSummary
                      .slice(0, 2)
                      .map((m) => `${m.label} ${m.minutes}m`)
                      .join(' · ')}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.emptyActionRow}>
            <Text style={styles.emptyHint}>
              Mulai satu sesi di Ruang Fokus agar grafik & pola waktumu otomatis terbentuk.
            </Text>
            <Pressable
              onPress={() => router.push('/focus')}
              accessibilityRole="button"
              accessibilityLabel="Buka Ruang Fokus"
              style={({ pressed }) => [styles.emptyCtaLip, pressed && styles.pressed]}
            >
              <View style={styles.emptyCtaFace}>
                <Play size={14} color={botanical.petrol} fill={botanical.petrol} />
                <Text style={styles.emptyCtaText}>Buka Ruang Fokus</Text>
              </View>
            </Pressable>
          </View>
        )}
      </View>

      {/* Riwayat Refleksi Sesi Fokus */}
      {insights.recentSessions.length > 0 ? (
        <View style={styles.reflectionsCard}>
          <View style={styles.reflectionsHeader}>
            <View style={styles.reflectionsHeaderLeft}>
              <Text style={styles.reflectionsTitle}>Catatan sesi fokus</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{insights.recentSessions.length}</Text>
              </View>
            </View>

            {insights.recentSessions.length > 4 ? (
              <Pressable
                onPress={() => setShowAllReflections((prev) => !prev)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.toggleAllBtn, pressed && styles.pressed]}
              >
                <Text style={styles.toggleAllText}>
                  {showAllReflections ? 'Ringkas' : 'Lihat semua'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.sessionList}>
            {visibleSessions.map((entry) => (
              <View key={entry.id} style={styles.sessionItem}>
                <View style={styles.sessionTopRow}>
                  <Text style={styles.sessionTitle} numberOfLines={1}>
                    {entry.taskTitle}
                  </Text>
                  <View style={styles.durationBadge}>
                    <Text style={styles.durationBadgeText}>
                      {formatMinutesCompact(entry.durationMinutes)}
                    </Text>
                  </View>
                </View>

                <View style={styles.sessionMetaRow}>
                  <Text style={styles.sessionMetaText} numberOfLines={1}>
                    {`${entry.modeLabel} · ${entry.dateLabel}${
                      entry.clockLabel ? ` ${entry.clockLabel}` : ''
                    }`}
                  </Text>

                  {entry.rating !== null ? (
                    <View
                      style={styles.starsRow}
                      accessibilityLabel={`Kualitas fokus ${entry.rating} dari 5 bintang`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={12}
                          color={n <= entry.rating! ? botanical.petrol : '#C8BFA8'}
                          fill={n <= entry.rating! ? botanical.citron : 'transparent'}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>

                {entry.obstacle ? (
                  <View style={styles.notePeachBox}>
                    <Text style={styles.notePeachLabel}>Hambatan</Text>
                    <Text style={styles.noteBody}>{entry.obstacle}</Text>
                  </View>
                ) : null}

                {entry.nextAction ? (
                  <View style={styles.noteTealBox}>
                    <Text style={styles.noteTealLabel}>Langkah berikutnya</Text>
                    <Text style={styles.noteBody}>{entry.nextAction}</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.95 }],
  },

  // Deep Petrol Hero Chart Card
  heroCard: {
    backgroundColor: botanical.petrol,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomLeftRadius: 12,
    padding: 18,
    gap: 14,
    overflow: 'hidden',
  },
  arcOuter: {
    position: 'absolute',
    top: -48,
    right: -36,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: botanical.petrolArcSoft,
  },
  arcInner: {
    position: 'absolute',
    top: -18,
    right: -10,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: botanical.petrolArcStrong,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  citronTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: botanical.citron,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  citronTagText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  ratingPillText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  glassPill: {
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  glassPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  metricBlock: {
    gap: 2,
  },
  metricValue: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 34,
    lineHeight: 38,
    color: botanical.ivory,
    letterSpacing: -0.7,
    fontVariant: ['tabular-nums'],
  },
  metricSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.mutedOnPetrol,
  },

  // 7-Day Bar Chart
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barTopLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 10,
    lineHeight: 13,
    color: botanical.mutedOnPetrol,
    fontVariant: ['tabular-nums'],
  },
  barTopLabelActive: {
    color: botanical.citron,
  },
  barTrack: {
    width: '100%',
    maxWidth: 30,
    height: CHART_BAR_MAX_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(246, 239, 223, 0.12)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: radius.pill,
  },
  barFillNormal: {
    backgroundColor: botanical.teal,
  },
  barFillSelected: {
    backgroundColor: botanical.citron,
  },
  barDayShort: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 14,
    color: botanical.mutedOnPetrol,
  },
  barDayShortSelected: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.citron,
  },
  barDayNum: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(246, 239, 223, 0.56)',
    fontVariant: ['tabular-nums'],
  },
  barDayNumSelected: {
    color: botanical.ivory,
    fontFamily: botanicalFont.extrabold,
  },

  // Insight Footer
  insightsFooter: {
    gap: 10,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(246, 239, 223, 0.14)',
  },
  selectedDayStrip: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedDayText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  insightChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  insightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  chipDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  insightChipText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
  },

  // Empty State inside Petrol Card
  emptyActionRow: {
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(246, 239, 223, 0.14)',
  },
  emptyHint: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.mutedOnPetrol,
  },
  emptyCtaLip: {
    alignSelf: 'flex-start',
    paddingBottom: 3,
    backgroundColor: botanical.citronEdge,
    borderRadius: radius.pill,
  },
  emptyCtaFace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: botanical.citron,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  emptyCtaText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.petrol,
  },

  // Reflections Card
  reflectionsCard: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 26,
    padding: 18,
    gap: 12,
  },
  reflectionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reflectionsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reflectionsTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 18,
    lineHeight: 22,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  countBadge: {
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  countBadgeText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  toggleAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivorySand,
  },
  toggleAllText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },
  sessionList: {
    gap: 10,
  },
  sessionItem: {
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 20,
    padding: 13,
    gap: 7,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionTitle: {
    flex: 1,
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 19,
    color: botanical.ink,
  },
  durationBadge: {
    backgroundColor: botanical.citron,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  durationBadgeText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  sessionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionMetaText: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
    fontVariant: ['tabular-nums'],
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  notePeachBox: {
    backgroundColor: botanical.peachSoft,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 2,
  },
  notePeachLabel: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 11,
    lineHeight: 14,
    color: botanical.peachInk,
  },
  noteTealBox: {
    backgroundColor: botanical.tealSoft,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 2,
  },
  noteTealLabel: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 11,
    lineHeight: 14,
    color: botanical.tealInk,
  },
  noteBody: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.ink,
  },
});
