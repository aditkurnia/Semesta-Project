const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AdmZip = require('adm-zip');
const {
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
} = require('./catalog');

ensureStorageDirs();

const app = express();
const PORT = Number(process.env.PORT) || 3010;

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Temporary upload staging
const TMP_UPLOAD_DIR = path.join(__dirname, 'uploads', 'tmp');
if (!fs.existsSync(TMP_UPLOAD_DIR)) {
  fs.mkdirSync(TMP_UPLOAD_DIR, { recursive: true });
}

const upload = multer({
  dest: TMP_UPLOAD_DIR,
  limits: {
    fileSize: 80 * 1024 * 1024, // 80 MB max for HTML5 game zip
    files: 2,
  },
});

function slugify(input) {
  const base = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'game'}-${suffix}`;
}

function findEntryHtml(dirPath, rootDir = dirPath) {
  const direct = path.join(dirPath, 'index.html');
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
    return path.relative(rootDir, direct).replace(/\\/g, '/');
  }
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
      return path.relative(rootDir, path.join(dirPath, entry.name)).replace(/\\/g, '/');
    }
  }
  // Check one nested folder (common when zipping a folder)
  for (const entry of entries) {
    if (entry.isDirectory() && !entry.name.startsWith('__MACOSX')) {
      const nested = path.join(dirPath, entry.name, 'index.html');
      if (fs.existsSync(nested) && fs.statSync(nested).isFile()) {
        return path.relative(rootDir, nested).replace(/\\/g, '/');
      }
    }
  }
  return null;
}

function safeExtractZip(zipPath, targetDir) {
  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries();
  if (entries.length === 0) {
    throw new Error('Berkas ZIP kosong.');
  }
  if (entries.length > 2000) {
    throw new Error('Berkas ZIP memiliki terlalu banyak berkas (maksimum 2000).');
  }

  fs.mkdirSync(targetDir, { recursive: true });
  const resolvedTarget = path.resolve(targetDir);

  for (const entry of entries) {
    const entryName = entry.entryName.replace(/\\/g, '/');
    if (entryName.startsWith('__MACOSX/') || entryName.includes('\0')) continue;

    const destPath = path.resolve(resolvedTarget, entryName);
    if (!destPath.startsWith(resolvedTarget + path.sep) && destPath !== resolvedTarget) {
      throw new Error('Berkas ZIP mengandung jalur yang tidak aman.');
    }

    if (entry.isDirectory) {
      fs.mkdirSync(destPath, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(destPath, entry.getData());
    }
  }
}

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

// Serve uploaded HTML5 games
app.use('/play-files/uploads', express.static(UPLOADED_GAMES_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'semesta-store' });
});

// Catalog API
app.get('/api/catalog', (_req, res) => {
  try {
    const items = getCatalog();
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat katalog aplikasi.' });
  }
});

// Real media endpoint (serves real icons/covers from project folders or uploads)
app.get('/api/media/:id/:slot', (req, res) => {
  const { id, slot } = req.params;
  if (slot !== 'icon' && slot !== 'cover') {
    return res.status(400).json({ error: 'Slot media tidak valid.' });
  }
  const item = findRawItem(id);
  if (!item) return res.status(404).end();

  const filePath = slot === 'icon' ? item.iconPath : item.coverPath;
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(path.resolve(filePath));
});

// Real binary download endpoint (streams APK/EXE directly from project folder)
app.get('/api/download/:id', (req, res) => {
  const item = findRawItem(req.params.id);
  if (!item || !item.downloadPath || !fs.existsSync(item.downloadPath)) {
    return res.status(404).json({ error: 'Berkas unduhan tidak ditemukan.' });
  }
  const filename = item.downloadFilename || path.basename(item.downloadPath);
  return res.download(path.resolve(item.downloadPath), filename);
});

// Upload new HTML5 browser game (.zip or .html)
app.post(
  '/api/games/upload',
  upload.fields([
    { name: 'gameFile', maxCount: 1 },
    { name: 'coverFile', maxCount: 1 },
  ]),
  (req, res) => {
    const gameFile = req.files?.gameFile?.[0];
    const coverFile = req.files?.coverFile?.[0];

    const cleanupTmp = () => {
      if (gameFile && fs.existsSync(gameFile.path)) fs.unlinkSync(gameFile.path);
      if (coverFile && fs.existsSync(coverFile.path)) fs.unlinkSync(coverFile.path);
    };

    try {
      const name = String(req.body.name || '').trim();
      const developer = String(req.body.developer || 'Semesta Project').trim() || 'Semesta Project';
      const category = String(req.body.category || 'Game HTML5').trim() || 'Game HTML5';
      const summary = String(req.body.summary || '').trim();
      const controls = String(req.body.controls || '').trim();

      if (!name || name.length < 2) {
        cleanupTmp();
        return res.status(400).json({ error: 'Nama game wajib diisi (minimal 2 karakter).' });
      }
      if (!gameFile) {
        cleanupTmp();
        return res.status(400).json({ error: 'Pilih berkas game (.zip atau .html) terlebih dahulu.' });
      }

      const ext = path.extname(gameFile.originalname).toLowerCase();
      if (ext !== '.zip' && ext !== '.html' && ext !== '.htm') {
        cleanupTmp();
        return res.status(400).json({ error: 'Format game harus berupa berkas .zip atau .html.' });
      }

      const id = slugify(name);
      const targetDir = path.join(UPLOADED_GAMES_DIR, id);

      let entryRelative = 'index.html';
      if (ext === '.zip') {
        safeExtractZip(gameFile.path, targetDir);
        const found = findEntryHtml(targetDir);
        if (!found) {
          fs.rmSync(targetDir, { recursive: true, force: true });
          cleanupTmp();
          return res.status(400).json({
            error: 'Berkas index.html tidak ditemukan di dalam arsip ZIP.',
          });
        }
        entryRelative = found;
      } else {
        fs.mkdirSync(targetDir, { recursive: true });
        fs.copyFileSync(gameFile.path, path.join(targetDir, 'index.html'));
        entryRelative = 'index.html';
      }

      let savedCoverName = null;
      if (coverFile) {
        const coverExt = path.extname(coverFile.originalname).toLowerCase();
        if (['.png', '.jpg', '.jpeg', '.webp'].includes(coverExt)) {
          savedCoverName = `${id}${coverExt}`;
          fs.copyFileSync(coverFile.path, path.join(UPLOADED_COVERS_DIR, savedCoverName));
        }
      }

      const newEntry = {
        id,
        name,
        developer,
        category,
        version: 'HTML5',
        summary: summary || `Game browser HTML5 oleh ${developer}.`,
        description: summary || `Game browser HTML5 yang diunggah ke Semesta Store oleh ${developer}.`,
        controls: controls || 'Gunakan mouse, sentuhan, atau keyboard sesuai petunjuk di dalam game.',
        playUrl: `/play-files/uploads/${encodeURIComponent(id)}/${entryRelative}`,
        coverFile: savedCoverName,
        sizeBytes: gameFile.size,
        sizeLabel: formatBytes(gameFile.size),
        createdAt: new Date().toISOString(),
        monogram: name.slice(0, 2).toUpperCase(),
        monogramHue: '#C93B1D',
      };

      const existing = readUploadedGames();
      existing.unshift(newEntry);
      saveUploadedGames(existing);

      cleanupTmp();

      const serialized = serializeItem({
        ...newEntry,
        kind: 'browser-game',
        platforms: ['Browser HTML5'],
        isUserUpload: true,
        iconPath: savedCoverName ? path.join(UPLOADED_COVERS_DIR, savedCoverName) : null,
        coverPath: savedCoverName ? path.join(UPLOADED_COVERS_DIR, savedCoverName) : null,
      });

      return res.status(201).json({ item: serialized });
    } catch (err) {
      cleanupTmp();
      return res.status(400).json({ error: err.message || 'Gagal memproses unggahan game.' });
    }
  }
);

// Delete user-uploaded HTML5 game
app.delete('/api/games/:id', (req, res) => {
  const { id } = req.params;
  const list = readUploadedGames();
  const idx = list.findIndex((g) => g.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Game unggahan tidak ditemukan.' });
  }
  const [removed] = list.splice(idx, 1);
  saveUploadedGames(list);

  const gameDir = path.join(UPLOADED_GAMES_DIR, id);
  if (fs.existsSync(gameDir)) {
    fs.rmSync(gameDir, { recursive: true, force: true });
  }
  if (removed.coverFile) {
    const coverPath = path.join(UPLOADED_COVERS_DIR, removed.coverFile);
    if (fs.existsSync(coverPath)) fs.unlinkSync(coverPath);
  }
  return res.json({ ok: true, id });
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Kesalahan unggah berkas: ${err.message}` });
  }
  return res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
});

app.listen(PORT, () => {
  console.log(`Semesta Store berjalan di http://localhost:${PORT}`);
});
