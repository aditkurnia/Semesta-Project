(() => {
  const state = {
    items: [],
    loading: true,
    error: null,
    query: '',
    filter: 'all',
    sort: 'featured',
    activeModalId: null,
    lastFocusEl: null,
  };

  const els = {
    searchForm: document.getElementById('search-form'),
    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),
    filterTabs: Array.from(document.querySelectorAll('.filter-tab')),
    sortSelect: document.getElementById('sort-select'),
    themeToggle: document.getElementById('theme-toggle'),
    themeLabel: document.getElementById('theme-label'),
    mobileMenuOpen: document.getElementById('mobile-menu-open'),
    mobileMenuClose: document.getElementById('mobile-menu-close'),
    mobileDrawer: document.getElementById('mobile-drawer'),
    mobileDrawerBackdrop: document.getElementById('mobile-drawer-backdrop'),

    gamesLoading: document.getElementById('games-loading'),
    gamesError: document.getElementById('games-error'),
    gamesErrorMsg: document.getElementById('games-error-msg'),
    gamesEmpty: document.getElementById('games-empty'),
    gamesEmptyMsg: document.getElementById('games-empty-msg'),
    gamesEmptyReset: document.getElementById('games-empty-reset'),
    gamesGrid: document.getElementById('games-grid'),

    appsLoading: document.getElementById('apps-loading'),
    appsError: document.getElementById('apps-error'),
    appsErrorMsg: document.getElementById('apps-error-msg'),
    appsEmpty: document.getElementById('apps-empty'),
    appsGrid: document.getElementById('apps-grid'),
    catalogCountText: document.getElementById('catalog-count-text'),

    detailModal: document.getElementById('detail-modal'),
    detailTitle: document.getElementById('detail-title'),
    detailBody: document.getElementById('detail-body'),

    playerModal: document.getElementById('player-modal'),
    playerDialog: document.getElementById('player-dialog'),
    playerTitle: document.getElementById('player-title'),
    playerDev: document.getElementById('player-dev'),
    playerStage: document.getElementById('player-stage'),
    gameIframe: document.getElementById('game-iframe'),
    playerControlsText: document.getElementById('player-controls-text'),
    playerReload: document.getElementById('player-reload'),
    playerTheater: document.getElementById('player-theater'),
    playerFullscreen: document.getElementById('player-fullscreen'),
    playerNewtab: document.getElementById('player-newtab'),
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusClass(status) {
    if (status === 'Main di Browser') return 'status-playable';
    if (status === 'Siap Unduh') return 'status-ready';
    if (status === 'Buka Web' || status === 'Kunjungi Game') return 'status-web';
    return 'status-dev';
  }

  function syncThemeUI() {
    const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    els.themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
    if (els.themeLabel) {
      els.themeLabel.textContent = theme === 'dark' ? 'Terang' : 'Gelap';
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('semesta-store-theme', next);
    } catch {}
    syncThemeUI();
  }

  function openMobileDrawer() {
    state.lastFocusEl = document.activeElement;
    els.mobileDrawer.hidden = false;
    els.mobileMenuOpen.setAttribute('aria-expanded', 'true');
    els.mobileMenuClose.focus();
  }

  function closeMobileDrawer() {
    if (els.mobileDrawer.hidden) return;
    els.mobileDrawer.hidden = true;
    els.mobileMenuOpen.setAttribute('aria-expanded', 'false');
    if (state.lastFocusEl && typeof state.lastFocusEl.focus === 'function') {
      state.lastFocusEl.focus();
    }
  }

  function openModal(modalEl, focusSelector) {
    state.lastFocusEl = document.activeElement;
    state.activeModalId = modalEl.id;
    modalEl.hidden = false;
    document.body.style.overflow = 'hidden';
    const target = focusSelector ? modalEl.querySelector(focusSelector) : modalEl.querySelector('button, input, a');
    if (target) target.focus();
  }

  function closeModal(modalId) {
    const modalEl = document.getElementById(modalId);
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    document.body.style.overflow = '';
    if (modalId === 'player-modal') {
      els.gameIframe.src = 'about:blank';
      els.playerDialog.classList.remove('is-theater');
      els.playerTheater.setAttribute('aria-pressed', 'false');
    }
    if (state.activeModalId === modalId) {
      state.activeModalId = null;
    }
    if (state.lastFocusEl && typeof state.lastFocusEl.focus === 'function') {
      state.lastFocusEl.focus();
    }
  }

  function matchesQuery(item, q) {
    if (!q) return true;
    const haystack = [
      item.name,
      item.developer,
      item.category,
      item.summary,
      item.description,
      ...(item.platforms || []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  }

  function matchesPlatformFilter(item, filter) {
    if (filter === 'all') return true;
    if (filter === 'browser-game') return item.kind === 'browser-game';
    const joined = (item.platforms || []).join(' ').toLowerCase();
    if (filter === 'android') return joined.includes('android');
    if (filter === 'windows') return joined.includes('windows');
    if (filter === 'linux') return joined.includes('linux');
    if (filter === 'web') return joined.includes('web');
    return true;
  }

  function sortItems(items, mode) {
    const copy = [...items];
    if (mode === 'name') {
      copy.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    } else if (mode === 'size') {
      copy.sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
    } else if (mode === 'ready') {
      copy.sort((a, b) => {
        const score = (x) => ((x.downloads && x.downloads.length > 0) ? 3 : x.playUrl ? 2 : x.externalUrl ? 1 : 0);
        return score(b) - score(a);
      });
    }
    return copy;
  }

  function renderIcon(item) {
    if (item.iconUrl) {
      return `<img src="${escapeHtml(item.iconUrl)}" alt="Ikon ${escapeHtml(item.name)}" width="60" height="60" loading="lazy">`;
    }
    return `<span class="app-monogram" style="background-color:${escapeHtml(item.monogramHue)}" aria-hidden="true">${escapeHtml(item.monogram)}</span>`;
  }

  function platformIconSvg(platform) {
    const p = String(platform || '').toLowerCase();
    if (p.includes('android')) {
      return '<svg class="os-icon os-android" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.523 15.341a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5zm-11.046 0a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5zm11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152l-2.022 3.503C15.59 8.244 13.853 7.85 12 7.85s-3.59.394-5.137 1.099L4.84 5.446a.416.416 0 0 0-.567-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.186.343 14.658 0 18.761h24c-.343-4.103-2.688-7.575-6.118-9.44z"/></svg>';
    }
    if (p.includes('windows')) {
      return '<svg class="os-icon os-windows" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M0 3.449 9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801"/></svg>';
    }
    if (p.includes('linux')) {
      return '<svg class="os-icon os-linux" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c-2.21 0-3.5 1.85-3.5 4.2 0 1.45.35 2.65.1 3.7C7.6 12.05 6 14.2 6 16.9c0 1.75.7 3.1 1.7 3.85-.45.25-.95.45-1.2.8-.25.35-.1.95.55 1.1.95.2 2.4-.05 3.35-.55.5.2 1.05.3 1.6.3s1.1-.1 1.6-.3c.95.5 2.4.75 3.35.55.65-.15.8-.75.55-1.1-.25-.35-.75-.55-1.2-.8 1-.75 1.7-2.1 1.7-3.85 0-2.7-1.6-4.85-2.6-7-.25-1.05.1-2.25.1-3.7C15.5 3.85 14.21 2 12 2zm-1.4 3.6c.44 0 .8.42.8.95s-.36.95-.8.95-.8-.42-.8-.95.36-.95.8-.95zm2.8 0c.44 0 .8.42.8.95s-.36.95-.8.95-.8-.42-.8-.95.36-.95.8-.95zM12 8.2c.85 0 1.55.45 1.55.9s-.7.85-1.55.85-1.55-.4-1.55-.85.7-.9 1.55-.9zm0 3.3c1.9 0 3.35 2.1 3.35 5.1 0 2.1-1.3 3.75-3.35 3.75S8.65 18.7 8.65 16.6c0-3 1.45-5.1 3.35-5.1z"/></svg>';
    }
    if (p.includes('browser') || p.includes('web') || p.includes('html5')) {
      return '<svg class="os-icon os-web" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"></path></svg>';
    }
    return '';
  }

  function renderPlatformChips(platforms) {
    return (platforms || [])
      .map((p) => `<span class="platform-chip">${platformIconSvg(p)}<span>${escapeHtml(p)}</span></span>`)
      .join('');
  }

  function renderGameCard(item) {
    const coverHtml = item.coverUrl
      ? `<img src="${escapeHtml(item.coverUrl)}" alt="Sampul game ${escapeHtml(item.name)}" width="480" height="270" loading="lazy">`
      : `<div class="game-cover-placeholder" style="background-color:${escapeHtml(item.monogramHue)}" aria-hidden="true">${escapeHtml(item.monogram)}</div>`;

    const deleteBtn = item.isUserUpload
      ? `<button type="button" class="btn btn-danger btn-sm" data-delete-game="${escapeHtml(item.id)}">Hapus</button>`
      : '';

    const primaryGameAction = item.playUrl
      ? `<button type="button" class="btn btn-primary btn-sm" data-play-id="${escapeHtml(item.id)}">Mainkan di Browser</button>`
      : item.externalUrl
        ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer">Kunjungi Game</a>`
        : '';

    const downloads = Array.isArray(item.downloads) ? item.downloads : [];
    let downloadGameAction = '';
    if (downloads.length === 1) {
      const dl = downloads[0];
      const extAttrs = dl.external ? 'target="_blank" rel="noopener noreferrer"' : `download="${escapeHtml(dl.filename || '')}"`;
      const dlLabel = dl.label.toLowerCase().includes('apk') ? 'Unduh APK' : 'Unduh';
      downloadGameAction = `<a class="btn btn-secondary btn-sm" href="${escapeHtml(dl.url)}" ${extAttrs}>${escapeHtml(dlLabel)}</a>`;
    } else if (downloads.length > 1) {
      downloadGameAction = `<button type="button" class="btn btn-secondary btn-sm" data-detail-id="${escapeHtml(item.id)}">Unduh (${downloads.length})</button>`;
    }

    const versionLabel = item.version ? `v${item.version}` : '';
    const metaParts = [item.category, versionLabel].filter(Boolean);
    if (item.sizeLabel) metaParts.push(item.sizeLabel);

    return `
      <article class="game-card">
        <div class="game-cover">
          ${coverHtml}
          <span class="status-tag ${statusClass(item.status)}">${escapeHtml(item.status)}</span>
        </div>
        <div class="game-card-body">
          <div class="game-card-head">
            <h3 class="game-card-title">${escapeHtml(item.name)}</h3>
            ${versionLabel ? `<span class="game-version-tag">${escapeHtml(versionLabel)}</span>` : ''}
          </div>
          <div class="game-card-meta">${escapeHtml(metaParts.join(' · '))}</div>
          <p class="game-card-summary">${escapeHtml(item.summary)}</p>
          <div class="platform-list game-platform-list">${renderPlatformChips(item.platforms)}</div>
          <div class="game-card-actions">
            ${primaryGameAction}
            ${downloadGameAction}
            <button type="button" class="btn btn-ghost btn-sm" data-detail-id="${escapeHtml(item.id)}">Detail</button>
            ${deleteBtn}
          </div>
        </div>
      </article>
    `;
  }

  function renderAppCard(item) {
    const metaParts = [item.category, `v${item.version}`];
    if (item.sizeLabel) metaParts.push(item.sizeLabel);

    const downloads = Array.isArray(item.downloads) ? item.downloads : [];
    let primaryAction = '';
    if (downloads.length > 1) {
      primaryAction = `<button type="button" class="btn btn-primary btn-sm" data-detail-id="${escapeHtml(item.id)}">Pilih Unduhan (${downloads.length})</button>`;
    } else if (downloads.length === 1) {
      const dl = downloads[0];
      const extAttrs = dl.external ? 'target="_blank" rel="noopener noreferrer"' : `download="${escapeHtml(dl.filename || '')}"`;
      primaryAction = `<a class="btn btn-primary btn-sm" href="${escapeHtml(dl.url)}" ${extAttrs}>Unduh</a>`;
    } else if (item.externalUrl) {
      primaryAction = `<a class="btn btn-primary btn-sm" href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer">Buka Web</a>`;
    } else {
      primaryAction = `<button type="button" class="btn btn-secondary btn-sm" data-detail-id="${escapeHtml(item.id)}">Info Proyek</button>`;
    }

    const secondaryAction =
      downloads.length === 1 || (downloads.length === 0 && item.externalUrl)
        ? `<button type="button" class="btn btn-ghost btn-sm" data-detail-id="${escapeHtml(item.id)}">Detail</button>`
        : '';

    const platformsHtml = renderPlatformChips(item.platforms);

    return `
      <article class="app-card">
        <button type="button" class="app-tile-trigger" data-detail-id="${escapeHtml(item.id)}" aria-label="Buka detail ${escapeHtml(item.name)}">
          <span class="app-icon">${renderIcon(item)}</span>
          <span class="app-tile-name">${escapeHtml(item.name)}</span>
        </button>
        <div class="app-card-top">
          <div class="app-icon">${renderIcon(item)}</div>
          <div class="app-ident">
            <div class="app-title-row">
              <h3 class="app-name">${escapeHtml(item.name)}</h3>
              <span class="status-tag ${statusClass(item.status)}">${escapeHtml(item.status)}</span>
            </div>
            <div class="app-meta">${escapeHtml(metaParts.join(' · '))}</div>
          </div>
        </div>
        <p class="app-summary">${escapeHtml(item.summary)}</p>
        <div class="app-card-foot">
          <div class="platform-list">${platformsHtml}</div>
          <div class="app-actions">
            ${secondaryAction}
            ${primaryAction}
          </div>
        </div>
      </article>
    `;
  }

  function render() {
    els.gamesLoading.hidden = !state.loading;
    els.appsLoading.hidden = !state.loading;

    if (state.loading) {
      els.gamesError.hidden = true;
      els.appsError.hidden = true;
      els.gamesEmpty.hidden = true;
      els.appsEmpty.hidden = true;
      els.gamesGrid.hidden = true;
      els.appsGrid.hidden = true;
      return;
    }

    if (state.error) {
      els.gamesError.hidden = false;
      els.appsError.hidden = false;
      els.gamesErrorMsg.textContent = state.error;
      els.appsErrorMsg.textContent = state.error;
      els.gamesEmpty.hidden = true;
      els.appsEmpty.hidden = true;
      els.gamesGrid.hidden = true;
      els.appsGrid.hidden = true;
      els.catalogCountText.textContent = 'Gagal memuat katalog dari server lokal.';
      return;
    }

    els.gamesError.hidden = true;
    els.appsError.hidden = true;

    const q = state.query.trim().toLowerCase();
    const filteredAll = state.items.filter((item) => matchesQuery(item, q) && matchesPlatformFilter(item, state.filter));
    const browserGames = filteredAll.filter((item) => item.kind === 'browser-game');
    const apps = sortItems(
      filteredAll.filter(
        (item) => item.kind !== 'browser-game' || (Array.isArray(item.downloads) && item.downloads.length > 0)
      ),
      state.sort
    );

    const readyDownloadCount = state.items.filter((i) => Array.isArray(i.downloads) && i.downloads.length > 0).length;
    els.catalogCountText.textContent = `${state.items.length} proyek terdaftar di Semesta Project (${readyDownloadCount} aplikasi siap unduh).`;

    const totalBrowserGames = state.items.filter((item) => item.kind === 'browser-game').length;
    if (browserGames.length === 0) {
      els.gamesEmpty.hidden = false;
      els.gamesGrid.hidden = true;
      els.gamesGrid.innerHTML = '';
      if (totalBrowserGames === 0) {
        els.gamesEmptyMsg.textContent =
          'Belum ada game browser yang dipublikasikan. Game HTML5 Semesta Project akan muncul di sini saat tersedia.';
        els.gamesEmptyReset.hidden = true;
      } else {
        els.gamesEmptyMsg.textContent =
          'Tidak ada game browser yang cocok dengan pencarian atau filter saat ini.';
        els.gamesEmptyReset.hidden = false;
      }
    } else {
      els.gamesEmpty.hidden = true;
      els.gamesGrid.hidden = false;
      els.gamesGrid.innerHTML = browserGames.map(renderGameCard).join('');
    }

    if (apps.length === 0) {
      els.appsEmpty.hidden = false;
      els.appsGrid.hidden = true;
      els.appsGrid.innerHTML = '';
    } else {
      els.appsEmpty.hidden = true;
      els.appsGrid.hidden = false;
      els.appsGrid.innerHTML = apps.map(renderAppCard).join('');
    }
  }

  function openDetail(id) {
    const item = state.items.find((x) => x.id === id);
    if (!item) return;

    els.detailTitle.textContent = item.name;

    const actions = [];
    if (item.playUrl) {
      actions.push(`<button type="button" class="btn btn-primary" data-play-from-detail="${escapeHtml(item.id)}">Mainkan di Browser</button>`);
    }
    const downloads = Array.isArray(item.downloads) ? item.downloads : [];
    downloads.forEach((dl, idx) => {
      const btnClass = idx === 0 && !item.playUrl ? 'btn-primary' : 'btn-secondary';
      const sizeText = dl.sizeLabel ? ` (${dl.sizeLabel})` : '';
      const extAttrs = dl.external ? 'target="_blank" rel="noopener noreferrer"' : `download="${escapeHtml(dl.filename || '')}"`;
      actions.push(`<a class="btn ${btnClass}" href="${escapeHtml(dl.url)}" ${extAttrs}>Unduh ${escapeHtml(dl.label)}${escapeHtml(sizeText)}</a>`);
    });
    if (item.externalUrl) {
      const webClass = downloads.length === 0 && !item.playUrl ? 'btn-primary' : 'btn-ghost';
      actions.push(`<a class="btn ${webClass}" href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer">Buka Web</a>`);
    }
    if (item.repoUrl) {
      actions.push(`<a class="btn btn-ghost" href="${escapeHtml(item.repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub</a>`);
    }
    if (item.isUserUpload) {
      actions.push(`<button type="button" class="btn btn-danger" data-delete-game="${escapeHtml(item.id)}">Hapus Game Ini</button>`);
    }

    const noteText = item.installNotes || item.controls || null;
    const noteHtml = noteText ? `<div class="detail-note">${escapeHtml(noteText)}</div>` : '';

    els.detailBody.innerHTML = `
      <div class="detail-hero">
        <div class="app-icon">${renderIcon(item)}</div>
        <div>
          <span class="status-tag ${statusClass(item.status)}">${escapeHtml(item.status)}</span>
          <p style="margin:6px 0 0;color:var(--ink-muted);font-size:14px;">${escapeHtml(item.developer)} · ${escapeHtml(item.category)}</p>
        </div>
      </div>
      <p style="margin:0;">${escapeHtml(item.description)}</p>
      <dl class="detail-meta-grid">
        <div class="detail-meta-item">
          <dt>Platform</dt>
          <dd class="platform-list">${renderPlatformChips(item.platforms)}</dd>
        </div>
        <div class="detail-meta-item">
          <dt>Versi</dt>
          <dd>${escapeHtml(item.version)}</dd>
        </div>
        <div class="detail-meta-item">
          <dt>Ukuran Berkas</dt>
          <dd>${escapeHtml(item.sizeLabel || 'Tidak ada berkas unduhan')}</dd>
        </div>
        <div class="detail-meta-item">
          <dt>Sumber Proyek</dt>
          <dd>${escapeHtml(item.sourceFolder || (item.isUserUpload ? 'Unggahan Semesta Store' : 'Semesta Project'))}</dd>
        </div>
      </dl>
      ${noteHtml}
      <div class="detail-actions">
        ${actions.join('')}
        <button type="button" class="btn btn-ghost" data-close-modal="detail-modal">Tutup</button>
      </div>
    `;

    openModal(els.detailModal, '[data-close-modal="detail-modal"]');
  }

  function openPlayer(id) {
    const item = state.items.find((x) => x.id === id && x.playUrl);
    if (!item) return;

    els.playerTitle.textContent = item.name;
    els.playerDev.textContent = `oleh ${item.developer}`;
    els.playerControlsText.textContent = item.controls || 'Gunakan mouse, sentuhan, atau keyboard untuk bermain.';
    els.playerNewtab.href = item.playUrl;
    els.gameIframe.title = `Game browser ${item.name}`;
    els.gameIframe.src = item.playUrl;

    openModal(els.playerModal, '#player-reload');
  }

  async function deleteUploadedGame(id) {
    const item = state.items.find((x) => x.id === id);
    if (!item || !item.isUserUpload) return;
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Gagal menghapus game.');
      }
      closeModal('detail-modal');
      await fetchCatalog();
    } catch (err) {
      state.error = err.message;
      render();
    }
  }

  async function fetchCatalog() {
    state.loading = true;
    state.error = null;
    render();
    try {
      let res = await fetch('/api/catalog', { cache: 'no-store' }).catch(() => null);
      if (!res || !res.ok) {
        res = await fetch('./catalog.json', { cache: 'no-store' });
      }
      if (!res.ok) {
        throw new Error(`Server merespons dengan status ${res.status}.`);
      }
      const data = await res.json();
      state.items = Array.isArray(data.items) ? data.items : [];
      state.loading = false;
      render();
    } catch (err) {
      state.loading = false;
      state.error = err.message || 'Gagal memuat katalog aplikasi.';
      render();
    }
  }

  function setFilter(nextFilter) {
    state.filter = nextFilter;
    els.filterTabs.forEach((btn) => {
      const active = btn.dataset.filter === nextFilter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    render();
  }

  function resetFilters() {
    state.query = '';
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    setFilter('all');
  }

  // Event bindings
  els.themeToggle.addEventListener('click', toggleTheme);
  els.mobileMenuOpen.addEventListener('click', openMobileDrawer);
  els.mobileMenuClose.addEventListener('click', closeMobileDrawer);
  els.mobileDrawerBackdrop.addEventListener('click', closeMobileDrawer);

  document.querySelectorAll('[data-close-drawer]').forEach((el) => {
    el.addEventListener('click', closeMobileDrawer);
  });

  els.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    state.query = els.searchInput.value;
    render();
  });

  els.searchInput.addEventListener('input', () => {
    state.query = els.searchInput.value;
    els.searchClear.hidden = state.query.length === 0;
    render();
  });

  els.searchClear.addEventListener('click', () => {
    state.query = '';
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    els.searchInput.focus();
    render();
  });

  els.filterTabs.forEach((btn) => {
    btn.addEventListener('click', () => setFilter(btn.dataset.filter || 'all'));
  });

  els.sortSelect.addEventListener('change', () => {
    state.sort = els.sortSelect.value;
    render();
  });

  document.querySelectorAll('[data-retry-catalog]').forEach((btn) => {
    btn.addEventListener('click', fetchCatalog);
  });

  document.querySelectorAll('[data-reset-filters]').forEach((btn) => {
    btn.addEventListener('click', resetFilters);
  });

  // Delegated clicks for cards and modal triggers
  document.addEventListener('click', (e) => {
    const closeTrigger = e.target.closest('[data-close-modal]');
    if (closeTrigger) {
      closeModal(closeTrigger.dataset.closeModal);
      return;
    }

    const playBtn = e.target.closest('[data-play-id]');
    if (playBtn) {
      openPlayer(playBtn.dataset.playId);
      return;
    }

    const playFromDetail = e.target.closest('[data-play-from-detail]');
    if (playFromDetail) {
      const id = playFromDetail.dataset.playFromDetail;
      closeModal('detail-modal');
      openPlayer(id);
      return;
    }

    const detailBtn = e.target.closest('[data-detail-id]');
    if (detailBtn) {
      openDetail(detailBtn.dataset.detailId);
      return;
    }

    const delBtn = e.target.closest('[data-delete-game]');
    if (delBtn) {
      deleteUploadedGame(delBtn.dataset.deleteGame);
    }
  });

  // Player controls
  els.playerReload.addEventListener('click', () => {
    const src = els.gameIframe.src;
    if (src && src !== 'about:blank') {
      els.gameIframe.src = src;
    }
  });

  els.playerTheater.addEventListener('click', () => {
    const active = els.playerDialog.classList.toggle('is-theater');
    els.playerTheater.setAttribute('aria-pressed', String(active));
  });

  let _allowExitFullscreen = false;

  els.playerFullscreen.addEventListener('click', () => {
    const reqFs = els.playerStage.requestFullscreen || els.playerStage.webkitRequestFullscreen;
    if (!document.fullscreenElement && reqFs) {
      Promise.resolve(reqFs.call(els.playerStage)).then(() => {
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
        if (navigator.keyboard && navigator.keyboard.lock) {
          navigator.keyboard.lock(['Escape']).catch(() => {});
        }
      }).catch(() => {});
    }
  });

  // Only exit fullscreen when triggered by the in-game Main Menu "KELUAR" button
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'chibi-shooter-exit') {
      _allowExitFullscreen = true;
      if (navigator.keyboard && navigator.keyboard.unlock) {
        try { navigator.keyboard.unlock(); } catch {}
      }
      if (screen.orientation && screen.orientation.unlock) {
        try { screen.orientation.unlock(); } catch {}
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      closeModal('player-modal');
      setTimeout(() => { _allowExitFullscreen = false; }, 400);
    }
  });

  // Keyboard Escape handling (never close active game player modal via Escape)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!els.mobileDrawer.hidden) {
      closeMobileDrawer();
      return;
    }
    if (state.activeModalId && state.activeModalId !== 'player-modal') {
      closeModal(state.activeModalId);
    }
  });

  syncThemeUI();
  fetchCatalog();
})();
