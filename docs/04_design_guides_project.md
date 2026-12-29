# 04. Design Guides Project (UI/UX System)
**Proyek:** Sistem Registrasi Hak Cipta Karya Digital (*Proof of Existence*)
**Versi Dokumen:** 2.1 (+ Halaman Galeri Seniman Terverifikasi)
**Konsep Visual:** *Gallery-Grade Editorial Brutalism* (Minimalis, Kontras Tinggi, Presisi Kriptografi)

---

## 1. Filosofi Desain
Mengusung estetika galeri seni digital modern dengan kanvas putih bersih (`#FFFFFF`), tipografi editorial tegas, garis batas hitam presisi (`1.5px solid #0A0A0A`), bayangan keras (*hard offset shadow*), serta aksen warna fungsional untuk menandai status kriptografi dan verifikasi *on-chain*.

---

## 2. Design Tokens (Tailwind CSS Ready)

### A. Palet Warna (*Color System*)
| Token Name | Hex Code | Tailwind Class | Fungsi Penggunaan |
| :--- | :--- | :--- | :--- |
| **Canvas Pure** | `#FFFFFF` | `bg-white` | Latar belakang utama halaman. |
| **Surface Subtle** | `#F8F9FA` | `bg-[#F8F9FA]` | Latar belakang kartu area kerja (*Dropzone*, panel metadata, kartu galeri). |
| **Ink Primary** | `#0A0A0A` | `text-[#0A0A0A]` / `border-[#0A0A0A]` | Teks judul, tombol solid utama, dan garis batas komponen. |
| **Ink Muted** | `#52525B` | `text-zinc-600` | Subjudul, instruksi langkah, dan label sekunder. |
| **Accent Acid** | `#E8FF00` | `bg-[#E8FF00]` | Sorotan *badge* aktif, penanda langkah *stepper*, highlight teknis. |
| **Accent Cobalt** | `#0066FF` | `text-[#0066FF]` | Tautan *Block Explorer* (Arbiscan) & indikator jaringan Arbitrum. |
| **Status Verified** | `#10B981` | `bg-emerald-500` / `text-emerald-700` | Dompet terhubung, karya terverifikasi sah, transaksi sukses. |
| **Status Alert** | `#EF4444` | `bg-red-500` / `text-red-700` | Peringatan duplikasi hash (*Atomicity*), salah jaringan, error. |

### B. Tipografi (*Typography*)
Wajib dimuat melalui `next/font/google` pada `src/app/layout.tsx`:
1. **Display / Headings:** `Space Grotesk` (Weights: `600`, `700`) — *letter-spacing: `-0.03em`*.
2. **Body / UI Controls:** `Inter` (Weights: `400`, `500`, `600`).
3. **Cryptographic Strings:** `JetBrains Mono` (Weights: `400`, `500`) — Wajib digunakan untuk seluruh `fileHash`, `walletAddress`, `signature`, dan `txHash`.

### C. Elevation & Borders
* **Standard Card Border:** `border-[1.5px] border-[#0A0A0A] rounded-xl`
* **Hard Offset Shadow:** `shadow-[4px_4px_0px_0px_#0A0A0A]`
* **Interactive Hover Lift:** `hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[6px_6px_0px_0px_#0A0A0A] transition-all`

---

## 3. Spesifikasi Komponen Kunci

### 1. Top Navigation Bar (`Navbar.tsx`)
* **Kiri:** Logo **KaryaChain** (atau **ARKHE // PoE**) + badge `TESTNET`.
* **Tengah:** Link navigasi: `Beranda` (`/`), `Daftar Karya` (`/register` atau section utama), `Verifikasi` (`/verify`), dan `Galeri` (`/gallery`).
* **Kanan:** Badge indikator jaringan (`● Arbitrum Sepolia`) + Tombol solid hitam **"Connect MetaMask"** (berubah menjadi pill alamat dompet `0x71C4...89A2` saat terhubung).

### 2. Local File Dropzone & Opt-In Gallery Toggle (`FileDropzone.tsx`)
* Area *Drag & Drop* dengan garis putus-putus tegas dan *badge* privasi: *"Diproses 100% Lokal di Browser (File Master Tidak Diunggah)"*.
* Panel kanan menampilkan kotak hasil **SHA-256 (`bytes32`)** dalam font `JetBrains Mono` + status pre-check (`Belum Terdaftar — Siap Dicatat`).
* **Toggle Opt-In Galeri:** Switch interaktif bertuliskan **"Tampilkan Preview di Galeri Publik (IPFS)"**. Jika diaktifkan, muncul 2 input opsional: **Judul Karya** dan **Kategori** (*Ilustrasi*, *Fotografi*, *Audio & Musik*, *Video*) serta info bahwa *preview* akan diberi *watermark* otomatis.

### 3. Sertifikat Bukti Digital (`ReceiptModal.tsx`)
* Menampilkan status `TERCATAT PERMANEN DI BLOCKCHAIN`, `Alamat Kreator`, `Hash File SHA-256`, `Timestamp Blok`, `Tanda Tangan ECDSA`, `Jaringan`, serta tombol **"Unduh Sertifikat (JSON / PDF)"** dan **"Lihat Transaksi di Arbiscan ↗"**.

### 4. Halaman Galeri Seniman (`GalleryGrid.tsx` & `ArtworkCard.tsx`)
* **Header & Filter Bar:**
  * Judul tegas **"Galeri Karya Terverifikasi"**.
  * Pill filter kategori: `Semua`, `Ilustrasi`, `Fotografi`, `Audio & Musik`, `Video` (pill aktif berlatar `#0A0A0A` teks putih).
  * Kolom pencarian (*search bar*): *"Cari alamat wallet atau hash SHA-256..."*.
* **Kartu Karya (`ArtworkCard.tsx`):**
  * Grid responsif (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6`).
  * Frame gambar rasio `1:1` atau `4:3` dengan *badge* melayang di pojok kiri atas: `IPFS Preview • Verified On-Chain`.
  * Metadata di bawah gambar: Judul karya (bold), Alamat Kreator (`Oleh: 0x71C4...89A2`), Timestamp blok, *pill* potongan `SHA-256: 0x9f86...037f`, dan tombol outline penuh **"Cek Bukti On-Chain ↗"** yang membuka detail verifikasi atau Arbiscan.

---

## 4. Responsivitas & Aksesibilitas
* **Mobile (`< 768px`):** Layout bertumpuk vertikal (*single column*), string hash menggunakan `break-all`.
* **Desktop (`>= 1024px`):** Kontainer utama `max-w-6xl mx-auto px-6`.
* **Kontras:** Seluruh kombinasi teks dan latar memenuhi standar WCAG AA (rasio kontras $\ge 4.5:1$).