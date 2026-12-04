import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { UnifiedTask } from '@/features/tasks/data/task.service';
import { taskService } from '@/features/tasks/data/task.service';
import { backOrHome } from '@/shared/utils/back-or-home';
import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  Text,
  ScrollView,
  Animated,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';
import { space, fontFamily, radius, layout } from '@/theme/tokens';
import {
  Screen,
  AppText,
  FormScreenHeader,
  Banner,
  Button,
  AppBottomSheet,
} from '@/shared/ui';
import { formInputBase } from '@/shared/ui/form-control-styles';
import {
  VisualDatePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useCategories } from '@/features/categories/presentation/hooks/use-categories';
import { getCategoryTone } from '@/features/categories/domain/category-palette';
import { useTargetDetail } from '../hooks/use-target-detail';
import { StageCard } from '@/features/stages/presentation/components/stage-card';
import { AddEditStageModal } from '@/features/stages/presentation/components/add-edit-stage-modal';
import { AddEditTaskModal } from '@/features/stages/presentation/components/add-edit-task-modal';
import type { TaskItemEntity } from '@/features/stages/domain/entities/stage.entity';
import type { TargetPriority } from '../../domain/entities/target.entity';

export interface TargetDetailScreenProps {
  targetId: string;
}

const PRIORITY_OPTIONS: { value: TargetPriority; label: string }[] = [
  { value: 'LOW', label: 'Santai' },
  { value: 'MEDIUM', label: 'Utama' },
  { value: 'HIGH', label: 'Penting' },
];

function formatCompactDateId(dateStr?: string | null, fallback = 'Fleksibel'): string {
  if (!dateStr) return fallback;
  const iso = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return fallback;
  const sameYear = parsed.getFullYear() === new Date().getFullYear();
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

function calculateActiveDays(startDateStr?: string | null, endDateStr?: string | null): number {
  if (!startDateStr) return 1;
  const start = new Date(startDateStr);
  if (Number.isNaN(start.getTime())) return 1;
  const endMs = endDateStr ? Date.parse(endDateStr) : Date.now();
  const safeEndMs = Number.isFinite(endMs) ? endMs : Date.now();
  const diffMs = safeEndMs - start.getTime();
  return Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
}

export const TargetDetailScreen: React.FC<TargetDetailScreenProps> = ({ targetId }) => {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;

  const {
    target,
    stages,
    isLoading,
    error,
    refresh,
    addStage,
    editStage,
    removeStage,
    reorderStage,
    addTask,
    editTask,
    removeTask,
    toggleTaskStatus,
    editTarget,
    deleteThisTarget,
  } = useTargetDetail(targetId);

  const [directTasks, setDirectTasks] = useState<UnifiedTask[]>([]);
  const loadDirectTasks = useCallback(async () => {
    try {
      const items = await taskService.list();
      setDirectTasks(items.filter((item) => item.owner === targetId && !item.stageId));
    } catch {
      // Abaikan jika gagal memuat tugas langsung
    }
  }, [targetId]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), loadDirectTasks()]);
  }, [refresh, loadDirectTasks]);

  useFocusEffect(
    useCallback(() => {
      void loadDirectTasks();
    }, [loadDirectTasks])
  );

  // Sticky compact header state
  const heroHeightRef = useRef(260);
  const compactVisibleRef = useRef(false);
  const [showCompactHeader, setShowCompactHeader] = useState(false);
  const [compactAnim] = useState(() => new Animated.Value(0));

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const shouldShow = y > Math.max(140, heroHeightRef.current - 72);
    if (shouldShow !== compactVisibleRef.current) {
      compactVisibleRef.current = shouldShow;
      setShowCompactHeader(shouldShow);
      Animated.timing(compactAnim, {
        toValue: shouldShow ? 1 : 0,
        duration: 180,
        useNativeDriver: true,
      }).start();
    }
  };

  const { categories = [] } = useCategories();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editTargetOpen, setEditTargetOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [editPriority, setEditPriority] = useState<TargetPriority>('MEDIUM');
  const [editTargetDate, setEditTargetDate] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [editTargetBusy, setEditTargetBusy] = useState(false);
  const [editTargetError, setEditTargetError] = useState('');

  const [stageModalVisible, setStageModalVisible] = useState(false);
  const [editingStage, setEditingStage] = useState<
    { id: string; name: string; description?: string | null } | undefined
  >(undefined);

  const [taskModalVisible, setTaskModalVisible] = useState(false);
  const [selectedStageForTask, setSelectedStageForTask] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [editingTaskData, setEditingTaskData] = useState<TaskItemEntity | undefined>(undefined);

  const handleOpenEditTarget = () => {
    if (!target) return;
    setEditTitle(target.title);
    setEditDescription(target.description ?? '');
    setEditCategoryId(target.categoryId ?? null);
    setEditPriority(target.priority ?? 'MEDIUM');
    setEditTargetDate(target.targetDate ? target.targetDate.slice(0, 10) : null);
    setEditTargetError('');
    setMenuOpen(false);
    setEditTargetOpen(true);
  };

  const handleSaveTargetEdit = async () => {
    if (!editTitle.trim()) {
      setEditTargetError('Nama target tidak boleh kosong.');
      return;
    }
    setEditTargetBusy(true);
    setEditTargetError('');
    const ok = await editTarget({
      title: editTitle.trim(),
      description: editDescription.trim(),
      ...(editCategoryId ? { categoryId: editCategoryId } : {}),
      priority: editPriority,
      targetDate: editTargetDate,
    });
    setEditTargetBusy(false);
    if (ok) {
      setEditTargetOpen(false);
    } else {
      setEditTargetError('Perubahan target belum tersimpan. Coba lagi.');
    }
  };

  const handleToggleTargetAchieved = () => {
    if (!target) return;
    setMenuOpen(false);
    Alert.alert(
      'Hasil Target',
      'Pastikan hasil yang kamu tulis pada deskripsi sudah tercapai. Persentase tugas hanya menunjukkan progres rencana.',
      [
        { text: 'Kembali', style: 'cancel' },
        {
          text: target.status === 'COMPLETED' ? 'Aktifkan' : 'Tercapai',
          onPress: () => {
            void taskService
              .setTargetStatus(targetId, target.status !== 'COMPLETED')
              .then(refreshAll)
              .catch(() => Alert.alert('Belum tersimpan', 'Coba kembali.'));
          },
        },
      ]
    );
  };

  const handleDeleteTarget = () => {
    setMenuOpen(false);
    Alert.alert(
      'Hapus Target',
      `Hapus target "${target?.title}" beserta tahapan, tugas, dan prioritas hariannya? Sesi fokus dan agenda dipertahankan dengan tautan yang dilepas.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Selamanya',
          style: 'destructive',
          onPress: async () => {
            const ok = await deleteThisTarget();
            if (ok) {
              backOrHome();
            }
          },
        },
      ]
    );
  };

  const handleOpenAddStage = () => {
    setMenuOpen(false);
    setEditingStage(undefined);
    setStageModalVisible(true);
  };

  const handleOpenAddTask = (stageId: string, stageName: string) => {
    setSelectedStageForTask({ id: stageId, name: stageName });
    setEditingTaskData(undefined);
    setTaskModalVisible(true);
  };

  const handleOpenEditTask = (task: TaskItemEntity, stageName: string) => {
    setSelectedStageForTask({ id: task.stageId, name: stageName });
    setEditingTaskData(task);
    setTaskModalVisible(true);
  };

  const handleToggleDirectTask = async (item: UnifiedTask) => {
    const done = item.status === 'COMPLETED';
    const cancelled = item.status === 'CANCELLED';
    try {
      await taskService.setStatus(item.id, done || cancelled ? 'TODO' : 'COMPLETED');
      await refreshAll();
    } catch {
      Alert.alert('Belum tersimpan', 'Status tugas belum dapat diperbarui.');
    }
  };

  if (isLoading) {
    return (
      <Screen style={styles.screenBg}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={botanical.petrol} />
          <AppText variant="bodyMedium" color={botanical.muted}>
            Memuat detail target...
          </AppText>
        </View>
      </Screen>
    );
  }

  if (error || !target) {
    return (
      <Screen style={styles.screenBg}>
        <FormScreenHeader title="Rincian Target" onBack={backOrHome} />
        <Banner
          variant="error"
          message={error || 'Target tidak ditemukan.'}
          actionText={error ? 'Coba Lagi' : 'Kembali'}
          onActionPress={error ? refreshAll : backOrHome}
        />
      </Screen>
    );
  }

  const progress = Math.min(100, Math.max(0, target.progressPercent || 0));
  const completedStagesCount = stages.filter((st) => st.status === 'COMPLETED').length;
  const isTargetCompleted = target.status === 'COMPLETED';

  const statusPillStyle =
    target.status === 'COMPLETED'
      ? { label: 'Tercapai', bg: botanical.citron, text: botanical.petrol }
      : target.status === 'PAUSED'
        ? { label: 'Dijeda', bg: botanical.peach, text: botanical.ink }
        : target.status === 'CANCELLED'
          ? { label: 'Dibatalkan', bg: botanical.petrolGlass, text: botanical.ivory }
          : { label: 'Berjalan', bg: botanical.citron, text: botanical.petrol };

  const formattedStartDate = formatCompactDateId(target.startDate || target.createdAt, 'Hari ini');
  const formattedTargetDate = formatCompactDateId(target.targetDate, 'Fleksibel');
  const activeDays = calculateActiveDays(
    target.startDate || target.createdAt,
    isTargetCompleted ? target.completedAt : null
  );
  const roundedHours = Math.round((target.totalEstimatedHours || 0) * 10) / 10;

  const planStatusLabel =
    target.totalTasks > 0
      ? `${progress}% rencana selesai · ${target.completedTasks}/${target.totalTasks} tugas`
      : 'Belum ada rencana';

  const stageProgressLabel = `${completedStagesCount} dari ${stages.length} tahap`;
  const segmentItems =
    stages.length > 0
      ? stages.map((st) => ({
          id: st.id,
          done: st.status === 'COMPLETED',
          active: st.status === 'IN_PROGRESS',
        }))
      : [{ id: 'empty-seg', done: false, active: false }];

  const bottomBarHeight = 84 + Math.max(insets.bottom, 12);

  return (
    <View style={styles.root}>
      <StatusBar style={showCompactHeader ? 'dark' : 'light'} />

      {/* Sticky Compact Header saat scroll melewati Hero */}
      <Animated.View
        pointerEvents={showCompactHeader ? 'auto' : 'none'}
        style={[
          styles.compactHeader,
          {
            paddingTop: insets.top + 8,
            opacity: compactAnim,
            transform: [
              {
                translateY: compactAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-16, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.compactHeaderInner}>
          <Pressable
            onPress={backOrHome}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            style={({ pressed }) => [styles.compactBackBtn, pressed && styles.pressed]}
          >
            <ChevronLeft size={20} color={botanical.ink} strokeWidth={2.4} />
          </Pressable>

          <Text style={styles.compactTitle} numberOfLines={1}>
            {target.title}
          </Text>

          <View style={styles.compactStagePill}>
            <Text style={styles.compactStagePillText}>{stageProgressLabel}</Text>
          </View>
        </View>
      </Animated.View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomBarHeight + 18 }]}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {/* Full-bleed Deep Petrol Hero Header */}
        <View
          style={[styles.hero, { paddingTop: insets.top + 10 }]}
          onLayout={(e) => {
            heroHeightRef.current = e.nativeEvent.layout.height;
          }}
        >
          {/* Lingkaran Aksen Konsentris Kanan Atas */}
          <View pointerEvents="none" style={styles.heroArcOuter} />
          <View pointerEvents="none" style={styles.heroArcInner} />

          <View style={styles.heroInner}>
            {/* Top Bar: Kembali + Menu Opsi */}
            <View style={styles.heroTopBar}>
              <Pressable
                onPress={backOrHome}
                accessibilityRole="button"
                accessibilityLabel="Kembali"
                style={({ pressed }) => [styles.glassCircleBtn, pressed && styles.glassPressed]}
              >
                <ChevronLeft size={22} color={botanical.ivory} strokeWidth={2.4} />
              </Pressable>

              <Pressable
                onPress={() => setMenuOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Opsi target"
                style={({ pressed }) => [styles.glassCircleBtn, pressed && styles.glassPressed]}
              >
                <MoreHorizontal size={20} color={botanical.ivory} strokeWidth={2.3} />
              </Pressable>
            </View>

            {/* Baris Pill Kategori & Status */}
            <View style={styles.pillRow}>
              <View style={styles.categoryGlassPill}>
                <Text style={styles.categoryGlassText}>{target.categoryName || 'Umum'}</Text>
              </View>
              <View style={[styles.statusCitronPill, { backgroundColor: statusPillStyle.bg }]}>
                <Text style={[styles.statusCitronText, { color: statusPillStyle.text }]}>
                  {statusPillStyle.label}
                </Text>
              </View>
            </View>

            {/* Judul Target & Status Rencana */}
            <Text accessibilityRole="header" style={styles.heroTitle}>
              {target.title}
            </Text>
            <Text style={styles.heroSubtitle} numberOfLines={2}>
              {planStatusLabel}
            </Text>
            {target.description?.trim() ? (
              <Text style={styles.heroDesc} numberOfLines={2}>
                {target.description.trim()}
              </Text>
            ) : null}

            {/* Segmented Stage Progress */}
            <View style={styles.segmentSection}>
              <Text style={styles.segmentLabel}>{stageProgressLabel}</Text>
              <View style={styles.segmentTrack}>
                {segmentItems.map((seg) => (
                  <View
                    key={seg.id}
                    style={[
                      styles.segmentBar,
                      seg.done && styles.segmentBarDone,
                      seg.active && styles.segmentBarActive,
                    ]}
                  />
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* Konten Utama di atas Ivory */}
        <View style={styles.bodyWrap}>
          {/* 2x2 Botanical Stat Grid */}
          <View style={[styles.statGrid, largeText && styles.statGridStacked]}>
            {/* Baris 1 */}
            <View style={[styles.statRow, largeText && styles.statRowStacked]}>
              {/* Durasi aktif — Citron dengan bottom lip */}
              <View style={styles.statCitronLip}>
                <View style={styles.statCitronFace}>
                  <Text style={styles.statLabelDark}>Durasi aktif</Text>
                  <Text style={styles.statValuePetrol}>{`${activeDays} hari`}</Text>
                </View>
              </View>

              {/* Dimulai — Soft Teal */}
              <View style={styles.statMintCard}>
                <Text style={styles.statLabelDark}>Dimulai</Text>
                <Text style={styles.statValuePetrol} numberOfLines={1}>
                  {formattedStartDate}
                </Text>
              </View>
            </View>

            {/* Baris 2 */}
            <View style={[styles.statRow, largeText && styles.statRowStacked]}>
              {/* Estimasi — Peach */}
              <View style={styles.statPeachCard}>
                <Text style={styles.statLabelDark}>Estimasi</Text>
                <Text style={styles.statValuePetrol}>{`${roundedHours} jam`}</Text>
              </View>

              {/* Tenggat — Dashed Ivory */}
              <View style={styles.statDashedCard}>
                <Text style={styles.statLabelMuted}>Tenggat</Text>
                <Text style={styles.statValueMuted} numberOfLines={1}>
                  {formattedTargetDate}
                </Text>
              </View>
            </View>
          </View>

          {/* Peta Tahapan */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderCopy}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  Peta tahapan
                </Text>
                <Text style={styles.sectionSubtitle}>
                  {stages.length > 0
                    ? `${stages.length} tahap, dikerjakan berurutan dari atas`
                    : 'Susun langkah berurutan agar target terarah'}
                </Text>
              </View>

              <Pressable
                onPress={handleOpenAddStage}
                accessibilityRole="button"
                accessibilityLabel="Tambah Tahap Baru"
                style={({ pressed }) => [styles.addStagePill, pressed && styles.pressed]}
              >
                <Plus size={14} color={botanical.petrol} strokeWidth={2.6} />
                <Text style={styles.addStagePillText}>Tahap</Text>
              </Pressable>
            </View>

            {stages.length === 0 ? (
              <View style={styles.dashedEmptyBox}>
                <Text style={styles.dashedEmptyTitle}>Belum ada tahapan</Text>
                <Text style={styles.dashedEmptyText}>
                  {`Pecah target "${target.title}" menjadi beberapa tahap berurutan agar langkah berikutnya selalu jelas.`}
                </Text>
                <Pressable
                  onPress={handleOpenAddStage}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.emptyStageCta, pressed && styles.pressed]}
                >
                  <Plus size={15} color={botanical.petrol} strokeWidth={2.5} />
                  <Text style={styles.emptyStageCtaText}>Buat Tahap Pertama</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.roadmapList}>
                {stages.map((stage, idx) => (
                  <StageCard
                    key={stage.id}
                    stage={stage}
                    stepNumber={idx + 1}
                    isFirst={idx === 0}
                    isLast={idx === stages.length - 1}
                    showConnectorBelow
                    onMoveUp={() => reorderStage(stage.id, 'UP')}
                    onMoveDown={() => reorderStage(stage.id, 'DOWN')}
                    onEditStage={() => {
                      setEditingStage({
                        id: stage.id,
                        name: stage.name,
                        description: stage.description,
                      });
                      setStageModalVisible(true);
                    }}
                    onDeleteStage={() => removeStage(stage.id)}
                    onAddTask={() => handleOpenAddTask(stage.id, stage.name)}
                    onEditTask={(task) => handleOpenEditTask(task, stage.name)}
                    onDeleteTask={(task) => removeTask(task)}
                    onToggleTaskStatus={(taskId, currentStatus) =>
                      toggleTaskStatus(taskId, currentStatus)
                    }
                  />
                ))}

                {/* Simpul Akhir: Target tercapai */}
                <View style={styles.finishNodeRow}>
                  <View
                    style={[
                      styles.finishFlagCircle,
                      isTargetCompleted && styles.finishFlagCircleDone,
                    ]}
                  >
                    <Flag
                      size={16}
                      color={isTargetCompleted ? botanical.citron : botanical.teal}
                      strokeWidth={2.2}
                    />
                  </View>
                  <Text
                    style={[
                      styles.finishNodeLabel,
                      isTargetCompleted && styles.finishNodeLabelDone,
                    ]}
                  >
                    {isTargetCompleted ? 'Target telah tercapai' : 'Target tercapai'}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Tugas Langsung */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderCopy}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Tugas langsung
              </Text>
              <Text style={styles.sectionSubtitle}>Tugas yang langsung terkait target ini</Text>
            </View>

            {directTasks.length === 0 ? (
              <View style={styles.dashedEmptyBox}>
                <Text style={styles.dashedEmptyText}>
                  Belum ada tugas langsung. Ketuk Tambah tugas atau pecah lewat tahapan.
                </Text>
              </View>
            ) : (
              <View style={styles.directList}>
                {directTasks.map((item) => {
                  const done = item.status === 'COMPLETED';
                  const cancelled = item.status === 'CANCELLED';
                  return (
                    <View
                      key={item.id}
                      style={[styles.directRow, (done || cancelled) && styles.directRowDim]}
                    >
                      <Pressable
                        onPress={() => void handleToggleDirectTask(item)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: done }}
                        accessibilityLabel={
                          (done || cancelled ? 'Buka kembali ' : 'Selesaikan ') + item.title
                        }
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.directCheckbox,
                          done && styles.directCheckboxDone,
                          pressed && styles.pressed,
                        ]}
                      >
                        {done ? <Check size={14} color={botanical.petrol} strokeWidth={3} /> : null}
                      </Pressable>

                      <Pressable
                        onPress={() =>
                          router.push({ pathname: '/tasks/[id]', params: { id: item.id } })
                        }
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.directCopy, pressed && styles.pressed]}
                      >
                        <Text
                          style={[styles.directTitle, (done || cancelled) && styles.strike]}
                          numberOfLines={2}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.directMeta}>
                          {cancelled
                            ? 'Dibatalkan'
                            : done
                              ? 'Selesai'
                              : item.estimate
                                ? `Estimasi ${item.estimate} mnt`
                                : 'Ketuk untuk detail'}
                        </Text>
                      </Pressable>

                      <ChevronRight size={16} color={botanical.muted} />
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Fixed Bottom Dual CTA Bar */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 14) },
        ]}
      >
        <View style={styles.bottomBarInner}>
          {/* + Tambah tugas (Citron primary pill) */}
          <Pressable
            onPress={() => router.push({ pathname: '/tasks/new', params: { target: targetId } })}
            accessibilityRole="button"
            accessibilityLabel="Tambah tugas"
            style={({ pressed }) => [styles.primaryCtaLip, pressed && styles.pressed]}
          >
            <View style={styles.primaryCtaFace}>
              <Plus size={18} color={botanical.petrol} strokeWidth={2.7} />
              <Text style={styles.primaryCtaText} numberOfLines={1}>
                Tambah tugas
              </Text>
            </View>
          </Pressable>

          {/* ✓ Tandai tercapai (Outlined Petrol pill) */}
          <Pressable
            onPress={handleToggleTargetAchieved}
            accessibilityRole="button"
            accessibilityLabel={isTargetCompleted ? 'Aktifkan kembali target' : 'Tandai tercapai'}
            style={({ pressed }) => [styles.secondaryCta, pressed && styles.pressed]}
          >
            <Check size={17} color={botanical.petrol} strokeWidth={2.7} />
            <Text style={styles.secondaryCtaText} numberOfLines={1}>
              {isTargetCompleted ? 'Aktifkan lagi' : 'Tandai tercapai'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Sheets & Modals */}
      <AppBottomSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Aksi target"
        subtitle={target.title}
      >
        <View style={styles.menuList}>
          <Pressable
            onPress={handleOpenAddStage}
            accessibilityRole="button"
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIconBox, { backgroundColor: botanical.citron }]}>
              <Layers size={16} color={botanical.petrol} />
            </View>
            <View style={styles.menuCopy}>
              <AppText variant="titleSmall" color={botanical.ink}>
                Tambah tahap baru
              </AppText>
              <AppText variant="bodySmall" color={botanical.muted}>
                Pecah target ke fase kerja berikutnya
              </AppText>
            </View>
          </Pressable>

          <Pressable
            onPress={handleOpenEditTarget}
            accessibilityRole="button"
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIconBox, { backgroundColor: botanical.ivorySand }]}>
              <Pencil size={16} color={botanical.ink} />
            </View>
            <View style={styles.menuCopy}>
              <AppText variant="titleSmall" color={botanical.ink}>
                Ubah rincian target
              </AppText>
              <AppText variant="bodySmall" color={botanical.muted}>
                Edit nama, deskripsi, prioritas, atau tenggat
              </AppText>
            </View>
          </Pressable>

          <Pressable
            onPress={handleToggleTargetAchieved}
            accessibilityRole="button"
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIconBox, { backgroundColor: botanical.tealSoft }]}>
              <CheckCircle2 size={16} color={botanical.tealInk} />
            </View>
            <View style={styles.menuCopy}>
              <AppText variant="titleSmall" color={botanical.ink}>
                {isTargetCompleted ? 'Aktifkan kembali Target' : 'Konfirmasi Target tercapai'}
              </AppText>
              <AppText variant="bodySmall" color={botanical.muted}>
                {isTargetCompleted
                  ? 'Kembalikan target ini ke status aktif'
                  : 'Tandai hasil target telah tercapai'}
              </AppText>
            </View>
          </Pressable>

          <Pressable
            onPress={handleDeleteTarget}
            accessibilityRole="button"
            accessibilityLabel="Hapus target"
            style={({ pressed }) => [styles.menuRow, styles.menuRowDanger, pressed && styles.pressed]}
          >
            <View style={[styles.menuIconBox, { backgroundColor: botanical.peachSoft }]}>
              <Trash2 size={16} color={botanical.peachInk} />
            </View>
            <View style={styles.menuCopy}>
              <AppText variant="titleSmall" color={botanical.peachInk}>
                Hapus target
              </AppText>
              <AppText variant="bodySmall" color={botanical.muted}>
                Hapus permanen beserta tahapan dan tugasnya
              </AppText>
            </View>
          </Pressable>
        </View>
      </AppBottomSheet>

      <AppBottomSheet
        visible={editTargetOpen}
        onClose={() => {
          if (!editTargetBusy) setEditTargetOpen(false);
        }}
        title="Ubah rincian target"
        footer={
          <Button
            title={editTargetBusy ? 'Menyimpan…' : 'Simpan perubahan'}
            disabled={editTargetBusy}
            onPress={() => void handleSaveTargetEdit()}
          />
        }
      >
        <View style={styles.editForm}>
          {editTargetError ? <Banner variant="error" message={editTargetError} /> : null}

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={botanical.muted}>
              Nama target
            </AppText>
            <TextInput
              accessibilityLabel="Ubah nama target"
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Nama target"
              placeholderTextColor={botanical.muted}
              style={formInputBase}
            />
          </View>

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={botanical.muted}>
              Deskripsi (opsional)
            </AppText>
            <TextInput
              accessibilityLabel="Ubah deskripsi target"
              value={editDescription}
              onChangeText={setEditDescription}
              placeholder="Hasil konkret yang ingin dicapai"
              placeholderTextColor={botanical.muted}
              multiline
              style={[formInputBase, styles.multilineInput]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={botanical.muted}>
              Tenggat (opsional)
            </AppText>
            <Pressable
              onPress={() => setDatePickerOpen(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dateFieldBtn, pressed && styles.pressed]}
            >
              <AppText variant="bodyMedium" color={editTargetDate ? botanical.ink : botanical.muted}>
                {editTargetDate
                  ? formatIndonesianDateShort(editTargetDate)
                  : 'Fleksibel (tanpa tenggat)'}
              </AppText>
            </Pressable>
          </View>

          {categories.length > 0 ? (
            <View style={styles.fieldGroup}>
              <AppText variant="labelMedium" color={botanical.muted}>
                Kategori
              </AppText>
              <View style={styles.categoryWrapRow}>
                {categories.map((cat) => {
                  const active = editCategoryId === cat.id;
                  const tone = getCategoryTone(cat.name);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setEditCategoryId(cat.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.categoryEditChip,
                        active && { backgroundColor: tone.bg, borderColor: tone.border },
                      ]}
                    >
                      <AppText
                        variant="labelMedium"
                        color={active ? tone.ink : botanical.ink}
                        style={{ fontFamily: active ? botanicalFont.extrabold : botanicalFont.bold }}
                      >
                        {cat.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={botanical.muted}>
              Prioritas
            </AppText>
            <View style={styles.priorityRow}>
              {PRIORITY_OPTIONS.map((opt) => {
                const active = editPriority === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setEditPriority(opt.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.priorityChip, active && styles.priorityChipActive]}
                  >
                    <AppText
                      variant="labelMedium"
                      color={active ? botanical.ivory : botanical.muted}
                      style={active ? { fontFamily: fontFamily.semibold } : undefined}
                    >
                      {opt.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </AppBottomSheet>

      <VisualDatePickerSheet
        visible={datePickerOpen}
        value={editTargetDate}
        title="Tenggat target"
        allowClear
        onClose={() => setDatePickerOpen(false)}
        onSelect={(next) => setEditTargetDate(next)}
      />

      <AddEditStageModal
        visible={stageModalVisible}
        initialData={editingStage}
        onClose={() => setStageModalVisible(false)}
        onSubmit={async (name, description) => {
          if (editingStage) {
            return editStage(editingStage.id, name, description);
          }
          return addStage(name, description);
        }}
      />

      {selectedStageForTask ? (
        <AddEditTaskModal
          visible={taskModalVisible}
          stageId={selectedStageForTask.id}
          stageName={selectedStageForTask.name}
          initialData={editingTaskData}
          onClose={() => {
            setTaskModalVisible(false);
            setEditingTaskData(undefined);
          }}
          onSubmit={async (input) => {
            if (editingTaskData) {
              return editTask(editingTaskData.id, input);
            }
            return addTask({
              stageId: selectedStageForTask.id,
              name: input.name || '',
              description: input.description,
              priority: input.priority,
              estimatedHours: input.estimatedHours,
              status: input.status,
            });
          }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: botanical.ivory,
  },
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },

  // Sticky Compact Header
  compactHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: botanical.ivory,
    borderBottomWidth: 1,
    borderBottomColor: botanical.ivoryLine,
    paddingBottom: 10,
    paddingHorizontal: 18,
  },
  compactHeaderInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  compactBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTitle: {
    flex: 1,
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 20,
    lineHeight: 24,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  compactStagePill: {
    backgroundColor: botanical.petrol,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  compactStagePillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.citron,
    fontVariant: ['tabular-nums'],
  },

  // Full-bleed Petrol Hero
  hero: {
    backgroundColor: botanical.petrol,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    paddingBottom: 24,
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  heroArcOuter: {
    position: 'absolute',
    top: -64,
    right: -54,
    width: 248,
    height: 248,
    borderRadius: 124,
    backgroundColor: botanical.petrolArcSoft,
  },
  heroArcInner: {
    position: 'absolute',
    top: -28,
    right: -18,
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: botanical.petrolArcStrong,
  },
  heroInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  glassCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: botanical.petrolGlass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassPressed: {
    backgroundColor: botanical.petrolGlassPressed,
    transform: [{ scale: 0.92 }],
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  categoryGlassPill: {
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  categoryGlassText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
  },
  statusCitronPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  statusCitronText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
  },
  heroTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 38,
    lineHeight: 42,
    color: botanical.ivory,
    letterSpacing: -0.8,
  },
  heroSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 15,
    lineHeight: 21,
    color: botanical.mutedOnPetrol,
    marginTop: 6,
  },
  heroDesc: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(246, 239, 223, 0.68)',
    marginTop: 4,
  },
  segmentSection: {
    marginTop: 18,
    gap: 8,
  },
  segmentLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  segmentTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segmentBar: {
    flex: 1,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(246, 239, 223, 0.22)',
  },
  segmentBarActive: {
    backgroundColor: 'rgba(220, 228, 92, 0.52)',
  },
  segmentBarDone: {
    backgroundColor: botanical.citron,
  },

  // Main Ivory Body
  bodyWrap: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
    gap: 24,
  },

  // 2x2 Botanical Stat Grid
  statGrid: {
    gap: 12,
  },
  statGridStacked: {
    gap: 10,
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statRowStacked: {
    flexDirection: 'column',
  },
  statCitronLip: {
    flex: 1,
    paddingBottom: 3,
    backgroundColor: botanical.citronEdge,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    borderBottomLeftRadius: 10,
  },
  statCitronFace: {
    flex: 1,
    backgroundColor: botanical.citron,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    borderBottomLeftRadius: 9,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 4,
  },
  statMintCard: {
    flex: 1,
    backgroundColor: botanical.tealSoft,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 4,
  },
  statPeachCard: {
    flex: 1,
    backgroundColor: botanical.peach,
    borderTopLeftRadius: 26,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderTopRightRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 4,
  },
  statDashedCard: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: 26,
    borderWidth: 1.6,
    borderStyle: 'dashed',
    borderColor: '#BDB5A0',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 4,
  },
  statLabelDark: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.petrol,
  },
  statValuePetrol: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 26,
    lineHeight: 32,
    color: botanical.petrol,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  statLabelMuted: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  statValueMuted: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 26,
    lineHeight: 32,
    color: '#57686D',
    letterSpacing: -0.5,
  },

  // Sections
  sectionBlock: {
    gap: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 26,
    color: botanical.ink,
    letterSpacing: -0.4,
  },
  sectionSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  addStagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1.5,
    borderColor: botanical.teal,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addStagePillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },

  // Roadmap finish node
  roadmapList: {
    gap: 0,
  },
  finishNodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 2,
  },
  finishFlagCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.8,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
    backgroundColor: botanical.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishFlagCircleDone: {
    backgroundColor: botanical.petrol,
    borderStyle: 'solid',
    borderColor: botanical.petrol,
  },
  finishNodeLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.muted,
  },
  finishNodeLabelDone: {
    color: botanical.petrol,
  },

  // Dashed Empty Boxes
  dashedEmptyBox: {
    borderRadius: 24,
    borderWidth: 1.6,
    borderStyle: 'dashed',
    borderColor: '#C2B9A3',
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 8,
  },
  dashedEmptyTitle: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 16,
    lineHeight: 20,
    color: botanical.ink,
    textAlign: 'center',
  },
  dashedEmptyText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    textAlign: 'center',
  },
  emptyStageCta: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: botanical.citron,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyStageCtaText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.petrol,
  },

  // Direct Tasks List
  directList: {
    gap: 10,
  },
  directRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  directRowDim: {
    opacity: 0.72,
  },
  directCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.8,
    borderColor: botanical.petrol,
    backgroundColor: botanical.ivoryCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directCheckboxDone: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
  },
  directCopy: {
    flex: 1,
    gap: 2,
  },
  directTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    lineHeight: 20,
    color: botanical.ink,
  },
  directMeta: {
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
  },
  strike: {
    textDecorationLine: 'line-through',
    color: botanical.muted,
  },

  // Fixed Bottom Dual CTA Bar
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: botanical.ivory,
    borderTopWidth: 1,
    borderTopColor: botanical.ivoryLine,
    paddingTop: 12,
    paddingHorizontal: 18,
  },
  bottomBarInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  primaryCtaLip: {
    flex: 1,
    paddingBottom: 3,
    backgroundColor: botanical.citronEdge,
    borderRadius: radius.pill,
  },
  primaryCtaFace: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: botanical.citron,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
  },
  primaryCtaText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 20,
    color: botanical.petrol,
  },
  secondaryCta: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: botanical.ivoryCard,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: botanical.petrol,
    borderBottomWidth: 4,
    paddingHorizontal: 14,
  },
  secondaryCtaText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    lineHeight: 20,
    color: botanical.petrol,
  },

  // Bottom Sheets & Forms
  menuList: {
    gap: space[2],
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  menuRowDanger: {
    borderColor: botanical.peach,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuCopy: {
    flex: 1,
    gap: 2,
  },
  editForm: {
    gap: space[3],
  },
  fieldGroup: {
    gap: 6,
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  dateFieldBtn: {
    ...formInputBase,
    justifyContent: 'center',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  categoryWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryEditChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    backgroundColor: botanical.ivoryCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    backgroundColor: botanical.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityChipActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
});
