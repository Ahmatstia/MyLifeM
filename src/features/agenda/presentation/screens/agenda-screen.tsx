import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { View, Pressable, StyleSheet, Alert, Text } from 'react-native';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react-native';
import { space, radius } from '@/theme/tokens';
import {
  Screen,
  AppText,
  Banner,
  PillTabs,
  AppBottomSheet,
} from '@/shared/ui';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useAgenda } from '../hooks/use-agenda';
import { useWeeklySchedules } from '../hooks/use-weekly-schedules';
import { DateStripHeader } from '../components/date-strip-header';
import { DailyTimeGrid, type UnifiedCalendarBlock } from '../components/daily-time-grid';
import { AddEventModal } from '../components/add-event-modal';
import { WeeklyScheduleManager } from '../components/weekly-schedule-manager';
import { AddEditWeeklyScheduleModal } from '../components/add-edit-weekly-schedule-modal';
import { useOpenAddFromParam } from '@/shared/hooks/use-open-add-from-param';
import { conflictingEventIds } from '../../domain/agenda-time';
import type { AgendaEventEntity } from '../../domain/entities/agenda.entity';
import type {
  WeeklyScheduleEntity,
  WeeklyScheduleType,
} from '../../domain/entities/weekly-schedule.entity';
import { getDayOfWeekFromDate } from '../../domain/entities/weekly-schedule.entity';
import { formatLocalDate, isDateOnly, parseInstant } from '@/shared/utils/local-date';

function countOverlapPairs(
  items: { startTime: string; endTime: string; isAllDay: boolean; isCompleted: boolean }[]
): number {
  const timed = items
    .filter((item) => !item.isAllDay && !item.isCompleted)
    .map((item) => ({
      start: parseInstant(item.startTime).getTime(),
      end: parseInstant(item.endTime).getTime(),
    }))
    .sort((a, b) => a.start - b.start);

  let pairs = 0;
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      if (timed[j].start < timed[i].end) pairs++;
      else break;
    }
  }
  return pairs;
}

export const AgendaScreen: React.FC = () => {
  const { date: routeDate } = useLocalSearchParams<{ date?: string }>();
  const [viewMode, setViewMode] = useState<'DAILY' | 'WEEKLY_MASTER'>('DAILY');
  const [monthExpanded, setMonthExpanded] = useState(false);
  const [selectedBlock, setSelectedBlock] = useState<UnifiedCalendarBlock | null>(null);
  const [selectedAllDayEvent, setSelectedAllDayEvent] = useState<AgendaEventEntity | null>(null);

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
    linkEventToTask,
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
  const conflictCount = countOverlapPairs(conflictCandidates);

  const handleDeleteAgenda = (id: string, title: string) => {
    Alert.alert('Hapus agenda?', title, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus agenda', style: 'destructive', onPress: () => removeEvent(id) },
    ]);
  };

  const handleLinkEventToTask = async (ev: AgendaEventEntity) => {
    if (!linkEventToTask) return;
    const linkedId = await linkEventToTask(ev.id);
    if (linkedId) {
      router.push({ pathname: '/tasks/[id]', params: { id: linkedId } });
    }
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

  const handleToggleWeeklyActive = async (schedule: WeeklyScheduleEntity) => {
    const ok = await editSchedule(schedule.id, { isActive: !schedule.isActive });
    if (ok && refreshAgenda) await refreshAgenda();
  };

  const resolvedToday = todayDate || formatLocalDate();
  const [selY, selM, selD] = selectedDate.split('-').map(Number);
  const selectedDateObj = new Date(selY, selM - 1, selD);

  const monthTitle = selectedDateObj.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  const formattedMonthTitle = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1);

  const fullDayTitle = selectedDateObj.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
  const formattedFullDayTitle = fullDayTitle.charAt(0).toUpperCase() + fullDayTitle.slice(1);

  const totalDayTasks = calendarEvents.length + activeOccurrences.length;

  const moveCalendar = (direction: -1 | 1) => {
    if (viewMode === 'WEEKLY_MASTER') {
      const nextDay = ((selectedDay - 1 + direction + 7) % 7) + 1;
      setSelectedDay(nextDay);
      return;
    }
    const next = new Date(selectedDateObj);
    if (monthExpanded) {
      const lastDay = new Date(selY, selM + direction, 0).getDate();
      next.setMonth(selM - 1 + direction, Math.min(selD, lastDay));
    } else {
      next.setDate(next.getDate() + direction * 7);
    }
    setSelectedDate(formatLocalDate(next));
  };

  const jumpToToday = () => {
    if (viewMode === 'WEEKLY_MASTER') {
      setSelectedDay(getDayOfWeekFromDate(resolvedToday));
    } else {
      setSelectedDate(resolvedToday);
    }
  };

  return (
    <Screen
      scrollable
      insideTabs
      style={styles.screenBg}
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

          {/* Sheet Rincian Blok Kegiatan Harian */}
          <AppBottomSheet
            visible={selectedBlock !== null}
            onClose={() => setSelectedBlock(null)}
            title={selectedBlock?.title}
            subtitle={
              selectedBlock
                ? `${selectedBlock.timeRangeLabel} · ${selectedBlock.categoryLabel}`
                : undefined
            }
          >
            {selectedBlock ? (
              <View style={styles.sheetContent}>
                {selectedBlock.hasConflict ? (
                  <View style={styles.conflictNoticePill}>
                    <Text style={styles.conflictNoticeText}>
                      Waktu bertumpuk dengan kegiatan lain pada jam ini.
                    </Text>
                  </View>
                ) : null}

                {selectedBlock.kind === 'EVENT' && selectedBlock.event?.taskId ? (
                  <View style={styles.linkedTaskPill}>
                    <Text style={styles.linkedTaskPillText}>
                      Terhubung ke Manajemen Tugas · status selesai sinkron 2 arah
                    </Text>
                  </View>
                ) : null}

                {selectedBlock.location || selectedBlock.notes ? (
                  <View style={styles.detailMetaCard}>
                    {selectedBlock.location ? (
                      <Text style={styles.detailMetaText}>{`Lokasi: ${selectedBlock.location}`}</Text>
                    ) : null}
                    {selectedBlock.notes ? (
                      <Text style={styles.detailMetaText}>{selectedBlock.notes}</Text>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.menuCard}>
                  {!selectedBlock.isCancelled ? (
                    <Pressable
                      onPress={() => {
                        const target = selectedBlock;
                        setSelectedBlock(null);
                        if (target.kind === 'EVENT' && target.event) {
                          toggleEvent(target.event.id, target.event.isCompleted);
                        } else if (target.kind === 'WEEKLY' && target.occurrence) {
                          toggleWeeklyOccurrence(
                            target.occurrence.schedule.id,
                            target.occurrence.isCompleted
                          );
                        }
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                    >
                      <View style={styles.menuCopy}>
                        <Text style={styles.menuTitle}>
                          {selectedBlock.isCompleted ? 'Tandai belum selesai' : 'Tandai selesai'}
                        </Text>
                        <Text style={styles.menuSub}>Perbarui status kegiatan pada tanggal ini</Text>
                      </View>
                      <ChevronRight size={16} color={botanical.muted} />
                    </Pressable>
                  ) : null}

                  {selectedBlock.kind === 'WEEKLY' && selectedBlock.occurrence ? (
                    <>
                      {!selectedBlock.isCancelled ? <View style={styles.menuDivider} /> : null}
                      <Pressable
                        onPress={() => {
                          const occ = selectedBlock.occurrence!;
                          setSelectedBlock(null);
                          toggleWeeklyOccurrenceCancellation(occ.schedule.id, occ.isCancelled);
                        }}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                      >
                        <View style={styles.menuCopy}>
                          <Text style={styles.menuTitle}>
                            {selectedBlock.isCancelled
                              ? 'Aktifkan kembali hari ini'
                              : 'Liburkan hari ini saja'}
                          </Text>
                          <Text style={styles.menuSub}>
                            {selectedBlock.isCancelled
                              ? 'Tampilkan kembali jadwal rutin pada tanggal ini'
                              : 'Jadwal mingguan tetap berjalan normal di minggu lain'}
                          </Text>
                        </View>
                        <ChevronRight size={16} color={botanical.muted} />
                      </Pressable>

                      <View style={styles.menuDivider} />
                      <Pressable
                        onPress={() => {
                          const sched = selectedBlock.occurrence!.schedule;
                          setSelectedBlock(null);
                          handleOpenEditWeekly(sched);
                        }}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                      >
                        <View style={styles.menuCopy}>
                          <Text style={styles.menuTitle}>Ubah jadwal rutin</Text>
                          <Text style={styles.menuSub}>Edit jam, hari, atau nama jadwal mingguan</Text>
                        </View>
                        <ChevronRight size={16} color={botanical.muted} />
                      </Pressable>
                    </>
                  ) : null}

                  {selectedBlock.kind === 'EVENT' && selectedBlock.event ? (
                    <>
                      <View style={styles.menuDivider} />
                      <Pressable
                        onPress={() => {
                          const ev = selectedBlock.event!;
                          setSelectedBlock(null);
                          router.push({ pathname: '/agenda/new', params: { id: ev.id } });
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Ubah agenda ${selectedBlock.event.title}`}
                        style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                      >
                        <View style={styles.menuCopy}>
                          <Text style={styles.menuTitle}>Ubah agenda</Text>
                          <Text style={styles.menuSub}>
                            Edit judul, tanggal, jam, kategori, pengingat, atau lokasi
                          </Text>
                        </View>
                        <ChevronRight size={16} color={botanical.muted} />
                      </Pressable>

                      {selectedBlock.event.taskId ? (
                        <>
                          <View style={styles.menuDivider} />
                          <Pressable
                            onPress={() => {
                              const taskId = selectedBlock.event!.taskId!;
                              setSelectedBlock(null);
                              router.push({ pathname: '/tasks/[id]', params: { id: taskId } });
                            }}
                            accessibilityRole="button"
                            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                          >
                            <View style={styles.menuCopy}>
                              <Text style={styles.menuTitle}>Buka rincian tugas</Text>
                              <Text style={styles.menuSub}>Lihat langkah kecil, alarm, dan jadwal tugas</Text>
                            </View>
                            <ChevronRight size={16} color={botanical.muted} />
                          </Pressable>
                        </>
                      ) : (
                        <>
                          <View style={styles.menuDivider} />
                          <Pressable
                            onPress={() => {
                              const ev = selectedBlock.event!;
                              setSelectedBlock(null);
                              void handleLinkEventToTask(ev);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Jadikan ${selectedBlock.event.title} sebagai tugas`}
                            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                          >
                            <View style={styles.menuCopy}>
                              <Text style={styles.menuTitle}>Jadikan tugas</Text>
                              <Text style={styles.menuSub}>
                                Masukkan ke Manajemen Tugas & hubungkan sinkron 2 arah
                              </Text>
                            </View>
                            <ChevronRight size={16} color={botanical.muted} />
                          </Pressable>
                        </>
                      )}

                      <View style={styles.menuDivider} />
                      <Pressable
                        onPress={() => {
                          const ev = selectedBlock.event!;
                          setSelectedBlock(null);
                          handleDeleteAgenda(ev.id, ev.title);
                        }}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                      >
                        <View style={styles.menuCopy}>
                          <Text style={[styles.menuTitle, { color: botanical.coral }]}>
                            Hapus agenda
                          </Text>
                          <Text style={styles.menuSub}>Hapus jadwal ini dari kalender</Text>
                        </View>
                      </Pressable>
                    </>
                  ) : null}
                </View>
              </View>
            ) : null}
          </AppBottomSheet>

          {/* Sheet Rincian Agenda Sepanjang Hari */}
          <AppBottomSheet
            visible={selectedAllDayEvent !== null}
            onClose={() => setSelectedAllDayEvent(null)}
            title={selectedAllDayEvent?.title}
            subtitle="Agenda sepanjang hari"
          >
            {selectedAllDayEvent ? (
              <View style={styles.sheetContent}>
                {selectedAllDayEvent.taskId ? (
                  <View style={styles.linkedTaskPill}>
                    <Text style={styles.linkedTaskPillText}>
                      Terhubung ke Manajemen Tugas · status selesai sinkron 2 arah
                    </Text>
                  </View>
                ) : null}
                <View style={styles.menuCard}>
                  <Pressable
                    onPress={() => {
                      const ev = selectedAllDayEvent;
                      setSelectedAllDayEvent(null);
                      toggleEvent(ev.id, ev.isCompleted);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                  >
                    <View style={styles.menuCopy}>
                      <Text style={styles.menuTitle}>
                        {selectedAllDayEvent.isCompleted ? 'Tandai belum selesai' : 'Tandai selesai'}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={botanical.muted} />
                  </Pressable>
                  <View style={styles.menuDivider} />
                  <Pressable
                    onPress={() => {
                      const ev = selectedAllDayEvent;
                      setSelectedAllDayEvent(null);
                      router.push({ pathname: '/agenda/new', params: { id: ev.id } });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Ubah agenda ${selectedAllDayEvent.title}`}
                    style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                  >
                    <View style={styles.menuCopy}>
                      <Text style={styles.menuTitle}>Ubah agenda</Text>
                      <Text style={styles.menuSub}>Edit judul, tanggal, kategori, atau lokasi</Text>
                    </View>
                    <ChevronRight size={16} color={botanical.muted} />
                  </Pressable>
                  <View style={styles.menuDivider} />
                  {selectedAllDayEvent.taskId ? (
                    <Pressable
                      onPress={() => {
                        const taskId = selectedAllDayEvent.taskId!;
                        setSelectedAllDayEvent(null);
                        router.push({ pathname: '/tasks/[id]', params: { id: taskId } });
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                    >
                      <View style={styles.menuCopy}>
                        <Text style={styles.menuTitle}>Buka rincian tugas</Text>
                        <Text style={styles.menuSub}>Lihat langkah kecil, alarm, dan jadwal tugas</Text>
                      </View>
                      <ChevronRight size={16} color={botanical.muted} />
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => {
                        const ev = selectedAllDayEvent;
                        setSelectedAllDayEvent(null);
                        void handleLinkEventToTask(ev);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Jadikan ${selectedAllDayEvent.title} sebagai tugas`}
                      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                    >
                      <View style={styles.menuCopy}>
                        <Text style={styles.menuTitle}>Jadikan tugas</Text>
                        <Text style={styles.menuSub}>
                          Masukkan ke Manajemen Tugas & hubungkan sinkron 2 arah
                        </Text>
                      </View>
                      <ChevronRight size={16} color={botanical.muted} />
                    </Pressable>
                  )}
                  <View style={styles.menuDivider} />
                  <Pressable
                    onPress={() => {
                      const ev = selectedAllDayEvent;
                      setSelectedAllDayEvent(null);
                      handleDeleteAgenda(ev.id, ev.title);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
                  >
                    <View style={styles.menuCopy}>
                      <Text style={[styles.menuTitle, { color: botanical.coral }]}>Hapus agenda</Text>
                    </View>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </AppBottomSheet>
        </>
      }
    >
      {/* 1. Baris Atas: Bulan + Pill "Hari ini" + Panah < > */}
      <View style={styles.topUtilityRow}>
        <Pressable
          onPress={() => {
            if (viewMode === 'DAILY') setMonthExpanded((v) => !v);
          }}
          accessibilityRole="button"
          accessibilityLabel={
            viewMode === 'DAILY'
              ? monthExpanded
                ? 'Tampilkan satu minggu'
                : 'Tampilkan satu bulan'
              : formattedMonthTitle
          }
          hitSlop={6}
          style={({ pressed }) => [styles.monthBtn, pressed && viewMode === 'DAILY' && styles.pressed]}
        >
          <Text style={styles.monthLabel}>{formattedMonthTitle}</Text>
        </Pressable>

        <View style={styles.topControls}>
          <Pressable
            onPress={jumpToToday}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke hari ini"
            style={({ pressed }) => [styles.todayPillBtn, pressed && styles.dockPressed]}
          >
            <Text style={styles.todayPillText}>Hari ini</Text>
          </Pressable>

          <Pressable
            onPress={() => moveCalendar(-1)}
            accessibilityRole="button"
            accessibilityLabel={
              viewMode === 'WEEKLY_MASTER'
                ? 'Hari sebelumnya'
                : monthExpanded
                  ? 'Bulan sebelumnya'
                  : 'Minggu sebelumnya'
            }
            hitSlop={4}
            style={({ pressed }) => [styles.circleNavBtn, pressed && styles.pressed]}
          >
            <ChevronLeft size={17} color={botanical.ink} strokeWidth={2.3} />
          </Pressable>

          <Pressable
            onPress={() => moveCalendar(1)}
            accessibilityRole="button"
            accessibilityLabel={
              viewMode === 'WEEKLY_MASTER'
                ? 'Hari berikutnya'
                : monthExpanded
                  ? 'Bulan berikutnya'
                  : 'Minggu berikutnya'
            }
            hitSlop={4}
            style={({ pressed }) => [styles.circleNavBtn, pressed && styles.pressed]}
          >
            <ChevronRight size={17} color={botanical.ink} strokeWidth={2.3} />
          </Pressable>
        </View>
      </View>

      {/* 2. Judul Besar "Kalender" */}
      <Text accessibilityRole="header" style={styles.screenTitle}>
        Kalender
      </Text>

      {/* 3. Segmented Switcher "Harian | Rutin" */}
      <PillTabs
        variant="botanical"
        options={[
          { value: 'DAILY', label: 'Harian' },
          { value: 'WEEKLY_MASTER', label: 'Rutin' },
        ]}
        value={viewMode}
        onChange={setViewMode}
      />

      {/* 4. MODE HARIAN */}
      {viewMode === 'DAILY' ? (
        <>
          <DateStripHeader
            hideTopBar
            expanded={monthExpanded}
            onToggleExpanded={() => setMonthExpanded((v) => !v)}
            selectedDate={selectedDate}
            todayDate={todayDate}
            selectedDayCount={totalDayTasks}
            onSelectDate={setSelectedDate}
          />

          {/* Ringkasan Tanggal + Tombol Bulat Petrol + */}
          <View style={styles.daySummaryRow}>
            <View style={styles.daySummaryCopy}>
              <Text accessibilityRole="header" style={styles.daySummaryTitle}>
                {formattedFullDayTitle}
              </Text>
              <Text style={styles.daySummarySub}>
                {`${totalDayTasks} kegiatan`}
                {conflictCount > 0 ? (
                  <Text style={styles.daySummaryConflict}>{`, ${conflictCount} bentrok`}</Text>
                ) : null}
              </Text>
            </View>

            <Pressable
              onPress={() => router.push({ pathname: '/agenda/new', params: { date: selectedDate } })}
              accessibilityRole="button"
              accessibilityLabel="Tambah Agenda Baru"
              style={({ pressed }) => [styles.addPetrolCircle, pressed && styles.pressed]}
            >
              <Plus size={22} color={botanical.ivory} strokeWidth={2.4} />
            </Pressable>
          </View>

          {agendaError ? (
            <Banner
              variant="error"
              message={agendaError}
              actionText="Coba lagi"
              onActionPress={refreshAgenda}
              style={styles.notice}
            />
          ) : null}

          {isAgendaLoading ? (
            <View style={styles.loading}>
              <View style={styles.placeholder} />
              <AppText color="onSurfaceVariant">Memuat agenda…</AppText>
            </View>
          ) : !agendaError ? (
            weeklyOccurrences.length === 0 && events.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <CalendarDays size={22} color={botanical.tealInk} />
                </View>
                <Text style={styles.emptyTitle}>Belum ada kegiatan</Text>
                <Text style={styles.emptySub}>
                  Pilih jam untuk kegiatan pertama pada tanggal ini.
                </Text>
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/agenda/new', params: { date: selectedDate } })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.emptyCtaBtn, pressed && styles.pressed]}
                >
                  <Plus size={16} color={botanical.tealInk} strokeWidth={2.5} />
                  <Text style={styles.emptyCtaText}>Jadwalkan kegiatan</Text>
                </Pressable>
              </View>
            ) : (
              <DailyTimeGrid
                selectedDate={selectedDate}
                allDayEvents={allDay}
                timedEvents={timed}
                weeklyOccurrences={weeklyOccurrences}
                conflictIds={conflicts}
                onToggleEvent={(ev) => toggleEvent(ev.id, ev.isCompleted)}
                onToggleWeekly={(occ) => toggleWeeklyOccurrence(occ.schedule.id, occ.isCompleted)}
                onPressBlock={(block) => setSelectedBlock(block)}
                onPressAllDay={(ev) => setSelectedAllDayEvent(ev)}
              />
            )
          ) : null}
        </>
      ) : null}

      {/* 5. MODE RUTIN */}
      {viewMode === 'WEEKLY_MASTER' ? (
        <>
          {weeklyError ? (
            <Banner
              variant="error"
              message={weeklyError}
              actionText="Coba lagi"
              onActionPress={refreshWeekly}
              style={styles.notice}
            />
          ) : null}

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
              onToggleActive={handleToggleWeeklyActive}
              onDeleteSchedule={async (id) => {
                const ok = await removeSchedule(id);
                if (ok && refreshAgenda) await refreshAgenda();
                return ok;
              }}
            />
          )}
        </>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  topUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: -8,
  },
  monthBtn: {
    minHeight: 38,
    justifyContent: 'center',
    flexShrink: 1,
  },
  monthLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    lineHeight: 20,
    color: botanical.muted,
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todayPillBtn: {
    minHeight: 36,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    backgroundColor: botanical.citron,
    borderBottomWidth: 2.5,
    borderBottomColor: botanical.citronEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayPillText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 13,
    color: botanical.ink,
  },
  circleNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 40,
    lineHeight: 44,
    color: botanical.ink,
    letterSpacing: -1.0,
  },
  daySummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 2,
  },
  daySummaryCopy: {
    flex: 1,
    gap: 2,
  },
  daySummaryTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 27,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  daySummarySub: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  daySummaryConflict: {
    fontFamily: botanicalFont.bold,
    color: '#C94A2F',
  },
  addPetrolCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    marginVertical: space[1],
  },
  loading: {
    alignItems: 'flex-start',
    gap: space[3],
    paddingVertical: space[4],
  },
  placeholder: {
    width: '65%',
    height: space[3],
    borderRadius: radius.sm,
    backgroundColor: botanical.ivoryLine,
  },
  emptyCard: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingVertical: 24,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: botanical.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 17,
    color: botanical.ink,
  },
  emptySub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    textAlign: 'center',
  },
  emptyCtaBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
  },
  emptyCtaText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    color: botanical.tealInk,
  },
  sheetContent: {
    gap: 12,
  },
  conflictNoticePill: {
    backgroundColor: botanical.peachSoft,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  conflictNoticeText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.peachInk,
  },
  linkedTaskPill: {
    backgroundColor: botanical.tealSoft,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  linkedTaskPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.petrol,
  },
  detailMetaCard: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  detailMetaText: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
  },
  menuCard: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 13,
    minHeight: 54,
  },
  menuCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  menuTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ink,
  },
  menuSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    color: botanical.muted,
  },
  menuDivider: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
    opacity: 0.9,
  },
  pressed: {
    opacity: 0.76,
  },
  dockPressed: {
    opacity: 0.85,
    transform: [{ translateY: 1 }],
  },
});
