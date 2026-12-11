# SportApp — Backend REST API UAS Interoperabilitas

Backend Node.js + Express 5 + Prisma 6 + MySQL. Dikembangkan dari proyek awal tanpa menghapus migrasi tabel User. Scope: register, login, profil, CRUD lapangan, JWT, role admin/user, dokumentasi OpenAPI dan Postman. Booking, jadwal, pembayaran, Laravel dan Flutter tidak termasuk paket ini.

## 1. Menjalankan di Windows / Laragon

1. Ekstrak ZIP, buka terminal Laragon atau VS Code pada folder `backend-express`.
2. Pastikan Node.js 22 LTS (22.16.0 atau lebih baru dalam seri 22), npm dan MySQL aktif. Cek `node -v` dan `npm -v`.
3. Jalankan `npm ci` untuk memasang dependency sesuai package-lock. Jika menggunakan Windows, Prisma akan menyiapkan binary Windows. Koneksi internet diperlukan untuk instalasi dependency/engine.
4. Salin `.env.example` menjadi `.env` (CMD: `copy .env.example .env`, PowerShell: `Copy-Item .env.example .env`). Jika kamu memakai folder lama, pertahankan konfigurasi database dari `.env` lama, tetapi gunakan JWT secret acak baru.
5. Buat database kosong jika belum ada melalui HeidiSQL/phpMyAdmin atau MySQL CLI:
   ```sql
   CREATE DATABASE IF NOT EXISTS sportapp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
   Jika database proyek awal sudah ada, pakai nama database tersebut (jangan reset). Sesuaikan `DATABASE_URL` dengan user, password, host, port, dan nama DB asli. Contoh Laragon root tanpa password: `mysql://root:@localhost:3306/sportapp`. Password dengan karakter khusus dalam URL harus di-percent-encode.
6. Buat JWT secret dengan perintah:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Tempel hasilnya ke `JWT_SECRET` di `.env`. Isi `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimal 8 karakter, maksimal 72 byte; gunakan password demo unik yang kuat). Jangan commit `.env` atau membagikan JWT/password admin.
7. Jalankan:
   ```bash
   npm run db:migrate
   npm run db:generate
   npm run seed:admin
   npm run dev
   ```
   `db:migrate` memakai `prisma migrate deploy` dan menjalankan migrasi yang belum diterapkan. `seed:admin` hanya membuat admin jika email belum dipakai; tidak menaikkan role user yang sudah ada atau mereset password admin lama. Untuk menjalankan tanpa nodemon, `npm start`.
8. Akses `http://localhost:3000/api` (health check), `http://localhost:3000/api/docs` (Swagger UI membutuhkan internet untuk aset CDN), atau `http://localhost:3000/api/openapi.json` (spesifikasi lokal).

**Database yang sudah pernah dimigrasikan:** backup dahulu, pertahankan URL database lama dan jalankan migrasi di atas. Jika tabel dibuat manual tanpa riwayat Prisma, jangan jalankan reset; periksa skema dan lakukan baselining bila sesuai. Jika memilih impor `database/sportapp.sql` ke database kosong (alternatif untuk berkas pengumpulan), jangan menjalankan `db:migrate` lagi tanpa baseline. Untuk database hasil impor yang sama persis dengan skema ini, jalankan `npx prisma migrate resolve --applied 20261211065547_init` dan `npx prisma migrate resolve --applied 20261211090000_add_court` sebelum migrasi berikutnya; lalu generate dan seed. Cara termudah adalah migrasi Prisma saja, tanpa impor SQL. SQL berisi skema tanpa data pribadi atau akun admin; akun admin dibuat melalui seed.

## 2. Kontrak API

Base URL: `http://localhost:3000/api`. Content-Type: application/json untuk POST/PUT/PATCH. Semua response API bisnis menggunakan `{ "success": true/false, "message": "...", "data": ... }` (`data` tidak selalu ada). Endpoint profil dan lapangan memerlukan `Authorization: Bearer <token>`.

| Method | Path (setelah /api) | Hak akses | Sukses |
|---|---|---|---|
| GET | / | Publik | 200 |
| POST | /auth/register | Publik (role user) | 201 |
| POST | /auth/login | Publik | 200 |
| GET | /auth/me | Admin/User | 200 |
| GET | /lapangan | Admin/User | 200 |
| GET | /lapangan/:id | Admin/User | 200 |
| POST | /lapangan | Admin | 201 |
| PUT | /lapangan/:id | Admin | 200 |
| PATCH | /lapangan/:id | Admin | 200 |
| DELETE | /lapangan/:id | Admin | 200 |

Register body:
```json
{"name":"Budi","email":"budi@example.com","password":"DemoUser123!"}
```
Login body:
```json
{"email":"budi@example.com","password":"DemoUser123!"}
```
Token berada di `data.token`, role di `data.user.role`; token berlaku 24 jam. Login admin menggunakan email/password dari seeding. Registrasi tidak boleh menetapkan role admin. Password di-hash bcrypt; role diverifikasi lagi dari DB pada setiap request terproteksi. Jangan menaruh JWT di URL atau log. Laravel simpan token di session server-side dan Flutter gunakan secure storage; gunakan HTTPS di deployment.

Body tambah/PUT lapangan:
```json
{
  "name":"Lapangan Futsal A",
  "sportType":"Futsal",
  "location":"Banyuwangi",
  "pricePerHour":100000,
  "description":"Lapangan indoor",
  "isActive":true
}
```
Field wajib: name, sportType, location, pricePerHour (integer rupiah nonnegatif). description opsional/null, isActive opsional default true. PUT mensyaratkan keempat field wajib; field opsional yang tidak dikirim tetap tidak berubah. PATCH memperbarui field yang dikirim. GET menampilkan semua lapangan, termasuk nonaktif (agar demo kedua role konsisten); DELETE menghapus permanen. Error: 400 input salah, 401 token/login salah, 403 akses ditolak, 404 tidak ditemukan, 409 duplikat, 500 server.

## 3. Integrasi Laravel dan Flutter

Laravel `.env`: `SPORT_API_URL=http://127.0.0.1:3000/api`. Flutter Android emulator: `http://10.0.2.2:3000/api`. Pada perangkat fisik, ganti host dengan IP LAN komputer backend, sambungkan Wi-Fi yang sama, izinkan port 3000 pada firewall jaringan privat. Konfigurasi izin internet/HTTP lokal pada Android/iOS bila diperlukan; jangan menonaktifkan pengamanan HTTP secara global untuk produksi. Laravel/Flutter jangan CRUD langsung ke MySQL. Gunakan endpoint dan nama field persis sesuai kontrak.

Contoh Laravel (controller, setelah login token disimpan di session):
```php
$response = Http::withToken(session('api_token'))->acceptJson()
    ->get(config('services.sportapi.url').'/lapangan');
$lapangan = $response->throw()->json('data');
```
Tambahkan `'sportapi' => ['url' => env('SPORT_API_URL')]` sebagai key string di `config/services.php` dan import `Illuminate\Support\Facades\Http`. Untuk login, POST JSON ke `/auth/login` dan simpan `data.token` ke session.

Contoh Flutter (package `http`, token dari secure storage):
```dart
final res = await http.get(Uri.parse('$baseUrl/lapangan'), headers: {
  'Authorization': 'Bearer $token', 'Accept': 'application/json'
});
if (res.statusCode != 200) { throw Exception('Gagal mengambil lapangan'); }
final data = jsonDecode(res.body)['data'] as List;
```
Import `dart:convert` dan `package:http/http.dart` as `http`. Untuk membuat, edit, hapus, login dengan akun admin pada kedua client. User biasa hanya dapat membaca. Sesudah mutasi, lakukan GET ulang/refresh pada client lain agar data terbaru tampil. Tidak ada realtime push dalam scope ini.

## 4. Postman dan Swagger

- Import `docs/SportApp.postman_collection.json` ke Postman.
- Pada collection Variables isi `base_url`, `admin_email`, `admin_password` sesuai `.env` lokal. Simpan sebagai nilai lokal; jangan share credential atau token hasil pengujian.
- Jalankan collection Runner secara berurutan. Register membuat email uji unik, login otomatis menyimpan JWT, create menyimpan ID, dan request lanjutan menggunakannya. Satu akun user demo tetap ada setelah run; lapangan demo dihapus pada akhir run. Gunakan database uji.
- Collection berisi 21 request dengan pemeriksaan status dan beberapa assertion isi. Screenshot hasil Runner yang benar-benar dijalankan untuk laporan.
- Swagger UI: buka `/api/docs`, jalankan login, salin `data.token`, klik Authorize dan masukkan token tanpa prefix Bearer. Untuk dokumentasi offline, gunakan `docs/openapi.json` dengan aplikasi Swagger/OpenAPI lokal.

## 5. Pengujian dan demonstrasi

`npm test` menjalankan pengujian HTTP dengan Express asli, bcrypt asli, JWT asli dan test double Prisma berbasis memori. 22 subtest lulus saat paket ini dibuat (23 hitungan Node termasuk parent test). Lihat `docs/test-results.txt`. Pengujian ini tidak membuktikan koneksi MySQL, migrasi, seeding, Postman Runner, atau sinkronisasi Laravel/Flutter; lakukan pengujian langsung setelah setup.

Demonstrasi integrasi yang disarankan: login admin pada Laravel dan Flutter; buat data dari Laravel, refresh Flutter dan tunjukkan data; ubah harga dari Flutter, refresh Laravel; hapus dari salah satu client dan refresh client lain; login user dan buktikan operasi mutasi menghasilkan 403. Gunakan akun dan database uji. Lampirkan screenshot aplikasi dan hasil Postman yang asli.

## 6. Struktur paket

- `src/app.js`: konfigurasi server, routing, Swagger, handler error
- `src/config/database.js`: Prisma client
- `src/controllers`: auth dan court
- `src/middleware/auth.js`: JWT dan otorisasi role
- `src/routes`: route API
- `src/utils/http.js`: validasi, format respons dan penanganan error
- `prisma`: schema dan migrasi
- `scripts/seed-admin.js`: pembuatan admin
- `database/sportapp.sql`: skema SQL alternatif untuk pengumpulan
- `docs/openapi.json`, `docs/SportApp.postman_collection.json`: dokumentasi dan pengujian manual
- `test/api.test.js`: tes otomatis

Catatan: konfigurasi CORS terbuka untuk praktikum lokal. Batasi origin, tambah rate limiting login/register, gunakan HTTPS dan manajemen secret yang benar sebelum deployment publik. Tidak menyertakan node_modules, .git, atau .env asli agar ZIP ringan, aman dan lintas OS.
