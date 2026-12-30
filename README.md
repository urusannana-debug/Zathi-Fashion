# Zathi Fashion

Marketplace editorial dengan frontend HTML, CSS, JavaScript, GSAP, ScrollTrigger, dan Lenis. Backend Node memakai PostgreSQL Supabase untuk katalog dan pesanan demo.

## Status

Katalog, kategori, varian, ongkir, dan checkout terhubung ke PostgreSQL ketika server dijalankan. Profil, wishlist, keranjang, dan riwayat tampilan masih disimpan di browser. Supabase Auth belum terintegrasi. Dashboard pada mode server menampilkan ringkasan katalog. Pengelolaan data database tersedia melalui skrip lokal. Akun nyata dan dashboard admin dengan akses terverifikasi masih memerlukan pekerjaan developer.

## 1. Menyiapkan koneksi

Gunakan Node.js 22 atau lebih baru dan pnpm. Jalankan dari folder proyek.

```text
pnpm install
Copy-Item .env.example .env
```

Isi `DATABASE_URL` di `.env` dengan connection string PostgreSQL proyek Supabase yang diberikan pengelola proyek. `PORT` dapat diubah sesuai kebutuhan. Contoh file tersedia di `.env.example`.

Setelah koneksi tersedia, buat tabel dan data demo.

```text
pnpm run migrate
pnpm start
```

Buka http://127.0.0.1:3000. Live Server tidak menyediakan API backend. Membuka file HTML langsung menjalankan mode demo browser.

## 2. Katalog

Kategori dan produk dibaca dari tabel `zathi.categories` dan `zathi.products`. Ukuran, warna, dan stok berada di `zathi.variants`. Toko menyediakan pencarian dan filter. Foto Zathi tersimpan di `assets/zathi`.

Harga, ukuran, stok, dan ongkir pada migrasi merupakan contoh untuk pengujian.

## 3. Akun

Profil demo dapat dipilih di halaman Login / Akun. Supabase Auth belum diterapkan. Registrasi dan login akun nyata masih menjadi pekerjaan developer.

## 4. Wishlist

Ikon hati menyimpan favorit di browser yang sedang digunakan. Sinkronisasi akun lintas perangkat belum tersedia.

## 5. Keranjang

Tambahkan varian dari detail produk. Jumlah dapat diubah atau barang dihapus. Keranjang tersimpan di browser.

## 6. Checkout

Isi nama, alamat contoh, dan wilayah pengiriman. Backend mengambil harga dan ongkir dari database, menghitung total, mencatat pesanan beserta detailnya, lalu mengurangi stok. Pembayaran hanya simulasi.

## 7. Pengelolaan data

Dashboard demo menampilkan ringkasan produk dari database. Untuk pengelolaan lokal melalui skrip, salin dan sesuaikan `database/produk-contoh.json`.

```text
node --env-file-if-exists=.env scripts/manage.js product database/produk-contoh.json
node --env-file-if-exists=.env scripts/manage.js status ID_ORDER Diproses
```

Skrip produk memperbarui produk dan varian berdasarkan ID. Varian lama yang tidak tercantum tidak dihapus. Status order yang tersedia ialah Baru, Diproses, Dikirim, Selesai, dan Dibatalkan.

## 8. Pengujian

```text
pnpm test
```

Tes otomatis memakai data dan koneksi database tiruan untuk memeriksa total, ongkir, stok, penyimpanan order, dan pembatalan transaksi. Pengujian integrasi dengan Supabase memerlukan koneksi proyek yang sebenarnya.
