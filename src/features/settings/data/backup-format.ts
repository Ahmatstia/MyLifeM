import { getTableColumns, getTableName } from 'drizzle-orm';
import * as schema from '@/db/schema';
import { isDateOnly as dateOnly, parseInstant } from '@/shared/utils/local-date';
import { MANAGED_TASKS_KEY, parseManagedTasks } from '@/features/task-manager/domain/managed-task-validation';
import { validateWeeklySchedule } from '@/features/agenda/domain/entities/weekly-schedule.entity';
import { normalizeCategoryName } from '@/features/categories/domain/entities/category.entity';
import { allDayDates } from '@/features/agenda/domain/agenda-time';
import { TIMER_KEY, parseTimer } from '@/features/today-focus/domain/focus-timer';
import { QUICK_TASK_DETAILS_PREFIX, parseQuickTaskDetails } from '@/features/today-focus/domain/quick-task';
import { HABITS_STORAGE_KEY, parseHabitsJson } from '@/features/habits/domain/habit.entity';
import { NOTES_STORAGE_KEY, parseIdeaNotesJson } from '@/features/notes/domain/note.entity';
import {
  CATEGORY_ASSIGNMENTS_KEY,
  parseCategoryAssignmentsJson,
} from '@/features/categories/domain/category-assignments';

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const MAX_BACKUP_ROWS = 50_000;
export const BACKUP_TABLES = {
  categories: schema.categories,
  lifePillars: schema.lifePillars,
  targets: schema.targets,
  projects: schema.projects,
  stages: schema.stages,
  milestones: schema.milestones,
  tasks: schema.tasks,
  dailyFocusItems: schema.dailyFocusItems,
  focusSessions: schema.focusSessions,
  agendaEvents: schema.agendaEvents,
  userSettings: schema.userSettings,
  weeklySchedules: schema.weeklySchedules,
  weeklyScheduleLogs: schema.weeklyScheduleLogs,
  taskProfiles: schema.taskProfiles, taskSteps: schema.taskSteps,
  dayPlans: schema.dayPlans, dayReviews: schema.dayReviews, taskActions: schema.taskActions,
} as const;
export type BackupTable = keyof typeof BACKUP_TABLES;
export type BackupRow = Record<string, string | number | null>;
export type BackupData = { [Key in BackupTable]: (typeof BACKUP_TABLES)[Key]['$inferSelect'][] };
export interface BackupDocument {
  format: 'mylife-backup';
  formatVersion: 1;
  schemaVersion: 3;
  exportedAt: string;
  data: BackupData;
}

export const TABLE_SPECS = Object.entries(BACKUP_TABLES).map(([key, table]) => ({
  key: key as BackupTable,
  name: getTableName(table),
  primaryKey: key === 'userSettings' ? 'key' : 'id',
  columns: Object.entries(getTableColumns(table)).map(([key, column]) => ({
    key, name: column.name, type: column.dataType, notNull: column.notNull,
    integer: column.columnType === 'SQLiteInteger',
  })),
}));

function invalid(message: string): never {
  throw new Error('Cadangan tidak valid: ' + message);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function dateText(value: string): boolean {
  if (dateOnly(value)) return true;
  return /^\d{4}-\d{2}-\d{2}[T ](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/.test(value)
    && dateOnly(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}

export function checkBackupSize(bytes: number): void {
  if (!Number.isFinite(bytes) || bytes < 1 || bytes > MAX_BACKUP_BYTES) {
    throw new Error('Berkas cadangan harus berukuran 1 byte sampai 10 MB.');
  }
}

export function serializeBackup(data: BackupData): string {
  if (TABLE_SPECS.reduce((sum, spec) => sum + data[spec.key].length, 0) > MAX_BACKUP_ROWS) invalid('maksimal 50.000 catatan per cadangan.');
  const json = JSON.stringify({ format: 'mylife-backup', formatVersion: 1, schemaVersion: 3,
    exportedAt: new Date().toISOString(), data } satisfies BackupDocument, null, 2);
  checkBackupSize(new Blob([json]).size);
  return json;
}

export function parseBackup(json: string): BackupDocument {
  // shortcut: bounded JSON is read in memory; use streaming before backups exceed 10 MB / 50k rows.
  if (json.length > MAX_BACKUP_BYTES) checkBackupSize(json.length);
  checkBackupSize(new Blob([json]).size);
  let input: unknown;
  try { input = JSON.parse(json.replace(/^\uFEFF/, '')); } catch { return invalid('berkas bukan JSON yang dapat dibaca.'); }
  if (record(input) && input.format === 'mylife-migration-snapshot') return parseMigrationArchive(input);
  if (!record(input) || input.format !== 'mylife-backup' || input.formatVersion !== 1 || (input.schemaVersion !== 1 && input.schemaVersion !== 2 && input.schemaVersion !== 3)) {
    return invalid('format/versi tidak didukung. Snapshot lama tanpa kategori dan tahapan tidak dapat dipulihkan.');
  }
  if (typeof input.exportedAt !== 'string' || !dateText(input.exportedAt) || !record(input.data)) return invalid('metadata tidak lengkap.');
  if (input.schemaVersion === 1) {
    upgradeLegacyBackup(input.data);
    input.schemaVersion = 2;
  }
  if (input.schemaVersion === 2) {
    for (const key of ['taskProfiles','taskSteps','dayPlans','dayReviews','taskActions']) input.data[key] = [];
    input.schemaVersion = 3;
  }
  const data = input.data;
  const allowed = Object.keys(BACKUP_TABLES);
  if (Object.keys(data).length !== allowed.length || Object.keys(data).some(key => !Object.hasOwn(BACKUP_TABLES, key))) return invalid('harus memuat tepat ' + allowed.length + ' tabel aplikasi.');
  const ids = new Map<BackupTable, Map<string, BackupRow>>();
  let count = 0;
  for (const spec of TABLE_SPECS) {
    const rows = data[spec.key];
    if (!Array.isArray(rows)) return invalid(spec.key + ' harus berupa daftar.');
    count += rows.length;
    if (count > MAX_BACKUP_ROWS) return invalid('maksimal 50.000 catatan per cadangan.');
    const rowIds = new Map<string, BackupRow>();
    for (const row of rows) {
      if (!record(row) || Object.keys(row).length !== spec.columns.length || Object.keys(row).some(key => !spec.columns.some(column => column.key === key))) return invalid('kolom ' + spec.key + ' tidak sesuai versi skema.');
      for (const column of spec.columns) {
        const value = row[column.key];
        const location = spec.key + '.' + column.key;
        if (value === null && !column.notNull) continue;
        if (column.type === 'string' ? typeof value !== 'string' : typeof value !== 'number' || !Number.isFinite(value) || (column.integer && !Number.isInteger(value))) return invalid('tipe nilai ' + location + ' tidak sesuai.');
        if (typeof value === 'number' && !Number.isSafeInteger(value) && column.integer) return invalid(location + ' di luar batas angka aman.');
        if (/^(isCompleted|isAllDay)$/.test(column.key) && value !== 0 && value !== 1) return invalid(location + ' harus 0 atau 1.');
        if (typeof value === 'string' && spec.key !== 'weeklySchedules' && !(spec.key === 'taskProfiles' && ['executionTime','deadlineTime'].includes(column.key)) && /(?:At|Date|Time)$/.test(column.key) && !dateText(value)) return invalid('tanggal ' + location + ' tidak benar.');
      }
      const id = row[spec.primaryKey];
      const label = row.title ?? row.name;
      if (typeof label === 'string' && !label.trim()) return invalid('judul/nama kosong pada ' + spec.key + '.');
      if (typeof id !== 'string' || !id.trim() || rowIds.has(id)) return invalid('ID kosong/duplikat pada ' + spec.key + '.');
      rowIds.set(id, row as BackupRow);
    }
    ids.set(spec.key, rowIds);
  }
  const typed = data as BackupData;
  const ref = (row: BackupRow, field: string, target: BackupTable) => {
    const value = row[field];
    if (value !== null && !ids.get(target)!.has(String(value))) invalid('catatan ' + String(row.id) + ': ' + field + ' merujuk ' + target + ' yang tidak ada.');
  };
  const choice = (row: BackupRow, field: string, options: string[]) => {
    if (!options.includes(String(row[field]))) invalid(field + ' tidak dikenal.');
  };
  const nonnegative = (row: BackupRow, fields: string[]) => {
    for (const field of fields) if (row[field] !== null && Number(row[field]) < 0) invalid(field + ' tidak boleh negatif.');
  };
  for (const row of typed.targets) {
    ref(row, 'categoryId', 'categories'); ref(row, 'pillarId', 'lifePillars');
    choice(row, 'status', ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED']);
    choice(row, 'type', ['MILESTONE_BASED', 'NUMERIC', 'MAINTENANCE']);
    choice(row, 'priority', ['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
  }
  for (const row of typed.projects) { ref(row, 'targetId', 'targets'); choice(row, 'status', ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED']); choice(row, 'priority', ['LOW', 'MEDIUM', 'HIGH']); }
  for (const row of typed.stages) {
    choice(row, 'parentType', ['TARGET', 'PROJECT']);
    ref(row, 'parentId', row.parentType === 'TARGET' ? 'targets' : 'projects');
    if (row.parentType === 'TARGET' ? row.targetId !== row.parentId || row.projectId !== null : row.projectId !== row.parentId || row.targetId !== null) return invalid('relasi tahapan tidak sesuai induknya.');
  }
  for (const row of typed.milestones) ref(row, 'projectId', 'projects');
  for (const row of typed.tasks) {
    ref(row, 'stageId', 'stages'); ref(row, 'projectId', 'projects'); ref(row, 'targetId', 'targets'); ref(row, 'milestoneId', 'milestones');
    if (row.projectId !== null && row.targetId !== null) return invalid('tugas harus memiliki satu pemilik.');
    choice(row, 'status', ['TODO', 'IN_PROGRESS', 'COMPLETED', 'DONE', 'CANCELLED']);
    choice(row, 'priority', ['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
    nonnegative(row, ['estimatedHours', 'estimatedMinutes', 'actualMinutes']);
    const stage = row.stageId === null ? undefined : ids.get('stages')!.get(String(row.stageId));
    if (stage && (stage.parentType === 'TARGET' ? row.targetId !== stage.parentId : row.projectId !== stage.parentId)) return invalid('pemilik tugas berbeda dari tahapannya.');
    if (row.projectId !== null && row.targetId !== null && ids.get('projects')!.get(String(row.projectId))!.targetId !== row.targetId) return invalid('target tugas berbeda dari target proyek.');
    if (row.milestoneId !== null && ids.get('milestones')!.get(String(row.milestoneId))!.projectId !== row.projectId) return invalid('milestone tugas berasal dari proyek lain.');
  }
  const focusKeys = new Set<string>();
  for (const row of typed.dailyFocusItems) {
    ref(row, 'taskId', 'tasks');
    if (!dateOnly(String(row.date))) return invalid('tanggal prioritas harus YYYY-MM-DD.');
    const key = JSON.stringify([row.date, row.taskId]);
    if (focusKeys.has(key)) return invalid('tugas prioritas duplikat pada tanggal yang sama.');
    focusKeys.add(key);
  }
  for (const row of typed.focusSessions) {
    ref(row, 'taskId', 'tasks'); choice(row, 'mode', ['POMODORO', 'DEEP_FLOW', 'STOPWATCH']);
    nonnegative(row, ['durationMinutes']);
    try { parseInstant(row.startedAt); if (row.endedAt !== null) parseInstant(row.endedAt); }
    catch { return invalid('sesi fokus memerlukan tanggal dan jam lengkap yang valid.'); }
    if (row.rating !== null && (Number(row.rating) < 1 || Number(row.rating) > 5)) return invalid('rating fokus harus 1–5.');
    if (row.endedAt !== null && Date.parse(String(row.endedAt)) < Date.parse(String(row.startedAt))) return invalid('waktu selesai sesi mendahului mulai.');
  }
  for (const row of typed.agendaEvents) {
    ref(row, 'targetId', 'targets'); ref(row, 'projectId', 'projects'); ref(row, 'taskId', 'tasks');
    choice(row, 'eventType', ['WORK', 'PERSONAL', 'LEARNING', 'MEETING']);
    try { if (row.isAllDay) allDayDates(row.startTime, row.endTime); else { parseInstant(row.startTime); parseInstant(row.endTime); } }
    catch { return invalid('waktu agenda tidak sesuai jenisnya.'); }
    if (!String(row.title).trim() || Date.parse(String(row.endTime)) <= Date.parse(String(row.startTime))) return invalid('judul/rentang waktu agenda tidak benar.');
    nonnegative(row, ['reminderMinutes']);
  }
  for (const row of typed.taskProfiles) {
    ref(row, 'id', 'tasks'); choice(row, 'planningState', ['INBOX','READY','SOMEDAY','WAITING']);
    choice(row, 'alertMode', ['NONE','NOTIFICATION','ALARM','BOTH']);
    choice(row, 'categoryType', ['COLLEGE','WORK','PROJECT','PERSONAL']);
    if (![0,1].includes(row.estimateKnown) || !Number.isSafeInteger(row.snoozeMinutes) || row.snoozeMinutes < 1) invalid('profil tugas tidak valid.');
    if (row.executionDate !== null && !dateOnly(row.executionDate)) invalid('tanggal pengerjaan tidak valid.');
    for (const clock of [row.executionTime,row.deadlineTime]) if (clock !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) invalid('jam tugas tidak valid.');
    if ((row.executionDate === null) !== (row.executionTime === null)) invalid('tanggal dan jam pengerjaan harus berpasangan.');
    if (row.deadlineTime !== null && !ids.get('tasks')!.get(row.id)?.dueDate) invalid('jam tenggat memerlukan tanggal.');
    if (row.snoozedUntilIso !== null) { try { parseInstant(row.snoozedUntilIso); } catch { invalid('waktu tunda tidak valid.'); } }
  }
  for (const row of typed.taskSteps) { ref(row,'taskId','tasks'); if (!row.title.trim() || ![0,1].includes(row.isCompleted) || row.sortOrder < 0) invalid('langkah tugas tidak valid.'); }
  for (const row of typed.dayPlans) if (!dateOnly(row.id) || row.availableMinutes < 0 || row.availableMinutes > 1440) invalid('rencana harian tidak valid.');
  for (const row of typed.dayReviews) if (!dateOnly(row.id)) invalid('tanggal tinjauan tidak valid.');
  for (const row of typed.taskActions) { ref(row,'taskId','tasks'); if (!dateOnly(row.date) || !['SELECT','REMOVE','COMPLETE','REOPEN','SOMEDAY','WAITING','CANCEL','SCHEDULE'].includes(row.action)) invalid('keputusan tugas tidak valid.'); }
  const names = new Set<string>();
  for (const row of typed.categories) {
    const name = normalizeCategoryName(row.name);
    if (!name || names.has(name)) return invalid('nama kategori kosong/duplikat.');
    names.add(name);
  }
  for (const row of typed.userSettings) {
    if (row.key === HABITS_STORAGE_KEY) {
      try { parseHabitsJson(row.value); } catch (e) { return invalid(e instanceof Error ? e.message : 'data kebiasaan tidak valid.'); }
    }
    if (row.key === NOTES_STORAGE_KEY) {
      try { parseIdeaNotesJson(row.value); } catch (e) { return invalid(e instanceof Error ? e.message : 'data catatan ide tidak valid.'); }
    }
    if (row.key === CATEGORY_ASSIGNMENTS_KEY) {
      try { parseCategoryAssignmentsJson(row.value); } catch (e) { return invalid(e instanceof Error ? e.message : 'data pemetaan kategori tidak valid.'); }
    }
    if (row.key.startsWith(QUICK_TASK_DETAILS_PREFIX)) {
      if (!ids.get('tasks')!.has(row.key.slice(QUICK_TASK_DETAILS_PREFIX.length))) return invalid('kategori tugas mengacu pada tugas yang tidak ada.');
      try { parseQuickTaskDetails(row.value); } catch { return invalid('kategori/durasi tugas cepat tidak valid.'); }
    }
    if (row.key === MANAGED_TASKS_KEY) {
      try { parseManagedTasks(row.value); }
      catch (error) { return invalid(error instanceof Error ? error.message : 'data tugas terjadwal tidak benar.'); }
    }
    if (row.key === TIMER_KEY) {
      try {
        const timer = parseTimer(row.value);
        const session = typed.focusSessions.find(session => session.id === timer.id);
        if (timer.status === 'COMPLETED' ? !session || session.mode !== timer.mode || session.startedAt !== timer.startedAt || session.endedAt !== timer.endedAt || session.durationMinutes !== Math.floor(timer.elapsedMs / 60_000) : session !== undefined) return invalid('timer dan catatan sesi tidak konsisten.');
      } catch { return invalid('data timer aktif tidak valid.'); }
    }
    if (row.key === 'pomodoro_minutes' || row.key === 'deep_flow_minutes') {
      if (!/^\d+$/.test(String(row.value)) || Number(row.value) < 1 || Number(row.value) > 1440) return invalid('durasi pengaturan harus 1–1440 menit.');
    }
    if ((row.key === 'haptics_enabled' || row.key === 'keep_awake_enabled') && row.value !== 'true' && row.value !== 'false') return invalid('preferensi harus true/false.');
    if (row.key === 'prayer_latitude') {
      const lat = Number(row.value);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) return invalid('koordinat lintang jadwal shalat tidak valid.');
    }
    if (row.key === 'prayer_longitude') {
      const lng = Number(row.value);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) return invalid('koordinat bujur jadwal shalat tidak valid.');
    }
    if (row.key === 'prayer_reminder_enabled' && row.value !== 'true' && row.value !== 'false') {
      return invalid('status pengingat waktu shalat harus true/false.');
    }
    if (row.key === 'prayer_reminder_minutes_before') {
      if (!/^\d+$/.test(String(row.value)) || Number(row.value) < 0 || Number(row.value) > 60) {
        return invalid('jeda pengingat shalat harus 0–60 menit.');
      }
    }
    if (row.key === 'prayer_reminder_keys') {
      try {
        const parsedKeys = JSON.parse(row.value);
        const validPrayerKeys = new Set(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
        if (!Array.isArray(parsedKeys) || parsedKeys.some((k) => typeof k !== 'string' || !validPrayerKeys.has(k))) {
          return invalid('daftar waktu shalat pengingat tidak valid.');
        }
      } catch {
        return invalid('daftar waktu shalat pengingat bukan JSON valid.');
      }
    }
    if (row.key === 'custom_alarm_tracks_v1') {
      try {
        const tracks = JSON.parse(row.value);
        if (
          !Array.isArray(tracks) ||
          tracks.some(
            (t) =>
              !t ||
              typeof t !== 'object' ||
              typeof t.id !== 'string' ||
              !t.id.trim() ||
              typeof t.name !== 'string' ||
              !t.name.trim() ||
              typeof t.uri !== 'string' ||
              !t.uri.trim()
          )
        ) {
          return invalid('daftar suara alarm kustom tidak valid.');
        }
      } catch {
        return invalid('daftar suara alarm kustom bukan JSON valid.');
      }
    }
  }
  for (const row of typed.weeklySchedules) {
    try { validateWeeklySchedule(row); }
    catch (error) { return invalid(error instanceof Error ? error.message : 'jadwal rutin tidak benar.'); }
    if (row.isActive !== 0 && row.isActive !== 1) return invalid('isActive jadwal rutin harus 0 atau 1.');
    nonnegative(row, ['reminderMinutes']);
  }
  for (const row of typed.weeklyScheduleLogs) {
    ref(row, 'scheduleId', 'weeklySchedules');
    if (!dateOnly(String(row.date))) return invalid('tanggal log jadwal harus YYYY-MM-DD.');
    if (row.isCompleted !== 0 && row.isCompleted !== 1) return invalid('isCompleted log jadwal harus 0 atau 1.');
    if (row.isCancelled !== 0 && row.isCancelled !== 1) return invalid('isCancelled log jadwal harus 0 atau 1.');
  }
  return input as unknown as BackupDocument;
}

/** Only converts relationships that are unambiguous in the previous complete format. */
export function upgradeLegacyBackup(data: Record<string, unknown>): void {
  if (!Array.isArray(data.stages) || !Array.isArray(data.tasks) || !Array.isArray(data.projects) || !Array.isArray(data.focusSessions)) return invalid('tabel legacy tidak lengkap.');
  for (const stage of data.stages) {
    if (!record(stage) || Object.hasOwn(stage, 'targetId') || Object.hasOwn(stage, 'projectId')) return invalid('kolom tahapan legacy tidak sesuai.');
    stage.targetId = stage.parentType === 'TARGET' ? stage.parentId : null;
    stage.projectId = stage.parentType === 'PROJECT' ? stage.parentId : null;
  }
  for (const task of data.tasks) {
    if (!record(task)) return invalid('tugas legacy tidak sesuai.');
    if (task.projectId !== null && task.targetId !== null && data.projects.some(project => record(project) && project.id === task.projectId && project.targetId === task.targetId)) task.targetId = null;
  }
  for (const session of data.focusSessions) {
    if (!record(session) || Object.hasOwn(session, 'taskTitle')) return invalid('kolom sesi legacy tidak sesuai.');
    const task = data.tasks.find(task => record(task) && task.id === session.taskId);
    session.taskTitle = record(task) && typeof task.title === 'string' ? task.title : null;
  }
  if (!Array.isArray(data.weeklySchedules)) data.weeklySchedules = [];
  if (!Array.isArray(data.weeklyScheduleLogs)) data.weeklyScheduleLogs = [];
}

/** Import only row values from a pre-upgrade archive; archived SQL is never executed. */
function parseMigrationArchive(input: Record<string, unknown>): BackupDocument {
  if ((input.version !== 0 && input.version !== 1 && input.version !== 2) || !Array.isArray(input.tables) || typeof input.capturedAt !== 'string' || !dateText(input.capturedAt)) return invalid('versi/metadata arsip pra-migrasi tidak didukung.');
  const tables = new Map<string, Record<string, unknown>[]>();
  for (const table of input.tables) {
    if (!record(table) || typeof table.name !== 'string' || tables.has(table.name) || !TABLE_SPECS.some(spec => spec.name === table.name) || !Array.isArray(table.rows) || table.rows.some(row => !record(row))) return invalid('tabel arsip pra-migrasi tidak sesuai.');
    tables.set(table.name, table.rows);
  }
  if (
    Number(input.version) >= 1 &&
    tables.size !== TABLE_SPECS.length &&
    tables.size !== TABLE_SPECS.length - 5 &&
    !(Number(input.version) === 1 && tables.size === TABLE_SPECS.length - 7)
  ) {
    return invalid('tabel arsip versi 1 tidak lengkap.');
  }
  const data = Object.fromEntries(TABLE_SPECS.map(spec => {
    const columns = Number(input.version) >= 1 ? spec.columns : spec.columns.filter(column => !(spec.key === 'stages' && ['targetId', 'projectId'].includes(column.key)) && !(spec.key === 'focusSessions' && column.key === 'taskTitle'));
    const defaults: Record<string, unknown> = { categoryId: null, stageId: null, name: null, estimatedHours: 1, sortOrder: 0 };
    return [spec.key, (tables.get(spec.name) ?? []).map(row => {
      if (Object.keys(row).some(name => !columns.some(column => column.name === name))) return invalid('kolom legacy belum dikenal pada ' + spec.name + '.');
      return Object.fromEntries(columns.map(column => [column.key, Object.hasOwn(row, column.name) ? row[column.name] : defaults[column.key]]));
    })];
  }));
  return parseBackup(JSON.stringify({ format: 'mylife-backup', formatVersion: 1, schemaVersion: input.version === 2 ? 3 : input.version === 1 ? 2 : 1, exportedAt: input.capturedAt, data }));
}

export function summarizeBackup(backup: BackupDocument) {
  return { exportedAt: backup.exportedAt, total: TABLE_SPECS.reduce((sum, spec) => sum + backup.data[spec.key].length, 0),
    targets: backup.data.targets.length, projects: backup.data.projects.length, tasks: backup.data.tasks.length,
    stages: backup.data.stages.length, categories: backup.data.categories.length,
    sessions: backup.data.focusSessions.length, agenda: backup.data.agendaEvents.length,
    weeklySchedules: backup.data.weeklySchedules.length };
}
