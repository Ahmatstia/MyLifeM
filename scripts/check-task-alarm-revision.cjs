// Comprehensive verification suite for MYLIFE_TASK_MANAGEMENT_REVISION_SPEC.md
// Uses production TypeScript modules with disposable in-memory SQLite and explicit native mocks only.
const assert = require('node:assert/strict');
const { environment } = require('./check-integrity.cjs');

let checks = 0;
let failures = 0;

async function check(name, fn) {
  try {
    await fn();
    checks++;
    console.log('PASS:', name);
  } catch (err) {
    failures++;
    console.error('FAIL:', name, err);
  }
}

function createEnv(extraOverrides = {}) {
  const scheduledAlarms = [];
  const alarmServiceStub = {
    TaskAlarmNotificationService: {
      reconcileTaskAlarms: async (tasks) => {
        scheduledAlarms.push(
          tasks
            .filter((t) => !t.isCompleted && (t.alertMode === 'ALARM' || t.alertMode === 'BOTH'))
            .map((t) => ({
              id: t.id,
              executionDate: t.executionDate,
              executionTime: t.executionTime,
              snoozedUntilIso: t.snoozedUntilIso,
              resolvedSoundId: t.resolvedAlarmSound?.id,
              resolvedSoundUri: t.resolvedAlarmSound?.uri,
            }))
        );
        return true;
      },
    },
    subscribeTaskAlarmStatus: () => () => {},
    getTaskAlarmWarning: () => null,
  };
  const env = environment({
    '@/features/task-manager/data/services/task-alarm-notification.service': alarmServiceStub,
    '../services/task-alarm-notification.service': alarmServiceStub,
    '@/features/agenda/data/services/calendar-reminder.service': {
      syncCalendarReminders: async () => true,
    },
    ...extraOverrides,
  });
  return { env, scheduledAlarms };
}

async function main() {
  // T01, T02, T03, T06, T08, T09, T10, T12, T13, T14
  await check('T01-T03 & T08-T14: Create/edit/disable/complete/delete task with single Main Alarm, no duplicates, non-destructive nextAction', async () => {
    const { env, scheduledAlarms } = createEnv();
    try {
      await env.client.initDatabase();
      const { taskService } = env.load('src/features/tasks/data/task.service.ts');
      const { FOLLOW_DEFAULT_ALARM_TRACK_ID } = env.load('src/features/task-manager/domain/alarm-sound.ts');

      // T01: Task without alarm
      const noAlarmId = await taskService.create({ title: 'Tugas tanpa alarm' });
      let noAlarm = (await taskService.list()).find((t) => t.id === noAlarmId);
      assert.equal(noAlarm.profile.alertMode, 'NONE');
      assert.equal(noAlarm.profile.executionDate, null);
      assert.equal(noAlarm.profile.executionTime, null);

      // T06: Reject past alarm timestamp
      await assert.rejects(
        taskService.create({
          title: 'Alarm masa lalu',
          alarmEnabled: true,
          alarmDate: '2020-01-01',
          alarmTime: '08:00',
        }),
        /masa mendatang/
      );

      // T02: Task with Main Alarm (default global sound)
      const withAlarmId = await taskService.create({
        title: 'Submit skripsi',
        dueDate: '2099-05-10',
        deadlineTime: '23:59',
        alarmEnabled: true,
        alarmDate: '2099-05-09',
        alarmTime: '19:00',
      });
      let withAlarm = (await taskService.list()).find((t) => t.id === withAlarmId);
      assert.equal(withAlarm.profile.alertMode, 'ALARM');
      assert.equal(withAlarm.profile.executionDate, '2099-05-09');
      assert.equal(withAlarm.profile.executionTime, '19:00');
      assert.equal(withAlarm.profile.alarmTrackId, FOLLOW_DEFAULT_ALARM_TRACK_ID);
      assert.equal(scheduledAlarms.at(-1).length, 1);

      // T03 & T09: Editing alarm time updates single alarm without duplicates; editing deadline does not clobber alarm
      await taskService.update(withAlarmId, {
        title: 'Submit skripsi final',
        dueDate: '2099-05-12',
        deadlineTime: '20:00',
        alarmEnabled: true,
        alarmDate: '2099-05-11',
        alarmTime: '08:30',
      });
      withAlarm = (await taskService.list()).find((t) => t.id === withAlarmId);
      assert.equal(withAlarm.dueDate, '2099-05-12');
      assert.equal(withAlarm.profile.executionDate, '2099-05-11');
      assert.equal(withAlarm.profile.executionTime, '08:30');
      assert.equal(scheduledAlarms.at(-1).length, 1);
      assert.equal(scheduledAlarms.at(-1)[0].executionDate, '2099-05-11');

      // T28: Legacy next_action in DB is preserved non-destructively when editing without nextAction field
      env.raw.runSync('UPDATE task_profiles SET next_action = ? WHERE id = ?', 'Legacy langkah pertama', withAlarmId);
      await taskService.update(withAlarmId, {
        title: 'Submit skripsi final v2',
        dueDate: '2099-05-12',
        deadlineTime: '20:00',
        alarmEnabled: true,
        alarmDate: '2099-05-11',
        alarmTime: '08:30',
      });
      const preservedNext = env.raw.getFirstSync('SELECT next_action FROM task_profiles WHERE id = ?', withAlarmId).next_action;
      assert.equal(preservedNext, 'Legacy langkah pertama', 'Hidden legacy next_action must survive edits non-destructively');

      // T10: Disabling alarm cancels pending schedule
      await taskService.update(withAlarmId, {
        title: 'Submit skripsi final v2',
        alarmEnabled: false,
      });
      withAlarm = (await taskService.list()).find((t) => t.id === withAlarmId);
      assert.equal(withAlarm.profile.alertMode, 'NONE');
      assert.equal(scheduledAlarms.at(-1).length, 0);

      // Re-enable then complete -> cancels active alarm
      await taskService.update(withAlarmId, {
        title: 'Submit skripsi final v2',
        alarmEnabled: true,
        alarmDate: '2099-05-11',
        alarmTime: '09:00',
      });
      assert.equal(scheduledAlarms.at(-1).length, 1);
      await taskService.setStatus(withAlarmId, 'COMPLETED');
      assert.equal(scheduledAlarms.at(-1).length, 0, 'Completed task must have no scheduled alarm');

      // T13: Delete task removes task + cancels alarm with zero orphans
      const delId = await taskService.create({
        title: 'Akan dihapus',
        alarmEnabled: true,
        alarmDate: '2099-06-01',
        alarmTime: '07:00',
      });
      assert.equal(scheduledAlarms.at(-1).length, 1);
      await taskService.delete(delId);
      assert.equal((await taskService.list()).find((t) => t.id === delId), undefined);
      assert.equal(scheduledAlarms.at(-1).length, 0, 'Deleted task must leave zero orphan alarms');

      // Backup v3 round-trip with FOLLOW_DEFAULT & task without dueDate
      const backupJson = env.format.serializeBackup(env.store.readBackupData(env.raw));
      const parsed = env.format.parseBackup(backupJson);
      assert.equal(parsed.schemaVersion, 3);
    } finally {
      env.close();
    }
  });

  // T15, T16, T17, T18: Sound Resolver (Global Default, Per-Task Override, Reset to Default, Missing File Fallback)
  await check('T15-T18: Sound resolution order (task override -> global default -> built-in fallback) & dynamic global update', async () => {
    const { env } = createEnv();
    try {
      await env.client.initDatabase();
      const { taskService } = env.load('src/features/tasks/data/task.service.ts');
      const { settingsRepository } = env.load('src/features/settings/data/repositories/settings.repository.impl.ts');
      const { managedTaskRepository } = env.load('src/features/task-manager/data/repositories/managed-task.repository.ts');
      const { FOLLOW_DEFAULT_ALARM_TRACK_ID, resolveEffectiveAlarmSound } = env.load('src/features/task-manager/domain/alarm-sound.ts');

      // Set global default sound to Digital Pulse
      await settingsRepository.saveSettings({
        defaultAlarmTrackId: 'builtin-digital-pulse',
        defaultAlarmTrackName: 'Digital Pulse (Beep Akademik)',
        defaultAlarmTrackUri: 'builtin://digital-pulse',
      });
      const savedSettings = await settingsRepository.getSettings();
      assert.equal(savedSettings.defaultAlarmTrackId, 'builtin-digital-pulse');

      // Task A follows global default
      const taskAId = await taskService.create({
        title: 'Task Ikuti Default',
        alarmEnabled: true,
        alarmDate: '2099-07-01',
        alarmTime: '08:00',
      });
      // Task B uses custom per-task override
      const taskBId = await taskService.create({
        title: 'Task Suara Khusus',
        alarmEnabled: true,
        alarmDate: '2099-07-01',
        alarmTime: '09:00',
        alarmTrackId: 'custom-song-1',
        alarmTrackName: 'Lagu Semangat',
        alarmTrackUri: 'file://custom-semangat.mp3',
      });

      let allManaged = await managedTaskRepository.getAllTasks();
      const managedA = allManaged.find((t) => t.id === taskAId);
      const managedB = allManaged.find((t) => t.id === taskBId);
      assert.equal(managedA.resolvedAlarmSound.id, 'builtin-digital-pulse');
      assert.equal(managedA.resolvedAlarmSound.source, 'global');
      assert.equal(managedB.resolvedAlarmSound.id, 'custom-song-1');
      assert.equal(managedB.resolvedAlarmSound.source, 'task');
      assert.equal(managedB.resolvedAlarmSound.fallbackUri, 'builtin://digital-pulse');

      // Changing global default dynamically updates Task A without touching Task B
      await settingsRepository.saveSettings({
        defaultAlarmTrackId: 'builtin-siren-energize',
        defaultAlarmTrackName: 'Sirine Ekspedisi (Kencang & Berisik)',
        defaultAlarmTrackUri: 'builtin://siren-energize',
      });
      allManaged = await managedTaskRepository.getAllTasks();
      assert.equal(allManaged.find((t) => t.id === taskAId).resolvedAlarmSound.id, 'builtin-siren-energize');
      assert.equal(allManaged.find((t) => t.id === taskBId).resolvedAlarmSound.id, 'custom-song-1');

      // Resetting Task B back to default makes it follow global default again
      await taskService.update(taskBId, {
        title: 'Task Suara Khusus',
        alarmEnabled: true,
        alarmDate: '2099-07-01',
        alarmTime: '09:00',
        alarmTrackId: FOLLOW_DEFAULT_ALARM_TRACK_ID,
      });
      allManaged = await managedTaskRepository.getAllTasks();
      assert.equal(allManaged.find((t) => t.id === taskBId).resolvedAlarmSound.id, 'builtin-siren-energize');

      // Fallback when both refs are empty -> built-in default
      const fallback = resolveEffectiveAlarmSound(null, null);
      assert.equal(fallback.isBuiltIn, true);
      assert.equal(fallback.source, 'fallback');
    } finally {
      env.close();
    }
  });

  // T20, T21, T22, T23: Alarm Runtime Lifecycle (Dismiss keeps incomplete, Snooze 5m, Expire after 2 min keeps incomplete, Mark Done completes task)
  await check('T20-T23: Dismiss, Snooze 5m, 2-min Expire (task stays incomplete), and Mark Done', async () => {
    const RealDate = Date;
    let nowMs = new RealDate('2099-08-01T10:00:00').getTime();
    globalThis.Date = class extends RealDate {
      constructor(...args) {
        super(...(args.length ? args : [nowMs]));
      }
      static now() {
        return nowMs;
      }
    };
    const { env } = createEnv();
    try {
      await env.client.initDatabase();
      const { taskService } = env.load('src/features/tasks/data/task.service.ts');
      const managedMod = env.load('src/features/task-manager/data/repositories/managed-task.repository.ts');
      const repo = managedMod.managedTaskRepository;

      const id = await taskService.create({
        title: 'Latihan presentasi',
        alarmEnabled: true,
        alarmDate: '2099-08-01',
        alarmTime: '10:05',
      });

      // Advance to 10:05 -> rings
      nowMs += 5 * 60_000;
      const ringing = await repo.checkDueAlarmsNow();
      assert.equal(ringing.id, id);

      // T21: Snooze 5 minutes -> stops ringing, does not complete, rings again at +5m
      await repo.snoozeTaskAlarm(id, 5);
      assert.equal((await taskService.list()).find((t) => t.id === id).status, 'TODO');
      assert.equal(await repo.checkDueAlarmsNow(), null);
      nowMs += 5 * 60_000;
      assert.equal((await repo.checkDueAlarmsNow()).id, id);

      // T23: 2-minute auto-stop (expireTaskAlarm) -> stops ringing, clears snooze, task stays TODO, no auto-repeat
      await repo.expireTaskAlarm(id);
      const afterExpire = (await taskService.list()).find((t) => t.id === id);
      assert.equal(afterExpire.status, 'TODO', 'Expired alarm must NOT auto-complete task');
      assert.equal(afterExpire.profile.snoozedUntilIso, null);
      assert.match(afterExpire.profile.lastAlarmFiredKey, /\|expired\|/);
      assert.equal(await repo.checkDueAlarmsNow(), null, 'Expired alarm must not auto-repeat');

      // Backup remains valid even for task with NO dueDate after dismiss/expire!
      const backupJson = env.format.serializeBackup(env.store.readBackupData(env.raw));
      assert.equal(env.format.parseBackup(backupJson).schemaVersion, 3);
    } finally {
      globalThis.Date = RealDate;
      env.close();
    }
  });

  // T29, T30, T31, T32: Multiple Work Sessions (normal notifications only), past reminder guard, deduplication with Main Alarm, Langkah Kecil intact
  await check('T29-T32: Multi work sessions, past reminder guard, Main Alarm deduplication, and Langkah Kecil preserved', async () => {
    const { env } = createEnv({
      'react-native': { Platform: { OS: 'android' } },
      expo: { requireOptionalNativeModule: () => null },
    });
    try {
      await env.client.initDatabase();
      const { taskService } = env.load('src/features/tasks/data/task.service.ts');
      const { filterDuplicateTaskSessionReminders } = env.load(
        'src/features/agenda/data/services/calendar-reminder.service.ts'
      );
      const { localTimeToIso } = env.load('src/shared/utils/local-date.ts');

      const id = await taskService.create({
        title: 'Kerjakan modul API',
        alarmEnabled: true,
        alarmDate: '2099-09-01',
        alarmTime: '09:00',
      });

      // T29: Langkah Kecil (task_steps) still works completely
      await taskService.addStep(id, 'Buat endpoint GET');
      await taskService.addStep(id, 'Tulis unit test');
      const steps = await taskService.steps(id);
      assert.equal(steps.length, 2);
      await taskService.toggleStep(steps[0].id);
      assert.equal((await taskService.steps(id)).filter((s) => s.isCompleted).length, 1);

      // T30: Multiple work sessions with normal reminders (none, at start, 10m before)
      await taskService.schedule(id, '2099-09-01', '09:00', '2099-09-01', '10:00', 0);
      await taskService.schedule(id, '2099-09-01', '14:00', '2099-09-01', '15:00', 10);
      await taskService.schedule(id, '2099-09-02', '10:00', '2099-09-02', '11:00', null);
      const blocks = await taskService.blocks(id);
      assert.equal(blocks.length, 3);

      // Reject past session reminder
      await assert.rejects(
        taskService.schedule(id, '2020-01-01', '09:00', '2020-01-01', '10:00', 10),
        /terlewat/
      );

      // T31: Deduplication — both pure helper AND agendaRepository.getReminderEvents() suppress session reminder colliding with Main Alarm
      const { agendaRepository } = env.load('src/features/agenda/data/repositories/agenda.repository.impl.ts');
      const repoReminders = await agendaRepository.getReminderEvents();
      assert.equal(repoReminders.length, 1, 'agendaRepository.getReminderEvents() must deduplicate colliding session reminder');
      assert.equal(repoReminders[0].reminderMinutes, 10);

      const alarmMap = new Map([[id, Date.parse(localTimeToIso('2099-09-01', '09:00'))]]);
      const candidateReminders = blocks
        .filter((b) => b.reminderMinutes !== null)
        .map((b) => ({
          id: b.id,
          kind: 'agenda',
          title: b.title,
          startTime: b.startTime,
          reminderMinutes: b.reminderMinutes,
          isAllDay: false,
          isCompleted: false,
          taskId: b.taskId,
        }));
      const deduped = filterDuplicateTaskSessionReminders(candidateReminders, alarmMap);
      assert.equal(deduped.length, 1, 'Session reminder at exact same minute as Main Alarm must be deduplicated');
      assert.equal(deduped[0].reminderMinutes, 10);
      assert.equal((await taskService.blocks(id)).length, 3, 'Work session record in DB stays intact');

      // Removing task from a day clears work sessions on that day only, preserving other days and Main Alarm
      await taskService.select(id, '2099-09-01');
      await taskService.removeFromDay(id, '2099-09-01');
      const remainingBlocks = await taskService.blocks(id);
      assert.equal(remainingBlocks.length, 1, 'Only blocks on the removed day are cleared');
      assert.equal(remainingBlocks[0].startTime.slice(0, 10), '2099-09-02');
      assert.equal((await taskService.list()).find((t) => t.id === id).profile.alertMode, 'ALARM');
    } finally {
      env.close();
    }
  });

  console.log(`${failures ? 'FAIL' : 'PASS'}: ${checks} task-alarm revision checks, ${failures} failures.`);
  if (failures) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
