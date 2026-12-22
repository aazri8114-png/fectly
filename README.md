# fectly Tools — patch preset + TikTok downloader

Paket ini membawa `index.html` dan backend Netlify Functions untuk mengaktifkan endpoint yang dipanggil halaman:

- `POST /api/preset` — mengambil caption TikTok, komentar publik yang tersedia, lalu mengekstrak tautan preset.
- `GET /api/search?q=...&src=tiktok` — mencari video TikTok untuk kata kunci.
- `POST /api/tiktok` — mengambil URL video tanpa watermark kualitas tinggi, gambar slide, dan audio.


## Deploy di Netlify

1. Ekstrak isi ZIP ke root repository website (bukan ke subfolder).
2. Pastikan `index.html`, `netlify.toml`, dan folder `netlify/` berada sejajar di root.
3. Commit dan push ke repository yang terhubung ke Netlify.
4. Di Netlify, pastikan **Base directory** kosong/root dan deploy ulang.
5. Setelah deploy, cek endpoint `/api/tiktok` dengan metode POST dari halaman website; jangan memasukkan URL API tersebut ke address bar.

Tidak perlu API key atau dependency npm untuk fungsi-fungsi dalam paket ini.

## Catatan layanan

Ekstraksi video dan pencarian memakai layanan pihak ketiga TikWM (`https://www.tikwm.com/`), bukan API resmi TikTok. Ketersediaan, batas request, kualitas, format, serta dukungan endpoint dapat berubah sewaktu-waktu. Link singkat TikTok yang baru dibuat kadang perlu menunggu beberapa detik sebelum dapat diproses. Video privat, terhapus, dibatasi wilayah, atau diblokir penyedia mungkin tidak bisa diambil.

Pemindaian preset mengambil caption dan komentar publik yang berhasil disediakan layanan. Bio kreator tidak selalu tersedia dan tidak diklaim sebagai sumber yang pasti. Pencarian otomatis di dalam aplikasi saat ini hanya memakai indeks TikTok; untuk YouTube/Telegram/Saluran WA, halaman tetap menampilkan tautan pencarian sumber terkait.

Unduh atau gunakan ulang konten hanya jika kamu memiliki hak atau izin yang diperlukan.


## Template Viral Scraper (Preset Center)

- Tambah mode **Template Viral** pada tab Preset.
- `GET /api/templateviral?q=...&category=all|capcut|alight-motion&limit=40` mengambil katalog publik dari `https://templateviral.web.id/id`.
- Hasil menampilkan judul, kategori, deskripsi (jika tersedia), tautan detail, dan gambar/preview jika metadata sumber menyediakannya.
- Scraper menggunakan `fetch` bawaan Node.js pada Netlify Function; tidak memerlukan Axios, Cheerio, Puppeteer, atau API key tambahan.
- Endpoint membatasi host sumber ke `templateviral.web.id`, membatasi hasil maksimal 60, dan memberi timeout untuk permintaan eksternal.

Catatan: Template Viral dapat mengubah struktur HTML atau membatasi akses otomatis. Jika itu terjadi, endpoint mengembalikan pesan error dan pengguna tetap dapat membuka situs sumber langsung. Hasil/preview bergantung pada data publik yang benar-benar disediakan situs.


## Akses Fectly
Fectly berjalan tanpa sistem akun: tidak ada login, register, akses Owner, atau membership/premium. Pengunjung langsung dapat menggunakan website. Template Viral tetap tersedia melalui endpoint `/api/templateviral`.


## Editor template (v2)
Klik **Gunakan template** → langsung masuk editor layar penuh: preview 9:16 real-time, tombol play, slot foto bernomor (ketuk untuk isi/ganti, bisa pilih banyak sekaligus), tombol musik, lalu **Export** (WebM, 17 detik).
Efek (tilt, punch zoom, RGB ghost, glitch, flash) dibuat mengikuti gaya template: JJ Loop, Glitch, Soft, Cinematic. Gaya dipilih dari judul template. Efek asli CapCut/Alight Motion tidak bisa disalin dari katalog.
Di localhost endpoint `/api/*` tidak ada, jadi 4 template bawaan dipakai. Setelah deploy ke Netlify katalog Template Viral ikut muncul.
