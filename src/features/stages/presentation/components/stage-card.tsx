import React, { useState } from 'react';
import { router } from 'expo-router';
import { View, StyleSheet, Pressable, Alert, Text } from 'react-native';
import { Check, MoreHorizontal, Plus } from 'lucide-react-native';
import { space, radius, touchTarget } from '@/theme/tokens';
import { Button, AppBottomSheet, animateLayout } from '@/shared/ui';
import { hapticLight, hapticSelection } from '@/shared/utils/haptics';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import {
  type StageWithTasks,
  type TaskItemEntity,
  type TaskStatus,
} from '../../domain/entities/stage.entity';

export interface StageCardProps {
  stage: StageWithTasks;
  stepNumber?: number;
  isFirst: boolean;
  isLast: boolean;
  showConnectorBelow?: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEditStage: () => void;
  onDeleteStage: () => void;
  onAddTask: () => void;
  onEditTask: (task: TaskItemEntity) => void;
  onDeleteTask: (task: TaskItemEntity) => void;
  onToggleTaskStatus: (taskId: string, currentStatus: TaskStatus) => void;
}

function getStageSummaryLabel(stage: StageWithTasks): string {
  if (stage.totalTasks === 0) {
    return '0 tugas, belum aktif';
  }
  if (stage.status === 'COMPLETED') {
    return `${stage.completedTasks}/${stage.totalTasks} tugas, selesai`;
  }
  if (stage.status === 'IN_PROGRESS') {
    return `${stage.completedTasks}/${stage.totalTasks} tugas, berjalan`;
  }
  return `${stage.totalTasks} tugas, belum aktif`;
}

export const StageCard: React.FC<StageCardProps> = ({
  stage,
  stepNumber,
  isFirst,
  isLast,
  showConnectorBelow = true,
  onMoveUp,
  onMoveDown,
  onEditStage,
  onDeleteStage,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onToggleTaskStatus,
}) => {
  const [expanded, setExpanded] = useState(stage.status !== 'COMPLETED');
  const [stageMenu, setStageMenu] = useState(false);
  const [taskMenu, setTaskMenu] = useState<TaskItemEntity | null>(null);
  const complete = stage.status === 'COMPLETED';
  const summaryLabel = getStageSummaryLabel(stage);

  const formatTaskEstimate = (hours: number) => {
    if (!hours || hours <= 0) return 'Tanpa estimasi';
    if (hours < 1) return `${Math.round(hours * 60)} mnt`;
    return `${Math.round(hours * 10) / 10} jam`;
  };

  return (
    <View style={styles.timelineRow}>
      {/* Rel Timeline Kiri: Lencana Nomor + Garis Putus Vertikal */}
      <View style={styles.railCol}>
        <View style={[styles.stepBadgeLip, complete && styles.stepBadgeLipDone]}>
          <View style={[styles.stepBadgeFace, complete && styles.stepBadgeFaceDone]}>
            {complete ? (
              <Check size={16} color={botanical.citron} strokeWidth={3} />
            ) : (
              <Text style={styles.stepNumText}>{stepNumber ?? '•'}</Text>
            )}
          </View>
        </View>
        {showConnectorBelow ? <View style={styles.dashedConnector} /> : null}
      </View>

      {/* Kartu Tahapan Kanan */}
      <View style={styles.card}>
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              hapticSelection();
              animateLayout();
              setExpanded((prev) => !prev);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={`${stage.name}, ${summaryLabel}`}
            style={styles.heading}
          >
            <Text style={styles.stageTitle} numberOfLines={2}>
              {stage.name}
            </Text>
            <Text style={styles.stageSubtitle}>{summaryLabel}</Text>
          </Pressable>

          <Pressable
            onPress={() => setStageMenu(true)}
            accessibilityRole="button"
            accessibilityLabel={`Opsi tahapan ${stage.name}`}
            hitSlop={6}
            style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}
          >
            <MoreHorizontal size={18} color={botanical.ink} strokeWidth={2.2} />
          </Pressable>
        </View>

        {expanded ? (
          <View style={styles.content}>
            {stage.description ? (
              <Text style={styles.description}>{stage.description}</Text>
            ) : null}

            {stage.tasks.length > 0 ? (
              <View style={styles.taskList}>
                {stage.tasks.map((task) => {
                  const done = task.status === 'COMPLETED';
                  const cancelled = task.status === 'CANCELLED';

                  return (
                    <View
                      key={task.id}
                      style={[styles.taskRow, (done || cancelled) && styles.taskRowDim]}
                    >
                      <Pressable
                        onPress={() => {
                          hapticLight();
                          animateLayout();
                          onToggleTaskStatus(task.id, task.status);
                        }}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: done }}
                        accessibilityLabel={
                          (done || cancelled ? 'Buka kembali ' : 'Selesaikan ') + task.name
                        }
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.taskCheckbox,
                          done && styles.taskCheckboxDone,
                          pressed && styles.pressed,
                        ]}
                      >
                        {done ? <Check size={13} color={botanical.petrol} strokeWidth={3} /> : null}
                      </Pressable>

                      <Pressable
                        onPress={() =>
                          router.push({ pathname: '/tasks/[id]', params: { id: task.id } })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Buka rincian tugas ${task.name}`}
                        style={styles.taskText}
                      >
                        <Text
                          style={[styles.taskName, (done || cancelled) && styles.strike]}
                          numberOfLines={2}
                        >
                          {task.name}
                        </Text>
                        <Text style={styles.taskMeta} numberOfLines={1}>
                          {formatTaskEstimate(task.estimatedHours)} ·{' '}
                          {cancelled
                            ? 'Dibatalkan'
                            : done
                              ? 'Selesai'
                              : task.status === 'IN_PROGRESS'
                                ? 'Sedang dikerjakan'
                                : task.priority === 'URGENT'
                                  ? 'Mendesak'
                                  : task.priority === 'HIGH'
                                    ? 'Prioritas tinggi'
                                    : task.priority === 'LOW'
                                      ? 'Prioritas rendah'
                                      : 'Belum dimulai'}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setTaskMenu(task)}
                        accessibilityRole="button"
                        accessibilityLabel={`Opsi tugas ${task.name}`}
                        hitSlop={6}
                        style={({ pressed }) => [styles.taskMoreBtn, pressed && styles.pressed]}
                      >
                        <MoreHorizontal size={16} color={botanical.muted} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <Pressable
              onPress={onAddTask}
              accessibilityRole="button"
              accessibilityLabel={`Tambah tugas ke ${stage.name}`}
              style={({ pressed }) => [styles.addTaskPill, pressed && styles.pressed]}
            >
              <Plus size={15} color={botanical.petrol} strokeWidth={2.5} />
              <Text style={styles.addTaskText}>Tambah tugas</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <AppBottomSheet
        visible={stageMenu}
        onClose={() => setStageMenu(false)}
        title="Opsi tahapan"
        subtitle={stage.name}
      >
        <View style={styles.actions}>
          <Button
            title="Ubah tahapan"
            variant="tonal"
            onPress={() => {
              setStageMenu(false);
              onEditStage();
            }}
          />
          <Button
            title="Pindah ke atas"
            variant="outlined"
            disabled={isFirst}
            onPress={() => {
              setStageMenu(false);
              onMoveUp();
            }}
          />
          <Button
            title="Pindah ke bawah"
            variant="outlined"
            disabled={isLast}
            onPress={() => {
              setStageMenu(false);
              onMoveDown();
            }}
          />
          <Button
            title="Hapus tahapan"
            variant="danger"
            onPress={() => {
              setStageMenu(false);
              Alert.alert(
                'Hapus tahapan?',
                'Tahap ini, ' +
                  stage.totalTasks +
                  ' tugas, dan prioritas hariannya akan dihapus. Sesi fokus dan agenda tetap disimpan dengan tautan yang dilepas.',
                [
                  { text: 'Batal', style: 'cancel' },
                  { text: 'Hapus tahapan', style: 'destructive', onPress: onDeleteStage },
                ]
              );
            }}
          />
        </View>
      </AppBottomSheet>

      <AppBottomSheet
        visible={taskMenu !== null}
        onClose={() => setTaskMenu(null)}
        title="Opsi tugas"
        subtitle={taskMenu?.name}
      >
        <View style={styles.actions}>
          <Button
            title="Ubah tugas"
            variant="tonal"
            onPress={() => {
              if (taskMenu) {
                onEditTask(taskMenu);
                setTaskMenu(null);
              }
            }}
          />
          <Button
            title="Hapus tugas"
            variant="danger"
            onPress={() => {
              if (!taskMenu) return;
              const task = taskMenu;
              setTaskMenu(null);
              Alert.alert(
                'Hapus tugas?',
                task.name +
                  '\nPrioritas harian ikut dihapus. Sesi fokus dan agenda tetap disimpan dengan tautan yang dilepas.',
                [
                  { text: 'Batal', style: 'cancel' },
                  {
                    text: 'Hapus tugas',
                    style: 'destructive',
                    onPress: () => onDeleteTask(task),
                  },
                ]
              );
            }}
          />
        </View>
      </AppBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  railCol: {
    width: 38,
    alignItems: 'center',
  },
  stepBadgeLip: {
    width: 38,
    paddingBottom: 3,
    borderTopLeftRadius: 19,
    borderTopRightRadius: 19,
    borderBottomRightRadius: 19,
    borderBottomLeftRadius: 8,
    backgroundColor: botanical.citronEdge,
    marginTop: 6,
  },
  stepBadgeLipDone: {
    backgroundColor: botanical.petrolDeep,
  },
  stepBadgeFace: {
    width: 38,
    height: 36,
    borderTopLeftRadius: 19,
    borderTopRightRadius: 19,
    borderBottomRightRadius: 19,
    borderBottomLeftRadius: 7,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeFaceDone: {
    backgroundColor: botanical.petrol,
  },
  stepNumText: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 16,
    lineHeight: 20,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  dashedConnector: {
    flex: 1,
    width: 2,
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#C4BA9F',
    marginVertical: 4,
    minHeight: 24,
  },
  card: {
    flex: 1,
    marginBottom: 14,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  heading: {
    flex: 1,
    gap: 2,
  },
  stageTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 18,
    lineHeight: 22,
    color: botanical.ink,
    letterSpacing: -0.2,
  },
  stageSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  menuButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: botanical.ivorySand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    marginTop: 12,
    gap: 10,
  },
  description: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  taskList: {
    gap: 8,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivory,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  taskRowDim: {
    opacity: 0.7,
  },
  taskCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.8,
    borderColor: botanical.petrol,
    backgroundColor: botanical.ivoryCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCheckboxDone: {
    backgroundColor: botanical.citron,
    borderColor: botanical.petrol,
  },
  taskText: {
    flex: 1,
    gap: 1,
  },
  taskName: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.ink,
  },
  taskMeta: {
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.muted,
  },
  strike: {
    textDecorationLine: 'line-through',
    color: botanical.muted,
  },
  taskMoreBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTaskPill: {
    minHeight: touchTarget.min - 6,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1.5,
    borderColor: botanical.teal,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  addTaskText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.petrol,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.94 }],
  },
  actions: {
    gap: space[3],
  },
});
