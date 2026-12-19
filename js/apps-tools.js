(() => {
  'use strict';

  const { el, register, storeGet, storeSet } = window.OS98;

  register('notepad', {
    title: 'Notepad',
    icon: 'notepad',
    width: 420,
    height: 340,

    mount(body) {
      const root = el('div', 'notepad');
      const ta = document.createElement('textarea');
      ta.setAttribute('aria-label', 'Isi catatan');
      ta.placeholder = 'Tulis apa saja di sini... (tersimpan otomatis di browser)';
      ta.spellcheck = false;

      const saved = storeGet('encruption-os98-notepad');
      ta.value = saved || '';

      const status = el('div', 'notepad-status');
      const count = el('span', '', '0 karakter');
      const savedTxt = el('span', '', 'Tersimpan otomatis');
      status.append(count, savedTxt);

      function updateCount() {
        count.textContent = ta.value.length + ' karakter';
      }

      ta.addEventListener('input', () => {
        updateCount();
        const ok = storeSet('encruption-os98-notepad', ta.value);
        savedTxt.textContent = ok ? 'Tersimpan otomatis' : 'Gagal menyimpan';
      });

      updateCount();
      root.append(ta, status);
      body.appendChild(root);

      return {
        focus() {
          ta.focus({ preventScroll: true });
        },
      };
    },
  });

  register('calc', {
    title: 'Kalkulator',
    icon: 'calc',
    width: 286,
    height: 408,

    mount(body) {
      const winEl = body.closest('.window');
      const root = el('div', 'calc');
      const display = el('div', 'calc-display', '0');
      display.setAttribute('aria-live', 'polite');
      display.setAttribute('aria-atomic', 'true');

      const keysEl = el('div', 'calc-keys');
      const keys = [
        { label: 'C', key: 'C', cls: 'is-fn', aria: 'C bersihkan' },
        { label: 'DEL', key: 'Backspace', cls: 'is-fn', aria: 'DEL hapus satu digit' },
        { label: '%', key: '%', cls: 'is-fn', aria: '% persen' },
        { label: '÷', key: '/', cls: 'is-op', aria: '÷ bagi' },
        { label: '7', key: '7' },
        { label: '8', key: '8' },
        { label: '9', key: '9' },
        { label: '×', key: '*', cls: 'is-op', aria: '× kali' },
        { label: '4', key: '4' },
        { label: '5', key: '5' },
        { label: '6', key: '6' },
        { label: '−', key: '-', cls: 'is-op', aria: '− kurang' },
        { label: '1', key: '1' },
        { label: '2', key: '2' },
        { label: '3', key: '3' },
        { label: '+', key: '+', cls: 'is-op', aria: '+ tambah' },
        { label: '0', key: '0', cls: 'is-zero' },
        { label: '.', key: '.' },
        { label: '=', key: '=', cls: 'is-eq', aria: '= sama dengan' },
      ];

      const opButtons = [];
      for (const k of keys) {
        const btn = el('button', 'calc-key' + (k.cls ? ' ' + k.cls : ''), k.label);
        btn.type = 'button';
        btn.dataset.key = k.key;
        if (k.aria) btn.setAttribute('aria-label', k.aria);
        keysEl.appendChild(btn);
        if (k.cls === 'is-op') opButtons.push({ key: k.key, btn });
      }

      root.append(display, keysEl);
      body.appendChild(root);

      const calc = { cur: '0', prev: null, op: null, waiting: false, error: false };

      function fmt(n) {
        if (!Number.isFinite(n)) return 'Error';
        if (Math.abs(n) >= 1e12) return n.toExponential(6).replace(/\.?0+e/, 'e');
        return String(Number(n.toPrecision(12)));
      }

      function compute(a, b, op) {
        switch (op) {
          case '+':
            return a + b;
          case '-':
            return a - b;
          case '*':
            return a * b;
          case '/':
            return a / b;
          default:
            return b;
        }
      }

      function updateOpHighlight() {
        for (const item of opButtons) {
          item.btn.classList.toggle(
            'is-active',
            !calc.error && calc.waiting && calc.op === item.key
          );
        }
      }

      function sync() {
        display.textContent = calc.error ? 'Error' : calc.cur;
        updateOpHighlight();
      }

      function resetCalc() {
        calc.cur = '0';
        calc.prev = null;
        calc.op = null;
        calc.waiting = false;
        calc.error = false;
        sync();
      }

      function fail() {
        calc.cur = '0';
        calc.prev = null;
        calc.op = null;
        calc.waiting = false;
        calc.error = true;
        sync();
      }

      function inputDigit(d) {
        if (calc.error) resetCalc();
        if (calc.waiting) {
          calc.cur = d;
          calc.waiting = false;
        } else if (calc.cur === '0') {
          calc.cur = d;
        } else if (calc.cur.replace(/[-.]/g, '').length < 12) {
          calc.cur += d;
        }
        sync();
      }

      function inputDecimal() {
        if (calc.error) resetCalc();
        if (calc.waiting) {
          calc.cur = '0.';
          calc.waiting = false;
        } else if (calc.cur.indexOf('.') === -1) {
          calc.cur += '.';
        }
        sync();
      }

      function percent() {
        if (calc.error) return;
        const n = parseFloat(calc.cur);
        if (Number.isFinite(n)) {
          calc.cur = fmt(n / 100);
          calc.waiting = false;
          sync();
        }
      }

      function backspace() {
        if (calc.error) {
          resetCalc();
          return;
        }
        if (calc.waiting) return;
        calc.cur = calc.cur.slice(0, -1);
        if (calc.cur === '' || calc.cur === '-') calc.cur = '0';
        sync();
      }

      function applyOp(nextOp) {
        if (calc.error) return;
        const cur = parseFloat(calc.cur);
        if (!Number.isFinite(cur)) return;

        if (calc.op !== null && calc.prev !== null && !calc.waiting) {
          const res = compute(calc.prev, cur, calc.op);
          if (!Number.isFinite(res)) {
            fail();
            return;
          }
          calc.cur = fmt(res);
          calc.prev = res;
        } else {
          calc.prev = cur;
        }
        calc.op = nextOp;
        calc.waiting = true;
        sync();
      }

      function equals() {
        if (calc.error) return;
        if (calc.op === null || calc.prev === null) return;
        const cur = parseFloat(calc.cur);
        const res = compute(calc.prev, cur, calc.op);
        calc.op = null;
        calc.prev = null;
        calc.waiting = true;
        if (!Number.isFinite(res)) {
          calc.error = true;
          calc.cur = '0';
        } else {
          calc.cur = fmt(res);
        }
        sync();
      }

      function press(key) {
        if (/^[0-9]$/.test(key)) inputDigit(key);
        else if (key === '.') inputDecimal();
        else if (key === '+' || key === '-' || key === '*' || key === '/') applyOp(key);
        else if (key === '%') percent();
        else if (key === 'Backspace') backspace();
        else if (key === 'C') resetCalc();
        else if (key === '=') equals();
      }

      root.addEventListener('click', (e) => {
        const btn = e.target.closest('.calc-key');
        if (!btn) return;
        press(btn.dataset.key);
        if (e.detail > 0) btn.blur();
      });

      function handleKey(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (!winEl.classList.contains('is-active')) return;
        const t = e.target;
        if (t && t !== document.body && !(t instanceof Element && winEl.contains(t))) return;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        if (t && t.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;

        let key = null;
        if (/^[0-9]$/.test(e.key)) key = e.key;
        else if (e.key === '.' || e.key === ',') key = '.';
        else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') key = e.key;
        else if (e.key === 'x' || e.key === 'X') key = '*';
        else if (e.key === '%') key = '%';
        else if (e.key === 'Enter' || e.key === '=') key = '=';
        else if (e.key === 'Backspace') key = 'Backspace';
        else if (e.key === 'Escape' || e.key === 'Delete' || e.key === 'c' || e.key === 'C') {
          key = 'C';
        }
        if (!key) return;
        e.preventDefault();
        press(key);
      }

      document.addEventListener('keydown', handleKey);
      sync();

      return {
        focus() {
          winEl.focus({ preventScroll: true });
        },
        destroy() {
          document.removeEventListener('keydown', handleKey);
        },
      };
    },
  });
})();
