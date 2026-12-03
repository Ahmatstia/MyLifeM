import { router, useFocusEffect } from 'expo-router';
import type { UnifiedTask } from '@/features/tasks/data/task.service';
import { taskService } from '@/features/tasks/data/task.service';
import { backOrHome } from '@/shared/utils/back-or-home';
import React, { useState, useCallback } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import {
  CheckCircle2,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';
import { todayColors as c } from '@/theme/today';
import { space, fontFamily, radius, touchTarget } from '@/theme/tokens';
import {
  Screen,
  AppText,
  FormScreenHeader,
  Banner,
  Button,
  AppBottomSheet,
  SproutCheck,
} from '@/shared/ui';
import { formInputBase } from '@/shared/ui/form-control-styles';
import {
  VisualDatePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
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

function formatShortDateId(dateStr?: string | null, fallback = 'Fleksibel'): string {
  if (!dateStr) return fallback;
  const iso = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function calculateActiveDays(startDateStr?: string | null): number {
  if (!startDateStr) return 1;
  const start = new Date(startDateStr);
  if (Number.isNaN(start.getTime())) return 1;
  const diffMs = Date.now() - start.getTime();
  return Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
}

export const TargetDetailScreen: React.FC<TargetDetailScreenProps> = ({ targetId }) => {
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

  const [menuOpen, setMenuOpen] = useState(false);
  const [editTargetOpen, setEditTargetOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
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
          <ActivityIndicator size="large" color={c.ink} />
          <AppText variant="bodyMedium" color={c.muted}>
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
  const statusTone =
    target.status === 'COMPLETED'
      ? { label: 'Selesai', bg: c.mint, text: c.mintInk }
      : target.status === 'PAUSED'
        ? { label: 'Dijeda', bg: c.peach, text: c.peachInk }
        : target.status === 'CANCELLED'
          ? { label: 'Dibatalkan', bg: c.completed, text: c.muted }
          : { label: 'Berjalan', bg: c.sky, text: c.skyInk };

  const formattedStartDate = formatShortDateId(target.startDate || target.createdAt, 'Hari Ini');
  const formattedTargetDate = formatShortDateId(target.targetDate, 'Fleksibel');
  const activeDays = calculateActiveDays(target.startDate || target.createdAt);
  const roundedHours = Math.round((target.totalEstimatedHours || 0) * 10) / 10;

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      floatingAction={
        <Pressable
          onPress={() => {
            setEditingStage(undefined);
            setStageModalVisible(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Tambah Tahap Baru"
          style={({ pressed }) => [styles.fabSquare, pressed && styles.pressed]}
        >
          <Plus size={24} color={c.card} strokeWidth={2.4} />
        </Pressable>
      }
      overlay={
        <>
          <AppBottomSheet
            visible={menuOpen}
            onClose={() => setMenuOpen(false)}
            title="Aksi target"
            subtitle={target.title}
          >
            <View style={styles.menuList}>
              <Pressable
                onPress={handleOpenEditTarget}
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={[styles.menuIconBox, { backgroundColor: c.paper }]}>
                  <Pencil size={16} color={c.ink} />
                </View>
                <View style={styles.menuCopy}>
                  <AppText variant="titleSmall" color={c.ink}>
                    Ubah rincian target
                  </AppText>
                  <AppText variant="bodySmall" color={c.muted}>
                    Edit nama, deskripsi, prioritas, atau tenggat
                  </AppText>
                </View>
              </Pressable>

              <Pressable
                onPress={handleToggleTargetAchieved}
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={[styles.menuIconBox, { backgroundColor: c.mint }]}>
                  <CheckCircle2 size={16} color={c.mintInk} />
                </View>
                <View style={styles.menuCopy}>
                  <AppText variant="titleSmall" color={c.ink}>
                    {target.status === 'COMPLETED' ? 'Aktifkan kembali Target' : 'Konfirmasi Target tercapai'}
                  </AppText>
                  <AppText variant="bodySmall" color={c.muted}>
                    {target.status === 'COMPLETED'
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
                <View style={[styles.menuIconBox, { backgroundColor: c.peach }]}>
                  <Trash2 size={16} color={c.peachInk} />
                </View>
                <View style={styles.menuCopy}>
                  <AppText variant="titleSmall" color={c.peachInk}>
                    Hapus target
                  </AppText>
                  <AppText variant="bodySmall" color={c.muted}>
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
                <AppText variant="labelMedium" color={c.muted}>
                  Nama target
                </AppText>
                <TextInput
                  accessibilityLabel="Ubah nama target"
                  value={editTitle}
                  onChangeText={setEditTitle}
                  placeholder="Nama target"
                  placeholderTextColor={c.muted}
                  style={formInputBase}
                />
              </View>

              <View style={styles.fieldGroup}>
                <AppText variant="labelMedium" color={c.muted}>
                  Deskripsi (opsional)
                </AppText>
                <TextInput
                  accessibilityLabel="Ubah deskripsi target"
                  value={editDescription}
                  onChangeText={setEditDescription}
                  placeholder="Hasil konkret yang ingin dicapai"
                  placeholderTextColor={c.muted}
                  multiline
                  style={[formInputBase, styles.multilineInput]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <AppText variant="labelMedium" color={c.muted}>
                  Tenggat (opsional)
                </AppText>
                <Pressable
                  onPress={() => setDatePickerOpen(true)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.dateFieldBtn, pressed && styles.pressed]}
                >
                  <AppText variant="bodyMedium" color={editTargetDate ? c.ink : c.muted}>
                    {editTargetDate ? formatIndonesianDateShort(editTargetDate) : 'Fleksibel (tanpa tenggat)'}
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.fieldGroup}>
                <AppText variant="labelMedium" color={c.muted}>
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
                          color={active ? c.card : c.muted}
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

          {selectedStageForTask && (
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
          )}
        </>
      }
    >
      <FormScreenHeader
        title="Rincian Target"
        onBack={backOrHome}
        rightAction={
          <Pressable
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Opsi target"
            style={({ pressed }) => [styles.menuHeaderBtn, pressed && styles.pressed]}
          >
            <MoreHorizontal size={19} color={c.ink} strokeWidth={2.2} />
          </Pressable>
        }
      />

      {/* Editorial Hero Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroAccentStrip} />

        <View style={styles.metaTopRow}>
          <View style={styles.categoryPill}>
            <AppText variant="labelSmall" color={c.lilacInk} style={styles.pillText}>
              {target.categoryName || 'Umum'}
            </AppText>
          </View>
          <View style={[styles.statusPill, { backgroundColor: statusTone.bg }]}>
            <AppText variant="labelSmall" color={statusTone.text} style={styles.pillText}>
              {statusTone.label}
            </AppText>
          </View>
        </View>

        <View style={styles.heroCopy}>
          <AppText variant="headlineMedium" accessibilityRole="header" color={c.ink} style={styles.heroTitle}>
            {target.title}
          </AppText>
          {target.description ? (
            <AppText variant="bodyMedium" color={c.muted} style={styles.heroDesc}>
              {target.description}
            </AppText>
          ) : null}
        </View>

        {/* Progress Meter */}
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <AppText variant="labelMedium" color={c.muted}>
              {target.totalTasks ? `${progress}% rencana selesai` : 'Belum ada rencana'}
            </AppText>
            <AppText variant="labelMedium" tabularNums color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
              {target.completedTasks}/{target.totalTasks} tugas
            </AppText>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progress}%`,
                  backgroundColor: progress === 100 ? c.mintInk : c.goldInk,
                },
              ]}
            />
          </View>
        </View>

        {/* 2x2 Bento Metrics */}
        <View style={[styles.bentoGrid, largeText && styles.bentoStacked]}>
          <View style={styles.bentoTile}>
            <AppText variant="labelSmall" color={c.muted}>
              TAHAP SELESAI
            </AppText>
            <AppText variant="titleMedium" tabularNums color={c.ink} style={styles.bentoValue}>
              {completedStagesCount}/{stages.length} tahap
            </AppText>
          </View>
          <View style={styles.bentoTile}>
            <AppText variant="labelSmall" color={c.muted}>
              ESTIMASI
            </AppText>
            <AppText variant="titleMedium" tabularNums color={c.ink} style={styles.bentoValue}>
              {roundedHours} jam
            </AppText>
          </View>
          <View style={styles.bentoTile}>
            <AppText variant="labelSmall" color={c.muted}>
              TENGGAT
            </AppText>
            <AppText variant="titleMedium" color={c.ink} style={styles.bentoValue} numberOfLines={1}>
              {formattedTargetDate}
            </AppText>
          </View>
          <View style={styles.bentoTile}>
            <AppText variant="labelSmall" color={c.muted}>
              DURASI AKTIF
            </AppText>
            <AppText variant="titleMedium" tabularNums color={c.ink} style={styles.bentoValue}>
              {activeDays} hari
            </AppText>
          </View>
        </View>

        <View style={styles.heroFooterRow}>
          <AppText variant="labelSmall" color={c.muted}>
            Dimulai {formattedStartDate}
          </AppText>
          <Pressable
            onPress={handleToggleTargetAchieved}
            accessibilityRole="button"
            style={({ pressed }) => [styles.achieveChip, pressed && styles.pressed]}
          >
            <AppText variant="labelSmall" color={c.mintInk} style={styles.pillText}>
              {target.status === 'COMPLETED' ? 'Aktifkan kembali' : 'Tandai tercapai'}
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* Direct Tasks Section */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <AppText accessibilityRole="header" variant="titleLarge" style={styles.sectionTitle}>
              Tugas langsung
            </AppText>
            <AppText variant="bodySmall" color={c.muted}>
              Tugas mandiri yang terkait langsung dengan target ini
            </AppText>
          </View>
          <Pressable
            onPress={() => router.push({ pathname: '/tasks/new', params: { target: targetId } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.addInlinePill, pressed && styles.pressed]}
          >
            <Plus size={14} color={c.ink} strokeWidth={2.5} />
            <AppText variant="labelSmall" color={c.ink} style={styles.pillText}>
              Tambah
            </AppText>
          </Pressable>
        </View>

        {directTasks.length === 0 ? (
          <View style={styles.quietEmptyBox}>
            <AppText variant="bodySmall" color={c.muted}>
              Belum ada tugas langsung. Gunakan tombol Tambah atau pecah lewat tahapan di bawah.
            </AppText>
          </View>
        ) : (
          <View style={styles.directList}>
            {directTasks.map((item) => {
              const done = item.status === 'COMPLETED';
              const cancelled = item.status === 'CANCELLED';
              return (
                <View key={item.id} style={[styles.directRow, (done || cancelled) && styles.directRowDim]}>
                  <SproutCheck
                    checked={done}
                    onPress={() => void handleToggleDirectTask(item)}
                    accessibilityLabel={(done || cancelled ? 'Buka kembali ' : 'Selesaikan ') + item.title}
                    size={22}
                  />
                  <Pressable
                    onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: item.id } })}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.directCopy, pressed && styles.pressed]}
                  >
                    <AppText
                      variant="bodyMedium"
                      color={done || cancelled ? c.muted : c.ink}
                      style={[styles.directTitle, (done || cancelled) && styles.strike]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </AppText>
                    <AppText variant="labelSmall" color={c.muted}>
                      {cancelled
                        ? 'Dibatalkan'
                        : done
                          ? 'Selesai'
                          : item.estimate
                            ? `Estimasi ${item.estimate} mnt`
                            : 'Ketuk untuk detail'}
                    </AppText>
                  </Pressable>
                  <ChevronRight size={16} color={c.muted} />
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Stages / Roadmap Section */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <AppText accessibilityRole="header" variant="titleLarge" style={styles.sectionTitle}>
              Peta tahapan
            </AppText>
            <AppText variant="bodySmall" color={c.muted}>
              {stages.length} tahap · susun langkah berurutan
            </AppText>
          </View>
        </View>

        {stages.length === 0 ? (
          <View style={styles.emptyStagesCard}>
            <AppText align="center" variant="titleMedium" color={c.ink} style={{ fontFamily: fontFamily.display }}>
              Belum Ada Tahapan
            </AppText>
            <AppText align="center" variant="bodySmall" color={c.muted}>
              {`Pecah target "${target.title}" menjadi beberapa fase berurutan agar langkah berikutnya selalu jelas.`}
            </AppText>
            <Button
              title="Buat Tahap Pertama"
              variant="filled"
              size="standard"
              onPress={() => {
                setEditingStage(undefined);
                setStageModalVisible(true);
              }}
              style={styles.emptyBtn}
            />
          </View>
        ) : (
          stages.map((stage, idx) => (
            <StageCard
              key={stage.id}
              stage={stage}
              stepNumber={idx + 1}
              isFirst={idx === 0}
              isLast={idx === stages.length - 1}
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
          ))
        )}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: c.paper,
  },
  pressed: {
    opacity: 0.78,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
  },
  menuHeaderBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    borderRadius: 16,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: c.card,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: c.line,
    padding: 18,
    gap: 14,
    overflow: 'hidden',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  heroAccentStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: c.gold,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    flexWrap: 'wrap',
  },
  categoryPill: {
    backgroundColor: c.lilac,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  pillText: {
    fontFamily: fontFamily.semibold,
  },
  heroCopy: {
    gap: 6,
  },
  heroTitle: {
    fontFamily: fontFamily.display,
  },
  heroDesc: {
    lineHeight: 21,
  },
  progressSection: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space[2],
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bentoStacked: {
    flexDirection: 'column',
  },
  bentoTile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: c.paper,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.line,
    padding: 12,
    gap: 2,
  },
  bentoValue: {
    fontFamily: fontFamily.semibold,
  },
  heroFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  achieveChip: {
    backgroundColor: c.mint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  sectionBlock: {
    gap: space[3],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  sectionTitle: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  addInlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: radius.pill,
  },
  quietEmptyBox: {
    backgroundColor: c.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.line,
    padding: 14,
  },
  directList: {
    gap: 8,
  },
  directRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56,
  },
  directRowDim: {
    opacity: 0.72,
  },
  directCopy: {
    flex: 1,
    gap: 2,
  },
  directTitle: {
    fontFamily: fontFamily.semibold,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  emptyStagesCard: {
    backgroundColor: c.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.line,
    padding: space[5],
    gap: space[2],
    alignItems: 'center',
  },
  emptyBtn: {
    marginTop: space[2],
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
  menuList: {
    gap: space[2],
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 18,
    padding: 12,
    minHeight: 60,
  },
  menuRowDanger: {
    borderColor: 'rgba(134, 80, 46, 0.22)',
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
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
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityChip: {
    flex: 1,
    minHeight: touchTarget.min,
    borderRadius: 14,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityChipActive: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
});
