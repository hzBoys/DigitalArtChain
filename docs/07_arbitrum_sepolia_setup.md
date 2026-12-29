# Menjalankan ProofOfExistence di Arbitrum Sepolia

Panduan ini memakai MetaMask untuk deploy, sehingga proyek tidak perlu menyimpan private key. Satu kontrak dipakai bersama oleh semua pengguna website. Arbitrum Sepolia memakai chain ID `421614`, RPC `https://sepolia-rollup.arbitrum.io/rpc`, dan explorer `https://sepolia.arbiscan.io` ([informasi jaringan resmi Arbitrum](https://docs.arbitrum.io/chain-info)).

**Kontrak bersama sudah aktif:** `0x2F5fC1DBCf5709c48484c46180F7bDe5d9F63505`, blok deploy `342219152`, [transaksi deploy](https://sepolia.arbiscan.io/tx/0x060df98d2cd8820fd034204fba318a9ac3a73cdd2251795a4843374341f085fd). `.env.example` sudah berisi nilai ini. Langsung lanjut ke langkah 5 untuk mendaftarkan karya. Langkah 2–4 di bawah hanya untuk membuat registri baru.

## 1. Siapkan proyek dan uji kontrak secara lokal

Gunakan Node.js 22.x dan pnpm versi di `package.json`. Dari direktori proyek:

```powershell
pnpm install
pnpm contract:compile
pnpm contract:test
Copy-Item .env.example .env.local
```

Tes memakai Ganache lokal: tidak memerlukan MetaMask, RPC publik, atau test ETH. Tes memeriksa kesesuaian artifact dengan source, pendaftaran privat/publik, hasil verifikasi, event galeri, tanda tangan salah, hash kosong, dan klaim hash ganda. Kompilasi memakai target EVM Shanghai agar bytecode yang diuji sama dengan bytecode yang di-deploy oleh website.

Jika launcher `pnpm` pada komputer ini gagal dibuka, jalankan perintah yang sama dengan awalan `npx --yes pnpm@12.3.4`, misalnya `npx --yes pnpm@12.3.4 contract:test`.

## 2. Siapkan jaringan dan test ETH

1. Pasang dan buka MetaMask. Gunakan wallet khusus pengujian.
2. Jika membuat registri **baru**, pastikan `.env.local` memuat `NEXT_PUBLIC_USE_MOCK_CONTRACT=false`, ubah `NEXT_PUBLIC_ENABLE_CONTRACT_DEPLOY=true`, lalu kosongkan `NEXT_PUBLIC_CONTRACT_ADDRESS` dan `NEXT_PUBLIC_CONTRACT_START_BLOCK` sampai deploy selesai. Untuk memakai kontrak bersama yang sudah aktif, biarkan nilai dari `.env.example`.
3. Dapatkan **ETH di Arbitrum Sepolia** untuk gas deploy dan pendaftaran. Rujuk [daftar faucet resmi Arbitrum](https://docs.arbitrum.io/chain-info). Jika faucet memberi ETH di Ethereum Sepolia, pindahkan ke Arbitrum Sepolia melalui [panduan bridge resmi](https://docs.arbitrum.io/arbitrum-bridge/quickstart). Jangan mengirim ETH mainnet untuk tes ini.

## 3. Deploy satu kontrak melalui website

1. Jalankan `pnpm dev`, lalu buka `http://localhost:3000/register`.
2. Klik **Connect Wallet**. Jika MetaMask belum berada di Arbitrum Sepolia, aplikasi langsung meminta perpindahan atau penambahan jaringan. Setujui permintaan MetaMask. Jika dibatalkan, tombol di form tetap dapat meminta perpindahan saat Anda mendaftar.
3. Pastikan wallet memiliki test ETH **pada Arbitrum Sepolia**.
4. Pada panel **Kontrak registri belum aktif**, klik **Deploy kontrak** dan setujui transaksi di MetaMask.
5. Setelah transaksi dikonfirmasi, salin **alamat kontrak** dan **blok deploy** yang muncul di panel. Buka alamat kontrak di Arbiscan Sepolia dan pastikan ada transaksi pembuatan kontrak yang berhasil.

Deployment dari panel hanya tersimpan selama sesi browser tersebut. Langkah berikutnya membuat semua pengunjung memakai alamat yang sama.

## 4. Aktifkan kontrak untuk seluruh website

Isi dua baris berikut di `.env.local` dengan hasil langkah 3:

```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0xALAMAT_KONTRAK_HASIL_DEPLOY
NEXT_PUBLIC_CONTRACT_START_BLOCK=NOMOR_BLOK_DEPLOY
NEXT_PUBLIC_ENABLE_CONTRACT_DEPLOY=false
```

Jalankan `pnpm contract:check` untuk memastikan RPC, kode kontrak, fungsi `verifyWork`, dan blok deploy benar. Hentikan lalu jalankan ulang `pnpm dev`. Variabel `NEXT_PUBLIC_*` dibaca saat Next.js membangun aplikasi; pada hosting, masukkan nilai yang sama di pengaturan environment lalu deploy ulang website. Jangan mengganti alamat kontrak setelah pengguna mulai mendaftar kecuali memang ingin membuat registri baru: catatan pada kontrak lama tidak otomatis muncul di registri baru.

## 5. Coba pendaftaran dan verifikasi

1. Di `/register`, pilih file master. SHA-256 dihitung di browser; file master tidak diunggah.
2. Biarkan toggle galeri **mati** untuk percobaan pertama. Klik **Tanda tangani & catat**, setujui tanda tangan dan transaksi di MetaMask.
3. Tunggu sertifikat menampilkan hash transaksi. Periksa transaksi di Arbiscan Sepolia.
4. Salin hash SHA-256 ke `/verify`, klik **Periksa**, lalu muat ulang halaman dan periksa lagi. Pencatat serta timestamp harus tetap muncul. Coba hash yang sama dengan wallet lain; kontrak harus menolaknya.
5. Untuk mencoba galeri, buat akun Pinata, buat API key dengan izin unggah file publik di [halaman API Keys Pinata](https://app.pinata.cloud/developers/api-keys), lalu simpan JWT sebagai `PINATA_JWT` di environment server. Restart website, daftarkan **file baru** dengan toggle galeri aktif, lalu buka `/gallery` setelah transaksi dikonfirmasi. Hanya preview ber-watermark yang dikirim ke Pinata. [Panduan API key Pinata](https://docs.pinata.cloud/api-reference/introduction)

`PINATA_JWT` adalah rahasia server: jangan tambahkan awalan `NEXT_PUBLIC_` dan jangan commit `.env.local`. Jika upload IPFS gagal atau transaksi ditolak setelah upload, preview bisa sudah berada di IPFS meskipun karya belum terdaftar di kontrak. Untuk registrasi privat, biarkan toggle galeri mati.

## 6. Deploy website ke Vercel

Hubungkan repository GitHub ini ke Vercel sebagai proyek Next.js. Pada **Project Settings → Environment Variables**, masukkan variabel berikut untuk Production dan Preview sebelum build:

| Variabel | Nilai |
| --- | --- |
| `NEXT_PUBLIC_USE_MOCK_CONTRACT` | `false` |
| `NEXT_PUBLIC_ENABLE_CONTRACT_DEPLOY` | `false` |
| `NEXT_PUBLIC_CONTRACT_ADDRESS` | Alamat kontrak dari langkah 3 |
| `NEXT_PUBLIC_CONTRACT_START_BLOCK` | Nomor blok deploy dari langkah 3 |
| `NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC` | `https://sepolia-rollup.arbitrum.io/rpc` atau RPC publik lain yang mendukung CORS dan histori event |
| `NEXT_PUBLIC_EXPLORER_URL` | `https://sepolia.arbiscan.io` |
| `NEXT_PUBLIC_PINATA_GATEWAY` | `https://gateway.pinata.cloud/ipfs` atau gateway publik khusus |
| `PINATA_JWT` | JWT Pinata, **Secret** server, tanpa prefiks `NEXT_PUBLIC_` |

Pastikan JWT Pinata memiliki izin unggah file publik. Route `/api/ipfs/upload` berjalan sebagai fungsi Node.js Vercel dan mengunggah preview WebP ke Pinata; file master tetap diproses di browser. Jika JWT belum tersedia, pendaftaran privat tetap berfungsi, tetapi toggle galeri akan menghasilkan pesan konfigurasi. Alamat dan blok kontrak bersama tersedia sebagai default publik di source, sehingga website tetap terhubung saat dua variabel kontrak belum diimpor. Tetap masukkan seluruh variabel di **Project Settings → Environment Variables** untuk Production dan lakukan **deploy baru** setelah mengubahnya: `NEXT_PUBLIC_*` dimasukkan ke bundle browser saat build. Mengunggah `.env.local` sebagai file proyek tidak sama dengan mengatur variabel untuk build Vercel.

Vercel meng-host website dan API upload. Blok Arbitrum Sepolia dibuat oleh jaringannya; ketika pengguna menyetujui `registerWork` di MetaMask dan transaksi berhasil, catatan karya masuk ke blok tersebut. Setiap pengguna yang mendaftarkan karya memerlukan test ETH Arbitrum Sepolia untuk gas.

## Kendala umum

| Gejala | Pemeriksaan |
| --- | --- |
| Tombol deploy tidak aktif | Hubungkan MetaMask dan pindah ke Arbitrum Sepolia. |
| Saldo tidak cukup | Pastikan test ETH berada di **Arbitrum Sepolia**, bukan hanya Ethereum Sepolia. |
| `max fee per gas less than block base fee` | Harga dasar gas naik di antara tampilan MetaMask dan pengiriman transaksi. Versi aplikasi terbaru mengambil harga terbaru dan memberi ruang perubahan. Jika masih terjadi, periksa apakah MetaMask memakai batas gas kustom yang terlalu rendah, lalu ulangi pendaftaran dengan file yang sama setelah memeriksa `/verify`. Batas `maxFeePerGas` bukan biaya yang pasti dibayar. |
| MetaMask menolak transaksi dengan kode `4100` setelah jaringan baru ditambahkan | Di MetaMask, putuskan koneksi situs `127.0.0.1:3000` pada **Connected sites**, muat ulang halaman, lalu hubungkan akun kembali saat Arbitrum Sepolia sudah aktif. |
| Kontrak tidak ditemukan setelah refresh | Isi alamat dan blok deploy di `.env.local`, lalu restart server. |
| Hash tidak terlihat di galeri | Registrasi harus memakai toggle galeri dan `PINATA_JWT` harus tersedia. Registrasi privat tetap dapat dicek di `/verify`. |
| Verifikasi gagal mengambil data | Periksa RPC, alamat kontrak, dan koneksi internet. |
