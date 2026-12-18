# fectly Tools — patch preset + TikTok downloader

Paket ini membawa `index.html` dan backend Netlify Functions untuk mengaktifkan endpoint yang dipanggil halaman:

- `POST /api/preset` — mengambil caption TikTok, komentar publik yang tersedia, lalu mengekstrak tautan preset.
- `GET /api/search?q=...&src=tiktok` — mencari video TikTok untuk kata kunci.
- `POST /api/tiktok` — mengambil URL video tanpa watermark kualitas tinggi, gambar slide, dan audio.

Redirect Netlify hanya dipasang untuk tiga endpoint di atas; endpoint lama lain seperti `/api/hd`, `/api/auth`, dan `/api/info` tidak ditimpa.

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


## Fectly quota & Premium UI update

- Guest quota: 10,000 points per Jakarta calendar day; Foto HD generation costs 1,500.
- Logged-in member quota: 20,000 points per Jakarta calendar day; Foto HD generation costs 2,000.
- The floating quota indicator refreshes after login/logout and shows the remaining balance.
- Join Premium panel displays Rp15,000, DANA `089504954192` (a.n. `azrinotdev`) and the Owner's Telegram contact for sending payment proof.
- The project currently has only one image-generation action (`Foto HD` / `#hb1`), so quota deduction is attached to that action. Preset scanning/search and TikTok downloads are not charged.

### Important implementation limitation

This ZIP implements the quota counter and Premium payment-request interface in the browser using `localStorage`. It is a front-end prototype, **not tamper-proof**: users can clear or edit browser storage, and the current project has no persistent user database, secure server-side quota enforcement, payment webhook, or Owner approval endpoint. DANA personal-account payments therefore require manual verification; paying or opening Telegram does not automatically activate Premium. A database/auth backend and a merchant/payment provider integration are needed before this can be treated as production billing.


## Owner Login (Fectly)

Owner login is verified on the Netlify server. The owner password is **not** embedded in `index.html` or saved in browser localStorage.

In Netlify: **Site configuration → Environment variables**, add:

- `OWNER_USERNAME` = `azrinotdev`
- `OWNER_PASSWORD` = set the owner password you want to use (use a unique password)
- `SESSION_SECRET` = a long random secret (at least 32 characters)

Save the variables and trigger a new deploy. Then sign in using the Owner username and the password you configured. Do not publish the password in GitHub or share it in screenshots.

The current tool catalogue only marks existing integrations as available/preview. AI generation, background removal, upscaling, anime conversion, and advanced video/AI tools need their respective provider engines/API keys before they can honestly be marked active.


## Template Viral Scraper (Preset Center)

- Tambah mode **Template Viral** pada tab Preset.
- `GET /api/templateviral?q=...&category=all|capcut|alight-motion&limit=40` mengambil katalog publik dari `https://templateviral.web.id/id`.
- Hasil menampilkan judul, kategori, deskripsi (jika tersedia), tautan detail, dan gambar/preview jika metadata sumber menyediakannya.
- Scraper menggunakan `fetch` bawaan Node.js pada Netlify Function; tidak memerlukan Axios, Cheerio, Puppeteer, atau API key tambahan.
- Endpoint membatasi host sumber ke `templateviral.web.id`, membatasi hasil maksimal 60, dan memberi timeout untuk permintaan eksternal.

Catatan: Template Viral dapat mengubah struktur HTML atau membatasi akses otomatis. Jika itu terjadi, endpoint mengembalikan pesan error dan pengguna tetap dapat membuka situs sumber langsung. Hasil/preview bergantung pada data publik yang benar-benar disediakan situs.
