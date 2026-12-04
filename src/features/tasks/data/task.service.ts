import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  tasks,
  taskProfiles,
  taskSteps,
  dailyFocusItems,
  agendaEvents,
  dayPlans,
  dayReviews,
  taskActions,
  targets,
  stages,
  focusSessions,
} from '@/db/schema';
import { normalizeTaskStatus, type TaskStatus } from '@/shared/domain/task-status';
import { writeTaskStatus } from '@/shared/data/task-status';
import { removeOrphanQuickTaskDetails } from '@/shared/data/quick-task-details';
import { formatLocalDate, isDateOnly, isTimeOnly, localTimeToIso, shiftDate } from '@/shared/utils/local-date';
import { occursOnDate } from '@/features/agenda/domain/agenda-time';
import { syncCalendarReminders } from '@/features/agenda/data/services/calendar-reminder.service';
import { categoryAssignmentStore } from '@/features/categories/data/category-assignment-store';
import {
  clearRingingAlarmIfMatches,
  clearSilencedOccurrence,
  managedTaskRepository,
} from '@/features/task-manager/data/repositories/managed-task.repository';
import {
  FOLLOW_DEFAULT_ALARM_TRACK_ID,
  FOLLOW_DEFAULT_ALARM_TRACK_NAME,
  isFollowingDefaultAlarmSound,
} from '@/features/task-manager/domain/alarm-sound';

export const taskId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2);

export type PlanningState = 'INBOX' | 'READY' | 'SOMEDAY' | 'WAITING';

export interface TaskDraft {
  title: string;
  description?: string;
  targetId?: string | null;
  categoryId?: string | null;
  /** Dipertahankan secara non-destruktif untuk kompatibilitas data lama; tidak lagi ditampilkan di UI Task. */
  nextAction?: string;
  estimatedMinutes?: number | null;
  dueDate?: string | null;
  deadlineTime?: string | null;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  /** Alarm utama opsional (maksimal satu per tugas). */
  alarmEnabled?: boolean;
  alarmDate?: string | null;
  alarmTime?: string | null;
  /** Null atau FOLLOW_DEFAULT berarti mengikuti suara alarm default global MyLife. */
  alarmTrackId?: string | null;
  alarmTrackName?: string | null;
  alarmTrackUri?: string | null;
}

export type UnifiedTask = Awaited<ReturnType<typeof taskService.list>>[number];

const now = () => new Date().toISOString();

function date(value: string) {
  if (!isDateOnly(value)) throw new Error('Tanggal harus valid dalam format TTTT-BB-HH.');
}

function validateAlarmFields(input: TaskDraft, requireFuture: boolean) {
  if (!input.alarmEnabled) return;
  if (!input.alarmDate || !isDateOnly(input.alarmDate)) {
    throw new Error('Tanggal alarm wajib diisi dengan format yang valid.');
  }
  if (!input.alarmTime || !isTimeOnly(input.alarmTime)) {
    throw new Error('Jam alarm wajib diisi dalam format HH:mm.');
  }
  if (requireFuture) {
    const alarmMs = Date.parse(localTimeToIso(input.alarmDate, input.alarmTime));
    if (!Number.isFinite(alarmMs) || alarmMs <= Date.now()) {
      throw new Error('Waktu alarm harus berada di masa mendatang.');
    }
  }
}

function validate(input: TaskDraft) {
  if (!input.title.trim()) throw new Error('Nama tugas belum diisi.');
  if (input.title.length > 500) throw new Error('Nama tugas maksimal 500 karakter.');
  if (
    input.estimatedMinutes != null &&
    (!Number.isSafeInteger(input.estimatedMinutes) || input.estimatedMinutes < 1 || input.estimatedMinutes > 1440)
  ) {
    throw new Error('Estimasi harus 1–1440 menit atau kosong.');
  }
  if (input.dueDate) date(input.dueDate);
  if (input.deadlineTime && (!input.dueDate || !isTimeOnly(input.deadlineTime))) {
    throw new Error('Jam tenggat memerlukan tanggal dan format HH:mm.');
  }
  if (input.priority && !['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(input.priority)) {
    throw new Error('Prioritas tidak valid.');
  }
}

function resolvePersistedAlarmSound(input: TaskDraft) {
  if (isFollowingDefaultAlarmSound(input.alarmTrackId)) {
    return {
      alarmTrackId: FOLLOW_DEFAULT_ALARM_TRACK_ID,
      alarmTrackName: FOLLOW_DEFAULT_ALARM_TRACK_NAME,
      alarmTrackUri: null,
    };
  }
  return {
    alarmTrackId: input.alarmTrackId!.trim(),
    alarmTrackName: input.alarmTrackName?.trim() || 'Suara Alarm Khusus',
    alarmTrackUri: input.alarmTrackUri?.trim() || null,
  };
}

function action(tx: Pick<typeof db, 'select' | 'insert'>, id: string, kind: string, day = formatLocalDate()) {
  const task = tx.select().from(tasks).where(eq(tasks.id, id)).get();
  if (!task) throw new Error('Tugas tidak ditemukan.');
  tx.insert(taskActions)
    .values({ id: taskId(), taskId: id, taskTitle: task.title, date: day, action: kind, createdAt: now() })
    .run();
}

async function sync(askAlarmPermission = false) {
  await managedTaskRepository.syncAlarms(askAlarmPermission);
  await syncCalendarReminders();
}

export const taskService = {
  getSnapshotSync(id: string) {
    try {
      const task = db.select().from(tasks).where(eq(tasks.id, id)).get();
      if (!task) return null;
      const profile = db.select().from(taskProfiles).where(eq(taskProfiles.id, id)).get();
      const stage = task.stageId ? db.select().from(stages).where(eq(stages.id, task.stageId)).get() : null;
      const owner = task.targetId ?? stage?.targetId ?? null;
      const targetRow = owner ? db.select({ title: targets.title }).from(targets).where(eq(targets.id, owner)).get() : null;
      const selectedDates = db
        .select({ date: dailyFocusItems.date })
        .from(dailyFocusItems)
        .where(eq(dailyFocusItems.taskId, id))
        .all()
        .map((p) => p.date);
      const blocks = db.select().from(agendaEvents).where(eq(agendaEvents.taskId, id)).orderBy(agendaEvents.startTime).all();
      const steps = db.select().from(taskSteps).where(eq(taskSteps.taskId, id)).orderBy(taskSteps.sortOrder).all();
      const taskCategoryMap = categoryAssignmentStore.readAll().tasks;
      const categoryNames = categoryAssignmentStore.getCategoryNameMap();
      const rawCatId = taskCategoryMap[id] ?? null;
      const resolvedCatName = rawCatId ? (categoryNames.get(rawCatId) ?? null) : null;
      return {
        task: {
          ...task,
          status: normalizeTaskStatus(task.status),
          profile,
          planningState: (profile?.planningState ?? 'READY') as PlanningState,
          estimate: profile ? (profile.estimateKnown ? task.estimatedMinutes : null) : task.estimatedMinutes,
          targetName: targetRow?.title ?? null,
          owner,
          categoryId: resolvedCatName ? rawCatId : null,
          categoryName: resolvedCatName,
          selectedDates,
          hasScheduledBlocks: blocks.some((b) => !b.isCompleted),
        },
        steps,
        blocks,
      };
    } catch {
      return null;
    }
  },

  listSync() {
    try {
      const profiles = new Map(db.select().from(taskProfiles).all().map((p) => [p.id, p]));
      const targetMap = new Map(db.select().from(targets).all().map((t) => [t.id, t.title]));
      const stageMap = new Map(db.select().from(stages).all().map((t) => [t.id, t.targetId]));
      const taskCategoryMap = categoryAssignmentStore.readAll().tasks;
      const categoryNames = categoryAssignmentStore.getCategoryNameMap();
      const selected = db.select().from(dailyFocusItems).all();
      const blockTaskIds = new Set(
        db
          .select({ taskId: agendaEvents.taskId, isCompleted: agendaEvents.isCompleted })
          .from(agendaEvents)
          .all()
          .filter((b) => b.taskId && !b.isCompleted)
          .map((b) => b.taskId as string)
      );
      return db
        .select()
        .from(tasks)
        .orderBy(desc(tasks.updatedAt))
        .all()
        .map((task) => {
          const profile = profiles.get(task.id);
          const owner = task.targetId ?? (task.stageId ? stageMap.get(task.stageId) : null);
          const rawCatId = taskCategoryMap[task.id] ?? null;
          const resolvedCatName = rawCatId ? (categoryNames.get(rawCatId) ?? null) : null;
          return {
            ...task,
            status: normalizeTaskStatus(task.status),
            profile,
            planningState: (profile?.planningState ?? 'READY') as PlanningState,
            estimate: profile ? (profile.estimateKnown ? task.estimatedMinutes : null) : task.estimatedMinutes,
            targetName: owner ? (targetMap.get(owner) ?? null) : null,
            owner: owner ?? null,
            categoryId: resolvedCatName ? rawCatId : null,
            categoryName: resolvedCatName,
            selectedDates: selected.filter((p) => p.taskId === task.id).map((p) => p.date),
            hasScheduledBlocks: blockTaskIds.has(task.id),
          };
        });
    } catch {
      return null;
    }
  },

  async list() {
    const profiles = new Map(db.select().from(taskProfiles).all().map((p) => [p.id, p]));
    const targetMap = new Map(db.select().from(targets).all().map((t) => [t.id, t.title]));
    const stageMap = new Map(db.select().from(stages).all().map((t) => [t.id, t.targetId]));
    const taskCategoryMap = categoryAssignmentStore.readAll().tasks;
    const categoryNames = categoryAssignmentStore.getCategoryNameMap();
    const selected = db.select().from(dailyFocusItems).all();
    const blockTaskIds = new Set(
      db
        .select({ taskId: agendaEvents.taskId, isCompleted: agendaEvents.isCompleted })
        .from(agendaEvents)
        .all()
        .filter((b) => b.taskId && !b.isCompleted)
        .map((b) => b.taskId as string)
    );
    return db
      .select()
      .from(tasks)
      .orderBy(desc(tasks.updatedAt))
      .all()
      .map((task) => {
        const profile = profiles.get(task.id);
        const owner = task.targetId ?? (task.stageId ? stageMap.get(task.stageId) : null);
        const rawCatId = taskCategoryMap[task.id] ?? null;
        const resolvedCatName = rawCatId ? (categoryNames.get(rawCatId) ?? null) : null;
        return {
          ...task,
          status: normalizeTaskStatus(task.status),
          profile,
          planningState: (profile?.planningState ?? 'READY') as PlanningState,
          estimate: profile ? (profile.estimateKnown ? task.estimatedMinutes : null) : task.estimatedMinutes,
          targetName: owner ? (targetMap.get(owner) ?? null) : null,
          owner: owner ?? null,
          categoryId: resolvedCatName ? rawCatId : null,
          categoryName: resolvedCatName,
          selectedDates: selected.filter((p) => p.taskId === task.id).map((p) => p.date),
          hasScheduledBlocks: blockTaskIds.has(task.id),
        };
      });
  },

  async create(input: TaskDraft, day?: string) {
    validate(input);
    validateAlarmFields(input, true);
    if (day) date(day);
    const id = taskId();
    const alarmOn = Boolean(input.alarmEnabled);
    const sound = resolvePersistedAlarmSound(input);

    db.transaction((tx) => {
      if (input.targetId && !tx.select().from(targets).where(eq(targets.id, input.targetId)).get()) {
        throw new Error('Target tidak ditemukan.');
      }
      tx.insert(tasks)
        .values({
          id,
          title: input.title.trim(),
          name: input.title.trim(),
          description: input.description?.trim() || null,
          targetId: input.targetId || null,
          priority: input.priority ?? 'MEDIUM',
          estimatedMinutes: input.estimatedMinutes ?? 0,
          estimatedHours: (input.estimatedMinutes ?? 0) / 60,
          dueDate: input.dueDate || null,
          createdAt: now(),
          updatedAt: now(),
        })
        .run();
      tx.insert(taskProfiles)
        .values({
          id,
          planningState: day ? 'READY' : 'INBOX',
          nextAction: input.nextAction?.trim() || null,
          estimateKnown: Number(input.estimatedMinutes != null),
          deadlineTime: input.deadlineTime || null,
          executionDate: alarmOn ? input.alarmDate! : null,
          executionTime: alarmOn ? input.alarmTime! : null,
          alertMode: alarmOn ? 'ALARM' : 'NONE',
          alarmTrackId: sound.alarmTrackId,
          alarmTrackName: sound.alarmTrackName,
          alarmTrackUri: sound.alarmTrackUri,
          snoozeMinutes: 5,
          snoozedUntilIso: null,
          lastAlarmFiredKey: null,
        })
        .run();
      if (input.categoryId !== undefined) {
        categoryAssignmentStore.setTaskCategory(id, input.categoryId, tx);
      }
      if (day) {
        tx.insert(dailyFocusItems)
          .values({
            id: taskId(),
            taskId: id,
            date: day,
            sortOrder: tx.select().from(dailyFocusItems).where(eq(dailyFocusItems.date, day)).all().length,
            createdAt: now(),
          })
          .run();
        action(tx, id, 'SELECT', day);
      }
    });

    if (alarmOn) {
      await sync(true);
    }
    return id;
  },

  async update(id: string, input: TaskDraft) {
    validate(input);
    let alarmTurnedOff = false;
    let alarmChanged = false;

    db.transaction((tx) => {
      const current = tx.select().from(tasks).where(eq(tasks.id, id)).get();
      if (!current) throw new Error('Tugas tidak ditemukan.');
      if (input.targetId && !tx.select().from(targets).where(eq(targets.id, input.targetId)).get()) {
        throw new Error('Target tidak ditemukan.');
      }
      const existingProfile = tx.select().from(taskProfiles).where(eq(taskProfiles.id, id)).get();
      const hadActiveAlarm =
        Boolean(existingProfile?.executionDate && existingProfile?.executionTime) &&
        (existingProfile?.alertMode === 'ALARM' || existingProfile?.alertMode === 'BOTH');

      if (input.alarmEnabled !== undefined) {
        if (input.alarmEnabled) {
          const scheduleChanged =
            !hadActiveAlarm ||
            existingProfile?.executionDate !== input.alarmDate ||
            existingProfile?.executionTime !== input.alarmTime;
          validateAlarmFields(input, scheduleChanged);
          alarmChanged = scheduleChanged;
        } else {
          alarmTurnedOff = hadActiveAlarm;
        }
      }

      const stage = current.stageId ? tx.select().from(stages).where(eq(stages.id, current.stageId)).get() : null;
      const owner = current.targetId ?? stage?.targetId;
      tx.update(tasks)
        .set({
          title: input.title.trim(),
          name: input.title.trim(),
          description: input.description?.trim() || null,
          targetId: input.targetId || null,
          stageId: owner === (input.targetId || null) ? current.stageId : null,
          priority: input.priority ?? current.priority,
          estimatedMinutes: input.estimatedMinutes ?? 0,
          estimatedHours: (input.estimatedMinutes ?? 0) / 60,
          dueDate: input.dueDate || null,
          updatedAt: now(),
        })
        .where(eq(tasks.id, id))
        .run();

      if (input.categoryId !== undefined) {
        categoryAssignmentStore.setTaskCategory(id, input.categoryId, tx);
      }
      const preservedNextAction =
        input.nextAction !== undefined ? input.nextAction.trim() || null : (existingProfile?.nextAction ?? null);

      const baseProfile = {
        id,
        planningState: existingProfile?.planningState ?? 'READY',
        nextAction: preservedNextAction,
        estimateKnown: Number(input.estimatedMinutes != null),
        deadlineTime: input.deadlineTime || null,
      };

      if (input.alarmEnabled === true) {
        const sound = resolvePersistedAlarmSound(input);
        const alarmFields = {
          ...baseProfile,
          executionDate: input.alarmDate!,
          executionTime: input.alarmTime!,
          alertMode: 'ALARM',
          alarmTrackId: sound.alarmTrackId,
          alarmTrackName: sound.alarmTrackName,
          alarmTrackUri: sound.alarmTrackUri,
          snoozeMinutes: 5,
          snoozedUntilIso: alarmChanged ? null : (existingProfile?.snoozedUntilIso ?? null),
          lastAlarmFiredKey: alarmChanged ? null : (existingProfile?.lastAlarmFiredKey ?? null),
        };
        tx.insert(taskProfiles).values(alarmFields).onConflictDoUpdate({ target: taskProfiles.id, set: alarmFields }).run();
      } else if (input.alarmEnabled === false) {
        const disabledFields = {
          ...baseProfile,
          executionDate: null,
          executionTime: null,
          alertMode: 'NONE',
          snoozedUntilIso: null,
          lastAlarmFiredKey: null,
        };
        tx.insert(taskProfiles)
          .values(disabledFields)
          .onConflictDoUpdate({ target: taskProfiles.id, set: disabledFields })
          .run();
      } else {
        tx.insert(taskProfiles).values(baseProfile).onConflictDoUpdate({ target: taskProfiles.id, set: baseProfile }).run();
      }

      tx.update(agendaEvents).set({ title: input.title.trim(), updatedAt: now() }).where(eq(agendaEvents.taskId, id)).run();
    });

    if (alarmTurnedOff) {
      clearRingingAlarmIfMatches(id);
    }
    if (alarmChanged) {
      clearSilencedOccurrence(id);
    }
    await sync(Boolean(input.alarmEnabled));
  },

  async delete(id: string) {
    db.transaction((tx) => {
      const existing = tx.select().from(tasks).where(eq(tasks.id, id)).get();
      if (!existing) throw new Error('Tugas tidak ditemukan.');
      // Hapus seluruh sesi pengerjaan milik tugas ini agar tidak berubah menjadi acara selesai yatim di Kalender.
      const blocks = tx.select({ id: agendaEvents.id }).from(agendaEvents).where(eq(agendaEvents.taskId, id)).all();
      for (const b of blocks) categoryAssignmentStore.removeAgendaCategory(b.id, tx);
      tx.delete(agendaEvents).where(eq(agendaEvents.taskId, id)).run();
      tx.delete(tasks).where(eq(tasks.id, id)).run();
      categoryAssignmentStore.removeTaskCategory(id, tx);
      removeOrphanQuickTaskDetails(tx);
    });
    clearRingingAlarmIfMatches(id);
    clearSilencedOccurrence(id);
    await sync();
  },

  async select(id: string, day = formatLocalDate()) {
    date(day);
    db.transaction((tx) => {
      const task = tx.select().from(tasks).where(eq(tasks.id, id)).get();
      if (!task || !['TODO', 'IN_PROGRESS'].includes(normalizeTaskStatus(task.status))) {
        throw new Error('Pilih tugas aktif.');
      }
      if (tx.select().from(dailyFocusItems).where(and(eq(dailyFocusItems.taskId, id), eq(dailyFocusItems.date, day))).get()) {
        return;
      }
      tx.insert(dailyFocusItems)
        .values({
          id: taskId(),
          taskId: id,
          date: day,
          sortOrder: tx.select().from(dailyFocusItems).where(eq(dailyFocusItems.date, day)).all().length,
          createdAt: now(),
        })
        .run();
      tx.insert(taskProfiles)
        .values({ id, planningState: 'READY', estimateKnown: Number(task.estimatedMinutes > 0) })
        .onConflictDoUpdate({ target: taskProfiles.id, set: { planningState: 'READY' } })
        .run();
      action(tx, id, 'SELECT', day);
    });
  },

  async moveDay(id: string, from: string, to: string) {
    date(from);
    date(to);
    if (from === to) return;
    db.transaction((tx) => {
      const task = tx.select().from(tasks).where(eq(tasks.id, id)).get();
      if (!task || !['TODO', 'IN_PROGRESS'].includes(normalizeTaskStatus(task.status))) {
        throw new Error('Pilih tugas aktif.');
      }
      if (!tx.select().from(dailyFocusItems).where(and(eq(dailyFocusItems.taskId, id), eq(dailyFocusItems.date, to))).get()) {
        tx.insert(dailyFocusItems)
          .values({
            id: taskId(),
            taskId: id,
            date: to,
            sortOrder: tx.select().from(dailyFocusItems).where(eq(dailyFocusItems.date, to)).all().length,
            createdAt: now(),
          })
          .run();
        action(tx, id, 'SELECT', to);
      }
      tx.delete(dailyFocusItems).where(and(eq(dailyFocusItems.taskId, id), eq(dailyFocusItems.date, from))).run();
      action(tx, id, 'REMOVE', from);
    });
  },

  async removeFromDay(id: string, day = formatLocalDate()) {
    date(day);
    let removedBlocks = false;
    db.transaction((tx) => {
      action(tx, id, 'REMOVE', day);
      tx.delete(dailyFocusItems).where(and(eq(dailyFocusItems.taskId, id), eq(dailyFocusItems.date, day))).run();
      const blocks = tx.select().from(agendaEvents).where(eq(agendaEvents.taskId, id)).all();
      for (const block of blocks) {
        if (occursOnDate({ isAllDay: Boolean(block.isAllDay), startTime: block.startTime, endTime: block.endTime }, day)) {
          categoryAssignmentStore.removeAgendaCategory(block.id, tx);
          tx.delete(agendaEvents).where(eq(agendaEvents.id, block.id)).run();
          removedBlocks = true;
        }
      }
    });
    if (removedBlocks) {
      await syncCalendarReminders();
    }
  },

  async setStatus(id: string, status: TaskStatus) {
    if (!['TODO', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(status)) {
      throw new Error('Status tidak valid.');
    }
    db.transaction((tx) => {
      writeTaskStatus(tx, id, status, now());
      if (status === 'COMPLETED' || status === 'CANCELLED') {
        tx.update(taskProfiles).set({ snoozedUntilIso: null }).where(eq(taskProfiles.id, id)).run();
      }
    });
    if (status === 'COMPLETED' || status === 'CANCELLED') {
      clearRingingAlarmIfMatches(id);
    }
    await sync();
  },

  async park(id: string, state: PlanningState) {
    if (!['INBOX', 'READY', 'SOMEDAY', 'WAITING'].includes(state)) throw new Error('Pilihan tidak valid.');
    const isParking = state === 'SOMEDAY' || state === 'WAITING';
    db.transaction((tx) => {
      const task = tx.select().from(tasks).where(eq(tasks.id, id)).get();
      if (!task) throw new Error('Tugas tidak ditemukan.');
      action(tx, id, state === 'SOMEDAY' ? 'SOMEDAY' : state === 'WAITING' ? 'WAITING' : 'REOPEN');
      tx.insert(taskProfiles)
        .values({ id, planningState: state, estimateKnown: Number(task.estimatedMinutes > 0) })
        .onConflictDoUpdate({ target: taskProfiles.id, set: { planningState: state } })
        .run();
      if (isParking) {
        tx.delete(dailyFocusItems)
          .where(and(eq(dailyFocusItems.taskId, id), sql`${dailyFocusItems.date} >= ${formatLocalDate()}`))
          .run();
        const futureBlocks = tx
          .select({ id: agendaEvents.id })
          .from(agendaEvents)
          .where(and(eq(agendaEvents.taskId, id), sql`julianday(${agendaEvents.startTime}) > julianday(${now()})`))
          .all();
        for (const b of futureBlocks) categoryAssignmentStore.removeAgendaCategory(b.id, tx);
        tx.delete(agendaEvents)
          .where(and(eq(agendaEvents.taskId, id), sql`julianday(${agendaEvents.startTime}) > julianday(${now()})`))
          .run();
        tx.update(taskProfiles)
          .set({ executionDate: null, executionTime: null, alertMode: 'NONE', snoozedUntilIso: null })
          .where(eq(taskProfiles.id, id))
          .run();
      }
    });
    if (isParking) {
      clearRingingAlarmIfMatches(id);
      await sync();
    }
  },

  async steps(id: string) {
    return db.select().from(taskSteps).where(eq(taskSteps.taskId, id)).orderBy(taskSteps.sortOrder).all();
  },

  async addStep(id: string, title: string) {
    if (!title.trim()) throw new Error('Isi langkahnya terlebih dahulu.');
    db.insert(taskSteps)
      .values({
        id: taskId(),
        taskId: id,
        title: title.trim(),
        sortOrder: db.select().from(taskSteps).where(eq(taskSteps.taskId, id)).all().length,
      })
      .run();
  },

  async toggleStep(id: string) {
    const step = db.select().from(taskSteps).where(eq(taskSteps.id, id)).get();
    if (!step) throw new Error('Langkah tidak ditemukan.');
    db.update(taskSteps).set({ isCompleted: step.isCompleted ? 0 : 1 }).where(eq(taskSteps.id, id)).run();
  },

  async updateStep(id: string, title: string) {
    const trimmed = title.trim();
    if (!trimmed) throw new Error('Isi langkahnya terlebih dahulu.');
    const step = db.select().from(taskSteps).where(eq(taskSteps.id, id)).get();
    if (!step) throw new Error('Langkah tidak ditemukan.');
    db.update(taskSteps).set({ title: trimmed }).where(eq(taskSteps.id, id)).run();
  },

  async deleteStep(id: string) {
    const step = db.select().from(taskSteps).where(eq(taskSteps.id, id)).get();
    if (!step) throw new Error('Langkah tidak ditemukan.');
    db.delete(taskSteps).where(eq(taskSteps.id, id)).run();
  },

  async blocks(id: string) {
    return db.select().from(agendaEvents).where(eq(agendaEvents.taskId, id)).orderBy(agendaEvents.startTime).all();
  },

  /**
   * Menjadwalkan sesi Waktu Pengerjaan (notifikasi biasa saja; tidak pernah membuat alarm keras).
   */
  async schedule(
    id: string,
    day: string,
    start: string,
    endDay: string,
    end: string,
    reminder: number | null,
    blockId?: string
  ) {
    date(day);
    date(endDay);
    if (!isTimeOnly(start) || !isTimeOnly(end)) throw new Error('Jam harus HH:mm.');
    if (reminder !== null && (!Number.isSafeInteger(reminder) || reminder < 0)) {
      throw new Error('Pengingat tidak valid.');
    }
    const startTime = localTimeToIso(day, start);
    const endTime = localTimeToIso(endDay, end);
    if (Date.parse(endTime) <= Date.parse(startTime)) {
      throw new Error('Waktu selesai harus setelah mulai.');
    }
    if (reminder !== null) {
      const reminderTriggerMs = Date.parse(startTime) - reminder * 60_000;
      if (!Number.isFinite(reminderTriggerMs) || reminderTriggerMs <= Date.now()) {
        throw new Error('Waktu pengingat sesi sudah terlewat. Pilih jam lebih nanti atau pilih Tanpa pengingat.');
      }
    }

    db.transaction((tx) => {
      const task = tx.select().from(tasks).where(eq(tasks.id, id)).get();
      if (!task) throw new Error('Tugas tidak ditemukan.');
      if (['COMPLETED', 'CANCELLED'].includes(normalizeTaskStatus(task.status))) {
        throw new Error('Aktifkan tugas sebelum menjadwalkan.');
      }
      const old = blockId ? tx.select().from(agendaEvents).where(eq(agendaEvents.id, blockId)).get() : null;
      if (blockId && old?.taskId !== id) throw new Error('Blok bukan milik tugas ini.');
      const fields = {
        title: task.title,
        startTime,
        endTime,
        reminderMinutes: reminder,
        isCompleted: Number(normalizeTaskStatus(task.status) === 'COMPLETED'),
        updatedAt: now(),
      };
      if (blockId) {
        tx.update(agendaEvents).set(fields).where(eq(agendaEvents.id, blockId)).run();
      } else {
        tx.insert(agendaEvents)
          .values({ ...fields, id: taskId(), taskId: id, eventType: 'WORK', createdAt: now() })
          .run();
      }
      tx.insert(taskProfiles)
        .values({ id, planningState: 'READY', estimateKnown: Number(task.estimatedMinutes > 0) })
        .onConflictDoUpdate({ target: taskProfiles.id, set: { planningState: 'READY' } })
        .run();
      action(tx, id, 'SCHEDULE', day);
    });
    await sync();
  },

  async deleteBlock(id: string) {
    db.transaction((tx) => {
      const block = tx.select().from(agendaEvents).where(eq(agendaEvents.id, id)).get();
      if (!block) throw new Error('Blok tidak ditemukan.');
      // Menghapus sesi pengerjaan tidak menghapus Main Alarm tugas di task_profiles.
      categoryAssignmentStore.removeAgendaCategory(id, tx);
      tx.delete(agendaEvents).where(eq(agendaEvents.id, id)).run();
    });
    await sync();
  },

  async plan(day = formatLocalDate()) {
    date(day);
    return db.select().from(dayPlans).where(eq(dayPlans.id, day)).get()?.availableMinutes ?? 120;
  },

  async setCapacity(minutes: number, day = formatLocalDate()) {
    date(day);
    if (!Number.isSafeInteger(minutes) || minutes < 0 || minutes > 1440) {
      throw new Error('Waktu tersedia harus 0–1440 menit.');
    }
    db.insert(dayPlans)
      .values({ id: day, availableMinutes: minutes })
      .onConflictDoUpdate({ target: dayPlans.id, set: { availableMinutes: minutes } })
      .run();
  },

  async review(day = formatLocalDate()) {
    date(day);
    const start = shiftDate(day, -6);
    return {
      note: db.select().from(dayReviews).where(eq(dayReviews.id, day)).get(),
      actions: db
        .select()
        .from(taskActions)
        .where(sql`${taskActions.date} BETWEEN ${start} AND ${day}`)
        .orderBy(desc(taskActions.createdAt))
        .all(),
      completed: db
        .select()
        .from(tasks)
        .where(sql`${tasks.completedAt} IS NOT NULL`)
        .orderBy(desc(tasks.completedAt))
        .all()
        .filter((t) => {
          if (normalizeTaskStatus(t.status) !== 'COMPLETED') return false;
          const local = formatLocalDate(new Date(t.completedAt!));
          return local >= start && local <= day;
        }),
      sessions: db
        .select()
        .from(focusSessions)
        .orderBy(desc(focusSessions.startedAt))
        .all()
        .filter((t) => {
          const local = formatLocalDate(new Date(t.startedAt));
          return local >= start && local <= day;
        }),
    };
  },

  async saveReview(day: string, accomplishment: string, obstacle: string, nextAction: string) {
    date(day);
    const fields = { id: day, accomplishment, obstacle, nextAction, updatedAt: now() };
    db.insert(dayReviews).values(fields).onConflictDoUpdate({ target: dayReviews.id, set: fields }).run();
  },

  async setTargetStatus(id: string, completed: boolean) {
    db.update(targets)
      .set({ status: completed ? 'COMPLETED' : 'ACTIVE', completedAt: completed ? now() : null, updatedAt: now() })
      .where(eq(targets.id, id))
      .run();
  },

  async targets(includeTargetId?: string | null) {
    return db
      .select()
      .from(targets)
      .all()
      .filter((t) => t.status === 'ACTIVE' || (includeTargetId != null && t.id === includeTargetId));
  },
};
