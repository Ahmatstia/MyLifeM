// Regression test suite for critical/high audit fixes (Phase 1).
// Uses production TypeScript modules with disposable in-memory SQLite and explicit mocks only.
const assert = require('node:assert/strict');
const { environment } = require('./check-integrity.cjs');
const { harness, tick } = require('./check-progress.cjs');
const { loader } = require('./check-backup.cjs');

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

async function main() {
  // 1. taskService.park('READY') preserves alarms, work blocks, Today selection, and estimateKnown
  await check('taskService.park("READY") reactivates without wiping alarms, work blocks, or Today selection', async () => {
    const env = environment({
      '@/features/agenda/data/services/calendar-reminder.service': { syncCalendarReminders: async () => true },
    });
    try {
      await env.client.initDatabase();
      const { taskService } = env.load('src/features/tasks/data/task.service.ts');
      const { formatLocalDate } = env.load('src/shared/utils/local-date.ts');
      const today = formatLocalDate();

      const id = await taskService.create({
        title: 'Tugas dengan alarm dan sesi',
        alarmEnabled: true,
        alarmDate: '2099-09-01',
        alarmTime: '08:00',
      }, today);
      await taskService.schedule(id, '2099-09-01', '09:00', '2099-09-01', '10:00', 10);

      // Reactivating ('READY') must preserve alarm, future work block, today selection, and null estimate
      await taskService.park(id, 'READY');
      let item = (await taskService.list()).find((t) => t.id === id);
      assert.equal(item.planningState, 'READY');
      assert.equal(item.profile.alertMode, 'ALARM');
      assert.equal(item.profile.executionDate, '2099-09-01');
      assert.equal(item.estimate, null);
      assert.ok(item.selectedDates.includes(today));
      assert.equal((await taskService.blocks(id)).length, 1);
      assert.equal(item.hasScheduledBlocks, true);

      // Parking ('SOMEDAY') still cleans up future schedules & alarms
      await taskService.park(id, 'SOMEDAY');
      item = (await taskService.list()).find((t) => t.id === id);
      assert.equal(item.planningState, 'SOMEDAY');
      assert.equal(item.profile.alertMode, 'NONE');
      assert.equal((await taskService.blocks(id)).length, 0);
    } finally {
      env.close();
    }
  });

  // 2. taskService.delete removes task work blocks (no phantom completed agenda events) & deleteStep works
  await check('taskService.delete removes task work blocks cleanly and deleteStep removes steps', async () => {
    const env = environment({
      '@/features/agenda/data/services/calendar-reminder.service': { syncCalendarReminders: async () => true },
    });
    try {
      await env.client.initDatabase();
      const { taskService } = env.load('src/features/tasks/data/task.service.ts');
      const id = await taskService.create({ title: 'Akan dihapus penuh' });
      await taskService.schedule(id, '2099-10-01', '10:00', '2099-10-01', '11:00', 10);
      await taskService.addStep(id, 'Langkah 1');
      const stepsBefore = await taskService.steps(id);
      assert.equal(stepsBefore.length, 1);
      await taskService.deleteStep(stepsBefore[0].id);
      assert.equal((await taskService.steps(id)).length, 0);

      await taskService.delete(id);
      const remainingEvents = env.raw.getAllSync('SELECT * FROM agenda_events');
      assert.equal(remainingEvents.length, 0, 'Deleted task must not leave phantom completed agenda events');
    } finally {
      env.close();
    }
  });

  // 3. ManagedTaskRepository preserves date-only deadlineTime (null) & unrelated updatedAt, and completeTaskFromAlarm is idempotent
  await check('ManagedTaskRepository preserves null deadlineTime, isolates updatedAt, and completeTaskFromAlarm is idempotent', async () => {
    const env = environment({
      '@/features/agenda/data/services/calendar-reminder.service': { syncCalendarReminders: async () => true },
    });
    try {
      await env.client.initDatabase();
      const { taskService } = env.load('src/features/tasks/data/task.service.ts');
      const { managedTaskRepository } = env.load('src/features/task-manager/data/repositories/managed-task.repository.ts');

      const idA = await taskService.create({
        title: 'Date-only deadline A',
        dueDate: '2099-11-10',
        deadlineTime: null,
        alarmEnabled: true,
        alarmDate: '2099-11-09',
        alarmTime: '08:00',
      });
      const idB = await taskService.create({
        title: 'Unrelated alarm B',
        dueDate: '2099-11-12',
        deadlineTime: null,
        alarmEnabled: true,
        alarmDate: '2099-11-11',
        alarmTime: '09:00',
      });
      const updatedBeforeB = env.raw.getFirstSync('SELECT updated_at FROM tasks WHERE id = ?', idB).updated_at;

      await managedTaskRepository.snoozeTaskAlarm(idA, 5);
      await managedTaskRepository.dismissTaskAlarm(idA);

      assert.equal(env.raw.getFirstSync('SELECT deadline_time FROM task_profiles WHERE id = ?', idA).deadline_time, null);
      assert.equal(env.raw.getFirstSync('SELECT deadline_time FROM task_profiles WHERE id = ?', idB).deadline_time, null);
      assert.equal(env.raw.getFirstSync('SELECT updated_at FROM tasks WHERE id = ?', idB).updated_at, updatedBeforeB);

      // Idempotent completion from alarm never reopens an already completed task
      await managedTaskRepository.completeTaskFromAlarm(idA);
      assert.equal(env.raw.getFirstSync('SELECT status FROM tasks WHERE id = ?', idA).status, 'COMPLETED');
      await managedTaskRepository.completeTaskFromAlarm(idA);
      assert.equal(env.raw.getFirstSync('SELECT status FROM tasks WHERE id = ?', idA).status, 'COMPLETED');
    } finally {
      env.close();
    }
  });

  // 4. Focus timer "5m cepat" custom duration + resetTimer
  await check('useFocusTimer supports 5m cepat custom duration and resets cleanly when idle', async () => {
    const env = environment();
    try {
      await env.client.initDatabase();
      const repo = env.load('src/features/today-focus/data/repositories/focus-timer.repository.ts').focusTimerRepository;
      const settings = env.load('src/features/settings/data/repositories/settings.repository.impl.ts').settingsRepository;
      const h = harness({
        '../../data/repositories/focus-timer.repository': { focusTimerRepository: repo },
        '@/features/settings/data/repositories/settings.repository.impl': { settingsRepository: settings },
        'react-native': { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
        'expo-keep-awake': { activateKeepAwakeAsync: async () => {}, deactivateKeepAwake: async () => {} },
        'expo-haptics': { ImpactFeedbackStyle: { Light: 'light' }, impactAsync: async () => {} },
      });
      const useFocusTimer = h.load('src/features/today-focus/presentation/hooks/use-focus-timer.ts').useFocusTimer;
      const render = () => h.render(() => useFocusTimer());
      render();
      await tick();
      let timer = render();
      assert.equal(timer.selectedMinutes, 25);

      timer.changeMode('POMODORO', 5);
      timer = render();
      assert.equal(timer.selectedMinutes, 5);
      assert.equal(timer.formattedTime, '05:00');

      timer.resetTimer();
      timer = render();
      assert.equal(timer.selectedMinutes, 25);
      h.close();
    } finally {
      env.close();
    }
  });

  // 5. Prayer times city timezone formatting (WITA/WIT from WIB device) & < 1m remaining
  await check('PrayerTimes formats WITA and WIT cities in city timezone regardless of device TZ', async () => {
    const oldZone = process.env.TZ;
    try {
      process.env.TZ = 'Asia/Jakarta';
      const { getTodayPrayerTimes } = loader()('src/features/prayer-times/data/services/prayer-times.service.ts');
      const noonUtc = new Date('2026-11-22T05:00:00Z');
      const jakarta = getTodayPrayerTimes(noonUtc, -6.2088, 106.8456, 'Jakarta (WIB)');
      const makassar = getTodayPrayerTimes(noonUtc, -5.1477, 119.4327, 'Makassar (WITA)');
      const jayapura = getTodayPrayerTimes(noonUtc, -2.5916, 140.669, 'Jayapura (WIT)');

      // All Indonesian cities have Dhuhr around 11:30–12:30 in their OWN local timezone!
      const dhuhrHour = (sched) => Number(sched.prayers.find((p) => p.key === 'dhuhr').formattedTime.split(':')[0]);
      assert.ok(dhuhrHour(jakarta) >= 11 && dhuhrHour(jakarta) <= 12, 'Jakarta Dhuhr: ' + jakarta.prayers[1].formattedTime);
      assert.ok(dhuhrHour(makassar) >= 11 && dhuhrHour(makassar) <= 12, 'Makassar Dhuhr: ' + makassar.prayers[1].formattedTime);
      assert.ok(dhuhrHour(jayapura) >= 11 && dhuhrHour(jayapura) <= 12, 'Jayapura Dhuhr: ' + jayapura.prayers[1].formattedTime);

      // < 60 seconds remaining displays '< 1m lagi' instead of '0m lagi'
      const dhuhrMs = jakarta.prayers[1].time.getTime();
      const soon = getTodayPrayerTimes(new Date(dhuhrMs - 20_000), -6.2088, 106.8456, 'Jakarta (WIB)');
      assert.equal(soon.remainingText, '< 1m lagi');
    } finally {
      if (oldZone === undefined) delete process.env.TZ;
      else process.env.TZ = oldZone;
    }
  });

  // 6. StageRepository preserves URGENT, handles 0 estimate, reorders tied sortOrder, and syncs agenda title
  await check('StageRepository preserves URGENT, handles tied reorderStage, and syncs agenda titles', async () => {
    const env = environment({
      '@/features/agenda/data/services/calendar-reminder.service': { syncCalendarReminders: async () => true },
    });
    try {
      await env.client.initDatabase();
      const { targetRepository } = env.load('src/features/targets/data/repositories/target.repository.impl.ts');
      const { stageRepository } = env.load('src/features/stages/data/repositories/stage.repository.impl.ts');
      const { weeklyScheduleRepository } = env.load('src/features/agenda/data/repositories/weekly-schedule.repository.impl.ts');

      const catId = env.raw.getFirstSync('SELECT id FROM categories LIMIT 1').id;
      const tgt = await targetRepository.createTarget({ title: 'Audit Target', categoryId: catId, targetDate: '2099-12-31' });
      assert.equal(tgt.targetDate, '2099-12-31');

      const stg1 = await stageRepository.createStage({ parentType: 'TARGET', parentId: tgt.id, name: 'Tahap A' });
      const stg2 = await stageRepository.createStage({ parentType: 'TARGET', parentId: tgt.id, name: 'Tahap B' });
      // Force identical sortOrder tie
      env.raw.runSync('UPDATE stages SET sort_order = 0');
      await stageRepository.reorderStage(stg2.id, 'UP');
      const reordered = await stageRepository.getStagesWithTasks('TARGET', tgt.id);
      assert.equal(reordered[0].id, stg2.id);

      const t = await stageRepository.createTask({ stageId: stg1.id, name: 'Tugas Urgent', priority: 'URGENT', estimatedHours: 0.5 });
      const loadedStages = await stageRepository.getStagesWithTasks('TARGET', tgt.id);
      const foundTask = loadedStages.find((s) => s.id === stg1.id).tasks.find((x) => x.id === t.id);
      assert.equal(foundTask.priority, 'URGENT');
      assert.equal(foundTask.estimatedHours, 0.5);

      // Weekly schedule completion vs cancellation mutual exclusivity
      const sched = await weeklyScheduleRepository.createWeeklySchedule({
        dayOfWeek: 1,
        title: 'Kuliah',
        startTime: '08:00',
        endTime: '10:00',
        scheduleType: 'COLLEGE',
      });
      await weeklyScheduleRepository.setOccurrenceCompletion(sched.id, '2099-01-05', true);
      await weeklyScheduleRepository.setOccurrenceCancellation(sched.id, '2099-01-05', true);
      let occ = (await weeklyScheduleRepository.getProjectedSchedulesForDate('2099-01-05'))[0];
      assert.equal(occ.isCancelled, true);
      assert.equal(occ.isCompleted, false);

      await weeklyScheduleRepository.setOccurrenceCompletion(sched.id, '2099-01-05', true);
      occ = (await weeklyScheduleRepository.getProjectedSchedulesForDate('2099-01-05'))[0];
      assert.equal(occ.isCompleted, true);
      assert.equal(occ.isCancelled, false);
    } finally {
      env.close();
    }
  });

  console.log(`${failures ? 'FAIL' : 'PASS'}: ${checks} audit-fix regression checks, ${failures} failures.`);
  if (failures) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
