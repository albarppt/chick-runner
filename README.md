# 🐥 Anak Ayam Runner

![HTML5 Canvas](https://img.shields.io/badge/HTML5-Canvas-E34F26?style=flat-square&logo=html5&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Dependencies](https://img.shields.io/badge/Dependencies-Zero-2EA44F?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

Game *endless runner* berbasis HTML5 Canvas dengan karakter utama anak ayam lucu yang melewati rintangan progresif hingga bertransformasi menjadi **Anak Ayam Bertopeng Superhero**. Dibangun dengan Vanilla JavaScript tanpa dependensi maupun aset gambar/suara eksternal.

> **Kredit Inspirasi:** Mekanik dasar game ini terinspirasi dari Chrome Dino / T-Rex Runner (`wayou/t-rex-runner`). Seluruh kode sumber (`src/game.js`), sprite Canvas, efek suara Web Audio API, serta konsep rintangan dan bos Fase 1–4 ditulis ulang dari nol sebagai karya baru.

---

## ✨ Fitur Utama

- **4 Fase Progresif Dinamis**
  | Fase | Rentang Skor | Rintangan & Event |
  | :--- | :--- | :--- |
  | **Fase 1** | `0+` | Jamur tunggal & berjajar tinggi-rendah, pagar kayu tunggal/berjajar, semak tinggi-rendah, genangan lumpur, kucing kampung |
  | **Fase 2** | `500+` | Burung gagak terbang (termasuk formasi ganda wajib-tunduk mulai `250+`), ular sawah, anjing penjaga cepat |
  | **Fase 3** | `2000+` | Anak nakal dengan jaring serokan ikan, motor melintas cepat, panci panas, efek hujan berkala |
  | **Fase 4** | `3000+` | Transformasi *slow-motion* menjadi **Anak Ayam Superhero**, lalu event acak: **Bos Naga** (bola api acak), **Bos Genderuwo** (lemparan Tuyul Egrang menancap), **Bos UFO Mothership** (laser plasma hijau), dan **Hujan Meteor** |
- **Tema Adaptif**: Area luar mengikuti tema sistem (`prefers-color-scheme`), sementara area permainan berganti siang–malam setiap `500` poin.
- **Audio Sintetis**: Efek suara lompat, milestone `100` poin, transformasi superhero, dan tabrakan dihasilkan langsung via Web Audio API.
- **Penyimpanan Skor Lokal**: Rekor tertinggi (`HI`) tersimpan otomatis di `localStorage`.

---

## 🎮 Kontrol

| Aksi | Desktop (Keyboard) | Mobile / Layar Sentuh |
| :--- | :--- | :--- |
| **Mulai / Lompat / Ulang** | `Space`, `ArrowUp`, `W`, atau Klik | Tap layar atau tombol **LOMPAT** |
| **Tunduk / Turun Cepat** | `ArrowDown` atau `S` | Tahan tombol **TUNDUK** |

---

## 🚀 Cara Menjalankan

Tidak memerlukan proses build atau instalasi paket.

1. Clone repositori ini:
   ```bash
   git clone https://github.com/albarppt/anak-ayam-runner.git
   cd anak-ayam-runner
   ```
2. Buka `index.html` langsung di browser modern, atau jalankan lewat static server lokal:
   ```bash
   npx serve .
   ```

---

## 🧪 Pengujian

Unit test logika inti (fisika lompat, hitbox menunduk, siklus siang–malam, pola spawn, serta state bos) berjalan menggunakan Node.js:

```bash
node tests/game.test.js
```

---

## 📁 Struktur Proyek

```text
anak-ayam-runner/
├── index.html          # Halaman utama & tata letak responsif
├── src/
│   └── game.js         # Logika fisika, spawn rintangan, bos acak, audio, & render Canvas
├── tests/
│   └── game.test.js    # Pengujian unit logika inti (Node.js)
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🤝 Kontribusi

Kontribusi sangat terbuka:

1. *Fork* repositori ini.
2. Buat *branch* baru (`git checkout -b feat/fitur-baru`).
3. Pastikan pengujian lulus (`node tests/game.test.js`).
4. *Commit* perubahan dan ajukan *Pull Request*.

---

## 📄 Lisensi

Dirilis di bawah lisensi [MIT](LICENSE) — © 2026 Albar Pratama Putra Tanjung (`@albarppt`).
