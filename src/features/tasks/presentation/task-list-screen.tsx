import { AppText, Banner, Screen, SproutCheck } from '@/shared/ui';
import { formatIndonesianDateShort } from '@/shared/ui/date-time-picker-sheet';
import { formatLocalDate } from '@/shared/utils/local-date';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import { router, useFocusEffect } from 'expo-router';
import {
  ArrowUp,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Inbox,
  Layers,
  Plus,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react-native';
import React, { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { taskService, type UnifiedTask } from '../data/task.service';
import { isTaskOverdue } from '../domain/deadline';

type TaskFilterKey = 'INBOX' | 'SCHEDULED' | 'ALL' | 'DONE' | 'SOMEDAY' | 'CANCELLED';

const PRIORITY_DOT: Record<string, string> = {
  LOW: c.mintInk,
  MEDIUM: c.skyInk,
  HIGH: c.goldInk,
  URGENT: '#C25B3B',
};

export function TaskListScreen() {
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;

  const [items, setItems] = useState<UnifiedTask[]>(() => taskService.listSync?.() ?? []);
  const [filter, setFilter] = useState<TaskFilterKey>('ALL');
  const [title, setTitle] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  const load = useCallback(async () => {
    try {
      setItems(await taskService.list());
      setError('');
    } catch {
      setError('Tugas belum dapat dimuat. Coba lagi.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const act = async (work: () => Promise<unknown>) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await work();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Perubahan belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const today = formatLocalDate();

  const isActive = (t: UnifiedTask) => ['TODO', 'IN_PROGRESS'].includes(t.status);
  const isParked = (t: UnifiedTask) => ['SOMEDAY', 'WAITING'].includes(t.planningState);
  const isNotParked = (t: UnifiedTask) => !isParked(t);
  const isScheduled = (t: UnifiedTask) => Boolean(t.dueDate || t.profile?.executionDate || t.hasScheduledBlocks);

  const counts = {
    INBOX: items.filter((t) => isActive(t) && t.planningState === 'INBOX').length,
    SCHEDULED: items.filter((t) => isActive(t) && isNotParked(t) && isScheduled(t)).length,
    ALL: items.filter((t) => isActive(t) && isNotParked(t)).length,
    DONE: items.filter((t) => t.status === 'COMPLETED').length,
    SOMEDAY: items.filter((t) => isActive(t) && isParked(t)).length,
    CANCELLED: items.filter((t) => t.status === 'CANCELLED').length,
  };

  const visible = items.filter((item) => {
    const active = isActive(item);
    const matches =
      filter === 'ALL'
        ? active && isNotParked(item)
        : filter === 'DONE'
          ? item.status === 'COMPLETED'
          : filter === 'CANCELLED'
            ? item.status === 'CANCELLED'
            : filter === 'SCHEDULED'
              ? active && isNotParked(item) && isScheduled(item)
              : filter === 'SOMEDAY'
                ? active && isParked(item)
                : active && item.planningState === filter;
    return matches && item.title.toLocaleLowerCase().includes(search.toLocaleLowerCase());
  });

  const handleQuickCapture = () => {
    if (!title.trim() || busy) return;
    void act(async () => {
      await taskService.create({ title });
      setTitle('');
      if (filter === 'DONE' || filter === 'CANCELLED') setFilter('INBOX');
    });
  };

  const primaryTiles: {
    key: TaskFilterKey;
    label: string;
    count: number;
    icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
    badgeBg: string;
    badgeInk: string;
  }[] = [
    { key: 'ALL', label: 'Semua aktif', count: counts.ALL, icon: Layers, badgeBg: c.sky, badgeInk: c.skyInk },
    { key: 'SCHEDULED', label: 'Terjadwal', count: counts.SCHEDULED, icon: CalendarClock, badgeBg: c.goldSoft, badgeInk: c.goldInk },
    { key: 'INBOX', label: 'Kotak masuk', count: counts.INBOX, icon: Inbox, badgeBg: c.lilac, badgeInk: c.lilacInk },
    { key: 'DONE', label: 'Selesai', count: counts.DONE, icon: CheckCircle2, badgeBg: c.mint, badgeInk: c.mintInk },
  ];

  const secondaryBuckets: { key: TaskFilterKey; label: string; count: number }[] = [
    { key: 'SOMEDAY', label: 'Nanti', count: counts.SOMEDAY },
    { key: 'CANCELLED', label: 'Dibatalkan', count: counts.CANCELLED },
  ];

  const activeFilterLabel =
    primaryTiles.find((t) => t.key === filter)?.label ??
    secondaryBuckets.find((b) => b.key === filter)?.label ??
    'Daftar tugas';

  return (
    <Screen
      scrollable
      insideTabs
      style={styles.screenBg}
      floatingAction={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tambah tugas"
          onPress={() => router.push('/tasks/new')}
          style={({ pressed }) => [styles.fabSquare, pressed && styles.pressed]}
        >
          <Plus size={24} color={c.card} />
        </Pressable>
      }
    >
      {/* Editorial Header + Search Toggle */}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <AppText variant="labelSmall" style={styles.eyebrow}>
            MANAJEMEN TUGAS
          </AppText>
          <AppText accessibilityRole="header" variant="displayMedium" style={styles.title}>
            Tugas
          </AppText>
        </View>
        <Pressable
          onPress={() => {
            if (searchOpen) setSearch('');
            setSearchOpen(!searchOpen);
          }}
          accessibilityRole="button"
          accessibilityLabel={searchOpen ? 'Tutup pencarian' : 'Cari tugas'}
          style={({ pressed }) => [
            styles.searchToggleBtn,
            searchOpen && styles.searchToggleBtnActive,
            pressed && styles.pressed,
          ]}
        >
          {searchOpen ? <X size={18} color={c.card} /> : <Search size={18} color={c.ink} />}
        </Pressable>
      </View>

      {/* Collapsible Search Bar */}
      {searchOpen && (
        <View style={styles.searchBar}>
          <Search size={16} color={c.muted} />
          <TextInput
            accessibilityLabel="Cari tugas"
            placeholder="Cari nama tugas…"
            placeholderTextColor={c.muted}
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <Pressable
              onPress={() => setSearch('')}
              accessibilityRole="button"
              accessibilityLabel="Bersihkan pencarian"
              hitSlop={8}
            >
              <X size={15} color={c.muted} />
            </Pressable>
          )}
        </View>
      )}

      {/* 2x2 Interactive Bento Stat Deck */}
      <View style={styles.bentoDeck}>
        {primaryTiles.map((tile) => {
          const Icon = tile.icon;
          const active = filter === tile.key;
          return (
            <Pressable
              key={tile.key}
              onPress={() => setFilter(tile.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${tile.label}, ${tile.count} tugas`}
              style={({ pressed }) => [
                styles.bentoTile,
                largeText && styles.bentoTileWide,
                active && styles.bentoTileActive,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.bentoTop}>
                <View style={[styles.bentoIconBadge, { backgroundColor: tile.badgeBg }]}>
                  <Icon size={15} color={tile.badgeInk} strokeWidth={2.2} />
                </View>
                <AppText
                  variant="headlineSmall"
                  tabularNums
                  color={active ? c.card : c.ink}
                  style={styles.bentoCount}
                >
                  {tile.count}
                </AppText>
              </View>
              <AppText
                variant="labelMedium"
                color={active ? 'rgba(255,251,243,0.88)' : c.muted}
                style={active ? { fontFamily: fontFamily.semibold } : undefined}
                numberOfLines={1}
              >
                {tile.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Secondary Quiet Bucket Pills */}
      <View style={styles.secondaryPillsRow}>
        {secondaryBuckets.map((bucket) => {
          const active = filter === bucket.key;
          return (
            <Pressable
              key={bucket.key}
              onPress={() => setFilter(bucket.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.secondaryPill,
                active && styles.secondaryPillActive,
                pressed && styles.pressed,
              ]}
            >
              <AppText
                variant="labelSmall"
                color={active ? c.card : c.muted}
                style={active ? { fontFamily: fontFamily.semibold } : undefined}
              >
                {bucket.label}
              </AppText>
              {bucket.count > 0 && (
                <AppText
                  variant="labelSmall"
                  tabularNums
                  color={active ? c.gold : c.muted}
                  style={{ fontFamily: fontFamily.semibold }}
                >
                  {bucket.count}
                </AppText>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Sleek 1-Row Quick Capture Capsule */}
      <View style={styles.captureCapsule}>
        <Sparkles size={16} color={c.goldInk} />
        <TextInput
          accessibilityLabel="Catat tugas cepat"
          placeholder="Tangkap tugas cepat ke Kotak Masuk…"
          placeholderTextColor={c.muted}
          value={title}
          onChangeText={setTitle}
          editable={!busy}
          onSubmitEditing={handleQuickCapture}
          style={styles.captureInput}
        />
        <Pressable
          disabled={busy || !title.trim()}
          onPress={handleQuickCapture}
          accessibilityRole="button"
          accessibilityLabel="Simpan tugas cepat"
          style={({ pressed }) => [
            styles.captureSubmitBtn,
            (!title.trim() || busy) && { opacity: 0.35 },
            pressed && styles.pressed,
          ]}
        >
          <ArrowUp size={16} color={c.card} strokeWidth={2.6} />
        </Pressable>
      </View>

      {error ? <Banner variant="error" message={error} actionText="Coba lagi" onActionPress={load} /> : null}

      {/* Section Label */}
      <View style={styles.listHeader}>
        <AppText variant="titleMedium" style={styles.listHeading}>
          {activeFilterLabel}
        </AppText>
        <AppText variant="labelSmall" tabularNums color={c.muted}>
          {visible.length} tugas
        </AppText>
      </View>

      {/* Task List / Empty State */}
      {visible.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Check size={22} color={c.mintInk} />
          </View>
          <AppText variant="titleMedium" color={c.ink}>
            {filter === 'INBOX'
              ? 'Kotak masuk lega'
              : filter === 'DONE'
                ? 'Belum ada tugas selesai'
                : 'Tidak ada tugas di sini'}
          </AppText>
          <AppText variant="bodySmall" color={c.muted} align="center">
            {search.trim()
              ? 'Coba kata kunci pencarian lain.'
              : 'Tangkap tugas cepat di atas atau tekan tombol + di kanan bawah.'}
          </AppText>
        </View>
      ) : (
        <View style={styles.listStack}>
          {visible.map((item) => {
            const done = item.status === 'COMPLETED';
            const cancelled = item.status === 'CANCELLED';
            const active = isActive(item);
            const inToday = item.selectedDates.includes(today);
            const overdue = isTaskOverdue(item.dueDate, item.profile?.deadlineTime, item.status);
            const dotColor = PRIORITY_DOT[item.priority ?? 'MEDIUM'] ?? c.skyInk;

            return (
              <View
                key={item.id}
                style={[styles.taskCard, (done || cancelled) && styles.taskCardDim]}
              >
                <View style={styles.checkWrap}>
                  <SproutCheck
                    checked={done}
                    disabled={busy}
                    accessibilityLabel={(done || cancelled ? 'Buka kembali ' : 'Selesaikan ') + item.title}
                    onPress={() =>
                      void act(() => taskService.setStatus(item.id, done || cancelled ? 'TODO' : 'COMPLETED'))
                    }
                    size={22}
                  />
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Buka tugas ' + item.title}
                  onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: item.id } })}
                  style={({ pressed }) => [styles.taskCopy, pressed && styles.pressed]}
                >
                  <AppText
                    style={[styles.taskTitle, (done || cancelled) && styles.taskTitleDone]}
                    numberOfLines={largeText ? undefined : 2}
                  >
                    {item.title}
                  </AppText>

                  <View style={styles.metaRow}>
                    <View style={[styles.priorityDot, { backgroundColor: dotColor }]} />
                    <AppText variant="bodySmall" color={c.muted} style={styles.metaText} numberOfLines={1}>
                      {item.targetName ?? 'Mandiri'}
                      {item.estimate ? ` · ${item.estimate}m` : ''}
                    </AppText>

                    {item.dueDate && (
                      <View style={[styles.metaChip, overdue && styles.metaChipOverdue]}>
                        <CalendarClock size={10} color={overdue ? '#C25B3B' : c.muted} />
                        <AppText
                          variant="labelSmall"
                          tabularNums
                          color={overdue ? '#C25B3B' : c.muted}
                          style={{ fontSize: 10 }}
                        >
                          {formatIndonesianDateShort(item.dueDate)}
                        </AppText>
                      </View>
                    )}

                    {active &&
                      (item.profile?.alertMode === 'ALARM' || item.profile?.alertMode === 'BOTH') &&
                      item.profile?.executionTime && (
                        <View style={styles.alarmMiniBadge}>
                          <BellRing size={10} color={c.goldInk} />
                          <AppText
                            variant="labelSmall"
                            tabularNums
                            color={c.goldInk}
                            style={{ fontSize: 10, fontFamily: fontFamily.semibold }}
                          >
                            {item.profile.executionTime}
                          </AppText>
                        </View>
                      )}

                    {active && inToday && (
                      <View style={styles.todayMiniBadge}>
                        <AppText
                          variant="labelSmall"
                          color={c.goldInk}
                          style={{ fontSize: 10, fontFamily: fontFamily.semibold }}
                        >
                          Hari ini
                        </AppText>
                      </View>
                    )}
                  </View>
                </Pressable>

                {active && filter === 'SOMEDAY' ? (
                  <Pressable
                    disabled={busy}
                    onPress={() => void act(() => taskService.park(item.id, 'READY'))}
                    accessibilityRole="button"
                    accessibilityLabel={`Aktifkan kembali ${item.title}`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.reactivateBtn, pressed && styles.pressed]}
                  >
                    <AppText variant="labelSmall" color={c.mintInk} style={{ fontFamily: fontFamily.semibold }}>
                      Aktifkan
                    </AppText>
                  </Pressable>
                ) : active && !inToday ? (
                  <Pressable
                    disabled={busy}
                    onPress={() => void act(() => taskService.select(item.id))}
                    accessibilityRole="button"
                    accessibilityLabel={`Pilih ${item.title} untuk hari ini`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.sendTodayBtn, pressed && styles.pressed]}
                  >
                    <Sun size={15} color={c.goldInk} />
                  </Pressable>
                ) : (
                  <ChevronRight size={16} color={c.muted} />
                )}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: c.paper,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    color: c.muted,
    letterSpacing: 0.9,
    fontFamily: fontFamily.semibold,
  },
  title: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  searchToggleBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchToggleBtnActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: c.ink,
    paddingVertical: 8,
  },

  // 2x2 Bento Stat Deck
  bentoDeck: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  bentoTile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 20,
    padding: 14,
    gap: 10,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  bentoTileWide: {
    flexBasis: '100%',
  },
  bentoTileActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoCount: {
    fontFamily: fontFamily.display,
    fontSize: 22,
    lineHeight: 26,
  },

  // Secondary Buckets
  secondaryPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  secondaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
  },
  secondaryPillActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },

  // Quick Capture Capsule
  captureCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 20,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  captureInput: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: c.ink,
    paddingVertical: 6,
  },
  captureSubmitBtn: {
    width: 36,
    height: 36,
    borderRadius: 14,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // List Header
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  listHeading: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },

  // Empty State
  emptyCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 22,
    padding: space[5],
    alignItems: 'center',
    gap: space[2],
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Task Cards
  listStack: {
    gap: space[2],
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 12,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  taskCardDim: {
    backgroundColor: c.completed,
    borderColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  checkWrap: {
    width: 34,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  taskTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: c.ink,
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: c.muted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  metaText: {
    fontSize: 12,
    lineHeight: 16,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: c.paper,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  metaChipOverdue: {
    backgroundColor: c.peach,
  },
  todayMiniBadge: {
    backgroundColor: c.goldSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  alarmMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: c.goldSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  sendTodayBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: c.goldSoft,
    borderWidth: 1,
    borderColor: c.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactivateBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 10,
    backgroundColor: c.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabSquare: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  pressed: {
    opacity: 0.72,
  },
});
