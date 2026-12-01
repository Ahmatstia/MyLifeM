# Laporan Implementasi Revisi Task Management & Smart Task Alarm (MyLife)

> **Acuan**: `MYLIFE_TASK_MANAGEMENT_REVISION_SPEC.md`
> **Audit Pra-Implementasi**: `docs/audits/TASK_MANAGEMENT_PRE_REVISION_AUDIT.md`
> **Baseline Commit**: `e54748c` (branch `master`)
> **Tanggal**: 2026-12-02

---

## 1. Ringkasan Eksekutif & Status Keseluruhan

| Area | Status | Penjelasan Jujur |
|---|---|---|
| Audit Pra-Implementasi | `DONE` | Dokumen audit ditulis di `docs/audits/TASK_MANAGEMENT_PRE_REVISION_AUDIT.md` sebelum perubahan kode. |
| Model Alarm Utama (0/1 per Task) & Sound Resolver | `DONE` | Reuse `task_profiles` + `user_settings` tanpa breaking DDL; sentinel `FOLLOW_DEFAULT` menjaga kompatibilitas backup v3; urutan resolusi `task override -> global default -> built-in fallback` teruji otomatis. |
| Form Tambah/Edit Tugas (Progressive Disclosure) | `DONE` | Toggle **Aktifkan Alarm** (default OFF) di `Waktu & Durasi`; Tanggal Alarm, Jam Alarm, dan 1 baris **Suara Alarm** hanya muncul saat ON; prefill cerdas dari tenggat masa depan tanpa menimpa jam kustom; field **Langkah Pertama** dihapus dari UI secara non-destruktif. |
| Bottom Sheet Suara & Pengaturan Default Global | `DONE` | `AlarmSoundPickerSheet` ringkas (default MyLife, pilih audio perangkat via SAF, nada bawaan, pratinjau); seksi **Alarm tugas** ditambahkan di `SettingsScreen`. |
| Waktu Pengerjaan (Notifikasi Biasa Saja) & Deduplikasi | `DONE` | Opsi **Alarm keras** dihapus dari sheet Waktu Pengerjaan; sesi hanya memakai notifikasi biasa (`Tanpa`, `Tepat waktu`, `10m sebelum`); menolak pengingat sesi masa lalu; deduplikasi otomatis di `agendaRepository.getReminderEvents()` saat menit bentrok dengan Main Alarm; menghapus blok legacy tidak menghapus Main Alarm. |
| Rincian Tugas & Daftar Tugas | `DONE` | Banner/hint **Langkah Pertama** dihapus dari UI; **Langkah Kecil** tetap utuh; ringkasan **Alarm utama** + status jujur `Alarm perlu izin` ditambahkan di Rincian Tugas; indikator alarm ringan ditambahkan di Daftar Tugas; opsi konfirmasi **Hapus tugas** ditambahkan di Rincian Tugas. |
| Layar Alarm Berbunyi & Batas 2 Menit | `DONE` (Logika & Mock UI) / `NOT TESTED` (Device Android) | Batas auto-stop **2 menit (`120_000 ms`)** + `expireTaskAlarm()` (tugas tetap belum selesai); tombol fokus **Hentikan**, **Tunda 5 Menit**, **Tandai Selesai**; verifikasi UI & audio mock lulus, namun perilaku di layar terkunci/background perangkat Android fisik belum diuji. |
| Integrasi Android Native Background / Lockscreen | `PARTIAL` / `NOT TESTED` | Menggunakan `expo-notifications` (`task-alarm-loud`, `AndroidImportance.MAX`, `SCHEDULE_EXACT_ALARM`) + `expo-audio` saat foreground/tap notifikasi. Tidak menambahkan `USE_FULL_SCREEN_INTENT` paksa demi kepatuhan Android 14+ & Google Play policy. Perlu pengujian pada perangkat Android fisik. |

---

## 2. Daftar File yang Dibuat atau Diubah

### File Baru
- `docs/audits/TASK_MANAGEMENT_PRE_REVISION_AUDIT.md` — Audit pra-implementasi 13 area wajib.
- `docs/audits/TASK_MANAGEMENT_REVISION_REPORT.md` — Laporan hasil implementasi & verifikasi ini.
- `src/features/task-manager/domain/alarm-sound.ts` — Single source of truth untuk sentinel `FOLLOW_DEFAULT` dan `resolveEffectiveAlarmSound(taskOverride, globalDefault)`.
- `src/features/tasks/presentation/components/alarm-sound-picker-sheet.tsx` — Bottom sheet ringkas pemilih suara alarm (mode `task` & `global`, pratinjau, SAF audio picker, peringatan berkas hilang).
- `scripts/check-task-alarm-revision.cjs` — Suite uji otomatis khusus skenario revisi Task Management & Smart Task Alarm (T01–T23, T28–T32).

### File Diubah
- `src/features/settings/domain/entities/settings.entity.ts` — Menambahkan `defaultAlarmTrackId`, `defaultAlarmTrackName`, `defaultAlarmTrackUri` pada `UserSettingsEntity` & `DEFAULT_SETTINGS`.
- `src/features/settings/data/repositories/settings.repository.impl.ts` — Menyimpan & membaca preferensi suara alarm default global di `user_settings`.
- `src/features/task-manager/domain/entities/managed-task.entity.ts` — Menambahkan metadata non-destruktif `resolvedAlarmSound`, `usesDefaultAlarmSound`, `hasDeadline`.
- `src/features/task-manager/data/services/task-alarm-audio.service.ts` — Menambahkan `isTrackAvailable()` dan dukungan `fallbackUri` berjenjang pada `startAlarmRinging(trackUri, fallbackUri?)`.
- `src/features/task-manager/data/services/task-alarm-notification.service.ts` — Menambahkan `getTaskAlarmWarning()`, `getAlarmPermissionState()`, serta pembersihan teks notifikasi jika tugas tanpa tenggat.
- `src/features/task-manager/data/repositories/managed-task.repository.ts` — Resolusi suara dinamis mengikuti default global dari `user_settings`, ekspor `clearRingingAlarmIfMatches` & `clearSilencedOccurrence`, menambahkan `expireTaskAlarm()` (batas 2 menit), default snooze 5 menit, dan pencegahan penulisan `deadlineTime` palsu untuk tugas tanpa tenggat.
- `src/features/task-manager/presentation/components/alarm-ringing-modal.tsx` — Batas bunyi otomatis **2 menit (`120_000 ms`)**, pemutaran menggunakan `resolvedAlarmSound` + fallback, penyederhanaan aksi ke **Hentikan**, **Tunda 5 Menit**, **Tandai Selesai**, dan menyembunyikan kotak tenggat bila tugas tanpa tenggat.
- `src/features/tasks/data/task.service.ts` — Dukungan Main Alarm langsung pada `create`/`update`, validasi waktu alarm masa depan, preservasi non-destruktif `nextAction` saat edit, penambahan `delete(id)`, pembatalan alarm/snooze saat complete/cancel/delete, pemisahan penuh Work Session dari Main Alarm, dan validasi pengingat sesi masa lalu.
- `src/features/agenda/data/repositories/agenda.repository.impl.ts` — Menghapus penghapusan Main Alarm saat blok legacy dihapus, serta menambahkan deduplikasi pengingat sesi terhadap Main Alarm pada menit yang sama di `getReminderEvents()`.
- `src/features/agenda/data/services/calendar-reminder.service.ts` — Menambahkan helper murni `filterDuplicateTaskSessionReminders` tanpa ketergantungan DB langsung.
- `src/shared/data/task-status.ts` — Membersihkan `snoozedUntilIso` saat status tugas berubah ke `COMPLETED` atau `CANCELLED` dari layar mana pun.
- `src/features/tasks/presentation/task-editor-screen.tsx` — Menghapus Card 4 **Langkah Pertama**; menambahkan toggle **Aktifkan Alarm**, Tanggal Alarm, Jam Alarm, dan baris ringkas **Suara Alarm** di Card 2 (`WAKTU & DURASI`) dengan progressive disclosure & prefill cerdas.
- `src/features/tasks/presentation/task-detail-screen.tsx` — Menghapus banner **Langkah Pertama**; mempertahankan **Langkah Kecil**; menambahkan kartu ringkasan **Alarm utama** + CTA izin jujur; menghapus opsi **Alarm keras** dari sheet Waktu Pengerjaan; menambahkan aksi aman **Hapus tugas**.
- `src/features/tasks/presentation/task-list-screen.tsx` — Menghapus baris hint **Langkah Pertama** (`nextHint`); menambahkan badge indikator alarm ringan (ikon lonceng + jam).
- `src/features/settings/presentation/screens/settings-screen.tsx` — Menambahkan seksi **Alarm tugas** (`Suara alarm default`) terhubung ke `AlarmSoundPickerSheet`.
- `scripts/check-ui.cjs` & `scripts/check-task-planning.cjs` — Memperbarui ekspektasi uji agar selaras dengan kontrol alarm baru (termasuk uji auto-stop 2 menit dan pemisahan sesi pengerjaan).
- `package.json` — Menambahkan script `test:task-alarm-revision`.

---

## 3. Perubahan Arsitektur & Database

- **Zero Breaking DDL / Zero Data Loss**:
  - Tidak ada kolom atau tabel yang dihapus. Kolom `task_profiles.next_action` dan data lama pengguna tetap dipertahankan secara non-destruktif saat edit dan saat ekspor/impor backup v3.
  - Suara alarm default global disimpan di tabel `user_settings` (`default_alarm_track_id`, `default_alarm_track_name`, `default_alarm_track_uri`), otomatis ikut tercadangkan pada backup v3.
  - Sentinel `'FOLLOW_DEFAULT'` di `task_profiles.alarm_track_id` menjaga constraint `NOT NULL` sekaligus memungkinkan perubahan suara default global langsung berlaku ke semua tugas yang mengikuti default.
- **Pemisahan Tanggung Jawab (Clean Architecture)**:
  - **Main Alarm** dimiliki oleh Task (`task_profiles` + `TaskAlarmNotificationService` + `ManagedTaskRepository` + `AlarmRingingModal`), maksimal 1 alarm utama aktif per tugas.
  - **Work Sessions (`Waktu Pengerjaan`)** dimiliki oleh `agenda_events` + `AgendaNotificationService` (notifikasi biasa saja), mendukung banyak sesi per tugas, dan dide-duplikasi otomatis terhadap Main Alarm di `AgendaRepositoryImpl.getReminderEvents()`.
  - `AlarmSoundPickerSheet` dan `calendar-reminder.service.ts` bebas dari impor `@/db/client`, menjaga batas layer dan lulus `check-db-imports.cjs`.

---

## 4. Ringkasan Perbaikan UI/UX

- **Progressive Disclosure di Form Tambah/Edit Tugas**: Saat toggle **Aktifkan Alarm** OFF (default), form tetap ringkas seperti sebelumnya tanpa field alarm tambahan. Saat ON, hanya muncul 2 tile (Tanggal & Jam Alarm) + 1 baris ringkas **Suara Alarm**.
- **Penghapusan Elemen Redundan**: Field/display **Langkah Pertama** dihapus dari Form, Detail, dan List untuk mencegah kebingungan dengan **Langkah Kecil**, sambil menjaga checklist & progress bar **Langkah Kecil** tetap utuh.
- **Konsistensi Design System MyLife**: Seluruh komponen baru memakai token `todayColors` (`#F8EFDF`, `#FFFBF3`, `#E6D9C3`, `#352E26`, `goldSoft/sky/mint/peach`), tipografi `Fredoka` + `Plus Jakarta Sans`, radius `14–22`, dan target sentuh minimal `44px`.
- **Feedback Jujur**: Peringatan lembut (non-blocking) jika alarm dijadwalkan setelah tenggat; peringatan berkas audio lokal hilang dengan info fallback bawaan; status `Alarm perlu izin` beserta tombol `Periksa` di Rincian Tugas ketika izin OS belum diberikan.

---

## 5. Matriks Hasil Verifikasi Otomatis

| Perintah Uji | Status | Catatan |
|---|---|---|
| `npx tsc --noEmit` | `PASS` (exit 0) | 0 error TypeScript di seluruh repo. |
| `npx expo lint` | `PASS` (exit 0) | 0 error / 0 warning ESLint. |
| `node scripts/check-task-alarm-revision.cjs` | `PASS` (4/4 grup, 0 gagal) | Menguji T01–T03, T06, T08–T18, T20–T23, T28–T32 (SQLite in-memory + mock native). |
| `node scripts/check-task-planning.cjs` | `PASS` (exit 0) | Capture, validasi, multiple work blocks, steps, shared status, migrasi v1, backup v3 round-trip. |
| `node scripts/check-ui.cjs` | `PASS` (exit 0) | 30 screen renders, kontras WCAG, form, settings restore, alarm controls + **auto-stop 2 menit**. |
| `node scripts/check-alarms.cjs` | `PASS` (13/13) | Fallback berkas hilang, concurrency audio/haptics, snooze, dismiss, cancel. |
| `node scripts/check-alarm-lifecycle.cjs` | `PASS` (18/18) | Reconcile notifikasi, exact alarm denial/recovery, notification tap routing. |
| `node scripts/check-managed.cjs` | `PASS` (24/24) | Status otoritatif, rollback transaksi, concurrency create/delete/snooze. |
| `node scripts/check-backup.cjs` | `PASS` (52/52) | Ekspor/impor 18 tabel, validasi ketat, migrasi legacy. |
| `node scripts/check-integrity.cjs` | `PASS` (30/30) | Foreign keys, cascade/set-null, migrasi v0/v1, atomisitas settings. |
| `node scripts/check-calendar.cjs` | `PASS` (33/33) | Zona waktu WIB/WITA/WIT, DST, overlap, reminder budget 50. |
| `node scripts/check-weekly-reminders.cjs` | `PASS` (17/17) | Proyeksi mingguan & koordinator pengingat. |
| `node scripts/check-data-contracts.cjs` | `PASS` (31/31) | Kontrak validasi tanggal/jam/enum/backup. |
| `node scripts/check-functional-fixes.cjs` | `PASS` (76/76) | Aksesibilitas input, jadwal shalat, fingerprint. |
| `node scripts/check-db-imports.cjs` | `PASS` (20 modul) | Tidak ada siklus impor DB statis. |
| **Perangkat Android Fisik (T19–T27)** | `NOT TESTED` | Memerlukan build dev/release pada perangkat Android nyata. |

---

## 6. Keterbatasan & Blocker yang Belum Terselesaikan

1. **Verifikasi Runtime Perangkat Android Fisik (`NOT TESTED`)**: Emulator Android di lingkungan ini sedang `offline` dan tidak ada perangkat fisik terhubung; seluruh pengujian audio, notifikasi, dan exact alarm diverifikasi melalui unit/integration test dengan mock native.
2. **Batasan Native Background Alarm pada Expo Managed (`expo-notifications`)**:
   - Tanpa modul native Kotlin/Java khusus (`AlarmManager` + `ForegroundService` + native lock-screen `Activity`), saat aplikasi dalam keadaan *killed/background*, sistem Android membunyikan notifikasi berprioritas tinggi (`task-alarm-loud`, suara notifikasi sistem), sedangkan pemutaran berkas audio kustom `expo-audio` penuh & tampilan `AlarmRingingModal` aktif ketika aplikasi terbuka atau saat pengguna mengetuk notifikasi tersebut.
   - `USE_FULL_SCREEN_INTENT` **sengaja tidak** dipaksakan demi mematuhi pembatasan Android 14+ & Google Play Policy (hanya diperuntukkan bagi aplikasi jam alarm/telepon sebagai fungsi inti).
   - Pada Android 14+, `SCHEDULE_EXACT_ALARM` dapat ditolak secara default oleh sistem; aplikasi menanganinya secara jujur dengan status `Alarm perlu izin` dan fallback notifikasi biasa.
   - Force-stop aplikasi atau pembatasan baterai agresif OEM (Xiaomi/Oppo/Vivo/Samsung) tetap dapat membatasi pengiriman notifikasi/alarm.

---

## 7. Checklist Verifikasi Manual pada Perangkat Android Fisik

1. **Buat Development Build**: Jalankan `npx expo run:android` (atau `npx eas-cli@latest build --profile development --platform android`) karena fitur memakai `expo-notifications`, `expo-audio`, `expo-file-system`, dan `@react-native-community/datetimepicker`.
2. **Izin Awal**: Buka aplikasi → buat tugas baru → nyalakan **Aktifkan Alarm** untuk 2 menit ke depan → Simpan → izinkan Notifikasi & Alarm Tepat Waktu saat diminta OS.
3. **Bunyi & Aksi Alarm**:
   - Tunggu waktu alarm saat aplikasi di foreground: pastikan suara berbunyi, getaran aktif, dan muncul tombol **Hentikan**, **Tunda 5 Menit**, **Tandai Selesai**.
   - Uji **Hentikan**: audio & getaran langsung berhenti, tugas tetap berstatus **Aktif** (belum selesai).
   - Uji **Tunda 5 Menit**: audio berhenti, 5 menit kemudian alarm berbunyi kembali tepat 1 kali.
   - Uji **Tandai Selesai**: audio berhenti, status tugas berubah ke **Selesai**, tidak ada alarm susulan.
   - Uji **Batas 2 Menit**: biarkan alarm berbunyi tanpa ditekan; pastikan audio & getaran berhenti otomatis setelah ~2 menit dan tugas tetap **Aktif**.
4. **Suara Default vs Override Per-Tugas**:
   - Buka **Pengaturan → Alarm tugas → Suara alarm default** → pilih nada lain atau audio MP3 dari perangkat → tes **Pratinjau**.
   - Pastikan tugas dengan setelan `Mengikuti default` memutar suara default baru, sedangkan tugas dengan audio khusus tetap memutar audio khususnya.
   - Coba hapus/pindahkan berkas audio asal di penyimpanan HP → pastikan salinan di direktori dokumen aplikasi tetap berbunyi (atau fallback ke nada bawaan jika cache/dokumen dibersihkan, tanpa crash).
5. **Waktu Pengerjaan & Deduplikasi**:
   - Di **Rincian Tugas**, tambahkan 2 sesi **Waktu Pengerjaan** (`Tepat waktu` dan `10m sebelum`) — pastikan tidak ada pilihan **Alarm keras**.
   - Atur 1 sesi dengan notifikasi di menit yang persis sama dengan Main Alarm — pastikan tidak muncul 2 notifikasi bersamaan yang saling menumpuk.
6. **Restart & Izin Ditolak**:
   - Tutup paksa / buka ulang aplikasi (serta uji setelah reboot perangkat) → pastikan data tugas, suara default, dan alarm jadwal masa depan tetap tersinkronisasi.
   - Cabut izin Notifikasi atau Exact Alarm di Pengaturan Android → buka Rincian Tugas → pastikan tampil peringatan **Alarm perlu izin** beserta tombol **Periksa**.

---

## 8. Risiko Regresi & Rekomendasi Lanjutan

- **Risiko Rendah**: Layar legacy `TaskManagerScreen` (`src/features/task-manager/presentation/screens/task-manager-screen.tsx`) tidak lagi menjadi alur utama tab Tugas tetapi tetap dijaga kompatibilitasnya oleh `check-ui.cjs` & `check-managed.cjs`.
- **Rekomendasi Lanjutan (Jika Diperlukan di Fase Berikutnya)**:
  1. Jika MyLife ke depan membutuhkan alarm keras yang memutar MP3 kustom penuh bahkan saat aplikasi *killed* di layar terkunci Android, bangun Expo Config Plugin / Native Module Android (`AlarmManager.setAlarmClock` + `ForegroundService` `MEDIA_PLAYBACK` + `BroadcastReceiver` `BOOT_COMPLETED`) sambil mengaudit kelayakan kebijakan Google Play terlebih dahulu.
  2. Tambahkan tombol *Tes Alarm* opsional di `AlarmSoundPickerSheet` bila pengguna ingin menguji tampilan layar alarm berbunyi 10 detik secara langsung dari Pengaturan.
