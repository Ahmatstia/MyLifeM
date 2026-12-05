import React, { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { AppBottomSheet, AppText, Banner, Button } from '@/shared/ui';
import { radius, space, touchTarget } from '@/theme/tokens';
import { botanical, botanicalFont } from './botanical-tokens';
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
  const [pickedTrack, setPickedTrack] = useState<CustomAlarmTrack | null>(null);

  useEffect(() => {
    if (!visible) {
      TaskAlarmAudioService.stopPreview();
      setPreviewingId(null);
      setError(null);
      setPickedTrack(null);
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
      setPickedTrack(picked);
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

  const activePreviewTrack: CustomAlarmTrack = pickedTrack ?? {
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
      footer={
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
            <AppText variant="labelMedium" color={botanical.petrol} style={{ fontFamily: botanicalFont.extrabold }}>
              {previewingId === activePreviewTrack.id ? 'Hentikan' : 'Pratinjau'}
            </AppText>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Button
              title={pickedTrack ? 'Gunakan audio' : 'Tutup'}
              variant={pickedTrack ? 'accent' : 'outlined'}
              disabled={picking}
              onPress={() => {
                TaskAlarmAudioService.stopPreview();
                setPreviewingId(null);
                if (pickedTrack) {
                  onSelect({
                    trackId: pickedTrack.id,
                    trackName: pickedTrack.name,
                    trackUri: pickedTrack.uri,
                  });
                }
                onClose();
              }}
            />
          </View>
        </View>
      }
    >
      <View style={styles.content}>
        {error ? <Banner variant="error" message={error} /> : null}

        {!pickedTrack && customFileMissing ? (
          <View style={styles.missingNotice}>
            <AppText variant="bodySmall" color={botanical.peachInk}>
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
              <AppText variant="titleSmall" color={botanical.ink} style={styles.optionTitle}>
                Gunakan suara default MyLife
              </AppText>
              <AppText variant="bodySmall" color={botanical.muted} numberOfLines={1}>
                Default saat ini: {globalDefault.name}
              </AppText>
            </View>
            {followingDefault && (
              <View style={styles.activeTag}>
                <AppText variant="labelSmall" color={botanical.citron} style={{ fontFamily: botanicalFont.extrabold }}>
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
            (pickedTrack || isCustomSelected) && styles.optionRowSelected,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.optionCopy}>
            <AppText variant="titleSmall" color={botanical.ink} style={styles.optionTitle}>
              Pilih audio dari perangkat
            </AppText>
            <AppText variant="bodySmall" color={botanical.muted} numberOfLines={1}>
              {pickedTrack
                ? `Dipilih: ${pickedTrack.name}`
                : isCustomSelected && selectedTrackName
                  ? `Dipilih: ${selectedTrackName}`
                  : 'MP3, WAV, M4A, atau OGG dari penyimpanan HP'}
            </AppText>
          </View>
          {picking ? (
            <ActivityIndicator size="small" color={botanical.petrol} />
          ) : pickedTrack || isCustomSelected ? (
            <View style={styles.activeTag}>
              <AppText variant="labelSmall" color={botanical.citron} style={{ fontFamily: botanicalFont.extrabold }}>
                {pickedTrack ? 'Dipilih' : 'Aktif'}
              </AppText>
            </View>
          ) : (
            <View style={styles.chooseChip}>
              <AppText variant="labelSmall" color={botanical.petrol} style={{ fontFamily: botanicalFont.bold }}>
                Pilih
              </AppText>
            </View>
          )}
        </Pressable>

        <AppText variant="labelSmall" color={botanical.muted} style={styles.sectionLabel}>
          Nada bawaan MyLife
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
                    color={botanical.ink}
                    numberOfLines={1}
                    style={[styles.optionCopy, isSelected && { fontFamily: botanicalFont.extrabold }]}
                  >
                    {track.name}
                  </AppText>
                  {isSelected && (
                    <AppText variant="labelSmall" color={botanical.tealInk} style={{ fontFamily: botanicalFont.extrabold }}>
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
                    color={isPlaying ? botanical.citron : botanical.petrol}
                    style={{ fontFamily: botanicalFont.extrabold }}
                  >
                    {isPlaying ? 'Stop' : 'Tes'}
                  </AppText>
                </Pressable>
              </View>
            );
          })}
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
    backgroundColor: botanical.peachSoft,
    borderRadius: 16,
    padding: 12,
  },
  sectionLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    marginTop: 2,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56,
  },
  optionRowSelected: {
    borderColor: botanical.teal,
    backgroundColor: botanical.tealSoft,
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  optionTitle: {
    fontFamily: botanicalFont.extrabold,
  },
  activeTag: {
    backgroundColor: botanical.petrol,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  chooseChip: {
    backgroundColor: botanical.ivorySand,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  builtInList: {
    gap: 8,
  },
  builtInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 48,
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
    minWidth: 48,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewChipActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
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
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.965 }],
  },
});
