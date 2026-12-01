# MYLIFE — SPESIFIKASI REVISI FITUR TASK MANAGEMENT & SMART TASK ALARM

**Jenis dokumen:** Product Requirements Document (PRD) + UX Specification + Technical Design Brief + Implementation & QA Checklist  
**Versi:** 1.0 — 2 Desember 2026  
**Status:** Spesifikasi target untuk **merevisi fitur yang SUDAH ADA**, **bukan membangun ulang dari nol**  
**Sasaran pembaca:** AI Coding Agent, Software Engineer, UI/UX Designer, QA Engineer  
**Platform prioritas:** Android; pertahankan dukungan platform lain bila proyek memang memilikinya  
**Basis:** Keputusan diskusi produk dan screenshot UI MyLife. **Belum ada audit repository atau uji perangkat** dalam penyusunan dokumen ini.

> **Instruksi terpenting untuk agent:** Baca dan audit implementasi Task Management MyLife saat ini secara menyeluruh, lalu lakukan revisi sekecil mungkin yang memenuhi spesifikasi ini. Pertahankan arsitektur, desain visual, data pengguna, dan fungsionalitas yang sudah benar. **Jangan menganggap field, struktur tabel, library, atau perilaku runtime tertentu telah ada sebelum memeriksa kode.** Jika implementasi aktual berbeda dari uraian screenshot, dokumentasikan selisihnya dan ikuti aturan keputusan di bagian akhir dokumen.

---

## 1. Ringkasan keputusan produk yang SUDAH disepakati

1. **Satu task maksimal memiliki satu alarm keras utama (opsional).** Alarm dikonfigurasi pada **Tambah Tugas** dan **Edit Tugas**, bukan per sesi pengerjaan.
2. **Satu task boleh memiliki banyak Waktu Pengerjaan (work sessions).** Setiap sesi hanya boleh menggunakan **pengingat notifikasi biasa** (atau tanpa pengingat). **Pilihan “Alarm Keras” di form sesi dihilangkan** setelah migrasi/kompatibilitas data lama dipastikan aman.
3. **Deadline / Tenggat**, **Jadwal Pengerjaan**, dan **Alarm Utama** adalah tiga konsep berbeda. Deadline tidak otomatis menjadi alarm.
4. Pada form Tambah/Edit Tugas, tampilkan satu kontrol **“Aktifkan Alarm”** di bagian **Waktu & Durasi**. Saat aktif, tampilkan **Tanggal Alarm**, **Jam Alarm**, dan satu baris ringkas **“Suara Alarm — Mengikuti Default / [nama suara]”**; saat nonaktif sembunyikan kontrol-kontrol tambahan.
5. Pengguna dapat memilih **suara default global MyLife** (termasuk audio lokal dari perangkat Android). **Opsional:** suatu task dapat menggunakan suara khusus yang mengesampingkan suara global. Pemilihan suara tidak wajib setiap kali menambah task.
6. Pemilihan suara khusus dilakukan melalui **bottom sheet / dialog ringkas**, bukan menjejalkan daftar suara ke form utama. Posisi baris suara **tepat di bawah tanggal dan jam alarm**, bukan di akhir form.
7. **Perilaku alarm:** pada waktunya, upayakan alarm terdengar jelas, bergetar jika diizinkan/dikonfigurasi, dan tampil melalui antarmuka alarm prioritas tinggi sesuai kemampuan Android. Alarm memiliki tindakan **Hentikan**, **Tunda 5 Menit**, dan **Tandai Selesai**.
8. **Batas durasi bunyi:** maksimal **2 menit** jika tidak direspons; kemudian suara dan getaran berhenti otomatis, sedangkan task **tetap belum selesai**. Tidak ada pengulangan otomatis kecuali pengguna sendiri memilih **Tunda**.
9. Tindakan **Hentikan Alarm** tidak sama dengan **Tandai Tugas Selesai**. Tindakan **Tunda** tidak mengubah deadline atau status task.
10. Fitur **“Langkah Pertama”** yang hanya berupa teks bebas dinilai tumpang tindih dengan **Deskripsi**. **Hapus dari UI pembuatan/edit/detail/list setelah audit dependensi**, tetapi **jangan hapus data lama secara destruktif**.
11. Fitur **“Langkah Kecil”** adalah checklist/subtask dengan progres dan **harus dipertahankan**. Jangan tertukar dengan “Langkah Pertama”.
12. Pertahankan identitas visual MyLife saat ini: nuansa **krem, minimalis, rapi, rounded corners, hierarchy jelas**. Revisi yang diminta adalah penyempurnaan alur dan konsistensi, **bukan redesign total**.
13. Pengingat sesi “10 menit sebelumnya” sudah tampak di UI, tetapi **belum pernah diverifikasi berjalan di perangkat**. Perlakukan semua klaim fungsi notifikasi/alarm saat ini sebagai **BELUM TERUJI** sampai ada bukti.

### Non-goals — jangan memperluas scope tanpa alasan kuat

- Tidak membuat ulang Task Management, Target, Milestone, maupun keseluruhan aplikasi.
- Tidak membuat alarm keras per sesi pengerjaan.
- Tidak membuat mesin alarm kedua yang terpisah dari penjadwalan yang ada jika satu service dapat digunakan kembali.
- Tidak menambahkan fitur kompleks seperti daftar 10 nada per tugas, kustomisasi volume granular, recurring alarm canggih, pengaturan snooze berlapis, kalender eksternal, AI scheduler, atau sinkronisasi cloud baru dalam revisi ini.
- Tidak menghapus fitur **Langkah Kecil**, pencarian, filter, progres, Focus, atau integrasi Target yang masih digunakan.

---

## 2. Kondisi awal yang diketahui & yang BELUM diketahui

### 2.1 Diketahui dari tampilan / keterangan pemilik produk

- **Daftar Tugas:** terdapat ringkasan/status seperti *Semua Aktif*, *Terjadwal*, *Kotak Masuk*, *Selesai*, pencarian/filter, dan pembuatan tugas cepat.
- **Form Tambah Tugas:** bagian *Detail Utama* (judul, deskripsi), *Waktu & Durasi* (durasi perkiraan, tanggal/jam tenggat), *Prioritas & Target*, *Langkah Pertama (opsional)*, dan tombol *Simpan Tugas*.
- **Rincian Tugas:** tindakan seperti *Mulai Fokus*, *Selesai*, *Di Hari Ini*, *Lanjut Besok*, *Nanti*, *Menunggu*; bagian *Langkah Kecil* dengan checklist/progres; bagian *Waktu Pengerjaan* yang bisa memuat beberapa sesi; pengingat sesi ditampilkan pada kartu jadwal.
- **Form Ubah Waktu Pengerjaan:** tanggal/waktu mulai-selesai, pilihan pengingat *Tanpa*, *Tepat waktu*, *10 menit sebelum*, dan pilihan mode *Notifikasi Biasa* / *Alarm Keras*.
- **Belum diketahui:** apakah alarm, penjadwalan notifikasi, penyimpanan custom audio, rehydration, dan lifecycle Android benar-benar diimplementasikan dan berjalan.

### 2.2 Wajib dikonfirmasi agent dari source code (bukan bertanya ulang ke pengguna jika dapat ditelusuri)

- Teknologi aktual: Flutter / React Native / native / lainnya; target Android minimum/maximum dan konfigurasi build.
- Struktur feature-first / clean architecture aktual; entry point, router, dependency injection, repositories, persistence, UI state, model.
- Entitas dan relasi data: Task, Target/Milestone, Work Session, Subtask, Notification, Alarm, Settings.
- Fungsi setiap status tugas dan perubahan status yang ada.
- Implementasi notification channel, exact scheduling, full-screen intent, audio playback, foreground service (jika relevan), local file picker, izin.
- Database lokal, schema version, migration, backup/import/export, serta pengujian yang ada.
- Apakah kolom *Langkah Pertama* dipakai oleh analytics, list preview, search, filter, ekspor/impor, atau komponen lain.
- Apakah *Selesai* otomatis mengubah progres target atau milestone.

> **Tindakan agent:** inventaris fitur & data dahulu; jangan menimpa atau menghapus perilaku lama yang belum dipahami.

---

## 3. Prinsip UX dan sistem desain

### 3.1 Prinsip

1. **Progressive disclosure:** tampilkan hanya kontrol yang relevan saat pengguna membutuhkan.
2. **Satu sumber kebenaran:** alarm utama milik Task; pengingat sesi milik Work Session; suara default milik Settings.
3. **Minim kebingungan:** istilah *Tenggat*, *Waktu Pengerjaan*, *Alarm* tidak boleh saling menggantikan.
4. **Pola konsisten:** komponen form, input, label, spacing, typography, card, tombol, bottom sheet, error text mengikuti komponen/tokens yang ditemukan pada proyek.
5. **Keamanan data dulu:** revisi UI tidak menjadi alasan untuk kehilangan data task lama.
6. **Graceful degradation:** ketika Android membatasi alarm layar penuh/tepat waktu/suara, berikan perilaku fallback dan pesan yang jujur.
7. **Aksesibilitas:** label jelas, area tap nyaman, kontras baik, text scaling, screen reader, focus, keterbacaan jam/tanggal.

### 3.2 Aturan desain spesifik

- **Jangan menciptakan angka padding, radius, font, atau warna baru tanpa melihat design tokens yang ada.** Jika ditemukan banyak variasi, pilih standar proyek yang paling stabil dan dokumentasikan.
- Gunakan pola **kelompok**: Deadline → Toggle Alarm → Tanggal & Jam Alarm → Suara Alarm. Pertahankan estimasi durasi pada bagian yang logis sesuai layout aktual.
- Jika alarm **OFF**, sembunyikan tanggal/jam alarm dan suara; jangan tinggalkan ruang kosong besar.
- Jika alarm **ON**, field wajib ditandai jelas, validasi tampil dekat field, dan ringkasan suara selalu tampak.
- Suara: nilai baris berupa `Mengikuti default` atau nama audio pilihan (dengan truncation yang baik untuk nama panjang).
- **Bottom sheet** untuk memilih sumber suara; berikan aksi *Gunakan Default*, *Pilih dari Perangkat*, *Pratinjau* bila layak, dan *Batal*. Jangan memaksa pengguna memilih file untuk bisa menyimpan task.
- Hormati status loading, disabled, error, permission denied, dan cancel file picker.
- Teks UI sebaiknya pendek dan tidak terlalu teknis. Jangan menampilkan istilah seperti URI, exact alarm, foreground service dalam form biasa.

---

## 4. Spesifikasi struktur Form Tambah/Edit Tugas

### 4.1 Struktur target

```text
Tambah Tugas / Edit Tugas
├── Detail Utama
│   ├── Judul tugas *
│   └── Deskripsi (opsional)
├── Waktu & Durasi
│   ├── Perkiraan durasi (jika memang sudah digunakan)
│   ├── Tanggal tenggat (opsional)
│   ├── Jam tenggat (opsional / sesuai aturan data aktual)
│   ├── [Switch] Aktifkan Alarm           ← default OFF untuk task baru
│   └── Jika ON:
│       ├── Tanggal alarm *
│       ├── Jam alarm *
│       └── [Baris] Suara Alarm — Mengikuti default  >
├── Prioritas & Target
│   ├── Prioritas
│   └── Hubungkan ke target/milestone (jika implementasi mendukung)
└── [Tombol utama] Simpan Tugas / Simpan Perubahan
```

**Hapus dari UI:** `Langkah Pertama (opsional)` sebagai field teks mandiri; jangan hapus `Langkah Kecil` pada Rincian Tugas.

### 4.2 Interaksi form

| Kondisi | Tampilan & perilaku yang diharapkan |
|---|---|
| Membuat task baru | Alarm OFF; form tidak menampilkan tanggal/jam/suara alarm. |
| Alarm dinyalakan, deadline ada & masih di masa depan | Prefill tanggal/jam alarm dari deadline sebagai titik awal; tetap bisa diedit secara mandiri. |
| Alarm dinyalakan, deadline belum ada / sudah lewat | Minta tanggal & jam alarm valid; **jangan diam-diam menjadwalkan waktu lampau**. Pilih nilai awal yang masuk akal atau biarkan kosong dan minta input. |
| Deadline berubah setelah alarm dikustomisasi | **Jangan menimpa** jadwal alarm yang sengaja diatur pengguna. Jika masih mengikuti deadline secara eksplisit, boleh ikut berubah dengan indikator jelas. |
| Alarm dimatikan | Sembunyikan kontrol turunannya; batalkan penjadwalan aktif ketika perubahan berhasil disimpan. |
| Suara diubah | Hanya ubah override task jika pengguna memilih suara khusus; *Gunakan default* menghapus override. |
| Simpan valid | Simpan task dahulu secara konsisten, jadwalkan/batalkan alarm terkait, berikan feedback. |
| Penjadwalan gagal | Task tidak boleh diam-diam dianggap memiliki alarm aktif yang berfungsi; tampilkan status/feedback dan solusi. |
| Edit task | Tampilkan status alarm, waktu, suara, dan batas izin sebenarnya dari data yang tersimpan. |

### 4.3 Validasi

- Judul wajib mengikuti batas karakter proyek saat ini.
- Jika alarm ON, `alarmAt` wajib berupa tanggal+jam valid di masa depan saat pertama kali dijadwalkan.
- Deadline **tidak wajib sama** dengan `alarmAt`. Alarm boleh lebih awal dari deadline; bila setelah deadline, tampilkan peringatan ringan jika masuk akal, tidak otomatis melarang.
- Tidak boleh ada jadwal aktif yang menunjuk ke Task yang sudah dihapus/selesai.
- Dilarang menjadwalkan alarm berulang tanpa disadari saat pengguna menekan Simpan beberapa kali.
- Ketika pengaturan izin belum tersedia, jelaskan dampaknya dengan kata-kata sederhana; jangan meminta semua izin sebelum pengguna mengaktifkan alarm.
- Jika task lama menyimpan nilai alarm yang sudah lewat, tampilkan informasi historis atau nonaktifkan penjadwalan lampau, **tanpa menyentuh status selesai task**.

---

## 5. Rincian Tugas dan Daftar Tugas

### 5.1 Rincian Tugas

Pertahankan fungsi yang ada dan tambahkan **ringkasan Alarm Utama** pada lokasi yang logis dekat informasi tenggat/jadwal:

- Jika OFF: `Alarm: Tidak aktif` (boleh berupa row sederhana jika tidak membebani UI).
- Jika ON dan sukses terjadwal: `Alarm: Rab, 2 Des • 19.00` serta label suara bila relevan.
- Jika izin dibatasi / gagal terjadwal: status yang jujur, misalnya `Alarm perlu izin` dengan CTA menuju tindakan yang tepat.
- Tap ringkasan alarm membuka **Edit Tugas** / editor alarm yang menggunakan **data model yang sama**, bukan fitur paralel.
- Aksi `Selesai` membatalkan alarm aktif dan pengingat sesi yang tidak lagi relevan, sambil menjaga histori tugas.
- **Langkah Kecil** tetap bisa ditambah/dicentang dan progres tetap berfungsi.
- **Langkah Pertama** yang berupa teks di detail dihilangkan dari UI setelah audit migrasi; konten lama tetap aman.

### 5.2 Daftar Tugas

- Pertahankan kategori/status, search, filter, dan tampilan kartu eksisting.
- Gunakan indikator alarm yang **ringkas** pada task yang alarmnya aktif, misalnya ikon lonceng + waktu; jangan memenuhi kartu dengan detail suara.
- Pastikan filter, badge, status selesai, perubahan tenggat, dan urutan tetap konsisten setelah revisi.
- Bila Task diselesaikan lewat layar alarm, status pada daftar dan rincian harus berubah sesuai data sumber yang sama.

### 5.3 Tindakan lain

- `Mulai Fokus`, `Di Hari Ini`, `Lanjut Besok`, `Nanti`, `Menunggu`, dan pengaturan Target tetap bekerja. Audit dampak status-state tersebut sebelum menentukan apakah suatu aksi harus membatalkan/menjadwal ulang alarm. **Jangan mengubah makna status atau jadwal tanpa bukti dan acceptance criteria**.
- Penghapusan Task harus membatalkan jadwal alarm dan sesi terkait sebelum/bersamaan dengan operasi data; mekanisme recovery disiapkan bila salah satu tahap gagal.

---

## 6. Waktu Pengerjaan: banyak sesi, notifikasi biasa saja

### 6.1 Konsep

```text
Task (1)
├── Work Session A  (hari 1, mulai–selesai, pengingat biasa)
├── Work Session B  (hari 2, mulai–selesai, pengingat biasa)
├── Work Session C  (hari 3, mulai–selesai, tanpa pengingat)
└── Main Alarm      (opsional, maks. 1, suara per task/default)
```

### 6.2 Form Tambah/Ubah Sesi

- Pertahankan tanggal/waktu mulai-selesai, pengingat `Tanpa`, `Tepat waktu`, `10 menit sebelum` jika masih diperlukan.
- Hilangkan radio/tab **Notifikasi Biasa vs Alarm Keras** karena sesi kini tidak menggunakan alarm keras; label sesi cukup **Pengingat**.
- Jika `Tanpa`, jangan tampilkan pilihan mode atau suara; **tidak ada notifikasi yang harus dijadwalkan**.
- Sesi bisa dibuat, diedit, dihapus berkali-kali, independen dari alarm utama task.
- Bila `10 menit sebelum` menghasilkan waktu notifikasi di masa lalu, cegah penjadwalan lampau dan beri penjelasan sesuai konteks.
- Bila sesi dan alarm utama jatuh di waktu sama, **hindari duplikasi yang membingungkan** berdasarkan kebijakan deduplikasi: alarm utama punya prioritas lebih tinggi untuk momen yang sama; notifikasi sesi identik dapat disupresi, sementara histori/logis sesi tetap ada.

### 6.3 Data sesi lama yang bertipe “Alarm Keras”

**Jangan sekadar menghapus field atau mematikan alarm lama diam-diam.** Agent harus:

1. Inventaris seluruh record sesi lama dan implementasi reminder mode.
2. Tentukan strategi migrasi non-destruktif: konversi sesi menjadi `notifikasi biasa`; bila ada alarm keras aktif di sesi lama, prioritaskan **preservasi intent pengguna** dengan migrasi terarah ke main alarm bila task belum punya main alarm dan jadwalnya dapat ditentukan dengan jelas.
3. Jika **lebih dari satu** sesi lama memiliki alarm keras, atau task sudah memiliki alarm utama, **jangan menebak** sesi mana yang harus menjadi alarm utama. Pertahankan metadata lama, tandai konflik dan sediakan kebijakan/mekanisme penyelesaian yang aman sebelum produksi.
4. Pastikan tidak tersisa alarm native aktif yang orphan setelah perubahan.
5. Uji migrasi dengan fixture data lama; jangan merusak versi database atau proses impor/ekspor.

---

## 7. Pengaturan suara alarm: default global + override task

### 7.1 Pengaturan global MyLife

Di `Pengaturan` → `Alarm` (nama submenu dapat mengikuti struktur Settings yang sudah ada):

- `Suara alarm default` → suara bawaan aplikasi atau audio dari perangkat.
- `Putar contoh` dan `Hentikan pratinjau` jika teknis memungkinkan.
- `Getaran` bisa mengikuti pengaturan default sistem/proyek; jangan membuat banyak opsi baru jika belum diperlukan.
- Tidak perlu menambahkan pengaturan durasi alarm untuk MVP ini; **durasi standar = maksimal 2 menit**, sesuai keputusan produk.
- Suara default yang berubah berlaku untuk task **tanpa override suara khusus**.

### 7.2 Per tugas

Pada form Add/Edit ketika alarm ON:

```text
Suara Alarm
Mengikuti default MyLife                  >
```

Saat diketuk, tampilkan bottom sheet sederhana:

```text
Pilih Suara Alarm
( ) Gunakan suara default MyLife
( ) Pilih audio dari perangkat
[Pratinjau bila telah dipilih]
[Batal]
```

Jika memilih audio dari perangkat, gunakan **system file picker**; jangan membutuhkan akses ke seluruh penyimpanan tanpa alasan. Saat pengambilan file dibatalkan, pilihan suara lama tetap ada. Nama file panjang dipotong secara rapi; jangan menampilkan path internal.

### 7.3 Persistensi & fallback audio lokal

- Pilihan global dan per-task harus mempertahankan identitas audio secara tahan restart (misalnya URI dengan persistable access atau salinan file yang dikelola aman; pilih sesuai stack dan kebijakan platform aktual).
- Android dapat kehilangan akses jika file dihapus/dipindahkan. Pada kondisi tersebut, gunakan **suara fallback bawaan** dan sampaikan keadaan ini dengan wajar, bukan crash atau alarm senyap.
- Selidiki kompatibilitas file audio, ukuran file, potensi DRM, dan kebijakan izin sebelum memutuskan format yang didukung.
- Jika alarm harus diputar ketika proses aplikasi mati, pastikan arsitektur penjadwal/pemutar audio benar-benar dapat mengakses suara secara native pada waktu alarm; **jangan mengandalkan widget yang masih hidup di foreground**.
- Jika suara pilihan bersifat panjang, **potong playback** ketika batas 2 menit atau aksi Hentikan/Selesai; jangan menjanjikan lagu diputar sampai akhir.
- Keras suara tetap tunduk pada **pengaturan volume dan kebijakan audio Android**; aplikasi tidak boleh menjanjikan bisa melewati mode senyap, DND, atau batas sistem.

---

## 8. Siklus hidup Alarm Utama dan perilaku runtime

### 8.1 State dan event minimum

State domain yang direkomendasikan (sesuaikan model proyek):

- `disabled`: toggle OFF.
- `scheduled`: jadwal berhasil diregistrasikan.
- `ringing`: alarm sedang berbunyi/ditampilkan.
- `snoozed`: dijadwalkan ulang akibat aksi pengguna.
- `dismissed`: alarm sudah dihentikan, Task belum tentu selesai.
- `expired`: suara berhenti karena batas 2 menit; Task tetap belum selesai.
- `permission_required` / `scheduling_failed`: tidak ada jaminan alarm keras dapat dieksekusi; jangan tunjukkan seolah `scheduled`.

Ini adalah **model perilaku konseptual**, bukan perintah membuat enum baru jika pola state proyek sudah memadai.

### 8.2 Tabel perilaku

| Peristiwa | Tindakan | Status task | Jadwal/alarm |
|---|---|---|---|
| Toggle alarm ON & Simpan | Validasi dan schedule satu main alarm | Tidak berubah | 1 alarm terdaftar jika berhasil |
| Alarm mencapai tanggal & jam | Putar suara/getaran dan tampilkan UI alarm sesuai izin | Tidak berubah | Berstatus ringing |
| Tekan `Hentikan` | Hentikan suara/getaran dan tutup/pulihkan UI | Tetap belum selesai | Jangan berbunyi ulang otomatis |
| Tekan `Tunda 5 Menit` | Hentikan suara, schedule 5 menit dari tindakan | Tidak berubah | Maksimal 1 kejadian snooze aktif per main alarm |
| Tekan `Tandai Selesai` | Hentikan suara, selesaikan Task melalui use case utama | Selesai | Batalkan main alarm dan reminder sesi yang relevan |
| Tidak ada respons sampai 2 menit | Hentikan otomatis; sisakan notifikasi informatif sesuai sistem | Tidak berubah | Expired; tanpa auto-repeat |
| Ubah waktu alarm | Batalkan identitas jadwal lama, schedule jadwal baru | Tidak berubah | Tidak boleh menghasilkan dua alarm |
| Matikan alarm | Batalkan jadwal/snooze pending | Tidak berubah | Disabled |
| Hapus task | Batalkan jadwal/snooze dan pengingat terkait | Dihapus sesuai alur | Tidak boleh ada orphan |
| Restart perangkat | Pulihkan jadwal eligible yang masih future setelah boot jika diizinkan dan sesuai kemampuan platform | Tidak berubah | Rekonsiliasi jadwal |
| Izin dicabut | Tampilkan status keterbatasan, jangan diam-diam sukses | Tidak berubah | Coba fallback yang diperbolehkan |

### 8.3 Desain layar alarm

Prioritas informasi:

1. Judul Task (maksimal beberapa baris, aman untuk teks panjang).
2. Label `Pengingat Tugas` dan tanggal/jam relevan.
3. Tombol utama **Hentikan** (jelas dan mudah ditekan).
4. Tindakan **Tunda 5 Menit** dan **Tandai Selesai** (tidak mudah salah tekan; urutan dan penekanan visual mengikuti design system).
5. Saat Task telah dihapus/diselesaikan dari tempat lain, alarm yang muncul harus menghentikan playback dan tidak menyajikan status palsu.

Gunakan safe area, ukuran sentuh aksesibel, mode layar terkunci bila platform mendukung, dan fallback heads-up/notifikasi jika full-screen tidak diperbolehkan.

### 8.4 Idempotensi dan concurrency

- Identitas stabil `taskId` untuk **satu main alarm**; event ID native yang terikat secara konsisten.
- Re-save tanpa perubahan tidak boleh membuat duplikat.
- Tombol Hentikan/Selesai/Snooze aman ditekan dua kali atau ketika callback dipanggil ulang.
- Pada beberapa alarm task berbeda yang jatuh pada menit sama, jangan saling membatalkan tanpa alasan; tentukan urutan/queue kebijakan sistem dan uji.
- Proses recovery saat aplikasi mati, restart perangkat, update aplikasi, perubahan zona waktu/jam, dan edit/hapus ketika alarm pending.

---

## 9. Arsitektur yang DIREKOMENDASIKAN — adaptasikan pada struktur aktual

**Jangan membuat proyek menjadi lebih rumit dari perlu.** Reuse feature-first, Clean Architecture, database, state management, dan mekanisme notifikasi yang memang sudah ada.

### 9.1 Tanggung jawab modul

```text
Presentation
  TaskListScreen
  TaskFormScreen / EditTaskScreen
  TaskDetailScreen
  WorkSessionForm
  AlarmSoundPickerSheet
  AlarmRingingScreen / native alarm activity
  AlarmSettingsScreen (jika settings module tersedia)
        |
Application / Domain
  CreateTask / UpdateTask / CompleteTask / DeleteTask
  ManageWorkSessions
  UpdateMainAlarm / DismissAlarm / SnoozeAlarm
  ResolveAlarmSound (task override -> global -> fallback)
  ValidateScheduling + ReconcilePendingAlarms
        |
Data / Infrastructure
  TaskRepository + WorkSessionRepository + SettingsRepository
  AlarmSchedulerGateway (Android-native bridge bila perlu)
  SessionNotificationScheduler
  AudioSelectionStorage + AudioPlayback integration
  Local DB / persistence & migrations
```

**Catatan:** Nama kelas hanya contoh pembagian tanggung jawab. Agent harus mengikuti naming convention aplikasi, bukan menambahkan seluruh kelas secara mekanis.

### 9.2 Model data konseptual

```text
Task
  id: stable ID
  title, description, priority, deadlineAt?, estimatedDuration?, targetId?
  status, ...field eksisting...
  mainAlarmEnabled: bool
  mainAlarmAt: datetime?        // hanya aktif jika enabled
  alarmSoundOverrideId: id?     // null = follow global default
  ...metadata minimal untuk scheduling/recovery jika dibutuhkan...

WorkSession
  id, taskId
  startAt, endAt
  reminderOffset: none | atStart | tenMinutesBefore | ...existing supported...
  // Tidak ada pilihan hard alarm aktif di UI baru

AppSettings
  defaultAlarmSoundId: id | builtinDefault
  vibrationPreference?: existing setting

AudioAssetMetadata
  id, displayName, sourceType, durableUriOrManagedLocalReference,
  available?, ...minimal metadata...
```

- Tetap gunakan konvensi `DateTime`/UTC/local timezone sesuai proyek. Simpan bentuk waktu dengan strategi konversi yang jelas; **jangan menambah field ganda tanpa kebutuhan**.
- Prioritaskan **satu definisi alarm utama per Task**, bukan membuat dua tabel sumber jadwal saling bersaing.
- Jika database lama sudah memiliki skema alarm, lakukan migrasi incremental yang kompatibel, bukan menggantinya secara destruktif.
- Tentukan kebutuhan ekspor/impor & backup agar alarm, suara override, dan sesi tidak hilang/menjadi dangling setelah restore.

### 9.3 Diagram relasi

```mermaid
flowchart LR
    T[Task] -->|1 ke banyak| W[Work Sessions]
    T -->|0 atau 1| A[Main Alarm]
    W --> N[Notifikasi Biasa]
    A --> S[Sound Resolver]
    S --> O[Override Suara Task]
    S --> G[Default Global MyLife]
    G --> F[Fallback Bawaan]
    T -->|opsional| M[Target / Milestone]
```

### 9.4 Satu scheduler, tetapi pemisahan intent

- Pusatkan identitas dan sinkronisasi semua event terjadwal agar tidak terjadi orphan/double schedule.
- Pisahkan **jenis intent**: main hard alarm vs session notification. Keduanya dapat memakai gateway scheduler yang sama bila abstraksinya mendukung, tetapi kebijakan playback/UI tetap berbeda.
- Lakukan persistensi perubahan dan sync penjadwal dengan mekanisme idempotent/reconciliation; jika salah satu gagal, tandai pending retry/failed dan tampilkan status yang jujur.
- Gunakan lifecycle/native integration yang benar untuk Android; jangan menyatakan Flutter/JS background timer biasa cukup untuk alarm presisi.

---

## 10. Pembatasan Android, izin, dan kelayakan distribusi

**WAJIB diuji dan diverifikasi terhadap target SDK serta kebijakan Google Play terbaru sebelum rilis.**

### 10.1 Exact alarm

- Periksa apakah penjadwalan pada tanggal & jam tertentu membutuhkan API exact alarm dan jenis permission yang relevan.
- Pada banyak instalasi Android 14+, `SCHEDULE_EXACT_ALARM` dapat **tidak diberikan secara default**. Periksa `canScheduleExactAlarms()` atau padanan library/platform yang benar, dan tangani denial tanpa crash.
- Jangan meminta izin exact alarm jika klasifikasi aplikasi/kebijakan tidak memenuhi syarat; evaluasi apakah aplikasi Task Management memenuhi kriteria yang diizinkan. Jangan mengganti permission demi menghindari kebijakan.
- Jika izin tidak tersedia, tampilkan penjelasan dan **fallback notifikasi yang diizinkan** dengan catatan pengiriman bisa tidak setepat alarm utama. Hindari klaim palsu bahwa alarm pasti tepat waktu.

### 10.2 Full-screen intent

- Full-screen intent adalah use case prioritas tinggi dan dibatasi; Android 14+ memperketat akses `USE_FULL_SCREEN_INTENT` dan Google Play membatasi pemberian otomatis terutama untuk aplikasi yang fungsi intinya alarm/panggilan.
- **Jangan mengasumsikan aplikasi produktivitas MyLife otomatis memenuhi syarat.** Evaluasi kebijakan, deklarasi Play Console, serta apakah fitur alarm cukup menjadi fungsi inti yang memenuhi persyaratan. Jika tidak sesuai, jangan memaksa izin atau mengakali pembatasan.
- Saat layar **terbuka**, sistem dapat memilih **heads-up notification** alih-alih activity full-screen. Saat **terkunci**, hasilnya mengikuti izin, versi Android, dan kebijakan perangkat.
- Buat fallback notifikasi yang jelas dan dapat diketuk untuk membuka layar detail atau tindakan alarm.

### 10.3 Notification permission, channel, dan audio

- Tangani runtime notification permission (jika relevan), notification channel importance, DND, vibration, audio focus dan lifecycle yang benar.
- Perubahan karakteristik channel Android bisa memerlukan channel yang sesuai; jangan mengandalkan modifikasi setelan channel yang sudah dikendalikan pengguna.
- Jangan menjanjikan suara “maksimal” melebihi volume/peraturan perangkat. Hormati kontrol pengguna dan sediakan informasi bila suara dibisukan.
- System file picker Android (`ACTION_OPEN_DOCUMENT` atau mekanisme resmi setara) lebih disukai ketimbang meminta akses storage luas untuk memilih satu berkas. Akses file dapat hilang bila file dipindah/hapus.
- Perangkat yang **force-stop secara eksplisit**, optimasi OEM tertentu, penolakan izin, dan kondisi OS dapat membatasi pengiriman. Dokumentasikan keterbatasan, jangan mengklaim 100% reliable tanpa uji.

### 10.4 Rujukan resmi untuk agent

- Android Developers — Schedule alarms: https://developer.android.com/develop/background-work/services/alarms
- Android 14 — Exact alarms denied by default: https://developer.android.com/about/versions/14/changes/schedule-exact-alarms
- Android Notifications / Full-screen behavior: https://developer.android.com/reference/android/app/Notification.Builder
- Android Storage Access Framework: https://developer.android.com/training/data-storage/shared/documents-files
- Google Play Console — Full-screen intent requirements: https://support.google.com/googleplay/android-developer/answer/13392821?hl=en
- Google Play Console — Permissions and APIs that access sensitive info: https://support.google.com/googleplay/android-developer/answer/16558241?hl=en

> Catatan: daftar sumber adalah dasar kebijakan/teknis, **bukan bukti bahwa implementasi kode MyLife sudah memenuhi persyaratan**. Agent wajib memverifikasi kembali sesuai versi dependency, target SDK, dan kebijakan distribusi pada saat mengerjakan revisi.

---

## 11. User flow target

### 11.1 Buat Task tanpa alarm

```mermaid
flowchart TD
  A[Daftar Tugas] --> B[Tambah Tugas]
  B --> C[Isi Judul dan Data Opsional]
  C --> D{Aktifkan Alarm?}
  D -->|Tidak| E[Simpan Task]
  E --> F[Task tampil di daftar]
```

### 11.2 Buat Task dengan alarm

```mermaid
flowchart TD
  A[Tambah / Edit Tugas] --> B[Aktifkan Alarm]
  B --> C[Atur Tanggal dan Jam Alarm]
  C --> D{Ganti suara khusus?}
  D -->|Tidak| E[Gunakan Default Global]
  D -->|Ya| F[Bottom Sheet Pilih Suara]
  F --> G[Audio Perangkat / Default]
  E --> H[Simpan Task]
  G --> H
  H --> I{Izin dan scheduling berhasil?}
  I -->|Ya| J[Alarm Aktif dan Terjadwal]
  I -->|Tidak| K[Tampilkan Status dan Langkah Perbaikan]
```

### 11.3 Saat alarm berbunyi

```mermaid
flowchart TD
  A[Waktu Alarm Tiba] --> B{Platform mengizinkan Full-screen?}
  B -->|Ya| C[UI Alarm Prioritas Tinggi]
  B -->|Tidak| D[Fallback Notifikasi/Heads-up]
  C --> E{Aksi pengguna}
  D --> E
  E -->|Hentikan| F[Stop audio; Task belum selesai]
  E -->|Tunda 5 Menit| G[Schedule snooze 1x]
  E -->|Tandai Selesai| H[Complete Task dan cancel jadwal]
  E -->|Tidak merespons 2 menit| I[Stop otomatis; Task belum selesai]
```

### 11.4 Jadwal pengerjaan

```mermaid
flowchart TD
  A[Rincian Tugas] --> B[Tambah / Ubah Waktu Pengerjaan]
  B --> C[Atur Mulai dan Selesai]
  C --> D{Pengingat Sesi}
  D -->|Tanpa| E[Simpan tanpa Notifikasi]
  D -->|Tepat Waktu / 10 Menit Sebelum| F[Schedule Notifikasi Biasa]
  E --> G[Sesi tampil di Rincian]
  F --> G
```

---

## 12. Audit pra-implementasi — HARUS dilaksanakan terlebih dahulu

Buat ringkasan audit di `docs/audits/TASK_MANAGEMENT_PRE_REVISION_AUDIT.md` (atau folder docs yang cocok) sebelum perubahan signifikan:

| Area | Apa yang wajib diperiksa | Bukti output |
|---|---|---|
| Struktur proyek | Layer, folder, router, DI, state manager | File path utama dan diagram aktual |
| Inventory screen | Daftar, Tambah, Edit, Rincian, sesi, Settings, UI alarm | Daftar screen & status code reviewed/verified |
| Inventory field | Setiap field form dan mapping model | Tabel field → widget → state → repository |
| Task lifecycle | Create/edit/complete/delete dan cross-feature | Alur data & risiko regresi |
| Langkah Pertama | Semua tempat baca/tulis/eksport | Dampak aman penghapusan UI |
| Langkah Kecil | Entity/progress/checklist | Test yang harus dijaga |
| Work Session | Banyak jadwal, mode lama, update/delete | Model dan migrasi sesi lama |
| Reminder | API scheduler, IDs, cancellation, boot | Status implementasi sebenarnya |
| Alarm keras | UI opsi vs fungsi native | Bukti apakah berfungsi atau belum |
| Audio | Nada, file picker, persistensi | Ketersediaan dukungan dan batasan |
| UI consistency | Spacing, padding, radius, typography, safe area | Perbandingan kode dan screenshot bila tersedia |
| Platform | target SDK, permissions, channel, manifest | Daftar izin dan risiko Play policy |
| Testing | Unit/widget/integration/manual | Hasil sebenarnya; jangan mengarang PASS |

**Aturan kerja agent:** status `CODE REVIEWED` ≠ `RUNTIME VERIFIED`; tidak ada klaim berhasil sebelum tes pada perangkat yang relevan.

---

## 13. Rencana implementasi bertahap — jangan big-bang refactor

### Tahap 0 — Baseline

- [ ] Catat branch/commit awal, struktur dan stack, working tree, fitur yang berfungsi.
- [ ] Baca sumber code alur Task, Work Session, reminders, Settings, Target/Milestone.
- [ ] Inventaris dependensi/izin yang sudah ada; jangan menambah dependency jika tidak perlu.
- [ ] Jalankan test/lint/build baseline yang aman dan catat hasil.

### Tahap 1 — Model & migrasi aman

- [ ] Tegaskan satu `MainAlarm` per Task (reuse existing model bila bisa).
- [ ] Tegaskan reminder Work Session hanya notifikasi biasa.
- [ ] Buat strategi data lama *Alarm Keras per sesi* tanpa kehilangan intent/data.
- [ ] Pertahankan data `Langkah Pertama` tersembunyi terlebih dahulu.
- [ ] Pastikan default sound + per-task override bisa direpresentasikan dengan stabil.

### Tahap 2 — UX form dan detail

- [ ] Tambah toggle *Aktifkan Alarm* pada form Add/Edit.
- [ ] Tampilkan field tanggal/jam dan baris suara hanya ketika ON.
- [ ] Bottom sheet suara ringkas; handle cancel, failure, permission.
- [ ] Hilangkan field dan display *Langkah Pertama*; jangan menyentuh *Langkah Kecil*.
- [ ] Hapus opsi Alarm Keras pada form Work Session setelah strategi migrasi siap.
- [ ] Tampilkan indikator Alarm Utama di Detail Task dan indikator ringan di List.
- [ ] Pertahankan UI tokens MyLife, padding, radius, typography, dan pola validasi.

### Tahap 3 — Integrasi native alarm & suara

- [ ] Implementasi/pakai ulang scheduler dengan exact-timing hanya jika diizinkan.
- [ ] Satu stable schedule identity per Task, cancel/reschedule aman.
- [ ] Resolver suara global → override task → fallback.
- [ ] Implementasi layar alarm dan aksi Hentikan/Tunda/Selesai.
- [ ] Implementasi batas bunyi 2 menit, hentikan audio/getar.
- [ ] Reconcile saat restart app/device dan ketika izin berubah.
- [ ] Fallback notifikasi saat izin/policy tidak mengizinkan full-screen.

### Tahap 4 — Regression, dokumentasi, release readiness

- [ ] Unit, widget/component, integration, manual device testing.
- [ ] Uji UI light/dark bila didukung, font besar, screen kecil, safe area.
- [ ] Uji Android 12/13/14+ sesuai perangkat/emulator tersedia.
- [ ] Cek deklarasi permission dan kebijakan Google Play sebelum rilis.
- [ ] Review perubahan file dan pastikan tak ada unrelated refactor.
- [ ] Dokumentasikan residual risk serta fitur yang belum teruji.

---

## 14. Test plan & acceptance criteria

### 14.1 Matriks uji minimum

| ID | Skenario | Harapan |
|---|---|---|
| T01 | Tambah task alarm OFF | Task tersimpan, tidak ada jadwal alarm utama. |
| T02 | Tambah task alarm ON di masa depan | Persis satu alarm utama terjadwal. |
| T03 | Toggle ON tanpa tanggal/jam valid | Validasi jelas; tidak menyimpan alarm invalid. |
| T04 | Set alarm sebelum deadline | Berhasil; deadline tidak berubah. |
| T05 | Edit waktu alarm berkali-kali | Jadwal lama batal, tidak ada alarm dobel. |
| T06 | Edit deadline setelah memilih alarm custom | Alarm custom tidak tertimpa diam-diam. |
| T07 | Matikan alarm yang sebelumnya ON | Jadwal dan snooze pending dibatalkan. |
| T08 | Selesaikan task sebelum alarm berbunyi | Alarm tidak berbunyi; task tetap selesai. |
| T09 | Hapus task sebelum alarm | Tidak ada alarm orphan. |
| T10 | Hentikan alarm | Suara berhenti, task **belum selesai**. |
| T11 | Tunda 5 menit | Alarm berhenti dan kembali sesuai jadwal tunda jika diizinkan. |
| T12 | Tandai Selesai dari layar alarm | Task selesai satu kali, jadwal batal, list/detail sinkron. |
| T13 | Tidak direspons selama 2 menit | Suara/getaran berhenti otomatis; task tidak berubah menjadi selesai. |
| T14 | Task A & Task B alarm bersamaan | Tidak saling membatalkan; perilaku multi-alarm terdefinisi. |
| T15 | Banyak sesi pengerjaan pada satu task | Semua sesi tersimpan dan bisa edit/hapus; main alarm tetap satu. |
| T16 | Reminder sesi `Tepat waktu` | Notifikasi biasa, bukan alarm keras. |
| T17 | Reminder sesi `10 menit sebelum` | Notifikasi dikirim sesuai kemampuan OS; status teruji pada perangkat. |
| T18 | Reminder sesi `Tanpa` | Tidak ada notifikasi terjadwal. |
| T19 | Sesi dan main alarm di waktu sama | Tidak menghasilkan dua pengalaman pengingat identik yang mengganggu. |
| T20 | Ganti default sound global | Task tanpa override mengikuti default baru. |
| T21 | Override sound khusus pada Task A | Hanya Task A memakai suara khusus; Task B tetap default. |
| T22 | File suara dihapus/dipindah | Tidak crash, fallback aman dan status jelas. |
| T23 | Batalkan file picker | Suara sebelumnya tidak berubah. |
| T24 | Alarm saat app foreground/background/terminated by OS | Hasil dicatat per kondisi; tidak mengandalkan timer UI. |
| T25 | Alarm ketika HP terkunci vs terbuka | Sesuai kemampuan & izin Android; fallback berfungsi. |
| T26 | Exact/full-screen/notification permission ditolak | Tidak crash, tidak mengklaim sukses, fallback/petunjuk tersedia. |
| T27 | Restart HP / ubah waktu / zona waktu | Jadwal direkonsiliasi menurut aturan yang dipilih. |
| T28 | Impor/restore data versi lama | Data lama aman, Task/Session/Target tetap benar. |
| T29 | Langkah Pertama hilang dari UI | Data lama tidak terhapus destruktif, tak ada blank space/bug. |
| T30 | Langkah Kecil/checklist | Tambah/centang/progres tetap berjalan. |
| T31 | Layar kecil, keyboard, font besar, tombol | Tidak overflow/clipping; semua kontrol dapat diakses. |
| T32 | Repeated Save / click dua kali | Tidak menduplikasi Task, alarm, atau notifikasi. |

### 14.2 Syarat selesai (*Definition of Done*)

Revisi **belum selesai** sampai seluruh hal berikut terpenuhi:

- [ ] Form Tambah/Edit Task memiliki satu toggle alarm utama; suara ringkas di bawah tanggal/jam alarm.
- [ ] Satu Task maksimum satu alarm keras utama; tidak ada fitur hard alarm pada sesi pengerjaan baru.
- [ ] Work Session tetap dapat lebih dari satu dan pengingat sesi tetap berbentuk notifikasi biasa.
- [ ] Default global dan suara khusus per Task mengikuti aturan pewarisan yang benar.
- [ ] Bunyi berhenti otomatis dalam ≤2 menit bila tidak direspons (pada kondisi OS/perangkat yang mendukung playback).
- [ ] Hentikan / Tunda 5 Menit / Tandai Selesai mempunyai efek berbeda dan benar.
- [ ] Data lama tidak hilang, termasuk Langkah Pertama yang disembunyikan.
- [ ] Langkah Kecil, Focus, Target/Milestone, pencarian/filter/status tetap berfungsi.
- [ ] Satu event tidak membuat alarm ganda/orphan setelah edit/delete/complete.
- [ ] Izin Android dan kebijakan distribusi telah diperiksa; fallback bekerja.
- [ ] Ada bukti pengujian perangkat nyata atau pengakuan eksplisit bagian yang belum dapat diuji.
- [ ] Laporan file berubah, hasil test, known limitations, dan risiko sisa tersedia.

---

## 15. Format laporan akhir yang WAJIB dikembalikan agent

Agent harus membuat atau memperbarui dokumen `docs/audits/TASK_MANAGEMENT_REVISION_REPORT.md` berisi:

1. **As-is overview:** screen, stack, arsitektur, model dan alur alarm yang ditemukan, disertai path kode.
2. **Gap analysis:** apa yang sudah ada, belum ada, berbeda dari spesifikasi.
3. **Keputusan desain:** apa yang dipertahankan, diubah, dihapus dari UI, beserta alasan.
4. **Daftar perubahan file:** file lama, file baru, migrasi schema, izin/build configuration.
5. **Behavior matrix:** task alarm, work sessions, suara, status, permission, recovery.
6. **Migration report:** data Langkah Pertama dan mode Alarm Keras per sesi lama aman atau konflik yang memerlukan perhatian.
7. **Test evidence:** perintah, hasil pass/fail, perangkat/versi Android, screenshot/log bila ada; tandai `NOT TESTED` secara jujur.
8. **UI/UX consistency review:** komponen/spacing/padding/typography yang diperbaiki, tidak mengarang nilai dari screenshot.
9. **Known limitations & Play policy risk:** hal yang tidak dapat dijamin sistem Android.
10. **Remaining backlog:** hanya perbaikan yang benar-benar masih diperlukan, diurutkan prioritas.

**Format status:** `DONE`, `PARTIAL`, `BLOCKED`, `NOT TESTED`, `NOT APPLICABLE`. Dilarang menulis `DONE` untuk fitur yang hanya digambar/mock tanpa validasi perilaku.

---

## 16. Instruksi siap-tempel untuk AI Coding Agent

> **ROLE:** Bertindak sebagai Principal Flutter/Mobile Engineer atau engineer sesuai stack aktual, Android Platform Engineer, Senior UI/UX Designer, QA Engineer, dan Technical Reviewer. Anda diberi mandat merevisi **fitur Task Management MyLife yang sudah ada**, bukan membuat aplikasi baru.
>
> **SOURCE OF TRUTH:** Baca dokumen `MYLIFE_TASK_MANAGEMENT_REVISION_SPEC.md` ini secara utuh. Jangan mengganti keputusan produk: 1 main hard alarm opsional per task, banyak work sessions dengan notifikasi biasa, default audio global + override per task, alarm max 2 menit, Stop / Snooze 5m / Complete, serta penghapusan UI Langkah Pertama tanpa kehilangan data dan pelestarian Langkah Kecil.
>
> **TAHAP 1 — AUDIT:** Telusuri semua screen, form, komponen, state, model, database, scheduling, notifikasi, Settings, Target/Milestone, dan integrasi alarm pada repository saat ini. Buat inventory dan gap analysis berbasis path/file sebenarnya. Jangan menebak. Kaji risiko migrasi data lama sebelum menghapus UI/mode.
>
> **TAHAP 2 — PLAN:** Susun perubahan minimal, interface antar-layer, data migration, permission/fallback Android, desain UX menggunakan token MyLife yang ada, dan urutan implementasi aman. Gunakan teknologi dan konvensi yang sudah dipakai proyek. Jika ada risiko distribusi Play Store atau izin tidak sesuai, jelaskan dan pilih fallback yang compliant.
>
> **TAHAP 3 — IMPLEMENT:** Revisi kode secara bertahap dengan fokus pada fitur eksisting. Jangan refactor besar tanpa sebab. Tidak boleh menghapus data pengguna. Jangan menduplikasi alarm scheduler, jangan mengubah modul di luar scope tanpa alasan. Pastikan semua aksi alarm benar-benar bekerja sesuai kemampuan Android.
>
> **TAHAP 4 — VERIFY:** Jalankan lint/test/build yang tersedia dan test perangkat bila memungkinkan. Uji happy path dan edge cases pada matriks dokumen. Catat keterbatasan alat, permission, dan hasil per Android version; jangan mengarang hasil runtime.
>
> **TAHAP 5 — REPORT:** Tulis `docs/audits/TASK_MANAGEMENT_PRE_REVISION_AUDIT.md` dan `docs/audits/TASK_MANAGEMENT_REVISION_REPORT.md`, lalu berikan ringkasan: apa yang berubah, apa yang dipertahankan, migrasi, test yang lulus/gagal, hal belum teruji, dan langkah berikutnya.
>
> **RULES:** Jangan mengubah fitur selain yang relevan, jangan menghapus data/migrasi destruktif, jangan menginstal dependency baru tanpa pertimbangan jelas, jangan mengklaim alarm pasti full-screen pada seluruh versi Android, jangan abaikan kebijakan Play Store, jangan menganggap screenshot sebagai bukti fitur bekerja, dan jangan mengubah nuansa desain minimalis MyLife menjadi desain generik.

---

## 17. Catatan keputusan dan hal yang sengaja belum dipastikan

**Keputusan tetap:** satu alarm utama per task; work session hanya notifikasi biasa; default + override suara; sound row di bawah tanggal/jam; auto stop 2 menit; snooze manual 5 menit; hapus Langkah Pertama dari UI; pertahankan Langkah Kecil.

**Yang agent harus putuskan dari kondisi proyek / hasil riset platform:** pilihan package & native integration, struktur tabel final, schema migration, perilaku saat izin ditolak, kebijakan penanganan konflik alarm sesi lama, ketahanan terhadap reboot dan restore, kompatibilitas format audio. Setiap keputusan harus mencantumkan alasan teknis dan risiko.

**Batasan spesifikasi:** ini adalah rancangan target berdasarkan diskusi dan screenshot, **bukan hasil audit source code MyLife dan bukan bukti bahwa alarm saat ini berfungsi**. Jika terdapat konflik nyata terhadap skema data atau izin sistem, **jangan memaksakan implementasi yang berisiko**; catat alternatif paling aman beserta tradeoff dan lanjutkan bagian lain yang tidak bergantung pada konflik tersebut.

---

**Tujuan akhir:** MyLife mempunyai Task Management yang tetap sederhana untuk pemula namun kuat: pengguna membuat tugas, dapat menambahkan banyak sesi pengerjaan, dan jika perlu menyalakan **satu alarm utama yang bisa menggunakan suara sendiri**, tanpa layar form yang penuh, pengingat dobel, kehilangan data, atau perilaku alarm yang menyesatkan.
