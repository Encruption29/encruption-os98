(() => {
  'use strict';

  const { el, icon, register } = window.OS98;
  const SIZE = 9;
  const MINES = 10;

  register('mines', {
    title: 'Minesweeper',
    icon: 'mines',
    width: 296,
    height: 476,

    mount(body) {
      const root = el('div', 'mines');
      const top = el('div', 'mines-top');

      const minesLcd = el('div', 'mines-lcd', '010');
      minesLcd.setAttribute('aria-hidden', 'true');
      minesLcd.title = 'Sisa ranjau';

      const face = el('button', 'mines-face', '🙂');
      face.type = 'button';
      face.setAttribute('aria-label', 'Mulai ulang permainan');
      face.title = 'Mulai ulang';

      const timerLcd = el('div', 'mines-lcd', '000');
      timerLcd.setAttribute('aria-hidden', 'true');
      timerLcd.title = 'Waktu';

      top.append(minesLcd, face, timerLcd);

      const board = el('div', 'mines-board');
      board.setAttribute('role', 'group');
      board.setAttribute('aria-label', 'Papan Minesweeper 9 kali 9');

      const modeBtn = el('button', 'btn98 mines-mode', 'Mode bendera: mati');
      modeBtn.type = 'button';
      modeBtn.setAttribute('aria-pressed', 'false');

      const help = el('p', 'mines-help', 'Klik kanan / F untuk menandai');
      const status = el('p', 'mines-status', '');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');

      root.append(top, board, modeBtn, help, status);
      body.appendChild(root);

      const cellBtns = [];
      const cells = [];

      let state = 'playing';
      let started = false;
      let flagMode = false;
      let elapsed = 0;
      let timerId = null;
      let hitIndex = -1;

      for (let i = 0; i < SIZE * SIZE; i++) {
        const btn = el('button', 'mine-cell');
        btn.type = 'button';
        btn.dataset.index = String(i);
        btn.tabIndex = i === 0 ? 0 : -1;
        board.appendChild(btn);
        cellBtns.push(btn);
        cells.push({ mine: false, revealed: false, flagged: false, adj: 0 });
      }

      function neighbors(i) {
        const r = Math.floor(i / SIZE);
        const c = i % SIZE;
        const out = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) out.push(nr * SIZE + nc);
          }
        }
        return out;
      }

      function pad3(n) {
        if (n < 0) return '-' + String(Math.min(99, Math.abs(n))).padStart(2, '0');
        return String(Math.min(999, n)).padStart(3, '0');
      }

      function countFlags() {
        let total = 0;
        for (const c of cells) if (c.flagged) total++;
        return total;
      }

      function updateCounter() {
        minesLcd.textContent = pad3(MINES - countFlags());
      }

      function placeMines(safe) {
        const forbidden = new Set([safe].concat(neighbors(safe)));
        const pool = [];
        for (let i = 0; i < cells.length; i++) {
          if (!forbidden.has(i)) pool.push(i);
        }
        for (let n = 0; n < MINES; n++) {
          const j = n + Math.floor(Math.random() * (pool.length - n));
          const tmp = pool[n];
          pool[n] = pool[j];
          pool[j] = tmp;
          cells[pool[n]].mine = true;
        }
        for (let i = 0; i < cells.length; i++) {
          if (!cells[i].mine) {
            cells[i].adj = neighbors(i).filter((k) => cells[k].mine).length;
          }
        }
      }

      function startTimer() {
        if (timerId) return;
        timerId = window.setInterval(() => {
          elapsed++;
          timerLcd.textContent = String(Math.min(999, elapsed)).padStart(3, '0');
        }, 1000);
      }

      function stopTimer() {
        if (timerId) window.clearInterval(timerId);
        timerId = null;
      }

      function renderCell(i) {
        const c = cells[i];
        const btn = cellBtns[i];
        const base = 'Baris ' + (Math.floor(i / SIZE) + 1) + ' kolom ' + ((i % SIZE) + 1);

        btn.className = 'mine-cell';
        btn.textContent = '';
        let label = base + ', tertutup';

        if (state === 'lost') {
          if (c.mine && !c.flagged) {
            btn.classList.add('is-open', 'is-mine');
            if (i === hitIndex) btn.classList.add('is-hit');
            btn.appendChild(icon('mines'));
            label = base + ', ranjau';
          } else if (!c.mine && c.flagged) {
            btn.classList.add('is-open', 'is-wrong');
            btn.textContent = '✕';
            label = base + ', bendera salah';
          } else if (c.mine && c.flagged) {
            btn.classList.add('is-flag');
            btn.textContent = '⚑';
            label = base + ', ranjau ditandai';
          } else if (c.revealed) {
            btn.classList.add('is-open');
            if (c.adj > 0) {
              btn.classList.add('n' + c.adj);
              btn.textContent = String(c.adj);
              label = base + ', terbuka, ' + c.adj + ' ranjau di sekitar';
            } else {
              label = base + ', terbuka, kosong';
            }
          }
        } else if (c.revealed) {
          btn.classList.add('is-open');
          if (c.adj > 0) {
            btn.classList.add('n' + c.adj);
            btn.textContent = String(c.adj);
            label = base + ', terbuka, ' + c.adj + ' ranjau di sekitar';
          } else {
            label = base + ', terbuka, kosong';
          }
        } else if (c.flagged) {
          btn.classList.add('is-flag');
          btn.textContent = '⚑';
          label = base + ', tertutup, ditandai bendera';
        }

        btn.setAttribute('aria-label', label);
      }

      function renderAll() {
        updateCounter();
        for (let i = 0; i < cells.length; i++) renderCell(i);
      }

      function setFlagMode(on) {
        flagMode = on;
        modeBtn.setAttribute('aria-pressed', String(on));
        modeBtn.textContent = on ? 'Mode bendera: nyala' : 'Mode bendera: mati';
        status.textContent = on
          ? 'Mode bendera nyala. Klik sel untuk menandai.'
          : 'Mode bendera mati. Klik sel untuk membuka.';
      }

      function setRoving(index) {
        cellBtns.forEach((btn, i) => {
          btn.tabIndex = i === index ? 0 : -1;
        });
      }

      function reset() {
        stopTimer();
        state = 'playing';
        started = false;
        flagMode = false;
        elapsed = 0;
        hitIndex = -1;
        timerLcd.textContent = '000';
        modeBtn.setAttribute('aria-pressed', 'false');
        modeBtn.textContent = 'Mode bendera: mati';
        face.textContent = '🙂';
        for (const c of cells) {
          c.mine = false;
          c.revealed = false;
          c.flagged = false;
          c.adj = 0;
        }
        setRoving(0);
        renderAll();
        status.textContent = 'Selamat bermain! Sisa ranjau: 10.';
      }

      function checkWin() {
        const allSafeOpen = cells.every((c) => c.mine || c.revealed);
        if (!allSafeOpen) return;
        state = 'won';
        stopTimer();
        for (const c of cells) {
          if (c.mine) c.flagged = true;
        }
        face.textContent = '😎';
        renderAll();
        status.textContent = 'Kamu menang! Waktu: ' + elapsed + ' detik.';
      }

      function lose(i) {
        state = 'lost';
        hitIndex = i;
        stopTimer();
        face.textContent = '😵';
        renderAll();
        status.textContent =
          'Boom! Kamu kena ranjau setelah ' + elapsed + ' detik. Klik wajah untuk mengulang.';
      }

      function reveal(i) {
        if (state !== 'playing') return;
        const cell = cells[i];
        if (!cell || cell.revealed || cell.flagged) return;

        if (!started) {
          started = true;
          placeMines(i);
          startTimer();
        }
        if (cell.mine) {
          lose(i);
          return;
        }

        const stack = [i];
        while (stack.length) {
          const k = stack.pop();
          const c = cells[k];
          if (c.revealed || c.flagged || c.mine) continue;
          c.revealed = true;
          if (c.adj === 0) {
            for (const n of neighbors(k)) {
              const nc = cells[n];
              if (!nc.revealed && !nc.flagged && !nc.mine) stack.push(n);
            }
          }
        }

        renderAll();
        checkWin();
      }

      function toggleFlag(i) {
        if (state !== 'playing') return;
        const c = cells[i];
        if (!c || c.revealed) return;
        c.flagged = !c.flagged;
        updateCounter();
        renderCell(i);
        const flags = countFlags();
        status.textContent = 'Bendera: ' + flags + '. Sisa ranjau: ' + (MINES - flags) + '.';
      }

      face.addEventListener('click', reset);
      modeBtn.addEventListener('click', () => setFlagMode(!flagMode));

      board.addEventListener('click', (e) => {
        const btn = e.target.closest('.mine-cell');
        if (!btn) return;
        const i = Number(btn.dataset.index);
        if (flagMode) toggleFlag(i);
        else reveal(i);
      });

      board.addEventListener('contextmenu', (e) => {
        const btn = e.target.closest('.mine-cell');
        if (!btn) return;
        e.preventDefault();
        toggleFlag(Number(btn.dataset.index));
      });

      board.addEventListener('focusin', (e) => {
        const btn = e.target.closest('.mine-cell');
        if (!btn) return;
        setRoving(Number(btn.dataset.index));
      });

      board.addEventListener('keydown', (e) => {
        const btn = e.target.closest('.mine-cell');
        if (!btn) return;
        const idx = Number(btn.dataset.index);
        const r = Math.floor(idx / SIZE);
        const c = idx % SIZE;
        let nr = r;
        let nc = c;
        let handled = true;

        switch (e.key) {
          case 'ArrowLeft':
            nc = Math.max(0, c - 1);
            break;
          case 'ArrowRight':
            nc = Math.min(SIZE - 1, c + 1);
            break;
          case 'ArrowUp':
            nr = Math.max(0, r - 1);
            break;
          case 'ArrowDown':
            nr = Math.min(SIZE - 1, r + 1);
            break;
          case 'Home':
            nc = 0;
            break;
          case 'End':
            nc = SIZE - 1;
            break;
          case 'f':
          case 'F':
            e.preventDefault();
            toggleFlag(idx);
            return;
          default:
            handled = false;
        }

        if (!handled) return;
        e.preventDefault();
        cellBtns[nr * SIZE + nc].focus();
      });

      reset();

      return {
        destroy() {
          stopTimer();
        },
      };
    },
  });
})();
