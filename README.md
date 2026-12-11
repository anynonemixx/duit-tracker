# Duit Tracker (Android)

Versi aplikasi Android dari **Duit Tracker Pro v1.2 (SukaCuan)**. Isinya kosong, tanpa catatan transaksi. Yang sudah terisi hanya kategori dan sub kategori bawaan.

## Isi aplikasi

| Tab | Fungsi |
|---|---|
| Dashboard | Pilih bulan dan tahun, isi target pengeluaran. Menampilkan 4 kartu ringkasan (vs bulan lalu), grafik harian, alokasi kategori, 21 pengeluaran tertinggi, 10 pemasukan tertinggi, perbandingan dengan bulan lalu, budgeting 50/30/20, grafik 6 bulan terakhir, mini reports, dan notifikasi |
| Transaksi | Catat, edit, hapus. Ada pencarian dan filter pemasukan/pengeluaran |
| Kategori | Kategori dan sub kategori bawaan, bisa ditambah, diubah, atau dihapus. Golongan 50/30/20 bisa diatur per sub kategori |
| Pengaturan | Pengingat harian, cadangan JSON, ekspor/impor CSV, reset |

Data tersimpan di HP (offline). Bot Telegram dari Excel diganti menjadi **notifikasi pengingat harian**.

## Cara membuat APK

Proyek ini berisi source web (`www/`) dan konfigurasi Capacitor. Folder `android/` dibuat otomatis oleh perintah di bawah.

### Opsi 1 (paling mudah): GitHub Actions, tanpa Android Studio

1. Buat repository baru di GitHub, lalu upload seluruh isi folder proyek ini.
   Jika memakai Termux:
   ```bash
   pkg install git unzip
   unzip duit-tracker.zip && cd duit-tracker
   git init && git add . && git commit -m "Duit Tracker"
   git branch -M main
   git remote add origin https://github.com/USERNAME/duit-tracker.git
   git push -u origin main
   ```
2. Buka tab **Actions** → **Build APK** → **Run workflow** (build juga jalan otomatis setiap push).
3. Tunggu sekitar 5–8 menit, lalu unduh artifact **duit-tracker-apk** (isinya `app-debug.apk`).
4. Ekstrak zip-nya, lalu pasang `app-debug.apk` di HP. Izinkan "Pasang dari sumber tidak dikenal" bila diminta.

### Opsi 2: build sendiri di komputer

Syarat: Node 20+, JDK 21, dan Android SDK (variabel `ANDROID_HOME` terisi, atau pasang Android Studio).

```bash
./build-android.sh
# hasil: android/app/build/outputs/apk/debug/app-debug.apk
```

Atau lewat Android Studio: `npm install && npx cap add android && npx cap sync android && npx cap open android`, lalu **Build → Build APK(s)**.

## Mengubah isi aplikasi

Semua tampilan dan logika ada di `www/`. Setelah mengubah file, jalankan `npx cap sync android` lalu build ulang.

- `www/js/defaults.js` berisi kategori dan sub kategori bawaan
- `www/js/logic.js` berisi perhitungan, notifikasi, dan penyimpanan
- `www/js/app.js` berisi tampilan
- `www/css/app.css` berisi gaya

Aplikasi juga bisa diuji langsung di browser dengan membuka `www/index.html`. Pengingat hanya berjalan di Android.

## Catatan

- APK hasil build bertipe **debug**, cukup untuk dipasang dan dipakai sendiri. Untuk Play Store diperlukan build release yang ditandatangani.
- Pengingat memakai izin notifikasi Android 13+. Izinkan saat diminta.
- Jika HP menghemat baterai secara agresif (Xiaomi, Oppo, dan sejenisnya), atur Duit Tracker ke "Tanpa batasan" agar pengingat tepat waktu.
- Buat cadangan JSON secara berkala. Jika aplikasi dihapus, data ikut hilang.
