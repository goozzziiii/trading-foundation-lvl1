# Pure Chart Trader — Trading Foundation Level 01

Portal pembelajaran evergreen berbasis GitHub Pages. HTML dan JavaScript adalah mesin tampilan; semua data kelas berada dalam satu katalog JSON. Tidak memerlukan server, Node.js saat deployment, database berbayar, atau GitHub API saat peserta membuka portal.

- Portal: https://goozzziiii.github.io/trading-foundation-lvl1/
- Content Manager: https://goozzziiii.github.io/trading-foundation-lvl1/admin.html
- Edit katalog: https://github.com/goozzziiii/trading-foundation-lvl1/edit/main/data/catalog.json
- Upload file: https://github.com/goozzziiii/trading-foundation-lvl1/upload/main

## Routine: tambah materi (tanpa coding)

1. Jika berupa file PPTX, PDF atau video kecil, upload file ke repo. Nama yang sama dengan field path di katalog diperlukan. File lama di root tetap didukung. Untuk arsip yang rapi, gunakan folder `materials/week-02/` dan path misalnya `materials/week-02/02A-support-resistance.pptx`.
2. Buka Content Manager → Materi → **Tambah materi**. Pilih week, kategori, scope (semua batch atau khusus batch), judul, lalu isi link/path. Tombol **Tambah dari nama file** membuat entri draft untuk beberapa file yang dipilih, **tidak** meng-upload file itu sendiri. Default path adalah nama file di root; sesuaikan jika file ada dalam subfolder.
3. Alternatif: gunakan **Scan file GitHub** di tab Materi setelah upload. Editor memeriksa root dan folder materials/, menebak week via nama seperti 02A-support-resistance.pptx atau folder week-02, dan membuat draft materi baru tanpa menduplikat path yang sudah terdaftar. Scan bersifat opsional, membutuhkan API publik GitHub, dan dapat dibatasi rate limit. Portal peserta tetap menggunakan katalog statis.
4. Untuk Canva/Drive/Zoom, gunakan tautan HTTPS dengan izin akses peserta. Periksa link secara manual.
5. Centang Terbitkan. Validasi → Salin JSON → Edit katalog di GitHub → ganti seluruh isi `data/catalog.json` → Commit changes. Alternatif: unduh `catalog.json` dan ganti file tersebut.
6. Tunggu deployment Pages, lalu periksa portal melalui batch yang tepat. Draft tidak mengubah website sampai katalog dipublikasikan.

## Mulai batch baru

Content Manager → **Batch & jadwal** → Buat batch baru. Isi nama, tanggal mulai, pengumuman, dan jadwal sesi. ID batch stabil untuk tautan, misalnya `?batch=batch-02`. Sesudah siap, jadikan default (status Aktif). Materi global (scope `all`) digunakan ulang. Rekaman dan link spesifik batch lama tidak disalin. Tugas akhir dimulai dengan status belum dirilis. Jangan menghapus batch lama kecuali memang tidak diperlukan.

## Jenis materi

- `slides`: PowerPoint / Canva
- `recording`: rekaman Zoom, video eksternal atau file
- `ebook`: PDF buku
- `exercise`: latihan
- `other`: tautan pendukung

Set `published:false` untuk draft. Untuk tugas akhir gunakan status `pending` sampai tautan panduan/Google Form benar-benar siap, lalu set `published`. Booking WhatsApp menggunakan nama dan tanggal yang dimasukkan peserta, tidak mengirim otomatis.

## Struktur

```text
index.html              # Portal peserta
admin.html              # Content Manager lokal, berbasis form
assets/
  styles.css            # Tema dan responsive layout
  catalog.js            # Model data, validasi, filter, URL aman
  portal.js             # Rendering portal
  admin.js              # Editor draft, import, export JSON
data/
  catalog.json          # Sumber data utama (ubah ini untuk update konten)
materials/              # Folder opsional untuk file baru
tests/
  catalog.test.mjs      # Unit test data, URL, scope batch dan validasi
*.pptx / rekaman-*.html  # File Week 01 asli, tetap di lokasi lama
```

Skema katalog versi 1: `course` (brand, judul, kontak, durasi), `activeBatch` (ID default), `batches` (jadwal & tugas), `weeks` (silabus global), `resources` (week, tipe, judul, URL, scope, published).

## Local development

Gunakan Node.js 22+ jika ingin menjalankan unit test. Portal static tidak perlu build atau install paket.

```bash
node --test tests/catalog.test.mjs
python3 -m http.server 8000
```

Buka http://localhost:8000/ dan /admin.html. File JSON dimuat melalui HTTP; jangan membuka index.html langsung dengan file://.

## Privasi dan pembatasan

Repo dan Pages ini publik. Draft editor adalah lokal di browser, bukan admin panel dengan autentikasi. Siapa pun dapat melihat HTML/JSON dan file publik; `published:false` dan `status:pending` hanya kontrol tampilan, bukan proteksi akses. Jangan upload data peserta, kredensial, materi rahasia atau link private yang memberikan akses publik. Untuk materi premium gunakan izin akses pada Drive/Canva/LMS atau backend auth. Tidak ada password/pin client-side yang diklaim aman. File lama dan URL anchor lama dipertahankan; link tugas akhir tidak diaktifkan karena target sebelumnya belum ada.

Draft lokal, validasi dan import/export tidak memberikan izin tulis GitHub. Hanya pemilik repository yang dapat commit melalui akun GitHub. Bila katalog remote berubah ketika Anda punya draft lama, editor meminta pilihan sebelum memuatnya; tinjau perubahan sebelum commit agar tidak menimpa perubahan orang lain.
