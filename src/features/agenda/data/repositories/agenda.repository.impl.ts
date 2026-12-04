import { notifyTaskChanges } from '@/shared/data/task-changes';
import { writeTaskStatus } from '@/shared/data/task-status';
import { tasks, taskProfiles } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import { localDayBounds, localTimeToIso, parseInstant } from '@/shared/utils/local-date';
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

function mapToAgendaEntity(row: AgendaEvent): AgendaEventEntity {
  if (!row.isAllDay && parseInstant(row.endTime) <= parseInstant(row.startTime)) throw new Error('Agenda ' + row.id + ' memiliki rentang waktu lama yang tidak valid. Catatan asli tidak diubah.');
  const linked = row.taskId ? db.select().from(tasks).where(eq(tasks.id,row.taskId)).get() : null;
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

    // The calendar-date branch also includes offset-less legacy wall times and old all-day values.
    return rows.map(mapToAgendaEntity).filter(event => occursOnDate(event, dateStr)).sort((a, b) => Number(b.isAllDay) - Number(a.isAllDay) || a.startTime.localeCompare(b.startTime));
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
    return rows
      .filter(row => !row.taskId || ['TODO', 'IN_PROGRESS'].includes(db.select().from(tasks).where(eq(tasks.id, row.taskId)).get()?.status ?? 'CANCELLED'))
      .map(mapToAgendaEntity)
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

    const newRow = {
      id,
      targetId: input.targetId || null,
      projectId: null,
      taskId: null,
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

    await db.insert(agendaEvents).values(newRow);
    return mapToAgendaEntity(newRow);
  }

  async updateEvent(id: string, input: CreateAgendaInput): Promise<AgendaEventEntity> {
    input = validateAgenda(input);
    const now = new Date().toISOString();
    let updatedRow: AgendaEvent | null = null;

    db.transaction((tx) => {
      const existing = tx.select().from(agendaEvents).where(eq(agendaEvents.id, id)).get();
      if (!existing) throw new Error('Agenda tidak ditemukan.');

      const patch = {
        title: input.title.trim(),
        description: input.description?.trim() || null,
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
      updatedRow = { ...existing, ...patch };
    });

    if (!updatedRow) throw new Error('Agenda tidak ditemukan.');
    if ((updatedRow as AgendaEvent).taskId) notifyTaskChanges();
    return mapToAgendaEntity(updatedRow);
  }

  async toggleEventCompletion(id: string, isCompleted: boolean): Promise<void> {
    db.transaction(tx => {
      const event = tx.select().from(agendaEvents).where(eq(agendaEvents.id,id)).get();
      if (!event) throw new Error('Agenda tidak ditemukan.');
      if (event.taskId) writeTaskStatus(tx,event.taskId,isCompleted ? 'COMPLETED' : 'TODO',new Date().toISOString());
      else tx.update(agendaEvents).set({isCompleted:Number(isCompleted),updatedAt:new Date().toISOString()}).where(eq(agendaEvents.id,id)).run();
    });
  }

  async deleteEvent(id: string): Promise<void> {
    db.transaction(tx => {
      tx.delete(agendaEvents).where(eq(agendaEvents.id, id)).run();
    });
    notifyTaskChanges();
  }
}

export const agendaRepository = new AgendaRepositoryImpl();
