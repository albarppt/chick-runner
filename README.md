# Anak Ayam Runner

Game *endless runner* berbasis HTML5 Canvas dengan karakter utama anak ayam lucu yang melewati berbagai rintangan hingga berubah menjadi anak ayam bertopeng superhero.

> **Kredit Inspirasi:** Mekanik dasar game ini terinspirasi dari Chrome Dino / T-Rex Runner (`wayou/t-rex-runner`). Seluruh kode sumber (`src/game.js`), sprite Canvas, audio Web Audio API, dan konsep rintangan Fase 1–4 ditulis ulang dari nol sebagai karya baru.

## Fitur Utama

- **4 Fase Rintangan Progresif:**
  - **Fase 1 (`0+`)**: Jamur (tunggal & berjajar tinggi-rendah), pagar kayu tunggal/berjajar, semak-semak tinggi-rendah, genangan lumpur, dan kucing kampung.
  - **Fase 2 (`500+`)**: Burung gagak terbang (termasuk formasi ganda wajib-tunduk mulai `250+`), ular sawah, dan anjing penjaga cepat.
  - **Fase 3 (`2000+`)**: Anak nakal pembawa jaring serokan ikan, motor melintas cepat, panci panas, dan efek hujan berkala.
  - **Fase 4 (`3000+`)**: Transformasi *slow-motion* (lompat berputar, aura api, membakar rintangan sekitar) menjadi **Anak Ayam Bertopeng Superhero**, menghadapi event acak:
    - **Bos Naga**: Muncul di sisi kanan, menyemburkan bola api di ketinggian acak lalu pergi.
    - **Bos Genderuwo**: Muncul di sisi kanan, melempar Tuyul Egrang yang menancap di tanah pada jarak bervariasi.
    - **Bos UFO Mothership**: Melayang di kanan atas dan menembakkan laser plasma hijau cepat di beberapa ketinggian.
    - **Hujan Meteor**: Beberapa meteor jatuh miring dari langit secara beruntun.
- **Tema Adaptif**: Area luar mengikuti tema sistem (`prefers-color-scheme`), sedangkan area permainan berganti siang-malam tiap `500` poin.
- **Audio & Penyimpanan Lokal**: Efek suara sintetis Web Audio API tanpa aset eksternal serta penyimpanan rekor `HI` di `localStorage`.

## Kontrol

- **Lompat / Mulai / Ulang**: `Space`, `ArrowUp`, `W`, atau tap/klik layar.
- **Tunduk / Turun Cepat**: `ArrowDown` atau `S` (atau tombol sentuh di perangkat mobile).

## Struktur Proyek

```text
anak-ayam-runner/
├── index.html          # Halaman utama & tata letak responsif
├── src/
│   └── game.js         # Logika fisika, spawn rintangan, bos acak, audio, dan render Canvas
├── tests/
│   └── game.test.js    # Pengujian unit logika inti (Node.js)
├── .gitignore
└── README.md
```

## Cara Menjalankan

Buka `index.html` langsung di browser modern, atau jalankan lewat static server lokal apa pun.

## Menjalankan Pengujian

Membutuhkan Node.js:

```bash
node tests/game.test.js
```

## Lisensi

Belum ada file `LICENSE` yang ditetapkan. Tambahkan file `LICENSE` sesuai kebutuhan rilis (misalnya `MIT` untuk open source atau `All Rights Reserved` untuk rilis tertutup).
