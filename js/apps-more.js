(() => {
  'use strict';

  const { el, icon, register } = window.OS98;
  const startTime = Date.now();

  register('terminal', {
    title: 'Terminal',
    icon: 'terminal',
    width: 520,
    height: 360,

    mount(body, api) {
      const root = el('div', 'term');
      const out = el('div', 'term-out');
      out.setAttribute('role', 'log');
      out.setAttribute('aria-live', 'polite');
      out.setAttribute('aria-label', 'Keluaran terminal');
      out.tabIndex = 0;

      const form = el('form', 'term-form');
      const prompt = el('span', 'term-prompt', 'C:\\ENCRUPTION>');
      prompt.setAttribute('aria-hidden', 'true');
      const input = el('input', 'term-input');
      input.type = 'text';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', 'Perintah terminal');
      form.append(prompt, input);

      root.append(out, form);
      body.appendChild(root);

      const history = [];
      let histIndex = 0;

      function print(text, cls) {
        const line = el('div', 'term-line' + (cls ? ' ' + cls : ''));
        line.textContent = text;
        out.appendChild(line);
        out.scrollTop = out.scrollHeight;
        return line;
      }

      function printHelp() {
        const rows = [
          ['help', 'daftar perintah'],
          ['whoami', 'siapa kamu di sini'],
          ['time', 'tanggal dan jam sekarang'],
          ['open <app>', 'buka mines, notepad, calc, atau about'],
          ['echo <teks>', 'gaungkan teks'],
          ['neofetch', 'info sistem'],
          ['about', 'tentang Encruption OS 98'],
          ['clear', 'bersihkan layar'],
        ];
        for (const row of rows) {
          const line = el('div', 'term-line');
          line.appendChild(el('span', 'term-key', row[0]));
          line.appendChild(document.createTextNode(row[1]));
          out.appendChild(line);
        }
        out.scrollTop = out.scrollHeight;
      }

      function execute(inputText) {
        const trimmed = inputText.trim();
        if (!trimmed) return;
        const parts = trimmed.split(/\s+/);
        const cmd = parts[0].toLowerCase();
        const rest = trimmed.slice(parts[0].length).trim();

        switch (cmd) {
          case 'help':
            printHelp();
            break;
          case 'whoami':
            print('tamu — pengguna iseng sejak 1998.', 'term-ok');
            break;
          case 'time':
          case 'date':
          case 'waktu': {
            let text;
            try {
              text = new Date().toLocaleString('id-ID', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              });
            } catch (e) {
              text = new Date().toString();
            }
            print(text);
            break;
          }
          case 'echo':
            print(rest);
            break;
          case 'clear':
          case 'cls':
            out.textContent = '';
            break;
          case 'open': {
            const target = rest.toLowerCase();
            const aliases = {
              mines: 'mines',
              mine: 'mines',
              minesweeper: 'mines',
              notepad: 'notepad',
              catatan: 'notepad',
              calc: 'calc',
              kalkulator: 'calc',
              calculator: 'calc',
              about: 'about',
              tentang: 'about',
            };
            if (!target) {
              print('Buka apa? Contoh: open mines', 'term-err');
              break;
            }
            const appId = aliases[target];
            if (!appId) {
              print(
                'Aplikasi tidak dikenal: "' + target + '". Coba: mines, notepad, calc, about.',
                'term-err'
              );
              break;
            }
            const app = window.OS98.getApp(appId);
            api.open(appId);
            print('Membuka ' + (app ? app.title : appId) + '...', 'term-ok');
            break;
          }
          case 'neofetch': {
            print(
              "   .----------------------.\n   |  ENCRUPTION  OS  98  |\n   |   [>_]        [=]    |\n   '----------------------'",
              'term-banner'
            );
            const secs = Math.floor((Date.now() - startTime) / 1000);
            const mins = Math.floor(secs / 60);
            print('tamu@encruption', 'term-ok');
            print('----------------');
            print('OS       : Encruption OS 98 (RetroWeb)');
            print('Kernel   : encr-sh 1.0');
            print('Uptime   : ' + mins + ' menit ' + (secs % 60) + ' detik');
            print('Shell    : encr-sh');
            print('Resolusi : ' + window.innerWidth + 'x' + window.innerHeight);
            print('Tema     : Indigo Malam');
            break;
          }
          case 'about':
            print('Encruption OS 98 — desktop retro iseng yang jalan di browser.', 'term-ok');
            print(
              'Tanpa library, tanpa server. Isinya: Minesweeper, Notepad, Kalkulator, Terminal.'
            );
            break;
          case 'version':
          case 'ver':
            print('Encruption OS 98 versi 1.0');
            break;
          default:
            print('Perintah tidak dikenal: "' + parts[0] + '". Ketik help.', 'term-err');
        }
      }

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const value = input.value.trim();
        input.value = '';
        if (!value) return;
        print('C:\\ENCRUPTION> ' + value, 'term-cmd');
        history.push(value);
        histIndex = history.length;
        execute(value);
      });

      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') {
          if (!history.length) return;
          e.preventDefault();
          if (histIndex > 0) histIndex--;
          input.value = history[histIndex] || '';
          const end = input.value.length;
          input.setSelectionRange(end, end);
        } else if (e.key === 'ArrowDown') {
          if (!history.length) return;
          e.preventDefault();
          if (histIndex < history.length) histIndex++;
          input.value = histIndex < history.length ? history[histIndex] : '';
          const end = input.value.length;
          input.setSelectionRange(end, end);
        }
      });

      root.addEventListener('click', (e) => {
        if (e.target.closest('.term-form')) return;
        const sel = window.getSelection ? window.getSelection().toString() : '';
        if (!sel) input.focus({ preventScroll: true });
      });

      print('Encruption OS 98 [Versi 1.0]', 'term-banner');
      print('(c) 1998 Encruption Corp. Semua hak iseng dilindungi.', 'term-muted');
      print('');
      print('Ketik "help" untuk daftar perintah.', 'term-muted');

      return {
        focus() {
          input.focus({ preventScroll: true });
        },
      };
    },
  });

  register('about', {
    title: 'Tentang Encruption OS 98',
    icon: 'about',
    width: 420,
    height: 402,

    mount(body, api) {
      const root = el('div', 'about');

      const head = el('div', 'about-head');
      const logo = el('div', 'about-logo');
      logo.appendChild(icon('logo'));
      const titles = el('div');
      const h2 = el('h2', 'about-title', 'Encruption OS 98');
      const sub = el('p', 'about-sub', 'Versi 1.0 · RetroWeb Edition');
      titles.append(h2, sub);
      head.append(logo, titles);

      const divider = el('div', 'about-divider');

      const specs = document.createElement('dl');
      specs.className = 'about-specs';
      const specRows = [
        ['Sistem', 'Encruption OS 98 · RetroWeb 1.0'],
        ['Prosesor', 'Encruption 98 CPU @ 133 MHz'],
        ['Memori', '64 MB (cukup untuk gabut)'],
        ['Grafis', 'VGA 2 MB · 256 warna'],
        ['Suara', 'WebAudio Synthesizer'],
        ['Penyimpanan', 'localStorage (notepad & pengaturan)'],
      ];
      for (const row of specRows) {
        specs.append(el('dt', '', row[0]), el('dd', '', row[1]));
      }

      const quote = el('blockquote', 'about-quote');
      quote.textContent =
        '“Komputer ini aman dimatikan kapan saja — asalkan kamu tidak sedang menyimpan tugas.” — Buku Manual Encruption OS 98, hlm. 98';

      const actions = el('div', 'about-actions');
      const openTerm = el('button', 'btn98 btn98-primary', 'Buka Terminal');
      openTerm.type = 'button';
      openTerm.addEventListener('click', () => api.open('terminal'));
      const closeBtn = el('button', 'btn98', 'Tutup');
      closeBtn.type = 'button';
      closeBtn.addEventListener('click', () => api.close());
      actions.append(openTerm, closeBtn);

      root.append(head, divider, specs, quote, actions);
      body.appendChild(root);
    },
  });
})();
