import { notifyTaskChanges } from '@/shared/data/task-changes';
import { normalizeTaskStatus, summarizeTasks, taskStatusFields } from '@/shared/domain/task-status';
import { writeTaskStatus } from '@/shared/data/task-status';
import { removeOrphanQuickTaskDetails } from '@/shared/data/quick-task-details';
import { categoryAssignmentStore } from '@/features/categories/data/category-assignment-store';
import { syncCalendarReminders } from '@/features/agenda/data/services/calendar-reminder.service';
import {
  clearRingingAlarmIfMatches,
  clearSilencedOccurrence,
  managedTaskRepository,
} from '@/features/task-manager/data/repositories/managed-task.repository';
import { eq, and, asc, desc, inArray } from 'drizzle-orm';
import { db } from '@/db/client';
import { stages, tasks, taskProfiles, agendaEvents } from '@/db/schema';
import type { StageRepository } from '../../domain/repositories/stage.repository';
import {
  type StageWithTasks,
  type StageEntity,
  type TaskItemEntity,
  type CreateStageInput,
  type UpdateStageInput,
  type CreateTaskInput,
  type UpdateTaskInput,
  type StageParentType,
  type TaskStatus,
  type TaskPriority,
  calculateStageStatus,
} from '../../domain/entities/stage.entity';

export class StageRepositoryImpl implements StageRepository {
  async getStagesWithTasks(parentType: StageParentType, parentId: string): Promise<StageWithTasks[]> {
    const stageRows = await db
      .select()
      .from(stages)
      .where(and(eq(stages.parentType, parentType), eq(stages.parentId, parentId)))
      .orderBy(asc(stages.sortOrder), asc(stages.createdAt));

    const stageIds = stageRows.map((s) => s.id);
    const allTasks: TaskItemEntity[] = [];

    if (stageIds.length > 0) {
      const taskRows = await db
        .select()
        .from(tasks)
        .where(inArray(tasks.stageId, stageIds))
        .orderBy(asc(tasks.sortOrder), asc(tasks.createdAt));

      for (const t of taskRows) {
        if (t.stageId && stageIds.includes(t.stageId)) {
          let normPriority: TaskPriority = 'MEDIUM';
          if (t.priority === 'LOW' || t.priority === 'HIGH' || t.priority === 'URGENT') {
            normPriority = t.priority;
          }

          const rawHours =
            t.estimatedHours != null && Number.isFinite(Number(t.estimatedHours))
              ? Number(t.estimatedHours)
              : (t.estimatedMinutes ?? 0) / 60;

          allTasks.push({
            id: t.id,
            stageId: t.stageId,
            name: t.name || t.title,
            description: t.description,
            priority: normPriority,
            estimatedHours: Math.round(rawHours * 10) / 10,
            status: normalizeTaskStatus(t.status),
            orderIndex: t.sortOrder || 0,
            createdAt: t.createdAt,
            updatedAt: t.updatedAt,
          });
        }
      }
    }

    return stageRows.map((s) => {
      const stageTasks = allTasks.filter((t) => t.stageId === s.id);
      const stageStatus = calculateStageStatus(stageTasks);
      const summary = summarizeTasks(stageTasks);

      return {
        id: s.id,
        parentType: s.parentType as StageParentType,
        parentId: s.parentId,
        name: s.name,
        description: s.description,
        sortOrder: s.sortOrder,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        tasks: stageTasks,
        status: stageStatus,
        totalTasks: summary.totalTasks,
        completedTasks: summary.completedTasks,
        totalEstimatedHours: summary.totalEstimatedHours,
      };
    });
  }

  async createStage(input: CreateStageInput): Promise<StageEntity> {
    if (input.parentType !== 'TARGET') throw new Error('Tahapan hanya dapat dibuat di dalam Target.');
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new Error('Nama tahapan wajib diisi.');
    }

    // Determine next sort order
    const existingStages = await db
      .select({ sortOrder: stages.sortOrder })
      .from(stages)
      .where(and(eq(stages.parentType, input.parentType), eq(stages.parentId, input.parentId)))
      .orderBy(desc(stages.sortOrder));

    const nextSort = existingStages.length > 0 ? (existingStages[0].sortOrder || 0) + 1 : 0;
    const now = new Date().toISOString();
    const id = `stg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    await db.insert(stages).values({
      id,
      parentType: input.parentType,
      parentId: input.parentId,
      targetId: input.parentId,
      projectId: null,
      name: cleanName,
      description: input.description?.trim() || null,
      sortOrder: nextSort,
      createdAt: now,
      updatedAt: now,
    });

    return {
      id,
      parentType: input.parentType,
      parentId: input.parentId,
      name: cleanName,
      description: input.description?.trim() || null,
      sortOrder: nextSort,
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateStage(id: string, input: UpdateStageInput): Promise<StageEntity> {
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new Error('Nama tahapan tidak boleh kosong.');
    }

    const now = new Date().toISOString();
    await db
      .update(stages)
      .set({
        name: cleanName,
        description: input.description?.trim() || null,
        updatedAt: now,
      })
      .where(eq(stages.id, id));

    const updated = await db.select().from(stages).where(eq(stages.id, id));
    if (updated.length === 0) throw new Error('Tahapan tidak ditemukan.');

    const s = updated[0];
    return {
      id: s.id,
      parentType: s.parentType as StageParentType,
      parentId: s.parentId,
      name: s.name,
      description: s.description,
      sortOrder: s.sortOrder,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  async deleteStage(id: string): Promise<void> {
    const taskIds: string[] = [];
    db.transaction(tx => {
      const stageTasks = tx.select({ id: tasks.id }).from(tasks).where(eq(tasks.stageId, id)).all();
      for (const t of stageTasks) {
        taskIds.push(t.id);
        const blocks = tx.select({ id: agendaEvents.id }).from(agendaEvents).where(eq(agendaEvents.taskId, t.id)).all();
        for (const b of blocks) categoryAssignmentStore.removeAgendaCategory(b.id, tx);
        tx.delete(agendaEvents).where(eq(agendaEvents.taskId, t.id)).run();
      }
      tx.delete(stages).where(eq(stages.id, id)).run();
      removeOrphanQuickTaskDetails(tx);
    });
    for (const taskId of taskIds) {
      clearRingingAlarmIfMatches(taskId);
      clearSilencedOccurrence(taskId);
    }
    notifyTaskChanges();
    await managedTaskRepository.syncAlarms();
    await syncCalendarReminders();
  }

  async reorderStage(id: string, direction: 'UP' | 'DOWN'): Promise<void> {
    db.transaction(tx => {
      const current = tx.select().from(stages).where(eq(stages.id, id)).all();
      if (current.length === 0) return;
      const target = current[0];

      const allInParent = tx
        .select()
        .from(stages)
        .where(and(eq(stages.parentType, target.parentType), eq(stages.parentId, target.parentId)))
        .orderBy(asc(stages.sortOrder), asc(stages.createdAt)).all();

      const currentIndex = allInParent.findIndex((s) => s.id === id);
      if (currentIndex === -1) return;

      const swapIndex = direction === 'UP' ? currentIndex - 1 : currentIndex + 1;
      if (swapIndex < 0 || swapIndex >= allInParent.length) return;

      // Normalisasi sortOrder secara sekuensial agar nilai duplikat tetap bisa ditukar.
      const reordered = [...allInParent];
      const [moved] = reordered.splice(currentIndex, 1);
      reordered.splice(swapIndex, 0, moved);
      reordered.forEach((item, index) => {
        if (item.sortOrder !== index) {
          tx.update(stages).set({ sortOrder: index }).where(eq(stages.id, item.id)).run();
        }
      });
    });
  }

  async createTask(input: CreateTaskInput): Promise<TaskItemEntity> {
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new Error('Nama tugas wajib diisi.');
    }

    const hours = Number(input.estimatedHours);
    if (isNaN(hours) || hours <= 0) {
      throw new Error('Estimasi waktu harus berupa angka lebih besar dari 0.');
    }

    // New tasks belong to the stage's Target; project rows are import compatibility only.
    const stageRow = await db.select().from(stages).where(eq(stages.id, input.stageId));
    if (stageRow.length === 0) {
      throw new Error('Tahapan tidak ditemukan.');
    }

    const stage = stageRow[0];
    if (stage.parentType !== 'TARGET') throw new Error('Tahapan lama harus dipindahkan ke Target sebelum menambah tugas.');
    const parentTargetId = stage.parentId;

    const now = new Date().toISOString();
    const id = `tsk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const status: TaskStatus = input.status || 'TODO';
    const priority: TaskPriority = input.priority || 'MEDIUM';

    db.transaction((tx) => {
      tx.insert(tasks)
        .values({
          id,
          stageId: input.stageId,
          targetId: parentTargetId,
          projectId: null,
          title: cleanName,
          name: cleanName,
          description: input.description?.trim() || null,
          priority,
          ...taskStatusFields(status, now),
          estimatedHours: hours,
          estimatedMinutes: Math.round(hours * 60),
          sortOrder: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      tx.insert(taskProfiles)
        .values({ id, planningState: 'READY', estimateKnown: 1 })
        .onConflictDoUpdate({ target: taskProfiles.id, set: { estimateKnown: 1 } })
        .run();
    });

    return {
      id,
      stageId: input.stageId,
      name: cleanName,
      description: input.description?.trim() || null,
      priority,
      estimatedHours: hours,
      status,
      orderIndex: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateTask(id: string, input: UpdateTaskInput): Promise<TaskItemEntity> {
    const existing = await db.select().from(tasks).where(eq(tasks.id, id));
    if (existing.length === 0) throw new Error('Tugas tidak ditemukan.');

    const updates: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    if (input.name !== undefined) {
      const cleanName = input.name.trim();
      if (!cleanName) throw new Error('Nama tugas tidak boleh kosong.');
      updates.name = cleanName;
      updates.title = cleanName;
    }

    if (input.description !== undefined) {
      updates.description = input.description?.trim() || null;
    }

    if (input.priority !== undefined) {
      updates.priority = input.priority;
    }

    if (input.estimatedHours !== undefined) {
      const hours = Number(input.estimatedHours);
      if (isNaN(hours) || hours <= 0) {
        throw new Error('Estimasi waktu harus berupa angka lebih besar dari 0.');
      }
      updates.estimatedHours = hours;
      updates.estimatedMinutes = Math.round(hours * 60);
    }

    db.transaction(tx => {
      tx.update(tasks).set(updates).where(eq(tasks.id, id)).run();
      if (updates.title) {
        tx.update(agendaEvents).set({ title: updates.title, updatedAt: updates.updatedAt }).where(eq(agendaEvents.taskId, id)).run();
      }
      if (input.estimatedHours !== undefined) {
        tx.insert(taskProfiles)
          .values({ id, planningState: 'READY', estimateKnown: 1 })
          .onConflictDoUpdate({ target: taskProfiles.id, set: { estimateKnown: 1 } })
          .run();
      }
      if (input.status !== undefined) writeTaskStatus(tx, id, input.status, updates.updatedAt);
    });

    if (input.status === 'COMPLETED' || input.status === 'CANCELLED') {
      clearRingingAlarmIfMatches(id);
    }
    if (input.status !== undefined) {
      await managedTaskRepository.syncAlarms();
      await syncCalendarReminders();
    }

    const updated = await db.select().from(tasks).where(eq(tasks.id, id));
    const res = updated[0];
    const resolvedHours =
      res.estimatedHours != null && Number.isFinite(Number(res.estimatedHours))
        ? Math.round(Number(res.estimatedHours) * 10) / 10
        : Math.round(((res.estimatedMinutes ?? 0) / 60) * 10) / 10;

    return {
      id: res.id,
      stageId: res.stageId || '',
      name: res.name || res.title,
      description: res.description,
      priority: (res.priority as TaskPriority) || 'MEDIUM',
      estimatedHours: resolvedHours,
      status: normalizeTaskStatus(res.status),
      orderIndex: res.sortOrder || 0,
      createdAt: res.createdAt,
      updatedAt: res.updatedAt,
    };
  }

  async deleteTask(id: string): Promise<void> {
    db.transaction(tx => {
      const blocks = tx.select({ id: agendaEvents.id }).from(agendaEvents).where(eq(agendaEvents.taskId, id)).all();
      for (const b of blocks) categoryAssignmentStore.removeAgendaCategory(b.id, tx);
      tx.delete(agendaEvents).where(eq(agendaEvents.taskId, id)).run();
      tx.delete(tasks).where(eq(tasks.id, id)).run();
      removeOrphanQuickTaskDetails(tx);
    });
    clearRingingAlarmIfMatches(id);
    clearSilencedOccurrence(id);
    notifyTaskChanges();
    await managedTaskRepository.syncAlarms();
    await syncCalendarReminders();
  }

  async setTaskStatus(id: string, status: TaskStatus): Promise<TaskItemEntity> {
    return this.updateTask(id, { status });
  }
}

export const stageRepository = new StageRepositoryImpl();
