# Narasi Activity Diagram Admin

## 1. Tujuan

Activity diagram ini menggambarkan alur aktivitas admin pada aplikasi klasifikasi Songket Palembang. Admin menggunakan panel admin untuk melihat informasi model, mengelola dataset, menjalankan proses training, melihat riwayat klasifikasi, mengubah password, dan keluar dari sistem.

Fitur Explorer tidak termasuk dalam alur panel admin yang tampil pada aplikasi saat ini karena pengelolaannya dilakukan secara manual.

## 2. Aktor dan Komponen yang Terlibat

- **Admin**: pengguna yang memiliki hak akses untuk mengelola data dan model.
- **Halaman Login Admin**: menerima email dan password admin.
- **Frontend**: menyimpan token sesi dan menampilkan panel admin.
- **Backend API**: memvalidasi login, token, role, serta menjalankan operasi admin.
- **Database**: menyimpan akun admin, dataset, statistik model, dan riwayat prediksi.
- **ML Service**: menjalankan proses training dan menyediakan informasi hasil evaluasi model.

## 3. Prasyarat

1. Aplikasi frontend, backend, database, dan ML service dapat diakses.
2. Akun admin sudah tersedia.
3. Admin memiliki email dan password yang benar.
4. Konfigurasi autentikasi server, terutama `JWT_SECRET`, sudah tersedia.

## 4. Narasi Alur Utama

1. Admin membuka halaman login admin.
2. Sistem memeriksa apakah terdapat token admin yang tersimpan di browser.
3. Jika token tersedia, sistem mengirim token ke backend untuk diverifikasi.
4. Jika token masih valid dan memiliki role admin, sistem langsung mengarahkan admin ke panel admin.
5. Jika token tidak tersedia, tidak valid, atau sudah kedaluwarsa, sistem menampilkan halaman login.
6. Admin mengisi email dan password.
7. Sistem memeriksa apakah email dan password sudah diisi.
8. Jika input belum lengkap, sistem menampilkan pesan bahwa email dan password wajib diisi.
9. Jika input lengkap, frontend mengirim data login ke backend.
10. Backend mencari akun berdasarkan email pada database.
11. Backend memeriksa role akun.
12. Jika akun bukan admin, akses ditolak dan sistem menampilkan pesan bahwa akun bukan akun admin.
13. Jika akun admin, backend mencocokkan password yang dimasukkan dengan password yang tersimpan.
14. Jika password salah, login ditolak dan sistem menampilkan pesan kesalahan.
15. Jika password benar, backend membuat JWT yang berisi identitas dan role admin.
16. Frontend menerima token, menyimpannya sebagai token admin, lalu mengarahkan admin ke panel admin.
17. Sebelum panel ditampilkan, frontend memverifikasi kembali token melalui backend.
18. Backend memeriksa keabsahan token dan role admin pada setiap permintaan ke endpoint admin.
19. Jika token valid dan role sesuai, admin dapat menggunakan panel admin.
20. Jika token tidak valid atau role tidak sesuai, sistem menolak permintaan dan mengarahkan admin kembali ke halaman login.

## 5. Alur Aktivitas di Panel Admin

Setelah berhasil masuk, sistem menampilkan panel admin dengan menu berikut:

- AI Analytics
- Dataset
- Training
- History
- Account Settings
- Logout

Admin dapat memilih salah satu menu. Setelah aktivitas pada menu selesai, admin dapat kembali memilih menu lain atau melakukan logout.

### 5.1 AI Analytics

1. Admin memilih menu **AI Analytics**.
2. Frontend meminta ringkasan performa model kepada backend.
3. Backend mengambil statistik model terbaru dari database.
4. Jika statistik tidak tersedia, backend mencoba membaca hasil evaluasi dan status training dari berkas ML service.
5. Sistem menampilkan informasi performa model, seperti accuracy, precision, recall, F1-score, jumlah dataset, confidence rata-rata, versi model, dan waktu training.
6. Jika data gagal dimuat, sistem menampilkan informasi error atau data yang belum tersedia.
7. Admin dapat kembali ke menu lain.

### 5.2 Dataset

1. Admin memilih menu **Dataset**.
2. Sistem menampilkan data dan kelas dataset yang tersedia.
3. Admin dapat menambahkan, memperbarui, atau menghapus data dataset sesuai kontrol yang tersedia pada halaman.
4. Frontend mengirim permintaan perubahan dataset ke backend.
5. Backend memvalidasi token admin dan memproses perubahan pada database atau penyimpanan file.
6. Jika proses berhasil, sistem memperbarui daftar dataset dan menampilkan pesan berhasil.
7. Jika validasi gagal atau terjadi masalah penyimpanan, sistem menampilkan pesan error dan data tidak dianggap berhasil diubah.
8. Admin dapat melanjutkan pengelolaan dataset atau memilih menu lain.

### 5.3 Training Model

1. Admin memilih menu **Training**.
2. Sistem menampilkan status atau informasi training model terakhir.
3. Admin memulai proses training apabila dataset sudah siap.
4. Frontend mengirim permintaan training ke backend.
5. Backend memvalidasi akses admin dan meneruskan proses ke ML service.
6. ML service memproses dataset dan menjalankan training model.
7. Selama proses berlangsung, sistem menampilkan status training.
8. Jika training berhasil, sistem menyimpan atau memperbarui informasi hasil training dan statistik model.
9. Sistem memperbarui tampilan analytics agar menggunakan hasil model terbaru.
10. Jika training gagal, sistem menampilkan status gagal dan pesan kesalahan.
11. Admin dapat mencoba kembali, melihat analytics, atau memilih menu lain.

### 5.4 History

1. Admin memilih menu **History**.
2. Sistem meminta riwayat klasifikasi kepada backend.
3. Backend mengambil data riwayat prediksi dan mengirimkannya ke frontend.
4. Sistem menampilkan daftar riwayat klasifikasi.
5. Sistem memperbarui data riwayat secara berkala selama halaman admin terbuka.
6. Admin dapat meninjau riwayat klasifikasi.
7. Jika admin memilih hapus riwayat, frontend mengirim permintaan penghapusan ke backend.
8. Backend menghapus riwayat prediksi.
9. Jika berhasil, frontend mengosongkan daftar riwayat dan menyegarkan data analytics.
10. Jika gagal, sistem mempertahankan data yang tampil dan mencatat atau menampilkan error.
11. Admin dapat kembali ke menu lain.

### 5.5 Account Settings dan Ubah Password

1. Admin memilih menu **Account Settings**.
2. Admin memasukkan password saat ini, password baru, dan konfirmasi password baru.
3. Sistem memeriksa kelengkapan data dan batas panjang password.
4. Sistem memeriksa apakah password baru dan konfirmasi password sama.
5. Sistem memeriksa kebijakan password baru, yaitu minimal 8 karakter dan mengandung huruf besar, huruf kecil, angka, serta simbol.
6. Sistem memeriksa apakah password saat ini benar.
7. Sistem memeriksa apakah password baru berbeda dari password lama.
8. Jika seluruh pemeriksaan berhasil, backend mengenkripsi password baru dan menyimpannya ke database.
9. Sistem menampilkan pesan bahwa password berhasil diperbarui.
10. Karena perubahan password mengharuskan sesi berakhir, sistem meminta admin untuk logout.
11. Admin keluar dari sesi dan kembali ke halaman login.

Jika salah satu pemeriksaan gagal, password tidak diubah dan sistem menampilkan pesan sesuai penyebab kegagalan. Akun admin lokal berbasis environment tidak dapat mengubah password melalui fitur ini.

### 5.6 Logout

1. Admin memilih tombol **Logout**.
2. Frontend menghapus token admin dari browser.
3. Frontend menghapus token dari konfigurasi request API.
4. Sistem mengarahkan admin ke halaman login.
5. Jika admin mencoba membuka panel kembali tanpa token yang valid, sistem meminta admin untuk login ulang.

## 6. Percabangan Kondisi yang Perlu Ditampilkan

- Data login kosong -> tampilkan pesan validasi dan tetap di halaman login.
- Email tidak ditemukan atau password salah -> login ditolak.
- Akun bukan admin -> akses ditolak.
- Konfigurasi JWT server tidak tersedia -> proses login atau validasi sesi gagal.
- Token tidak tersedia -> admin diarahkan ke login.
- Token tidak valid atau kedaluwarsa -> token dihapus dan admin diarahkan ke login.
- Token valid tetapi role bukan admin -> permintaan endpoint admin ditolak.
- Database atau ML service bermasalah -> tampilkan status gagal tanpa menganggap operasi berhasil.
- Password baru tidak memenuhi kebijakan -> password tidak diubah.
- Password baru sama dengan password lama -> password tidak diubah.
- Perubahan password berhasil -> admin harus logout dan login kembali.

## 7. Kondisi Akhir

- **Berhasil**: admin berada di panel admin dan dapat mengelola fitur sesuai menu yang dipilih.
- **Gagal autentikasi**: admin tetap berada di halaman login dengan pesan kesalahan.
- **Sesi berakhir**: token dihapus dan admin diarahkan ke halaman login.
- **Logout berhasil**: sesi admin dihapus dari frontend dan panel tidak dapat diakses tanpa login baru.

## 8. Ringkasan Urutan Diagram

`Mulai -> Buka Login Admin -> Cek Token -> Login atau Verifikasi Token -> Validasi JWT dan Role Admin -> Panel Admin -> Pilih Menu -> Jalankan Aktivitas -> Berhasil atau Tampilkan Error -> Pilih Menu Lain atau Logout -> Hapus Token -> Halaman Login -> Selesai`
