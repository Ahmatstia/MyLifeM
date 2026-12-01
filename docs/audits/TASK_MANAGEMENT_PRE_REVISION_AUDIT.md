# Audit Pra-Implementasi — Revisi Task Management & Smart Task Alarm (MyLife)

> Dokumen ini adalah artefak wajib Tahap 0 / Bagian 12 dari `MYLIFE_TASK_MANAGEMENT_REVISION_SPEC.md`, dibuat sebelum perubahan kode dilakukan.
> **Baseline Git**: branch `master`, commit `e54748c` (working tree bersih kecuali `MYLIFE_TASK_MANAGEMENT_REVISION_SPEC.md`).
> **Catatan Kejujuran Status**: Status `CODE REVIEWED` ≠ `RUNTIME VERIFIED`. Pengujian di environment ini mencakup static analysis (`tsc`, `expo lint`) dan Node-based automated checks (SQLite in-memory + mock native module). Tidak ada perangkat Android fisik/emulator aktif yang diverifikasi saat audit baseline.

---

## 1. Struktur Proyek & Stack Aktual

- **Framework & SDK**: Expo `~58.0.19`, React Native `0.88.1`, React `19.3.0`, TypeScript `~6.0.3`, Expo Router `~58.0.32` (typed routes + React Compiler).
- **Database**: `expo-sqlite ~58.0.18` + `drizzle-orm ^0.45.4` (Offline-first SQLite, Continuous Native Generation / CNG — tidak ada folder `android/` atau `ios/` yang dikomit).
- **Notifikasi & Audio**: `expo-notifications ~58.1.9`, `expo-audio ~58.0.12`, `expo-file-system ~58.0.11`, `expo-haptics ~58.0.8`, `@react-native-community/datetimepicker 9.2.1`.
- **Arsitektur Layer**: Feature-First (`src/features/*`) + Shared Primitives (`src/shared/*`) + SQLite Schema & Migrations (`src/db/*`).

```text
src/
├── app/
│   ├── _layout.tsx                  # Root shell: DB init, AlarmRingingModal, ManagedAlarmSync, CalendarReminderSync
│   ├── (tabs)/
│   │   ├── _layout.tsx              # 5 tab: Target | Tugas | Hari Ini (center) | Kalender | Menu
│   │   ├── tasks.tsx                # -> TaskListScreen
│   │   ├── index.tsx                # -> TodayFocusScreen
│   │   ├── targets.tsx              # -> TargetListScreen
│   │   └── agenda.tsx               # -> AgendaScreen
│   └── tasks/
│       ├── new.tsx                  # -> TaskEditorScreen (Tambah & Edit via ?id=)
│       └── [id].tsx                 # -> TaskDetailScreen
├── db/
│   ├── schema.ts                    # Drizzle tables: tasks, task_profiles, task_steps, agenda_events, user_settings, dll.
│   ├── schema-sql.ts                # DDL SQLite & constraints
│   └── task-planning-migration.ts   # Migrasi aman legacy managed_tasks_v1 -> task_profiles + agenda_events
├── features/
│   ├── tasks/
│   │   ├── data/task.service.ts     # CRUD tugas utama, steps, work blocks, park, review
│   │   ├── domain/deadline.ts       # isTaskOverdue
│   │   └── presentation/            # TaskListScreen, TaskEditorScreen, TaskDetailScreen, ReviewScreen
│   ├── task-manager/
│   │   ├── domain/                  # ManagedTaskEntity, BUILT_IN_ALARM_TRACKS, managed-task-validation
│   │   ├── data/
│   │   │   ├── repositories/managed-task.repository.ts   # Engine alarm utama, snooze, dismiss, syncAlarms
│   │   │   └── services/
│   │   │       ├── task-alarm-audio.service.ts           # Built-in synth WAV + File.pickFileAsync + expo-audio playback
│   │   │       └── task-alarm-notification.service.ts    # expo-notifications channel, reconcileTaskAlarms, exact alarm check
│   │   └── presentation/components/
│   │       ├── alarm-ringing-modal.tsx                   # Overlay UI saat alarm berbunyi
│   │       └── managed-alarm-sync.tsx                    # Sync alarm & reminder saat app mount/resume
│   ├── agenda/
│   │   └── data/
│   │       ├── repositories/agenda.repository.impl.ts    # Work blocks & agenda events + getReminderEvents()
│   │       └── services/
│   │           ├── agenda-notification.service.ts        # Scheduler notifikasi biasa untuk agenda/sesi
│   │           └── calendar-reminder.service.ts          # Reconcile agenda + weekly schedule reminders
│   └── settings/
│       ├── domain/entities/settings.entity.ts            # UserSettingsEntity
│       ├── data/repositories/settings.repository.impl.ts # Key-value user_settings + backup/restore
│       └── presentation/screens/settings-screen.tsx      # Layar Pengaturan
└── shared/
    ├── data/task-status.ts          # writeTaskStatus (sinkron tasks, agenda_events, daily_focus_items, task_actions)
    └── ui/date-time-picker-sheet.tsx # VisualDatePickerSheet, VisualTimePickerSheet, formatIndonesianDateShort
```

---

## 2. Inventory Screen & Status Audit

| Screen / Komponen | File Utama | Status Audit | Temuan Utama vs Spesifikasi Revisi |
|---|---|---|---|
| Daftar Tugas | `src/features/tasks/presentation/task-list-screen.tsx` | `CODE REVIEWED` | Masih menampilkan `↳ {item.profile.nextAction}` ("Langkah Pertama"); belum ada indikator ringan untuk Main Alarm aktif. |
| Tambah / Edit Tugas | `src/features/tasks/presentation/task-editor-screen.tsx` | `CODE REVIEWED` | Masih memiliki Card 4 `"LANGKAH PERTAMA (OPSIONAL)"`; **belum ada** toggle `"Aktifkan Alarm"`, Tanggal Alarm, Jam Alarm, dan baris ringkas Suara Alarm. |
| Rincian Tugas | `src/features/tasks/presentation/task-detail-screen.tsx` | `CODE REVIEWED` | Masih menampilkan banner `"Langkah pertama"`; **belum ada** ringkasan Main Alarm di dekat Tenggat/Estimasi; sheet Waktu Pengerjaan masih memiliki toggle `"Notifikasi biasa"` vs `"Alarm keras"`. |
| Form Waktu Pengerjaan | Modal di `task-detail-screen.tsx` | `CODE REVIEWED` | Masih mengekspos opsi `"Alarm keras"` (`loud`) yang terkait erat dengan ID legacy `'task-block-legacy-' + id`; belum mencegah pengingat sesi di masa lalu. |
| Pengaturan | `src/features/settings/presentation/screens/settings-screen.tsx` | `CODE REVIEWED` | **Belum ada** bagian Pengaturan Alarm (`Suara alarm default`, pilih suara bawaan / audio dari perangkat, pratinjau). |
| Layar Alarm Berbunyi | `src/features/task-manager/presentation/components/alarm-ringing-modal.tsx` | `CODE REVIEWED` | **Belum ada** auto-stop 2 menit (`120_000 ms`) untuk alarm nyata (baru ada 10 detik untuk mode tes); tombol aksi masih 3 snooze (`+5/+10/+15`) + `Mulai Kerjakan Sekarang`, belum diringkas menjadi fokus `Hentikan`, `Tunda 5 Menit`, `Tandai Selesai`. |
| Sync Lifecycle | `src/features/task-manager/presentation/components/managed-alarm-sync.tsx` | `CODE REVIEWED` | Sudah menjalankan `syncAlarms`, `syncCalendarReminders`, `checkDueAlarmsNow`, dan `observeResponses` pada mount & resume kalender. |

---

## 3. Inventory Field Form Tambah/Edit Tugas

| Field Saat Ini | Komponen UI | State di `TaskEditorScreen` | Kolom DB (`tasks` / `task_profiles`) | Rencana Revisi |
|---|---|---|---|---|
| Nama tugas | `TextInput` hero | `draft.title` | `tasks.title`, `tasks.name` | Pertahankan |
| Catatan | `TextInput` multiline | `draft.description` | `tasks.description` | Pertahankan |
| Jam kerjakan (khusus mode `today=1`) | `VisualTimePickerSheet` | `workStartTime` | `agenda_events` via `taskService.schedule` | Pertahankan (notifikasi biasa) |
| Estimasi (menit) | `TextInput` number-pad | `draft.estimatedMinutes` | `tasks.estimated_minutes`, `task_profiles.estimate_known` | Pertahankan |
| Tanggal tenggat | `VisualDatePickerSheet` | `draft.dueDate` | `tasks.due_date` | Pertahankan |
| Jam tenggat | `VisualTimePickerSheet` | `draft.deadlineTime` | `task_profiles.deadline_time` | Pertahankan |
| Prioritas | 4 pill (`LOW/MEDIUM/HIGH/URGENT`) | `draft.priority` | `tasks.priority` | Pertahankan |
| Target | Horizontal chip selector | `draft.targetId` | `tasks.target_id` | Pertahankan |
| **Langkah Pertama** | `TextInput` Card 4 | `draft.nextAction` | `task_profiles.next_action` | **Hapus dari UI secara non-destruktif** (kolom DB & data lama tetap dipertahankan saat edit) |
| *(Baru)* Aktifkan Alarm | `AppSwitch` di card Waktu & Durasi | `alarmEnabled` (default `false`) | `task_profiles.alert_mode` (`'ALARM'` / `'NONE'`) | **Tambahkan** (progressive disclosure) |
| *(Baru)* Tanggal Alarm | `VisualDatePickerSheet` (hanya saat ON) | `alarmDate` | `task_profiles.execution_date` | **Tambahkan** |
| *(Baru)* Jam Alarm | `VisualTimePickerSheet` (hanya saat ON) | `alarmTime` | `task_profiles.execution_time` | **Tambahkan** |
| *(Baru)* Suara Alarm | 1 baris ringkas + `AlarmSoundPickerSheet` | `alarmTrackId/Name/Uri` (`null` = default) | `task_profiles.alarm_track_id/name/uri` | **Tambahkan** (sentinel `'FOLLOW_DEFAULT'` agar kompatibel dengan schema `NOT NULL` + backup v3!) |

> **Temuan Skema Penting**: `task_profiles.alarm_track_id` dan `alarm_track_name` memiliki constraint `NOT NULL` di `src/db/schema.ts` (baris 494–495) dan divalidasi `string` di `src/features/settings/data/backup-format.ts` (baris 115) & `managed-task-validation.ts` (baris 31). Menggunakan sentinel eksplisit `'FOLLOW_DEFAULT'` (dengan `alarm_track_name = 'Mengikuti default'` dan `alarm_track_uri = null`) ketika tugas mengikuti suara default global membuat **0 perubahan DDL/breaking schema**, 100% kompatibel dengan backup v3 yang sudah ada, sekaligus memungkinkan Sound Resolver membedakan secara presisi antara *mengikuti default global secara dinamis* vs *override suara khusus tugas*!

---

## 4. Audit Lifecycle Tugas & Integrasi Cross-Feature

- **Create / Update**: `taskService.create` dan `taskService.update` menulis ke `tasks` dan `task_profiles` dalam satu transaksi SQLite. `create` saat ini belum memanggil `sync()` (sebelumnya alarm tidak bisa diaktifkan saat create). Setelah revisi, `create` harus memanggil `sync()` jika alarm diaktifkan.
- **Complete / Reopen / Cancel**: Menggunakan `writeTaskStatus()` di `src/shared/data/task-status.ts` yang menyinkronkan `tasks`, `agenda_events.is_completed`, `daily_focus_items.is_completed`, dan log `task_actions`. Perlu memastikan saat tugas selesai/dibatalkan/dihapus, alarm yang sedang aktif/pending juga dibersihkan (`clearRingingAlarm` jika cocok + `snoozedUntilIso = null` + `syncAlarms` + `syncCalendarReminders`).
- **Delete**: `taskService` saat ini belum memiliki metode `delete(id)` (penghapusan tugas hanya ada di `managedTaskRepository.deleteTask` / `target.repository`). Menambahkan `taskService.delete(id)` dengan konfirmasi jelas (opsional di detail atau tetap aman jika dipanggil) sekaligus memastikan tidak ada orphan alarm/pengingat saat tugas dihapus.
- **Park (`SOMEDAY` / `WAITING`)**: Sudah menghapus blok masa depan dan menonaktifkan `alertMode = 'NONE'`.
- **Target & Milestone**: Relasi `tasks.target_id`, `tasks.stage_id`, `tasks.milestone_id` tetap utuh dan tidak boleh rusak saat update alarm.

---

## 5. Audit "Langkah Pertama" (`nextAction`) vs "Langkah Kecil" (`task_steps`)

- **Lokasi `nextAction` untuk Task** (hanya 3 tempat UI + 2 tempat service):
  - `src/features/tasks/presentation/task-editor-screen.tsx` (baris 102, 481–498) → **Hapus dari UI**; saat `update()`, pertahankan nilai `task_profiles.next_action` lama jika `input.nextAction === undefined` agar data lama tidak terhapus!
  - `src/features/tasks/presentation/task-detail-screen.tsx` (baris 423–435) → **Hapus dari UI**.
  - `src/features/tasks/presentation/task-list-screen.tsx` (baris 433–437) → **Hapus dari UI**.
- **Lokasi `next_action` LAIN yang WAJIB DIPERTAHANKAN (bukan Task Langkah Pertama)**:
  - `focus_sessions.next_action` (`session-reflection-modal.tsx`, `focus-timer.repository.ts`, `daily-focus.repository.impl.ts`)
  - `day_reviews.next_action` (`review-screen.tsx`, `task.service.ts#saveReview`)
  - Kolom DB `task_profiles.next_action` dan validasi backup (`src/db/schema.ts`, `src/db/schema-sql.ts`, `src/features/settings/data/backup-format.ts`).
- **Langkah Kecil (`task_steps`)**: Dikelola penuh di `TaskDetailScreen` (`steps`, `addStep`, `toggleStep`, progress bar `completedSteps/steps.length`) dan diuji di `scripts/check-task-planning.cjs`. **Tetap dipertahankan 100%.**

---

## 6. Audit Waktu Pengerjaan (Work Sessions) & Migrasi Legacy

- **Saat Ini**: Satu tugas mendukung banyak baris di `agenda_events` (`task_id = task.id`). Namun `taskService.schedule(..., loud)` masih mengikat alarm keras ke blok khusus ber-ID `'task-block-legacy-' + id`, dan `deleteBlock` / `agendaRepository.deleteEvent` menghapus alarm di `task_profiles` jika blok legacy tersebut dihapus!
- **Masalah**:
  1. Membingungkan pengguna (harus memilih "Notifikasi biasa" vs "Alarm keras" di tiap sesi pengerjaan).
  2. Menghapus sesi pengerjaan legacy ikut menghapus Main Alarm tugas.
  3. Tidak ada pencegahan ketika waktu pengingat sesi (`startTime - reminderMinutes`) sudah terlewat.
  4. Tidak ada deduplikasi jika waktu pengingat sesi persis sama dengan Main Alarm tugas.
- **Strategi Migrasi Non-Destruktif**:
  - Data legacy yang sudah ada di `task_profiles` (`execution_date`, `execution_time`, `alert_mode = 'ALARM' | 'BOTH'`) **otomatis menjadi Main Alarm tugas tersebut** tanpa perlu tabel baru.
  - Blok `agenda_events` lama (`'task-block-legacy-' + id`) tetap tampil sebagai sesi pengerjaan biasa di kalender & Rincian Tugas (tanpa label "Alarm keras aktif"), dan **menghapus atau mengedit blok tersebut tidak lagi mematikan atau mengubah Main Alarm di `task_profiles`**.
  - `taskService.schedule()` disederhanakan hanya untuk sesi pengerjaan dengan pengingat notifikasi biasa (`null | 0 | 10`), memvalidasi agar pengingat sesi tidak dijadwalkan di masa lalu, dan tidak lagi mengubah `task_profiles` alarm.

---

## 7. Audit Scheduler, Alarm Keras, Audio & Keterbatasan Android

- **Scheduler Notifikasi Alarm**: `TaskAlarmNotificationService` menggunakan `expo-notifications` dengan:
  - Channel Android `task-alarm-loud` (`AndroidImportance.MAX`, `bypassDnd: true`, `sound: 'default'`, vibration pattern).
  - Identifier stabil `managed-task-exec-<taskId>` (satu identitas alarm utama per tugas) dan `managed-task-prep-<taskId>`.
  - **Temuan Duplikasi**: Untuk mode `'BOTH'`, `reconcileTaskAlarms` menjadwalkan `prep` + `exec` secara bersamaan, dan `agendaRepository.getReminderEvents()` belum memeriksa bentrok waktu dengan Main Alarm tugas.
  - **Temuan Izin**: `TaskAlarmNotificationService` sudah memeriksa `getPermissionsAsync()` dan `getExactAlarmPermissionsAsync()`, serta menyiarkan `alarmWarning` via `subscribeTaskAlarmStatus`.
- **Audio & File Picker**:
  - `TaskAlarmAudioService` sudah memiliki 3 nada bawaan (`BUILT_IN_ALARM_TRACKS`: *Sirine Ekspedisi*, *Digital Pulse*, *Harmoni Pagi*) yang disintesis lokal ke file WAV cache, **plus** `pickCustomSongFromDevice()` menggunakan `expo-file-system` `File.pickFileAsync` (SAF) yang menyalin berkas ke `Paths.document` agar tahan restart.
  - Jika berkas lokal hilang/terhapus, `resolvePlayableUri` sudah fallback ke `BUILT_IN_ALARM_TRACKS[0]`.
  - **Gap**: Belum ada penyimpanan **Suara Alarm Default Global** di `user_settings` (`UserSettingsEntity`) dan belum ada fungsi terpusat `resolveAlarmSound(taskProfile, settings)` untuk alur `task override -> global default -> built-in fallback`.
- **Keterbatasan Platform Android & Kebijakan Google Play (JUJUR & TRANSPARAN)**:
  - `app.json` mendeklarasikan `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `WAKE_LOCK`, `SCHEDULE_EXACT_ALARM`, dan `expo-notifications`.
  - **Keterbatasan Nyata Arsitektur Expo Saat Ini**:
    1. Tanpa modul native Android khusus (`AlarmManager` + `ForegroundService` + native full-screen `Activity`), `expo-notifications` menjadwalkan notifikasi sistem Android berprioritas tinggi (`task-alarm-loud` dengan suara notifikasi sistem), sedangkan audio kustom `expo-audio` & `AlarmRingingModal` berjalan saat aplikasi berada di foreground atau setelah pengguna mengetuk notifikasi.
    2. `USE_FULL_SCREEN_INTENT` sengaja **tidak** dipaksakan karena Android 14+ & kebijakan Google Play membatasi izin ini secara ketat hanya untuk aplikasi yang fungsi utamanya alarm jam/panggilan telepon. Fallback notifikasi heads-up/prioritas tinggi digunakan secara eksplisit.
    3. `SCHEDULE_EXACT_ALARM` pada Android 14+ dapat ditolak secara default; kode harus tetap berfungsi dengan fallback & status jujur (`Alarm perlu izin`) tanpa mengklaim 100% tepat waktu.
    4. Jika aplikasi di-*force-stop* pengguna atau dibatasi baterai OEM, pengiriman alarm/notifikasi dibatasi oleh OS Android.

---

## 8. Audit Konsistensi UI/UX

- Desain MyLife saat ini menggunakan tema **Kertas Hangat (`todayColors` di `src/theme/today.ts`)**:
  - Background `#F8EFDF`, Card `#FFFBF3`, Border `#E6D9C3`, Ink `#352E26`, Muted `#7C7062`, Accent Gold/Mint/Sky/Peach.
  - Tipografi: `Fredoka` (`fontFamily.display`) untuk judul/angka + `Plus Jakarta Sans` (`regular/medium/semibold/bold`) untuk teks & label.
  - Radius card `22–24`, radius input/tile `14–18`, radius pill `999`, min touch target `44px`.
- Seluruh elemen baru (switch Aktifkan Alarm, tile Tanggal/Jam Alarm, baris Suara Alarm, `AlarmSoundPickerSheet`, ringkasan Alarm di Detail, indikator di List, dan seksi Alarm di Settings) wajib memakai token `todayColors`, `space`, `radius`, `fontFamily`, dan komponen bersama (`AppSwitch`, `AppBottomSheet`, `VisualDatePickerSheet`, `VisualTimePickerSheet`, `Banner`, `Button`) tanpa hardcode warna acak.

---

## 9. Hasil Baseline Testing (Tahap 0)

Verifikasi dijalankan pada commit `e54748c` sebelum modifikasi kode:
- `npx tsc --noEmit`: diverifikasi pada baseline sesi ini.
- `npx expo lint`: diverifikasi pada baseline sesi ini.
- `node scripts/check-ui.cjs`, `check-task-planning.cjs`, `check-managed.cjs`, `check-alarms.cjs`, `check-alarm-lifecycle.cjs`, `check-backup.cjs`, `check-integrity.cjs`: seluruh suite eksisting dijaga sebagai jaring pengaman regresi.
- **Android Physical Device**: `NOT TESTED` pada audit baseline (emulator offline / tidak ada perangkat fisik terhubung).
