const PddTheme = (() => {
  const STORAGE_KEY = 'pdd_theme_v1';
  const THEMES = [
    { id: 'cobalt', label: 'Кобальт', swatch: '#3b82f6', meta: '#0b101b' },
    { id: 'daylight', label: 'Светлая', swatch: '#2563eb', meta: '#f3f6fc' },
    { id: 'emerald', label: 'Изумруд', swatch: '#10b981', meta: '#081310' },
    { id: 'amber', label: 'Янтарь', swatch: '#f59e0b', meta: '#14100a' },
    { id: 'violet', label: 'Аметист', swatch: '#8b5cf6', meta: '#100c1c' }
  ];

  let current = 'cobalt';

  function getSaved() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (THEMES.some(t => t.id === saved)) return saved;
    } catch (_) {}
    return 'cobalt';
  }

  function apply(id, save = true) {
    const theme = THEMES.find(t => t.id === id) || THEMES[0];
    current = theme.id;
    document.documentElement.setAttribute('data-theme', theme.id);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme.meta);
    if (save) {
      try { localStorage.setItem(STORAGE_KEY, theme.id); } catch (_) {}
    }
    syncUI();
  }

  // Мгновенно ставим тему ещё до отрисовки body (без мигания экрана)
  apply(getSaved(), false);

  function syncUI() {
    document.querySelectorAll('[data-theme-pick]').forEach(btn => {
      const active = btn.getAttribute('data-theme-pick') === current;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const activeTheme = THEMES.find(t => t.id === current) || THEMES[0];
    const dot = document.getElementById('themeCurrentDot');
    if (dot) dot.style.background = activeTheme.swatch;
  }

  function toggleMenu(force) {
    const pop = document.getElementById('themePopover');
    if (!pop) return;
    const show = typeof force === 'boolean' ? force : pop.classList.contains('hidden');
    pop.classList.toggle('hidden', !show);
    const trigger = document.getElementById('btnTheme');
    if (trigger) trigger.setAttribute('aria-expanded', show ? 'true' : 'false');
  }

  function isFullscreen() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement
    );
  }

  function updateFullscreenBtn() {
    const btn = document.getElementById('btnFullscreen');
    if (!btn) return;
    const fs = isFullscreen();
    btn.classList.toggle('active', fs);
    btn.setAttribute('aria-pressed', fs ? 'true' : 'false');
    btn.title = fs ? 'Выйти из полноэкранного режима' : 'На весь экран';
    btn.innerHTML = fs
      ? '<span class="pill-ico">🗗</span><span class="fs-label">Свернуть</span>'
      : '<span class="pill-ico">⛶</span><span class="fs-label">Весь экран</span>';
  }

  async function toggleFullscreen() {
    const docEl = document.documentElement;
    try {
      if (!isFullscreen()) {
        if (docEl.requestFullscreen) await docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      }
    } catch (_) {
      document.body.classList.toggle('pseudo-fullscreen');
      const btn = document.getElementById('btnFullscreen');
      if (btn) btn.classList.toggle('active', document.body.classList.contains('pseudo-fullscreen'));
    }
    updateFullscreenBtn();
  }

  function injectSubpageControls() {
    if (document.getElementById('themePopover')) return;
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;
    topbar.classList.add('topbar-subpage');

    const cta = topbar.querySelector('.btn-primary');
    const controls = document.createElement('div');
    controls.className = 'action-pills subpage-pills';
    controls.innerHTML =
      `<div class="theme-picker-wrap">` +
      `  <button id="btnTheme" type="button" class="icon-btn theme-btn" onclick="PddTheme.toggleMenu()" aria-label="Цветовая схема" aria-expanded="false" title="Цветовая схема"><span class="pill-ico">🎨</span><span id="themeCurrentDot" class="theme-dot"></span></button>` +
      `  <div id="themePopover" class="theme-popover hidden" role="menu" aria-label="Выбор цветовой схемы"></div>` +
      `</div>` +
      `<button id="btnFullscreen" type="button" class="icon-btn fs-btn" onclick="PddTheme.toggleFullscreen()" aria-label="На весь экран" title="На весь экран"><span class="pill-ico">⛶</span><span class="fs-label">Весь экран</span></button>`;

    if (cta) {
      cta.classList.add('subpage-cta');
      topbar.insertBefore(controls, cta);
    } else {
      topbar.appendChild(controls);
    }
  }

  function attachRipple() {
    document.addEventListener('pointerdown', e => {
      const target = e.target.closest('.mode-card, .ticket-btn, .topic-btn, .ans-btn, .btn-primary, .btn-ghost, .cat-btn, .icon-btn, .install-btn');
      if (!target || target.disabled) return;
      if (navigator.vibrate && e.pointerType === 'touch') {
        try { navigator.vibrate(8); } catch (_) {}
      }
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 1.35;
      const ripple = document.createElement('span');
      ripple.className = 'md-ripple';
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
      target.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    }, { passive: true });
  }

  function init() {
    injectSubpageControls();
    const pop = document.getElementById('themePopover');
    if (pop) {
      pop.innerHTML = THEMES.map(t =>
        `<button type="button" class="theme-option${t.id === current ? ' active' : ''}" data-theme-pick="${t.id}" aria-pressed="${t.id === current}">` +
        `<span class="theme-swatch" style="background:${t.swatch}"></span>` +
        `<span>${t.label}</span>` +
        `</button>`
      ).join('');
      pop.addEventListener('click', e => {
        const btn = e.target.closest('[data-theme-pick]');
        if (!btn) return;
        apply(btn.getAttribute('data-theme-pick'));
        toggleMenu(false);
      });
    }
    syncUI();
    document.addEventListener('click', e => {
      if (!e.target.closest('.theme-picker-wrap')) toggleMenu(false);
    });
    window.addEventListener('pageshow', () => { apply(getSaved(), false); toggleMenu(false); updateFullscreenBtn(); });
    document.addEventListener('fullscreenchange', updateFullscreenBtn);
    document.addEventListener('webkitfullscreenchange', updateFullscreenBtn);
    updateFullscreenBtn();
    attachRipple();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return { apply, toggleMenu, toggleFullscreen };
})();
