import React, { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import {
  AlertTriangle,
  Check,
  FolderOpen,
  Play,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react-native';
import { AppBottomSheet, AppText, Banner, Button } from '@/shared/ui';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import {
  BUILT_IN_ALARM_TRACKS,
  type CustomAlarmTrack,
} from '@/features/task-manager/domain/entities/managed-task.entity';
import {
  FOLLOW_DEFAULT_ALARM_TRACK_ID,
  FOLLOW_DEFAULT_ALARM_TRACK_NAME,
  isFollowingDefaultAlarmSound,
  resolveEffectiveAlarmSound,
} from '@/features/task-manager/domain/alarm-sound';
import { TaskAlarmAudioService } from '@/features/task-manager/data/services/task-alarm-audio.service';

export interface SelectedAlarmSoundValue {
  trackId: string;
  trackName: string;
  trackUri: string | null;
}

interface AlarmSoundPickerSheetProps {
  visible: boolean;
  /** 'task' menyertakan opsi "Gunakan suara default MyLife"; 'global' untuk pengaturan default aplikasi. */
  mode: 'task' | 'global';
  selectedTrackId: string | null;
  selectedTrackName: string | null;
  selectedTrackUri: string | null;
  globalDefault: {
    id: string;
    name: string;
    uri: string | null;
  };
  onClose: () => void;
  onSelect: (value: SelectedAlarmSoundValue) => void;
  onCustomTrackPicked?: (track: CustomAlarmTrack) => Promise<void> | void;
}

export const AlarmSoundPickerSheet: React.FC<AlarmSoundPickerSheetProps> = ({
  visible,
  mode,
  selectedTrackId,
  selectedTrackName,
  selectedTrackUri,
  globalDefault,
  onClose,
  onSelect,
  onCustomTrackPicked,
}) => {
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      TaskAlarmAudioService.stopPreview();
      setPreviewingId(null);
      setError(null);
    }
    return () => {
      TaskAlarmAudioService.stopPreview();
    };
  }, [visible]);

  const followingDefault = mode === 'task' && isFollowingDefaultAlarmSound(selectedTrackId);
  const effectiveSound = resolveEffectiveAlarmSound(
    followingDefault
      ? null
      : { id: selectedTrackId, name: selectedTrackName, uri: selectedTrackUri },
    globalDefault
  );

  const isCustomSelected =
    !followingDefault &&
    Boolean(selectedTrackId) &&
    !BUILT_IN_ALARM_TRACKS.some((t) => t.id === selectedTrackId);

  const customFileMissing =
    !effectiveSound.isBuiltIn && !TaskAlarmAudioService.isTrackAvailable(effectiveSound.uri);

  const handleTogglePreview = async (track: CustomAlarmTrack) => {
    setError(null);
    if (previewingId === track.id) {
      TaskAlarmAudioService.stopPreview();
      setPreviewingId(null);
      return;
    }
    setPreviewingId(track.id);
    const started = await TaskAlarmAudioService.previewTrack(track);
    if (!started) {
      setPreviewingId(null);
      setError('Pratinjau suara belum dapat diputar di perangkat ini.');
    }
  };

  const handlePickFromDevice = async () => {
    if (picking) return;
    TaskAlarmAudioService.stopPreview();
    setPreviewingId(null);
    setPicking(true);
    setError(null);
    try {
      const picked = await TaskAlarmAudioService.pickCustomSongFromDevice();
      if (!picked) return;
      if (onCustomTrackPicked) {
        try {
          await onCustomTrackPicked(picked);
        } catch {
          // Tetap gunakan file yang sudah disalin walau riwayat daftar kustom gagal diperbarui.
        }
      }
      onSelect({
        trackId: picked.id,
        trackName: picked.name,
        trackUri: picked.uri,
      });
      onClose();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Audio dari perangkat belum dapat dipilih. Coba berkas audio lain.'
      );
    } finally {
      setPicking(false);
    }
  };

  const handleChooseDefault = () => {
    TaskAlarmAudioService.stopPreview();
    setPreviewingId(null);
    onSelect({
      trackId: FOLLOW_DEFAULT_ALARM_TRACK_ID,
      trackName: FOLLOW_DEFAULT_ALARM_TRACK_NAME,
      trackUri: null,
    });
    onClose();
  };

  const handleChooseBuiltIn = (track: CustomAlarmTrack) => {
    TaskAlarmAudioService.stopPreview();
    setPreviewingId(null);
    onSelect({
      trackId: track.id,
      trackName: track.name,
      trackUri: track.uri,
    });
    onClose();
  };

  const activePreviewTrack: CustomAlarmTrack = {
    id: effectiveSound.id,
    name: effectiveSound.name,
    uri: effectiveSound.uri,
    isBuiltIn: effectiveSound.isBuiltIn,
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={() => {
        if (!picking) onClose();
      }}
      title={mode === 'global' ? 'Suara alarm default' : 'Suara alarm tugas'}
      subtitle={
        mode === 'global'
          ? 'Dipakai otomatis oleh semua tugas yang mengikuti default.'
          : 'Pilih default MyLife atau audio khusus dari perangkat.'
      }
    >
      <View style={styles.content}>
        {error ? <Banner variant="error" message={error} /> : null}

        {customFileMissing ? (
          <View style={styles.missingNotice}>
            <AlertTriangle size={15} color={c.goldInk} />
            <AppText variant="bodySmall" color={c.ink} style={{ flex: 1 }}>
              Berkas audio sebelumnya tidak ditemukan di perangkat. Saat alarm berbunyi, suara bawaan MyLife akan dipakai sebagai cadangan.
            </AppText>
          </View>
        ) : null}

        {/* Opsi utama untuk per-task: Ikuti default MyLife */}
        {mode === 'task' && (
          <Pressable
            onPress={handleChooseDefault}
            disabled={picking}
            accessibilityRole="button"
            accessibilityState={{ selected: followingDefault }}
            style={({ pressed }) => [
              styles.optionRow,
              followingDefault && styles.optionRowSelected,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.optionIcon, { backgroundColor: c.goldSoft }]}>
              <Sparkles size={16} color={c.goldInk} />
            </View>
            <View style={styles.optionCopy}>
              <AppText variant="titleSmall" color={c.ink} style={styles.optionTitle}>
                Gunakan suara default MyLife
              </AppText>
              <AppText variant="bodySmall" color={c.muted} numberOfLines={1}>
                Default saat ini: {globalDefault.name}
              </AppText>
            </View>
            {followingDefault && (
              <View style={styles.checkBadge}>
                <Check size={14} color={c.card} strokeWidth={2.6} />
              </View>
            )}
          </Pressable>
        )}

        {/* Opsi pilih audio dari perangkat (SAF system file picker) */}
        <Pressable
          onPress={() => void handlePickFromDevice()}
          disabled={picking}
          accessibilityRole="button"
          accessibilityLabel="Pilih audio dari perangkat"
          style={({ pressed }) => [
            styles.optionRow,
            isCustomSelected && styles.optionRowSelected,
            pressed && styles.pressed,
          ]}
        >
          <View style={[styles.optionIcon, { backgroundColor: c.sky }]}>
            {picking ? (
              <ActivityIndicator size="small" color={c.skyInk} />
            ) : (
              <FolderOpen size={16} color={c.skyInk} />
            )}
          </View>
          <View style={styles.optionCopy}>
            <AppText variant="titleSmall" color={c.ink} style={styles.optionTitle}>
              Pilih audio dari perangkat
            </AppText>
            <AppText variant="bodySmall" color={c.muted} numberOfLines={1}>
              {isCustomSelected && selectedTrackName
                ? `Dipilih: ${selectedTrackName}`
                : 'MP3, WAV, M4A, atau OGG dari penyimpanan HP'}
            </AppText>
          </View>
          {isCustomSelected && (
            <View style={styles.checkBadge}>
              <Check size={14} color={c.card} strokeWidth={2.6} />
            </View>
          )}
        </Pressable>

        {/* Nada bawaan MyLife (untuk Settings global atau override cepat) */}
        <AppText variant="labelSmall" color={c.muted} style={styles.sectionLabel}>
          NADA BAWAAN MYLIFE
        </AppText>
        <View style={styles.builtInList}>
          {BUILT_IN_ALARM_TRACKS.map((track) => {
            const isSelected = !followingDefault && selectedTrackId === track.id;
            const isPlaying = previewingId === track.id;
            return (
              <View
                key={track.id}
                style={[styles.builtInRow, isSelected && styles.optionRowSelected]}
              >
                <Pressable
                  onPress={() => handleChooseBuiltIn(track)}
                  disabled={picking}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [styles.builtInSelectArea, pressed && styles.pressed]}
                >
                  <Volume2 size={15} color={isSelected ? c.ink : c.muted} />
                  <View style={styles.optionCopy}>
                    <AppText
                      variant="labelLarge"
                      color={c.ink}
                      numberOfLines={1}
                      style={isSelected ? { fontFamily: fontFamily.semibold } : undefined}
                    >
                      {track.name}
                    </AppText>
                  </View>
                  {isSelected && (
                    <View style={styles.checkBadgeSmall}>
                      <Check size={12} color={c.card} strokeWidth={2.6} />
                    </View>
                  )}
                </Pressable>
                <Pressable
                  onPress={() => void handleTogglePreview(track)}
                  disabled={picking}
                  accessibilityRole="button"
                  accessibilityLabel={isPlaying ? `Hentikan pratinjau ${track.name}` : `Pratinjau ${track.name}`}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.previewChip,
                    isPlaying && styles.previewChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  {isPlaying ? (
                    <Square size={12} color={c.card} fill={c.card} />
                  ) : (
                    <Play size={12} color={c.ink} fill={c.ink} />
                  )}
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Pratinjau suara aktif + Batal */}
        <View style={styles.footerRow}>
          <Pressable
            onPress={() => void handleTogglePreview(activePreviewTrack)}
            disabled={picking}
            accessibilityRole="button"
            accessibilityLabel={
              previewingId === activePreviewTrack.id ? 'Hentikan pratinjau suara' : 'Pratinjau suara aktif'
            }
            style={({ pressed }) => [styles.previewBtn, pressed && styles.pressed]}
          >
            {previewingId === activePreviewTrack.id ? (
              <Square size={14} color={c.ink} fill={c.ink} />
            ) : (
              <Play size={14} color={c.ink} fill={c.ink} />
            )}
            <AppText variant="labelMedium" color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
              {previewingId === activePreviewTrack.id ? 'Hentikan' : 'Pratinjau'}
            </AppText>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Button title="Tutup" variant="outlined" disabled={picking} onPress={onClose} />
          </View>
        </View>
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: space[3],
  },
  missingNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: c.goldSoft,
    borderRadius: 14,
    padding: 12,
  },
  sectionLabel: {
    letterSpacing: 0.8,
    fontFamily: fontFamily.semibold,
    marginTop: 2,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 12,
    minHeight: 58,
  },
  optionRowSelected: {
    borderColor: c.ink,
    backgroundColor: '#FFFDF7',
  },
  optionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  optionTitle: {
    fontFamily: fontFamily.semibold,
  },
  checkBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadgeSmall: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  builtInList: {
    gap: 8,
  },
  builtInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingLeft: 12,
    paddingRight: 8,
    minHeight: 46,
  },
  builtInSelectArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  previewChip: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewChipActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingTop: space[1],
  },
  previewBtn: {
    minHeight: touchTarget.min,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pressed: {
    opacity: 0.72,
  },
});
