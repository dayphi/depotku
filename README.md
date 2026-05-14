# DepotKu

DepotKu adalah aplikasi manajemen untuk depot air minum isi ulang. Aplikasi ini dibuat agar pemilik depot bisa mencatat produksi, penjualan, dan pasokan air dengan mudah.

Aplikasi ini dirancang untuk bisa berjalan sepenuhnya secara offline (tanpa internet) di HP Android. Semua data transaksi disimpan dengan aman langsung di dalam perangkat pengguna.

## Fitur Utama

- Pencatatan Produksi & Penjualan: Mencatat galon yang baru selesai diisi dan galon yang dibeli oleh pelanggan.
- Pencatatan Pasokan Air: Mencatat jadwal dan biaya truk tangki air yang masuk.
- Laporan Keuangan Otomatis: Menghitung langsung total pendapatan dan laba bersih (setelah dipotong biaya tangki air).
- Ekspor Data ke Excel: Semua laporan harian maupun bulanan bisa diunduh ke format file Excel (CSV).
- 100% Offline: Bekerja dengan cepat tanpa memakan kuota internet.

## Teknologi yang Digunakan

Aplikasi ini dibuat dengan teknologi berbasis web yang diubah menjadi aplikasi mobile:

- Tampilan Utama: React 19, TypeScript, dan Tailwind CSS
- Manajemen Data: Zustand
- Pembungkus Android: Ionic Capacitor 7
- Database Lokal: SQLite

---

## Panduan Menjalankan Aplikasi di Komputer

Jika Anda ingin mencoba menjalankan kode aplikasi ini atau ikut mengembangkannya, ikuti langkah-langkah mudah berikut:

### 1. Download Kode Aplikasi

Buka terminal atau command prompt, lalu ketik perintah berikut:

```bash
git clone https://github.com/dayphi/depotku.git
cd depotku
```

### 2. Install Library yang Dibutuhkan

Pastikan Anda sudah menginstall Node.js sebelumnya. Jalankan perintah ini:

```bash
npm install
```

### 3. Jalankan Aplikasi

Ketik perintah di bawah ini untuk menyalakan aplikasi di komputer:

```bash
npm run dev
```

Buka browser Anda (seperti Google Chrome), lalu masuk ke alamat `http://localhost:5173`. Anda bisa langsung melihat dan mencoba aplikasinya di sana.

---

## Panduan Membuat Aplikasi Android (APK)

Jika Anda ingin mengubah kode ini menjadi file aplikasi Android (.apk) yang bisa diinstall di HP, pastikan aplikasi Android Studio sudah terinstall di komputer Anda.

1. Siapkan kode web untuk Android:

```bash
npm run build
```

2. Gabungkan kode web dengan pengaturan Android:

```bash
npm run cap:sync
```

3. Buka project menggunakan Android Studio (jika ingin melihat kodenya secara native):

```bash
npm run cap:open
```

4. Buat file APK langsung dari terminal:

```bash
npm run android:build
```

Setelah proses selesai, file APK Anda sudah siap untuk dibagikan atau dipasang di HP.

---

## Berkontribusi

Aplikasi ini terbuka untuk umum (open source). Jika Anda menemukan masalah (bug) atau ingin menambahkan fitur baru, silakan buat _Pull Request_ atau sampaikan masalah di bagian _Issues_ di repositori GitHub ini.

## Lisensi

Proyek ini menggunakan lisensi MIT. Silakan pelajari, gunakan, dan kembangkan kode ini secara bebas.

Dibuat oleh Iskandar Yusuf.
