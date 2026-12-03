# Audit Mendalam Sistem, Arsitektur, Relasi Fitur & UX — MyLife

Tanggal Audit: 4 Desember 2026  
Stack: Expo `~58.0.19` · Expo Router `~58.0.32` · React Native `0.88.1` · SQLite (`expo-sqlite` + Drizzle ORM) · Zustand

---

## 1. Ringkasan Eksekutif

Aplikasi **MyLife** sudah memiliki pondasi data offline-first (SQLite + transaksi + backup/restore v3) dan identitas visual baru **Kertas Hangat (`todayColors`)** yang kuat pada layar utama (`Hari Ini`, `Daftar Tugas`, `Detail Tugas`, `Form Tugas`).

Namun, audit menyeluruh terhadap seluruh route, service, repository, trigger database, alur pengguna, dan tampilan UI menemukan dua kelompok masalah utama:

1. **Belakang Layar (Logic, Relasi Data & User Flow)**:
   - Terdapat bug **Critical** dan **High** pada reaktivasi tugas yang diparkir (`park('READY')`), penjadwalan jam dari `Hari Ini`, preset timer `"5m cepat"`, double navigation pada `FocusModeScreen`, penulisan ulang `deadlineTime` & `updated_at` oleh `ManagedTaskRepository`, sinkronisasi `Agenda ↔ Jadwal Mingguan`, zona waktu `Jadwal Salat` untuk kota WITA/WIT, migrasi DB v1→v2, serta state in-memory yang tertinggal saat restore backup.
   - Beberapa mutasi di luar `taskService` (menyelesaikan/menghapus tugas dari `Hari Ini`, `Kalender`, `Target/Tahap`) tidak membersihkan alarm yang sedang berbunyi atau menyelaraskan notifikasi kalender.
2. **Pengalaman Pengguna & Kohesi UI**:
   - `AppBottomSheet` masih berupa modal full-screen putih/krem datar yang menyisakan banyak ruang kosong untuk sheet kecil dan mengabaikan `maxHeight`.
   - `ProgressRing` di ukuran kecil (`44–48dp`) meluap keluar lingkaran.
   - Layar `Detail Target`, `StageCard`, `Buat Target`, `FocusModeScreen`, `AgendaScreen`, `PrayerTimesWidget`, `DayPlanPanel`, `ReviewScreen`, dan `SettingsScreen` terasa belum seragam, terlalu datar/kaku, atau masih membawa sisa gaya lama (termasuk kontras ikon `s.sunDeep` yang terlalu pudar di `SettingsScreen`, `FormScreenHeader` tanpa feedback tekan, dan `Banner` info vs warning yang warnanya identik).

---

## 2. Peta Arsitektur, Alur Pengguna & Relasi Antar Fitur

```text
Target (targets)
 ├── Category (target_categories)
 ├── Stage (stages) ──▶ Task (tasks)
 └── Direct Task (tasks.target_id, stage_id = NULL)

Task (tasks) ── 1:1 ──▶ TaskProfile (task_profiles: planning_state, Main Alarm, deadline_time, estimate_known)
 ├── 1:N ──▶ TaskSteps (task_steps: langkah kecil)
 ├── 1:N ──▶ DailyFocusItems (daily_focus_items: masuk daftar Hari Ini)
 ├── 1:N ──▶ AgendaEvents (agenda_events: sesi Waktu Pengerjaan, notifikasi biasa)
 ├── 1:N ──▶ FocusSessions (focus_sessions: sesi Pomodoro / Deep Flow / Bebas)
 └── 1:N ──▶ TaskActions (task_actions: riwayat untuk Review Harian)

Agenda (Kalender)
 ├── Standalone Events (agenda_events.task_id IS NULL)
 ├── Task Work Blocks (agenda_events.task_id IS NOT NULL)
 └── Weekly Schedules (weekly_schedules ──▶ weekly_schedule_logs)

Pendukung Global
 ├── Prayer Times (adhan + user_settings + prayerLocationStore)
 ├── Day Plans (day_plans: kapasitas menit harian)
 ├── Settings & Backup v3 (user_settings + semua tabel SQLite)
 └── Global Sync/Alarm Overlay (AlarmRingingModal, ManagedAlarmSync, CalendarReminderSync)
```

### Temuan Alur Navigasi (`src/app/`)
- **Duplikasi stack saat edit tugas**: `TaskDetailScreen` memakai `router.push('/tasks/new?id=...')`, lalu `TaskEditorScreen` memakai `router.replace('/tasks/[id]')`, menumpuk dua layar detail yang sama di stack.
- **Drawer mendorong tab sebagai stack baru**: `AppSidebarDrawer` memakai `router.push(...)` untuk route tab (`/(tabs)`, `/(tabs)/tasks`, `/targets`, `/(tabs)/agenda`) alih-alih `router.navigate(...)`.
- **UI aktif masih melewati legacy `<Redirect>`**: `TodayFocusScreen` masih memanggil `/today/new` (redirect ke `/tasks/new?today=1`) dan `/task-manager` (redirect ke `/(tabs)/tasks`), dan `reminders.tsx` memakai `/task-manager`.
- **Deklarasi `<Stack>` di `src/app/_layout.tsx` tidak sinkron**: route aktif `tasks/[id]`, `tasks/new`, `review`, `notifications`, `reminders` belum dideklarasikan (sehingga `tasks/[id]` memakai `fade`, bukan `slide_from_right`).
- **Deep link lokasi salat terputus**: `PrayerTimesWidget` menavigasi ke `/settings` tanpa `?section=prayer` padahal `SettingsScreen` sudah mendukung parameter `section`.

---

## 3. Daftar Bug & Kelemahan Logic Prioritas (Fase 1 — Perbaikan Belakang Layar)

### Critical
1. **`taskService.park(id, 'READY')` merusak jadwal & alarm saat mengaktifkan kembali tugas** (`src/features/tasks/data/task.service.ts:424-445`):
   - Pemanggilan `park(id, 'READY')` dari tombol `"Aktifkan kembali"` tetap menghapus `daily_focus_items`, `agenda_events` masa depan, `executionDate/Time`, dan mengubah `alertMode = 'NONE'`.
   - `park()` dan `select()` juga menulis `estimateKnown: 1` secara paksa saat insert.
2. **Penjadwalan jam dari `Hari Ini` gagal dekat jam berjalan & bug lewat pukul 23:00** (`src/features/today-focus/presentation/screens/today-focus-screen.tsx:91-95, 229-258` & `task-detail-screen.tsx:186-195`):
   - `handleSaveTaskTime` menanam `reminder = 10` secara kaku, sehingga `taskService.schedule()` menolak setiap jam dalam 10 menit ke depan atau jam lewat.
   - `defaultNextHourHHMM()` pada pukul `23:00–23:59` menghasilkan `00:00` di tanggal hari ini (sudah lewat!).
3. **Timer Fokus `"5m cepat"` tidak bekerja + double back navigation + tombol `"Lepas tugas"` kembali menempel** (`use-focus-timer.ts`, `focus-mode-screen.tsx`, `today-focus-screen.tsx`):
   - `changeMode(next)` mengabaikan argumen `minutes` kedua dari `FocusTimerWidget`.
   - `FocusModeScreen` memanggil `backOrHome()` pada `onSubmit` DAN `SessionReflectionModal` memanggil `onClose()` yang juga memanggil `backOrHome()` (pop 2 layar!).
   - `useEffect` di `FocusModeScreen` langsung memasang ulang `taskId` ketika pengguna menekan `X` (`Lepas tugas`), dan gagal menunggu `focusItems` selesai memuat `focusMinutes`.
   - `ready: ready && settingsReady` mengunci Pause/Cancel pada timer aktif jika pembacaan settings gagal.
   - `TodayFocusScreen` tidak membersihkan param `focusTask` ketika sesi fokus lain sedang berjalan.
4. **Korupsi `deadlineTime` & `updated_at` oleh `ManagedTaskRepository` + alarm auto-stop terlewat saat resume** (`managed-task.repository.ts`, `alarm-ringing-modal.tsx`):
   - `writeTasks` mengubah tugas dengan tenggat tanggal saja (`deadlineTime === null`) menjadi `'23:59'` setiap ada aksi alarm.
   - `syncCoreTasks` memanggil `writeTaskStatus` pada SEMUA tugas beralarm (mengacak `updated_at` dan menulis ulang seluruh `task_steps`).
   - Tombol `"Tandai Selesai"` di `AlarmRingingModal` memakai toggle flip (bisa membuka kembali tugas yang sudah selesai), dan alarm yang tiba saat app background tidak menyalakan timer auto-stop 2 menit ketika app kembali aktif.
5. **Migrasi DB v1→v2 crash bila tabel `weekly_schedules` belum ada** (`src/db/migrations.ts:30-50`, `backup-format.ts:273`):
   - `readBackupData` dipanggil sebelum DDL `weekly_schedules` dibuat.

### High
6. **Ketidaksinkronan relasi mutasi di luar `taskService`**:
   - `dailyFocusRepository.toggleTaskCompletion`, `agendaRepository.toggleEventCompletion`, `stageRepository.deleteTask/deleteStage`, dan `targetRepository.deleteTarget` tidak memanggil `clearRingingAlarmIfMatches` / sinkronisasi pengingat.
   - `dailyFocusRepository.removeFocusItem` menghapus blok agenda hari ini tanpa `notifyTaskChanges()` / `syncCalendarReminders()`.
   - `taskService.delete(id)` memicu trigger `task_history_delete` yang menjadikan sesi pengerjaan masa depan berubah menjadi event kalender selesai (`is_completed = 1, task_id = NULL`). Solusi aman (tetap menjaga `check-integrity.cjs` & `check-task-planning.cjs`): hapus sesi pengerjaan yang belum selesai milik tugas saat `taskService.delete(id)` dipanggil sebelum menghapus row `tasks`.
   - `SettingsRepositoryImpl.restoreBackupJson` & `useSettings` tidak mereset `prayerLocationStore`, tidak membersihkan state alarm in-memory (`clearRingingAlarm` / `clearAllSilencedOccurrences`), dan staging backup tidak menjalankan `migrateTaskPlanning`.
7. **Bug `TaskEditorScreen`, `TaskDetailScreen` & `TaskListScreen`**:
   - `TaskEditorScreen`: `useFocusEffect` menghapus draft jika fokus kembali; `isTodayMode` bisa menggandakan tugas jika penjadwalan gagal; lewat jam 23:00 pada `isTodayMode` alarm tetap terkunci di tanggal hari ini; pilihan Target masih menampilkan target selesai/arsip; mematikan lalu menyalakan alarm mempertahankan waktu lampau.
   - `TaskListScreen`: filter `SCHEDULED` belum mencakup tugas dengan sesi pengerjaan di `agenda_events`; mengetuk ceklis pada tugas `CANCELLED` menandainya `COMPLETED` bukan membukanya kembali ke `TODO`.
   - `TaskDetailScreen`: belum bisa menghapus langkah kecil (`task_steps`), dan `openNewBlock` lewat 23:00 memakai `00:00` hari ini.
8. **Bug `StageRepository`, `TargetDetailScreen`, `TargetListScreen` & `AddPriorityModal`**:
   - `StageRepository` menurunkan prioritas `'URGENT'` menjadi `'HIGH'`, memaksa `estimatedMinutes === 0` menjadi `1j`, membiarkan float tak terbulatkan (`0.333333j`), gagal menukar urutan saat `sortOrder` sama, tidak memperbarui `task_profiles.estimateKnown`, dan tidak mengupdate `agenda_events.title` saat rename.
   - `TargetDetailScreen` tidak menyegarkan `directTasks` saat `refresh()`, tidak menangani tampilan `CANCELLED`, dan tidak memiliki fitur Edit Target.
   - `useTargets` tidak mereset `selectedCategoryId` bila kategori dihapus; `totalEstimatedHours` belum dibulatkan rapi.
   - `AddPriorityModal` menanam `dueDate: today` palsu pada tugas cepat dan tidak menyaring tugas yang sudah ada di Hari Ini atau diparkir.
9. **Bug `AgendaScreen`, `WeeklySchedules`, `PrayerTimes`, `DayPlanPanel` & `ReviewScreen`**:
   - `AgendaScreen`: mutasi di tab `Jadwal Mingguan` tidak menyegarkan tampilan `Harian`; `EmptyState` mengecek `events.length` bukan `calendarEvents.length`; sesi pengerjaan tugas tidak tampil di Kalender meski UI menyatakan dijadwalkan ke kalender; bentrok waktu tidak memperhitungkan jadwal mingguan.
   - `WeeklyOccurrenceCard` & `weeklyScheduleRepository`: masih mengizinkan menyelesaikan jadwal yang dibatalkan.
   - `prayer-times.service.ts` & `use-prayer-times.ts`: jam salat diformat memakai zona waktu perangkat (salah 1–2 jam untuk kota WITA/WIT dari perangkat WIB), sisa < 60 detik tertulis `"0m lagi"`, dan tidak refresh saat app kembali dari background (`AppState`).
   - `DayPlanPanel`: menyimpan `0` saat input kosong; bar penuh 0% alih-alih 100% merah saat over-capacity dengan kapasitas `0`; belum pakai `useDeviceCalendar()`.
   - `ReviewScreen`: tugas diparkir masih masuk daftar `unfinished`; `notes` tidak dibersihkan saat ganti hari; navigasi tanggal tidak dikunci saat `busy`.

---

## 4. Rencana Peningkatan UI/UX (Fase 2 — Setelah Belakang Layar Stabil)

Seluruh peningkatan UI mengikuti aturan pengguna:
- **Semua form bebas ikon dekoratif** agar bersih dan hemat ruang.
- **Navigasi bawah tetap mengambang (`borderRadius: 28`), center, margin kiri-kanan seimbang, tanpa wadah/latar pembungkus**.
- Menyatukan seluruh aplikasi ke bahasa desain **Kertas Hangat (`todayColors`)** Editorial Bento.

1. **Komponen Inti (`src/shared/ui/` & `src/theme/`)**:
   - **`AppBottomSheet`**: ubah dari layar putih penuh menjadi bottom sheet modern melengkung (`borderTopLeftRadius: 28`, `borderTopRightRadius: 28`, scrim hangat transparan, drag handle halus, menghormati `maxHeight`, footer tetap lengket).
   - **`ProgressRing`**: perbaiki angka di lingkaran kecil (`<= 56dp`) agar tampil ringkas (`38%`) tanpa meluap.
   - **`FormScreenHeader`, `Banner`, `AppSidebarDrawer`, `Screen`, `app.json`**: perbaiki feedback tekan tombol kembali, bedakan warna `info` (`c.sky`) vs `warning` (`c.goldSoft`), samakan warna background splash/root ke `#F8EFDF`, sesuaikan padding bawah `Screen` terhadap `fontScale`, dan pastikan ukuran tombol tutup drawer minimal `48×48`.
2. **Layar Target (`TargetDetailScreen`, `StageCard`, `CreateTargetScreen`)**:
   - Desain ulang `TargetDetailScreen` dengan Editorial Hero Card, 2-column Bento metrics, menu aksi `⋯` (termasuk **Edit Target**, **Tandai Tercapai**, **Hapus**), kartu tugas langsung yang rapi dengan ceklis, FAB `c.ink` terpadu, dan `StageCard` bersih yang bisa mengetuk tugas menuju `/tasks/[id]`.
   - Perbarui `CreateTargetScreen` dengan kartu form Editorial tanpa ikon dekoratif + pemilih tanggal target opsional.
3. **Layar Fokus & Hari Ini (`FocusModeScreen`, `FocusTimerWidget`, `TodayFocusScreen`)**:
   - Tambahkan panel **Langkah Kecil** langsung di `FocusModeScreen` (bisa dicentang saat fokus) + pintasan `"Tandai tugas selesai"`, label mode jelas (`Pomodoro 25m`, `Deep Flow 50m`, `Bebas`), serta penataan ulang dial agar lega.
   - Perkaya baris jadwal `TodayFocusScreen` dengan metadata halus & kontrol timer langsung di kartu Hero saat sesi berjalan.
4. **Kalender, Jadwal Salat, Kapasitas, Review & Pengaturan**:
   - Selaraskan `AgendaScreen` & kartu-kartunya ke gaya Editorial Bento hangat, tampilkan sesi pengerjaan tugas dengan badge `"Tugas"` yang bisa diketuk, pindahkan tombol `AddEditWeeklyScheduleModal` ke `footer` tanpa nested `ScrollView`.
   - Tingkatkan tampilan sheet `PrayerTimesWidget` (highlight waktu berjalan & berikutnya, status terlewat, deep-link `/settings?section=prayer`).
   - Tambahkan preset cepat kapasitas (`1j`, `2j`, `3j`, `4j`) di `DayPlanPanel` dan tombol lompat `"Hari ini"` di `ReviewScreen`.
   - Perbaiki kontras ikon `SettingsScreen` (`c.goldInk`/`c.peachInk`/`c.mintInk`/`c.skyInk`/`c.lilacInk` menggantikan `s.sunDeep` & `s.forest`), hapus divider ganda & dead sheet, perbaiki touch target `>= 48dp`, dan perbarui teks versi.
