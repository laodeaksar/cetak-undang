# PRD — CetakUndang

Dokumen kebutuhan produk untuk aplikasi web **CetakUndang**: desain undangan siap cetak, cetak label nama tamu, dan undangan digital, dari satu proyek yang sama.

Repo: `laodeaksar/cetak-undang` (belum dibuat saat dokumen ini ditulis).
Bahasa aplikasi: Bahasa Indonesia. Pemilik proyek bukan programmer; semua penjelasan ke pemilik memakai Bahasa Indonesia sederhana.

## 1. Keputusan Terkunci

Keputusan berikut sudah dikunci pemilik pada 2027-01-01 dan **tidak boleh diubah builder tanpa izin pemilik**:

1. **Pengguna**: semua orang, dengan jasa percetakan undangan sebagai prioritas pertama. Fitur dan kecepatan kerja dirancang untuk percetakan; pengguna umum dan panitia acara tetap bisa memakai aplikasi yang sama.
2. **Login**: MVP tanpa login untuk desain dan label. Data tersimpan di browser perangkat pengguna. Login menyusul; struktur data disiapkan sejak awal agar login bisa ditambah tanpa membongkar aplikasi. Karena data hanya di browser, ekspor/impor cadangan proyek adalah fitur wajib MVP.
3. **Jenis acara MVP**: pernikahan, khitanan, aqiqah. Jenis lain (ulang tahun, pengajian, undangan kosong) menyusul memakai pola yang sama.
4. **Undangan digital masuk sejak awal.** Satu proyek menghasilkan tiga keluaran: PDF cetak, label tamu, tautan undangan digital.
   - **4b. Login khusus untuk menerbitkan.** Desain dan label tetap tanpa login. Hanya saat menerbitkan undangan digital pengguna diminta masuk; proyek yang diterbitkan, RSVP, dan ucapan tersimpan di server atas nama akun itu.
5. **Nama**: CetakUndang. Repo `laodeaksar/cetak-undang`.
6. **Template bawaan**: campuran — dimulai dari ornamen bebas lisensi (sumber dan lisensi dicatat per aset), contoh desain dari pemilik menjadi acuan gaya template berikutnya. Dilarang menyalin desain berhak cipta.

Keputusan lanjutan pemilik pada 2027-01-01 sebelum Tahap 6: galeri foto, amplop digital, dan musik **semuanya masuk** undangan digital Tahap 6.

## 2. Ringkasan Produk

Percetakan rumahan dan pengguna umum selama ini menyusun desain undangan di aplikasi desain berat, menyusun label nama tamu satu per satu di Word/Excel, dan memakai layanan terpisah untuk undangan digital. CetakUndang menyatukan ketiganya:

- Pilih template, isi data acara sekali, teks template terisi otomatis, sesuaikan di editor, unduh PDF siap cetak.
- Masukkan daftar tamu sekali (ketik, tempel, impor Excel/CSV), cetak label stiker presisi sesuai ukuran lembar label yang dijual di Indonesia, lengkap dengan kalibrasi printer.
- Terbitkan undangan digital dari proyek dan daftar tamu yang sama; tiap tamu menerima tautan berisi namanya, bisa RSVP dan mengirim ucapan.

## 3. Target Pengguna

1. **Jasa percetakan undangan rumahan** (prioritas): membuat banyak undangan untuk pelanggan, butuh cepat, hasil cetak presisi, label tidak meleset dari stiker.
2. **Pengguna umum**: membuat undangan acaranya sendiri, butuh tampilan sederhana dan panduan jelas.
3. **Panitia acara**: undangan kegiatan dan label nama tamu/peserta.

## 4. Alur Pengguna

### 4.1 Membuat desain undangan

1. Buka aplikasi, lihat daftar proyek.
2. Buat proyek baru: pilih jenis acara (pernikahan/khitanan/aqiqah) dan ukuran kertas.
3. Pilih template dari galeri, filter per jenis acara, gaya, dan warna.
4. Isi formulir data acara; teks template terisi otomatis.
5. Edit di kanvas: geser elemen, ubah teks, ganti foto, warna, font.
6. Pratinjau per halaman.
7. Unduh PDF siap cetak atau PNG, atau cetak langsung.

### 4.2 Mencetak label tamu

1. Buka menu Label Tamu dari proyek (atau proyek label berdiri sendiri).
2. Masukkan daftar tamu: ketik, tempel daftar teks, atau impor Excel/CSV.
3. Pilih preset ukuran label atau ukuran bebas.
4. Atur tampilan label: pembuka, sapaan, nama, alamat/"di Tempat", font, bingkai.
5. Pratinjau per lembar; nama yang tidak muat ditandai.
6. Kalibrasi printer sekali per printer (lembar uji + koreksi mm, disimpan sebagai profil).
7. Cetak langsung atau unduh PDF label.

### 4.3 Menerbitkan undangan digital

1. Dari proyek, tekan Terbitkan; pengguna diminta masuk (login) bila belum.
2. Periksa ringkasan isi undangan digital, pilih alamat tautan (slug).
3. Terbitkan; salinan proyek tersimpan di server.
4. Salin tautan per tamu dari daftar tamu yang sama (nama tamu otomatis), kirim lewat WhatsApp.
5. Lihat RSVP dan ucapan yang masuk setelah login.

## 5. Fitur MVP

### 5.1 Proyek

- Daftar proyek: buat, duplikat, ganti nama, hapus (dengan konfirmasi), cari.
- Proyek tersimpan otomatis di browser (autosave) dengan indikator tersimpan.
- Ekspor cadangan seluruh proyek ke satu file dan impor kembali, termasuk foto. Pengingat cadangan berkala yang bisa ditutup.
- Setiap proyek punya jenis acara, ukuran kertas, data acara, halaman desain, daftar tamu, pengaturan label, dan status terbit digital.

### 5.2 Template dan formulir data acara

- Galeri template per jenis acara dengan pratinjau, filter gaya (islami, floral, minimalis, adat, modern) dan warna dominan.
- Template adalah data daftar elemen, bukan gambar jadi; memilih template menyalin elemennya ke proyek.
- Formulir data acara per jenis:
  - **Pernikahan**: nama panggilan dan nama lengkap kedua mempelai, nama orang tua kedua pihak, tanggal/waktu/tempat akad, tanggal/waktu/tempat resepsi, alamat lokasi, tautan peta, teks pembuka/penutup (ada bawaan yang bisa diubah).
  - **Khitanan**: nama anak, nama orang tua, tanggal/waktu/tempat acara, alamat, tautan peta, teks pembuka/penutup.
  - **Aqiqah**: nama bayi, nama orang tua, tanggal lahir (opsional tampil), tanggal/waktu/tempat acara, alamat, tautan peta, teks pembuka/penutup.
- Tanggal otomatis tampil dalam Bahasa Indonesia lengkap dengan nama hari yang benar; penanggalan Hijriah opsional tampil untuk acara islami.
- Mengganti template tidak menghapus data acara dan daftar tamu.
- Teks hasil isian otomatis bisa ditimpa manual di editor; penimpaan tidak mengubah formulir.

### 5.3 Editor desain

- Kanvas berukuran persis dalam **milimeter** sesuai kertas. Preset kertas: 12 × 18 cm, 13 × 19 cm, A5, A4 lipat dua, ukuran bebas.
- Elemen: teks, foto/gambar unggahan, bentuk dasar (garis, kotak, lingkaran), ornamen bawaan, kode QR dari tautan peta.
- Teks: pilihan font undangan, ukuran, warna, tebal/miring, rata kiri/tengah/kanan, jarak baris, jarak huruf.
- Foto: unggah, potong (crop), bingkai kotak/lingkaran/lengkung, perkecil otomatis saat unggah agar penyimpanan browser tidak penuh.
- Operasi: geser, ubah ukuran, putar, duplikat, hapus, lapisan depan/belakang, kunci elemen, ratakan ke tengah halaman.
- Undo/redo, zoom, garis bantu tengah, snap ke garis tengah dan tepi, area aman dan batas potong (bleed 3 mm) sebagai garis bantu yang tidak tercetak.
- Banyak halaman per proyek: tambah, hapus, urutkan; halaman sampul/isi/penutup adalah susunan bawaan, bukan batasan.
- Editor nyaman dipakai di laptop dan HP Android; panel properti di HP menjadi lembar bawah.

### 5.4 Ekspor dan cetak undangan

- PDF ukuran halaman persis kertas, gambar resolusi tinggi, font tersemat, tanda potong (crop mark) opsional, bleed opsional.
- PNG per halaman untuk dibagikan lewat WhatsApp.
- Cetak langsung dari browser dengan ukuran halaman benar.
- Susun beberapa undangan dalam satu lembar A4/A3 (2-up/4-up) untuk hemat kertas.

### 5.5 Label tamu

- Daftar tamu per proyek: tambah, ubah, hapus, cari, tandai sudah dicetak.
- Masukkan tamu dengan ketik manual, tempel daftar (satu nama per baris, alamat dipisah tanda `|` bila ada), impor Excel (.xlsx) dan CSV dengan pemetaan kolom nama dan alamat/keterangan.
- Peringatan nama ganda (duplikat) sebelum dicetak.
- Preset label stiker Indonesia:
  - No. 103: 64 × 32 mm, 12 label per lembar (2 kolom × 6 baris).
  - No. 121: 75 × 38 mm, 10 label per lembar (2 kolom × 5 baris).
  - No. 127: 70 × 35 mm, 10 label per lembar.
  - No. 104: 75 × 24 mm, 16 label per lembar.
  - Ukuran bebas: lebar/tinggi label, kolom, baris, margin lembar, jarak antarlabel, semua dalam mm.
- Ukuran lembar, margin, dan jarak preset adalah titik awal; semuanya bisa diubah pengguna karena antar merek bisa berbeda beberapa mm.
- Tampilan label: teks pembuka (bawaan "Kepada Yth."), sapaan (bawaan "Bapak/Ibu/Saudara/i"), nama tamu, alamat atau "di Tempat", pilihan font, ukuran huruf, rata tengah/kiri, bingkai/ornamen kecil opsional, warna teks.
- Nama/alamat panjang: ukuran huruf mengecil bertahap sampai muat; bila tetap tidak muat, label ditandai merah di pratinjau dan tidak diam-diam meluber.
- Pratinjau per lembar persis posisi stiker; mulai dari posisi label tertentu untuk memakai sisa lembar.
- Kalibrasi printer: cetak lembar uji, masukkan koreksi geser kiri/kanan dan atas/bawah dalam mm, simpan sebagai profil printer bernama; profil bisa dipilih saat mencetak.
- Cetak langsung atau unduh PDF; pilihan semua halaman, halaman tertentu, atau yang belum dicetak saja. Setelah cetak, tawarkan tandai tamu sebagai sudah dicetak.

### 5.6 Undangan digital

- Terbit hanya setelah login; desain dan label tidak pernah memaksa login.
- Halaman publik per proyek dengan alamat tautan pilihan pengguna (slug unik), nama tamu tampil dari tautan memakai daftar tamu yang sama.
- Isi MVP: sampul nama tamu, hitung mundur, detail acara dari data acara, tombol peta/navigasi, RSVP (hadir/tidak, jumlah orang), buku ucapan.
- Tema warna dan font mengikuti proyek.
- Pemilik melihat RSVP dan ucapan setelah login; bisa menarik (unpublish) undangan dan menerbitkan ulang perubahan.
- Galeri foto, amplop digital (rekening bank/e-wallet + gambar QRIS), dan musik latar dari unggahan pengguna (tanpa musik berhak cipta bawaan) masuk Tahap 6 sesuai keputusan pemilik 2027-01-01; tiap bagian bisa dimatikan pemilik proyek.

### 5.7 Akun (hanya untuk menerbitkan)

- Daftar/masuk dengan email dan kata sandi lewat Supabase Auth.
- Akun hanya memegang proyek yang diterbitkan, RSVP, dan ucapan. Proyek lokal yang belum diterbitkan tidak diunggah.
- Keluar akun tidak menghapus proyek lokal.

## 6. Fitur Masa Depan (bukan MVP)

- Jenis acara tambahan: ulang tahun, pengajian, undangan kosong, lamaran, wisuda.
- Login penuh dengan sinkronisasi proyek antarperangkat.
- Template premium dan pembayaran.
- Editor template untuk admin.
- Berbagi proyek (tautan lihat/sunting).
- Cetak amplop langsung, label suvenir, kartu ucapan, nomor meja.
- PWA offline penuh.
- Multi-bahasa dan teks Arab untuk ayat/doa.
- Kirim tautan undangan massal dan pengingat RSVP.

Builder dilarang membangun fitur masa depan pada tahap MVP, dan dilarang menyembunyikan fitur masa depan di balik saklar tanpa izin pemilik.

## 7. Panduan Logika Aplikasi

- **Semua ukuran desain dan label dihitung dalam milimeter.** Layar hanya perbesaran; PDF dan cetakan memakai mm yang sama. Yang terlihat adalah yang tercetak.
- **Template adalah data.** Template menyimpan daftar elemen (jenis, posisi mm, ukuran mm, properti). Memilih template menyalin elemen ke proyek; mengubah proyek tidak mengubah template.
- **Data acara terpisah dari desain.** Elemen teks yang berasal dari formulir ditandai sebagai isian otomatis dengan kunci field. Mengubah formulir memperbarui semua elemen isian otomatis yang belum ditimpa manual.
- **Posisi label dihitung dari geometri lembar**: margin + kolom/baris × (ukuran label + jarak), ditambah koreksi kalibrasi profil printer aktif.
- **Urutan tamu adalah urutan cetak.** Mengurutkan daftar tamu mengubah urutan label; urutan bawaan adalah urutan masuk.
- **Autosave**: setiap perubahan proyek, tamu, dan pengaturan disimpan ke penyimpanan browser tanpa tombol simpan.
- **Cadangan adalah file utuh**: ekspor memuat proyek, halaman, elemen, tamu, pengaturan label, profil printer, dan foto; impor memulihkan persis, dengan peringatan bila menimpa data yang ada.
- **Terbit adalah salinan**: menerbitkan menyalin data proyek ke server; mengubah proyek lokal sesudahnya tidak mengubah halaman publik sampai diterbitkan ulang.
- **Nama tamu di tautan digital** berasal dari daftar tamu; tamu tanpa tautan khusus tetap bisa membuka tautan umum tanpa nama.
- **RSVP dan ucapan** hanya bisa ditulis tamu lewat halaman publik, hanya bisa dibaca pemilik setelah login; ada perlindungan spam dasar (batas laju dan penyaringan tautan).

## 8. Rekomendasi Tech-Stack Gratis (Rp0)

- **TanStack Start + React + TypeScript** — kerangka aplikasi.
- **Konva (react-konva)** — kanvas editor.
- **pdf-lib** — PDF undangan dan label presisi mm, font tersemat.
- **SheetJS (xlsx)** — impor Excel daftar tamu.
- **Dexie (IndexedDB)** — penyimpanan lokal proyek, tamu, profil printer.
- **Cloudflare Workers/Pages free tier** — hosting.
- **Supabase free tier** — autentikasi saat menerbitkan, database undangan terbit/RSVP/ucapan, penyimpanan foto terbit.
- **Google Fonts** berlisensi bebas — font undangan; font wajib tersemat di PDF.
- **pnpm** — pengelola paket.

Seluruh MVP berjalan Rp0. Biaya hanya muncul dari domain sendiri atau aset berbayar, dan itu keputusan pemilik.

## 9. Kriteria Selesai MVP

- Percetakan bisa membuat undangan pernikahan dari template sampai PDF siap cetak tanpa bantuan aplikasi lain.
- Label No. 103 dan 121 tercetak jatuh di dalam stiker setelah kalibrasi, di minimal dua printer berbeda.
- Impor 500 nama dari Excel berjalan tanpa lambat dan duplikat terdeteksi.
- Undangan digital terbit setelah login, tautan per tamu menampilkan nama yang benar, RSVP dan ucapan masuk dan terlihat pemilik.
- Menutup dan membuka browser tidak menghilangkan proyek; cadangan ekspor-impor memulihkan proyek utuh di browser lain.
- Editor dan label nyaman dipakai di HP Android dan laptop.

## 10. Risiko Utama

- **Presisi cetak adalah nyawa aplikasi.** Margin printer dan ukuran lembar stiker berbeda antar merek; kalibrasi dan pengaturan mm bebas adalah inti, bukan tambahan.
- **Lisensi font dan ornamen**: hanya aset bebas komersial, sumber dicatat per aset.
- **Data hanya di browser**: pengingat dan tombol cadangan harus jelas terlihat.
- **Editor adalah bagian terberat**: batasi pada daftar fitur PRD ini; jangan mengejar kelengkapan aplikasi desain umum.
- **Spam RSVP/ucapan**: perlindungan dasar wajib sejak rilis digital pertama.
