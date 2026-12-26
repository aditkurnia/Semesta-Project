# Semesta Store (Semesta Project)

Katalog unduh aplikasi resmi dan portal game browser dari **Semesta Project**.

## Fitur

- **Katalog Aplikasi Semesta Project**: Menampilkan daftar aplikasi Android (`.apk`), desktop Windows (`.exe`) & Linux (`.deb` / `.AppImage`), web app, dan proyek game.
- **Tampilan Responsif Bergaya Play Store**:
  - **Mobile (`<= 640px`)**: Grid 3 kolom minimalis berisi ikon dan nama aplikasi; ketuk ikon untuk membuka detail dan tombol unduh.
  - **Desktop (`> 640px`)**: Kartu aplikasi lengkap dengan deskripsi, platform, versi, ukuran berkas, dan tombol aksi langsung.
- **Pencarian, Filter Platform & Pengurutan**: Filter cepat (`Semua`, `Game Browser`, `Android APK`, `Windows x64`, `Linux`, `Web App`), pencarian langsung, dan pengurutan.
- **Tema Terang & Gelap**: Toggle tema yang tersimpan otomatis di `localStorage`.
- **Dukungan Game Browser HTML5**: Pemutar game browser bawaan (`iframe` dengan mode teater & layar penuh) untuk koleksi game web.

## Cara Menjalankan

```bash
npm install
npm start
```

Buka `http://localhost:3010` di browser.
