import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
} from 'lucide-react-native';
import { AppBottomSheet, AppText, Banner, Button } from '@/shared/ui';
import {
  VisualDatePickerSheet,
  VisualTimePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { isTaskOverdue } from '../domain/deadline';
import { taskService, type UnifiedTask } from '../data/task.service';
import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';
import { backOrHome } from '@/shared/utils/back-or-home';
import { layout, radius, space } from '@/theme/tokens';
import { settingsRepository } from '@/features/settings/data/repositories/settings.repository.impl';
import { DEFAULT_SETTINGS } from '@/features/settings/domain/entities/settings.entity';
import { isFollowingDefaultAlarmSound } from '@/features/task-manager/domain/alarm-sound';
import {
  TaskAlarmNotificationService,
  subscribeTaskAlarmStatus,
} from '@/features/task-manager/data/services/task-alarm-notification.service';
import { managedTaskRepository } from '@/features/task-manager/data/repositories/managed-task.repository';
import { useFocusTimer } from '@/features/today-focus/presentation/hooks/use-focus-timer';
import {
  botanical,
  botanicalFont,
  formatClock,
  formatOverdueDuration,
  formatRelativeDateTime,
} from './components/botanical-tokens';
import { KelopakProgres } from './components/kelopak-progres';
import { SwipeableStepRow, type StepItem } from './components/swipeable-step-row';
import { ScheduleTicketCard, type ScheduleBlockItem } from './components/schedule-ticket-card';

const PRIORITY_PILL: Record<string, { label: string; dot: string }> = {
  LOW: { label: 'Santai', dot: botanical.citron },
  MEDIUM: { label: 'Utama', dot: botanical.peach },
  HIGH: { label: 'Penting', dot: botanical.peach },
  URGENT: { label: 'Mendesak', dot: botanical.coral },
};

export function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;

  const [initialSnapshot] = useState(() => (id ? taskService.getSnapshotSync?.(id) ?? null : null));
  const [task, setTask] = useState<UnifiedTask | undefined>(() => initialSnapshot?.task);
  const [steps, setSteps] = useState<Awaited<ReturnType<typeof taskService.steps>>>(
    () => initialSnapshot?.steps ?? []
  );
  const [blocks, setBlocks] = useState<Awaited<ReturnType<typeof taskService.blocks>>>(
    () => initialSnapshot?.blocks ?? []
  );
  const [defaultAlarmName, setDefaultAlarmName] = useState(DEFAULT_SETTINGS.defaultAlarmTrackName);
  const [alarmWarning, setAlarmWarning] = useState<string | null>(null);
  const [step, setStep] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const focusTimer = useFocusTimer();

  const today = formatLocalDate();

  // Sheet states
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<StepItem | null>(null);
  const [editingStepTitle, setEditingStepTitle] = useState('');
  const [editingStepError, setEditingStepError] = useState('');

  const [menuBlock, setMenuBlock] = useState<ScheduleBlockItem | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [blockId, setBlockId] = useState<string>();
  const [day, setDay] = useState(today);
  const [endDay, setEndDay] = useState(today);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [reminder, setReminder] = useState('10');
  const [scheduleError, setScheduleError] = useState('');

  const [activeDatePicker, setActiveDatePicker] = useState<'START' | 'END' | null>(null);
  const [activeTimePicker, setActiveTimePicker] = useState<'START' | 'END' | null>(null);

  // Scroll & sticky compact header states
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const addStepInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const heroHeightRef = useRef(320);
  const stepsSectionYRef = useRef(320);
  const [showCompactHeader, setShowCompactHeader] = useState(false);
  const [compactAnim] = useState(() => new Animated.Value(0));
  const compactVisibleRef = useRef(false);

  const saving = useRef(false);

  const load = useCallback(async () => {
    try {
      const [all, stepList, blockList, settings] = await Promise.all([
        taskService.list(),
        taskService.steps(id),
        taskService.blocks(id),
        settingsRepository.getSettings().catch(() => DEFAULT_SETTINGS),
      ]);
      const item = all.find((t) => t.id === id);
      if (!item) throw new Error('Tugas tidak ditemukan.');
      setTask(item);
      setSteps(stepList);
      setBlocks(blockList);
      setDefaultAlarmName(settings.defaultAlarmTrackName || DEFAULT_SETTINGS.defaultAlarmTrackName);
      setNowMs(Date.now());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tugas belum dapat dimuat.');
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      const unsubscribe = subscribeTaskAlarmStatus((warning) => setAlarmWarning(warning));
      void load();
      const timer = setInterval(() => setNowMs(Date.now()), 30_000);
      return () => {
        unsubscribe();
        clearInterval(timer);
      };
    }, [load])
  );

  useEffect(() => {
    Animated.timing(compactAnim, {
      toValue: showCompactHeader ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [showCompactHeader, compactAnim]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const threshold = Math.max(160, heroHeightRef.current - insets.top - 52);
    const shouldShow = y >= threshold;
    if (shouldShow !== compactVisibleRef.current) {
      compactVisibleRef.current = shouldShow;
      setShowCompactHeader(shouldShow);
    }
  };

  const scrollToSteps = () => {
    scrollRef.current?.scrollTo({
      y: Math.max(0, stepsSectionYRef.current - insets.top - 64),
      animated: true,
    });
  };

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
  const isParked = Boolean(
    task && (task.profile?.planningState === 'SOMEDAY' || task.profile?.planningState === 'WAITING')
  );
  const isSelectedToday = task ? task.selectedDates.includes(today) : false;
  const completedSteps = steps.filter((s) => Boolean(s.isCompleted)).length;

  const hasMainAlarm = Boolean(
    task &&
      isActiveStatus &&
      task.profile?.executionDate &&
      task.profile?.executionTime &&
      (task.profile.alertMode === 'ALARM' || task.profile.alertMode === 'BOTH')
  );
  const mainAlarmSoundLabel =
    task?.profile && !isFollowingDefaultAlarmSound(task.profile.alarmTrackId)
      ? task.profile.alarmTrackName
      : defaultAlarmName;

  const isThisTaskInTimer = Boolean(
    task && focusTimer.hasSession && focusTimer.activeTask?.id === task.id
  );

  // Status pill di panggung Petrol
  const statusPill = !task
    ? null
    : task.status === 'COMPLETED'
      ? { label: 'Selesai', bg: botanical.teal, text: botanical.ivory }
      : task.status === 'CANCELLED'
        ? { label: 'Dibatalkan', bg: botanical.petrolGlass, text: botanical.mutedOnPetrol }
        : isParked
          ? { label: 'Nanti', bg: botanical.petrolGlass, text: botanical.ivory }
          : overdue
            ? { label: 'Terlewat', bg: botanical.coral, text: botanical.ivory }
            : { label: 'Aktif', bg: botanical.citron, text: botanical.ink };

  const priorityMeta = PRIORITY_PILL[task?.priority ?? 'MEDIUM'] ?? PRIORITY_PILL.MEDIUM;

  // Work session helpers
  const prefillNextUpcomingSlot = (durationMin = 25, existingId?: string, existingReminder?: number | null) => {
    setBlockId(existingId);
    setScheduleError('');
    const now = new Date();
    const startsTomorrow = now.getHours() >= 23;
    const baseDay = startsTomorrow ? shiftDate(today, 1) : today;
    const nextH = startsTomorrow ? 0 : now.getHours() + 1;
    const startDateObj = new Date(
      Number(baseDay.slice(0, 4)),
      Number(baseDay.slice(5, 7)) - 1,
      Number(baseDay.slice(8, 10)),
      nextH,
      0,
      0,
      0
    );
    const endDateObj = new Date(startDateObj.getTime() + Math.max(15, durationMin) * 60_000);
    setDay(formatLocalDate(startDateObj));
    setEndDay(formatLocalDate(endDateObj));
    setStart(formatClock(startDateObj));
    setEnd(formatClock(endDateObj));
    setReminder(existingReminder === undefined ? '10' : existingReminder === null ? 'NONE' : String(existingReminder));
    setScheduleOpen(true);
  };

  const openNewBlock = () => {
    prefillNextUpcomingSlot(task?.estimate ?? 25, undefined, 10);
  };

  const openEditBlock = (block: ScheduleBlockItem) => {
    const from = new Date(block.startTime);
    const to = new Date(block.endTime);
    setBlockId(block.id);
    setScheduleError('');
    setDay(formatLocalDate(from));
    setEndDay(formatLocalDate(to));
    setStart(formatClock(from));
    setEnd(formatClock(to));
    setReminder(block.reminderMinutes === null ? 'NONE' : String(block.reminderMinutes));
    setScheduleOpen(true);
  };

  const openRescheduleBlock = (block: ScheduleBlockItem) => {
    const durationMin = Math.max(
      15,
      Math.round((new Date(block.endTime).getTime() - new Date(block.startTime).getTime()) / 60_000)
    );
    prefillNextUpcomingSlot(durationMin, block.id, block.reminderMinutes);
  };

  const confirmDeleteBlock = (block: ScheduleBlockItem) => {
    Alert.alert('Hapus waktu pengerjaan?', 'Tugas, tenggat, dan alarm utama tetap tersimpan.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus jadwal',
        style: 'destructive',
        onPress: () => void act(() => taskService.deleteBlock(block.id)),
      },
    ]);
  };

  const handleSaveBlock = async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setScheduleError('');
    try {
      await taskService.schedule(
        id,
        day,
        start,
        endDay,
        end,
        reminder === 'NONE' ? null : Number(reminder),
        blockId
      );
      setScheduleOpen(false);
      await load();
    } catch (e) {
      setScheduleError(e instanceof Error ? e.message : 'Waktu pengerjaan belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const openEditStepSheet = (item: StepItem) => {
    setEditingStep(item);
    setEditingStepTitle(item.title);
    setEditingStepError('');
  };

  const handleSaveStepEdit = async () => {
    if (!editingStep || saving.current) return;
    if (!editingStepTitle.trim()) {
      setEditingStepError('Nama langkah tidak boleh kosong.');
      return;
    }
    saving.current = true;
    setBusy(true);
    setEditingStepError('');
    try {
      await taskService.updateStep(editingStep.id, editingStepTitle);
      setEditingStep(null);
      await load();
    } catch (e) {
      setEditingStepError(e instanceof Error ? e.message : 'Langkah belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const handleCheckAlarmPermissions = async () => {
    await act(async () => {
      await TaskAlarmNotificationService.ensureChannelsAndPermissions(true);
      await TaskAlarmNotificationService.requestExactAlarmPermission();
      await managedTaskRepository.syncAlarms(true);
    });
  };

  const handleDeleteTask = () => {
    Alert.alert(
      'Hapus tugas ini?',
      'Alarm utama, sesi pengerjaan, dan langkah kecil tugas ini akan dibatalkan/dihapus. Catatan sesi fokus tetap disimpan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus tugas',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              if (saving.current) return;
              saving.current = true;
              setBusy(true);
              try {
                await taskService.delete(id);
                backOrHome();
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Tugas belum dapat dihapus.');
              } finally {
                saving.current = false;
                setBusy(false);
              }
            })();
          },
        },
      ]
    );
  };

  const titleFontSize =
    !task ? 40 : task.title.length > 28 ? 28 : task.title.length > 16 ? 34 : 44;
  const titleLineHeight = Math.round(titleFontSize * 1.12);
  const horizontalPad = width >= layout.wideBreakpoint ? 24 : 20;
  const dockBottomPad = Math.max(insets.bottom, 12) + 8;
  const scrollBottomPad = 112 + dockBottomPad;

  return (
    <View style={styles.root}>
      <StatusBar style={showCompactHeader ? 'dark' : 'light'} />

      <View style={styles.column}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={{ paddingBottom: scrollBottomPad }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={handleScroll}
        >
          {/* 1. PANGGUNG HERO PETROL (Full-Bleed Top + Notch Kelopak Progres) */}
          <View
            onLayout={(e) => {
              heroHeightRef.current = e.nativeEvent.layout.height;
            }}
            style={[
              styles.petrolHero,
              {
                paddingTop: insets.top + 10,
                paddingHorizontal: horizontalPad,
              },
            ]}
          >
            {/* Lingkaran dekoratif Teal berlapis di sisi kanan panggung Petrol */}
            <View pointerEvents="none" style={styles.heroDecorLayer}>
              <View style={styles.decorCircleOuter} />
              <View style={styles.decorCircleInner} />
            </View>

            {/* Top Bar Bulat Transparan (< , Edit , ...) */}
            <View style={styles.heroTopBar}>
              <Pressable
                onPress={backOrHome}
                accessibilityRole="button"
                accessibilityLabel="Kembali"
                hitSlop={6}
                style={({ pressed }) => [styles.heroCircleBtn, pressed && styles.heroCircleBtnPressed]}
              >
                <ChevronLeft size={22} color={botanical.ivory} strokeWidth={2.4} />
              </Pressable>

              {task ? (
                <View style={styles.heroTopRight}>
                  <Pressable
                    disabled={busy}
                    onPress={() => router.push({ pathname: '/tasks/new', params: { id } })}
                    accessibilityRole="button"
                    accessibilityLabel="Ubah rincian tugas"
                    hitSlop={6}
                    style={({ pressed }) => [
                      styles.heroCircleBtn,
                      pressed && styles.heroCircleBtnPressed,
                    ]}
                  >
                    <Pencil size={18} color={botanical.ivory} strokeWidth={2.2} />
                  </Pressable>

                  <Pressable
                    disabled={busy}
                    onPress={() => setActionsMenuOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Menu aksi tugas"
                    hitSlop={6}
                    style={({ pressed }) => [
                      styles.heroCircleBtn,
                      pressed && styles.heroCircleBtnPressed,
                    ]}
                  >
                    <MoreHorizontal size={20} color={botanical.ivory} strokeWidth={2.4} />
                  </Pressable>
                </View>
              ) : null}
            </View>

            {task ? (
              <>
                {/* Status & Prioritas Pills */}
                <View style={styles.heroPillsRow}>
                  {statusPill ? (
                    <View style={[styles.statusPill, { backgroundColor: statusPill.bg }]}>
                      <Text style={[styles.statusPillText, { color: statusPill.text }]}>
                        {statusPill.label}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.priorityPill}>
                    <View style={[styles.priorityDot, { backgroundColor: priorityMeta.dot }]} />
                    <Text style={styles.priorityPillText}>{priorityMeta.label}</Text>
                  </View>

                  {task.owner && task.targetName ? (
                    <Pressable
                      onPress={() =>
                        router.push({ pathname: '/targets/[id]', params: { id: task.owner! } })
                      }
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.targetPill, pressed && styles.pressed]}
                    >
                      <Text style={styles.targetPillText} numberOfLines={1}>
                        {task.targetName}
                      </Text>
                      <ChevronRight size={13} color={botanical.mutedOnPetrol} />
                    </Pressable>
                  ) : null}
                </View>

                {/* Judul Besar & Deskripsi */}
                <View style={styles.heroTitleBlock}>
                  <Text
                    accessibilityRole="header"
                    style={[
                      styles.heroTitle,
                      { fontSize: titleFontSize, lineHeight: titleLineHeight },
                      (task.status === 'COMPLETED' || task.status === 'CANCELLED') &&
                        styles.heroTitleDone,
                    ]}
                  >
                    {task.title}
                  </Text>

                  {task.description ? (
                    <Text style={styles.heroSubtitle}>{task.description}</Text>
                  ) : null}
                </View>

                {/* Blob Data: Estimasi (Citron) & Tenggat (Peach / Coral / Dashed) */}
                <View style={[styles.blobRow, largeText && styles.blobRowStacked]}>
                  {/* Estimasi Blob */}
                  <View style={[styles.estimasiBlob, largeText && styles.blobStackedFill]}>
                    <Text style={styles.blobLabelDark}>Estimasi</Text>
                    {task.estimate != null ? (
                      <View style={styles.estimasiValueRow}>
                        <Text style={styles.estimasiNumber}>{task.estimate}</Text>
                        <Text style={styles.estimasiUnit}> menit</Text>
                      </View>
                    ) : (
                      <Text style={styles.estimasiFlexible}>Fleksibel</Text>
                    )}
                  </View>

                  {/* Tenggat Blob (3 bentuk kondisi: Normal Peach, Telat Coral, Tanpa tenggat Dashed) */}
                  {overdue && task.dueDate ? (
                    <View style={[styles.tenggatBlobOverdue, largeText && styles.blobStackedFill]}>
                      <Text style={styles.blobLabelLight}>Tenggat</Text>
                      <Text style={styles.tenggatValueLight} numberOfLines={1} adjustsFontSizeToFit>
                        {formatOverdueDuration(task.dueDate, task.profile?.deadlineTime, nowMs)}
                      </Text>
                    </View>
                  ) : task.dueDate ? (
                    <View style={[styles.tenggatBlobNormal, largeText && styles.blobStackedFill]}>
                      <Text style={styles.blobLabelDark}>Tenggat</Text>
                      <Text style={styles.tenggatValueDark} numberOfLines={1} adjustsFontSizeToFit>
                        {formatRelativeDateTime(task.dueDate, task.profile?.deadlineTime, today)}
                      </Text>
                    </View>
                  ) : (
                    <View style={[styles.tenggatBlobEmpty, largeText && styles.blobStackedFill]}>
                      <Text style={styles.blobLabelGhost}>Tenggat</Text>
                      <Text style={styles.tenggatValueGhost} numberOfLines={1}>
                        Tanpa tenggat
                      </Text>
                    </View>
                  )}
                </View>

                {/* Baris Bawah Hero: Izin Alarm (bila perlu izin) + ruang aman di kiri kubah Kelopak */}
                <View style={styles.heroBottomRow}>
                  {hasMainAlarm && alarmWarning ? (
                    <Pressable
                      disabled={busy}
                      onPress={() => void handleCheckAlarmPermissions()}
                      accessibilityRole="button"
                      accessibilityLabel="Alarm belum aktif penuh. Aktifkan izin."
                      style={({ pressed }) => [styles.alarmPermPill, pressed && styles.pressed]}
                    >
                      <AlertTriangle size={18} color={botanical.peach} strokeWidth={2.2} />
                      <View style={styles.alarmPermCopy}>
                        <Text style={styles.alarmPermTitle} numberOfLines={1}>
                          Alarm belum aktif penuh
                        </Text>
                        <Text style={styles.alarmPermCta}>Aktifkan izin</Text>
                      </View>
                    </Pressable>
                  ) : (
                    <View style={styles.heroBottomSpacer} />
                  )}
                </View>
              </>
            ) : null}

            {/* Lengkungan Notch Ivory di Kanan Bawah Petrol Hero */}
            {task ? (
              <>
                <View pointerEvents="none" style={styles.kelopakArchBg} />
                <View style={styles.kelopakFloatSlot}>
                  <KelopakProgres
                    completed={completedSteps}
                    total={steps.length}
                    size={120}
                    onPress={scrollToSteps}
                  />
                </View>
              </>
            ) : null}
          </View>

          {/* 2. KONTEN UTAMA DI ATAS KANVAS IVORY */}
          <View style={[styles.bodyContainer, { paddingHorizontal: horizontalPad }]}>
            {error ? (
              <Banner variant="error" message={error} actionText="Coba lagi" onActionPress={load} />
            ) : null}

            {task ? (
              <>
                {/* LANGKAH KECIL */}
                <View
                  onLayout={(e) => {
                    stepsSectionYRef.current = heroHeightRef.current + e.nativeEvent.layout.y;
                  }}
                  style={styles.stepsSection}
                >
                  <View style={styles.stepsHeader}>
                    <Text style={styles.sectionTitle}>Langkah kecil</Text>
                    <Text style={styles.stepsSubtitle}>
                      {steps.length === 0
                        ? 'Belum ada langkah'
                        : `${completedSteps} dari ${steps.length} selesai`}
                    </Text>
                  </View>

                  {steps.length > 0 ? (
                    <View style={styles.stepsList}>
                      {steps.map((item, idx) => (
                        <SwipeableStepRow
                          key={item.id}
                          item={item}
                          isLast={idx === steps.length - 1}
                          disabled={busy}
                          onToggle={(stepId) => void act(() => taskService.toggleStep(stepId))}
                          onEdit={openEditStepSheet}
                          onDelete={(stepId) => void act(() => taskService.deleteStep(stepId))}
                        />
                      ))}
                    </View>
                  ) : null}

                  {/* Bar Tambah Langkah Kecil */}
                  <View style={styles.addStepRow}>
                    <TextInput
                      ref={addStepInputRef}
                      accessibilityLabel="Langkah baru"
                      placeholder="Tambah langkah kecil"
                      placeholderTextColor={botanical.muted}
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
                      style={styles.addStepInput}
                    />
                    <Pressable
                      disabled={busy}
                      onPress={() => {
                        if (!step.trim()) {
                          addStepInputRef.current?.focus();
                          return;
                        }
                        void act(async () => {
                          await taskService.addStep(id, step);
                          setStep('');
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Tambah langkah"
                      style={({ pressed }) => [
                        styles.addStepBtn,
                        busy && styles.addStepBtnDisabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Plus size={22} color={botanical.ivory} strokeWidth={2.5} />
                    </Pressable>
                  </View>
                </View>

                {/* KARTU ALARM UTAMA */}
                <Pressable
                  disabled={busy}
                  onPress={() => router.push({ pathname: '/tasks/new', params: { id } })}
                  accessibilityRole="button"
                  accessibilityLabel="Ubah pengaturan alarm utama"
                  style={({ pressed }) => [styles.alarmCard, pressed && styles.pressed]}
                >
                  <View style={styles.alarmIconWrap}>
                    <View
                      style={[
                        styles.alarmIconCircle,
                        !hasMainAlarm && styles.alarmIconCircleMuted,
                      ]}
                    >
                      <Bell
                        size={20}
                        color={hasMainAlarm ? botanical.ivory : botanical.muted}
                        strokeWidth={2.2}
                      />
                    </View>
                    {hasMainAlarm ? <View style={styles.alarmIconDot} /> : null}
                  </View>

                  <View style={styles.alarmCardBody}>
                    <Text style={styles.alarmCardEyebrow}>Alarm utama</Text>
                    {hasMainAlarm && task.profile?.executionDate && task.profile?.executionTime ? (
                      <>
                        <Text style={styles.alarmCardTime} numberOfLines={1}>
                          {formatRelativeDateTime(
                            task.profile.executionDate,
                            task.profile.executionTime,
                            today
                          )}
                        </Text>
                        <Text style={styles.alarmCardSound} numberOfLines={1}>
                          {`Suara ${mainAlarmSoundLabel}`}
                          {task.profile.snoozedUntilIso
                            ? ` · Ditunda ${formatClock(new Date(task.profile.snoozedUntilIso))}`
                            : ''}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.alarmCardInactive}>Tidak aktif</Text>
                        <Text style={styles.alarmCardSound}>Ketuk untuk atur alarm utama</Text>
                      </>
                    )}
                  </View>

                  <ChevronRight size={20} color={botanical.muted} strokeWidth={2} />
                </Pressable>

                {/* WAKTU PENGERJAAN (TIKET JADWAL) */}
                <View style={styles.scheduleSection}>
                  <View style={styles.scheduleHeaderRow}>
                    <Text style={styles.sectionTitle}>Waktu pengerjaan</Text>
                    {isActiveStatus ? (
                      <Pressable
                        disabled={busy}
                        onPress={openNewBlock}
                        accessibilityRole="button"
                        accessibilityLabel="Atur jadwal pengerjaan"
                        style={({ pressed }) => [styles.scheduleAddBtn, pressed && styles.pressed]}
                      >
                        <Plus size={15} color={botanical.tealInk} strokeWidth={2.5} />
                        <Text style={styles.scheduleAddText}>Atur jadwal</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {blocks.length === 0 ? (
                    <View style={styles.scheduleEmptyCard}>
                      <Text style={styles.scheduleEmptyText}>
                        Belum ada tiket jadwal di kalender. Ketuk &quot;+ Atur jadwal&quot; untuk menambahkan sesi pengerjaan.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.ticketsList}>
                      {blocks.map((block) => (
                        <ScheduleTicketCard
                          key={block.id}
                          block={block}
                          nowMs={nowMs}
                          disabled={busy}
                          onOpenMenu={(item) => setMenuBlock(item)}
                          onReschedule={openRescheduleBlock}
                        />
                      ))}
                    </View>
                  )}
                </View>
              </>
            ) : null}
          </View>
        </ScrollView>

        {/* 3. HEADER KOMPAK STICKY SAAT DIGULIR (Gambar 3) */}
        {task ? (
          <Animated.View
            pointerEvents={showCompactHeader ? 'auto' : 'none'}
            style={[
              styles.compactHeader,
              {
                paddingTop: insets.top + 8,
                paddingHorizontal: horizontalPad,
                opacity: compactAnim,
                transform: [
                  {
                    translateY: compactAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-12, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Pressable
              onPress={backOrHome}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              hitSlop={6}
              style={({ pressed }) => [styles.compactBackBtn, pressed && styles.pressed]}
            >
              <ChevronLeft size={21} color={botanical.ink} strokeWidth={2.4} />
            </Pressable>

            <Text style={styles.compactTitle} numberOfLines={1}>
              {task.title}
            </Text>

            <KelopakProgres
              completed={completedSteps}
              total={steps.length}
              size={38}
              mini
              onPress={scrollToSteps}
            />
          </Animated.View>
        ) : null}

        {/* 4. DOK AKSI STICKY DI ZONA JEMPOL (Gambar 1, 2, 3) */}
        {task ? (
          <View
            style={[
              styles.actionDock,
              {
                paddingHorizontal: horizontalPad,
                paddingBottom: dockBottomPad,
              },
            ]}
          >
            {task.status === 'COMPLETED' ? (
              <View style={styles.undoDockPill}>
                <Text style={styles.undoDockLabel}>Tugas selesai</Text>
                <Pressable
                  disabled={busy}
                  onPress={() => void act(() => taskService.setStatus(id, 'TODO'))}
                  accessibilityRole="button"
                  accessibilityLabel="Urungkan status selesai"
                  hitSlop={10}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <Text style={styles.undoDockAction}>Urungkan</Text>
                </Pressable>
              </View>
            ) : task.status === 'CANCELLED' ? (
              <View style={styles.undoDockPill}>
                <Text style={styles.undoDockLabel}>Tugas dibatalkan</Text>
                <Pressable
                  disabled={busy}
                  onPress={() => void act(() => taskService.setStatus(id, 'TODO'))}
                  accessibilityRole="button"
                  hitSlop={10}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <Text style={styles.undoDockAction}>Aktifkan</Text>
                </Pressable>
              </View>
            ) : isParked ? (
              <View style={styles.undoDockPill}>
                <Text style={styles.undoDockLabel}>Disimpan untuk nanti</Text>
                <Pressable
                  disabled={busy}
                  onPress={() => void act(() => taskService.park(id, 'READY'))}
                  accessibilityRole="button"
                  hitSlop={10}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <Text style={styles.undoDockAction}>Aktifkan</Text>
                </Pressable>
              </View>
            ) : isThisTaskInTimer ? (
              <View style={styles.dockRow}>
                <Pressable
                  disabled={busy}
                  onPress={() => router.push({ pathname: '/focus', params: { taskId: id, taskTitle: task.title } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Buka sesi fokus ${focusTimer.formattedTime}`}
                  style={({ pressed }) => [styles.dockPrimaryBtn, pressed && styles.dockPressed]}
                >
                  {focusTimer.isRunning ? (
                    <Pause size={16} color={botanical.ink} fill={botanical.ink} />
                  ) : (
                    <Play size={16} color={botanical.ink} fill={botanical.ink} />
                  )}
                  <Text style={[styles.dockPrimaryText, styles.tabular]}>
                    {`Fokus ${focusTimer.formattedTime}`}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() => (focusTimer.isRunning ? focusTimer.pauseTimer() : focusTimer.startTimer())}
                  accessibilityRole="button"
                  accessibilityLabel={focusTimer.isRunning ? 'Jeda fokus' : 'Lanjutkan fokus'}
                  style={({ pressed }) => [styles.dockSecondaryBtn, pressed && styles.dockPressed]}
                >
                  <Text style={styles.dockSecondaryText}>
                    {focusTimer.isRunning ? 'Jeda' : 'Lanjut'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.dockRow}>
                <Pressable
                  disabled={busy}
                  onPress={() =>
                    void act(async () => {
                      await taskService.select(id);
                      router.navigate({ pathname: '/(tabs)', params: { focusTask: id } });
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Mulai fokus"
                  style={({ pressed }) => [styles.dockPrimaryBtn, pressed && styles.dockPressed]}
                >
                  <Play size={15} color={botanical.ink} fill={botanical.ink} />
                  <Text style={styles.dockPrimaryText}>Mulai fokus</Text>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() => void act(() => taskService.setStatus(id, 'COMPLETED'))}
                  accessibilityRole="button"
                  accessibilityLabel="Tandai tugas selesai"
                  style={({ pressed }) => [styles.dockSecondaryBtn, pressed && styles.dockPressed]}
                >
                  <Check size={17} color={botanical.ink} strokeWidth={2.7} />
                  <Text style={styles.dockSecondaryText}>Selesai</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}
      </View>

      {/* OVERLAY SHEETS */}
      {/* Sheet 1: Menu Aksi Tugas (...) */}
      <AppBottomSheet
        visible={actionsMenuOpen}
        onClose={() => {
          if (!busy) setActionsMenuOpen(false);
        }}
        title="Aksi tugas"
        subtitle={task?.title}
      >
        <View style={styles.menuCard}>
          <Pressable
            disabled={busy}
            onPress={() => {
              setActionsMenuOpen(false);
              router.push({ pathname: '/tasks/new', params: { id } });
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuCopy}>
              <Text style={styles.menuTitle}>Ubah rincian tugas</Text>
              <Text style={styles.menuSub}>Edit judul, catatan, tenggat, alarm, atau prioritas</Text>
            </View>
            <ChevronRight size={16} color={botanical.muted} />
          </Pressable>

          {isActiveStatus ? (
            <>
              <View style={styles.menuDivider} />
              <Pressable
                disabled={busy}
                onPress={() => {
                  setActionsMenuOpen(false);
                  void act(() =>
                    isSelectedToday ? taskService.removeFromDay(id) : taskService.select(id)
                  );
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={styles.menuCopy}>
                  <Text style={styles.menuTitle}>
                    {isSelectedToday ? 'Keluarkan dari Hari Ini' : 'Tambahkan ke Hari Ini'}
                  </Text>
                  <Text style={styles.menuSub}>
                    {isSelectedToday
                      ? 'Hapus dari daftar fokus hari ini'
                      : 'Masukkan ke daftar fokus hari ini'}
                  </Text>
                </View>
                <ChevronRight size={16} color={botanical.muted} />
              </Pressable>

              <View style={styles.menuDivider} />
              <Pressable
                disabled={busy}
                onPress={() => {
                  setActionsMenuOpen(false);
                  void act(() => taskService.moveDay(id, today, shiftDate(today, 1)));
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={styles.menuCopy}>
                  <Text style={styles.menuTitle}>Pindahkan ke besok</Text>
                  <Text style={styles.menuSub}>Geser fokus pengerjaan dari hari ini ke besok</Text>
                </View>
                <ChevronRight size={16} color={botanical.muted} />
              </Pressable>

              <View style={styles.menuDivider} />
              <Pressable
                disabled={busy}
                onPress={() => {
                  setActionsMenuOpen(false);
                  void act(() => taskService.park(id, isParked ? 'READY' : 'SOMEDAY'));
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={styles.menuCopy}>
                  <Text style={styles.menuTitle}>
                    {isParked ? 'Aktifkan kembali tugas' : 'Simpan untuk nanti'}
                  </Text>
                  <Text style={styles.menuSub}>
                    {isParked
                      ? 'Kembalikan ke daftar tugas aktif'
                      : 'Pindahkan ke daftar Nanti tanpa menghapus tugas'}
                  </Text>
                </View>
                <ChevronRight size={16} color={botanical.muted} />
              </Pressable>

              <View style={styles.menuDivider} />
              <Pressable
                disabled={busy}
                onPress={() => {
                  setActionsMenuOpen(false);
                  void act(() => taskService.setStatus(id, 'CANCELLED'));
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={styles.menuCopy}>
                  <Text style={styles.menuTitle}>Batalkan tugas</Text>
                  <Text style={styles.menuSub}>Tandai batal, masih bisa dibuka kembali kapan saja</Text>
                </View>
                <ChevronRight size={16} color={botanical.muted} />
              </Pressable>
            </>
          ) : null}

          <View style={styles.menuDivider} />
          <Pressable
            disabled={busy}
            onPress={() => {
              setActionsMenuOpen(false);
              handleDeleteTask();
            }}
            accessibilityRole="button"
            accessibilityLabel="Hapus tugas permanen"
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuCopy}>
              <Text style={[styles.menuTitle, { color: botanical.coral }]}>Hapus tugas</Text>
              <Text style={styles.menuSub}>Hapus permanen beserta langkah kecil & alarmnya</Text>
            </View>
          </Pressable>
        </View>
      </AppBottomSheet>

      {/* Sheet 2: Ubah / Hapus Langkah Kecil (ketuk teks langkah) */}
      <AppBottomSheet
        visible={editingStep !== null}
        onClose={() => {
          if (!saving.current) setEditingStep(null);
        }}
        title="Ubah langkah kecil"
        footer={
          <View style={styles.stepEditFooter}>
            <Button
              title={busy ? 'Menyimpan…' : 'Simpan perubahan'}
              disabled={busy || !editingStepTitle.trim()}
              onPress={() => void handleSaveStepEdit()}
            />
            {editingStep ? (
              <Pressable
                disabled={busy}
                onPress={() => {
                  const targetId = editingStep.id;
                  setEditingStep(null);
                  void act(() => taskService.deleteStep(targetId));
                }}
                accessibilityRole="button"
                accessibilityLabel="Hapus langkah kecil ini"
                style={({ pressed }) => [styles.stepDeleteSheetBtn, pressed && styles.pressed]}
              >
                <Text style={styles.stepDeleteSheetText}>Hapus langkah</Text>
              </Pressable>
            ) : null}
          </View>
        }
      >
        <View style={styles.sheetContent}>
          {editingStepError ? <Banner variant="error" message={editingStepError} /> : null}
          <TextInput
            accessibilityLabel="Nama langkah kecil"
            placeholder="Tulis langkah kecil"
            placeholderTextColor={botanical.muted}
            value={editingStepTitle}
            onChangeText={setEditingStepTitle}
            editable={!busy}
            autoFocus
            onSubmitEditing={() => void handleSaveStepEdit()}
            style={styles.sheetInput}
          />
        </View>
      </AppBottomSheet>

      {/* Sheet 3: Menu Aksi Tiket Jadwal (...) */}
      <AppBottomSheet
        visible={menuBlock !== null}
        onClose={() => {
          if (!busy) setMenuBlock(null);
        }}
        title="Aksi jadwal"
        subtitle={
          menuBlock
            ? `${formatIndonesianDateShort(formatLocalDate(new Date(menuBlock.startTime)))} · ${formatClock(
                new Date(menuBlock.startTime)
              )}–${formatClock(new Date(menuBlock.endTime))}`
            : undefined
        }
      >
        {menuBlock ? (
          <View style={styles.menuCard}>
            <Pressable
              disabled={busy}
              onPress={() => {
                const target = menuBlock;
                setMenuBlock(null);
                openEditBlock(target);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
            >
              <View style={styles.menuCopy}>
                <Text style={styles.menuTitle}>Ubah jadwal</Text>
                <Text style={styles.menuSub}>Sesuaikan tanggal, jam, atau pengingat sesi</Text>
              </View>
              <ChevronRight size={16} color={botanical.muted} />
            </Pressable>

            <View style={styles.menuDivider} />
            <Pressable
              disabled={busy}
              onPress={() => {
                const target = menuBlock;
                setMenuBlock(null);
                openRescheduleBlock(target);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
            >
              <View style={styles.menuCopy}>
                <Text style={styles.menuTitle}>Jadwalkan ulang</Text>
                <Text style={styles.menuSub}>Pindahkan cepat ke slot waktu berikutnya</Text>
              </View>
              <ChevronRight size={16} color={botanical.muted} />
            </Pressable>

            <View style={styles.menuDivider} />
            <Pressable
              disabled={busy}
              onPress={() => {
                const target = menuBlock;
                setMenuBlock(null);
                confirmDeleteBlock(target);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
            >
              <View style={styles.menuCopy}>
                <Text style={[styles.menuTitle, { color: botanical.coral }]}>Hapus jadwal</Text>
                <Text style={styles.menuSub}>Hapus blok sesi ini dari kalender</Text>
              </View>
            </Pressable>
          </View>
        ) : null}
      </AppBottomSheet>

      {/* Sheet 4: Atur / Ubah Waktu Pengerjaan (Clean Iconless Form) */}
      <AppBottomSheet
        visible={scheduleOpen}
        onClose={() => {
          if (!saving.current) setScheduleOpen(false);
        }}
        title={blockId ? 'Ubah waktu pengerjaan' : 'Atur waktu pengerjaan'}
        subtitle="Sesi kerja memakai notifikasi biasa, terpisah dari alarm utama tugas."
        footer={
          <Button
            title={busy ? 'Menyimpan…' : 'Simpan waktu pengerjaan'}
            disabled={busy}
            onPress={() => void handleSaveBlock()}
          />
        }
      >
        <View style={styles.sheetContent}>
          {scheduleError ? <Banner variant="error" message={scheduleError} /> : null}

          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            MULAI
          </AppText>
          <View style={[styles.pickerRow, largeText && styles.blobRowStacked]}>
            <Pressable
              onPress={() => setActiveDatePicker('START')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pickerBtn,
                largeText && styles.blobStackedFill,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.pickerCaption}>Tanggal</Text>
              <Text style={styles.pickerValue}>{formatIndonesianDateShort(day)}</Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTimePicker('START')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pickerBtn,
                largeText && styles.blobStackedFill,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.pickerCaption}>Jam</Text>
              <Text style={[styles.pickerValue, styles.tabular]}>{start}</Text>
            </Pressable>
          </View>

          <AppText
            variant="labelSmall"
            color={botanical.muted}
            style={[styles.eyebrow, { marginTop: space[1] }]}
          >
            SELESAI
          </AppText>
          <View style={[styles.pickerRow, largeText && styles.blobRowStacked]}>
            <Pressable
              onPress={() => setActiveDatePicker('END')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pickerBtn,
                largeText && styles.blobStackedFill,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.pickerCaption}>Tanggal</Text>
              <Text style={styles.pickerValue}>{formatIndonesianDateShort(endDay)}</Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTimePicker('END')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pickerBtn,
                largeText && styles.blobStackedFill,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.pickerCaption}>Jam</Text>
              <Text style={[styles.pickerValue, styles.tabular]}>{end}</Text>
            </Pressable>
          </View>

          <AppText
            variant="labelSmall"
            color={botanical.muted}
            style={[styles.eyebrow, { marginTop: space[1] }]}
          >
            NOTIFIKASI PENGINGAT SESI
          </AppText>
          <View style={styles.segmentedTray}>
            {[
              ['NONE', 'Tanpa'],
              ['0', 'Tepat'],
              ['10', '10m'],
              ['30', '30m'],
            ].map(([value, label]) => {
              const selected = reminder === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setReminder(value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.segmentBtn, selected && styles.segmentBtnActive]}
                >
                  <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: botanical.ivory,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    position: 'relative',
  },
  scroll: {
    flex: 1,
  },

  /* ── PETROL HERO STAGE ─────────────────────────────────────── */
  petrolHero: {
    backgroundColor: botanical.petrol,
    borderBottomLeftRadius: 34,
    paddingBottom: 18,
    position: 'relative',
    zIndex: 2,
  },
  heroDecorLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    borderBottomLeftRadius: 34,
  },
  decorCircleOuter: {
    position: 'absolute',
    width: 244,
    height: 244,
    borderRadius: 122,
    backgroundColor: botanical.petrolArcSoft,
    right: -42,
    bottom: -36,
  },
  decorCircleInner: {
    position: 'absolute',
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: botanical.petrolArcStrong,
    right: -28,
    bottom: -48,
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: botanical.petrolGlass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCircleBtnPressed: {
    backgroundColor: botanical.petrolGlassPressed,
    transform: [{ scale: 0.92 }],
  },
  heroPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  statusPill: {
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  statusPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 16,
  },
  priorityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  priorityPillText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 16,
    color: botanical.ivory,
  },
  targetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: botanical.petrolGlass,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    maxWidth: 160,
  },
  targetPillText: {
    fontFamily: botanicalFont.medium,
    fontSize: 12,
    color: botanical.mutedOnPetrol,
  },
  heroTitleBlock: {
    gap: 4,
  },
  heroTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    color: botanical.ivory,
    letterSpacing: -0.9,
  },
  heroTitleDone: {
    textDecorationLine: 'line-through',
    opacity: 0.72,
  },
  heroSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 16,
    lineHeight: 22,
    color: botanical.mutedOnPetrol,
  },

  /* ── BLOB DATA ─────────────────────────────────────────────── */
  blobRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  blobRowStacked: {
    flexDirection: 'column',
  },
  blobStackedFill: {
    flex: 0,
    width: '100%',
  },
  estimasiBlob: {
    flex: 0.92,
    backgroundColor: botanical.citron,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 34,
    borderBottomRightRadius: 34,
    borderBottomLeftRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'space-between',
    minHeight: 74,
  },
  estimasiValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  estimasiNumber: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 29,
    lineHeight: 33,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  estimasiUnit: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ink,
  },
  estimasiFlexible: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 20,
    lineHeight: 25,
    color: botanical.ink,
  },
  tenggatBlobNormal: {
    flex: 1.12,
    backgroundColor: botanical.peach,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 12,
    borderBottomLeftRadius: 34,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'space-between',
    minHeight: 74,
  },
  tenggatBlobOverdue: {
    flex: 1.12,
    backgroundColor: botanical.coral,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomLeftRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'space-between',
    minHeight: 74,
  },
  tenggatBlobEmpty: {
    flex: 1.12,
    backgroundColor: 'rgba(246, 239, 223, 0.06)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(246, 239, 223, 0.36)',
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'space-between',
    minHeight: 74,
  },
  blobLabelDark: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    color: 'rgba(23, 38, 43, 0.72)',
  },
  blobLabelLight: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    color: 'rgba(246, 239, 223, 0.86)',
  },
  blobLabelGhost: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    color: 'rgba(246, 239, 223, 0.62)',
  },
  tenggatValueDark: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 26,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  tenggatValueLight: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 26,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },
  tenggatValueGhost: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 19,
    lineHeight: 24,
    color: 'rgba(246, 239, 223, 0.84)',
  },

  /* ── IZIN ALARM + KUBAH KELOPAK PROGRES ────────────────────── */
  heroBottomRow: {
    marginTop: 14,
    paddingRight: 134,
    minHeight: 62,
    justifyContent: 'center',
  },
  heroBottomSpacer: {
    height: 54,
  },
  alarmPermPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: 'rgba(13, 47, 58, 0.52)',
    borderWidth: 1,
    borderColor: botanical.petrolOutline,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  alarmPermCopy: {
    flex: 1,
    gap: 2,
  },
  alarmPermTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
  },
  alarmPermCta: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.citron,
  },
  kelopakArchBg: {
    position: 'absolute',
    width: 158,
    height: 158,
    borderRadius: 79,
    backgroundColor: botanical.ivory,
    right: -10,
    bottom: -74,
    zIndex: 3,
  },
  kelopakFloatSlot: {
    position: 'absolute',
    right: 10,
    bottom: -56,
    zIndex: 5,
  },

  /* ── BODY IVORY ────────────────────────────────────────────── */
  bodyContainer: {
    paddingTop: 18,
    gap: 24,
    zIndex: 1,
  },
  stepsSection: {
    gap: 10,
  },
  stepsHeader: {
    paddingRight: 132,
    minHeight: 54,
    gap: 2,
  },
  sectionTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 23,
    lineHeight: 28,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  stepsSubtitle: {
    fontFamily: botanicalFont.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  stepsList: {
    marginTop: 4,
  },
  addStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
  },
  addStepInput: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivorySand,
    paddingHorizontal: 20,
    fontFamily: botanicalFont.medium,
    fontSize: 15,
    color: botanical.ink,
  },
  addStepBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addStepBtnDisabled: {
    opacity: 0.45,
  },

  /* ── KARTU ALARM UTAMA ─────────────────────────────────────── */
  alarmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  alarmIconWrap: {
    position: 'relative',
  },
  alarmIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: botanical.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alarmIconCircleMuted: {
    backgroundColor: botanical.ivorySand,
  },
  alarmIconDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: botanical.peach,
    borderWidth: 2,
    borderColor: botanical.ivoryCard,
  },
  alarmCardBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  alarmCardEyebrow: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    color: botanical.muted,
  },
  alarmCardTime: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 21,
    lineHeight: 25,
    color: botanical.ink,
    fontVariant: ['tabular-nums'],
  },
  alarmCardInactive: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 18,
    lineHeight: 22,
    color: botanical.muted,
  },
  alarmCardSound: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },

  /* ── WAKTU PENGERJAAN ──────────────────────────────────────── */
  scheduleSection: {
    gap: 14,
  },
  scheduleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  scheduleAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    borderWidth: 1.6,
    borderColor: botanical.teal,
    paddingHorizontal: 14,
    minHeight: 40,
    justifyContent: 'center',
  },
  scheduleAddText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.tealInk,
  },
  scheduleEmptyCard: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: 16,
  },
  scheduleEmptyText: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 20,
    color: botanical.muted,
  },
  ticketsList: {
    gap: 12,
  },

  /* ── STICKY COMPACT HEADER (SCROLLED) ──────────────────────── */
  compactHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: botanical.ivory,
    borderBottomWidth: 1,
    borderBottomColor: botanical.ivoryLine,
    paddingBottom: 10,
  },
  compactBackBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTitle: {
    flex: 1,
    marginHorizontal: 14,
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 22,
    lineHeight: 26,
    color: botanical.ink,
    letterSpacing: -0.4,
  },

  /* ── STICKY DOK AKSI ───────────────────────────────────────── */
  actionDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 15,
    backgroundColor: botanical.ivory,
    paddingTop: 10,
  },
  dockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dockPrimaryBtn: {
    flex: 1.35,
    minHeight: 54,
    borderRadius: radius.pill,
    backgroundColor: botanical.citron,
    borderBottomWidth: 3.5,
    borderBottomColor: botanical.citronEdge,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  dockPrimaryText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    color: botanical.ink,
  },
  dockSecondaryBtn: {
    flex: 1,
    minHeight: 54,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: botanical.petrol,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  dockSecondaryText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 15,
    color: botanical.ink,
  },
  dockPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.94 }],
  },
  undoDockPill: {
    minHeight: 54,
    borderRadius: radius.pill,
    backgroundColor: botanical.petrol,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  undoDockLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ivory,
  },
  undoDockAction: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.citron,
  },

  /* ── OVERLAY SHEETS & FORMS ────────────────────────────────── */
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
  sheetContent: {
    gap: space[3],
  },
  sheetInput: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 16,
    fontFamily: botanicalFont.medium,
    fontSize: 15,
    color: botanical.ink,
  },
  stepEditFooter: {
    gap: 10,
  },
  stepDeleteSheetBtn: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(228, 101, 71, 0.35)',
    backgroundColor: 'rgba(228, 101, 71, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDeleteSheetText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    color: botanical.coral,
  },
  eyebrow: {
    letterSpacing: 0.8,
    fontFamily: botanicalFont.bold,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: space[2],
  },
  pickerBtn: {
    flex: 1,
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: 'center',
    gap: 2,
  },
  pickerCaption: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    color: botanical.muted,
  },
  pickerValue: {
    fontFamily: botanicalFont.bold,
    fontSize: 15,
    color: botanical.ink,
  },
  segmentedTray: {
    flexDirection: 'row',
    backgroundColor: botanical.ivorySand,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentBtnActive: {
    backgroundColor: botanical.ivoryCard,
  },
  segmentText: {
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    color: botanical.muted,
  },
  segmentTextActive: {
    fontFamily: botanicalFont.bold,
    color: botanical.ink,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.965 }],
  },
});
