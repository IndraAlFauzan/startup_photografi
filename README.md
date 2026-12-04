# Photography Operations — Admin Tenant

Dashboard admin tenant untuk bisnis jasa fotografi skala nasional, mengikuti MASTER PROMPT "Photography Operations SaaS".
Frontend: Next.js 15 (App Router), React 19, TypeScript, Tailwind, dan design system **Rana**.
Semua data berjalan di browser melalui **lapisan data simulasi** dengan aturan bisnis yang benar-benar dijalankan.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
# atau versi produksi
npm run build && npm start
```

Perintah pemeriksaan: `npm run typecheck`, `npm run lint`.

## Deploy ke VPS lewat Coolify

Proyek ini sudah menyediakan `Dockerfile`. Agar Coolify dapat mengambil kode saat deploy, simpan proyek di GitHub, GitLab, atau Git server yang terhubung ke Coolify, lalu push perubahan proyek ke repository tersebut.

1. Di Coolify, buat resource **Application** dari repository Git tersebut dan pilih branch yang akan di-deploy.
2. Pilih **Dockerfile** sebagai build pack dan gunakan `Dockerfile` di root repository.
3. Atur port aplikasi ke `3000` (HTTP), lalu tambahkan domain pada resource tersebut agar Coolify dapat mengatur HTTPS.
4. Jalankan deploy. Coolify akan membangun image dan menjalankan server Next.js di container.

Tidak ada environment variable wajib untuk build saat ini. Data aplikasi saat ini disimpan di IndexedDB browser setiap pengguna, bukan di VPS; data tidak dibagikan antar-browser dan tidak memerlukan volume persisten. Aplikasi juga belum memiliki autentikasi atau backend produksi, jadi deployment ini membuat dashboard dapat diakses lewat internet tetapi belum menjadikannya sistem multi-pengguna yang aman untuk data bisnis nyata.

## Mode simulasi (penting)

Proyek ini belum memakai kredensial Google, Meta/WhatsApp, payment gateway, atau email. Karena itu:

- Semua integrasi memakai adapter di `src/integrations/simulated.ts`. Di antarmuka, adapter ini diberi label **Simulasi** (badge kuning di sidebar dan di setiap halaman terkait).
- Tidak ada WhatsApp, pembayaran, folder Drive, atau transfer honor sungguhan.
  - ID Drive berawalan `sim_`.
  - Status pesan dan payout berasal dari simulator, termasuk kegagalan acak dan nomor yang memang bermasalah.
- Perubahan data disimpan di IndexedDB browser, jadi tetap ada setelah halaman dimuat ulang. Untuk kembali ke data awal, buka menu nama bisnis (kiri atas) lalu pilih **Reset data simulasi**.
- Waktu "sekarang" simulasi dimulai Kamis, 3 Des 2026 pukul 11.20 WIB, lalu bergerak maju sesuai jam nyata.

## Data uji

Seed deterministik (`src/data/seed.ts`) menghasilkan data yang sama setiap kali:

- **±1.300 booking** dan **210 freelancer**.
- **18 kota** di 3 zona waktu (WIB/WITA/WIT), **32 lokasi**, dan 7 event wisuda/korporat.
- 12 paket dengan harga per lokasi.

Seed juga sengaja memuat kondisi bermasalah:

- Sesi tanpa fotografer dan bentrok jadwal.
- Penawaran yang ditolak.
- Bukti transfer yang menunggu verifikasi.
- Pelunasan lewat tenggat.
- Pembayaran yang masuk setelah reservasi kedaluwarsa.
- Folder Drive gagal dibuat atau bermasalah akses.
- WhatsApp gagal terkirim.
- Editing terlambat.
- Payout yang sebagian gagal.
- Pelanggan yang kemungkinan duplikat.

Data ini konsisten antarentitas:

- Foto hanya berstatus dikirim bila pelanggan sudah lunas.
- Honor baru siap dibayar setelah foto dikirim dan pelanggan lunas.
- Kapasitas paralel lokasi dihormati.
- Waktu booking selalu sebelum "sekarang" dan terpisah dari waktu sesi.

## Arsitektur

```
src/
  domain/types.ts        Model data (Booking, Assignment, Transaction, Folder, Earning, PayoutBatch, …)
  domain/rules.ts        Aturan bisnis murni: transisi status, konflik + buffer perjalanan,
                         rekomendasi freelancer, kelayakan honor, validasi reschedule
  data/seed.ts           Data simulasi deterministik
  data/store.ts          Store browser (useSyncExternalStore) + persistensi IndexedDB
  data/actions.ts        SEMUA perubahan: validasi → ubah → audit log → otomatisasi WhatsApp
  integrations/          Adapter simulasi (WhatsApp, Drive, Calendar, gateway)
  components/ui/         Library komponen bersama (Rana)
  components/app/        Shell, drawer booking 7 tab, dialog, tabel booking, kalender, filter
  app/                   45 halaman
```

Untuk mengganti ke backend (mis. NestJS):

- Ganti `store.ts` dan `actions.ts` dengan klien API yang mengembalikan bentuk data yang sama.
- `domain/rules.ts` bisa dipindahkan ke server apa adanya.
- Validasi otorisasi dan `tenantId` wajib dilakukan di server.

## Komponen bersama

- Tombol primary, secondary, ghost, dan danger; icon button dengan tooltip wajib; text link.
- Input, textarea, search input, input angka/rupiah, dan date picker (native).
- **Date range picker** (`ui/date-range.tsx`) dengan pintasan.
- **Combobox**: satu standar dropdown untuk semua tempat (`ui/combobox.tsx`).
  - Chevron yang sama, tanda centang untuk pilihan, dan lapisan melayang (Popover) sehingga tidak terpotong tabel.
  - Navigasi keyboard, Esc untuk menutup, pencarian otomatis bila pilihan lebih dari 7.
  - Opsi nonaktif menampilkan alasannya.
  - Mendukung multi-select.
- Checkbox (termasuk indeterminate), radio, switch, status chip, dan editable status chip (combobox di dalam tabel).
- Tabs, drawer/sheet, modal, dialog konfirmasi, popover, toast (sonner), callout, empty state, breadcrumb, command palette (⌘K), dan sidebar.
- **DataTable** (`ui/data-table.tsx`):
  - Header lengket, sorting, atur kolom (tersimpan per browser), zebra.
  - Baris terpilih berwarna biru lembut.
  - Pilih semua di halaman, lalu tautan "pilih semua hasil filter"; pilihan dibersihkan bila filter berubah.
  - Pilihan jumlah baris per halaman, scroll horizontal, dan Enter untuk membuka detail.
- **Toolbar aksi massal** dan **BulkDialog** dengan alur aman: validasi → tinjau baris valid dan tidak valid beserta alasannya → konfirmasi → validasi ulang saat eksekusi → hasil berhasil/gagal → audit log.

## 45 halaman

| Grup | Halaman |
|---|---|
| Workspace | Overview `/`, Notifikasi, Action Center |
| Booking & Jadwal | Semua Booking, Jadwal Sesi, Event, Session Management |
| Foto & Proyek | Proyek Foto, Antrean Editing, Folder Foto, Pengiriman Foto |
| Pelanggan & Tim | Pelanggan, Freelancer, Penugasan, Customer Inbox, Wilayah & Ketersediaan, Workload |
| Komunikasi | Otomatisasi WhatsApp, Riwayat Pesan, Pesan Gagal |
| Keuangan | Transaksi, Verifikasi Pembayaran, Invoice, Honor Freelancer, Pengeluaran, Batch Payout |
| Katalog & Lokasi | Lokasi, Paket, Add-on, Promo, Portfolio, Website, Wilayah Operasional |
| Laporan | Performa Bisnis, Kapasitas Tim, Performa Wilayah, Ketepatan Delivery, Laporan Keuangan |
| Pengaturan | Profil Bisnis, Aturan Booking, Aturan Penugasan, Pembayaran, Integrasi, Pengguna & Hak Akses, Log Aktivitas |

## Aturan bisnis yang dijalankan

### Booking dan reservasi

- Daftar booking aktif hanya berisi booking yang DP/pembayarannya sudah diterima.
- Reservasi yang belum dibayar ada di tab terpisah.
- Pembayaran yang masuk setelah reservasi kedaluwarsa masuk rekonsiliasi. Booking baru dibuat hanya bila slot lokasi masih tersedia; selain itu, refund.

### Status pekerjaan

- Alurnya Terjadwal → … → Foto dikirim. Setiap perpindahan divalidasi (`canTransition`).
  - Contoh: status Dalam editing butuh foto mentah dan penanggung jawab.
  - Status Foto dikirim butuh hasil edit, folder dan hak akses yang valid, serta pelunasan (dapat diubah di Pengaturan Pembayaran).
- Pembatalan dan pelanggan tidak hadir ditangani sebagai pengecualian, bukan sebagai tahap alur.

### Penugasan dan konflik

- Fotografer yang menerima penugasan otomatis menjadi editor bawaan.
- Editing bisa dialihkan ke editor lain. Honor dibagi dan tercatat sebagai snapshot.
- Konflik jadwal memperhitungkan:
  - Tumpang tindih sesi.
  - Jeda minimum di lokasi yang sama.
  - Buffer perjalanan antar kota yang sama atau berbeda (dapat dikonfigurasi).
  - Kapasitas harian, hari libur, wilayah layanan, dan keahlian.
- Sesi pada jam yang sama dengan fotografer berbeda **tidak** dianggap konflik.

### Reschedule

- Hanya butuh konfirmasi bahwa pelanggan setuju, tanpa field alasan.
- Divalidasi terhadap jam layanan, kapasitas lokasi, dan konflik fotografer.
- Riwayat jadwal tersimpan. Pelanggan dan fotografer menerima notifikasi WhatsApp (simulasi).
- Waktu booking tidak berubah.

### Snapshot dan tracking

- Harga paket per lokasi dan invoice memakai snapshot; mengubah katalog tidak mengubah booking lama.
- Link tracking memakai token acak yang bisa dicabut atau dibuat ulang, bukan Booking ID.

### WhatsApp

- Notifikasi dikirim berdasarkan event, tanpa memilih template setiap kali kirim.
- Kunci idempotensi mencegah pesan ganda.
- Pesan baru berstatus "terkirim" setelah adapter merespons.

### Honor dan pengeluaran

- Batch payout dikelompokkan per freelancer dan mendukung kegagalan sebagian.
- Status "Dibayar" hanya diberikan setelah adapter mengonfirmasi. Item yang gagal bisa diproses ulang.
- Pengeluaran "Freelancer tambahan" untuk booking yang sudah punya honor ditolak agar tidak tercatat dua kali.

### Folder dan audit

- Freelancer tidak pernah mendapat akses ke folder bukti pembayaran.
- Thumbnail folder dimuat bertahap (lazy, 48 per muatan).
- Semua aksi tercatat di Log Aktivitas: siapa, kapan, sebelum → sesudah, dan hasilnya. Kredensial tidak pernah dicatat.

## Batasan versi ini

- Pagination, pencarian, dan filter dijalankan di browser terhadap data simulasi. Di produksi, semuanya harus dipindah ke server (spesifikasi §47).
- Belum ada autentikasi, sehingga RBAC hanya diperagakan di halaman Pengguna & Hak Akses. Isolasi tenant wajib di backend.
- Upload file dicatat sebagai jumlah file (metadata), bukan unggahan biner sungguhan.
- Halaman tracking pelanggan, website publik, dan portal freelancer berada di luar cakupan dashboard admin. Datanya (token tracking, konten website, respons penugasan) sudah tersedia di model.

## Portal Freelancer (`/portal`)

Portal ini aplikasi terpisah untuk freelancer, terutama dipakai dari HP. Datanya sama dengan admin, jadi setiap aksi langsung terlihat di dashboard admin dan tercatat di Log Aktivitas atas nama freelancer.

Fitur:
- **Beranda:** penawaran baru, sesi hari ini, deadline editing, honor siap dibayar, pesan terbaru.
- **Pekerjaan:**
  - Menerima atau menolak penawaran sebelum batas waktu. Alasan penolakan wajib diisi, dan admin langsung mendapat notifikasi.
  - Selama masih berupa penawaran, identitas pelanggan disembunyikan.
- **Detail pekerjaan:**
  - Informasi sesi dalam zona waktu lokasi, titik temu dan akses, link peta, kontak WhatsApp pelanggan (setelah diterima), dan tim.
  - Tombol tahap berikutnya: Mulai sesi → Sesi selesai → Mulai editing → Editing selesai. Setiap tahap divalidasi dengan aturan yang sama seperti di admin.
  - Pencatatan upload foto mentah dan hasil edit.
  - Folder 03/04 sesuai peran. Folder bukti pembayaran dan info pembayaran tidak pernah tampil di portal.
  - Pengiriman foto ke pelanggan tetap dilakukan admin.
- **Jadwal & ketersediaan:** jadwal per hari, kalender untuk memblokir tanggal tertentu (ditolak bila sudah ada sesi yang diterima), libur rutin, kapasitas sesi per hari, dan kapasitas editing. Rekomendasi penugasan di admin langsung mengikuti pengaturan ini.
- **Editing:** daftar editing aktif, yang terlambat, dan yang menunggu dikirim admin.
- **Honor & rekening:**
  - Rincian honor (snapshot tarif) beserta alasan bila belum memenuhi syarat.
  - Riwayat transfer dan slip honor yang bisa dicetak.
  - Penggantian rekening: payout ditahan sampai admin memverifikasi.
- **Profil:** kontak, kota layanan, jenis layanan, kesediaan mengerjakan editing, dan performa.
- **Notifikasi:** pesan WhatsApp otomatis untuk freelancer.

Login masih disimulasikan: pilih freelancer di bar kuning "Simulasi login", atau buka `/portal?as=<id-freelancer>` dari halaman Freelancer di admin. Di produksi, ganti dengan autentikasi freelancer dan validasi kepemilikan data di backend.

## Website publik & halaman pelanggan

- `/site` — beranda: layanan, jadwal wisuda yang dibuka, kota, portfolio, paket & harga, FAQ.
- `/site/layanan/[service]`, `/site/kota/[regionId]`, `/site/portfolio` — halaman detail.
- `/site/booking` — booking 6 langkah: paket → kota & alamat yang diketik pelanggan → jadwal → tambahan → data diri → pembayaran. Alternatif: pilih event wisuda (lokasi tetap). Harga mengikuti kota; promo terbaik otomatis terpasang. Slot dicek terhadap ketersediaan fotografer di kota itu dan kuota event.
- `/site/bayar/[token]` — pembayaran simulasi (QRIS/VA contoh, hitung mundur, batal & lepas slot). Bayar setelah kedaluwarsa masuk rekonsiliasi admin, tidak otomatis dikonfirmasi.
- `/t/[token]` — halaman tracking pelanggan (token acak, bukan Booking ID): progres, sesi, pelunasan/unggah bukti, invoice, unggah referensi, pesan & permintaan ubah jadwal, ulasan.
- `/site/cek` — kirim ulang link tracking ke WhatsApp pemesan (jawaban sama walau nomor tidak terdaftar).
- Admin: Katalog → Website → tab **Ulasan pelanggan** (moderasi), Booking → tab **Reservasi checkout**.
- Foto contoh dari Unsplash (kredit fotografer di lightbox). Ganti dengan karya sendiri sebelum produksi.
