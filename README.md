# Klasifikasi Songket Palembang

> Aplikasi klasifikasi motif songket Sumatera Selatan berbasis citra untuk keperluan skripsi.

## 1. Ringkasan Proyek

Proyek ini adalah prototipe aplikasi full-stack yang mengklasifikasikan foto kain songket Sumatera Selatan menjadi kelas motif utama. Sistem ini terdiri dari tiga komponen utama:

- **Frontend**: antarmuka pengguna berbasis React, Vite, dan Tailwind CSS.
- **Backend**: API Express.js untuk otentikasi, manajemen dataset, dan komunikasi ke layanan ML.
- **ML Service**: layanan FastAPI untuk training, inferensi, evaluasi, dan heatmap klasifikasi menggunakan TensorFlow.

Proyek ini ditujukan untuk mendukung penelitian skripsi mengenai penerapan metode prototype dalam pengembangan sistem klasifikasi citra songket.

## 2. Tujuan Penelitian

Tujuan penelitian ini adalah:

- Membangun prototipe sistem klasifikasi songket berbasis citra.
- Menghubungkan proses upload gambar hingga prediksi dan visualisasi hasil.
- Mengevaluasi performa model menggunakan metrik klasifikasi standar.
- Mengimplementasikan metode prototype dalam pengembangan aplikasi.

## 3. Arsitektur Sistem

Arsitektur sistem terdiri dari tiga lapisan:

1. **Frontend**: mengirim gambar dan menampilkan hasil klasifikasi serta informasi kain.
2. **Backend**: menerima request dari frontend, memvalidasi input, lalu meneruskan ke ML service.
3. **ML Service**: memproses citra, menghasilkan prediksi kelas, confidence, dan heatmap.

Diagram alur utama:

- Pengguna mengunggah gambar -> Frontend -> Backend -> ML Service -> Backend -> Frontend

## 4. Fitur Utama

- Klasifikasi gambar songket menjadi kelas:
  - `Lepus`
  - `Limar`
  - `Polos`
  - `Rakam`
  - `Seler`
  - `Tabur`
- Halaman admin untuk login, manajemen dataset, dan training model.
- Endpoint evaluasi dan histori training.
- Heatmap explainability untuk menampilkan area penting pada gambar.
- Integrasi Supabase untuk penyimpanan data dan autentikasi admin.

## 5. Struktur Folder

- `frontend/` : aplikasi React + Vite + Tailwind.
- `backend/` : server Express.js dan route API.
- `ml_service/` : layanan FastAPI dan model TensorFlow.
- `sql/` : skrip database dan migrasi.
- `uploads/` : file upload explorer.
- `backend/.env.example`, `ml_service/.env.example` : contoh konfigurasi.

## 6. Metode Pengembangan: Prototype

Metode yang digunakan dalam penelitian ini adalah metode prototype. Tahapan yang dilalui:

1. **Komunikasi dan identifikasi kebutuhan**: memahami kebutuhan pengguna dan admin.
2. **Perencanaan cepat**: memilih arsitektur dan teknologi yang diperlukan.
3. **Desain cepat**: membuat alur kerja sistem dan wireframe halaman.
4. **Pembuatan prototype**: mengembangkan frontend, backend, dan ML service.
5. **Evaluasi prototype**: menguji fungsi dasar dan peluang perbaikan.
6. **Perbaikan**: menyesuaikan fitur, dataset, dan model berdasarkan hasil uji.

## 7. Dataset Penelitian

Dataset training disimpan di `ml_service/data/train/<kelas>/`.

Setiap kelas harus berisi gambar songket yang representatif dan difokuskan pada motif kain.
Gambar non-relevan atau latar yang berlebihan dapat mempengaruhi akurasi model.

### Kelas yang digunakan

- Songket Lepus
- Songket Limar
- Songket Polos
- Songket Rakam
- Songket Seler
- Songket Tabur

## 8. Rancangan Model Machine Learning

Model dibangun dengan pendekatan transfer learning menggunakan arsitektur **EfficientNetB0**.

### Proses utama

- Preprocessing gambar ke ukuran `180x180` piksel.
- Augmentasi data untuk meningkatkan variasi pelatihan.
- Training menggunakan optimizer `Adam` dan loss `sparse_categorical_crossentropy`.
- Evaluasi performa model pada data validasi.
- Penyimpanan model terlatih di `ml_service/model.h5`.

### Parameter pelatihan

- Ukuran gambar: `180 x 180`
- Batch size: `16`
- Epoch maksimum: `10`
- Validation split: `20%`
- Optimizer: `Adam`
- Base model: `EfficientNetB0`

## 9. Pengujian dan Evaluasi

Pengujian dilakukan dalam dua area:

### 9.1 Pengujian fungsional

- Upload gambar dan validasi file gambar.
- Prediksi hasil klasifikasi dan confidence.
- Login admin dan akses dashboard.
- Manajemen dataset dan training model.
- Pengambilan data evaluasi model.

### 9.2 Pengujian model

Metrik yang dipantau:

- Accuracy
- Precision
- Recall
- F1-score
- Confusion matrix
- Loss dan validation loss

## 10. Instalasi dan Konfigurasi

### 10.1 Backend

```powershell
cd backend
npm install
copy .env.example .env
```

Isi `backend/.env`:

```text
ML_SERVICE_URL=http://127.0.0.1:8000
SUPABASE_URL=<SUPABASE_URL>
SUPABASE_SERVICE_ROLE_KEY=<SUPABASE_SERVICE_ROLE_KEY>
ADMIN_EMAIL=<ADMIN_EMAIL>
ADMIN_PASSWORD=<ADMIN_PASSWORD>
JWT_SECRET=<JWT_SECRET>
CORS_ORIGINS=http://localhost:5173
```

### 10.2 Frontend

```powershell
cd frontend
npm install
```

Jika menggunakan deployment terpisah, set `VITE_API_URL` pada environment build.

### 10.3 ML Service

```powershell
cd ml_service
python -m venv .\venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

## 11. Menjalankan Aplikasi

1. Jalankan ML service:

```powershell
cd ml_service
.\venv\Scripts\Activate.ps1
python -m uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

2. Jalankan backend:

```powershell
cd backend
npm run start
```

3. Jalankan frontend:

```powershell
cd frontend
npm run dev
```

## 12. Endpoint API Penting

### ML Service

- `GET /analytics` - ringkasan statistik prediksi.
- `GET /training-history` - histori training.
- `GET /evaluation` - hasil evaluasi model.
- `GET /model-metrics` - metrik performa.
- `POST /predict` - prediksi gambar.
- `POST /generate-heatmap` - buat heatmap explainability.

### Backend

- `POST /api/predictions` - upload gambar dan klasifikasi melalui backend.
- `POST /api/admin/train` - jalankan training model.
- `GET /api/ml/analytics` - ambil data analitik.
- `GET /api/ml/training-history` - ambil histori training.
- `GET /api/ml/evaluation` - ambil hasil evaluasi.

## 13. Alur Sistem

### Alur prediksi

1. Pengguna mengunggah gambar lewat UI.
2. Frontend mengirim request ke backend.
3. Backend meneruskan gambar ke ML service.
4. ML service melakukan preprocessing dan prediksi.
5. Hasil dikirim kembali ke backend, lalu ke frontend.
6. Frontend menampilkan label, confidence, dan heatmap.

### Alur training

1. Admin login dan mengelola dataset.
2. Admin memicu proses training.
3. Backend memanggil endpoint training di ML service.
4. ML service melatih model menggunakan dataset di `ml_service/data/train`.
5. Model, metrik, dan histori disimpan.
6. Admin dapat melihat evaluasi dan status training.

## 14. Catatan Deployment

- Jangan commit file `.env`, model terlatih, heatmap, atau data sensitif ke Git.
- Jika menggunakan Docker, pastikan `model.h5` dan `labels.json` berada pada volume persistent.
- Untuk deployment produksi, gunakan `NODE_ENV=production` dan atur `CORS_ORIGINS` dengan benar.
- `VITE_*` environment hanya untuk variabel frontend yang aman.

## 15. Kontribusi dan Perbaikan

Perbaikan yang sudah dilakukan dalam proyek ini:

- Segmentasi fungsi backend dan validasi input.
- Pengurangan logging sensitif dalam produksi.
- Penyempurnaan routing API dan manajemen error.
- Integrasi Supabase untuk keamanan data admin.
- Penggunaan arsitektur layanan terpisah untuk ML.

## 16. Referensi Skripsi

Dokumentasi ini dapat digunakan sebagai lampiran atau bahan penulisan Bab 3 untuk menjelaskan:

- arsitektur sistem,
- alur kerja fitur,
- penerapan metode prototype,
- desain dataset,
- desain model ML,
- proses evaluasi, dan
- hasil implementasi prototipe.

## 17. Kontak Demo Admin

- Email: `admin@example.com`
- Password: `admin123`

> README ini disusun untuk memudahkan pemahaman proyek, presentasi skripsi, dan dokumentasi teknis bagi pengembang yang ingin menjalankan atau memperluas sistem.
