import React, { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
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
            <AppText variant="bodySmall" color={c.ink}>
              Berkas audio sebelumnya tidak ditemukan di perangkat. Suara bawaan MyLife akan dipakai sebagai cadangan.
            </AppText>
          </View>
        ) : null}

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
            <View style={styles.optionCopy}>
              <AppText variant="titleSmall" color={c.ink} style={styles.optionTitle}>
                Gunakan suara default MyLife
              </AppText>
              <AppText variant="bodySmall" color={c.muted} numberOfLines={1}>
                Default saat ini: {globalDefault.name}
              </AppText>
            </View>
            {followingDefault && (
              <View style={styles.activeTag}>
                <AppText variant="labelSmall" color={c.card} style={{ fontFamily: fontFamily.semibold }}>
                  Aktif
                </AppText>
              </View>
            )}
          </Pressable>
        )}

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
          {picking ? (
            <ActivityIndicator size="small" color={c.ink} />
          ) : isCustomSelected ? (
            <View style={styles.activeTag}>
              <AppText variant="labelSmall" color={c.card} style={{ fontFamily: fontFamily.semibold }}>
                Aktif
              </AppText>
            </View>
          ) : (
            <AppText variant="labelMedium" color={c.muted} style={{ fontFamily: fontFamily.semibold }}>
              Pilih
            </AppText>
          )}
        </Pressable>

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
                  <AppText
                    variant="labelLarge"
                    color={c.ink}
                    numberOfLines={1}
                    style={[styles.optionCopy, isSelected && { fontFamily: fontFamily.semibold }]}
                  >
                    {track.name}
                  </AppText>
                  {isSelected && (
                    <AppText variant="labelSmall" color={c.goldInk} style={{ fontFamily: fontFamily.semibold }}>
                      Aktif
                    </AppText>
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
                  <AppText
                    variant="labelSmall"
                    color={isPlaying ? c.card : c.ink}
                    style={{ fontFamily: fontFamily.semibold }}
                  >
                    {isPlaying ? 'Stop' : 'Tes'}
                  </AppText>
                </Pressable>
              </View>
            );
          })}
        </View>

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
    backgroundColor: c.goldSoft,
    borderRadius: 12,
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
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 54,
  },
  optionRowSelected: {
    borderColor: c.ink,
    backgroundColor: '#FFFDF7',
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  optionTitle: {
    fontFamily: fontFamily.semibold,
  },
  activeTag: {
    backgroundColor: c.ink,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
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
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 46,
  },
  builtInSelectArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  previewChip: {
    minWidth: 46,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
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
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
