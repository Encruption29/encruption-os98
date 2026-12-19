(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const apps = Object.create(null);
  const openWindows = new Map();

  let layer = null;
  let taskbarWindows = null;
  let startBtn = null;
  let startMenu = null;
  let soundBtn = null;
  let shutdownEl = null;
  let restartBtn = null;
  let bootEl = null;
  let clockEl = null;

  let audioCtx = null;
  let soundOn = true;
  let activeId = null;
  let zCounter = 10;
  let openedCount = 0;
  let bootTimer = null;
  let bootHideTimer = null;

  function clamp(v, lo, hi) {
    return Math.min(Math.max(v, lo), hi);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function icon(symbol) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ic');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#i-' + symbol);
    svg.appendChild(use);
    return svg;
  }

  function storeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function storeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  function register(id, app) {
    apps[id] = app;
  }

  /* ---------- Suara UI (WebAudio, opsional) ---------- */

  function tone(freq, delay, duration, volume) {
    if (!soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        const p = audioCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      const t0 = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume || 0.035, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    } catch (e) {
      /* audio cuma pemanis, abaikan bila gagal */
    }
  }

  function sound(name) {
    if (name === 'open') {
      tone(587.33, 0, 0.07);
      tone(880, 0.07, 0.09);
    } else if (name === 'close') {
      tone(440, 0, 0.07);
      tone(329.63, 0.07, 0.1);
    } else if (name === 'click') {
      tone(659.25, 0, 0.06);
    }
  }

  function paintSound() {
    if (!soundBtn) return;
    const use = soundBtn.querySelector('use');
    if (use) use.setAttribute('href', soundOn ? '#i-speaker' : '#i-speaker-mute');
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.setAttribute('aria-label', soundOn ? 'Matikan suara UI' : 'Nyalakan suara UI');
    soundBtn.title = soundOn ? 'Suara UI: aktif' : 'Suara UI: mati';
  }

  function initSound() {
    const saved = storeGet('encruption-os98-sound');
    soundOn = saved === null ? true : saved === '1';
    paintSound();
    soundBtn.addEventListener('click', () => {
      soundOn = !soundOn;
      storeSet('encruption-os98-sound', soundOn ? '1' : '0');
      paintSound();
      if (soundOn) sound('click');
    });
  }

  /* ---------- Manajemen jendela ---------- */

  function focusContent(st) {
    if (!st || st.minimized) return;
    if (typeof st.focus === 'function') st.focus();
    else st.el.focus({ preventScroll: true });
  }

  function syncActiveClasses() {
    for (const st of openWindows.values()) {
      st.el.classList.toggle('is-active', st.id === activeId);
    }
  }

  function syncTaskButtons() {
    for (const st of openWindows.values()) {
      const isActive = st.id === activeId && !st.minimized;
      st.taskBtn.classList.toggle('is-active', isActive);
      st.taskBtn.classList.toggle('is-minimized', st.minimized);
      let desc;
      if (st.minimized) desc = 'diminimalkan, tekan untuk menampilkan';
      else if (isActive) desc = 'aktif, tekan untuk mengecilkan';
      else desc = 'tidak aktif, tekan untuk fokus';
      st.taskBtn.setAttribute('aria-label', st.app.title + ' — ' + desc);
      st.taskBtn.title = isActive
        ? 'Kecilkan ' + st.app.title
        : st.minimized
          ? 'Tampilkan ' + st.app.title
          : 'Fokuskan ' + st.app.title;
    }
  }

  function focusWindow(st) {
    if (!st || st.minimized) return;
    activeId = st.id;
    st.el.style.zIndex = String(++zCounter);
    syncActiveClasses();
    syncTaskButtons();
  }

  function topVisibleWindow() {
    const visible = [];
    for (const st of openWindows.values()) {
      if (!st.minimized) visible.push(st);
    }
    visible.sort((a, b) => (Number(b.el.style.zIndex) || 0) - (Number(a.el.style.zIndex) || 0));
    return visible[0] || null;
  }

  function openApp(id) {
    const app = apps[id];
    if (!app) return false;

    const existing = openWindows.get(id);
    if (existing) {
      if (existing.minimized) restoreWindow(existing);
      else {
        focusWindow(existing);
        focusContent(existing);
      }
      return true;
    }

    const tpl = document.getElementById('tpl-window');
    const win = tpl.content.firstElementChild.cloneNode(true);
    win.dataset.app = id;
    win.style.width = app.width + 'px';
    win.style.height = app.height + 'px';

    const titleEl = win.querySelector('.titlebar-title');
    titleEl.textContent = app.title;
    titleEl.id = 'win-title-' + id;
    win.setAttribute('aria-labelledby', titleEl.id);
    win.querySelector('.titlebar-icon use').setAttribute('href', '#i-' + app.icon);

    layer.appendChild(win);

    const st = {
      id,
      app,
      el: win,
      body: win.querySelector('.window-body'),
      taskBtn: null,
      minimized: false,
      maximized: false,
      bounds: null,
      focus: null,
      destroy: null,
    };
    openWindows.set(id, st);

    /* posisi cascade di dalam desktop */
    const lw = layer.clientWidth;
    const lh = layer.clientHeight;
    const w = win.offsetWidth;
    const h = win.offsetHeight;
    const step = openedCount % 6;
    openedCount++;
    win.style.left = clamp(44 + step * 26, 4, Math.max(4, lw - w - 4)) + 'px';
    win.style.top = clamp(22 + step * 22, 4, Math.max(4, lh - h - 4)) + 'px';

    /* tombol taskbar */
    const taskBtn = el('button', 'task-btn');
    taskBtn.type = 'button';
    taskBtn.appendChild(icon(app.icon));
    taskBtn.appendChild(el('span', '', app.title));
    taskBtn.addEventListener('click', () => {
      if (st.minimized) restoreWindow(st);
      else if (activeId === id) minimizeWindow(st);
      else {
        focusWindow(st);
        focusContent(st);
      }
    });
    taskbarWindows.appendChild(taskBtn);
    st.taskBtn = taskBtn;

    win.addEventListener('pointerdown', () => focusWindow(st), true);

    win.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'min') minimizeWindow(st);
      else if (act === 'max') toggleMaximize(st);
      else if (act === 'close') closeWindow(id);
    });

    const titlebar = win.querySelector('.titlebar');
    titlebar.addEventListener('pointerdown', (e) => startDrag(st, e));

    const api = { open: openApp, close: () => closeWindow(id) };
    const handle = app.mount(st.body, api) || {};
    st.focus = typeof handle.focus === 'function' ? handle.focus : null;
    st.destroy = typeof handle.destroy === 'function' ? handle.destroy : null;

    focusWindow(st);
    focusContent(st);
    sound('open');
    return true;
  }

  function startDrag(st, e) {
    if (e.target.closest('.win-btn')) return;
    if (typeof e.button === 'number' && e.button !== 0) return;

    /* double-click titlebar = maximize/restore (manual, karena pointer capture) */
    const now = Date.now();
    const last = st.lastTitleDown;
    if (last && now - last.t < 350 && Math.abs(e.clientX - last.x) < 6 && Math.abs(e.clientY - last.y) < 6) {
      st.lastTitleDown = null;
      toggleMaximize(st);
      return;
    }
    st.lastTitleDown = { t: now, x: e.clientX, y: e.clientY };

    if (st.maximized) return;

    const win = st.el;
    const titlebar = win.querySelector('.titlebar');
    const layerRect = layer.getBoundingClientRect();
    const winRect = win.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = winRect.left - layerRect.left;
    const startTop = winRect.top - layerRect.top;

    try {
      titlebar.setPointerCapture(e.pointerId);
    } catch (err) {
      /* pointer capture opsional */
    }
    win.classList.add('is-dragging');
    e.preventDefault();

    const onMove = (ev) => {
      const lw = layer.clientWidth;
      const lh = layer.clientHeight;
      const maxLeft = Math.max(0, lw - win.offsetWidth);
      const maxTop = Math.max(0, lh - win.offsetHeight);
      const nl = clamp(startLeft + ev.clientX - startX, 0, maxLeft);
      const nt = clamp(startTop + ev.clientY - startY, 0, maxTop);
      win.style.left = Math.round(nl) + 'px';
      win.style.top = Math.round(nt) + 'px';
    };

    const onUp = () => {
      win.classList.remove('is-dragging');
      titlebar.removeEventListener('pointermove', onMove);
      titlebar.removeEventListener('pointerup', onUp);
      titlebar.removeEventListener('pointercancel', onUp);
      try {
        titlebar.releasePointerCapture(e.pointerId);
      } catch (err) {
        /* abaikan */
      }
    };

    titlebar.addEventListener('pointermove', onMove);
    titlebar.addEventListener('pointerup', onUp);
    titlebar.addEventListener('pointercancel', onUp);
  }

  function minimizeWindow(st) {
    if (st.minimized) return;
    st.minimized = true;
    st.el.classList.add('is-minimized');
    if (activeId === st.id) {
      activeId = null;
      syncActiveClasses();
      const next = topVisibleWindow();
      if (next) focusWindow(next);
      else syncTaskButtons();
    }
    syncTaskButtons();
    st.taskBtn.focus({ preventScroll: true });
  }

  function restoreWindow(st) {
    if (!st.minimized) return;
    st.minimized = false;
    st.el.classList.remove('is-minimized');
    focusWindow(st);
    focusContent(st);
  }

  function toggleMaximize(st) {
    const btn = st.el.querySelector('[data-act="max"]');
    const use = btn ? btn.querySelector('use') : null;
    if (st.maximized) {
      st.maximized = false;
      st.el.classList.remove('is-max');
      if (st.bounds) {
        st.el.style.left = st.bounds.left;
        st.el.style.top = st.bounds.top;
        st.el.style.width = st.bounds.width;
        st.el.style.height = st.bounds.height;
      }
    } else {
      st.bounds = {
        left: st.el.style.left,
        top: st.el.style.top,
        width: st.el.style.width,
        height: st.el.style.height,
      };
      st.maximized = true;
      st.el.classList.add('is-max');
    }
    if (btn) {
      const label = st.maximized ? 'Pulihkan jendela' : 'Perbesar jendela';
      btn.setAttribute('aria-label', label);
      btn.title = st.maximized ? 'Pulihkan' : 'Perbesar';
      if (use) use.setAttribute('href', st.maximized ? '#i-restore' : '#i-max');
    }
  }

  function closeWindow(id, opts) {
    const options = opts || {};
    const st = openWindows.get(id);
    if (!st) return;

    if (typeof st.destroy === 'function') {
      try {
        st.destroy();
      } catch (e) {
        /* abaikan */
      }
    }
    st.el.remove();
    st.taskBtn.remove();
    openWindows.delete(id);

    if (activeId === id) {
      activeId = null;
      const next = options.noFocus ? null : topVisibleWindow();
      if (next) {
        focusWindow(next);
        if (!options.noFocus && !options.silent) focusContent(next);
      } else {
        syncActiveClasses();
        syncTaskButtons();
        if (!options.noFocus) startBtn.focus({ preventScroll: true });
      }
    } else if (!options.noFocus) {
      syncTaskButtons();
    }
    if (!options.silent) sound('close');
  }

  /* ---------- Start menu, boot, shutdown ---------- */

  function menuItems() {
    return Array.from(startMenu.querySelectorAll('.start-item'));
  }

  function openStartMenu() {
    startMenu.hidden = false;
    startBtn.setAttribute('aria-expanded', 'true');
    const items = menuItems();
    if (items[0]) items[0].focus();
  }

  function closeStartMenu(refocus) {
    if (startMenu.hidden) return;
    startMenu.hidden = true;
    startBtn.setAttribute('aria-expanded', 'false');
    if (refocus) startBtn.focus();
  }

  function hideBoot() {
    if (!bootEl || bootEl.hidden || bootEl.classList.contains('is-done')) return;
    window.clearTimeout(bootTimer);
    bootEl.classList.add('is-done');
    bootEl.setAttribute('aria-hidden', 'true');
    window.clearTimeout(bootHideTimer);
    bootHideTimer = window.setTimeout(() => {
      bootEl.hidden = true;
    }, 420);
  }

  function showBoot() {
    window.clearTimeout(bootTimer);
    window.clearTimeout(bootHideTimer);
    bootEl.hidden = false;
    bootEl.classList.remove('is-done');
    bootEl.removeAttribute('aria-hidden');
    bootTimer = window.setTimeout(hideBoot, 1500);
  }

  function openShutdown() {
    shutdownEl.hidden = false;
    restartBtn.focus();
    sound('close');
  }

  function reboot() {
    for (const st of Array.from(openWindows.values())) {
      closeWindow(st.id, { silent: true, noFocus: true });
    }
    openedCount = 0;
    activeId = null;
    syncActiveClasses();
    syncTaskButtons();
    showBoot();
  }

  /* ---------- Jam ---------- */

  function updateClock() {
    if (!clockEl) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockEl.textContent = hh + ':' + mm;
    let dateText;
    try {
      dateText = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch (e) {
      dateText = now.toDateString();
    }
    clockEl.title = dateText + ' · ' + hh + ':' + mm;
  }

  /* ---------- Inisialisasi ---------- */

  function init() {
    layer = document.getElementById('windows-layer');
    taskbarWindows = document.getElementById('taskbar-windows');
    startBtn = document.getElementById('start-btn');
    startMenu = document.getElementById('start-menu');
    soundBtn = document.getElementById('sound-btn');
    shutdownEl = document.getElementById('shutdown');
    restartBtn = document.getElementById('restart-btn');
    bootEl = document.getElementById('boot');
    clockEl = document.getElementById('clock');

    initSound();
    updateClock();
    window.setInterval(updateClock, 1000);

    /* ikon desktop */
    document.querySelectorAll('.desktop-icon').forEach((btn) => {
      btn.addEventListener('click', () => openApp(btn.dataset.open));
    });

    /* start menu */
    startBtn.addEventListener('click', () => {
      if (startMenu.hidden) openStartMenu();
      else closeStartMenu(false);
    });
    startBtn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && startMenu.hidden) {
        e.preventDefault();
        openStartMenu();
      }
    });

    startMenu.addEventListener('keydown', (e) => {
      const items = menuItems();
      if (!items.length) return;
      const idx = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1 + items.length) % items.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (e.key === 'Tab') {
        closeStartMenu(false);
      }
    });

    for (const item of menuItems()) {
      const target = item.dataset.open;
      if (target) {
        item.addEventListener('click', () => {
          closeStartMenu(false);
          openApp(target);
        });
      }
    }

    const shutdownBtn = document.getElementById('shutdown-btn');
    shutdownBtn.addEventListener('click', () => {
      closeStartMenu(false);
      openShutdown();
    });

    restartBtn.addEventListener('click', () => {
      shutdownEl.hidden = true;
      reboot();
    });

    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!startMenu || startMenu.hidden) return;
        if (e.target.closest('#start-menu') || e.target.closest('#start-btn')) return;
        closeStartMenu(false);
      },
      true
    );

    document.addEventListener('keydown', (e) => {
      if (!shutdownEl.hidden) {
        if (e.key === 'Tab') {
          e.preventDefault();
          restartBtn.focus();
        }
        return;
      }
      if (bootEl && !bootEl.hidden && !bootEl.classList.contains('is-done')) {
        hideBoot();
        return;
      }
      if (e.key === 'Escape' && startMenu && !startMenu.hidden) {
        closeStartMenu(true);
      }
    });

    bootEl.addEventListener('pointerdown', hideBoot);

    window.addEventListener('resize', () => {
      if (!layer) return;
      const lw = layer.clientWidth;
      const lh = layer.clientHeight;
      for (const st of openWindows.values()) {
        if (st.minimized || st.maximized) continue;
        const w = st.el.offsetWidth;
        const h = st.el.offsetHeight;
        const l = parseFloat(st.el.style.left) || 0;
        const t = parseFloat(st.el.style.top) || 0;
        st.el.style.left = clamp(l, 4, Math.max(4, lw - w - 4)) + 'px';
        st.el.style.top = clamp(t, 4, Math.max(4, lh - h - 4)) + 'px';
      }
    });

    showBoot();
  }

  window.OS98 = {
    register,
    open: openApp,
    init,
    el,
    icon,
    storeGet,
    storeSet,
    getApp: (id) => apps[id] || null,
    sound,
  };
})();
