/**
 * Isi halaman bantuan CetakUndang. Ditulis dengan bahasa sederhana untuk
 * jasa percetakan dan pengguna umum. Dipisah dari komponen supaya mudah
 * diperiksa dan diuji.
 */

export interface HelpSection {
  id: string;
  title: string;
  steps: string[];
  note?: string;
}

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'membuat-undangan',
    title: 'Membuat undangan cetak',
    steps: [
      'Di daftar proyek, tekan Buat Proyek Baru. Isi nama proyek, jenis acara (pernikahan, khitanan, atau aqiqah), dan ukuran kertas undangan.',
      'Buka Galeri Template, pilih template yang cocok, lalu tekan Pakai Template. Template berisi halaman sampul, isi, dan penutup.',
      'Buka Data Acara dan isi nama, orang tua, tanggal, waktu, dan tempat. Tulisan di undangan terisi sendiri mengikuti formulir.',
      'Buka Editor Desain untuk menggeser tulisan, mengganti warna dan huruf, atau menambah foto dan ornamen. Semua ukuran dihitung dalam milimeter, sama seperti hasil cetaknya.',
      'Buka Ekspor untuk mengunduh PDF siap cetak, PNG per halaman, atau susunan hemat kertas. Periksa pratinjau dan peringatan sebelum mengunduh.',
      'Sesekali tekan Ekspor Cadangan di daftar proyek dan simpan berkasnya. Data proyek tersimpan di browser perangkat ini, jadi cadangan adalah pengaman bila browser dibersihkan atau perangkat berganti.',
    ],
  },
  {
    id: 'cetak-label',
    title: 'Cetak label nama tamu yang presisi',
    steps: [
      'Di proyek, buka Daftar Tamu. Tambah tamu satu per satu, tempel daftar nama, atau impor dari berkas Excel dan CSV. Periksa peringatan nama ganda sebelum mencetak.',
      'Buka Cetak Label, pilih ukuran stiker yang Anda pakai (misalnya No. 103 atau No. 121). Bila ukuran lembar stiker Anda berbeda, ubah lebar, tinggi, margin, dan jaraknya dalam milimeter.',
      'Cetak satu lembar uji kalibrasi di kertas biasa, lalu tempel di atas lembar stiker dan terawang ke cahaya. Bila tulisan bergeser, isi koreksi geser kanan-kiri dan atas-bawah, lalu simpan sebagai profil printer.',
      'Saat mencetak, di jendela cetak browser pilih skala 100% dan matikan pilihan sesuaikan ke halaman atau fit to page. Skala yang berubah membuat label tidak jatuh tepat di stiker.',
      'Untuk sisa lembar stiker yang sebagian sudah terpakai, atur mulai dari posisi label ke berapa sebelum mencetak.',
      'Sesudah mencetak, tandai tamu yang sudah dicetak supaya tidak tercetak dua kali.',
    ],
    note: 'Bila hasil cetak selalu bergeser ke arah yang sama, itu tanda kalibrasi perlu diubah, bukan ukuran labelnya. Ubah koreksi sedikit demi sedikit, misalnya 0,5 mm sekali coba.',
  },
  {
    id: 'undangan-digital',
    title: 'Menerbitkan undangan digital',
    steps: [
      'Di proyek, buka Undangan Digital. Atur galeri foto, amplop digital, musik, RSVP, dan ucapan. Bagian yang tidak dipakai bisa dimatikan.',
      'Isi alamat tautan pilihan Anda, misalnya nama pasangan. Alamat ini menjadi tautan undangan yang dibagikan ke tamu.',
      'Tekan Pratinjau untuk melihat tampilan persis seperti yang dibuka tamu. Pratinjau berjalan tanpa login dan tanpa internet.',
      'Bila tampilan sudah pas, tekan Terbitkan. Login hanya diminta pada langkah ini. Desain dan label tidak pernah memaksa login.',
      'Sesudah terbit, salin tautan umum atau tautan per tamu dari daftar tamu. Nama tamu tampil sendiri di sampul undangan. Tautan bisa dikirim lewat WhatsApp.',
      'Jawaban RSVP dan ucapan tamu bisa dilihat di halaman Undangan Digital sesudah login. Bila ada perubahan, tekan Perbarui Terbitan. Bila undangan tidak lagi dipakai, tekan Cabut Terbitan.',
    ],
    note: 'Musik latar memakai berkas unggahan Anda sendiri. Pakailah musik milik Anda atau yang lisensinya mengizinkan pemakaian, karena aplikasi tidak menyediakan musik berhak cipta.',
  },
  {
    id: 'data-aman',
    title: 'Data tersimpan di mana?',
    steps: [
      'Proyek, daftar tamu, dan pengaturan label tersimpan di browser perangkat ini, tanpa akun dan tanpa diunggah ke server.',
      'Hanya undangan yang Anda tekan Terbitkan yang disalin ke server, supaya tamu bisa membukanya dari tautan.',
      'Karena data ada di browser, jangan membersihkan data browser sebelum mengekspor cadangan. Pindah perangkat cukup dengan mengimpor berkas cadangan di perangkat baru.',
    ],
  },
];
