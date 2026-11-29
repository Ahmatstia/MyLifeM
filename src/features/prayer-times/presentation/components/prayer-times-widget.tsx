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

  const handleLocationPress = () => {
    setSheetVisible(false);
    if (onPressLocation) {
      onPressLocation();
    } else {
      router.push('/settings');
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
        style={({ pressed }) => [styles.strip, pressed && styles.pressed]}
      >
        <View style={styles.stripLeft}>
          <View style={styles.iconBadge}>
            <NextIcon size={16} color={c.goldInk} strokeWidth={2.2} />
          </View>
          <View style={styles.stripTextWrap}>
            {nextPrayer ? (
              <AppText variant="labelLarge" style={styles.stripTitle} numberOfLines={1}>
                {nextPrayer.name}{' '}
                <AppText variant="titleSmall" tabularNums style={styles.stripTime}>
                  {nextPrayer.formattedTime}
                </AppText>
                {remainingText ? (
                  <AppText variant="bodySmall" color={c.goldInk}> · {remainingText}</AppText>
                ) : null}
              </AppText>
            ) : (
              <AppText variant="labelLarge" style={styles.stripTitle}>Jadwal azan</AppText>
            )}
          </View>
        </View>
        <View style={styles.stripRight}>
          <AppText variant="labelSmall" color={c.goldInk} numberOfLines={1} style={styles.cityChipText}>
            {cityName}
          </AppText>
          <ChevronRight size={16} color={c.goldInk} />
        </View>
      </Pressable>

      <AppBottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Jadwal salat hari ini"
        subtitle={cityName}
      >
        <View style={styles.sheetContent}>
          <View style={styles.timetable}>
            {prayers.map((prayer) => (
              <View
                key={prayer.key}
                style={[styles.cell, prayer.isNext && styles.selectedCell]}
                accessible
                accessibilityLabel={`${prayer.name}, pukul ${prayer.formattedTime}${prayer.isNext ? ', berikutnya' : ''}`}
              >
                <AppText variant="labelMedium" color={prayer.isNext ? c.card : c.goldInk}>
                  {prayer.name}
                </AppText>
                <AppText variant="titleMedium" tabularNums color={prayer.isNext ? c.card : c.ink}>
                  {prayer.formattedTime}
                </AppText>
              </View>
            ))}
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
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    backgroundColor: c.goldSoft,
    borderWidth: 1,
    borderColor: c.gold,
    borderRadius: radius.xl,
    paddingVertical: space[2],
    paddingHorizontal: space[3],
    minHeight: touchTarget.min,
  },
  stripLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minWidth: 0,
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.md,
    backgroundColor: c.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  stripTitle: {
    color: c.ink,
  },
  stripTime: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  stripRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    flexShrink: 0,
    maxWidth: '40%',
  },
  cityChipText: {
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.72,
  },
  sheetContent: {
    gap: space[4],
  },
  timetable: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  cell: {
    flexBasis: '30%',
    flexGrow: 1,
    paddingVertical: space[3],
    paddingHorizontal: space[2],
    alignItems: 'center',
    gap: space[1],
    borderRadius: radius.lg,
    backgroundColor: c.goldSoft,
    borderWidth: 1,
    borderColor: c.gold,
  },
  selectedCell: {
    backgroundColor: c.ink,
    borderColor: c.ink,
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
