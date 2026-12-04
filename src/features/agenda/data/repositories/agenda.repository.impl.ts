import { notifyTaskChanges } from '@/shared/data/task-changes';
import { writeTaskStatus } from '@/shared/data/task-status';
import { tasks, taskProfiles } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import {
  formatLocalDate,
  isDateOnly,
  localDayBounds,
  localTimeToIso,
  parseInstant,
} from '@/shared/utils/local-date';
import {
  FOLLOW_DEFAULT_ALARM_TRACK_ID,
  FOLLOW_DEFAULT_ALARM_TRACK_NAME,
} from '@/features/task-manager/domain/alarm-sound';
import { requestClearRingingAlarm } from '@/shared/data/reminder-sync-bus';
import { categoryAssignmentStore } from '@/features/categories/data/category-assignment-store';
import { allDayDates, occursOnDate, validateAgenda } from '../../domain/agenda-time';
import { db } from '@/db/client';
import { agendaEvents, type AgendaEvent } from '@/db/schema';
import type {
  AgendaEventEntity,
  CreateAgendaInput,
} from '../../domain/entities/agenda.entity';
import type { AgendaRepository } from '../../domain/repositories/agenda.repository';

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function deriveTaskFieldsFromAgenda(source: {
  startTime: string;
  endTime: string;
  isAllDay: boolean;
  eventType?: string | null;
}) {
  const dueDate =
    source.isAllDay && isDateOnly(source.startTime)
      ? source.startTime
      : formatLocalDate(parseInstant(source.startTime));

  let estimatedMinutes = 0;
  let estimateKnown = 0;
  if (!source.isAllDay) {
    const rawMinutes = Math.round(
      (parseInstant(source.endTime).getTime() - parseInstant(source.startTime).getTime()) / 60_000
    );
    if (Number.isFinite(rawMinutes) && rawMinutes >= 1) {
      estimatedMinutes = Math.min(1440, rawMinutes);
      estimateKnown = 1;
    }
  }

  const categoryType =
    source.eventType === 'LEARNING'
      ? 'COLLEGE'
      : source.eventType === 'PERSONAL'
        ? 'PERSONAL'
        : 'WORK';

  return { dueDate, estimatedMinutes, estimateKnown, categoryType };
}

function insertLinkedTask(
  tx: Pick<typeof db, 'insert'>,
  source: {
    title: string;
    description?: string | null;
    targetId?: string | null;
    startTime: string;
    endTime: string;
    isAllDay: boolean;
    eventType?: string | null;
    isCompleted: boolean;
    now: string;
  }
): string {
  const taskId = generateId();
  const trimmedTitle = source.title.trim();
  const { dueDate, estimatedMinutes, estimateKnown, categoryType } =
    deriveTaskFieldsFromAgenda(source);

  tx.insert(tasks)
    .values({
      id: taskId,
      title: trimmedTitle,
      name: trimmedTitle,
      description: source.description?.trim() || null,
      targetId: source.targetId || null,
      priority: 'MEDIUM',
      status: source.isCompleted ? 'COMPLETED' : 'TODO',
      estimatedMinutes,
      estimatedHours: estimatedMinutes / 60,
      dueDate,
      isCompleted: source.isCompleted ? 1 : 0,
      completedAt: source.isCompleted ? source.now : null,
      createdAt: source.now,
      updatedAt: source.now,
    })
    .run();

  tx.insert(taskProfiles)
    .values({
      id: taskId,
      planningState: 'READY',
      nextAction: null,
      estimateKnown,
      categoryType,
      deadlineTime: null,
      executionDate: null,
      executionTime: null,
      alertMode: 'NONE',
      alarmTrackId: FOLLOW_DEFAULT_ALARM_TRACK_ID,
      alarmTrackName: FOLLOW_DEFAULT_ALARM_TRACK_NAME,
      alarmTrackUri: null,
      snoozeMinutes: 5,
      snoozedUntilIso: null,
      lastAlarmFiredKey: null,
    })
    .run();

  return taskId;
}

function mapToAgendaEntity(
  row: AgendaEvent,
  agendaCategoryMap?: Record<string, string>,
  categoryNames?: Map<string, string>
): AgendaEventEntity {
  if (!row.isAllDay && parseInstant(row.endTime) <= parseInstant(row.startTime)) throw new Error('Agenda ' + row.id + ' memiliki rentang waktu lama yang tidak valid. Catatan asli tidak diubah.');
  const linked = row.taskId ? db.select().from(tasks).where(eq(tasks.id,row.taskId)).get() : null;
  const assignments = agendaCategoryMap ?? categoryAssignmentStore.readAll().agenda;
  const names = categoryNames ?? categoryAssignmentStore.getCategoryNameMap();
  const rawCategoryId = assignments[row.id] ?? null;
  const resolvedCategoryName = rawCategoryId ? (names.get(rawCategoryId) ?? null) : null;
  return {
    id: row.id,
    targetId: row.targetId,
    projectId: row.projectId,
    taskId: row.taskId,
    title: linked?.title ?? row.title,
    description: row.description,
    startTime: row.isAllDay ? allDayDates(row.startTime, row.endTime).start : parseInstant(row.startTime).toISOString(),
    endTime: row.isAllDay ? allDayDates(row.startTime, row.endTime).end : parseInstant(row.endTime).toISOString(),
    isAllDay: row.isAllDay === 1,
    eventType: row.eventType as AgendaEventEntity['eventType'],
    categoryId: resolvedCategoryName ? rawCategoryId : null,
    categoryName: resolvedCategoryName,
    location: row.location,
    reminderMinutes: row.isAllDay ? null : row.reminderMinutes,
    isCompleted: linked ? ['COMPLETED','DONE'].includes(linked.status) : row.isCompleted === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class AgendaRepositoryImpl implements AgendaRepository {
  async getEventsForDate(dateStr: string): Promise<AgendaEventEntity[]> {
    const { start, end } = localDayBounds(dateStr);
    // shortcut: mixed legacy timestamps require computed predicates; index normalization needs an explicit timezone migration.

    const rows = await db
      .select()
      .from(agendaEvents)
      .where(
        sql`(julianday(${agendaEvents.startTime}) < julianday(${end.toISOString()}) AND julianday(${agendaEvents.endTime}) > julianday(${start.toISOString()}))
          OR (substr(${agendaEvents.startTime},1,10) <= ${dateStr} AND substr(${agendaEvents.endTime},1,10) >= ${dateStr})`
      );

    const agendaCategoryMap = categoryAssignmentStore.readAll().agenda;
    const categoryNames = categoryAssignmentStore.getCategoryNameMap();

    // The calendar-date branch also includes offset-less legacy wall times and old all-day values.
    return rows.map((row) => mapToAgendaEntity(row, agendaCategoryMap, categoryNames)).filter(event => occursOnDate(event, dateStr)).sort((a, b) => Number(b.isAllDay) - Number(a.isAllDay) || a.startTime.localeCompare(b.startTime));
  }

  async getEventById(id: string): Promise<AgendaEventEntity | null> {
    const row = db.select().from(agendaEvents).where(eq(agendaEvents.id, id)).get();
    return row ? mapToAgendaEntity(row) : null;
  }

  async getReminderEvents(): Promise<AgendaEventEntity[]> {
    const rows = await db.select().from(agendaEvents).where(sql`${agendaEvents.isCompleted} = 0 AND ${agendaEvents.isAllDay} = 0 AND ${agendaEvents.reminderMinutes} IS NOT NULL`);
    const activeAlarmMsByTask = new Map<string, number>();
    for (const profile of db.select().from(taskProfiles).all()) {
      if (profile.alertMode !== 'ALARM' && profile.alertMode !== 'BOTH') continue;
      if (profile.snoozedUntilIso) {
        const ms = Date.parse(profile.snoozedUntilIso);
        if (Number.isFinite(ms)) activeAlarmMsByTask.set(profile.id, ms);
      } else if (profile.executionDate && profile.executionTime) {
        const ms = Date.parse(localTimeToIso(profile.executionDate, profile.executionTime));
        if (Number.isFinite(ms)) activeAlarmMsByTask.set(profile.id, ms);
      }
    }
    const agendaCategoryMap = categoryAssignmentStore.readAll().agenda;
    const categoryNames = categoryAssignmentStore.getCategoryNameMap();
    return rows
      .filter(row => !row.taskId || ['TODO', 'IN_PROGRESS'].includes(db.select().from(tasks).where(eq(tasks.id, row.taskId)).get()?.status ?? 'CANCELLED'))
      .map((row) => mapToAgendaEntity(row, agendaCategoryMap, categoryNames))
      .filter(item => {
        if (item.isCompleted) return false;
        if (item.taskId && item.reminderMinutes !== null) {
          const alarmMs = activeAlarmMsByTask.get(item.taskId);
          if (alarmMs !== undefined) {
            try {
              const reminderMs = parseInstant(item.startTime).getTime() - item.reminderMinutes * 60_000;
              if (Math.abs(reminderMs - alarmMs) < 60_000) return false;
            } catch { /* Pertahankan jika waktu tidak dapat diparsing. */ }
          }
        }
        return true;
      });
  }

  async createEvent(input: CreateAgendaInput): Promise<AgendaEventEntity> {
    input = validateAgenda(input);
    const id = generateId();
    const now = new Date().toISOString();
    let newRow: AgendaEvent | null = null;
    let createdTaskId: string | null = null;

    db.transaction((tx) => {
      if (input.alsoCreateTask) {
        createdTaskId = insertLinkedTask(tx, {
          title: input.title,
          description: input.description,
          targetId: input.targetId || null,
          startTime: input.startTime,
          endTime: input.endTime,
          isAllDay: Boolean(input.isAllDay),
          eventType: input.eventType || 'WORK',
          isCompleted: false,
          now,
        });
      }

      const row: AgendaEvent = {
        id,
        targetId: input.targetId || null,
        projectId: null,
        taskId: createdTaskId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        startTime: input.startTime,
        endTime: input.endTime,
        isAllDay: input.isAllDay ? 1 : 0,
        eventType: input.eventType || 'WORK',
        location: input.location?.trim() || null,
        reminderMinutes: input.reminderMinutes === undefined ? 10 : input.reminderMinutes,
        isCompleted: 0,
        createdAt: now,
        updatedAt: now,
      };

      tx.insert(agendaEvents).values(row).run();
      if (input.categoryId !== undefined) {
        categoryAssignmentStore.setAgendaCategory(id, input.categoryId, tx);
        if (createdTaskId) {
          categoryAssignmentStore.setTaskCategory(createdTaskId, input.categoryId, tx);
        }
      }
      newRow = row;
    });

    if (createdTaskId) notifyTaskChanges();
    return mapToAgendaEntity(newRow!);
  }

  async updateEvent(id: string, input: CreateAgendaInput): Promise<AgendaEventEntity> {
    input = validateAgenda(input);
    const now = new Date().toISOString();
    let updatedRow: AgendaEvent | null = null;

    db.transaction((tx) => {
      const existing = tx.select().from(agendaEvents).where(eq(agendaEvents.id, id)).get();
      if (!existing) throw new Error('Agenda tidak ditemukan.');

      let nextTaskId = existing.taskId;
      const trimmedTitle = input.title.trim();
      const trimmedDescription = input.description?.trim() || null;

      if (!nextTaskId && input.alsoCreateTask) {
        nextTaskId = insertLinkedTask(tx, {
          title: trimmedTitle,
          description: trimmedDescription,
          targetId: existing.targetId,
          startTime: input.startTime,
          endTime: input.endTime,
          isAllDay: Boolean(input.isAllDay),
          eventType: input.eventType || existing.eventType || 'WORK',
          isCompleted: existing.isCompleted === 1,
          now,
        });
      } else if (nextTaskId) {
        const linkedTask = tx.select().from(tasks).where(eq(tasks.id, nextTaskId)).get();
        if (linkedTask) {
          tx.update(tasks)
            .set({
              title: trimmedTitle,
              name: trimmedTitle,
              updatedAt: now,
            })
            .where(eq(tasks.id, nextTaskId))
            .run();
          tx.update(agendaEvents)
            .set({ title: trimmedTitle, updatedAt: now })
            .where(eq(agendaEvents.taskId, nextTaskId))
            .run();
        }
      }

      const patch = {
        taskId: nextTaskId,
        title: trimmedTitle,
        description: trimmedDescription,
        startTime: input.startTime,
        endTime: input.endTime,
        isAllDay: input.isAllDay ? 1 : 0,
        eventType: input.eventType || existing.eventType || 'WORK',
        location: input.location?.trim() || null,
        reminderMinutes: input.isAllDay
          ? null
          : input.reminderMinutes === undefined
            ? existing.reminderMinutes
            : input.reminderMinutes,
        updatedAt: now,
      };

      tx.update(agendaEvents).set(patch).where(eq(agendaEvents.id, id)).run();
      if (input.categoryId !== undefined) {
        categoryAssignmentStore.setAgendaCategory(id, input.categoryId, tx);
        if (nextTaskId) {
          categoryAssignmentStore.setTaskCategory(nextTaskId, input.categoryId, tx);
        }
      }
      updatedRow = { ...existing, ...patch };
    });

    if (!updatedRow) throw new Error('Agenda tidak ditemukan.');
    if ((updatedRow as AgendaEvent).taskId) notifyTaskChanges();
    return mapToAgendaEntity(updatedRow);
  }

  async linkEventToTask(id: string): Promise<AgendaEventEntity> {
    const now = new Date().toISOString();
    let updatedRow: AgendaEvent | null = null;
    let createdNewTask = false;

    db.transaction((tx) => {
      const existing = tx.select().from(agendaEvents).where(eq(agendaEvents.id, id)).get();
      if (!existing) throw new Error('Agenda tidak ditemukan.');

      if (existing.taskId) {
        const linkedTask = tx.select().from(tasks).where(eq(tasks.id, existing.taskId)).get();
        if (linkedTask) {
          updatedRow = existing;
          return;
        }
      }

      const newTaskId = insertLinkedTask(tx, {
        title: existing.title,
        description: existing.description,
        targetId: existing.targetId,
        startTime: existing.startTime,
        endTime: existing.endTime,
        isAllDay: existing.isAllDay === 1,
        eventType: existing.eventType,
        isCompleted: existing.isCompleted === 1,
        now,
      });

      tx.update(agendaEvents)
        .set({ taskId: newTaskId, updatedAt: now })
        .where(eq(agendaEvents.id, id))
        .run();

      const existingCategoryId = categoryAssignmentStore.readAll(tx).agenda[id] ?? null;
      if (existingCategoryId) {
        categoryAssignmentStore.setTaskCategory(newTaskId, existingCategoryId, tx);
      }

      updatedRow = { ...existing, taskId: newTaskId, updatedAt: now };
      createdNewTask = true;
    });

    if (!updatedRow) throw new Error('Agenda tidak ditemukan.');
    if (createdNewTask) notifyTaskChanges();
    return mapToAgendaEntity(updatedRow);
  }

  async toggleEventCompletion(id: string, isCompleted: boolean): Promise<void> {
    let linkedTaskId: string | null = null;
    db.transaction(tx => {
      const event = tx.select().from(agendaEvents).where(eq(agendaEvents.id,id)).get();
      if (!event) throw new Error('Agenda tidak ditemukan.');
      linkedTaskId = event.taskId;
      if (event.taskId) writeTaskStatus(tx,event.taskId,isCompleted ? 'COMPLETED' : 'TODO',new Date().toISOString());
      else tx.update(agendaEvents).set({isCompleted:Number(isCompleted),updatedAt:new Date().toISOString()}).where(eq(agendaEvents.id,id)).run();
    });
    if (isCompleted && linkedTaskId) {
      requestClearRingingAlarm(linkedTaskId);
    }
  }

  async deleteEvent(id: string): Promise<void> {
    db.transaction(tx => {
      tx.delete(agendaEvents).where(eq(agendaEvents.id, id)).run();
      categoryAssignmentStore.removeAgendaCategory(id, tx);
    });
    notifyTaskChanges();
  }
}

export const agendaRepository = new AgendaRepositoryImpl();
