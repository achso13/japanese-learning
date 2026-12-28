# NihonNote — Buku Saku Interaktif JLPT N5 & N4

Website statis berbasis React + Vite + TypeScript + Tailwind CSS (PWA offline-ready) sebagai buku belajar mandiri **JLPT N5 & N4** dalam Bahasa Indonesia, dirancang nyaman digunakan satu tangan saat berada di transportasi umum (KRL/MRT/bus).

Seluruh materi disimpan dalam file `.json` modular di folder `public/data/`, sehingga sangat mudah diedit, ditambah, atau dirawat sendiri tanpa backend maupun database.

---

## Fitur Utama

1. **Materi Interaktif (50 Bab: N5 Bab 1–25 & N4 Bab 26–50)**
   - Mengikuti urutan kurikulum *Minna no Nihongo* Shokyu I & II dengan penjelasan, contoh, dan dialog orisinal dalam Bahasa Indonesia.
   - 4 tab rapi di setiap bab: **Kosakata** (plus **Mode Flashcard Bab**), **Tata Bahasa** (highlight partikel, catatan jebakan umum, dan **Mini-Check**), **Dialog** (plus audio TTS), dan **Quiz Bab**.
   - Kontrol baca global: toggle **Furigana**, **Romaji**, **Mode Intip** (blur/tap untuk mengintip arti), dan **Audio Pelafalan (TTS Jepang)** `1x` / `0.75x`.
2. **Modul Kanji (~287 Kanji N5 & N4)**
   - Katalog lengkap terpisah N5 & N4 dengan filter level, kategori, status hafal (**Belum / Ragu / Hafal**), dan pencarian cepat.
   - Detail lengkap per kanji: Onyomi, Kunyomi, jumlah goresan, bab terkait, mnemonik singkat, jukugo, dan contoh kalimat.
   - **Mode Flashcard Kanji** (dengan filter "Belum & Ragu saja") dan **Quiz Kanji** dinamis.
3. **Quiz per Materi (Bab 1–50)**
   - Campuran soal **Pilihan Ganda (4 opsi)** dan **Susun Kalimat** (tap chip kata — tanpa mengetik).
   - Koreksi langsung, pembahasan Bahasa Indonesia, dan penyimpanan otomatis ke antrean **Ulangi Soal Salah**.
4. **Quiz per Level (N5 & N4)**
   - **Quick Drill**: pilih level, jumlah soal (`10`/`20`/`30`), dan kategori.
   - **Simulasi Ujian JLPT**: 3 bagian terstruktur (*Moji-Goi*, *Bunpou*, *Dokkai* bacaan pendek), **timer opsional** yang bisa di-pause & disimpan, indikator lulus (≥60%), dan pembahasan lengkap di akhir.
   - **Ulangi Soal Salah**: latih ulang khusus soal yang pernah keliru hingga terjawab benar.
5. **Alat, Tema Cute & Animasi (Offline PWA)**
   - **3 Palet Tema Warna Cute**: *Sakura Mochi* (default), *Matcha Latte*, dan *Cream Soda*, masing-masing lengkap dengan versi *Light* & *Cozy Night Pastel Dark Mode* serta maskot **Mochi-Neko**.
   - **4 Pilihan Font Huruf Jepang**: *Klee One* (default, gaya buku pelajaran dengan goresan jelas), *Zen Maru Gothic*, *BIZ UDPGothic*, dan *Noto Sans JP* — seluruhnya memakai bobot ringan (`400–600`) tanpa faux-bold agar bentuk kanji tajam di HP.
   - **Animasi Interaktif 60fps** (Framer Motion): transisi menu/tab meluncur (`layoutId`), modal bottom-sheet membal, **Flashcard 3D** (`rotateY`), chip **Susun Kalimat** meluncur antar-slot, confetti kelopak sakura saat lulus quiz, dan percikan bintang saat menandai Hafal/Selesai.
   - **Animasi Ringan (Hemat Baterai)**: toggle khusus di Pengaturan (sekaligus otomatis mengikuti `prefers-reduced-motion` HP).
   - **Tabel Konjugasi Interaktif** (kata kerja Kelompok I/II/III & kata sifat *i/na*, termasuk pengecualian `行く`, `ある`, `いい`).
   - **Cheat-sheet Hiragana & Katakana** (Seion, Dakuten, Handakuten, Yoon) bergaya tuts stiker dengan audio saat diketuk.
   - **PWA Offline-Ready** (Workbox precaching seluruh `.json` & aset) serta **Export/Import Backup Progres (.json)** (termasuk pilihan tema & preferensi animasi).

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Perintah penting lainnya:

```bash
# Generate ulang public/data/lessons/index.json setelah menambah/mengedit bab
npm run build:index

# Validasi integritas seluruh file JSON (bab, kanji, soal, referensi)
npm run validate:data

# Jalankan unit test (Vitest)
npm test

# Type-check + validasi data + build produksi statis ke dist/
npm run build
```

---

## Struktur File `.json` & Cara Mengedit Materi

Semua data konten berada di `public/data/`:

```text
public/data/
├── lessons/
│   ├── index.json                 # Daftar ringkas 50 bab (dibuat otomatis oleh npm run build:index)
│   ├── n5/bab-01.json..bab-25.json
│   └── n4/bab-26.json..bab-50.json
├── kanji/
│   ├── n5.json                    # 103 kanji JLPT N5
│   └── n4.json                    # Kanji JLPT N4 (tidak overlap dengan N5)
├── quizzes/
│   ├── level-n5.json              # Bank soal khusus level N5 (termasuk Dokkai)
│   └── level-n4.json              # Bank soal khusus level N4 (termasuk Dokkai)
└── reference/
    ├── kana.json                  # Tabel Hiragana & Katakana
    └── conjugation.json           # Preset kata kerja, kata sifat & ringkasan rumus
```

### Format Markup Teks Jepang

Di dalam string teks Jepang pada file `.json`, kamu dapat memakai 2 sintaks sederhana:

- **Furigana**: `漢字[かんじ]`
  - Contoh: `私[わたし]は学生[がくせい]です。`
  - Otomatis dirender menjadi `<ruby>` dan bisa disembunyikan lewat toggle **Furigana**.
- **Highlight partikel / pola tata bahasa**: `{{...}}`
  - Contoh: `毎日[まいにち]電車[でんしゃ]{{で}}会社[かいしゃ]{{へ}}行[い]きます。`
  - Mendukung furigana di dalam `{{...}}`.

### Ringkasan Skema Soal Quiz

1. **Pilihan Ganda (`mcq`)**
   ```json
   {
     "id": "bab-01-q1",
     "type": "mcq",
     "level": "N5",
     "lessonId": "bab-01",
     "category": "tata-bahasa",
     "prompt": "Pilih partikel yang tepat.",
     "promptJp": "私[わたし]（　）インドネシア人[じん]です。",
     "options": ["は", "を", "に", "で"],
     "answerIndex": 0,
     "explanation": "Partikel は menandai topik kalimat."
   }
   ```
2. **Susun Kalimat (`order`)**
   ```json
   {
     "id": "bab-01-q6",
     "type": "order",
     "level": "N5",
     "lessonId": "bab-01",
     "category": "tata-bahasa",
     "prompt": "Susun kata berikut menjadi kalimat yang benar.",
     "meaningHint": "Saya adalah mahasiswa.",
     "tokens": ["私[わたし]は", "学生[がくせい]", "です。"],
     "answerJp": "私[わたし]は学生[がくせい]です。",
     "answerRomaji": "Watashi wa gakusei desu.",
     "explanation": "Urutan dasar kalimat kata benda: Topik + は + Predikat + です。"
   }
   ```

> Setelah mengedit file JSON, jalankan `npm run build:index && npm run validate:data` untuk memastikan struktur dan keunikan ID soal tetap aman.

---

## Deploy ke Vercel

1. Push repositori ini ke GitHub (`main`).
2. Buka [Vercel](https://vercel.com), klik **Add New → Project**, lalu import repo `achso13/japanese-learning`.
3. Vercel otomatis mendeteksi **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
4. Konfigurasi rewrite SPA dan header cache sudah tersedia di `vercel.json`.
5. Klik **Deploy**. Setelah live, kamu bisa membukanya di browser HP dan memilih **Add to Home Screen / Install App** agar bisa belajar offline di transum.
