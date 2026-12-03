import React, { useCallback, useState, useRef } from 'react';
import { View, TextInput, Pressable, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppText, Button, Banner, AppBottomSheet } from '@/shared/ui';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import { taskService, type UnifiedTask } from '../data/task.service';
import { useDeviceCalendar } from '@/shared/hooks/use-device-calendar';
import { botanical, botanicalFont } from './components/botanical-tokens';

const TOTAL_DOTS = 10;

export function DayPlanPanel({ revision, onChange }: { revision: string; onChange: () => Promise<void> }) {
  const { date: today } = useDeviceCalendar();
  const saving = useRef(false);
  const [items, setItems] = useState<UnifiedTask[]>([]);
  const [capacity, setCapacity] = useState('120');
  const [available, setAvailable] = useState(120);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [all, minutes] = await Promise.all([taskService.list(), taskService.plan(today)]);
      setItems(all);
      setCapacity(String(minutes));
      setAvailable(minutes);
    } catch {
      setError('Rencana belum dapat dimuat.');
    }
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      if (revision !== undefined) void load();
    }, [load, revision])
  );

  const pending = items.filter((t) => ['TODO', 'IN_PROGRESS'].includes(t.status) && t.selectedDates.includes(today));
  const known = pending.reduce((sum, t) => sum + (t.estimate ?? 0), 0);
  const overCapacity = known > available;
  const rawDots =
    available > 0 ? Math.round((known / available) * TOTAL_DOTS) : overCapacity ? TOTAL_DOTS : 0;
  const filledDots = Math.min(TOTAL_DOTS, known > 0 && rawDots === 0 ? 1 : rawDots);

  const suggestions = items
    .filter(
      (t) =>
        ['TODO', 'IN_PROGRESS'].includes(t.status) &&
        !t.selectedDates.includes(today) &&
        !['SOMEDAY', 'WAITING'].includes(t.planningState)
    )
    .sort(
      (a, b) =>
        Number(b.selectedDates.some((d) => d < today)) - Number(a.selectedDates.some((d) => d < today)) ||
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
    )
    .slice(0, 3);

  const act = async (work: () => Promise<unknown>) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await work();
      await load();
      await onChange();
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Rencana belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={() => setSheetVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={`Atur rencana hari ini, kapasitas ${known} dari ${available} menit`}
        style={({ pressed }) => [
          styles.blob,
          overCapacity && styles.blobOver,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[styles.blobTitle, overCapacity && styles.textLight]}
          numberOfLines={1}
        >
          Kapasitas hari ini
        </Text>

        <View style={styles.metricRow}>
          <Text
            style={[styles.metricNumber, overCapacity && styles.textLight]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {known}
          </Text>
          <Text
            style={[styles.metricUnit, overCapacity && styles.textLightMuted]}
            numberOfLines={1}
          >
            {` /${available} mnt`}
          </Text>
        </View>

        <View style={styles.dotsRow} accessible={false}>
          {Array.from({ length: TOTAL_DOTS }, (_, idx) => {
            const active = idx < filledDots;
            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  overCapacity
                    ? active
                      ? styles.dotOverFilled
                      : styles.dotOverEmpty
                    : active
                      ? styles.dotFilled
                      : styles.dotEmpty,
                ]}
              />
            );
          })}
        </View>
      </Pressable>

      <AppBottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Ruang untuk hari ini"
        subtitle={`${pending.length} tugas dipilih · ${known} dari ${available} menit`}
      >
        <View style={styles.sheetContent}>
          {error ? <Banner variant="error" message={error} /> : null}
          <AppText variant="bodySmall" color={c.muted}>
            Isi waktu fokus yang benar-benar tersedia di luar kuliah, kerja, istirahat, dan janji tetap.
          </AppText>
          <View style={styles.presetRow}>
            {[
              { label: '1 jam', mins: 60 },
              { label: '2 jam', mins: 120 },
              { label: '3 jam', mins: 180 },
              { label: '4 jam', mins: 240 },
            ].map((preset) => {
              const active = Number(capacity) === preset.mins;
              return (
                <Pressable
                  key={preset.mins}
                  disabled={busy}
                  onPress={() => {
                    setCapacity(String(preset.mins));
                    void act(() => taskService.setCapacity(preset.mins, today));
                  }}
                  accessibilityRole="button"
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <AppText
                    variant="labelSmall"
                    color={active ? botanical.ivory : botanical.ink}
                    style={active ? { fontFamily: fontFamily.semibold } : undefined}
                  >
                    {preset.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.capacityRow}>
            <TextInput
              accessibilityLabel="Waktu fokus tersedia dalam menit"
              keyboardType="number-pad"
              value={capacity}
              onChangeText={setCapacity}
              style={[formInputBase, { flex: 1 }]}
            />
            <Button
              title="Simpan"
              disabled={busy}
              onPress={() => {
                const trimmed = capacity.trim();
                if (!trimmed || !/^\d+$/.test(trimmed)) {
                  setError('Isi jumlah menit berupa angka (0–1440).');
                  return;
                }
                void act(() => taskService.setCapacity(Number(trimmed), today));
              }}
            />
          </View>

          {suggestions.length > 0 && (
            <View style={styles.suggestionGroup}>
              <AppText variant="titleSmall" color={c.ink}>
                Saran tugas untuk hari ini
              </AppText>
              {suggestions.map((item) => (
                <View key={item.id} style={styles.suggestionCard}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="titleSmall" numberOfLines={1}>
                      {item.title}
                    </AppText>
                    <AppText variant="bodySmall" color={c.muted}>
                      {item.selectedDates.some((d) => d < today)
                        ? 'Pernah dipilih sebelumnya'
                        : 'Siap dikerjakan'}
                      {item.estimate ? ` · ${item.estimate} mnt` : ''}
                    </AppText>
                  </View>
                  <Button
                    title="Pilih"
                    variant="tonal"
                    disabled={busy}
                    onPress={() => void act(() => taskService.select(item.id))}
                  />
                </View>
              ))}
            </View>
          )}

          <View style={styles.sheetLinks}>
            <Button
              title="Lihat semua tugas"
              variant="outlined"
              onPress={() => {
                setSheetVisible(false);
                router.push('/(tabs)/tasks');
              }}
            />
            <Button
              title="Tinjau hari ini & minggu ini"
              variant="text"
              onPress={() => {
                setSheetVisible(false);
                router.push('/review');
              }}
            />
          </View>
        </View>
      </AppBottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  blob: {
    flex: 1,
    minWidth: 0,
    minHeight: 126,
    backgroundColor: botanical.citron,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    justifyContent: 'space-between',
    gap: 6,
  },
  blobOver: {
    backgroundColor: botanical.coral,
  },
  blobTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.ink,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'nowrap',
  },
  metricNumber: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 34,
    lineHeight: 38,
    color: botanical.petrol,
    letterSpacing: -0.7,
    fontVariant: ['tabular-nums'],
  },
  metricUnit: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  textLight: {
    color: botanical.ivory,
  },
  textLightMuted: {
    color: 'rgba(246, 239, 223, 0.86)',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 3,
    paddingTop: 2,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  dotFilled: {
    backgroundColor: botanical.petrol,
  },
  dotEmpty: {
    backgroundColor: 'rgba(18, 61, 74, 0.22)',
  },
  dotOverFilled: {
    backgroundColor: botanical.ivory,
  },
  dotOverEmpty: {
    backgroundColor: 'rgba(246, 239, 223, 0.3)',
  },
  pressed: {
    opacity: 0.78,
  },
  sheetContent: {
    gap: space[3],
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  capacityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  suggestionGroup: {
    gap: space[2],
  },
  suggestionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: space[3],
    borderRadius: radius.lg,
  },
  sheetLinks: {
    gap: space[2],
    paddingTop: space[1],
  },
});
