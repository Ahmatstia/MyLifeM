import React, { useCallback, useState, useRef } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { AppText, Button, Banner, AppBottomSheet } from '@/shared/ui';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { todayColors as c } from '@/theme/today';
import { radius, space, touchTarget } from '@/theme/tokens';
import { taskService, type UnifiedTask } from '../data/task.service';
import { formatLocalDate } from '@/shared/utils/local-date';

export function DayPlanPanel({ revision, onChange }: { revision: string; onChange: () => Promise<void> }) {
  const today = formatLocalDate();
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
      <View style={[styles.bar, overCapacity && styles.barOver]}>
        <View style={styles.barCopy}>
          <AppText variant="labelLarge" color={overCapacity ? c.peachInk : c.mintInk} numberOfLines={1}>
            Kapasitas hari ini · {known}/{available} mnt
          </AppText>
          <AppText variant="bodySmall" color={overCapacity ? c.peachInk : c.muted} numberOfLines={1}>
            {overCapacity
              ? 'Melebihi waktu tersedia — sesuaikan agar realistis'
              : `${pending.length} tugas aktif${unknown ? ` · ${unknown} belum diestimasi` : ''}`}
          </AppText>
        </View>
        <Pressable
          onPress={() => setSheetVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Atur rencana hari ini"
          style={({ pressed }) => [styles.configBtn, pressed && { opacity: 0.72 }]}
        >
          <SlidersHorizontal size={14} color={c.ink} />
          <AppText variant="labelMedium" color={c.ink}>Atur</AppText>
        </Pressable>
      </View>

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
              onPress={() => void act(() => taskService.setCapacity(Number(capacity), today))}
            />
          </View>

          {suggestions.length > 0 && (
            <View style={styles.suggestionGroup}>
              <AppText variant="titleSmall" color={c.ink}>Saran tugas untuk hari ini</AppText>
              {suggestions.map((item) => (
                <View key={item.id} style={styles.suggestionCard}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="titleSmall" numberOfLines={1}>{item.title}</AppText>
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
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: radius.xl,
    paddingVertical: space[2],
    paddingHorizontal: space[3],
  },
  barOver: {
    backgroundColor: c.peach,
    borderColor: c.peach,
  },
  barCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  configBtn: {
    minHeight: 38,
    minWidth: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
    paddingHorizontal: space[3],
    borderRadius: radius.full,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
  },
  sheetContent: {
    gap: space[3],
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
