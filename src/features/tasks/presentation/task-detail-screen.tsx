import { isTaskOverdue } from '../domain/deadline';
import React, { useCallback, useState, useRef } from 'react';
import {
  View,
  TextInput,
  Pressable,
  Alert,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import {
  BellRing,
  CalendarDays,
  Check,
  Clock,
  Flag,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react-native';
import {
  Screen,
  AppText,
  Button,
  Banner,
  FormScreenHeader,
  SproutCheck,
  AppBottomSheet,
} from '@/shared/ui';
import {
  VisualDatePickerSheet,
  VisualTimePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { taskService, type UnifiedTask } from '../data/task.service';
import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space, touchTarget } from '@/theme/tokens';
import { backOrHome } from '@/shared/utils/back-or-home';

const PRIORITY_META: Record<string, { label: string; dot: string; bg: string }> = {
  LOW: { label: 'Santai', dot: c.mintInk, bg: c.mint },
  MEDIUM: { label: 'Utama', dot: c.skyInk, bg: c.sky },
  HIGH: { label: 'Penting', dot: c.goldInk, bg: c.goldSoft },
  URGENT: { label: 'Mendesak', dot: '#C25B3B', bg: c.peach },
};

function formatClock(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;

  const [task, setTask] = useState<UnifiedTask>();
  const [steps, setSteps] = useState<Awaited<ReturnType<typeof taskService.steps>>>([]);
  const [blocks, setBlocks] = useState<Awaited<ReturnType<typeof taskService.blocks>>>([]);
  const [step, setStep] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const today = formatLocalDate();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [blockId, setBlockId] = useState<string>();
  const [day, setDay] = useState(today);
  const [endDay, setEndDay] = useState(today);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [reminder, setReminder] = useState('10');
  const [loud, setLoud] = useState(false);

  const [activeDatePicker, setActiveDatePicker] = useState<'START' | 'END' | null>(null);
  const [activeTimePicker, setActiveTimePicker] = useState<'START' | 'END' | null>(null);

  const saving = useRef(false);

  const load = useCallback(async () => {
    try {
      const [all, stepList, blockList] = await Promise.all([
        taskService.list(),
        taskService.steps(id),
        taskService.blocks(id),
      ]);
      const item = all.find((t) => t.id === id);
      if (!item) throw new Error('Tugas tidak ditemukan.');
      setTask(item);
      setSteps(stepList);
      setBlocks(blockList);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tugas belum dapat dimuat.');
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const act = async (work: () => Promise<unknown>) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Perubahan belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const overdue = task
    ? isTaskOverdue(task.dueDate, task.profile?.deadlineTime, task.status)
    : false;
  const isActiveStatus = task ? ['TODO', 'IN_PROGRESS'].includes(task.status) : false;
  const isSelectedToday = task ? task.selectedDates.includes(today) : false;
  const completedSteps = steps.filter((s) => Boolean(s.isCompleted)).length;
  const stepsProgress = steps.length > 0 ? Math.round((completedSteps / steps.length) * 100) : 0;

  const statusBadge = !task
    ? null
    : task.status === 'COMPLETED'
      ? { label: 'Selesai', bg: c.mint, text: c.mintInk }
      : task.status === 'CANCELLED'
        ? { label: 'Dibatalkan', bg: c.completed, text: c.muted }
        : overdue
          ? { label: 'Terlewat', bg: c.peach, text: '#C25B3B' }
          : { label: 'Aktif', bg: c.sky, text: c.skyInk };

  const priorityMeta = PRIORITY_META[task?.priority ?? 'MEDIUM'] ?? PRIORITY_META.MEDIUM;

  const openNewBlock = () => {
    setBlockId(undefined);
    setDay(today);
    setEndDay(today);
    const now = new Date();
    const nextH = (now.getHours() + 1) % 24;
    const endH = (nextH + 1) % 24;
    setStart(`${String(nextH).padStart(2, '0')}:00`);
    setEnd(`${String(endH).padStart(2, '0')}:00`);
    if (endH < nextH) setEndDay(shiftDate(today, 1));
    setReminder('10');
    setLoud(false);
    setScheduleOpen(true);
  };

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      overlay={
        <>
          <AppBottomSheet
            visible={scheduleOpen}
            onClose={() => {
              if (!busy) setScheduleOpen(false);
            }}
            title={blockId ? 'Ubah waktu pengerjaan' : 'Tambah waktu pengerjaan'}
            subtitle={task?.title}
          >
            <View style={styles.sheetContent}>
              {/* Mulai */}
              <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
                WAKTU MULAI
              </AppText>
              <View style={styles.pickerRow}>
                <Pressable
                  onPress={() => setActiveDatePicker('START')}
                  accessibilityRole="button"
                  accessibilityLabel="Pilih tanggal mulai blok"
                  style={styles.pickerBtn}
                >
                  <CalendarDays size={15} color={c.peachInk} />
                  <AppText variant="labelLarge" color={c.ink} numberOfLines={1}>
                    {formatIndonesianDateShort(day)}
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => setActiveTimePicker('START')}
                  accessibilityRole="button"
                  accessibilityLabel="Pilih jam mulai blok"
                  style={styles.pickerBtn}
                >
                  <Clock size={15} color={c.skyInk} />
                  <AppText variant="labelLarge" tabularNums color={c.ink}>
                    {start}
                  </AppText>
                </Pressable>
              </View>

              {/* Selesai */}
              <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
                WAKTU SELESAI
              </AppText>
              <View style={styles.pickerRow}>
                <Pressable
                  onPress={() => setActiveDatePicker('END')}
                  accessibilityRole="button"
                  accessibilityLabel="Pilih tanggal selesai blok"
                  style={styles.pickerBtn}
                >
                  <CalendarDays size={15} color={c.peachInk} />
                  <AppText variant="labelLarge" color={c.ink} numberOfLines={1}>
                    {formatIndonesianDateShort(endDay)}
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => setActiveTimePicker('END')}
                  accessibilityRole="button"
                  accessibilityLabel="Pilih jam selesai blok"
                  style={styles.pickerBtn}
                >
                  <Clock size={15} color={c.skyInk} />
                  <AppText variant="labelLarge" tabularNums color={c.ink}>
                    {end}
                  </AppText>
                </Pressable>
              </View>

              {/* Pengingat */}
              <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
                PENGINGAT
              </AppText>
              <View style={styles.segmentedTray}>
                {(
                  [
                    ['NONE', 'Tanpa'],
                    ['0', 'Tepat waktu'],
                    ['10', '10m sebelum'],
                  ] as const
                ).map(([val, label]) => {
                  const active = reminder === val;
                  return (
                    <Pressable
                      key={val}
                      onPress={() => setReminder(val)}
                      accessibilityRole="button"
                      style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    >
                      <AppText
                        variant="labelSmall"
                        color={active ? c.ink : c.muted}
                        style={active ? { fontFamily: fontFamily.semibold } : undefined}
                      >
                        {label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              {/* Mode Alarm */}
              <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
                MODE PENGINGAT
              </AppText>
              <View style={styles.segmentedTray}>
                <Pressable
                  onPress={() => setLoud(false)}
                  accessibilityRole="button"
                  style={[styles.segmentBtn, !loud && styles.segmentBtnActive]}
                >
                  <AppText
                    variant="labelSmall"
                    color={!loud ? c.ink : c.muted}
                    style={!loud ? { fontFamily: fontFamily.semibold } : undefined}
                  >
                    Notifikasi biasa
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => setLoud(true)}
                  accessibilityRole="button"
                  style={[styles.segmentBtn, loud && styles.segmentBtnActive]}
                >
                  <AppText
                    variant="labelSmall"
                    color={loud ? c.ink : c.muted}
                    style={loud ? { fontFamily: fontFamily.semibold } : undefined}
                  >
                    Alarm keras
                  </AppText>
                </Pressable>
              </View>

              <Button
                title="Simpan waktu pengerjaan"
                loading={busy}
                onPress={() =>
                  void act(async () => {
                    await taskService.schedule(
                      id,
                      day,
                      start,
                      endDay,
                      end,
                      reminder === 'NONE' ? null : Number(reminder),
                      blockId,
                      loud
                    );
                    setScheduleOpen(false);
                  })
                }
              />
            </View>
          </AppBottomSheet>

          <VisualDatePickerSheet
            visible={activeDatePicker !== null}
            value={activeDatePicker === 'START' ? day : endDay}
            title={activeDatePicker === 'START' ? 'Tanggal mulai' : 'Tanggal selesai'}
            allowClear={false}
            onClose={() => setActiveDatePicker(null)}
            onSelect={(next) => {
              if (!next) return;
              if (activeDatePicker === 'START') {
                setDay(next);
                if (endDay < next) setEndDay(next);
              } else {
                setEndDay(next);
              }
            }}
          />

          <VisualTimePickerSheet
            visible={activeTimePicker !== null}
            value={activeTimePicker === 'START' ? start : end}
            title={activeTimePicker === 'START' ? 'Jam mulai' : 'Jam selesai'}
            allowClear={false}
            onClose={() => setActiveTimePicker(null)}
            onSelect={(next) => {
              if (!next) return;
              if (activeTimePicker === 'START') setStart(next);
              else setEnd(next);
            }}
          />
        </>
      }
    >
      <FormScreenHeader title="Rincian tugas" onBack={backOrHome} />

      {error ? (
        <Banner variant="error" message={error} actionText="Coba lagi" onActionPress={load} />
      ) : null}

      {task && (
        <>
          {/* Hero Task Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopHeader}>
              <View style={styles.badgesRow}>
                {statusBadge && (
                  <View style={[styles.badgePill, { backgroundColor: statusBadge.bg }]}>
                    <AppText
                      variant="labelSmall"
                      color={statusBadge.text}
                      style={{ fontFamily: fontFamily.semibold }}
                    >
                      {statusBadge.label}
                    </AppText>
                  </View>
                )}
                <View style={[styles.badgePill, { backgroundColor: priorityMeta.bg }]}>
                  <View style={[styles.badgeDot, { backgroundColor: priorityMeta.dot }]} />
                  <AppText variant="labelSmall" color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
                    {priorityMeta.label}
                  </AppText>
                </View>
                {task.owner && task.targetName && (
                  <Pressable
                    onPress={() =>
                      router.push({ pathname: '/targets/[id]', params: { id: task.owner! } })
                    }
                    accessibilityRole="button"
                    style={[styles.badgePill, styles.targetBadge]}
                  >
                    <Flag size={11} color={c.peachInk} />
                    <AppText variant="labelSmall" color={c.ink} numberOfLines={1} style={{ maxWidth: 140 }}>
                      {task.targetName}
                    </AppText>
                  </Pressable>
                )}
              </View>
              <Pressable
                onPress={() => router.push({ pathname: '/tasks/new', params: { id } })}
                accessibilityRole="button"
                accessibilityLabel="Ubah rincian tugas"
                hitSlop={6}
                style={({ pressed }) => [styles.editHeaderBtn, pressed && styles.pressed]}
              >
                <Pencil size={15} color={c.ink} />
              </Pressable>
            </View>

            <AppText
              accessibilityRole="header"
              variant="headlineSmall"
              style={[
                styles.heroTitle,
                (task.status === 'COMPLETED' || task.status === 'CANCELLED') && styles.heroTitleDone,
              ]}
            >
              {task.title}
            </AppText>

            {task.description ? (
              <AppText variant="bodyMedium" color={c.muted}>
                {task.description}
              </AppText>
            ) : null}

            {task.profile?.nextAction ? (
              <View style={styles.nextActionBanner}>
                <Sparkles size={15} color={c.skyInk} />
                <View style={{ flex: 1 }}>
                  <AppText variant="labelSmall" color={c.skyInk} style={{ fontFamily: fontFamily.semibold }}>
                    Langkah pertama
                  </AppText>
                  <AppText variant="bodySmall" color={c.ink}>
                    {task.profile.nextAction}
                  </AppText>
                </View>
              </View>
            ) : null}

            {overdue && (
              <View style={styles.overdueStrip}>
                <AppText variant="bodySmall" color="#C25B3B" style={{ fontFamily: fontFamily.medium }}>
                  Tenggat sudah lewat — atur ulang waktu pengerjaan atau pecah jadi langkah kecil.
                </AppText>
              </View>
            )}
          </View>

          {/* 2-Column Meta Bento: Estimasi & Tenggat */}
          <View style={[styles.bentoRow, largeText && styles.bentoStack]}>
            <View style={styles.metaTile}>
              <View style={[styles.iconBadge, { backgroundColor: c.mint }]}>
                <Timer size={14} color={c.mintInk} />
              </View>
              <AppText variant="labelSmall" color={c.muted}>
                Estimasi
              </AppText>
              <AppText variant="titleMedium" tabularNums style={styles.metaValue}>
                {task.estimate == null ? 'Fleksibel' : `${task.estimate} mnt`}
              </AppText>
            </View>

            <View style={[styles.metaTile, overdue && styles.metaTileOverdue]}>
              <View style={[styles.iconBadge, { backgroundColor: c.peach }]}>
                <CalendarDays size={14} color={c.peachInk} />
              </View>
              <AppText variant="labelSmall" color={overdue ? '#C25B3B' : c.muted}>
                Tenggat
              </AppText>
              <AppText
                variant="titleSmall"
                tabularNums
                color={overdue ? '#C25B3B' : c.ink}
                style={styles.metaValue}
                numberOfLines={1}
              >
                {task.dueDate
                  ? `${formatIndonesianDateShort(task.dueDate)}${task.profile?.deadlineTime ? ` · ${task.profile.deadlineTime}` : ''}`
                  : 'Tanpa tenggat'}
              </AppText>
            </View>
          </View>

          {/* Primary Action Dock */}
          {isActiveStatus ? (
            <View style={styles.actionDock}>
              <View style={[styles.primaryActionsRow, largeText && styles.bentoStack]}>
                <Pressable
                  disabled={busy}
                  onPress={() =>
                    void act(async () => {
                      await taskService.select(id);
                      router.navigate({ pathname: '/(tabs)', params: { focusTask: id } });
                    })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                >
                  <Play size={16} color={c.card} fill={c.card} />
                  <AppText variant="labelLarge" color={c.card} style={{ fontFamily: fontFamily.semibold }}>
                    Mulai fokus
                  </AppText>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() => void act(() => taskService.setStatus(id, 'COMPLETED'))}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.completeBtn, pressed && styles.pressed]}
                >
                  <Check size={16} color={c.mintInk} strokeWidth={2.5} />
                  <AppText variant="labelLarge" color={c.mintInk} style={{ fontFamily: fontFamily.semibold }}>
                    Selesai
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.quickActionChips}>
                <Pressable
                  disabled={busy}
                  onPress={() =>
                    void act(() =>
                      isSelectedToday ? taskService.removeFromDay(id) : taskService.select(id)
                    )
                  }
                  accessibilityRole="button"
                  style={[styles.quickChip, isSelectedToday && styles.quickChipGold]}
                >
                  <Sun size={13} color={isSelectedToday ? c.goldInk : c.muted} />
                  <AppText
                    variant="labelSmall"
                    color={isSelectedToday ? c.goldInk : c.ink}
                    style={isSelectedToday ? { fontFamily: fontFamily.semibold } : undefined}
                  >
                    {isSelectedToday ? 'Di Hari Ini' : '+ Hari Ini'}
                  </AppText>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() =>
                    void act(() => taskService.moveDay(id, today, shiftDate(today, 1)))
                  }
                  accessibilityRole="button"
                  style={styles.quickChip}
                >
                  <AppText variant="labelSmall" color={c.ink}>
                    Lanjut besok
                  </AppText>
                </Pressable>

                {(task.profile?.planningState === 'SOMEDAY' ||
                  task.profile?.planningState === 'WAITING') && (
                  <Pressable
                    disabled={busy}
                    onPress={() => void act(() => taskService.park(id, 'READY'))}
                    accessibilityRole="button"
                    style={[styles.quickChip, { backgroundColor: c.mint, borderColor: c.mint }]}
                  >
                    <AppText variant="labelSmall" color={c.mintInk} style={{ fontFamily: fontFamily.semibold }}>
                      Aktifkan kembali
                    </AppText>
                  </Pressable>
                )}

                <Pressable
                  disabled={busy}
                  onPress={() => void act(() => taskService.park(id, 'SOMEDAY'))}
                  accessibilityRole="button"
                  style={styles.quickChip}
                >
                  <AppText variant="labelSmall" color={c.ink}>
                    Nanti
                  </AppText>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() => void act(() => taskService.park(id, 'WAITING'))}
                  accessibilityRole="button"
                  style={styles.quickChip}
                >
                  <AppText variant="labelSmall" color={c.ink}>
                    Menunggu
                  </AppText>
                </Pressable>
              </View>
            </View>
          ) : (
            <Button
              title={task.status === 'COMPLETED' ? 'Buka kembali tugas' : 'Aktifkan kembali'}
              disabled={busy}
              onPress={() => void act(() => taskService.setStatus(id, 'TODO'))}
            />
          )}

          {/* Card: Langkah Kecil (Checklist) */}
          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="titleMedium" style={styles.sectionTitle}>
                Langkah kecil
              </AppText>
              {steps.length > 0 && (
                <View style={styles.progressPill}>
                  <AppText
                    variant="labelSmall"
                    tabularNums
                    color={c.mintInk}
                    style={{ fontFamily: fontFamily.semibold }}
                  >
                    {completedSteps}/{steps.length}
                  </AppText>
                </View>
              )}
            </View>

            {steps.length > 0 && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${stepsProgress}%` }]} />
              </View>
            )}

            {steps.length > 0 && (
              <View style={styles.stepsList}>
                {steps.map((item) => (
                  <View key={item.id} style={styles.stepRow}>
                    <SproutCheck
                      checked={Boolean(item.isCompleted)}
                      disabled={busy}
                      accessibilityLabel={'Langkah ' + item.title}
                      onPress={() => void act(() => taskService.toggleStep(item.id))}
                      size={20}
                    />
                    <AppText
                      variant="bodyMedium"
                      style={[
                        styles.stepText,
                        Boolean(item.isCompleted) && styles.stepTextDone,
                      ]}
                    >
                      {item.title}
                    </AppText>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.inlineAddRow}>
              <TextInput
                accessibilityLabel="Langkah baru"
                placeholder="Tambah langkah kecil berikutnya…"
                placeholderTextColor={c.muted}
                value={step}
                onChangeText={setStep}
                editable={!busy}
                onSubmitEditing={() => {
                  if (step.trim()) {
                    void act(async () => {
                      await taskService.addStep(id, step);
                      setStep('');
                    });
                  }
                }}
                style={styles.inlineInput}
              />
              <Pressable
                disabled={busy || !step.trim()}
                onPress={() =>
                  void act(async () => {
                    await taskService.addStep(id, step);
                    setStep('');
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Tambah langkah"
                style={({ pressed }) => [
                  styles.inlineAddBtn,
                  (!step.trim() || busy) && { opacity: 0.45 },
                  pressed && styles.pressed,
                ]}
              >
                <Plus size={18} color={c.card} />
              </Pressable>
            </View>
          </View>

          {/* Card: Waktu Pengerjaan (Work Blocks) */}
          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="titleMedium" style={styles.sectionTitle}>
                Waktu pengerjaan
              </AppText>
              {isActiveStatus && (
                <Pressable
                  disabled={busy}
                  onPress={openNewBlock}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.addBlockChip, pressed && styles.pressed]}
                >
                  <Plus size={14} color={c.ink} />
                  <AppText variant="labelSmall" color={c.ink} style={{ fontFamily: fontFamily.semibold }}>
                    Atur jadwal
                  </AppText>
                </Pressable>
              )}
            </View>

            {blocks.length === 0 ? (
              <AppText variant="bodySmall" color={c.muted}>
                Belum dijadwalkan ke kalender. Ketuk &quot;Atur jadwal&quot; untuk memilih jam pengerjaan atau alarm keras.
              </AppText>
            ) : (
              <View style={styles.blocksList}>
                {blocks.map((block) => {
                  const from = new Date(block.startTime);
                  const to = new Date(block.endTime);
                  const isLoudBlock =
                    block.id === 'task-block-legacy-' + id &&
                    ['ALARM', 'BOTH'].includes(task.profile?.alertMode ?? 'NONE');

                  return (
                    <View key={block.id} style={styles.blockRow}>
                      <View
                        style={[
                          styles.blockDot,
                          { backgroundColor: isLoudBlock ? '#C25B3B' : c.skyInk },
                        ]}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="labelLarge" tabularNums color={c.ink}>
                          {formatIndonesianDateShort(formatLocalDate(from))} · {formatClock(from)}–{formatClock(to)}
                        </AppText>
                        <View style={styles.blockMetaRow}>
                          {isLoudBlock ? (
                            <>
                              <BellRing size={11} color="#C25B3B" />
                              <AppText variant="bodySmall" color="#C25B3B" style={{ fontSize: 11 }}>
                                Alarm keras aktif
                              </AppText>
                            </>
                          ) : (
                            <AppText variant="bodySmall" color={c.muted} style={{ fontSize: 11 }}>
                              {block.reminderMinutes === null
                                ? 'Tanpa pengingat'
                                : block.reminderMinutes === 0
                                  ? 'Notifikasi tepat waktu'
                                  : `Pengingat ${block.reminderMinutes} mnt sebelum`}
                            </AppText>
                          )}
                        </View>
                      </View>

                      <View style={styles.blockActions}>
                        <Pressable
                          disabled={busy}
                          onPress={() => {
                            setBlockId(block.id);
                            setLoud(isLoudBlock);
                            setDay(formatLocalDate(from));
                            setEndDay(formatLocalDate(to));
                            setStart(formatClock(from));
                            setEnd(formatClock(to));
                            setReminder(
                              block.reminderMinutes === null ? 'NONE' : String(block.reminderMinutes)
                            );
                            setScheduleOpen(true);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="Ubah blok waktu"
                          hitSlop={6}
                          style={styles.blockIconBtn}
                        >
                          <Pencil size={14} color={c.muted} />
                        </Pressable>
                        <Pressable
                          disabled={busy}
                          onPress={() =>
                            Alert.alert('Hapus blok waktu?', 'Tugas dan tenggat tetap tersimpan.', [
                              { text: 'Batal', style: 'cancel' },
                              {
                                text: 'Hapus blok',
                                style: 'destructive',
                                onPress: () => void act(() => taskService.deleteBlock(block.id)),
                              },
                            ])
                          }
                          accessibilityRole="button"
                          accessibilityLabel="Hapus blok waktu"
                          hitSlop={6}
                          style={styles.blockIconBtn}
                        >
                          <Trash2 size={14} color="#C25B3B" />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Quiet Cancel Action */}
          {task.status !== 'CANCELLED' && (
            <Pressable
              disabled={busy}
              onPress={() =>
                Alert.alert('Batalkan tugas?', 'Riwayat pekerjaan tetap tersimpan.', [
                  { text: 'Kembali', style: 'cancel' },
                  {
                    text: 'Batalkan tugas',
                    style: 'destructive',
                    onPress: () => void act(() => taskService.setStatus(id, 'CANCELLED')),
                  },
                ])
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.cancelFooterBtn, pressed && styles.pressed]}
            >
              <AppText variant="labelMedium" color={c.muted}>
                Batalkan tugas ini
              </AppText>
            </Pressable>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: c.paper,
  },
  editHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTopHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[2],
  },
  heroCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 24,
    padding: 18,
    gap: space[3],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  badgesRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  targetBadge: {
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
  },
  heroTitle: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  heroTitleDone: {
    textDecorationLine: 'line-through',
    color: c.muted,
  },
  nextActionBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: c.paper,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: c.line,
  },
  overdueStrip: {
    backgroundColor: c.peach,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: space[3],
  },
  bentoStack: {
    flexDirection: 'column',
  },
  metaTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 20,
    padding: 14,
    gap: 4,
  },
  metaTileOverdue: {
    borderColor: '#C25B3B',
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metaValue: {
    fontFamily: fontFamily.display,
  },
  actionDock: {
    gap: space[2],
  },
  primaryActionsRow: {
    flexDirection: 'row',
    gap: space[2],
  },
  primaryBtn: {
    flex: 1.3,
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: c.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  completeBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: c.mint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickActionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  quickChipGold: {
    backgroundColor: c.goldSoft,
    borderColor: c.gold,
  },
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 22,
    padding: 16,
    gap: space[3],
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  sectionTitle: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  progressPill: {
    backgroundColor: c.mint,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  progressTrack: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: c.paper,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: c.mintInk,
  },
  stepsList: {
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepText: {
    flex: 1,
    color: c.ink,
  },
  stepTextDone: {
    textDecorationLine: 'line-through',
    color: c.muted,
  },
  inlineAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineInput: {
    flex: 1,
    minHeight: 42,
    borderRadius: 14,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: c.ink,
  },
  inlineAddBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBlockChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  blocksList: {
    gap: 10,
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.paper,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: c.line,
  },
  blockDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  blockMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  blockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  blockIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelFooterBtn: {
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space[2],
  },
  sheetContent: {
    gap: space[3],
  },
  eyebrow: {
    letterSpacing: 0.8,
    fontFamily: fontFamily.semibold,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: space[2],
  },
  pickerBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segmentedTray: {
    flexDirection: 'row',
    backgroundColor: '#EFE6D5',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentBtnActive: {
    backgroundColor: c.card,
  },
  pressed: {
    opacity: 0.72,
  },
});
