import { eq, and, asc } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  weeklySchedules,
  weeklyScheduleLogs,
  type WeeklySchedule,
  type WeeklyScheduleLog,
} from '@/db/schema';
import { localTimeToIso } from '@/shared/utils/local-date';
import { categoryAssignmentStore } from '@/features/categories/data/category-assignment-store';
import type {
  WeeklyScheduleEntity,
  CreateWeeklyScheduleInput,
  UpdateWeeklyScheduleInput,
  ProjectedWeeklyOccurrence,
} from '../../domain/entities/weekly-schedule.entity';
import { getDayOfWeekFromDate, validateWeeklySchedule } from '../../domain/entities/weekly-schedule.entity';
import type { WeeklyScheduleRepository } from '../../domain/repositories/weekly-schedule.repository';
import { projectWeeklyReminders } from '../../domain/weekly-reminders';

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

function mapToEntity(
  row: WeeklySchedule,
  weeklyCategoryMap?: Record<string, string>,
  categoryNames?: Map<string, string>
): WeeklyScheduleEntity {
  const assignments = weeklyCategoryMap ?? categoryAssignmentStore.readAll().weekly;
  const names = categoryNames ?? categoryAssignmentStore.getCategoryNameMap();
  const rawCategoryId = assignments[row.id] ?? null;
  const resolvedCategoryName = rawCategoryId ? (names.get(rawCategoryId) ?? null) : null;
  return {
    id: row.id,
    dayOfWeek: row.dayOfWeek,
    title: row.title,
    startTime: row.startTime,
    endTime: row.endTime,
    scheduleType: row.scheduleType as WeeklyScheduleEntity['scheduleType'],
    categoryId: resolvedCategoryName ? rawCategoryId : null,
    categoryName: resolvedCategoryName,
    location: row.location,
    notes: row.notes,
    reminderMinutes: row.reminderMinutes,
    isActive: row.isActive === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class WeeklyScheduleRepositoryImpl implements WeeklyScheduleRepository {
  async getReminderEvents(now = new Date()) {
    const weeklyMap = categoryAssignmentStore.readAll().weekly;
    const names = categoryAssignmentStore.getCategoryNameMap();
    const schedules = db
      .select()
      .from(weeklySchedules)
      .where(eq(weeklySchedules.isActive, 1))
      .all()
      .map((row) => mapToEntity(row, weeklyMap, names));
    const logs = db.select().from(weeklyScheduleLogs).all();
    return projectWeeklyReminders(schedules, logs, now);
  }

  async getAllWeeklySchedules(): Promise<WeeklyScheduleEntity[]> {
    const rows = await db
      .select()
      .from(weeklySchedules)
      .orderBy(asc(weeklySchedules.dayOfWeek), asc(weeklySchedules.startTime));
    const weeklyMap = categoryAssignmentStore.readAll().weekly;
    const names = categoryAssignmentStore.getCategoryNameMap();
    return rows.map((row) => mapToEntity(row, weeklyMap, names));
  }

  async getWeeklySchedulesByDay(dayOfWeek: number): Promise<WeeklyScheduleEntity[]> {
    const rows = await db
      .select()
      .from(weeklySchedules)
      .where(eq(weeklySchedules.dayOfWeek, dayOfWeek))
      .orderBy(asc(weeklySchedules.startTime));
    const weeklyMap = categoryAssignmentStore.readAll().weekly;
    const names = categoryAssignmentStore.getCategoryNameMap();
    return rows.map((row) => mapToEntity(row, weeklyMap, names));
  }

  async getScheduleById(id: string): Promise<WeeklyScheduleEntity | null> {
    const rows = await db
      .select()
      .from(weeklySchedules)
      .where(eq(weeklySchedules.id, id))
      .limit(1);
    return rows.length > 0 ? mapToEntity(rows[0]) : null;
  }

  async createWeeklySchedule(input: CreateWeeklyScheduleInput): Promise<WeeklyScheduleEntity> {
    return (await this.createWeeklySchedulesForDays([input.dayOfWeek], input))[0];
  }

  async createWeeklySchedulesForDays(
    days: number[], input: Omit<CreateWeeklyScheduleInput, 'dayOfWeek'>
  ): Promise<WeeklyScheduleEntity[]> {
    if (!days.length || new Set(days).size !== days.length) throw new Error('Pilih hari yang berbeda untuk jadwal.');
    const now = new Date().toISOString();
    const rows = days.map(dayOfWeek => {
      validateWeeklySchedule({ ...input, dayOfWeek });
      return {
        id: generateId(),
        dayOfWeek,
        title: input.title.trim(),
        startTime: input.startTime,
        endTime: input.endTime,
        scheduleType: input.scheduleType || 'COLLEGE',
        location: input.location?.trim() || null,
        notes: input.notes?.trim() || null,
        reminderMinutes: input.reminderMinutes === undefined ? 15 : input.reminderMinutes,
        isActive: input.isActive === false ? 0 : 1,
        createdAt: now,
        updatedAt: now,
      };
    });
    db.transaction(tx => {
      tx.insert(weeklySchedules).values(rows).run();
      if (input.categoryId !== undefined) {
        categoryAssignmentStore.setWeeklyCategoriesBatch(
          rows.map((r) => ({ scheduleId: r.id, categoryId: input.categoryId ?? null })),
          tx
        );
      }
    });
    const weeklyMap = categoryAssignmentStore.readAll().weekly;
    const names = categoryAssignmentStore.getCategoryNameMap();
    return rows.map((row) => mapToEntity(row, weeklyMap, names));
  }

  async updateWeeklySchedule(
    id: string,
    input: UpdateWeeklyScheduleInput
  ): Promise<WeeklyScheduleEntity> {
    const existing = await this.getScheduleById(id);
    if (!existing) throw new Error('Jadwal tidak ditemukan.');

    const dayOfWeek = input.dayOfWeek ?? existing.dayOfWeek;
    const title = input.title !== undefined ? input.title.trim() : existing.title;
    const startTime = input.startTime ?? existing.startTime;
    const endTime = input.endTime ?? existing.endTime;
    const scheduleType = input.scheduleType ?? existing.scheduleType;
    const location = input.location !== undefined ? input.location?.trim() || null : existing.location;
    const notes = input.notes !== undefined ? input.notes?.trim() || null : existing.notes;
    const reminderMinutes = input.reminderMinutes !== undefined ? input.reminderMinutes : existing.reminderMinutes;
    const isActive = input.isActive !== undefined ? (input.isActive ? 1 : 0) : (existing.isActive ? 1 : 0);

    validateWeeklySchedule({ title, dayOfWeek, startTime, endTime, scheduleType, reminderMinutes });

    const now = new Date().toISOString();
    db.transaction((tx) => {
      tx.update(weeklySchedules)
        .set({
          dayOfWeek,
          title,
          startTime,
          endTime,
          scheduleType,
          location,
          notes,
          reminderMinutes,
          isActive,
          updatedAt: now,
        })
        .where(eq(weeklySchedules.id, id))
        .run();
      if (input.categoryId !== undefined) {
        categoryAssignmentStore.setWeeklyCategory(id, input.categoryId, tx);
      }
    });

    const updated = await this.getScheduleById(id);
    return updated!;
  }

  async deleteWeeklySchedule(id: string): Promise<void> {
    db.transaction((tx) => {
      tx.delete(weeklySchedules).where(eq(weeklySchedules.id, id)).run();
      categoryAssignmentStore.removeWeeklyCategory(id, tx);
    });
  }

  async getProjectedSchedulesForDate(dateStr: string): Promise<ProjectedWeeklyOccurrence[]> {
    const dayOfWeek = getDayOfWeekFromDate(dateStr);

    // 1. Fetch active schedules for this day of week
    const schedules = await db
      .select()
      .from(weeklySchedules)
      .where(and(eq(weeklySchedules.dayOfWeek, dayOfWeek), eq(weeklySchedules.isActive, 1)))
      .orderBy(asc(weeklySchedules.startTime));

    if (schedules.length === 0) return [];

    // 2. Fetch logs for this date
    const logs = await db
      .select()
      .from(weeklyScheduleLogs)
      .where(eq(weeklyScheduleLogs.date, dateStr));

    const logMap = new Map<string, WeeklyScheduleLog>();
    for (const log of logs) {
      logMap.set(log.scheduleId, log);
    }

    const weeklyMap = categoryAssignmentStore.readAll().weekly;
    const names = categoryAssignmentStore.getCategoryNameMap();

    // 3. Project occurrences
    return schedules.map((schedule) => {
      const log = logMap.get(schedule.id);
      const startIso = localTimeToIso(dateStr, schedule.startTime);
      const endIso = localTimeToIso(dateStr, schedule.endTime);

      return {
        schedule: mapToEntity(schedule, weeklyMap, names),
        date: dateStr,
        startIso,
        endIso,
        isCompleted: log ? log.isCompleted === 1 : false,
        isCancelled: log ? log.isCancelled === 1 : false,
        completedAt: log ? log.completedAt : null,
      };
    });
  }

  async setOccurrenceCompletion(
    scheduleId: string,
    dateStr: string,
    isCompleted: boolean
  ): Promise<void> {
    const now = new Date().toISOString();
    db.transaction((tx) => {
      const existing = tx
        .select()
        .from(weeklyScheduleLogs)
        .where(
          and(
            eq(weeklyScheduleLogs.scheduleId, scheduleId),
            eq(weeklyScheduleLogs.date, dateStr)
          )
        )
        .get();

      tx.insert(weeklyScheduleLogs)
        .values({
          id: existing?.id ?? generateId(),
          scheduleId,
          date: dateStr,
          isCompleted: isCompleted ? 1 : 0,
          isCancelled: isCompleted ? 0 : (existing?.isCancelled ?? 0),
          completedAt: isCompleted ? now : null,
          createdAt: existing?.createdAt ?? now,
        })
        .onConflictDoUpdate({
          target: [weeklyScheduleLogs.scheduleId, weeklyScheduleLogs.date],
          set: {
            isCompleted: isCompleted ? 1 : 0,
            isCancelled: isCompleted ? 0 : (existing?.isCancelled ?? 0),
            completedAt: isCompleted ? now : null,
          },
        })
        .run();
    });
  }

  async setOccurrenceCancellation(
    scheduleId: string,
    dateStr: string,
    isCancelled: boolean
  ): Promise<void> {
    const now = new Date().toISOString();
    db.transaction((tx) => {
      const existing = tx
        .select()
        .from(weeklyScheduleLogs)
        .where(
          and(
            eq(weeklyScheduleLogs.scheduleId, scheduleId),
            eq(weeklyScheduleLogs.date, dateStr)
          )
        )
        .get();

      tx.insert(weeklyScheduleLogs)
        .values({
          id: existing?.id ?? generateId(),
          scheduleId,
          date: dateStr,
          isCompleted: isCancelled ? 0 : (existing?.isCompleted ?? 0),
          isCancelled: isCancelled ? 1 : 0,
          completedAt: isCancelled ? null : (existing?.completedAt ?? null),
          createdAt: existing?.createdAt ?? now,
        })
        .onConflictDoUpdate({
          target: [weeklyScheduleLogs.scheduleId, weeklyScheduleLogs.date],
          set: {
            isCancelled: isCancelled ? 1 : 0,
            isCompleted: isCancelled ? 0 : (existing?.isCompleted ?? 0),
            completedAt: isCancelled ? null : (existing?.completedAt ?? null),
          },
        })
        .run();
    });
  }
}

export const weeklyScheduleRepository = new WeeklyScheduleRepositoryImpl();
