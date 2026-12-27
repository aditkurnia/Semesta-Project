const express = require('express');
const http = require('http');
const os = require('os');
const { WebSocketServer } = require('ws');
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

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/lan' });

// In-memory LAN Room Manager for Chibi Shooter (Desktop + Mobile cross-play over WiFi/LAN)
const lanRooms = new Map();
let nextClientNum = 1;

function getLanIPs() {
  const ips = [];
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

function serializeRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    mapId: room.mapId,
    fillBots: room.fillBots,
    inMatch: room.inMatch,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      charId: p.charId,
      skinId: p.skinId,
      device: p.device,
    })),
  };
}

function broadcastRoom(room, payload, excludeId = null) {
  const msg = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (p.id !== excludeId && p.ws && p.ws.readyState === 1) {
      p.ws.send(msg);
    }
  }
}

function broadcastRoomList(ws) {
  const list = Array.from(lanRooms.values())
    .filter((r) => !r.inMatch)
    .map((r) => ({
      code: r.code,
      count: r.players.size,
      mapId: r.mapId,
      fillBots: r.fillBots,
    }));
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'room_list', rooms: list }));
  }
}

function leaveCurrentRoom(client) {
  if (!client.roomCode) return;
  const room = lanRooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;
  room.players.delete(client.id);
  if (room.players.size === 0) {
    lanRooms.delete(room.code);
    return;
  }
  if (room.players.size < 2) {
    room.inMatch = false;
  }
  if (room.hostId === client.id) {
    room.hostId = Array.from(room.players.keys())[0];
  }
  broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
}

wss.on('connection', (ws) => {
  const client = {
    id: `p${nextClientNum++}`,
    ws,
    roomCode: null,
  };
  ws.send(JSON.stringify({ type: 'welcome', id: client.id, lanIps: getLanIPs() }));
  broadcastRoomList(ws);

  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(String(raw));
    } catch {
      return;
    }
    const type = data.type;
    if (type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', ts: data.ts }));
      return;
    }
    if (type === 'list_rooms') {
      broadcastRoomList(ws);
      return;
    }
    if (type === 'create_room' || type === 'join_room') {
      leaveCurrentRoom(client);
      const code = String(data.code || 'LAN1').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'LAN1';
      let room = lanRooms.get(code);
      if (!room) {
        room = {
          code,
          hostId: client.id,
          mapId: Number(data.mapId) || 0,
          fillBots: Boolean(data.fillBots),
          inMatch: false,
          players: new Map(),
        };
        lanRooms.set(code, room);
      }
      if (room.players.size >= 8) {
        ws.send(JSON.stringify({ type: 'error', message: 'Room sudah penuh (maks 8 pemain).' }));
        return;
      }
      let blueCnt = 0;
      let redCnt = 0;
      for (const p of room.players.values()) {
        if (p.team === 0) blueCnt++;
        else redCnt++;
      }
      const autoTeam = blueCnt <= redCnt ? 0 : 1;
      room.players.set(client.id, {
        id: client.id,
        ws,
        name: String(data.name || `Pemain-${client.id}`).slice(0, 18),
        team: autoTeam,
        charId: String(data.charId || 'shiroko'),
        skinId: String(data.skinId || 'original'),
        device: String(data.device || 'PC'),
      });
      client.roomCode = code;
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      return;
    }
    if (type === 'leave_room') {
      leaveCurrentRoom(client);
      broadcastRoomList(ws);
      return;
    }

    const room = client.roomCode ? lanRooms.get(client.roomCode) : null;
    if (!room) return;
    const me = room.players.get(client.id);
    if (!me) return;

    if (type === 'set_team') {
      me.team = Number(data.team) === 1 ? 1 : 0;
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
    } else if (type === 'set_ready') {
      me.ready = Boolean(data.ready);
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
    } else if (type === 'set_loadout') {
      if (data.charId) me.charId = String(data.charId);
      if (data.skinId) me.skinId = String(data.skinId);
      if (data.name) me.name = String(data.name).slice(0, 18);
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
    } else if (type === 'set_room_options' && room.hostId === client.id) {
      if (data.mapId !== undefined) room.mapId = Number(data.mapId) || 0;
      if (data.fillBots !== undefined) room.fillBots = Boolean(data.fillBots);
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
    } else if (type === 'start_match' && room.hostId === client.id) {
      const playersArr = Array.from(room.players.values());
      const blueCnt = playersArr.filter((p) => p.team === 0).length;
      const redCnt = playersArr.filter((p) => p.team === 1).length;
      if (playersArr.length < 2) {
        ws.send(JSON.stringify({ type: 'error', message: 'Minimal 2 pemain untuk memulai LAN Match!' }));
        return;
      }
      const unready = playersArr.some((p) => p.id !== room.hostId && !p.ready);
      if (unready) {
        ws.send(JSON.stringify({ type: 'error', message: 'Menunggu semua pemain menekan tombol SIAP!' }));
        return;
      }
      if (!room.fillBots && (blueCnt < 1 || redCnt < 1)) {
        ws.send(JSON.stringify({ type: 'error', message: 'Mode tanpa Bot butuh minimal 1 pemain di Tim Biru & 1 di Tim Merah!' }));
        return;
      }
      room.inMatch = true;
      broadcastRoom(room, {
        type: 'match_start',
        room: serializeRoom(room),
        seed: Math.floor(Math.random() * 100000),
      });
    } else if (type === 'match_ended') {
      room.inMatch = false;
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
    } else if (type === 'chat') {
      const txt = String(data.text || '').trim().slice(0, 90);
      if (txt) {
        broadcastRoom(room, {
          type: 'chat',
          from: client.id,
          name: me.name,
          team: me.team,
          text: txt,
        });
      }
    } else if (
      type === 'state' ||
      type === 'shoot' ||
      type === 'damage' ||
      type === 'player_died' ||
      type === 'round_sync'
    ) {
      data.from = client.id;
      broadcastRoom(room, data, client.id);
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(client);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLanIPs();
  console.log(`Semesta Store + LAN Server berjalan di http://localhost:${PORT}`);
  if (ips.length > 0) {
    console.log(`Akses LAN (HP & PC di WiFi sama): http://${ips[0]}:${PORT}`);
  }
});
