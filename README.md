# Encruption OS 98

Desktop retro iseng yang jalan di browser — tanpa library, tanpa server, tanpa build step.
Semua ikon berupa SVG sprite inline dan seluruh logika memakai vanilla JS.

**Demo live:** https://encruption29.github.io/encruption-os98/

## Cara menjalankan

Buka `index.html` langsung di browser, atau sajikan folder ini:

```bash
python3 -m http.server 8080
# lalu buka http://127.0.0.1:8080
```

## Fitur

- **Boot & shutdown** — layar boot bisa dilewati dengan klik atau tombol apa saja; Start → *Matikan...* menampilkan layar shutdown dan tombol *Hidupkan lagi* untuk reboot.
- **Manajemen jendela** — geser lewat titlebar (mouse/sentuh), klik dua kali titlebar atau tombol kotak untuk maximize/restore, minimize lewat tombol atau taskbar, tutup lewat tombol ×.
- **Taskbar** — tombol jendela aktif (klik untuk minimize/fokus), jam live, dan toggle suara UI (WebAudio, preferensi disimpan).
- **Start menu** — bisa dipakai dengan keyboard (panah, Home/End, Esc) dan klik di luar untuk menutup.

### Aplikasi

| Aplikasi | Isi |
| --- | --- |
| **Minesweeper** | Papan 9×9 dengan 10 ranjau, klik pertama selalu aman. Klik kanan, tombol `F`, atau *Mode bendera* untuk menandai. Navigasi panah + Home/End di papan, timer, dan status aksesibel. |
| **Notepad** | Catatan tersimpan otomatis di `localStorage` (`encruption-os98-notepad`). |
| **Kalkulator** | Operasi dasar, persen, backspace, dukungan keyboard (`0-9`, `+ - * /`, `Enter`, `Backspace`, `Esc`), error bagi nol. Bisa juga dipakai saat fokus di jendela kalkulator. |
| **Terminal** | Perintah: `help`, `whoami`, `time`, `echo <teks>`, `open <app>` (`mines`, `notepad`, `calc`, `about`), `neofetch`, `about`, `version`, `clear`. Riwayat dengan panah atas/bawah. |
| **Tentang** | Info sistem iseng dan pintasan membuka Terminal. |

## Aksesibilitas

- Heading `h1` tersedia untuk pembaca layar; ikon dekoratif memakai `aria-hidden`.
- Fokus keyboard terlihat (`:focus-visible`), jendela aktif diumumkan lewat judulnya, perubahan status memakai `aria-live`.
- Target sentuh taskbar/ikon minimal 44px; tombol kontrol jendela diperbesar di layar sempit.
- `prefers-reduced-motion` mematikan animasi dan transisi.

## Struktur

```
index.html          markup desktop, taskbar, Start menu, overlay, template jendela, sprite SVG
style.css           seluruh gaya (tema 98 + aksen indigo)
favicon.svg         ikon tab
js/core.js          window manager, taskbar, Start menu, boot/shutdown, jam, suara, namespace OS98
js/apps-mines.js    Minesweeper
js/apps-tools.js    Notepad + Kalkulator
js/apps-more.js     Terminal + Tentang
js/init.js          memanggil OS98.init()
```

## Pintasan

- `Esc` menutup Start menu.
- Di Minesweeper: panah/Home/End memindah sel, `F` menandai bendera, `Enter`/`Spasi` membuka sel.
- Di Kalkulator: `Enter`/`=` sama dengan, `Esc`/`Delete`/`C` membersihkan, `Backspace` menghapus satu digit.
- Di Terminal: panah atas/bawah untuk riwayat perintah.
