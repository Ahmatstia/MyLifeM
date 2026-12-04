import React, { useState } from 'react';
import { View, StyleSheet, Pressable, Text } from 'react-native';
import { router } from 'expo-router';
import { MapPin, Sun, Moon, Sunrise, Sunset, ArrowUpRight } from 'lucide-react-native';
import { fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import { todayColors as c } from '@/theme/today';
import { AppText } from '@/shared/ui/app-text';
import { AppBottomSheet } from '@/shared/ui/app-bottom-sheet';
import { hapticSelection } from '@/shared/utils/haptics';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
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
    hapticSelection();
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
        onPress={() => {
          hapticSelection();
          setSheetVisible(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={
          nextPrayer
            ? `Jadwal azan: ${nextPrayer.name} pukul ${nextPrayer.formattedTime}${remainingText ? `, ${remainingText}` : ''}, lokasi ${cityName}. Ketuk untuk lihat semua jadwal.`
            : `Jadwal azan, lokasi ${cityName}`
        }
        style={({ pressed }) => [styles.blob, pressed && styles.pressed]}
      >
        <View style={styles.blobHeader}>
          <NextIcon size={17} color={botanical.ink} strokeWidth={2.2} />
          <Text style={styles.prayerName} numberOfLines={1}>
            {nextPrayer ? nextPrayer.name : 'Jadwal salat'}
          </Text>
        </View>

        <Text style={styles.timeValue} numberOfLines={1} adjustsFontSizeToFit>
          {nextPrayer ? nextPrayer.formattedTime : '--:--'}
        </Text>

        <Text style={styles.metaText} numberOfLines={1}>
          {remainingText ? `${remainingText} di ${shortCity}` : `Di ${shortCity}`}
        </Text>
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
                      color={prayer.isNext ? botanical.ivory : botanical.ink}
                      style={{ fontFamily: botanicalFont.bold }}
                    >
                      {prayer.name}
                    </AppText>
                    {statusText ? (
                      <AppText
                        variant="labelSmall"
                        color={prayer.isNext ? botanical.citron : prayer.isCurrent ? botanical.tealInk : botanical.muted}
                      >
                        {statusText}
                      </AppText>
                    ) : null}
                  </View>
                  <AppText
                    variant="titleMedium"
                    tabularNums
                    color={prayer.isNext ? botanical.ivory : botanical.ink}
                    style={{ fontFamily: botanicalFont.displayExtraBold }}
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
            <MapPin size={16} color={botanical.petrol} />
            <AppText variant="labelLarge" color={botanical.ink} style={{ flex: 1, fontFamily: fontFamily.semibold }}>
              Ubah lokasi azan ({cityName})
            </AppText>
            <ArrowUpRight size={16} color={botanical.petrol} />
          </Pressable>
        </View>
      </AppBottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  blob: {
    flex: 1,
    minWidth: 0,
    minHeight: 126,
    backgroundColor: botanical.peach,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderBottomRightRadius: 34,
    borderBottomLeftRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    justifyContent: 'space-between',
    gap: 6,
  },
  blobHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  prayerName: {
    flex: 1,
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.ink,
  },
  timeValue: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 34,
    lineHeight: 38,
    color: botanical.petrol,
    letterSpacing: -0.7,
    fontVariant: ['tabular-nums'],
  },
  metaText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(23, 38, 43, 0.78)',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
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
    borderRadius: 18,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  cellLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectedCell: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  currentCell: {
    backgroundColor: botanical.tealSoft,
    borderColor: 'rgba(30, 138, 140, 0.25)',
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
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: c.line,
  },
});
