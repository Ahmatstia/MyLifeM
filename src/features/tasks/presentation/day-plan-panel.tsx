import React, { useCallback, useState, useRef } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SlidersHorizontal, ChevronRight } from 'lucide-react-native';
import { AppText, Button, Banner, AppBottomSheet } from '@/shared/ui';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import { taskService, type UnifiedTask } from '../data/task.service';
import { useDeviceCalendar } from '@/shared/hooks/use-device-calendar';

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
  const unknown = pending.filter((t) => t.estimate === null).length;
  const overCapacity = known > available;
  const fillPercent =
    available > 0 ? Math.min(100, Math.round((known / available) * 100)) : overCapacity ? 100 : 0;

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
        style={({ pressed }) => [styles.tile, overCapacity && styles.tileOver, pressed && styles.pressed]}
      >
        <View style={styles.tileHeader}>
          <View style={styles.tileHeaderLeft}>
            <View style={[styles.iconBadge, overCapacity && styles.iconBadgeOver]}>
              <SlidersHorizontal size={13} color={overCapacity ? c.peachInk : c.mintInk} strokeWidth={2.2} />
            </View>
            <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
              KAPASITAS
            </AppText>
          </View>
          <ChevronRight size={14} color={c.muted} />
        </View>

        <View style={styles.tileBody}>
          <AppText variant="headlineSmall" tabularNums style={styles.metricValue} numberOfLines={1}>
            {known}
            <AppText variant="labelMedium" color={c.muted} tabularNums>
              /{available}m
            </AppText>
          </AppText>
          <View style={styles.meterTrack}>
            <View
              style={[
                styles.meterFill,
                { width: `${fillPercent}%`, backgroundColor: overCapacity ? c.peachInk : c.mintInk },
              ]}
            />
          </View>
        </View>

        <AppText
          variant="bodySmall"
          color={overCapacity ? c.peachInk : c.muted}
          numberOfLines={1}
          style={styles.metaText}
        >
          {overCapacity
            ? 'Melebihi waktu tersedia'
            : `${pending.length} tugas aktif${unknown ? ` · ${unknown} tanpa estimasi` : ''}`}
        </AppText>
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
                    color={active ? c.card : c.ink}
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
  tileOver: {
    borderColor: c.peachInk,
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
    backgroundColor: c.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeOver: {
    backgroundColor: c.peach,
  },
  eyebrow: {
    letterSpacing: 0.6,
    fontFamily: fontFamily.semibold,
  },
  tileBody: {
    gap: 6,
  },
  metricValue: {
    fontFamily: fontFamily.display,
    fontSize: 22,
    lineHeight: 26,
    color: c.ink,
  },
  meterTrack: {
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  metaText: {
    fontSize: 11,
    lineHeight: 15,
  },
  pressed: {
    opacity: 0.72,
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
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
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
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    padding: space[3],
    borderRadius: radius.lg,
  },
  sheetLinks: {
    gap: space[2],
    paddingTop: space[1],
  },
});
