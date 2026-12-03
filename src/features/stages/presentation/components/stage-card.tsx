import React, { useState } from 'react';
import { router } from 'expo-router';
import { View, StyleSheet, Pressable, Alert } from 'react-native';
import { Check, ChevronDown, ChevronUp, MoreHorizontal, Plus } from 'lucide-react-native';
import { todayColors as c } from '@/theme/today';
import { colors } from '@/theme/colors';
import { fontFamily, space, radius, typography, touchTarget } from '@/theme/tokens';
import { AppText, Button, AppBottomSheet, SproutCheck } from '@/shared/ui';
import {
  type StageWithTasks,
  type TaskItemEntity,
  type TaskStatus,
  getStageStatusLabel,
} from '../../domain/entities/stage.entity';

const s = colors.sprout;

export interface StageCardProps {
  stage: StageWithTasks;
  stepNumber?: number;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEditStage: () => void;
  onDeleteStage: () => void;
  onAddTask: () => void;
  onEditTask: (task: TaskItemEntity) => void;
  onDeleteTask: (task: TaskItemEntity) => void;
  onToggleTaskStatus: (taskId: string, currentStatus: TaskStatus) => void;
}

export const StageCard: React.FC<StageCardProps> = ({
  stage,
  stepNumber,
  isFirst,
  isLast,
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

  const formatTaskEstimate = (hours: number) => {
    if (!hours || hours <= 0) return 'Tanpa estimasi';
    if (hours < 1) return `${Math.round(hours * 60)} mnt`;
    return `${Math.round(hours * 10) / 10} jam`;
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable
          onPress={() => setExpanded(!expanded)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={stage.name + ', ' + getStageStatusLabel(stage.status)}
          style={styles.heading}
        >
          <View style={[styles.step, complete && styles.completedStep]}>
            {complete ? (
              <Check size={17} color={colors.surfaceContainerLowest} strokeWidth={3} />
            ) : (
              <AppText style={styles.stepNumText} tabularNums>
                {stepNumber || '•'}
              </AppText>
            )}
          </View>
          <View style={styles.headingText}>
            <AppText style={styles.stageTitle}>{stage.name}</AppText>
            <AppText style={styles.stageSubtitle}>
              {getStageStatusLabel(stage.status)}, {stage.completedTasks}/{stage.totalTasks} tugas
            </AppText>
          </View>
          {expanded ? (
            <ChevronUp size={18} color={s.forest} />
          ) : (
            <ChevronDown size={18} color={s.forest} />
          )}
        </Pressable>

        <Pressable
          onPress={() => setStageMenu(true)}
          accessibilityRole="button"
          accessibilityLabel={'Opsi tahapan ' + stage.name}
          style={styles.menuButton}
        >
          <MoreHorizontal size={20} color={s.inkMuted} />
        </Pressable>
      </View>

      {expanded && (
        <View style={styles.content}>
          {stage.description && (
            <AppText style={styles.description}>{stage.description}</AppText>
          )}

          {stage.tasks.map((task) => {
            const done = task.status === 'COMPLETED';
            const cancelled = task.status === 'CANCELLED';

            return (
              <View key={task.id} style={styles.taskRow}>
                <SproutCheck
                  checked={done}
                  onPress={() => onToggleTaskStatus(task.id, task.status)}
                  accessibilityLabel={
                    (done || cancelled ? 'Buka kembali ' : 'Selesaikan ') + task.name
                  }
                  size={26}
                />

                <Pressable
                  onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: task.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={'Buka rincian tugas ' + task.name}
                  style={styles.taskText}
                >
                  <AppText style={[styles.taskName, (done || cancelled) && styles.strike]}>
                    {task.name}
                  </AppText>
                  {task.description && (
                    <AppText style={styles.taskDesc} numberOfLines={2}>
                      {task.description}
                    </AppText>
                  )}
                  <AppText style={styles.taskMeta}>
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
                  </AppText>
                </Pressable>

                <Pressable
                  onPress={() => setTaskMenu(task)}
                  accessibilityRole="button"
                  accessibilityLabel={'Opsi tugas ' + task.name}
                  style={styles.menuButton}
                >
                  <MoreHorizontal size={18} color={s.inkMuted} />
                </Pressable>
              </View>
            );
          })}

          {stage.tasks.length === 0 && (
            <AppText style={styles.description}>
              Tambahkan langkah kecil untuk memulai tahap ini.
            </AppText>
          )}

          <Pressable
            onPress={onAddTask}
            accessibilityRole="button"
            style={styles.addTaskPill}
          >
            <Plus size={15} color={s.forest} strokeWidth={2.6} />
            <AppText style={styles.addTaskText}>Tambah tugas</AppText>
          </Pressable>
        </View>
      )}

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
                  { text: 'Hapus tugas', style: 'destructive', onPress: () => onDeleteTask(task) },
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
  card: {
    marginBottom: space[2],
    backgroundColor: c.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.line,
    padding: 14,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  heading: {
    flex: 1,
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  headingText: {
    flex: 1,
    gap: 2,
  },
  step: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.goldSoft,
  },
  completedStep: {
    backgroundColor: c.mintInk,
  },
  stepNumText: {
    fontFamily: fontFamily.bold,
    fontSize: typography.bodyMedium.fontSize,
    color: c.goldInk,
  },
  stageTitle: {
    fontFamily: fontFamily.display,
    fontSize: typography.titleMedium.fontSize,
    color: c.ink,
  },
  stageSubtitle: {
    fontFamily: fontFamily.medium,
    fontSize: typography.labelMedium.fontSize,
    color: c.muted,
  },
  menuButton: {
    width: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    marginTop: space[3],
    borderTopWidth: 1,
    borderTopColor: c.line,
    paddingTop: space[3],
    gap: space[2],
  },
  description: {
    fontFamily: fontFamily.regular,
    fontSize: typography.labelMedium.fontSize,
    color: c.muted,
    marginBottom: space[1],
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    backgroundColor: c.paper,
    borderRadius: 16,
    paddingHorizontal: space[3],
    paddingVertical: space[3],
    borderWidth: 1,
    borderColor: c.line,
  },
  taskText: {
    flex: 1,
    gap: space[0.5],
  },
  taskName: {
    fontFamily: fontFamily.bold,
    fontSize: typography.bodyMedium.fontSize,
    color: s.ink,
  },
  taskDesc: {
    fontFamily: fontFamily.regular,
    fontSize: typography.labelMedium.fontSize,
    color: s.inkMuted,
  },
  taskMeta: {
    fontFamily: fontFamily.medium,
    fontSize: typography.labelMedium.fontSize,
    color: s.inkMuted,
  },
  strike: {
    textDecorationLine: 'line-through',
    color: s.inkMuted,
  },
  addTaskPill: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1],
    backgroundColor: s.leafSoft,
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderRadius: radius.pill,
    marginTop: space[1],
  },
  addTaskText: {
    fontFamily: fontFamily.bold,
    fontSize: typography.labelMedium.fontSize,
    color: s.forest,
  },
  actions: {
    gap: space[3],
  },
});
