import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { MapPin, Sun, Moon, Sunrise, Sunset, ChevronRight, ArrowUpRight } from 'lucide-react-native';
import { fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import { todayColors as c } from '@/theme/today';
import { AppText } from '@/shared/ui/app-text';
import { AppBottomSheet } from '@/shared/ui/app-bottom-sheet';
import type { TodayPrayerSchedule } from '../../domain/entities/prayer-times.entity';

export interface PrayerTimesWidgetProps {
  schedule: TodayPrayerSchedule;
  onPressLocation?: () => void;
}

const prayerIcons = { fajr: Sunrise, dhuhr: Sun, asr: Sun, maghrib: Sunset, isha: Moon };

export const PrayerTimesWidget: React.FC<PrayerTimesWidgetProps> = ({ schedule, onPressLocation }) => {
  const [sheetVisible, setSheetVisible] = useState(false);
  const { prayers, nextPrayer, remainingText, cityName } = schedule;
  const NextIcon = nextPrayer ? prayerIcons[nextPrayer.key] : Sun;
  const shortCity = cityName.split(' (')[0];

  const handleLocationPress = () => {
    setSheetVisible(false);
    if (onPressLocation) {
      onPressLocation();
    } else {
      router.push({ pathname: '/settings', params: { section: 'prayer' } });
    }
  };

  return (
    <>
      <Pressable
        onPress={() => setSheetVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={
          nextPrayer
            ? `Jadwal azan: ${nextPrayer.name} pukul ${nextPrayer.formattedTime}${remainingText ? `, ${remainingText}` : ''}, lokasi ${cityName}. Ketuk untuk lihat semua jadwal.`
            : `Jadwal azan, lokasi ${cityName}`
        }
        style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
      >
        <View style={styles.tileHeader}>
          <View style={styles.tileHeaderLeft}>
            <View style={styles.iconBadge}>
              <NextIcon size={14} color={c.goldInk} strokeWidth={2.2} />
            </View>
            <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
              AZAN
            </AppText>
          </View>
          <ChevronRight size={14} color={c.muted} />
        </View>

        <View style={styles.tileBody}>
          <AppText variant="labelMedium" color={c.goldInk} numberOfLines={1}>
            {nextPrayer ? nextPrayer.name : 'Jadwal salat'}
          </AppText>
          <AppText variant="headlineSmall" tabularNums style={styles.timeValue} numberOfLines={1}>
            {nextPrayer ? nextPrayer.formattedTime : '--:--'}
          </AppText>
        </View>

        <AppText variant="bodySmall" color={c.muted} numberOfLines={1} style={styles.metaText}>
          {remainingText ? `${remainingText} · ${shortCity}` : shortCity}
        </AppText>
      </Pressable>

      <AppBottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Jadwal salat hari ini"
        subtitle={
          remainingText && nextPrayer
            ? `${nextPrayer.name} dalam ${remainingText} · ${cityName}`
            : cityName
        }
      >
        <View style={styles.sheetContent}>
          <View style={styles.timetable}>
            {prayers.map((prayer) => {
              const statusText = prayer.isNext
                ? 'Berikutnya'
                : prayer.isCurrent
                  ? 'Berjalan'
                  : prayer.isPassed
                    ? 'Selesai'
                    : '';
              return (
                <View
                  key={prayer.key}
                  style={[
                    styles.cell,
                    prayer.isNext && styles.selectedCell,
                    prayer.isCurrent && !prayer.isNext && styles.currentCell,
                    prayer.isPassed && !prayer.isCurrent && styles.passedCell,
                  ]}
                  accessible
                  accessibilityLabel={`${prayer.name}, pukul ${prayer.formattedTime}${statusText ? `, ${statusText}` : ''}`}
                >
                  <View style={styles.cellLeft}>
                    <AppText
                      variant="titleSmall"
                      color={prayer.isNext ? c.card : c.ink}
                      style={{ fontFamily: fontFamily.semibold }}
                    >
                      {prayer.name}
                    </AppText>
                    {statusText ? (
                      <AppText
                        variant="labelSmall"
                        color={prayer.isNext ? c.goldSoft : prayer.isCurrent ? c.mintInk : c.muted}
                      >
                        {statusText}
                      </AppText>
                    ) : null}
                  </View>
                  <AppText
                    variant="titleMedium"
                    tabularNums
                    color={prayer.isNext ? c.card : c.ink}
                    style={{ fontFamily: fontFamily.display }}
                  >
                    {prayer.formattedTime}
                  </AppText>
                </View>
              );
            })}
          </View>

          <Pressable
            onPress={handleLocationPress}
            accessibilityRole="button"
            accessibilityLabel={`Ubah lokasi jadwal azan, saat ini ${cityName}`}
            style={({ pressed }) => [styles.locationBtn, pressed && styles.pressed]}
          >
            <MapPin size={16} color={c.goldInk} />
            <AppText variant="labelLarge" color={c.goldInk} style={{ flex: 1 }}>
              Ubah lokasi azan ({cityName})
            </AppText>
            <ArrowUpRight size={16} color={c.goldInk} />
          </Pressable>
        </View>
      </AppBottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 118,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 22,
    padding: 14,
    justifyContent: 'space-between',
    gap: space[2],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[1],
  },
  tileHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBadge: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: c.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    letterSpacing: 0.6,
    fontFamily: fontFamily.semibold,
  },
  tileBody: {
    gap: 1,
  },
  timeValue: {
    fontFamily: fontFamily.display,
    fontSize: 22,
    lineHeight: 26,
    color: c.ink,
  },
  metaText: {
    fontSize: 11,
    lineHeight: 15,
  },
  pressed: {
    opacity: 0.72,
  },
  sheetContent: {
    gap: space[4],
  },
  timetable: {
    gap: space[2],
  },
  cell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
  },
  cellLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectedCell: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
  currentCell: {
    backgroundColor: c.mint,
    borderColor: 'rgba(44, 107, 79, 0.25)',
  },
  passedCell: {
    opacity: 0.62,
  },
  locationBtn: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderRadius: radius.lg,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
  },
});
