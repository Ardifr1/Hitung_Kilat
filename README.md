# HITUNG KILAT

**Misi Cepat, Nalar Tepat.** Game edukasi numerasi untuk SD, SMP, dan SMA.

Stack: HTML, CSS, dan JavaScript modul murni, ditambah Three.js untuk adegan 3D (di-vendor di `vendor/three.min.js`, tanpa CDN). Tanpa framework UI dan tanpa build step. Visual 2D berupa SVG/CSS inline; mekanik Takaran tampil sebagai tangki 3D (WebGL) dengan cadangan SVG 2D bila WebGL tidak tersedia. Semua suara dibuat dengan Web Audio API (tanpa file audio).

## Cara menjalankan

**Paling cepat (tanpa server):** klik dua kali `hitung-kilat-standalone.html`. File ini berisi semua kode, CSS, dan font, jadi bisa dibuka langsung dari `file://` dan offline. Setelah mengubah `src/`, bangun ulang dengan `node tools/build-single.mjs`.

**Versi multi-file** butuh server statis (modul ES tidak jalan dari `file://`):

```bash
# pilihan 1: Node
npx serve .

# pilihan 2: Python
python -m http.server 8000
```

Buka `http://localhost:3000` (atau `http://localhost:8000`). Untuk mencoba di HP dalam jaringan yang sama, buka `http://<IP-komputer>:<port>`.

Tes logika matematika dan penyimpanan (tanpa dependency):

```bash
npm test
```

## Cara deploy ke Vercel

Proyek ini situs statis, jadi tidak perlu build command.

1. Unggah folder ini ke repositori Git, atau jalankan `npx vercel` dari folder proyek.
2. Di Vercel: **Add New Project**, pilih repositori.
3. Framework Preset: **Other**. Build Command: kosong. Output Directory: kosong (root).
4. Deploy. Tidak ada environment variable.

## Struktur file

```
index.html            kerangka dokumen, preload font, favicon
src/core.js           util DOM, ValueDial, ikon/ilustrasi SVG, store localStorage, audio Web Audio
src/rounds.js         6 mekanik ronde + generator soal + pemeriksaan jawaban
src/game.js           kurikulum, engine misi (skor, combo, sekring, meter Kilat), layar menu/peta/main/hasil
src/style.css         identitas visual poster listrik, mobile-first, reduced motion
assets/fonts/         Anton + Plus Jakarta Sans (woff2 lokal, lisensi SIL OFL 1.1)
tests/math.test.mjs   tes generator matematika + store (148.808 cek)
qa/e2e.mjs            skrip QA browser (butuh Chrome + playwright-core, alat dev saja)
qa/results.json       hasil QA browser terakhir (105 cek)
qa/shots/             tangkapan layar QA
```

## Isi game (versi ini)

Tiga jenjang, masing-masing 3 misi (Easy, Normal, Advanced) + 1 Tantangan Kilat:

| Jenjang | Wilayah | Mekanik | Materi |
|---|---|---|---|
| SD (Number Starter) | Gudang Persediaan | Bagi Rata (ketuk keranjang), Pola Bilangan (dial) | Pembagian & perkalian, pola bilangan (tambah/kurang, kali 2, selisih naik) |
| SMP (Number Explorer) | Instalasi Air | Takaran (dial liter), Campuran (dua keran) | Pecahan, desimal, persen, rasio & perbandingan |
| SMA (Number Strategist) | Reaktor Energi | Sistem Reaktor (dua dial), Mesin Fungsi (dial x) | Sistem persamaan linear dua variabel, fungsi linear, kuadrat, pangkat, akar |

Aturan main: 5 ronde per misi (6 ronde di Tantangan Kilat), 3 sekring per misi SD dan 4 sekring per misi SMP/SMA. Salah mengurangi 1 sekring dan memberi petunjuk. Tombol Petunjuk: tekanan pertama memberi petunjuk, tekanan kedua menampilkan jawaban. Sekring habis = misi gagal. Soal SMP/SMA dijaga di numerasi dasar (angka kecil, persen dan pecahan yang ramah) dan meter Kilatnya lebih lambat, jadi tekanannya lebih ringan. Meter Kilat per ronde menambah skor dan XP, tetapi tidak mengurangi bintang. Bintang: ★ selesai, ★★ salah paling banyak 1, ★★★ tanpa salah.

Progres, XP, bintang, skor terbaik, dan pengaturan suara disimpan di `localStorage` dengan kunci `hitungkilat.v1` (data rusak otomatis kembali ke default). Reset progres ada di menu **Panduan**.

## QA terakhir

- `node tests/math.test.mjs`: 148.808 cek, 0 gagal (semua tipe ronde, level 1-3, 400 sampel per kombinasi, plus store).
- `qa/e2e.mjs`: 105 cek, 0 gagal. Mencakup menu, audio, panduan, peta, semua misi SD/SMP/SMA + Tantangan Kilat dimainkan lewat klik nyata, jalur salah, sekring habis, keluar misi, muat ulang, reset, overflow dan ukuran tombol di 360x800, 390x844, 430x932, 768x1024, 1366x768, 1920x1080, serta reduced motion.
- Smoke test setelah perubahan judul h1: lulus, tanpa error konsol.
- Catatan: `qa/e2e.mjs` memakai path Chrome Windows dan butuh `playwright-core` (pasang sementara di folder `qa/`, lalu hapus). Ini bukan dependency game.

## Materi yang belum masuk versi ini

Versi ini fokus pada inti yang selesai dan teruji dalam waktu terbatas. Materi berikut belum punya mekanik sendiri: kelipatan/faktor, ganjil/genap, pengukuran, keliling/luas, bilangan bulat, skala, aljabar dasar, volume, barisan/deret, persentase & analisis data, trigonometri dasar, dan logika matematika. Mekaniknya bisa ditambah ke `src/rounds.js` lalu didaftarkan di `src/game.js`.

## Lisensi font

Anton dan Plus Jakarta Sans memakai SIL Open Font License 1.1. Sumber: Google Fonts (Anton Project Authors, Plus Jakarta Sans Project Authors / Tokotype).
