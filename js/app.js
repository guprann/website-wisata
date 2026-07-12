/* ============================================================
   WisataNusantara — Frontend Logic
   Konsumsi RESTful API (GET, POST, PUT, PATCH, DELETE)
   ============================================================ */

const API = '/api/wisata';

// Ikon emoji untuk tiap kategori
const KATEGORI_ICON = {
  Gunung: '⛰️',
  Pantai: '🏖️',
  Danau: '🏞️',
  'Air Terjun': '💧',
  'Taman Hiburan': '🎡',
  'Taman Nasional': '🌲',
  Religi: '🛕',
  'Candi/Sejarah': '🏛️',
  'Desa Wisata': '🏘️',
  'Kebun/Agro': '🌾',
};

// State aplikasi
const state = {
  page: 1,
  limit: 12,
  search: '',
  kategori: '',
  lokasi: '',
  minRating: '',
  sort: '',
  order: '',
};

// Elemen DOM
const el = {
  grid: document.getElementById('cardGrid'),
  pagination: document.getElementById('pagination'),
  resultCount: document.getElementById('resultCount'),
  searchInput: document.getElementById('searchInput'),
  heroSearch: document.getElementById('heroSearch'),
  heroSearchBtn: document.getElementById('heroSearchBtn'),
  lokasiFilter: document.getElementById('lokasiFilter'),
  ratingFilter: document.getElementById('ratingFilter'),
  sortSelect: document.getElementById('sortSelect'),
  categoryPills: document.getElementById('categoryPills'),
  // Modal form
  modalBackdrop: document.getElementById('modalBackdrop'),
  modalTitle: document.getElementById('modalTitle'),
  form: document.getElementById('wisataForm'),
  fId: document.getElementById('wisataId'),
  fNama: document.getElementById('fNama'),
  fLokasi: document.getElementById('fLokasi'),
  fHarga: document.getElementById('fHarga'),
  fRating: document.getElementById('fRating'),
  fKategori: document.getElementById('fKategori'),
  fFasilitas: document.getElementById('fFasilitas'),
  fFoto: document.getElementById('fFoto'),
  btnTambah: document.getElementById('btnTambah'),
  btnCancel: document.getElementById('btnCancel'),
  modalClose: document.getElementById('modalClose'),
  // Detail
  detailBackdrop: document.getElementById('detailBackdrop'),
  detailContent: document.getElementById('detailContent'),
  detailClose: document.getElementById('detailClose'),
  toast: document.getElementById('toast'),
};

// ===== Util =====
const rupiah = (n) =>
  n === 0 ? 'Gratis' : 'Rp ' + Number(n).toLocaleString('id-ID');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toast(msg, isError = false) {
  el.toast.textContent = msg;
  el.toast.classList.toggle('error', isError);
  el.toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.toast.classList.remove('show'), 3200);
}

function buildQuery() {
  const p = new URLSearchParams();
  p.set('page', state.page);
  p.set('limit', state.limit);
  if (state.search) p.set('search', state.search);
  if (state.kategori) p.set('kategori', state.kategori);
  if (state.lokasi) p.set('lokasi', state.lokasi);
  if (state.minRating) p.set('minRating', state.minRating);
  if (state.sort) {
    p.set('sort', state.sort);
    p.set('order', state.order || 'asc');
  }
  return p.toString();
}

// ===== Render kartu =====
function cardTemplate(w) {
  const icon = KATEGORI_ICON[w.kategori] || '📍';
  const facilities = (w.fasilitas_utama || [])
    .slice(0, 3)
    .map((f) => `<span class="facility-tag">${escapeHtml(f)}</span>`)
    .join('');
  const priceClass = w.harga_tiket === 0 ? 'free' : '';
  return `
    <article class="card" data-id="${w.id}">
      <div class="card-img">
        <img src="${escapeHtml(w.link_foto)}" alt="${escapeHtml(w.nama_wisata)}" loading="lazy"
             onerror="this.src='https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=600&q=60'" />
        <span class="card-badge">${icon} ${escapeHtml(w.kategori)}</span>
        <span class="card-rating">⭐ ${w.rating.toFixed(1)}</span>
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(w.nama_wisata)}</h3>
        <p class="card-loc">📍 ${escapeHtml(w.lokasi_wisata)}</p>
        <div class="card-facilities">${facilities}</div>
        <div class="card-footer">
          <span class="card-price ${priceClass}">${rupiah(w.harga_tiket)} <small>${w.harga_tiket ? '/orang' : ''}</small></span>
          <div class="card-actions">
            <button class="icon-btn edit" title="Edit" data-action="edit" data-id="${w.id}">✏️</button>
            <button class="icon-btn delete" title="Hapus" data-action="delete" data-id="${w.id}">🗑️</button>
          </div>
        </div>
      </div>
    </article>`;
}

function renderSkeleton() {
  el.grid.innerHTML = Array.from({ length: 8 })
    .map(() => '<div class="skeleton"></div>')
    .join('');
}

// ===== GET: ambil & tampilkan data =====
async function fetchWisata() {
  renderSkeleton();
  try {
    const res = await fetch(`${API}?${buildQuery()}`);
    if (!res.ok) throw new Error('Gagal memuat data');
    const json = await res.json();

    if (json.data.length === 0) {
      el.grid.innerHTML = `
        <div class="empty-state">
          <span class="emoji">🍃</span>
          <h3>Tidak ada destinasi ditemukan</h3>
          <p>Coba ubah kata kunci atau filter pencarianmu.</p>
        </div>`;
      el.pagination.innerHTML = '';
      el.resultCount.innerHTML = 'Tidak ada hasil.';
      return;
    }

    el.grid.innerHTML = json.data.map(cardTemplate).join('');
    el.resultCount.innerHTML = `Menampilkan <strong>${json.data.length}</strong> dari <strong>${json.total.toLocaleString('id-ID')}</strong> destinasi`;
    renderPagination(json.page, json.totalPages);
  } catch (err) {
    el.grid.innerHTML = `<div class="empty-state"><span class="emoji">⚠️</span><h3>${escapeHtml(err.message)}</h3></div>`;
    toast(err.message, true);
  }
}

function renderPagination(current, totalPages) {
  if (totalPages <= 1) {
    el.pagination.innerHTML = '';
    return;
  }
  let html = `<button ${current === 1 ? 'disabled' : ''} data-page="${current - 1}">‹</button>`;
  const pages = new Set([1, totalPages, current, current - 1, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) html += `<button disabled>…</button>`;
    html += `<button class="${p === current ? 'active' : ''}" data-page="${p}">${p}</button>`;
    prev = p;
  }
  html += `<button ${current === totalPages ? 'disabled' : ''} data-page="${current + 1}">›</button>`;
  el.pagination.innerHTML = html;
}

// ===== GET satu: detail =====
async function showDetail(id) {
  try {
    const res = await fetch(`${API}/${id}`);
    if (!res.ok) throw new Error('Data tidak ditemukan');
    const w = await res.json();
    const icon = KATEGORI_ICON[w.kategori] || '📍';
    el.detailContent.innerHTML = `
      <img class="detail-img" src="${escapeHtml(w.link_foto)}" alt="${escapeHtml(w.nama_wisata)}"
           onerror="this.src='https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=70'" />
      <div class="detail-body">
        <span class="card-badge" style="position:static;display:inline-block;margin-bottom:.6rem;">${icon} ${escapeHtml(w.kategori)}</span>
        <h3>${escapeHtml(w.nama_wisata)}</h3>
        <p class="card-loc">📍 ${escapeHtml(w.lokasi_wisata)}</p>
        <div class="detail-meta">
          <div><span class="label">Harga Tiket</span><span class="value">${rupiah(w.harga_tiket)}</span></div>
          <div><span class="label">Rating</span><span class="value">⭐ ${w.rating.toFixed(1)} / 5</span></div>
          <div><span class="label">ID</span><span class="value">#${w.id}</span></div>
        </div>
        <span class="label" style="font-size:.72rem;color:var(--muted);text-transform:uppercase;letter-spacing:1px;">Fasilitas Utama</span>
        <div class="detail-facilities" style="margin-top:.5rem;">
          ${(w.fasilitas_utama || []).map((f) => `<span class="facility-tag">${escapeHtml(f)}</span>`).join('') || '<em>Tidak ada data fasilitas.</em>'}
        </div>
      </div>`;
    el.detailBackdrop.classList.add('open');
  } catch (err) {
    toast(err.message, true);
  }
}

// ===== Modal form (Tambah / Edit) =====
function openForm(mode, data = null) {
  el.form.reset();
  if (mode === 'edit' && data) {
    el.modalTitle.textContent = 'Edit Wisata';
    el.fId.value = data.id;
    el.fNama.value = data.nama_wisata;
    el.fLokasi.value = data.lokasi_wisata;
    el.fHarga.value = data.harga_tiket;
    el.fRating.value = data.rating;
    el.fKategori.value = data.kategori;
    el.fFasilitas.value = (data.fasilitas_utama || []).join(', ');
    el.fFoto.value = data.link_foto;
  } else {
    el.modalTitle.textContent = 'Tambah Wisata Baru';
    el.fId.value = '';
  }
  el.modalBackdrop.classList.add('open');
}

function closeForm() {
  el.modalBackdrop.classList.remove('open');
}

// ===== POST / PUT: submit form =====
el.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = el.fId.value;
  const payload = {
    nama_wisata: el.fNama.value.trim(),
    lokasi_wisata: el.fLokasi.value.trim(),
    harga_tiket: Number(el.fHarga.value),
    rating: Number(el.fRating.value),
    kategori: el.fKategori.value,
    fasilitas_utama: el.fFasilitas.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    link_foto: el.fFoto.value.trim(),
  };

  try {
    const isEdit = Boolean(id);
    const res = await fetch(isEdit ? `${API}/${id}` : API, {
      method: isEdit ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.errors ? json.errors.join(' ') : json.message);
    }
    toast(isEdit ? '✅ Wisata berhasil diperbarui!' : '✅ Wisata berhasil ditambahkan!');
    closeForm();
    if (!isEdit) state.page = 1;
    fetchWisata();
    loadStats();
  } catch (err) {
    toast(err.message, true);
  }
});

// ===== DELETE =====
async function deleteWisata(id) {
  if (!confirm('Yakin ingin menghapus destinasi wisata ini?')) return;
  try {
    const res = await fetch(`${API}/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message);
    toast('🗑️ Wisata berhasil dihapus.');
    fetchWisata();
    loadStats();
  } catch (err) {
    toast(err.message, true);
  }
}

// ===== Edit: ambil data lalu buka form =====
async function editWisata(id) {
  try {
    const res = await fetch(`${API}/${id}`);
    if (!res.ok) throw new Error('Data tidak ditemukan');
    const data = await res.json();
    openForm('edit', data);
  } catch (err) {
    toast(err.message, true);
  }
}

// ===== Muat kategori, lokasi, statistik =====
async function loadKategori() {
  try {
    const res = await fetch('/api/kategori');
    const list = await res.json();
    // Pills
    list.forEach((k) => {
      const icon = KATEGORI_ICON[k] || '📍';
      const btn = document.createElement('button');
      btn.className = 'pill';
      btn.dataset.kategori = k;
      btn.textContent = `${icon} ${k}`;
      el.categoryPills.appendChild(btn);
    });
    // Select form
    el.fKategori.innerHTML =
      '<option value="">Pilih kategori</option>' +
      list.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
  } catch { /* abaikan */ }
}

async function loadLokasi() {
  try {
    const res = await fetch('/api/lokasi');
    const list = await res.json();
    el.lokasiFilter.innerHTML =
      '<option value="">Semua Lokasi</option>' +
      list.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('');
  } catch { /* abaikan */ }
}

async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    const s = await res.json();
    document.querySelector('[data-stat="total"]').textContent = s.total.toLocaleString('id-ID');
    document.querySelector('[data-stat="totalLokasi"]').textContent = s.totalLokasi;
    document.querySelector('[data-stat="totalKategori"]').textContent = s.totalKategori;
    document.querySelector('[data-stat="avgRating"]').textContent = s.avgRating.toFixed(1);
  } catch { /* abaikan */ }
}

// ===== Event listeners =====
let searchTimer;
function debounceSearch(value) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = value.trim();
    state.page = 1;
    fetchWisata();
  }, 350);
}

el.searchInput.addEventListener('input', (e) => debounceSearch(e.target.value));
el.heroSearch.addEventListener('input', (e) => {
  el.searchInput.value = e.target.value;
  debounceSearch(e.target.value);
});
el.heroSearchBtn.addEventListener('click', () => {
  state.search = el.heroSearch.value.trim();
  state.page = 1;
  fetchWisata();
  document.getElementById('jelajah').scrollIntoView({ behavior: 'smooth' });
});

el.lokasiFilter.addEventListener('change', (e) => {
  state.lokasi = e.target.value;
  state.page = 1;
  fetchWisata();
});
el.ratingFilter.addEventListener('change', (e) => {
  state.minRating = e.target.value;
  state.page = 1;
  fetchWisata();
});
el.sortSelect.addEventListener('change', (e) => {
  const [sort, order] = e.target.value.split(':');
  state.sort = sort || '';
  state.order = order || '';
  state.page = 1;
  fetchWisata();
});

// Kategori pills (event delegation)
el.categoryPills.addEventListener('click', (e) => {
  const btn = e.target.closest('.pill');
  if (!btn) return;
  document.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
  btn.classList.add('active');
  state.kategori = btn.dataset.kategori;
  state.page = 1;
  fetchWisata();
});

// Pagination
el.pagination.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-page]');
  if (!btn || btn.disabled) return;
  state.page = Number(btn.dataset.page);
  fetchWisata();
  document.querySelector('.explore').scrollIntoView({ behavior: 'smooth' });
});

// Card actions (edit/delete/detail) via delegation
el.grid.addEventListener('click', (e) => {
  const actionBtn = e.target.closest('[data-action]');
  if (actionBtn) {
    const id = Number(actionBtn.dataset.id);
    if (actionBtn.dataset.action === 'edit') editWisata(id);
    if (actionBtn.dataset.action === 'delete') deleteWisata(id);
    return;
  }
  const card = e.target.closest('.card');
  if (card) showDetail(Number(card.dataset.id));
});

// Modal controls
el.btnTambah.addEventListener('click', () => openForm('add'));
el.btnCancel.addEventListener('click', closeForm);
el.modalClose.addEventListener('click', closeForm);
el.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === el.modalBackdrop) closeForm();
});
el.detailClose.addEventListener('click', () => el.detailBackdrop.classList.remove('open'));
el.detailBackdrop.addEventListener('click', (e) => {
  if (e.target === el.detailBackdrop) el.detailBackdrop.classList.remove('open');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeForm();
    el.detailBackdrop.classList.remove('open');
  }
});

// Navbar scroll effect
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
});

// ===== Init =====
loadKategori();
loadLokasi();
loadStats();
fetchWisata();
