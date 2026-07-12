/**
 * Website Wisata Indonesia
 * RESTful API Server (Node.js + Express)
 *
 * Endpoints (Full CRUD):
 *   GET    /api/wisata        -> Ambil semua data (mendukung filter, search, sort, pagination)
 *   GET    /api/wisata/:id    -> Ambil satu data berdasarkan id
 *   POST   /api/wisata        -> Tambah data wisata baru
 *   PUT    /api/wisata/:id    -> Perbarui seluruh field data wisata
 *   PATCH  /api/wisata/:id    -> Perbarui sebagian field data wisata
 *   DELETE /api/wisata/:id    -> Hapus data wisata
 *   GET    /api/kategori      -> Daftar kategori unik
 *   GET    /api/lokasi        -> Daftar lokasi unik
 *   GET    /api/stats         -> Statistik ringkas
 */

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'wisata.json');

// ----- Middleware -----
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Simple request logger
app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

// ----- Data layer (in-memory, di-persist ke file JSON) -----
let wisataData = [];
let nextId = 1;

function loadData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    wisataData = JSON.parse(raw);
    nextId = wisataData.reduce((max, w) => Math.max(max, w.id), 0) + 1;
    console.log(`Loaded ${wisataData.length} data wisata.`);
  } catch (err) {
    console.error('Gagal memuat data:', err.message);
    wisataData = [];
    nextId = 1;
  }
}

function persistData() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(wisataData, null, 2), 'utf-8');
  } catch (err) {
    console.error('Gagal menyimpan data:', err.message);
  }
}

loadData();

// ----- Helper validasi & normalisasi -----
function normalizeFasilitas(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Validasi payload wisata.
 * @param {object} body
 * @param {boolean} partial - true untuk PATCH (field opsional)
 * @returns {{ errors: string[], data: object }}
 */
function validateWisata(body, partial = false) {
  const errors = [];
  const data = {};

  const requireField = (name) => !partial || body[name] !== undefined;

  if (requireField('nama_wisata')) {
    if (typeof body.nama_wisata !== 'string' || !body.nama_wisata.trim()) {
      errors.push('nama_wisata wajib diisi dan berupa teks.');
    } else {
      data.nama_wisata = body.nama_wisata.trim();
    }
  }

  if (requireField('lokasi_wisata')) {
    if (typeof body.lokasi_wisata !== 'string' || !body.lokasi_wisata.trim()) {
      errors.push('lokasi_wisata wajib diisi dan berupa teks.');
    } else {
      data.lokasi_wisata = body.lokasi_wisata.trim();
    }
  }

  if (requireField('harga_tiket')) {
    const harga = Number(body.harga_tiket);
    if (!Number.isFinite(harga) || harga < 0) {
      errors.push('harga_tiket harus berupa angka >= 0.');
    } else {
      data.harga_tiket = Math.round(harga);
    }
  }

  if (requireField('rating')) {
    const rating = Number(body.rating);
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      errors.push('rating harus berupa angka antara 0 dan 5.');
    } else {
      data.rating = Math.round(rating * 10) / 10;
    }
  }

  if (requireField('kategori')) {
    if (typeof body.kategori !== 'string' || !body.kategori.trim()) {
      errors.push('kategori wajib diisi dan berupa teks.');
    } else {
      data.kategori = body.kategori.trim();
    }
  }

  if (requireField('fasilitas_utama')) {
    data.fasilitas_utama = normalizeFasilitas(body.fasilitas_utama);
  }

  if (body.link_foto !== undefined) {
    data.link_foto = typeof body.link_foto === 'string' ? body.link_foto.trim() : '';
  } else if (!partial) {
    data.link_foto = `https://picsum.photos/seed/wisata-${Date.now()}/600/400`;
  }

  return { errors, data };
}

// =====================================================================
// ROUTES API
// =====================================================================

// GET semua data + filter/search/sort/pagination
app.get('/api/wisata', (req, res) => {
  let result = [...wisataData];

  const { search, kategori, lokasi, minRating, maxHarga, sort, order } = req.query;

  if (search) {
    const q = String(search).toLowerCase();
    result = result.filter(
      (w) =>
        w.nama_wisata.toLowerCase().includes(q) ||
        w.lokasi_wisata.toLowerCase().includes(q)
    );
  }

  if (kategori) {
    result = result.filter((w) => w.kategori === kategori);
  }

  if (lokasi) {
    result = result.filter((w) => w.lokasi_wisata === lokasi);
  }

  if (minRating) {
    const min = Number(minRating);
    if (Number.isFinite(min)) result = result.filter((w) => w.rating >= min);
  }

  if (maxHarga) {
    const max = Number(maxHarga);
    if (Number.isFinite(max)) result = result.filter((w) => w.harga_tiket <= max);
  }

  // Sorting
  if (sort) {
    const dir = order === 'desc' ? -1 : 1;
    result.sort((a, b) => {
      if (a[sort] < b[sort]) return -1 * dir;
      if (a[sort] > b[sort]) return 1 * dir;
      return 0;
    });
  }

  const total = result.length;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const start = (page - 1) * limit;
  const paged = result.slice(start, start + limit);

  res.json({
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    data: paged,
  });
});

// GET kategori unik
app.get('/api/kategori', (_req, res) => {
  const kategori = [...new Set(wisataData.map((w) => w.kategori))].sort();
  res.json(kategori);
});

// GET lokasi unik
app.get('/api/lokasi', (_req, res) => {
  const lokasi = [...new Set(wisataData.map((w) => w.lokasi_wisata))].sort();
  res.json(lokasi);
});

// GET statistik ringkas
app.get('/api/stats', (_req, res) => {
  const total = wisataData.length;
  const avgRating =
    total > 0
      ? wisataData.reduce((s, w) => s + w.rating, 0) / total
      : 0;
  const totalKategori = new Set(wisataData.map((w) => w.kategori)).size;
  const totalLokasi = new Set(wisataData.map((w) => w.lokasi_wisata)).size;
  res.json({
    total,
    avgRating: Math.round(avgRating * 10) / 10,
    totalKategori,
    totalLokasi,
  });
});

// GET satu data berdasarkan id
app.get('/api/wisata/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const item = wisataData.find((w) => w.id === id);
  if (!item) {
    return res.status(404).json({ message: `Wisata dengan id ${id} tidak ditemukan.` });
  }
  res.json(item);
});

// POST tambah data baru
app.post('/api/wisata', (req, res) => {
  const { errors, data } = validateWisata(req.body, false);
  if (errors.length) {
    return res.status(400).json({ message: 'Validasi gagal.', errors });
  }
  const newItem = { id: nextId++, ...data };
  wisataData.push(newItem);
  persistData();
  res.status(201).json({ message: 'Wisata berhasil ditambahkan.', data: newItem });
});

// PUT perbarui seluruh field
app.put('/api/wisata/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const index = wisataData.findIndex((w) => w.id === id);
  if (index === -1) {
    return res.status(404).json({ message: `Wisata dengan id ${id} tidak ditemukan.` });
  }
  const { errors, data } = validateWisata(req.body, false);
  if (errors.length) {
    return res.status(400).json({ message: 'Validasi gagal.', errors });
  }
  wisataData[index] = { id, ...data };
  persistData();
  res.json({ message: 'Wisata berhasil diperbarui (PUT).', data: wisataData[index] });
});

// PATCH perbarui sebagian field
app.patch('/api/wisata/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const index = wisataData.findIndex((w) => w.id === id);
  if (index === -1) {
    return res.status(404).json({ message: `Wisata dengan id ${id} tidak ditemukan.` });
  }
  const { errors, data } = validateWisata(req.body, true);
  if (errors.length) {
    return res.status(400).json({ message: 'Validasi gagal.', errors });
  }
  wisataData[index] = { ...wisataData[index], ...data, id };
  persistData();
  res.json({ message: 'Wisata berhasil diperbarui (PATCH).', data: wisataData[index] });
});

// DELETE hapus data
app.delete('/api/wisata/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const index = wisataData.findIndex((w) => w.id === id);
  if (index === -1) {
    return res.status(404).json({ message: `Wisata dengan id ${id} tidak ditemukan.` });
  }
  const [deleted] = wisataData.splice(index, 1);
  persistData();
  res.json({ message: 'Wisata berhasil dihapus.', data: deleted });
});

// Fallback untuk root -> index.html sudah dilayani express.static

// 404 handler untuk route API yang tidak dikenal
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'Endpoint API tidak ditemukan.' });
});

// Error handler untuk JSON body yang tidak valid
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Body JSON tidak valid.' });
  }
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
});

app.listen(PORT, () => {
  console.log(`\n🌿 Server Wisata Indonesia berjalan di http://localhost:${PORT}\n`);
});
