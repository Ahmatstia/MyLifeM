# MyLife — Panduan Desain UI/UX & Sistem Desain Botanical Pop

> **Versi Dokumen:** 2.0 (Botanical Pop — Edisi Kertas Hangat)  
> **Tanggal Pembaruan:** 4 Desember 2026  
> **Sumber Token Kode:** [botanical-tokens.ts](../src/features/tasks/presentation/components/botanical-tokens.ts), [tokens.ts](../src/theme/tokens.ts), [src/app/_layout.tsx](../src/app/_layout.tsx)

Dokumen ini menjadi sumber kebenaran (*single source of truth*) untuk seluruh desain UI, interaksi UX, palet warna, tipografi, geometri, komponen, dan pola layar aplikasi mobile **MyLife**.

---

## 1. Filosofi & Prinsip Desain

MyLife dirancang sebagai **"ruang pribadi untuk merawat hidup yang kamu pilih — tanpa kebisingan notifikasi, tanpa algoritma manipulatif."**

Estetika **Botanical Pop** memadukan kehangatan kertas alami (**Warm Ivory**) dengan kontras tegas (**Deep Petrol**), aksen organik segar (**Citron, Teal, Peach**), dan bentuk lengkung menyerupai kelopak daun (*asymmetric leaf geometry*).

### 5 Prinsip Utama UI/UX
1. **Tenang namun Tegas (*Calm with Clarity*)**: Latar kertas hangat `#F6EFDF` mengurangi kelelahan mata, sementara kartu hero **Deep Petrol `#123D4A`** dan tombol **Citron `#DCE45C`** memastikan satu aksi utama langsung terbaca dalam 1 detik.
2. **Hierarki Tanpa Kebisingan**: Menghindari teks ALL-CAPS kaku dan bayangan berat. Struktur dibangun lewat kontras blok warna, ruang napas (*whitespace*), dan bobot tipografi.
3. **Sentuhan Organik (*Tactile Botanical*)**: Lencana ikon berbentuk daun (3 sudut bulat + 1 sudut tajam di kiri bawah), bottom-lip 3D tipis pada CTA Citron, dan animasi cairan interaktif di Ruang Fokus.
4. **Lokal & Jujur (*Offline-First Honesty*)**: Seluruh data tersimpan 100% lokal di perangkat (SQLite); progres selalu faktual (mis. `Belum ada rencana` bila 0 tugas, bukan persentase palsu).
5. **Ramah Satu Tangan (*Thumb-First Mobile UX*)**: Navigasi kapsul melayang di bawah, tombol aksi utama di area ibu jari (*bottom dual CTA bar*), serta target sentuh minimal `44–48 px`.

---

## 2. Sistem Warna Lengkap (Botanical Pop Palette)

Seluruh token warna utama berada di [`botanical`](../src/features/tasks/presentation/components/botanical-tokens.ts).

### 2.1 Permukaan & Netral Hangat (*Warm Paper Surfaces*)

| Token | Nilai Hex / RGBA | Peran & Penggunaan |
| :--- | :--- | :--- |
| `ivory` | `#F6EFDF` | Latar utama seluruh layar, drawer Menu, dan bottom sheet |
| `ivoryCard` | `#FBF8F1` | Permukaan kartu utama, input form, baris daftar tugas/tahapan |
| `ivorySand` | `#EBE2CD` | Latar kontainer sekunder, chip durasi nonaktif, tombol `•••`, track toggle nonaktif |
| `ivoryLine` | `#E4DAC4` | Garis tepi kartu (`1 px`), pembatas baris (*hairline divider*), garis jam kalender |
| `white` | `#FFFFFF` | Sorotan murni terbatas (mis. aksen khusus tertentu) |

### 2.2 Warna Merek Utama (*Deep Petrol & Teal*)

| Token | Nilai Hex / RGBA | Peran & Penggunaan |
| :--- | :--- | :--- |
| `petrol` | `#123D4A` | Hero header, kartu target aktif, bilah navigasi bawah, tombol tutup `X`, tab/chip aktif, teks di atas Citron/Peach/Teal Soft |
| `petrolDeep` | `#0D2F3A` | Bayangan lembut, bibir bawah (*bottom lip*) tombol Petrol, aksen mendalam |
| `petrolArcStrong` | `rgba(30, 138, 140, 0.30)` | Lingkaran aksen konsentris bagian dalam pada Hero Petrol |
| `petrolArcSoft` | `rgba(30, 138, 140, 0.16)` | Lingkaran aksen konsentris bagian luar pada Hero Petrol |
| `petrolGlass` | `rgba(255, 255, 255, 0.13)` | Tombol bulat transparan (`<`, `•••`) & pil kategori di atas Hero Petrol |
| `petrolGlassPressed` | `rgba(255, 255, 255, 0.22)` | State tekan tombol glass di atas Hero Petrol |
| `petrolOutline` | `rgba(246, 239, 223, 0.28)` | Bingkai tombol sekunder transparan di atas latar Petrol |
| `teal` | `#1E8A8C` | Blok komitmen kedua di Kalender, bingkai dashed `+ Tambah`, fokus input, garis tepi aktif |
| `tealSoft` | `#DCF0EE` | Lencana ikon daun sekunder, kartu statistik Mint (`Dimulai`, `Selesai`, `Menit fokus`), pilihan aktif di sheet |
| `tealInk` | `#146E70` | Teks aksen Teal kontras tinggi (`100% penyimpanan lokal`, label status selesai) |

### 2.3 Warna Aksen Pop (*Citron, Peach, Coral*)

| Token | Nilai Hex / RGBA | Peran & Penggunaan |
| :--- | :--- | :--- |
| `citron` | `#DCE45C` | CTA utama (`Buka fokus`, `+ Tambah tugas`, `Simpan`, `Ekspor`), tab aktif navigasi bawah, cairan animasi Ruang Fokus, teks/ikon di atas Petrol |
| `citronEdge` | `#BCC642` | Bibir bawah 3D (`3 px`) pada tombol dan kartu Citron |
| `peach` | `#F8B49B` | Kartu Azan, kartu `Estimasi` & `Total investasi`, kartu `Terjadwal`, blok jadwal pribadi di Kalender, tombol `Ubah kota` |
| `peachSoft` | `#F9DDD1` | Kotak peringatan lembut, latar error container hangat, ikon alarm |
| `peachStripe` | `#F0C7B6` | Aksen garis lembut bernuansa peach |
| `peachInk` | `#A3472E` | Teks peringatan/hapus di atas `peachSoft` |
| `coral` | `#E46547` | Indikator jadwal bentrok (`1 bentrok`, border blok bentrok), prioritas Mendesak, tombol aksi berbahaya (`danger`) |

### 2.4 Warna Tipografi (*Ink Hierarchy*)

| Token | Nilai Hex / RGBA | Peran & Penggunaan |
| :--- | :--- | :--- |
| `ink` | `#17262B` | Teks utama judul dan isi di atas Ivory / Ivory Card |
| `muted` | `#647377` | Subjudul, metadata, label form, placeholder input |
| `mutedOnPetrol` | `rgba(246, 239, 223, 0.78)` | Subjudul dan label sekunder di atas latar Deep Petrol |

### 2.5 Aturan Pasangan Kontras (Wajib Dipatuhi)
- **Di atas `petrol` (`#123D4A`)**: gunakan teks `ivory` (`#F6EFDF`), `citron` (`#DCE45C`), atau `mutedOnPetrol` — **jangan** gunakan `ink` atau `muted`.
- **Di atas `citron` (`#DCE45C`)**: selalu gunakan teks/ikon **`petrol` (`#123D4A`)** — **jangan** gunakan teks putih.
- **Di atas `peach` (`#F8B49B`) & `tealSoft` (`#DCF0EE`)**: selalu gunakan teks/ikon **`petrol` (`#123D4A`)** atau **`ink` (`#17262B`)**.
- **Di atas `coral` (`#E46547`)**: gunakan teks **`ivory` (`#F6EFDF`)**.
- **Di atas `ivory` (`#F6EFDF`) & `ivoryCard` (`#FBF8F1`)**: gunakan `ink` untuk primer dan `muted` untuk sekunder.

---

## 3. Sistem Tipografi

MyLife menggunakan **pasangan dua keluarga huruf** yang dimuat di [`src/app/_layout.tsx`](../src/app/_layout.tsx) melalui `@expo-google-fonts/bricolage-grotesque` dan `@expo-google-fonts/figtree`.

### 3.1 Daftar Font & Token (`botanicalFont`)

| Token | Nama Font Terpasang | Bobot | Penggunaan Utama |
| :--- | :--- | :--- | :--- |
| `displayBold` | `BricolageGrotesque_700Bold` | 700 | Judul kartu, sub-header bagian, judul empty state |
| `displayExtraBold` | `BricolageGrotesque_800ExtraBold` | 800 | Judul layar (`Hari ini`, `Kalender`, `Tugas`, `Target hidup`, `Menu`, `Pengaturan`), angka statistik besar, jam/timer |
| `medium` | `Figtree_500Medium` | 500 | Paragraf isi, subjudul, deskripsi, input teks |
| `semibold` | `Figtree_600SemiBold` | 600 | Metadata, label jam sumbu kalender, caption penting |
| `bold` | `Figtree_700Bold` | 700 | Label form, chip/tab tidak aktif, judul baris daftar, item navigasi |
| `extrabold` | `Figtree_800ExtraBold` | 800 | Label tombol CTA, badge status, chip aktif, judul item menu |

### 3.2 Skala Ukuran Tipografi

| Tingkat | Font Token | Ukuran / Line Height | Letter Spacing | Contoh Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| **Timer / Jam Alarm** | `displayExtraBold` | `56–60 px / 64–66 px` | `-1.5` | Hitung mundur Ruang Fokus, jam layar Alarm |
| **Hero Title** | `displayExtraBold` | `34–38 px / 38–42 px` | `-0.8` | Judul halaman utama & Hero Rincian Target/Tugas |
| **Page Title (Form/Sub)** | `displayExtraBold` | `26–30 px / 30–34 px` | `-0.5` | `Pengaturan`, `Target Baru`, `Buat agenda`, `Tambahkan` |
| **Stat / Bento Metric** | `displayExtraBold` | `26–28 px / 32–33 px` | `-0.5` | `13 hari`, `04:40`, `55/120 mnt`, `Fleksibel` |
| **Section Heading** | `displayExtraBold` | `18–22 px / 22–26 px` | `-0.3` | `Rutinitas dan timeline`, `Peta tahapan`, `Target berjalan` |
| **Card / Item Title** | `extrabold` / `displayBold` | `15–18 px / 19–22 px` | `-0.2` | Judul tugas, judul tahapan, item pengaturan |
| **CTA Button** | `extrabold` | `14–16 px / 18–20 px` | `0` | `Buka fokus`, `+ Tambah tugas`, `Simpan` |
| **Body & Subtitle** | `medium` | `13–15 px / 18–21 px` | `0` | Deskripsi kartu, catatan, placeholder |
| **Pill / Meta / Clock** | `bold` / `semibold` | `11–13 px / 14–18 px` | `0` | Pil status, kategori, label jam |

> **Aturan Angka (`tabular-nums`)**: Semua tampilan angka dinamis (jam `04:40`, timer `26:40`, durasi `55/120 mnt`, hitung tahap `0 dari 2 tahap`, statistik perangkat, koordinat) **wajib** memakai `fontVariant: ['tabular-nums']` agar angka tidak bergeser saat berubah.

---

## 4. Geometri, Spacing & Aturan Aman Android

### 4.1 Skala Sudut (*Border Radius*)
- **Hero & Sheet Besar**: `32–34 px` (`borderBottomLeftRadius` / `borderBottomRightRadius` pada Hero Petrol; `borderTopLeftRadius` / `borderTopRightRadius` pada Bottom Sheet & Drawer).
- **Kartu Utama & Bento**: `24–28 px`.
- **Geometri Daun Asimetris (*Botanical Leaf Corners*)**:
  - Digunakan pada lencana ikon (`40×40 px`: radius `16, 16, 16, 6`), kartu statistik bento (`26, 26, 26, 10`), dan kartu target Petrol (`28, 28, 28, 12`).
- **Input Form & Tile Picker**: `18 px`.
- **Checkbox**: `7–8 px` (kotak membulat, bukan lingkaran penuh — membedakan aksi centang dari indikator bulat).
- **Tombol CTA, Tab, Pil Status**: `999 px` (`radius.pill`).

### 4.2 Aturan Kritis Android Fabric (New Architecture)
> **Peringatan Teknis:** Pada React Native Android Fabric (`RN 0.88`), menggabungkan **sudut asimetris (`borderTopLeftRadius !== borderBottomLeftRadius`)** dengan **`borderWidth` + `overflow: 'hidden'`** pada `<View>` yang sama dapat menyebabkan warna `backgroundColor` tidak ter-render.

Solusi baku yang diterapkan di MyLife:
1. Jika sebuah kartu memiliki **`borderWidth`** (contoh: kartu dashed `Tenggat`, kartu blok bentrok Kalender `blockConflictBorder`), gunakan **`borderRadius` seragam** (mis. `20` atau `26`), bukan sudut asimetris.
2. Untuk efek **3D bottom lip** pada kartu/lencana bersudut asimetris (seperti `stepBadge` atau kartu `Durasi aktif` Citron), gunakan **2 lapisan View bersarang** (`outer` berwarna `citronEdge` dengan `paddingBottom: 3`, `inner` berwarna `citron`) alih-alih `borderBottomWidth` pada sudut asimetris.

### 4.3 Spasi & Layout
- **Gutter horizontal layar**: `18–20 px` (`screenGutter`), dibatasi `maxWidth: 680 px` di tablet/layar lebar.
- **Jarak antar bagian (*section gap*)**: `18–24 px`.
- **Jarak antar kartu dalam grid/daftar**: `10–14 px`.
- **Padding internal kartu**: `16–18 px` (Hero `20–24 px`).

---

## 5. Katalog Komponen & Pola Layar

### 5.1 Navigasi & Struktur Global
- **Floating Petrol Bottom Bar** ([`_layout.tsx`](../src/app/(tabs)/_layout.tsx), [`bottom-nav-button.tsx`](../src/shared/ui/bottom-nav-button.tsx)):
  - Kapsul melayang Deep Petrol (`height: 70`, `borderRadius: 36`), 5 tab (`Target`, `Tugas`, `Hari ini`, `Kalender`, `Menu`).
  - Tab aktif dibungkus pil **Citron `#DCE45C`** dengan ikon & label `ink`.
- **Drawer Menu** ([`app-sidebar-drawer.tsx`](../src/shared/ui/app-sidebar-drawer.tsx)):
  - Panel Ivory (`borderTopRightRadius: 32`), judul besar `Menu`, tombol tutup bulat Petrol dengan `X` Citron, grup kartu `Fitur utama` (`Hari ini` ikon daun Citron; lainnya Soft Teal) dan `Sistem`, footer bersih `100% penyimpanan lokal`.

### 5.2 Pola Layar Utama
| Layar | File Utama | Elemen Khas Botanical Pop |
| :--- | :--- | :--- |
| **Hari ini** | [`today-focus-screen.tsx`](../src/features/today-focus/presentation/screens/today-focus-screen.tsx) | Hero Fokus Deep Petrol + Dial 25m Citron, Bento Azan (Peach) & Kapasitas (Citron dot-meter), Timeline rutin dengan tombol Play Citron |
| **Ruang Fokus** | [`focus-mode-screen.tsx`](../src/features/today-focus/presentation/screens/focus-mode-screen.tsx), [`focus-liquid-blob.tsx`](../src/features/today-focus/presentation/components/focus-liquid-blob.tsx) | Latar penuh Deep Petrol, wadah scalloped dengan **animasi air Citron interaktif** (gelombang ganda, ketuk cipratan + haptik, geser guncangan pegas, gelembung naik), sheet `Langkah kecil` Ivory di bawah |
| **Kalender (Harian & Rutin)** | [`agenda-screen.tsx`](../src/features/agenda/presentation/screens/agenda-screen.tsx), [`daily-time-grid.tsx`](../src/features/agenda/presentation/components/daily-time-grid.tsx), [`weekly-schedule-manager.tsx`](../src/features/agenda/presentation/components/weekly-schedule-manager.tsx) | Segmented tab Petrol (`Harian / Rutin`), strip tanggal vertikal, grid jam adaptif (mode ringkas horizontal untuk blok pendek `1–59 mnt` agar checkbox tidak terpotong; blok bersebelahan untuk jadwal bentrok + border Coral), kartu rutin dengan toggle Citron-Petrol |
| **Tugas** | [`task-list-screen.tsx`](../src/features/tasks/presentation/task-list-screen.tsx) | Bento asimetris: kartu besar Petrol `Semua aktif` (kiri) + tumpukan `Terjadwal` (Peach) & `Selesai` (Soft Teal) di kanan, bilah tangkap cepat ke Kotak masuk, baris tugas dengan kotak alarm Peach/Teal |
| **Rincian Tugas** | [`task-detail-screen.tsx`](../src/features/tasks/presentation/task-detail-screen.tsx) | Full-bleed Petrol Hero + `KelopakProgres`, sticky compact header saat scroll, baris langkah swipeable, tiket jadwal bergaya boarding-pass, bottom action bar |
| **Target Hidup** | [`target-list-screen.tsx`](../src/features/targets/presentation/screens/target-list-screen.tsx), [`target-card.tsx`](../src/features/targets/presentation/components/target-card.tsx) | Header `+` bulat Petrol, filter kategori pil Petrol-Citron, Bento Citron (`Progres tugas` + cincin SVG) & Peach (`Total investasi`), kartu target Deep Petrol dengan CTA `Buat rencana`, tombol dashed `+ Tambah target baru` |
| **Rincian Target** | [`target-detail-screen.tsx`](../src/features/targets/presentation/screens/target-detail-screen.tsx), [`stage-card.tsx`](../src/features/stages/presentation/components/stage-card.tsx) | Full-bleed Petrol Hero + progress bar bersegmen per tahap, sticky compact header, grid statistik 2×2 (Citron, Soft Teal, Peach, Dashed Ivory), `Peta tahapan` dengan rel garis putus & lencana nomor daun Citron menuju simpul bendera `Target tercapai`, bottom dual CTA bar |
| **Pengaturan** | [`settings-screen.tsx`](../src/features/settings/presentation/screens/settings-screen.tsx) | Header kembali bulat + section badge Soft Teal, sakelar `BotanicalSwitch` Citron-Petrol, chip durasi Petrol + bintang Citron (`★`), strip statistik 4 kolom Deep Petrol, kartu cadangan lokal |
| **Tinjauan, Notifikasi & Pengingat** | [`review-screen.tsx`](../src/features/tasks/presentation/review-screen.tsx), [`notifications.tsx`](../src/app/notifications.tsx), [`reminders.tsx`](../src/app/reminders.tsx) | Bento mingguan Citron & Soft Teal, chip triase Petrol-Citron, kartu notifikasi ber-ikon daun, status pengingat Hero Petrol/Peach |
| **Alarm Berdering & Picker Suara** | [`alarm-ringing-modal.tsx`](../src/features/task-manager/presentation/components/alarm-ringing-modal.tsx), [`alarm-sound-picker-sheet.tsx`](../src/features/tasks/presentation/components/alarm-sound-picker-sheet.tsx) | Layar penuh Deep Petrol dengan jam raksasa Ivory, kartu tugas Ivory, tombol hentikan Citron, dan pemilih nada Soft Teal |

### 5.3 Sistem Form & Bottom Sheet Terpadu
Semua form layar penuh dan modal berbagi fondasi yang sama:
- **Header Form** ([`form-screen-header.tsx`](../src/shared/ui/form-screen-header.tsx)): tombol kembali bulat Ivory `42×42` (`ChevronLeft`) + judul Bricolage ExtraBold `26 px`.
- **Bottom Sheet** ([`app-bottom-sheet.tsx`](../src/shared/ui/app-bottom-sheet.tsx)): permukaan Ivory radius `32 px`, grabber `#D6CCB6`, tombol tutup bulat Petrol dengan `X` Citron.
- **Input & TextArea** ([`form-control-styles.ts`](../src/shared/ui/form-control-styles.ts)): latar `ivoryCard`, border `1.2 px ivoryLine`, radius `18 px`, `minHeight: 48 px`, font `Figtree_500Medium`.
- **Picker Tanggal & Jam** ([`date-time-picker-sheet.tsx`](../src/shared/ui/date-time-picker-sheet.tsx)): tile `tealSoft` berbingkai `teal` saat terisi; picker native memakai `onValueChange` + `onDismiss` (kompatibel DateTimePicker v9).
- **Varian Tombol** ([`button.tsx`](../src/shared/ui/button.tsx)):
  - `accent`: Citron + bibir `citronEdge` + teks Petrol (aksi simpan utama form).
  - `filled`: Deep Petrol + bibir `petrolDeep` + teks Citron.
  - `tonal`: Soft Teal + teks Petrol.
  - `outlined`: Ivory Card + bingkai `1.6 px` Petrol + teks Petrol.
  - `danger`: Coral + teks Ivory.

---

## 6. Standar UX, Animasi & Aksesibilitas

1. **Target Sentuh (*Touch Targets*)**: Seluruh tombol, checkbox (`hitSlop={8–10}`), chip, dan sakelar memiliki area sentuh minimal `44–48 px`.
2. **Skala Teks Dinamis (*Large Text / Font Scaling*)**: Grid 2 kolom pada layar utama dan form otomatis beralih menjadi tumpukan vertikal (`largeText = fontScale >= 1.5`) agar teks hingga 200% tidak terpotong.
3. **Aksesibilitas Layar (*Screen Reader*)**:
   - Setiap `<TextInput>` wajib memiliki `accessibilityLabel` yang bermakna (diverifikasi otomatis oleh `scripts/check-functional-fixes.cjs`).
   - Status interaktif mendeklarasikan `accessibilityRole` (`button`, `checkbox`, `switch`, `tab`, `header`) dan `accessibilityState` (`checked`, `selected`, `disabled`, `busy`).
   - Umpan balik simpan/status menggunakan `accessibilityLiveRegion="polite"`.
4. **Gerakan & Haptik (*Reduced Motion & Haptics*)**:
   - Semua animasi (drawer, bottom sheet, cairan Ruang Fokus) menghormati preferensi sistem melalui `useReducedMotion()`.
   - Getaran haptik ringan hanya dipicu pada interaksi bermakna (sentuh cairan fokus, selesai tugas) dan menghormati pengaturan `Getaran haptik` pengguna.
5. **Pencegahan Kesalahan (*Guardrails*)**:
   - Tombol simpan dilindungi *ref lock* terhadap *double tap* dan menjaga *draft* pengguna jika penyimpanan gagal.
   - Penghapusan permanen dan pemulihan cadangan selalu memerlukan konfirmasi eksplisit (termasuk ketik `PULIHKAN` untuk timpa data).
