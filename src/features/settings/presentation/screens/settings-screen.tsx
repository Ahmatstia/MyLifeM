import { backOrHome } from '@/shared/utils/back-or-home';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Palette,
  Vibrate,
  Sun,
  Coffee,
  Droplet,
  Download,
  ShieldCheck,
  Lock,
  RefreshCw,
  Heart,
  Star,
  MapPin,
  Moon,
  Check,
  Compass,
  Bell,
} from 'lucide-react-native';
import { colors } from '@/theme/colors';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { space, fontFamily, radius, typography, touchTarget } from '@/theme/tokens';
import {
  Screen,
  AppText,
  Button,
  AppBottomSheet,
  Banner,
} from '@/shared/ui';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { CategoryManagerModal } from '@/features/categories/presentation/components/category-manager-modal';
import { AlarmSoundPickerSheet } from '@/features/tasks/presentation/components/alarm-sound-picker-sheet';
import { ALL_PRAYER_KEYS, DEFAULT_SETTINGS } from '../../domain/entities/settings.entity';
import {
  INDONESIA_PRAYER_CITIES,
  type PrayerKey,
  type PrayerLocationPreset,
} from '@/features/prayer-times/domain/entities/prayer-times.entity';
import { subscribePrayerReminderStatus } from '@/features/prayer-times/data/services/prayer-notification.service';
import { useSettings } from '../hooks/use-settings';

const POMODORO_OPTIONS = [15, 25, 45, 60];
const DEEP_FLOW_OPTIONS = [45, 50, 60, 90];
const PRAYER_LEAD_OPTIONS = [
  { minutes: 0, label: 'Tepat waktu' },
  { minutes: 5, label: '5 mnt' },
  { minutes: 10, label: '10 mnt' },
  { minutes: 15, label: '15 mnt' },
] as const;
const PRAYER_TOGGLE_OPTIONS: { key: PrayerKey; label: string }[] = [
  { key: 'fajr', label: 'Subuh' },
  { key: 'dhuhr', label: 'Dzuhur' },
  { key: 'asr', label: 'Ashar' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isya' },
];

interface BotanicalSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
}

const BotanicalSwitch: React.FC<BotanicalSwitchProps> = ({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}) => (
  <Pressable
    onPress={() => {
      if (!disabled) onValueChange(!value);
    }}
    disabled={disabled}
    accessibilityRole="switch"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ checked: value, disabled: !!disabled }}
    hitSlop={8}
    style={[
      styles.switchTrack,
      value ? styles.switchTrackOn : styles.switchTrackOff,
      disabled && styles.switchDisabled,
    ]}
  >
    <View style={[styles.switchThumb, value ? styles.switchThumbOn : styles.switchThumbOff]} />
  </Pressable>
);

interface SectionHeadingProps {
  title: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}

const SectionHeading: React.FC<SectionHeadingProps> = ({ title, icon: Icon }) => (
  <View style={styles.sectionHeaderRow}>
    <Text accessibilityRole="header" style={styles.sectionHeaderTitle}>
      {title}
    </Text>
    <View style={styles.sectionIconCircle}>
      <Icon size={14} color={botanical.tealInk} strokeWidth={2.3} />
    </View>
  </View>
);

export const SettingsScreen: React.FC = () => {
  const params = useLocalSearchParams<{ section?: string }>();
  const {
    settings,
    stats,
    isLoading,
    settingsError,
    isSavingSettings,
    backupBusy,
    backupError,
    backupNotice,
    pendingBackup,
    recoveryAvailable,
    closeBackup,
    updateSetting,
    exportBackup,
    inspectBackup,
    restoreBackup,
    exportRecovery,
    refresh,
  } = useSettings();

  const [confirmation, setConfirmation] = useState('');
  const [isCategoryManagerVisible, setIsCategoryManagerVisible] = useState(
    params?.section === 'categories'
  );
  const [isLocationPickerVisible, setIsLocationPickerVisible] = useState(
    params?.section === 'prayer'
  );
  const [isAlarmSoundPickerVisible, setIsAlarmSoundPickerVisible] = useState(
    params?.section === 'alarm'
  );
  const [citySearch, setCitySearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'WIB' | 'WITA' | 'WIT'>('ALL');
  const [customCityName, setCustomCityName] = useState('');
  const [customLat, setCustomLat] = useState('');
  const [customLng, setCustomLng] = useState('');
  const [customLocError, setCustomLocError] = useState<string | null>(null);
  const [prayerReminderWarning, setPrayerReminderWarning] = useState<string | null>(null);

  useEffect(() => subscribePrayerReminderStatus(setPrayerReminderWarning), []);

  const activePrayerCity = settings.prayerCity || 'Jakarta (WIB)';
  const activePrayerLat = settings.prayerLatitude ?? -6.2088;
  const activePrayerLng = settings.prayerLongitude ?? 106.8456;
  const prayerReminderEnabled = Boolean(settings.prayerReminderEnabled);
  const prayerReminderMinutesBefore = settings.prayerReminderMinutesBefore ?? 0;
  const prayerReminderKeys: PrayerKey[] = Array.isArray(settings.prayerReminderKeys)
    ? settings.prayerReminderKeys
    : ALL_PRAYER_KEYS;

  const handleTogglePrayerKey = (key: PrayerKey) => {
    const exists = prayerReminderKeys.includes(key);
    const next = exists
      ? prayerReminderKeys.filter((k) => k !== key)
      : ALL_PRAYER_KEYS.filter((k) => k === key || prayerReminderKeys.includes(k));
    void updateSetting({ prayerReminderKeys: next });
  };
  const activeDefaultAlarmTrackId =
    settings.defaultAlarmTrackId || DEFAULT_SETTINGS.defaultAlarmTrackId;
  const activeDefaultAlarmTrackName =
    settings.defaultAlarmTrackName || DEFAULT_SETTINGS.defaultAlarmTrackName;
  const activeDefaultAlarmTrackUri =
    settings.defaultAlarmTrackUri ?? DEFAULT_SETTINGS.defaultAlarmTrackUri;

  const filteredCities = INDONESIA_PRAYER_CITIES.filter((city) => {
    const matchesRegion = regionFilter === 'ALL' || city.region === regionFilter;
    const matchesQuery =
      !citySearch.trim() ||
      city.cityName.toLowerCase().includes(citySearch.trim().toLowerCase());
    return matchesRegion && matchesQuery;
  });

  const closeLocationPicker = () => {
    if (!isSavingSettings) {
      setCustomLocError(null);
      setIsLocationPickerVisible(false);
    }
  };

  const handleSelectCityPreset = async (preset: PrayerLocationPreset) => {
    setCustomLocError(null);
    const saved = await updateSetting({
      prayerCity: preset.cityName,
      prayerLatitude: preset.latitude,
      prayerLongitude: preset.longitude,
    });
    if (saved) setIsLocationPickerVisible(false);
  };

  const handleSaveCustomLocation = async () => {
    const nameTrim = customCityName.trim();
    const latNum = parseFloat(customLat.replace(',', '.'));
    const lngNum = parseFloat(customLng.replace(',', '.'));

    if (!nameTrim) {
      setCustomLocError('Nama kota/daerah wajib diisi.');
      return;
    }
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setCustomLocError('Latitude harus berupa angka valid antara -90 dan 90.');
      return;
    }
    if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
      setCustomLocError('Longitude harus berupa angka valid antara -180 dan 180.');
      return;
    }

    setCustomLocError(null);
    const saved = await updateSetting({
      prayerCity: nameTrim,
      prayerLatitude: latNum,
      prayerLongitude: lngNum,
    });
    if (saved) {
      setCustomCityName('');
      setCustomLat('');
      setCustomLng('');
      setIsLocationPickerVisible(false);
    }
  };

  return (
    <Screen scrollable style={styles.screenRoot}>
      {/* Header Botanical Pop */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={backOrHome}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={({ pressed }) => [styles.backCircleBtn, pressed && styles.pressed]}
        >
          <ChevronLeft size={21} color={botanical.ink} strokeWidth={2.4} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.pageTitle}>
          Pengaturan
        </Text>
      </View>

      {settingsError ? (
        <View style={styles.cardGroup}>
          <Banner variant="error" message={settingsError} />
          <Button
            title="Muat Ulang Pengaturan"
            variant="outlined"
            onPress={refresh}
            disabled={isLoading || isSavingSettings}
          />
        </View>
      ) : null}

      {/* 1. Lokasi dan jadwal azan */}
      <SectionHeading title="Lokasi dan jadwal azan" icon={Moon} />
      <View style={styles.cardGroup}>
        <Pressable
          onPress={() => {
            setCustomLocError(null);
            setIsLocationPickerVisible(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Lokasi jadwal azan"
          style={({ pressed }) => [styles.settingItemRow, pressed && styles.pressedRow]}
        >
          <View style={[styles.leafIconBox, { backgroundColor: botanical.citron }]}>
            <MapPin size={19} color={botanical.petrol} strokeWidth={2.3} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>Lokasi jadwal azan</Text>
            <Text style={styles.settingItemSub} numberOfLines={1}>
              {activePrayerCity}
            </Text>
            <Text style={styles.settingItemCoords} numberOfLines={1}>
              {`${activePrayerLat.toFixed(2)}, ${activePrayerLng.toFixed(2)}`}
            </Text>
          </View>
          <View style={styles.pillPeach}>
            <Text style={styles.pillPeachText}>Ubah kota</Text>
          </View>
        </Pressable>

        <View style={styles.divider} />

        {/* Pengingat Waktu Shalat / Azan (Opsional) */}
        <View style={styles.settingItemRow}>
          <View style={[styles.leafIconBox, { backgroundColor: botanical.tealSoft }]}>
            <Bell size={19} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>Pengingat waktu shalat</Text>
            <Text style={styles.settingItemSub}>
              {prayerReminderEnabled
                ? `${prayerReminderKeys.length} waktu · ${
                    prayerReminderMinutesBefore === 0
                      ? 'tepat waktu azan'
                      : `${prayerReminderMinutesBefore} mnt sebelumnya`
                  }`
                : 'Opsional · pengingat 5 waktu shalat lokal'}
            </Text>
          </View>
          <BotanicalSwitch
            accessibilityLabel="Pengingat waktu shalat"
            disabled={isLoading || isSavingSettings}
            value={prayerReminderEnabled}
            onValueChange={(value) => {
              void updateSetting({
                prayerReminderEnabled: value,
                ...(value && prayerReminderKeys.length === 0
                  ? { prayerReminderKeys: [...ALL_PRAYER_KEYS] }
                  : {}),
              });
            }}
          />
        </View>

        {prayerReminderEnabled ? (
          <View style={styles.prayerReminderPanel}>
            <Text style={styles.prayerSubLabel}>Waktu pengingat</Text>
            <View style={styles.chipsRow}>
              {PRAYER_LEAD_OPTIONS.map((opt) => {
                const selected = prayerReminderMinutesBefore === opt.minutes;
                return (
                  <Pressable
                    key={opt.minutes}
                    onPress={() => void updateSetting({ prayerReminderMinutesBefore: opt.minutes })}
                    disabled={isLoading || isSavingSettings}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.prayerLeadChip,
                      selected && styles.durationChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.prayerLeadText,
                        selected && styles.prayerLeadTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.prayerSubLabel}>Waktu shalat yang diingatkan</Text>
            <View style={styles.prayerKeysRow}>
              {PRAYER_TOGGLE_OPTIONS.map((opt) => {
                const selected = prayerReminderKeys.includes(opt.key);
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleTogglePrayerKey(opt.key)}
                    disabled={isLoading || isSavingSettings}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`Ingatkan waktu ${opt.label}`}
                    style={({ pressed }) => [
                      styles.prayerKeyPill,
                      selected && styles.prayerKeyPillActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    {selected ? (
                      <Check size={12} color={botanical.citron} strokeWidth={3} />
                    ) : null}
                    <Text
                      style={[
                        styles.prayerKeyText,
                        selected && styles.prayerKeyTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {prayerReminderWarning ? (
              <View style={styles.prayerWarnNote}>
                <Text style={styles.prayerWarnText}>{prayerReminderWarning}</Text>
                <Pressable
                  onPress={() => void updateSetting({ prayerReminderEnabled: true })}
                  accessibilityRole="button"
                  accessibilityLabel="Coba jadwalkan ulang pengingat shalat"
                  style={({ pressed }) => [styles.prayerRetryBtn, pressed && styles.pressedRow]}
                >
                  <Text style={styles.prayerRetryText}>Coba lagi</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.prayerInfoNote}>
                <Text style={styles.prayerInfoText}>
                  {prayerReminderKeys.length === 0
                    ? 'Pilih minimal satu waktu shalat agar pengingat aktif.'
                    : `Pengingat disiapkan 3 hari ke depan (metode Kemenag RI · ${activePrayerCity}).`}
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>

      {/* 2. Kategori */}
      <SectionHeading title="Kategori" icon={Palette} />
      <View style={styles.cardGroup}>
        <Pressable
          onPress={() => setIsCategoryManagerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Kelola kategori"
          style={({ pressed }) => [styles.settingItemRow, pressed && styles.pressedRow]}
        >
          <View style={[styles.leafIconBox, { backgroundColor: botanical.peach }]}>
            <Palette size={19} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>Kelola kategori</Text>
            <Text style={styles.settingItemSub}>
              Satu daftar kategori untuk Target, Tugas, Kalender, Rutin, dan Catatan Ide.
            </Text>
          </View>
          <ChevronRight size={18} color={botanical.muted} strokeWidth={2.2} />
        </Pressable>
      </View>

      {/* 3. Alarm tugas */}
      <SectionHeading title="Alarm tugas" icon={Bell} />
      <View style={styles.cardGroup}>
        <Pressable
          onPress={() => setIsAlarmSoundPickerVisible(true)}
          disabled={isLoading || isSavingSettings}
          accessibilityRole="button"
          accessibilityLabel="Suara alarm default"
          style={({ pressed }) => [styles.settingItemRow, pressed && styles.pressedRow]}
        >
          <View style={[styles.leafIconBox, { backgroundColor: botanical.peachSoft }]}>
            <Bell size={19} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>Suara alarm default</Text>
            <Text style={styles.settingItemSub} numberOfLines={1}>
              {activeDefaultAlarmTrackName}
            </Text>
          </View>
          <View style={styles.pillOutline}>
            <Text style={styles.pillOutlineText}>Ubah</Text>
          </View>
        </Pressable>
      </View>

      {/* 4. Preferensi fokus */}
      <SectionHeading title="Preferensi fokus" icon={Coffee} />
      <View style={styles.cardGroup}>
        {/* Layar tetap terjaga */}
        <View style={styles.settingItemRow}>
          <View style={[styles.leafIconBox, { backgroundColor: botanical.peachSoft }]}>
            <Sun size={19} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>Layar tetap terjaga</Text>
            <Text style={styles.settingItemSub}>Layar menyala selama sesi fokus.</Text>
          </View>
          <BotanicalSwitch
            accessibilityLabel="Layar tetap terjaga"
            disabled={isLoading || isSavingSettings}
            value={settings.keepAwakeEnabled}
            onValueChange={(value) => {
              void updateSetting({ keepAwakeEnabled: value });
            }}
          />
        </View>

        <View style={styles.divider} />

        {/* Durasi Pomodoro */}
        <View style={styles.chipSettingBlock}>
          <View style={styles.chipSettingHeader}>
            <View style={[styles.leafIconBox, { backgroundColor: botanical.citron }]}>
              <Coffee size={19} color={botanical.petrol} strokeWidth={2.2} />
            </View>
            <View style={styles.chipSettingText}>
              <Text style={styles.settingItemTitle}>Durasi Pomodoro</Text>
              <Text style={styles.settingItemSub}>
                {`${settings.pomodoroMinutes} menit per sesi`}
              </Text>
            </View>
          </View>
          <View style={styles.chipsRow}>
            {POMODORO_OPTIONS.map((mins) => {
              const isSelected = settings.pomodoroMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => updateSetting({ pomodoroMinutes: mins })}
                  disabled={isLoading || isSavingSettings}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.durationChip,
                    isSelected && styles.durationChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.durationChipText,
                      isSelected && styles.durationChipTextActive,
                    ]}
                  >
                    {`${mins}m`}
                  </Text>
                  {isSelected ? (
                    <Star size={11} color={botanical.citron} fill={botanical.citron} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Durasi Deep Flow */}
        <View style={styles.chipSettingBlock}>
          <View style={styles.chipSettingHeader}>
            <View style={[styles.leafIconBox, { backgroundColor: botanical.tealSoft }]}>
              <Droplet size={19} color={botanical.petrol} strokeWidth={2.2} />
            </View>
            <View style={styles.chipSettingText}>
              <Text style={styles.settingItemTitle}>Durasi Deep Flow</Text>
              <Text style={styles.settingItemSub}>
                {`${settings.deepFlowMinutes} menit per sesi`}
              </Text>
            </View>
          </View>
          <View style={styles.chipsRow}>
            {DEEP_FLOW_OPTIONS.map((mins) => {
              const isSelected = settings.deepFlowMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => updateSetting({ deepFlowMinutes: mins })}
                  disabled={isLoading || isSavingSettings}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.durationChip,
                    isSelected && styles.durationChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.durationChipText,
                      isSelected && styles.durationChipTextActive,
                    ]}
                  >
                    {`${mins}m`}
                  </Text>
                  {isSelected ? (
                    <Star size={11} color={botanical.citron} fill={botanical.citron} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Getaran haptik */}
        <View style={styles.settingItemRow}>
          <View style={[styles.leafIconBox, { backgroundColor: botanical.ivorySand }]}>
            <Vibrate size={19} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>Getaran haptik</Text>
            <Text style={styles.settingItemSub}>Umpan balik saat menyentuh.</Text>
          </View>
          <BotanicalSwitch
            disabled={isLoading || isSavingSettings}
            accessibilityLabel="Getaran haptik"
            value={settings.hapticsEnabled}
            onValueChange={(value) => {
              void updateSetting({ hapticsEnabled: value });
            }}
          />
        </View>
      </View>

      {/* 5. Data dan privasi */}
      <SectionHeading title="Data dan privasi" icon={Lock} />
      <View style={styles.onDeviceCard}>
        <View style={[styles.leafIconBox, { backgroundColor: botanical.tealSoft }]}>
          <ShieldCheck size={20} color={botanical.tealInk} strokeWidth={2.2} />
        </View>
        <View style={styles.onDeviceBannerContent}>
          <Text style={styles.onDeviceBannerTitle}>100% penyimpanan di perangkat</Text>
          <Text style={styles.onDeviceBannerDesc}>
            Semua catatan, target, dan jadwal tersimpan di memori ponselmu. Tanpa server pihak
            ketiga dan tanpa pelacak.
          </Text>
        </View>
      </View>

      {/* 6. Catatan di perangkat ini — Deep Petrol 4-Column Stat Strip */}
      {!isLoading ? (
        <>
          <SectionHeading title="Catatan di perangkat ini" icon={Download} />
          <View style={styles.petrolStatsStrip}>
            {(
              [
                ['Target', stats.targetsCount, botanical.citron],
                ['Tugas', stats.tasksCount, botanical.peach],
                ['Sesi fokus', stats.focusSessionsCount, botanical.tealSoft],
                ['Agenda', stats.agendaEventsCount, botanical.citron],
              ] as const
            ).map(([label, value, numColor]) => (
              <View key={label} style={styles.petrolStatCol}>
                <Text style={[styles.petrolStatValue, { color: numColor }]}>{value}</Text>
                <Text style={styles.petrolStatLabel} numberOfLines={2}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {/* 7. Cadangan */}
      <SectionHeading title="Cadangan" icon={Download} />
      <View style={styles.cardGroup}>
        <Pressable
          onPress={backupBusy ? undefined : exportBackup}
          accessibilityRole="button"
          accessibilityLabel="Buat cadangan"
          style={({ pressed }) => [styles.settingItemRow, pressed && styles.pressedRow]}
        >
          <View style={[styles.leafIconBox, { backgroundColor: botanical.citron }]}>
            <Download size={19} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>
              {backupBusy === 'export' ? 'Menyiapkan cadangan…' : 'Buat cadangan'}
            </Text>
            <Text style={styles.settingItemSub}>
              Simpan catatan, kategori, tahapan, dan preferensi sebagai berkas JSON.
            </Text>
          </View>
          <View style={styles.pillCitron}>
            <Text style={styles.pillCitronText}>Ekspor</Text>
          </View>
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          onPress={
            backupBusy
              ? undefined
              : async () => {
                  setConfirmation('');
                  await inspectBackup();
                }
          }
          accessibilityRole="button"
          accessibilityLabel="Pulihkan dari berkas"
          style={({ pressed }) => [styles.settingItemRow, pressed && styles.pressedRow]}
        >
          <View style={[styles.leafIconBox, { backgroundColor: botanical.peach }]}>
            <RefreshCw size={18} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <View style={styles.settingItemContent}>
            <Text style={styles.settingItemTitle}>
              {backupBusy === 'pick' ? 'Memeriksa berkas…' : 'Pulihkan dari berkas'}
            </Text>
            <Text style={styles.settingItemSub}>
              Tinjau isi cadangan sebelum mengganti data di ponsel ini.
            </Text>
          </View>
          <View style={styles.pillOutline}>
            <Text style={styles.pillOutlineText}>Pilih file</Text>
          </View>
        </Pressable>

        {recoveryAvailable ? (
          <>
            <View style={styles.divider} />
            <Pressable
              onPress={backupBusy ? undefined : exportRecovery}
              accessibilityRole="button"
              accessibilityLabel="Cadangan sebelum pemulihan"
              style={({ pressed }) => [styles.settingItemRow, pressed && styles.pressedRow]}
            >
              <View style={[styles.leafIconBox, { backgroundColor: botanical.tealSoft }]}>
                <ShieldCheck size={19} color={botanical.petrol} strokeWidth={2.2} />
              </View>
              <View style={styles.settingItemContent}>
                <Text style={styles.settingItemTitle}>Cadangan sebelum pemulihan</Text>
                <Text style={styles.settingItemSub}>
                  Salinan data sebelum pemulihan terakhir.
                </Text>
              </View>
              <ChevronRight size={18} color={botanical.muted} strokeWidth={2.2} />
            </Pressable>
          </>
        ) : null}

        {backupError && !pendingBackup ? (
          <View style={styles.bannerPad}>
            <Banner variant="error" message={backupError} />
          </View>
        ) : null}
        {backupNotice ? (
          <View style={styles.bannerPad}>
            <Banner variant="info" message={backupNotice} />
          </View>
        ) : null}
      </View>

      {/* 8. Footer Philosophy */}
      <View style={styles.footerBlock}>
        <View style={[styles.leafIconBox, styles.footerHeartBox]}>
          <Heart size={19} color={botanical.petrol} strokeWidth={2.2} />
        </View>
        <Text style={styles.footerVersion}>MyLife v1.0.0 · Edisi Kertas Hangat</Text>
        <Text style={styles.footerQuote}>
          Ruang pribadi untuk merawat hidup yang kamu pilih. Tanpa kebisingan notifikasi, tanpa
          algoritma manipulatif.
        </Text>
      </View>

      <View style={{ height: space[10] }} />

      {/* Modals & Sheets */}
      {isCategoryManagerVisible ? (
        <CategoryManagerModal
          visible
          onClose={() => setIsCategoryManagerVisible(false)}
        />
      ) : null}

      <AlarmSoundPickerSheet
        visible={isAlarmSoundPickerVisible}
        mode="global"
        selectedTrackId={activeDefaultAlarmTrackId}
        selectedTrackName={activeDefaultAlarmTrackName}
        selectedTrackUri={activeDefaultAlarmTrackUri}
        globalDefault={{
          id: activeDefaultAlarmTrackId,
          name: activeDefaultAlarmTrackName,
          uri: activeDefaultAlarmTrackUri,
        }}
        onClose={() => setIsAlarmSoundPickerVisible(false)}
        onSelect={(selected) => {
          void updateSetting({
            defaultAlarmTrackId: selected.trackId,
            defaultAlarmTrackName: selected.trackName,
            defaultAlarmTrackUri: selected.trackUri,
          });
        }}
      />

      {/* Location Picker Sheet for Azan */}
      <AppBottomSheet
        visible={isLocationPickerVisible}
        onClose={closeLocationPicker}
        title="Pilih Lokasi Jadwal Azan"
        subtitle="Jadwal waktu shalat dihitung akurat menggunakan metode Kemenag RI sesuai titik koordinat kotamu."
      >
        <View style={styles.locationSheetBody}>
          {settingsError ? <Banner variant="error" message={settingsError} /> : null}
          <TextInput
            accessibilityLabel="Cari kota"
            value={citySearch}
            onChangeText={setCitySearch}
            placeholder="Cari nama kota"
            placeholderTextColor={botanical.muted}
            style={styles.searchCityInput}
          />

          <View style={styles.regionFilterRow}>
            {(['ALL', 'WIB', 'WITA', 'WIT'] as const).map((reg) => {
              const selected = regionFilter === reg;
              return (
                <Pressable
                  accessibilityState={{ selected }}
                  key={reg}
                  onPress={() => setRegionFilter(reg)}
                  accessibilityRole="button"
                  style={[styles.regionPill, selected && styles.regionPillActive]}
                >
                  <AppText
                    style={[
                      styles.regionPillText,
                      selected && styles.regionPillTextActive,
                    ]}
                  >
                    {reg === 'ALL' ? 'Semua Zona' : reg}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            style={styles.cityListScroll}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.cityListStack}>
              {filteredCities.map((preset) => {
                const isSelected = activePrayerCity === preset.cityName;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => handleSelectCityPreset(preset)}
                    accessibilityLabel={`Pilih kota ${preset.cityName}`}
                    disabled={isLoading || isSavingSettings}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.cityRowItem,
                      isSelected && styles.cityRowItemSelected,
                    ]}
                  >
                    <View style={styles.cityRowLeft}>
                      <MapPin
                        size={16}
                        color={isSelected ? botanical.citron : botanical.petrol}
                        strokeWidth={2.3}
                      />
                      <View>
                        <AppText
                          style={[
                            styles.cityRowTitle,
                            isSelected && styles.cityRowTitleSelected,
                          ]}
                        >
                          {preset.cityName}
                        </AppText>
                        <AppText
                          style={[
                            styles.cityRowCoords,
                            isSelected && styles.cityRowCoordsSelected,
                          ]}
                        >
                          {preset.latitude.toFixed(4)}, {preset.longitude.toFixed(4)}
                        </AppText>
                      </View>
                    </View>
                    {isSelected ? (
                      <Check size={18} color={botanical.citron} strokeWidth={2.8} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.customCoordBox}>
            <View style={styles.customCoordHeader}>
              <Compass size={15} color={botanical.petrol} strokeWidth={2.3} />
              <AppText style={styles.customCoordTitle}>
                Atau masukkan koordinat daerah kustom
              </AppText>
            </View>

            <TextInput
              accessibilityLabel="Nama kota atau kabupaten"
              value={customCityName}
              editable={!isSavingSettings}
              onChangeText={(val) => {
                setCustomCityName(val);
                if (customLocError) setCustomLocError(null);
              }}
              placeholder="Masukkan nama kota atau kabupaten"
              placeholderTextColor={botanical.muted}
              style={styles.customInput}
            />
            <View style={styles.customLatLngRow}>
              <TextInput
                accessibilityLabel="Lintang lokasi"
                value={customLat}
                editable={!isSavingSettings}
                onChangeText={(val) => {
                  setCustomLat(val);
                  if (customLocError) setCustomLocError(null);
                }}
                placeholder="Masukkan latitude"
                placeholderTextColor={botanical.muted}
                keyboardType="numbers-and-punctuation"
                style={[styles.customInput, { flex: 1 }]}
              />
              <TextInput
                accessibilityLabel="Bujur lokasi"
                value={customLng}
                editable={!isSavingSettings}
                onChangeText={(val) => {
                  setCustomLng(val);
                  if (customLocError) setCustomLocError(null);
                }}
                placeholder="Masukkan longitude"
                placeholderTextColor={botanical.muted}
                keyboardType="numbers-and-punctuation"
                style={[styles.customInput, { flex: 1 }]}
              />
            </View>
            {customLocError ? (
              <AppText style={styles.customErrorText}>{customLocError}</AppText>
            ) : null}
            <Button
              title="Simpan Lokasi Kustom"
              onPress={handleSaveCustomLocation}
              disabled={isLoading || isSavingSettings}
              loading={isSavingSettings}
            />
          </View>
        </View>
      </AppBottomSheet>

      {/* Restore Confirmation Sheet */}
      <AppBottomSheet
        visible={!!pendingBackup}
        onClose={closeBackup}
        title="Pulihkan cadangan?"
        subtitle="Seluruh data saat ini akan diganti, bukan digabung."
        footer={
          <Button
            title="Ganti data & pulihkan"
            variant="danger"
            loading={backupBusy === 'restore'}
            disabled={confirmation !== 'PULIHKAN' || !!backupBusy}
            onPress={restoreBackup}
          />
        }
      >
        {pendingBackup ? (
          <View style={styles.durationOptions}>
            <AppText variant="bodyMedium">
              Cadangan dibuat{' '}
              {new Date(pendingBackup.summary.exportedAt).toLocaleString('id-ID')}.
            </AppText>
            <AppText variant="bodyMedium">
              {pendingBackup.summary.total} catatan: {pendingBackup.summary.targets} target,{' '}
              {pendingBackup.summary.tasks} tugas, {pendingBackup.summary.categories} kategori,{' '}
              {pendingBackup.summary.stages} tahapan, {pendingBackup.summary.sessions} sesi fokus,{' '}
              {pendingBackup.summary.agenda} agenda, dan {pendingBackup.summary.weeklySchedules}{' '}
              jadwal rutin. Kebiasaan, catatan ide, prioritas harian, dan preferensi ikut dipulihkan.
            </AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Jika cadangan memuat proyek versi lama, datanya dipulihkan sebagai Target. Jumlah
              Target dan tahapan dapat bertambah.
            </AppText>
            <Banner
              variant="warning"
              message="Sesi fokus yang sedang berjalan akan dihentikan. Salinan data saat ini disimpan sebelum penggantian. Berkas lagu kustom tidak ikut dicadangkan; pilih ulang jika tidak tersedia. Jangan tutup aplikasi selama proses berlangsung."
            />
            <AppText variant="labelLarge">Ketik PULIHKAN untuk melanjutkan</AppText>
            <TextInput
              accessibilityLabel="Ketik PULIHKAN untuk mengonfirmasi penggantian data"
              value={confirmation}
              onChangeText={setConfirmation}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!backupBusy}
              style={styles.confirmationInput}
            />
            {backupError ? <Banner variant="error" message={backupError} /> : null}
          </View>
        ) : null}
      </AppBottomSheet>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenRoot: {
    backgroundColor: botanical.ivory,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  backCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 30,
    lineHeight: 34,
    color: botanical.ink,
    letterSpacing: -0.6,
  },

  // Section Headers
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sectionHeaderTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 18,
    lineHeight: 22,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  sectionIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: botanical.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Grouped Ivory Cards
  cardGroup: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  divider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    opacity: 0.7,
    marginVertical: 4,
  },
  settingItemRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderRadius: 16,
  },
  pressedRow: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  settingItemContent: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  settingItemTitle: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 19,
    color: botanical.ink,
  },
  settingItemSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 17,
    color: botanical.muted,
  },
  settingItemCoords: {
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
    fontVariant: ['tabular-nums'],
  },
  leafIconBox: {
    width: 40,
    height: 40,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Botanical Switch
  switchTrack: {
    width: 52,
    height: 30,
    borderRadius: 15,
    padding: 2,
    justifyContent: 'center',
    borderWidth: 1.8,
  },
  switchTrackOn: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
    alignItems: 'flex-end',
  },
  switchTrackOff: {
    backgroundColor: botanical.ivorySand,
    borderColor: '#C5BFA9',
    alignItems: 'flex-start',
  },
  switchDisabled: {
    opacity: 0.5,
  },
  switchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  switchThumbOn: {
    backgroundColor: botanical.petrol,
  },
  switchThumbOff: {
    backgroundColor: botanical.muted,
  },

  // Action Pills
  pillPeach: {
    backgroundColor: botanical.peach,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  pillPeachText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },
  pillCitron: {
    backgroundColor: botanical.citron,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  pillCitronText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },
  pillOutline: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1.5,
    borderColor: botanical.petrol,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  pillOutlineText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },

  // Prayer Reminder Sub-Panel
  prayerReminderPanel: {
    paddingTop: 4,
    paddingBottom: 10,
    gap: 9,
  },
  prayerSubLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
    marginTop: 2,
  },
  prayerLeadChip: {
    minHeight: 38,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: botanical.ivorySand,
  },
  prayerLeadText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ink,
  },
  prayerLeadTextActive: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.citron,
  },
  prayerKeysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  prayerKeyPill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivorySand,
  },
  prayerKeyPillActive: {
    backgroundColor: botanical.petrol,
  },
  prayerKeyText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ink,
  },
  prayerKeyTextActive: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.ivory,
  },
  prayerInfoNote: {
    backgroundColor: botanical.tealSoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  prayerInfoText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 17,
    color: botanical.tealInk,
  },
  prayerWarnNote: {
    backgroundColor: botanical.peachSoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  prayerWarnText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 17,
    color: botanical.peachInk,
  },
  prayerRetryBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: botanical.petrol,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  prayerRetryText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    color: botanical.citron,
  },

  // Duration Chips
  chipSettingBlock: {
    paddingVertical: 10,
    gap: 10,
  },
  chipSettingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chipSettingText: {
    flex: 1,
    gap: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  durationChip: {
    minHeight: 42,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 16,
    backgroundColor: botanical.ivorySand,
  },
  durationChipActive: {
    backgroundColor: botanical.petrol,
  },
  durationChipText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  durationChipTextActive: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.ivory,
  },

  // Data & Privacy Card
  onDeviceCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: 16,
  },
  onDeviceBannerContent: {
    flex: 1,
    gap: 4,
  },
  onDeviceBannerTitle: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 19,
    color: botanical.tealInk,
  },
  onDeviceBannerDesc: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },

  // Deep Petrol 4-Column Stat Strip
  petrolStatsStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: botanical.petrol,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    borderBottomLeftRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 18,
    gap: 8,
  },
  petrolStatCol: {
    flex: 1,
    gap: 2,
  },
  petrolStatValue: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  petrolStatLabel: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 15,
    color: botanical.mutedOnPetrol,
  },
  bannerPad: {
    paddingVertical: 8,
  },

  // Footer
  footerBlock: {
    alignItems: 'center',
    paddingTop: 14,
    paddingHorizontal: 16,
    gap: 8,
  },
  footerHeartBox: {
    backgroundColor: botanical.peach,
  },
  footerVersion: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 15,
    lineHeight: 20,
    color: botanical.ink,
    textAlign: 'center',
  },
  footerQuote: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    textAlign: 'center',
  },

  // Sheets (Location Picker & Restore)
  durationOptions: {
    gap: space[2],
  },
  confirmationInput: {
    minHeight: touchTarget.comfortable,
    color: botanical.ink,
    backgroundColor: botanical.ivory,
    paddingHorizontal: space[3],
    borderRadius: 14,
    fontSize: typography.titleMedium.fontSize,
    fontFamily: fontFamily.bold,
    ...formInputBase,
  },
  locationSheetBody: {
    gap: space[3],
  },
  searchCityInput: {
    minHeight: touchTarget.min,
    backgroundColor: botanical.ivory,
    borderRadius: 14,
    paddingHorizontal: space[3],
    fontFamily: fontFamily.medium,
    fontSize: typography.bodyMedium.fontSize,
    color: botanical.ink,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    ...formInputBase,
  },
  regionFilterRow: {
    flexDirection: 'row',
    gap: space[1],
  },
  regionPill: {
    flex: 1,
    minHeight: touchTarget.min,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2],
  },
  regionPillActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  regionPillText: {
    fontFamily: fontFamily.semibold,
    fontSize: typography.labelMedium.fontSize,
    color: botanical.muted,
  },
  regionPillTextActive: {
    fontFamily: fontFamily.semibold,
    color: botanical.citron,
  },
  cityListScroll: {
    maxHeight: 220,
  },
  cityListStack: {
    gap: space[1],
  },
  cityRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderRadius: 14,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  cityRowItemSelected: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  cityRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  cityRowTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: typography.bodyMedium.fontSize,
    color: botanical.ink,
  },
  cityRowTitleSelected: {
    color: botanical.ivory,
  },
  cityRowCoords: {
    fontFamily: fontFamily.regular,
    fontSize: typography.labelMedium.fontSize,
    color: botanical.muted,
  },
  cityRowCoordsSelected: {
    color: botanical.citron,
  },
  customCoordBox: {
    backgroundColor: botanical.ivory,
    borderRadius: 18,
    padding: space[3],
    gap: space[2],
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  customCoordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  customCoordTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: typography.labelMedium.fontSize,
    color: botanical.ink,
  },
  customInput: {
    minHeight: touchTarget.min,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 12,
    paddingHorizontal: space[3],
    fontFamily: fontFamily.medium,
    fontSize: typography.labelMedium.fontSize,
    color: botanical.ink,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    ...formInputBase,
  },
  customLatLngRow: {
    flexDirection: 'row',
    gap: space[2],
  },
  customErrorText: {
    fontFamily: fontFamily.medium,
    fontSize: typography.labelMedium.fontSize,
    color: colors.error,
  },
});
