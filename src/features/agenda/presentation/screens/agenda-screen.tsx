import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { View, Pressable, StyleSheet, Alert } from 'react-native';
import {
  CalendarDays,
  Plus,
} from 'lucide-react-native';
import { colors } from '@/theme/colors';
import { todayColors as c } from '@/theme/today';
import { space, radius, fontFamily } from '@/theme/tokens';
import {
  Screen,
  AppText,
  Banner,
  EmptyState,
  PillTabs,
} from '@/shared/ui';
import { useAgenda } from '../hooks/use-agenda';
import { useWeeklySchedules } from '../hooks/use-weekly-schedules';
import { DateStripHeader } from '../components/date-strip-header';
import { TimelineEventCard } from '../components/timeline-event-card';
import { AddEventModal } from '../components/add-event-modal';
import { WeeklyOccurrenceCard } from '../components/weekly-occurrence-card';
import { DailyRoutineChecklist } from '../components/daily-routine-checklist';
import { WeeklyScheduleManager } from '../components/weekly-schedule-manager';
import { AddEditWeeklyScheduleModal } from '../components/add-edit-weekly-schedule-modal';
import { useOpenAddFromParam } from '@/shared/hooks/use-open-add-from-param';
import { conflictingEventIds } from '../../domain/agenda-time';
import type {
  WeeklyScheduleEntity,
  WeeklyScheduleType,
} from '../../domain/entities/weekly-schedule.entity';
import { getDayOfWeekFromDate } from '../../domain/entities/weekly-schedule.entity';
import { isDateOnly } from '@/shared/utils/local-date';

export const AgendaScreen: React.FC = () => {
  const { date: routeDate } = useLocalSearchParams<{ date?: string }>();
  const [viewMode, setViewMode] = useState<'DAILY' | 'WEEKLY_MASTER'>('DAILY');
  const [timelineFilter] = useState<'ALL' | 'COMMITMENT' | 'ROUTINE'>('ALL');

  const {
    selectedDate,
    setSelectedDate,
    todayDate,
    events = [],
    weeklyOccurrences = [],
    isLoading: isAgendaLoading,
    error: agendaError,
    refresh: refreshAgenda,
    addEvent,
    toggleEvent,
    removeEvent,
    toggleWeeklyOccurrence,
    toggleWeeklyOccurrenceCancellation,
  } = useAgenda();

  useEffect(() => {
    if (typeof routeDate === 'string' && isDateOnly(routeDate)) setSelectedDate(routeDate);
  }, [routeDate, setSelectedDate]);

  const {
    schedulesByDay = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] },
    selectedDay = 1,
    setSelectedDay = () => {},
    isLoading: isWeeklyLoading,
    error: weeklyError,
    refresh: refreshWeekly,
    addSchedule,
    addSchedulesForDays,
    editSchedule,
    removeSchedule,
  } = useWeeklySchedules();

  const [isAddEventModalVisible, setIsAddEventModalVisible] = useState(false);
  const [isWeeklyModalVisible, setIsWeeklyModalVisible] = useState(false);
  const [editingWeeklySchedule, setEditingWeeklySchedule] = useState<
    WeeklyScheduleEntity | undefined
  >(undefined);
  const [weeklyModalDefaultDay, setWeeklyModalDefaultDay] = useState(1);
  const [weeklyModalInitialType, setWeeklyModalInitialType] = useState<
    WeeklyScheduleType | undefined
  >(undefined);

  useOpenAddFromParam(() => {
    if (viewMode === 'DAILY') {
      router.push({ pathname: '/agenda/new', params: { date: selectedDate } });
    } else {
      setEditingWeeklySchedule(undefined);
      setWeeklyModalDefaultDay(selectedDay);
      setWeeklyModalInitialType(undefined);
      setIsWeeklyModalVisible(true);
    }
  });

  // Tampilkan seluruh agenda & blok waktu pengerjaan tugas pada tanggal terpilih
  const calendarEvents = events;
  const allDay = calendarEvents.filter((event) => event.isAllDay);
  const timed = calendarEvents.filter((event) => !event.isAllDay);
  const activeOccurrences = weeklyOccurrences.filter((occ) => !occ.isCancelled);
  const conflictCandidates = [
    ...calendarEvents,
    ...activeOccurrences.map((occ) => ({
      id: `weekly-${occ.schedule.id}`,
      title: occ.schedule.title,
      description: null,
      targetId: null,
      projectId: null,
      taskId: null,
      startTime: occ.startIso,
      endTime: occ.endIso,
      isAllDay: false,
      eventType: 'WORK' as const,
      location: occ.schedule.location,
      reminderMinutes: occ.schedule.reminderMinutes,
      isCompleted: occ.isCompleted,
      createdAt: occ.schedule.createdAt,
      updatedAt: occ.schedule.updatedAt,
    })),
  ];
  const conflicts = conflictingEventIds(conflictCandidates);

  const handleDeleteAgenda = (id: string, title: string) => {
    Alert.alert('Hapus agenda?', title, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus agenda', style: 'destructive', onPress: () => removeEvent(id) },
    ]);
  };

  const handleOpenAddWeekly = (day: number, type?: WeeklyScheduleType) => {
    setEditingWeeklySchedule(undefined);
    setWeeklyModalDefaultDay(day);
    setWeeklyModalInitialType(type);
    setIsWeeklyModalVisible(true);
  };

  const handleOpenEditWeekly = (schedule: WeeklyScheduleEntity) => {
    setEditingWeeklySchedule(schedule);
    setWeeklyModalDefaultDay(schedule.dayOfWeek);
    setWeeklyModalInitialType(schedule.scheduleType);
    setIsWeeklyModalVisible(true);
  };

  const routineOccurrences = weeklyOccurrences.filter(
    (occ) => occ.schedule.scheduleType === 'ROUTINE'
  );
  const commitmentOccurrences = weeklyOccurrences.filter(
    (occ) => occ.schedule.scheduleType !== 'ROUTINE'
  );

  const [selY, selM, selD] = selectedDate.split('-').map(Number);
  const shortDateLabel = new Date(selY, selM - 1, selD).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
  const totalDayTasks = calendarEvents.length + activeOccurrences.length;

  return (
    <Screen
      scrollable
      insideTabs
      style={styles.screenBg}
      floatingAction={
        <Pressable
          onPress={() => {
            if (viewMode === 'DAILY') {
              router.push({ pathname: '/agenda/new', params: { date: selectedDate } });
            } else {
              handleOpenAddWeekly(selectedDay);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={
            viewMode === 'DAILY' ? 'Tambah Agenda Baru' : 'Tambah Jadwal Tetap Baru'
          }
          style={({ pressed }) => [styles.fabSquare, pressed && styles.pressed]}
        >
          <Plus size={space[6]} color={c.card} />
        </Pressable>
      }
      overlay={
        <>
          {isAddEventModalVisible && (
            <AddEventModal
              visible
              onClose={() => setIsAddEventModalVisible(false)}
              onSubmit={addEvent}
              selectedDate={selectedDate}
            />
          )}

          <AddEditWeeklyScheduleModal
            visible={isWeeklyModalVisible}
            initialData={editingWeeklySchedule}
            defaultDayOfWeek={weeklyModalDefaultDay}
            initialScheduleType={weeklyModalInitialType}
            onClose={() => {
              setIsWeeklyModalVisible(false);
              setEditingWeeklySchedule(undefined);
              setWeeklyModalInitialType(undefined);
            }}
            onSubmit={async (input, days) => {
              let ok = false;
              if (editingWeeklySchedule) {
                ok = await editSchedule(editingWeeklySchedule.id, input);
              } else if (days && days.length > 1 && addSchedulesForDays) {
                ok = await addSchedulesForDays(days, input);
              } else {
                ok = await addSchedule(input);
              }
              if (ok && refreshAgenda) await refreshAgenda();
              return ok;
            }}
          />
        </>
      }
    >
      <View style={styles.editorialHeader}>
        <View style={styles.editorialCopy}>
          <AppText variant="labelSmall" style={styles.eyebrow}>
            JADWAL & RUTINITAS
          </AppText>
          <AppText variant="displayMedium" accessibilityRole="header" style={styles.header}>
            Kalender
          </AppText>
        </View>
        {viewMode === 'DAILY' && totalDayTasks > 0 && (
          <View style={styles.dayCountBadge}>
            <AppText
              variant="labelSmall"
              tabularNums
              color={c.skyInk}
              style={{ fontFamily: fontFamily.semibold }}
            >
              {totalDayTasks} jadwal
            </AppText>
          </View>
        )}
      </View>

      <PillTabs
        options={[
          { value: 'DAILY', label: 'Kalender Harian' },
          { value: 'WEEKLY_MASTER', label: 'Jadwal Rutin' },
        ]}
        value={viewMode}
        onChange={setViewMode}
      />

        {viewMode === 'DAILY' && (
          <>
            <DateStripHeader
              selectedDate={selectedDate}
              todayDate={todayDate}
              onSelectDate={setSelectedDate}
            />

            <View style={styles.agendaHeading}>
              <View style={styles.agendaCopy}>
                <AppText variant="titleLarge" accessibilityRole="header" style={styles.dateTitle}>
                  {selectedDate === todayDate ? 'Hari ini, ' : 'Agenda '}{shortDateLabel}
                </AppText>
                <AppText variant="bodySmall" color={c.muted}>{totalDayTasks} kegiatan terjadwal</AppText>
              </View>
            </View>

            {!isAgendaLoading && !agendaError && conflicts.size > 0 && (
              <Banner
                variant="info"
                message="Ada agenda dengan waktu bertumpuk. Periksa jam mulai dan selesai."
                style={styles.notice}
              />
            )}

            {agendaError && (
              <Banner
                variant="error"
                message={agendaError}
                actionText="Coba lagi"
                onActionPress={refreshAgenda}
                style={styles.notice}
              />
            )}

            {isAgendaLoading ? (
              <View style={styles.loading}>
                <View style={styles.placeholder} />
                <AppText color="onSurfaceVariant">Memuat agenda…</AppText>
              </View>
            ) : (
              !agendaError && (
                <>
                  {/* 1. RITME KESEHARIAN */}
                  {timelineFilter !== 'COMMITMENT' && routineOccurrences.length > 0 && (
                    <DailyRoutineChecklist
                      routines={routineOccurrences}
                      onToggleComplete={(id, currentCompleted) =>
                        toggleWeeklyOccurrence(id, currentCompleted)
                      }
                      onToggleCancelled={(id, currentCancelled) =>
                        toggleWeeklyOccurrenceCancellation(id, currentCancelled)
                      }
                      onAddRoutine={() =>
                        handleOpenAddWeekly(getDayOfWeekFromDate(selectedDate), 'ROUTINE')
                      }
                    />
                  )}

                  {/* 2. JADWAL RUTIN */}
                  {timelineFilter !== 'ROUTINE' && commitmentOccurrences.length > 0 && (
                    <View style={styles.groupSection}>
                      {commitmentOccurrences.map((occ) => (
                        <WeeklyOccurrenceCard
                          key={occ.schedule.id}
                          occurrence={occ}
                          onToggleComplete={() =>
                            toggleWeeklyOccurrence(occ.schedule.id, occ.isCompleted)
                          }
                          onToggleCancelled={() =>
                            toggleWeeklyOccurrenceCancellation(occ.schedule.id, occ.isCancelled)
                          }
                        />
                      ))}
                    </View>
                  )}

                  {/* 3. SEPANJANG HARI */}
                  {timelineFilter !== 'ROUTINE' && allDay.length > 0 && (
                    <View style={styles.groupSection}>
                      {allDay.map((event) => (
                        <TimelineEventCard
                          key={event.id}
                          event={event}
                          onToggleComplete={() => toggleEvent(event.id, event.isCompleted)}
                          onDelete={() => handleDeleteAgenda(event.id, event.title)}
                        />
                      ))}
                    </View>
                  )}

                  {/* 4. AGENDA WAKTU KHUSUS */}
                  {timelineFilter !== 'ROUTINE' && timed.length > 0 && (
                    <View style={styles.groupSection}>
                      {timed.map((event) => (
                        <TimelineEventCard
                          key={event.id}
                          event={event}
                          selectedDate={selectedDate}
                          hasConflict={conflicts.has(event.id)}
                          onToggleComplete={() => toggleEvent(event.id, event.isCompleted)}
                          onDelete={() => handleDeleteAgenda(event.id, event.title)}
                        />
                      ))}
                    </View>
                  )}

                  {weeklyOccurrences.length === 0 && events.length === 0 && (
                    <EmptyState
                      title="Belum ada kegiatan"
                      description="Pilih jam untuk kegiatan pertama pada tanggal ini."
                      customIcon={<CalendarDays size={space[6]} color={colors.primary} />}
                      actionTitle="Jadwalkan kegiatan"
                      onActionPress={() =>
                        router.push({ pathname: '/agenda/new', params: { date: selectedDate } })
                      }
                    />
                  )}
                </>
              )
            )}
          </>
        )}

        {viewMode === 'WEEKLY_MASTER' && (
          <>
            {weeklyError && (
              <Banner
                variant="error"
                message={weeklyError}
                actionText="Coba lagi"
                onActionPress={refreshWeekly}
                style={styles.notice}
              />
            )}

            {isWeeklyLoading ? (
              <View style={styles.loading}>
                <View style={styles.placeholder} />
                <AppText color="onSurfaceVariant">Memuat jadwal rutin mingguan…</AppText>
              </View>
            ) : (
              <WeeklyScheduleManager
                schedulesByDay={schedulesByDay}
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
                onAddSchedule={handleOpenAddWeekly}
                onEditSchedule={handleOpenEditWeekly}
                onDeleteSchedule={async (id) => {
                  const ok = await removeSchedule(id);
                  if (ok && refreshAgenda) await refreshAgenda();
                  return ok;
                }}
              />
            )}
          </>
        )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: { backgroundColor: c.paper },
  editorialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  editorialCopy: { flex: 1, gap: 2 },
  eyebrow: {
    color: c.muted,
    letterSpacing: 0.9,
    fontFamily: fontFamily.semibold,
  },
  header: { fontFamily: fontFamily.display, color: c.ink },
  dayCountBadge: {
    backgroundColor: c.sky,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  dateTitle: { fontFamily: fontFamily.display, color: c.ink },
  agendaHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: space[2],
    paddingTop: space[3],
    borderTopColor: colors.outline,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  agendaCopy: { flexShrink: 1 },
  pressed: { opacity: 0.78 },
  notice: { marginVertical: space[1] },
  loading: { alignItems: 'flex-start', gap: space[3], paddingVertical: space[4] },
  placeholder: { width: '65%', height: space[3], backgroundColor: c.line },
  groupSection: { marginTop: space[1] },
  fabSquare: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
});
