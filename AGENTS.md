---
description: Panduan arsitektur, gaya jawaban hemat token, konvensi data/UI, verifikasi wajib, dan format commit untuk project NihonNote.
---

# AGENTS.md — NihonNote (JLPT N5 & N4)

## Gaya Jawaban & Hemat Token
- Jawab dalam **Bahasa Indonesia** secara singkat, padat, dan *on-point* (hindari pengulangan atau penjelasan bertele-tele).
- Ubah kode seminimal mungkin sesuai ruang lingkup; baca file target secara selektif berdasarkan peta direktori di bawah; gabungkan perintah verifikasi dalam satu batch.
- Jangan spawn subagent paralel untuk tugas kecil (ubah teks, warna, spacing, typo, edit 1–2 file JSON).

## Ringkasan & Stack
- **Produk**: **NihonNote** — web statis PWA buku belajar JLPT N5 & N4 (urutan Minna no Nihongo Bab 1–50), mobile-first untuk belajar di transportasi umum.
- **Stack**: React 19, TypeScript (`~5.8`), Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Framer Motion (`motion/react`), `vite-plugin-pwa`, Vitest. **Tanpa backend/database** — semua materi berasal dari file `.json` statis dan progres tersimpan di `localStorage`.
- **Deploy & Git**: Branch `main` auto-deploy ke Vercel (`vercel.json`, domain kustom `achso.my.id`). Commit & push langsung ke `main` kecuali user meminta branch/PR terpisah.

## Peta Direktori Kunci (Hindari Scan Ulang Repo)
- `public/data/lessons/n5/bab-01.json`..`bab-25.json` & `n4/bab-26.json`..`bab-50.json` — 50 bab materi + kuis per bab
- `public/data/lessons/index.json` — indeks bab hasil generate (`npm run build:index`), **jangan edit manual**
- `public/data/kanji/{n5,n4}.json` — 103 kanji N5 & 184 kanji N4 (wajib 0 overlap)
- `public/data/quizzes/level-{n5,n4}.json` — bank soal level (masing-masing 60 soal termasuk Dokkai)
- `public/data/reference/{kana,conjugation}.json` — tabel Hiragana/Katakana & referensi konjugasi
- `src/types/content.ts` — kontrak TypeScript seluruh data & `AppSettings`
- `src/store/useAppStore.tsx` & `src/lib/backup.ts` — state `localStorage`, atribut `data-*` pada `<html>`, impor/ekspor backup
- `src/lib/{japanese,tts,conjugator,quizUtils,dataLoader,motionPresets}.ts` — utilitas inti + unit test di `src/lib/__tests__/`
- `src/pages/{HomePage,LessonsListPage,LessonDetailPage,KanjiPage,QuizHubPage,ToolsPage}.tsx` — 6 rute (`/`, `/materi`, `/materi/:lessonId`, `/kanji`, `/quiz`, `/alat`)
- `src/components/{japanese,layout,motion,cute,quiz,common}/` — komponen UI, `<JapaneseText />`, `MochiNeko`, `SlidingTabs`, `FlipCard3D`, `QuizRunner`
- `src/index.css` & `index.html` — 3 palet pastel (`sakura`, `matcha`, `soda`) + dark mode (`@custom-variant dark`), 4 font Jepang (`klee` default, `zen-maru`, `biz-ud`, `noto`), skrip anti-FOUC
- `scripts/{build-lesson-index.mjs,validate-data.mjs}` — generator indeks & validator seluruh JSON

## Konvensi Wajib & Guardrails
1. **Markup Teks Jepang (`src/lib/japanese.ts`)**:
   - Gunakan `漢字[かんじ]` untuk furigana dan `{{...}}` untuk sorotan partikel/target.
   - Selalu render teks Jepang yang berpotensi memuat markup lewat `<JapaneseText />` (jangan tampilkan kurung `[...]` atau `{{...}}` mentah).
2. **Tipografi Jepang**:
   - Default font adalah `Klee One` (`data-jp-font="klee"`). Semua 4 font Jepang dimuat dengan `wght@400` dan `font-synthesis-weight: none`.
   - `<JapaneseText />` otomatis memisahkan segmen huruf Jepang ke `.jp-script` (`font-weight: 400`) agar guratan kanji konsisten dan tidak terlalu tebal, sementara teks Latin/Bahasa Indonesia tetap memakai `Nunito`.
3. **Sinkronisasi `AppSettings`**:
   - Setiap perubahan field di `AppSettings` (`src/types/content.ts`) wajib diperbarui bersamaan di:
     1. Default & validasi backward-compatible di `src/lib/backup.ts`
     2. Unit test di `src/lib/__tests__/backup.test.ts`
     3. Sinkronisasi atribut DOM di `src/store/useAppStore.tsx`
     4. Skrip anti-FOUC di `index.html` (jika memengaruhi tampilan awal)
4. **Mobile-First & Tema Cute**:
   - Prioritaskan viewport `360×740` dan `390×844` dengan **0px horizontal overflow** (`body { overflow-x: clip; }`).
   - Jaga tinggi mobile header deterministik (`3.5rem` + `env(safe-area-inset-top)`) agar toolbar sticky tidak bertabrakan.
   - Hormati `reducedMotion` (`MotionConfig`) dan pertahankan kontras ≥4.5:1 di ketiga palet light/dark.
5. **Audio TTS Strictly Opt-In**:
   - Jangan pernah memutar audio atau SFX otomatis; audio hanya lewat klik `SpeakButton`.
6. **Integritas Data JSON (`scripts/validate-data.mjs`)**:
   - Semua `id` soal wajib unik secara global di seluruh bab & bank level.
   - Dilarang menulis placeholder (`TODO`, `TBD`, `coming soon`, `placeholder`, `lorem ipsum`).
   - Syarat per bab: `vocab` 15–22 item, `grammar` 3–6 poin (≥2 contoh/poin), `dialogue` ≥4 baris, `miniChecks` ≥2, `quiz` 6–10 soal (≥4 `mcq`, ≥2 `order`).
   - Jalankan `npm run build:index` setiap kali menambah bab atau mengubah metadata bab (`title`, `titleJp`, `summary`, `grammar`, jumlah `vocab`/`quiz`).

## Verifikasi Wajib Setiap Perubahan Kode (Mode Hemat Token)
- **Sintaks, Tipe & Data**: cek file terdampak; untuk perubahan data JSON saja cukup `npm run build:index` (jika metadata bab berubah) + `npm run validate:data`.
- **Unit Test & Build (Wajib)**: jalankan test tertarget saat iterasi (mis. `npx vitest run <file>`), lalu jalankan full suite + build (`npm test && npm run build`) cukup **1x di akhir** (atau saat mengubah kode shared/global). `npm run build` sudah mencakup `tsc -b`, `validate-data.mjs`, dan `vite build` + PWA precache.
- **Browser Test (Wajib untuk perubahan web/UI/route/JS/CSS)**: jalankan cukup **1x batch di akhir** pada rute terdampak saja menggunakan model ringan (`flash`). Pastikan HTTP status normal, perilaku utama sesuai, `0` console error, `0` network error tak terduga, dan `0px` horizontal overflow.
- **Perubahan non-UI murni** (dokumentasi `.md`, script internal, test-only) tidak perlu browser test.
- Jika test belum ada atau server lokal belum aktif, laporkan apa adanya; jangan mengklaim lulus tanpa verifikasi nyata.

## Pesan Commit (Wajib)
- Di akhir setiap perubahan kode proyek, wajib sertakan saran pesan commit (dan gunakan format yang sama saat commit) dalam **Bahasa Indonesia** dengan format `<tipe>(<scope>): <ringkasan perubahan>` (contoh: `fix(quiz): perbaiki konsistensi bobot font Jepang`).
