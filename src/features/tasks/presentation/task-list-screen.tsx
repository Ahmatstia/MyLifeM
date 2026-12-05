import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router, useFocusEffect } from 'expo-router';
import {
  ArrowUp,
  Bell,
  CalendarClock,
  Check,
  Layers,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { Banner, Screen, animateLayout } from '@/shared/ui';
import { hapticLight, hapticSelection } from '@/shared/utils/haptics';
import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';
import { radius, space } from '@/theme/tokens';
import { taskService, type UnifiedTask } from '../data/task.service';
import { isTaskOverdue } from '../domain/deadline';
import { useCategories } from '@/features/categories/presentation/hooks/use-categories';
import { getCategoryTone } from '@/features/categories/domain/category-palette';
import {
  botanical,
  botanicalFont,
  formatRelativeDateTime,
} from './components/botanical-tokens';

type TaskFilterKey = 'INBOX' | 'SCHEDULED' | 'ALL' | 'DONE' | 'SOMEDAY' | 'CANCELLED';

const MINT_SOFT = '#CEE6E4';
const DOT_BOTANICAL_GREEN = '#2E7D5B';
const STAR_GOLD = '#C98A1C';

const PRIORITY_DOT: Record<string, string> = {
  LOW: DOT_BOTANICAL_GREEN,
  MEDIUM: DOT_BOTANICAL_GREEN,
  HIGH: STAR_GOLD,
  URGENT: botanical.coral,
};

const FILTER_LABELS: Record<TaskFilterKey, string> = {
  ALL: 'Semua aktif',
  SCHEDULED: 'Terjadwal',
  DONE: 'Selesai',
  INBOX: 'Kotak masuk',
  SOMEDAY: 'Nanti',
  CANCELLED: 'Dibatalkan',
};

function FourPointStar({ size = 20, color = STAR_GOLD }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2.5 L14.4 9.6 L21.5 12 L14.4 14.4 L12 21.5 L9.6 14.4 L2.5 12 L9.6 9.6 Z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TaskListScreen() {
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;
  const { categories = [] } = useCategories();

  const [items, setItems] = useState<UnifiedTask[]>(() => taskService.listSync?.() ?? []);
  const [filter, setFilter] = useState<TaskFilterKey>('ALL');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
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

  useEffect(() => {
    if (selectedCategoryId && !categories.some((c) => c.id === selectedCategoryId)) {
      setSelectedCategoryId(null);
    }
  }, [categories, selectedCategoryId]);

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
  const tomorrow = shiftDate(today, 1);

  const isActive = (t: UnifiedTask) => ['TODO', 'IN_PROGRESS'].includes(t.status);
  const isParked = (t: UnifiedTask) => ['SOMEDAY', 'WAITING'].includes(t.planningState);
  const isNotParked = (t: UnifiedTask) => !isParked(t);
  const isScheduled = (t: UnifiedTask) =>
    Boolean(t.dueDate || t.profile?.executionDate || t.hasScheduledBlocks);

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
    const q = search.trim().toLocaleLowerCase();
    if (!matches) return false;
    if (selectedCategoryId && item.categoryId !== selectedCategoryId) return false;
    if (!q) return true;
    return (
      item.title.toLocaleLowerCase().includes(q) ||
      (item.description?.toLocaleLowerCase().includes(q) ?? false) ||
      (item.targetName?.toLocaleLowerCase().includes(q) ?? false) ||
      (item.categoryName?.toLocaleLowerCase().includes(q) ?? false)
    );
  });

  const handleQuickCapture = () => {
    if (busy) return;
    if (!title.trim()) {
      router.push('/tasks/new');
      return;
    }
    void act(async () => {
      await taskService.create({
        title,
        ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
      });
      setTitle('');
      if (filter === 'DONE' || filter === 'CANCELLED' || filter === 'SCHEDULED' || filter === 'SOMEDAY') {
        setFilter('INBOX');
      }
    });
  };

  const secondaryBuckets: {
    key: TaskFilterKey;
    label: string;
    count: number;
    alwaysShowCount?: boolean;
  }[] = [
    { key: 'INBOX', label: 'Kotak masuk', count: counts.INBOX, alwaysShowCount: true },
    { key: 'SOMEDAY', label: 'Nanti', count: counts.SOMEDAY },
    { key: 'CANCELLED', label: 'Dibatalkan', count: counts.CANCELLED },
  ];

  const activeFilterLabel = FILTER_LABELS[filter] ?? 'Daftar tugas';

  const getRightBadge = (item: UnifiedTask, active: boolean, inToday: boolean, overdue: boolean) => {
    if (!active) return null;
    const hasAlarm =
      (item.profile?.alertMode === 'ALARM' || item.profile?.alertMode === 'BOTH') &&
      Boolean(item.profile?.executionTime);

    if (hasAlarm && item.profile?.executionTime) {
      const execDate = item.profile.executionDate;
      const isTodayAlarm = execDate ? execDate <= today : inToday;
      const dayLabel = execDate
        ? execDate === today
          ? 'Hari ini'
          : execDate === tomorrow
            ? 'Besok'
            : formatRelativeDateTime(execDate, null, today)
        : inToday
          ? 'Hari ini'
          : 'Alarm';
      return {
        kind: 'ALARM' as const,
        primary: item.profile.executionTime,
        secondary: dayLabel,
        tone: isTodayAlarm ? ('peach' as const) : ('mint' as const),
      };
    }

    if (item.dueDate) {
      const isTodayDue = item.dueDate === today;
      const dayLabel =
        item.dueDate === today
          ? 'Hari ini'
          : item.dueDate === tomorrow
            ? 'Besok'
            : formatRelativeDateTime(item.dueDate, null, today);
      return {
        kind: 'DUE' as const,
        primary: item.profile?.deadlineTime ?? dayLabel,
        secondary: item.profile?.deadlineTime ? dayLabel : overdue ? 'Terlewat' : 'Tenggat',
        tone: overdue ? ('coral' as const) : isTodayDue ? ('peach' as const) : ('mint' as const),
      };
    }

    if (inToday) {
      return {
        kind: 'TODAY' as const,
        primary: 'Hari ini',
        secondary: 'Fokus',
        tone: 'peach' as const,
      };
    }

    return null;
  };

  return (
    <Screen scrollable insideTabs style={styles.screenBg}>
      {/* 1. Header Bersih: "Tugas" + Tombol Pencarian & Tambah */}
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          Tugas
        </Text>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              hapticSelection();
              animateLayout();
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
            {searchOpen ? (
              <X size={20} color={botanical.ivory} strokeWidth={2.3} />
            ) : (
              <Search size={20} color={botanical.ink} strokeWidth={2.2} />
            )}
          </Pressable>

          <Pressable
            onPress={() => router.push('/tasks/new')}
            accessibilityRole="button"
            accessibilityLabel="Buat tugas baru"
            style={({ pressed }) => [styles.addTaskBtn, pressed && styles.pressed]}
          >
            <Plus size={20} color={botanical.ivory} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>

      {/* Collapsible Search Bar */}
      {searchOpen ? (
        <View style={styles.searchBar}>
          <Search size={17} color={botanical.muted} />
          <TextInput
            accessibilityLabel="Cari tugas"
            placeholder="Cari nama tugas…"
            placeholderTextColor={botanical.muted}
            value={search}
            onChangeText={setSearch}
            autoFocus
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <Pressable
              onPress={() => setSearch('')}
              accessibilityRole="button"
              accessibilityLabel="Bersihkan pencarian"
              hitSlop={8}
            >
              <X size={16} color={botanical.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* 2. Dek Bento Asimetris 3 Blob Organik: Semua aktif (Petrol) | Terjadwal (Peach) + Selesai (Mint) */}
      <View style={[styles.heroBento, largeText && styles.heroBentoStacked]}>
        {/* Blob Kiri Tinggi — Semua aktif */}
        <Pressable
          onPress={() => {
            if (filter !== 'ALL') {
              hapticSelection();
              animateLayout();
            }
            setFilter('ALL');
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: filter === 'ALL' }}
          accessibilityLabel={`Semua aktif, ${counts.ALL} tugas`}
          style={({ pressed }) => [
            styles.allActiveBlob,
            largeText && styles.stackedFill,
            filter === 'ALL' && styles.allActiveBlobSelected,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.citronIconCircle}>
            <Layers size={20} color={botanical.ink} strokeWidth={2.2} />
          </View>

          <View style={styles.allActiveBottom}>
            <Text style={styles.allActiveCount} numberOfLines={1} adjustsFontSizeToFit>
              {counts.ALL}
            </Text>
            <Text style={styles.allActiveLabel} numberOfLines={1}>
              Semua aktif
            </Text>
          </View>
        </Pressable>

        {/* Kolom Kanan — 2 Blob Bertumpuk (Terjadwal & Selesai) */}
        <View style={[styles.rightStack, largeText && styles.stackedFill]}>
          {/* Terjadwal (Peach) */}
          <Pressable
            onPress={() => {
              if (filter !== 'SCHEDULED') {
                hapticSelection();
                animateLayout();
              }
              setFilter('SCHEDULED');
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === 'SCHEDULED' }}
            accessibilityLabel={`Terjadwal, ${counts.SCHEDULED} tugas`}
            style={({ pressed }) => [
              styles.scheduledBlob,
              filter === 'SCHEDULED' && styles.blobSelectedRing,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.rightBlobLabel} numberOfLines={1}>
              Terjadwal
            </Text>
            <Text style={styles.rightBlobCount} numberOfLines={1}>
              {counts.SCHEDULED}
            </Text>
          </Pressable>

          {/* Selesai (Mint Soft + Check Circle Petrol) */}
          <Pressable
            onPress={() => {
              if (filter !== 'DONE') {
                hapticSelection();
                animateLayout();
              }
              setFilter('DONE');
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === 'DONE' }}
            accessibilityLabel={`Selesai, ${counts.DONE} tugas`}
            style={({ pressed }) => [
              styles.doneBlob,
              filter === 'DONE' && styles.blobSelectedRing,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.doneBlobCopy}>
              <Text style={styles.rightBlobLabel} numberOfLines={1}>
                Selesai
              </Text>
              <Text style={styles.rightBlobCount} numberOfLines={1}>
                {counts.DONE}
              </Text>
            </View>
            <View style={styles.doneCheckCircle}>
              <Check size={19} color={botanical.ivory} strokeWidth={2.8} />
            </View>
          </Pressable>
        </View>
      </View>

      {/* 3. Baris 3 Pil Filter Sekunder: Kotak masuk 0 | Nanti | Dibatalkan 1 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.secondaryPillsScroll}
        contentContainerStyle={styles.secondaryPillsRow}
      >
        {secondaryBuckets.map((bucket) => {
          const active = filter === bucket.key;
          const showBadge = bucket.alwaysShowCount || bucket.count > 0;
          return (
            <Pressable
              key={bucket.key}
              onPress={() => {
                if (filter !== bucket.key) {
                  hapticSelection();
                  animateLayout();
                }
                setFilter(bucket.key);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${bucket.label}, ${bucket.count} tugas`}
              style={({ pressed }) => [
                styles.secondaryPill,
                showBadge && styles.secondaryPillWithBadge,
                active && styles.secondaryPillActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.secondaryPillText, active && styles.secondaryPillTextActive]}>
                {bucket.label}
              </Text>
              {showBadge ? (
                <View style={[styles.pillCountCircle, active && styles.pillCountCircleActive]}>
                  <Text style={[styles.pillCountText, active && styles.pillCountTextActive]}>
                    {bucket.count}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* 3b. Baris Filter Master Kategori (jika tersedia) */}
      {categories.length > 0 ? (
        <View style={styles.catFilterWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.catFilterScroll}
            contentContainerStyle={styles.catFilterRow}
          >
            <Pressable
              onPress={() => {
                if (selectedCategoryId !== null) {
                  hapticSelection();
                  animateLayout();
                }
                setSelectedCategoryId(null);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedCategoryId === null }}
              style={({ pressed }) => [
                styles.catFilterPill,
                selectedCategoryId === null && styles.catFilterPillActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.catFilterText,
                  selectedCategoryId === null && styles.catFilterTextActive,
                ]}
              >
                Semua kategori
              </Text>
            </Pressable>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => {
                    hapticSelection();
                    animateLayout();
                    setSelectedCategoryId(active ? null : cat.id);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.catFilterPill,
                    active && styles.catFilterPillActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.catFilterText, active && styles.catFilterTextActive]}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* 4. Kapsul Tangkap Cepat Sand + Tombol Bulat Solid Petrol ↑ */}
      <View style={styles.captureBar}>
        <FourPointStar size={20} color={STAR_GOLD} />
        <TextInput
          accessibilityLabel="Catat tugas cepat"
          placeholder="Tangkap cepat ke Kotak masuk"
          placeholderTextColor={botanical.muted}
          value={title}
          onChangeText={setTitle}
          editable={!busy}
          onSubmitEditing={handleQuickCapture}
          style={styles.captureInput}
        />
        <Pressable
          disabled={busy}
          onPress={handleQuickCapture}
          accessibilityRole="button"
          accessibilityLabel={title.trim() ? 'Simpan tugas cepat' : 'Buat tugas baru'}
          style={({ pressed }) => [
            styles.captureSubmitBtn,
            busy && styles.btnBusy,
            pressed && styles.pressed,
          ]}
        >
          <ArrowUp size={20} color={botanical.ivory} strokeWidth={2.5} />
        </Pressable>
      </View>

      {error ? (
        <Banner variant="error" message={error} actionText="Coba lagi" onActionPress={load} />
      ) : null}

      {/* 5. Header Daftar: "Semua aktif" | "2 tugas" */}
      <View style={styles.listHeader}>
        <Text style={styles.listHeading}>{activeFilterLabel}</Text>
        <Text style={styles.listCount}>{`${visible.length} tugas`}</Text>
      </View>

      {/* 6. Daftar Tugas / Empty State */}
      {visible.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Check size={22} color={botanical.tealInk} strokeWidth={2.6} />
          </View>
          <Text style={styles.emptyTitle}>
            {filter === 'INBOX'
              ? 'Kotak masuk lega'
              : filter === 'DONE'
                ? 'Belum ada tugas selesai'
                : 'Tidak ada tugas di sini'}
          </Text>
          <Text style={styles.emptySub}>
            {search.trim()
              ? 'Coba kata kunci pencarian lain.'
              : 'Tangkap tugas cepat di atas atau ketuk tombol panah untuk formulir lengkap.'}
          </Text>
        </View>
      ) : (
        <View style={styles.listStack}>
          {visible.map((item) => {
            const done = item.status === 'COMPLETED';
            const cancelled = item.status === 'CANCELLED';
            const active = isActive(item);
            const inToday = item.selectedDates.includes(today);
            const overdue = isTaskOverdue(item.dueDate, item.profile?.deadlineTime, item.status);
            const dotColor = PRIORITY_DOT[item.priority ?? 'MEDIUM'] ?? DOT_BOTANICAL_GREEN;
            const badge = getRightBadge(item, active, inToday, overdue);
            const metaLine = `${item.targetName ?? 'Mandiri'}${
              item.estimate ? `, ${item.estimate} menit` : ''
            }`;

            return (
              <View
                key={item.id}
                style={[styles.taskCard, (done || cancelled) && styles.taskCardDim]}
              >
                {/* Checkbox Kotak Membulat Petrol */}
                <Pressable
                  disabled={busy}
                  onPress={() => {
                    hapticLight();
                    animateLayout();
                    void act(() =>
                      taskService.setStatus(item.id, done || cancelled ? 'TODO' : 'COMPLETED')
                    );
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done, disabled: busy }}
                  accessibilityLabel={
                    (done || cancelled ? 'Buka kembali ' : 'Selesaikan ') + item.title
                  }
                  style={({ pressed }) => [styles.checkTouchTarget, pressed && styles.pressed]}
                >
                  <View style={[styles.checkbox, done && styles.checkboxChecked]}>
                    {done ? <Check size={15} color={botanical.petrol} strokeWidth={3} /> : null}
                  </View>
                </Pressable>

                {/* Judul & Meta Tugas */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Buka tugas ' + item.title}
                  onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: item.id } })}
                  style={({ pressed }) => [styles.taskCopy, pressed && styles.pressed]}
                >
                  <Text
                    style={[styles.taskTitle, (done || cancelled) && styles.taskTitleDone]}
                    numberOfLines={largeText ? undefined : 2}
                  >
                    {item.title}
                  </Text>

                  <View style={styles.metaRow}>
                    <View style={[styles.priorityDot, { backgroundColor: dotColor }]} />
                    {item.categoryName ? (
                      <View
                        style={[
                          styles.taskCatPill,
                          { backgroundColor: getCategoryTone(item.categoryName).bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.taskCatPillText,
                            { color: getCategoryTone(item.categoryName).ink },
                          ]}
                          numberOfLines={1}
                        >
                          {item.categoryName}
                        </Text>
                      </View>
                    ) : null}
                    <Text style={styles.metaText} numberOfLines={1}>
                      {metaLine}
                    </Text>
                  </View>
                </Pressable>

                {/* Blok Waktu / Aksi Kanan */}
                {active && filter === 'SOMEDAY' ? (
                  <Pressable
                    disabled={busy}
                    onPress={() => void act(() => taskService.park(item.id, 'READY'))}
                    accessibilityRole="button"
                    accessibilityLabel={`Aktifkan kembali ${item.title}`}
                    style={({ pressed }) => [styles.reactivatePill, pressed && styles.pressed]}
                  >
                    <Text style={styles.reactivateText}>Aktifkan</Text>
                  </Pressable>
                ) : badge ? (
                  <Pressable
                    onPress={() =>
                      router.push({ pathname: '/tasks/[id]', params: { id: item.id } })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Jadwal ${item.title}, ${badge.primary} ${badge.secondary}`}
                    style={({ pressed }) => [
                      styles.scheduleBadge,
                      badge.tone === 'peach' && styles.scheduleBadgePeach,
                      badge.tone === 'mint' && styles.scheduleBadgeMint,
                      badge.tone === 'coral' && styles.scheduleBadgeCoral,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.scheduleBadgeTop}>
                      {badge.kind === 'ALARM' ? (
                        <Bell size={13} color={botanical.petrol} strokeWidth={2.2} />
                      ) : badge.kind === 'DUE' ? (
                        <CalendarClock
                          size={13}
                          color={badge.tone === 'coral' ? botanical.ivory : botanical.petrol}
                          strokeWidth={2.2}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.scheduleBadgeTime,
                          badge.tone === 'coral' && styles.textLight,
                        ]}
                        numberOfLines={1}
                      >
                        {badge.primary}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.scheduleBadgeDay,
                        badge.tone === 'coral' && styles.textLightMuted,
                      ]}
                      numberOfLines={1}
                    >
                      {badge.secondary}
                    </Text>
                  </Pressable>
                ) : active && !inToday ? (
                  <Pressable
                    disabled={busy}
                    onPress={() => void act(() => taskService.select(item.id))}
                    accessibilityRole="button"
                    accessibilityLabel={`Pilih ${item.title} untuk hari ini`}
                    style={({ pressed }) => [styles.sendTodayPill, pressed && styles.pressed]}
                  >
                    <Text style={styles.sendTodayText}>+ Hari ini</Text>
                  </Pressable>
                ) : null}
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
    backgroundColor: botanical.ivory,
  },

  /* ── HEADER ────────────────────────────────────────────────── */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  title: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 42,
    lineHeight: 46,
    color: botanical.ink,
    letterSpacing: -1.1,
  },
  searchToggleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchToggleBtnActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addTaskBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 15,
    color: botanical.ink,
    paddingVertical: 8,
  },

  /* ── ASYMMETRIC 3-BLOB HERO BENTO ──────────────────────────── */
  heroBento: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  heroBentoStacked: {
    flexDirection: 'column',
  },
  stackedFill: {
    flex: 0,
    width: '100%',
  },
  allActiveBlob: {
    flex: 1,
    minHeight: 178,
    backgroundColor: botanical.petrol,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 44,
    borderBottomRightRadius: 44,
    borderBottomLeftRadius: 12,
    padding: 18,
    justifyContent: 'space-between',
  },
  allActiveBlobSelected: {
    shadowColor: botanical.petrolDeep,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
  },
  citronIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allActiveBottom: {
    gap: 2,
    marginTop: 8,
  },
  allActiveCount: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 54,
    lineHeight: 58,
    color: botanical.citron,
    letterSpacing: -1.6,
    fontVariant: ['tabular-nums'],
  },
  allActiveLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    lineHeight: 20,
    color: botanical.ivory,
  },
  rightStack: {
    flex: 1.06,
    gap: 12,
    justifyContent: 'space-between',
  },
  scheduledBlob: {
    flex: 1,
    minHeight: 83,
    backgroundColor: botanical.peach,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
    justifyContent: 'space-between',
  },
  doneBlob: {
    flex: 1,
    minHeight: 83,
    backgroundColor: MINT_SOFT,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 32,
    borderBottomLeftRadius: 32,
    paddingHorizontal: 18,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  doneBlobCopy: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 2,
  },
  blobSelectedRing: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderWidth: 2.2,
    borderColor: botanical.petrol,
  },
  rightBlobLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.ink,
  },
  rightBlobCount: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  doneCheckCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── 3 SECONDARY FILTER PILLS ──────────────────────────────── */
  secondaryPillsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  secondaryPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secondaryPill: {
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  secondaryPillWithBadge: {
    paddingRight: 8,
  },
  secondaryPillActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  secondaryPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.ink,
  },
  secondaryPillTextActive: {
    color: botanical.ivory,
  },
  pillCountCircle: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    backgroundColor: botanical.ivorySand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillCountCircleActive: {
    backgroundColor: botanical.citron,
  },
  pillCountText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  pillCountTextActive: {
    color: botanical.ink,
  },

  /* ── QUICK CAPTURE CAPSULE ─────────────────────────────────── */
  captureBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivorySand,
    borderRadius: radius.pill,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
    minHeight: 58,
  },
  captureInput: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 15,
    color: botanical.ink,
    paddingVertical: 6,
  },
  captureSubmitBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnBusy: {
    opacity: 0.55,
  },

  /* ── LIST HEADER & EMPTY STATE ─────────────────────────────── */
  listHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  listHeading: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 27,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  listCount: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    color: botanical.muted,
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 26,
    padding: space[5],
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: botanical.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 17,
    color: botanical.ink,
  },
  emptySub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    textAlign: 'center',
  },

  /* ── TASK CARDS ────────────────────────────────────────────── */
  listStack: {
    gap: 12,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 28,
    paddingLeft: 12,
    paddingRight: 12,
    paddingVertical: 12,
    minHeight: 86,
  },
  taskCardDim: {
    opacity: 0.72,
  },
  checkTouchTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: botanical.petrol,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
  },
  taskCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    paddingVertical: 4,
  },
  taskTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 18,
    lineHeight: 22,
    color: botanical.ink,
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: botanical.muted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  metaText: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 17,
    color: botanical.muted,
  },

  /* ── RIGHT SCHEDULE BADGE BLOCK ────────────────────────────── */
  scheduleBadge: {
    minWidth: 92,
    minHeight: 62,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    borderBottomLeftRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  scheduleBadgePeach: {
    backgroundColor: botanical.peach,
  },
  scheduleBadgeMint: {
    backgroundColor: MINT_SOFT,
  },
  scheduleBadgeCoral: {
    backgroundColor: botanical.coral,
  },
  scheduleBadgeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scheduleBadgeTime: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 17,
    lineHeight: 20,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  scheduleBadgeDay: {
    fontFamily: botanicalFont.bold,
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(18, 61, 74, 0.84)',
  },
  textLight: {
    color: botanical.ivory,
  },
  textLightMuted: {
    color: 'rgba(246, 239, 223, 0.88)',
  },
  sendTodayPill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendTodayText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    color: botanical.tealInk,
  },
  reactivatePill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: MINT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactivateText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    color: botanical.petrol,
  },
  catFilterWrap: {
    flexGrow: 0,
    flexShrink: 0,
  },
  catFilterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  catFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  catFilterPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catFilterPillActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  catFilterText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ink,
  },
  catFilterTextActive: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.citron,
  },
  taskCatPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    maxWidth: 110,
  },
  taskCatPillText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 10,
    lineHeight: 14,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.965 }],
  },
});
