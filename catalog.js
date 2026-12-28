const fs = require('fs');
const path = require('path');

const PROJECTS_ROOT = path.resolve(__dirname, '..');
const LOCAL_ASSETS_DIR = path.join(__dirname, 'public', 'assets');
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADED_GAMES_FILE = path.join(DATA_DIR, 'uploaded-games.json');
const UPLOADED_GAMES_DIR = path.join(__dirname, 'uploads', 'games');
const UPLOADED_COVERS_DIR = path.join(__dirname, 'uploads', 'covers');

function ensureStorageDirs() {
  for (const dir of [DATA_DIR, UPLOADED_GAMES_DIR, UPLOADED_COVERS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  if (!fs.existsSync(UPLOADED_GAMES_FILE)) {
    fs.writeFileSync(UPLOADED_GAMES_FILE, '[]', 'utf8');
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function safeStat(filePath) {
  if (!filePath) return null;
  try {
    const stat = fs.statSync(filePath);
    if (stat.isFile()) {
      return {
        exists: true,
        sizeBytes: stat.size,
        sizeLabel: formatBytes(stat.size),
        updatedAt: stat.mtime.toISOString(),
      };
    }
  } catch {
    return null;
  }
  return null;
}

const BUILTIN_PROJECTS = [
  {
    id: 'aniverse',
    name: 'AniVerse',
    developer: 'Semesta Project',
    kind: 'app',
    category: 'Hiburan & Anime',
    platforms: ['Android APK', 'Web App'],
    version: '1.0.0',
    packageId: 'com.aniverse.app',
    sourceFolder: 'project 5',
    summary: 'Aplikasi nonton anime subtitle Indonesia versi Android native (Kotlin + Jetpack Compose) dan web.',
    description:
      'AniVerse menyediakan katalog anime subtitle Indonesia dalam dua format: aplikasi Android native tanpa WebView berbasis Kotlin dan Jetpack Compose, serta antarmuka web Next.js yang memakai sumber data yang sama.',
    installNotes: 'Aktifkan opsi pemasangan dari sumber tidak dikenal di perangkat Android lalu buka file AniVerse.apk.',
    downloadPath: path.join(PROJECTS_ROOT, 'project 5', 'AniVerse.apk'),
    downloadFilename: 'AniVerse.apk',
    iconPath: path.join(LOCAL_ASSETS_DIR, 'aniverse-icon.png'),
    monogram: 'AV',
    monogramHue: '#2B5B84',
    featured: true,
  },
  {
    id: 'tuneverse',
    name: 'TuneVerse',
    developer: 'Semesta Project',
    kind: 'app',
    category: 'Musik & Audio',
    platforms: ['Android APK'],
    version: '4.0.30',
    packageId: 'com.tuneverse.android',
    sourceFolder: 'project 9',
    summary: 'Pemutar musik Android arm64-v8a siap pasang dengan antarmuka bersih dan pemutaran latar belakang.',
    description:
      'TuneVerse dibangun dari basis open-source YMusic V4 (GNU GPL-3.0) dengan identitas baru dan tata letak pemutar musik modern. Tersedia sebagai berkas APK rilis arm64-v8a yang sudah ditandatangani.',
    installNotes: 'Kompatibel dengan perangkat Android 64-bit (arm64-v8a). Unduh berkas APK dan pasang langsung.',
    downloadPath: path.join(PROJECTS_ROOT, 'project 9', 'TuneVerse-4.0.30-arm64-v8a-release.apk'),
    downloadFilename: 'TuneVerse-4.0.30-arm64-v8a-release.apk',
    iconPath: path.join(LOCAL_ASSETS_DIR, 'tuneverse-icon.png'),
    monogram: 'TV',
    monogramHue: '#1E6B45',
    featured: false,
  },
  {
    id: 'elevbot',
    name: 'ElevBot',
    developer: 'Semesta Project',
    kind: 'app',
    category: 'Produktivitas Desktop',
    platforms: ['Windows x64', 'Linux'],
    version: '1.7.3',
    packageId: 'semesta.desktop.elevbot',
    sourceFolder: 'project 6',
    summary: 'Aplikasi asisten dan produktivitas desktop Windows x64 dan Linux (.deb & AppImage) dengan transfer berkas lokal.',
    description:
      'ElevBot adalah aplikasi desktop buatan Semesta Project untuk Windows x64 dan Linux (Debian/Ubuntu/Kali .deb serta AppImage universal) yang memadukan karakter pendamping interaktif dengan transfer berkas lokal kompatibel protokol LocalSend v2.',
    installNotes: 'Windows: jalankan berkas .exe. Linux Debian/Ubuntu/Kali: pasang lewat sudo apt install ./ElevBot-1.7.3-linux-amd64.deb atau jalankan berkas .AppImage.',
    downloadPath: path.join(PROJECTS_ROOT, 'project 6', 'ElevBot-1.7.3-windows-x64.exe'),
    downloadFilename: 'ElevBot-1.7.3-windows-x64.exe',
    fallbackDownload: {
      label: 'Windows x64 (.exe)',
      url: 'https://github.com/aditkurnia/ElevBot/releases/download/v1.7.3/ElevBot-1.7.3-windows-x64.exe',
      sizeLabel: '80.1 MB',
      external: true,
    },
    repoUrl: 'https://github.com/aditkurnia/ElevBot',
    extraDownloads: [
      {
        label: 'Linux (.deb)',
        url: 'https://github.com/aditkurnia/ElevBot/releases/download/v1.7.3/ElevBot-1.7.3-linux-amd64.deb',
        sizeLabel: '84.7 MB',
        external: true,
      },
      {
        label: 'Linux (.AppImage)',
        url: 'https://github.com/aditkurnia/ElevBot/releases/download/v1.7.3/ElevBot-1.7.3-linux-x86_64.AppImage',
        sizeLabel: '107.4 MB',
        external: true,
      },
    ],
    iconPath: path.join(LOCAL_ASSETS_DIR, 'elevbot-icon.png'),
    monogram: 'EB',
    monogramHue: '#385170',
    featured: false,
  },
  {
    id: 'fastsend',
    name: 'FastSend',
    developer: 'Semesta Project',
    kind: 'app',
    category: 'Utilitas & Transfer',
    platforms: ['Android APK'],
    version: '1.2.0',
    packageId: 'com.semestaproject.fastsend',
    sourceFolder: 'project 6/fastsend-android',
    summary: 'Transfer berkas lokal antar perangkat Android dan desktop lewat jaringan WiFi tanpa internet.',
    description:
      'FastSend adalah pendamping Android dari ElevBot yang mendukung protokol LocalSend v2 (multicast 224.0.0.167:53317) untuk mengirim foto, dokumen, dan aplikasi secara cepat dalam satu jaringan lokal.',
    installNotes: 'Pastikan perangkat Android dan komputer berada pada jaringan WiFi yang sama saat mengirim berkas.',
    downloadPath: path.join(PROJECTS_ROOT, 'project 6', 'FastSend-1.2.0-android-debug.apk'),
    downloadFilename: 'FastSend-1.2.0-android-debug.apk',
    fallbackDownload: {
      label: 'Android (.apk)',
      url: 'https://github.com/aditkurnia/ElevBot/releases/download/v1.7.3/FastSend-1.2.0-android-debug.apk',
      sizeLabel: '5.8 MB',
      external: true,
    },
    repoUrl: 'https://github.com/aditkurnia/ElevBot',
    monogram: 'FS',
    monogramHue: '#28666E',
    featured: false,
  },
  {
    id: 'awaken',
    name: 'AWAKEN',
    developer: 'Semesta Project',
    kind: 'app',
    category: 'Produktivitas & Quest',
    platforms: ['Android APK'],
    version: '1.0.0',
    packageId: 'com.awaken.app',
    sourceFolder: 'Project 4',
    summary: 'Pelacak quest harian dan pengingat waktu aktif dengan notifikasi langsung di Android.',
    description:
      'AWAKEN membantu mengatur jadwal aktivitas sebagai daftar quest harian lengkap dengan hitung mundur aktif serta pengingat otomatis 10 menit dan 1 menit sebelum jadwal dimulai.',
    installNotes: 'Unduh berkas AWAKEN-v1.0.0-release.apk lalu izinkan notifikasi agar pengingat quest berjalan tepat waktu.',
    downloadPath: path.join(PROJECTS_ROOT, 'Project 4', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
    downloadFilename: 'AWAKEN-v1.0.0-release.apk',
    monogram: 'AW',
    monogramHue: '#4B4453',
    featured: false,
  },
  {
    id: 'chibi-shooter',
    name: 'Chibi Shooter',
    developer: 'Semesta Project',
    kind: 'browser-game',
    category: 'Game Aksi 3D',
    platforms: ['Browser HTML5', 'Android APK'],
    version: '1.0.4',
    packageId: 'com.semestaproject.chibishooter',
    sourceFolder: 'project 8/chibi-shooter',
    summary: 'Game third-person shooter taktis 4 vs 4 bergaya chibi dengan 5 karakter, 16 skin, 3 map, dan dukungan kontrol HP.',
    description:
      'Chibi Shooter adalah game third-person shooter 4 vs 4 buatan Semesta Project dengan 5 karakter unik (Shiroko AR, Hoshino Shotgun, Aru Sniper Scope, Neru Dual-SMG, Hina MG), 16 variasi skin, 3 peta arena (Courtyard Dock, Desert Outpost, Night Rooftop), AI taktis, pengaturan grafis, dan 4 opsi kontrol sentuh mobile. Bisa dimainkan langsung di browser atau diunduh sebagai APK Android!',
    controls: 'WASD Gerak | Klik Kiri Tembak | Klik Kanan Aim/Scope | Spasi Lompat | Shift Lari | C Jongkok | R Reload | ESC Pause (Mode HP otomatis muncul di browser mobile)',
    installNotes: 'Klik Mainkan di Browser untuk bermain langsung, atau unduh ChibiShooter-v1.0.4.apk (86.1 MB) untuk dipasang di perangkat Android.',
    playUrl: '/games/chibi-shooter/index.html',
    downloadPath: path.join(PROJECTS_ROOT, 'project 8', 'chibi-shooter', 'build', 'android', 'ChibiShooter-v1.0.4.apk'),
    downloadFilename: 'ChibiShooter-v1.0.4.apk',
    fallbackDownload: {
      label: 'Android APK',
      url: 'https://github.com/aditkurnia/Semesta-Project/releases/download/chibi-shooter-v1.0.4/ChibiShooter-v1.0.4.apk',
      sizeLabel: '86.1 MB',
      external: true,
    },
    sizeBytes: 90273060,
    sizeLabel: '86.1 MB',
    iconPath: path.join(LOCAL_ASSETS_DIR, 'chibi-shooter-icon.png'),
    coverPath: path.join(LOCAL_ASSETS_DIR, 'chibi-shooter-cover.png'),
    monogram: 'CS',
    monogramHue: '#3D5A80',
    featured: true,
  },
  {
    id: 'macaverse',
    name: 'MacaVerse',
    developer: 'Semesta Project',
    kind: 'app',
    category: 'Komik & Bacaan',
    platforms: ['Android APK', 'Web App'],
    version: '1.1.2',
    packageId: 'semesta.web.macaverse',
    sourceFolder: 'project 1/project website komik',
    summary: 'Baca manga, manhwa, dan manhua bahasa Indonesia lewat aplikasi Android APK maupun web di macaverse.my.id.',
    description:
      'MacaVerse tersedia sebagai aplikasi Android (rilis arm64-v8a dan universal di GitHub) serta situs web baca komik lengkap dengan pustaka favorit, riwayat baca otomatis, dan diskusi komunitas.',
    installNotes: 'Pilih varian APK arm64-v8a (26.4 MB, direkomendasikan untuk mayoritas ponsel Android modern) atau universal (65.3 MB), atau buka langsung versi web.',
    externalUrl: 'https://macaverse.my.id',
    repoUrl: 'https://github.com/aditkurnia/MacaVerse',
    sizeBytes: 27682406,
    sizeLabel: '26.4 MB',
    extraDownloads: [
      {
        label: 'Android APK (arm64-v8a)',
        url: 'https://github.com/aditkurnia/MacaVerse/releases/download/v1.1.2/app-arm64-v8a-release.apk',
        sizeLabel: '26.4 MB',
        external: true,
      },
      {
        label: 'Android APK (Universal)',
        url: 'https://github.com/aditkurnia/MacaVerse/releases/download/v1.1.2/app-universal-release.apk',
        sizeLabel: '65.3 MB',
        external: true,
      },
    ],
    iconPath: path.join(LOCAL_ASSETS_DIR, 'macaverse-icon.jpg'),
    monogram: 'MV',
    monogramHue: '#6B4226',
    featured: false,
  },
];

function readUploadedGames() {
  ensureStorageDirs();
  try {
    const raw = fs.readFileSync(UPLOADED_GAMES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUploadedGames(list) {
  ensureStorageDirs();
  const tmp = `${UPLOADED_GAMES_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
  fs.renameSync(tmp, UPLOADED_GAMES_FILE);
}

function serializeItem(item) {
  const downloadStat = item.downloadPath ? safeStat(item.downloadPath) : null;
  const hasIcon = Boolean(item.iconPath && fs.existsSync(item.iconPath));
  const hasCover = Boolean(item.coverPath && fs.existsSync(item.coverPath));

  const downloads = [];
  if (downloadStat) {
    const primaryLabel = item.downloadFilename?.endsWith('.exe')
      ? 'Windows x64 (.exe)'
      : item.downloadFilename?.endsWith('.apk')
        ? 'Android (.apk)'
        : item.downloadFilename || 'Unduh Berkas';
    downloads.push({
      label: primaryLabel,
      url: `/api/download/${encodeURIComponent(item.id)}`,
      filename: item.downloadFilename,
      sizeLabel: downloadStat.sizeLabel,
      external: false,
    });
  } else if (item.fallbackDownload) {
    downloads.push(item.fallbackDownload);
  }
  if (Array.isArray(item.extraDownloads)) {
    downloads.push(...item.extraDownloads);
  }

  let status = 'Info Proyek';
  if (item.kind === 'browser-game' && item.playUrl) {
    status = 'Main di Browser';
  } else if (item.kind === 'browser-game' && item.externalUrl) {
    status = 'Kunjungi Game';
  } else if (downloads.length > 0) {
    status = 'Siap Unduh';
  } else if (item.externalUrl) {
    status = 'Buka Web';
  } else if (item.version === 'Dev Build') {
    status = 'Dalam Pengembangan';
  }

  return {
    id: item.id,
    name: item.name,
    developer: item.developer || 'Semesta Project',
    kind: item.kind,
    category: item.category,
    platforms: item.platforms,
    version: item.version,
    packageId: item.packageId || null,
    sourceFolder: item.sourceFolder || null,
    summary: item.summary,
    description: item.description,
    controls: item.controls || null,
    installNotes: item.installNotes || null,
    status,
    featured: Boolean(item.featured),
    isUserUpload: Boolean(item.isUserUpload),
    playUrl: item.playUrl || null,
    externalUrl: item.externalUrl || null,
    repoUrl: item.repoUrl || null,
    downloads,
    downloadUrl: downloadStat ? `/api/download/${encodeURIComponent(item.id)}` : null,
    downloadFilename: downloadStat ? item.downloadFilename : null,
    sizeBytes: downloadStat ? downloadStat.sizeBytes : (item.sizeBytes || null),
    sizeLabel: downloadStat ? downloadStat.sizeLabel : (item.sizeLabel || null),
    updatedAt: downloadStat ? downloadStat.updatedAt : (item.createdAt || null),
    iconUrl: hasIcon ? `/api/media/${encodeURIComponent(item.id)}/icon` : null,
    coverUrl: hasCover ? `/api/media/${encodeURIComponent(item.id)}/cover` : null,
    monogram: item.monogram || item.name.slice(0, 2).toUpperCase(),
    monogramHue: item.monogramHue || '#C93B1D',
  };
}

function getAllRawItems() {
  const uploaded = readUploadedGames().map((g) => ({
    ...g,
    kind: 'browser-game',
    platforms: ['Browser HTML5'],
    isUserUpload: true,
    iconPath: g.coverFile ? path.join(UPLOADED_COVERS_DIR, g.coverFile) : null,
    coverPath: g.coverFile ? path.join(UPLOADED_COVERS_DIR, g.coverFile) : null,
  }));
  return [...BUILTIN_PROJECTS, ...uploaded];
}

function getCatalog() {
  return getAllRawItems().map(serializeItem);
}

function findRawItem(id) {
  return getAllRawItems().find((item) => item.id === id) || null;
}

module.exports = {
  PROJECTS_ROOT,
  UPLOADED_GAMES_DIR,
  UPLOADED_COVERS_DIR,
  ensureStorageDirs,
  formatBytes,
  readUploadedGames,
  saveUploadedGames,
  getCatalog,
  findRawItem,
  serializeItem,
};
