# 01. Product Requirements Document (PRD)
**Proyek:** Sistem Registrasi Hak Cipta Karya Digital Berbasis Blockchain (*Proof of Existence*)
**Versi Dokumen:** 2.1 (AI-Agent-Ready Specification + Opt-In IPFS Artist Gallery)
**Target Jaringan:** Arbitrum Sepolia Testnet (Layer-2 EVM)
**Fokus Fase 1:** Website Frontend (*Creation & Registration*) + Integrasi MetaMask + Galeri Seniman Opt-In

---

## 1. Ringkasan Eksekutif & Konteks Masalah
Permohonan pencatatan hak cipta ke DJKI melonjak 30 kali lipat dari 5.973 (2015) menjadi 178.138 (2024). Kreator digital independen (ilustrator, fotografer, desainer, musisi, pembuat video) menghadapi tiga hambatan utama:
1. **Biaya & Friksi Konvensional:** Pencatatan resmi membutuhkan biaya Rp200.000 per permohonan.
2. **Kerentanan Bukti Lokal:** Bukti buatan sendiri (*file metadata*, tangkapan layar) mudah dimanipulasi dan tidak bersifat netral (contoh kasus: ilustrator Kathrin Honesta yang gagal menuntut penurunan mural jiplakan karyanya).
3. **Krisis Kepercayaan Antar Pihak:** Kreator, penyalin, platform distribusi, DJKI, dan hakim tidak saling percaya karena ketiadaan cap waktu (*timestamp*) yang netral dan tidak dapat diubah.

**Solusi Produk:** Membangun DApp *Proof of Existence* berbasis blockchain publik yang memungkinkan kreator mencatat sidik jari kriptografi (**SHA-256**) karyanya secara langsung (*Full Disintermediation*), murah, permanen (*immutable*), dapat diverifikasi publik secara gratis, serta menyediakan **Galeri Seniman Opt-In** berbasis IPFS/Pinata bagi kreator yang ingin memamerkan *preview* karyanya secara terdesentralisasi.

---

## 2. Prinsip Produk (Non-Negotiable Rules)
AI Agent wajib mematuhi 5 prinsip berikut dalam setiap keputusan implementasi:
1. **Full Disintermediation:** Tidak ada database SQL/NoSQL terpusat, tidak ada sistem login email/password, dan tidak ada peran admin (`onlyOwner`).
2. **Master File Zero Upload (Privasi File Asli):** File master resolusi asli **tidak pernah** diunggah ke server maupun IPFS. Hash SHA-256 (`bytes32`) wajib selalu dihitung 100% lokal dari file master di browser. Hanya versi *preview* terkompresi & ber-*watermark* yang diunggah ke IPFS jika kreator mengaktifkan *toggle* Galeri Publik.
3. **Tokenless Model:** Sistem tidak menerbitkan token ERC-20/ERC-721 khusus. Pengguna hanya membayar *gas fee* native (ETH Faucet Arbitrum Sepolia) saat transaksi tulis.
4. **No Oracle:** Seluruh validasi murni menggunakan input kriptografi pengguna (`_hash`, `_sig`) dan variabel blok (`msg.sender`, `block.timestamp`).
5. **1 Hash = 1 Pemilik Pertama (Atomicity):** Klaim ganda atas hash yang sama wajib ditolak secara atomis oleh *Smart Contract*.

---

## 3. Spesifikasi Kebutuhan Fungsional & Kriteria Penerimaan (Acceptance Criteria)

### F-01: Connect MetaMask & Network Guard (P0 - Prioritas Utama)
* **Deskripsi:** Menghubungkan aplikasi web ke ekstensi dompet MetaMask pengguna dan memastikan jaringan aktif adalah **Arbitrum Sepolia Testnet** (`Chain ID: 421614` / `0x66eee`).
* **Acceptance Criteria (Given-When-Then):**
  * **AC-01.1:** *Given* pengguna belum menginstal MetaMask, *When* pengguna klik "Connect MetaMask", *Then* UI menampilkan modal/pesan error jelas dengan tautan instalasi resmi MetaMask.
  * **AC-01.2:** *Given* MetaMask terinstal dan berada di jaringan selain Arbitrum Sepolia, *When* pengguna terhubung, *Then* sistem otomatis memicu `wallet_switchEthereumChain` ke `0x66eee` (atau `wallet_addEthereumChain` jika jaringan belum terdaftar di MetaMask).
  * **AC-01.3:** *Given* pengguna mengganti akun atau memutus koneksi di ekstensi MetaMask, *When* event `accountsChanged` atau `chainChanged` terpicu, *Then* state UI diperbarui secara *real-time* tanpa perlu *reload* halaman manual.

### F-02: Local Browser SHA-256 Hashing (P0)
* **Deskripsi:** Menghitung hash SHA-256 dari berkas karya digital master (gambar, audio, video, dokumen) secara lokal menggunakan *Web Crypto API*.
* **Acceptance Criteria:**
  * **AC-02.1:** *Given* pengguna memilih/menarik file ke *Dropzone*, *When* file diproses oleh `crypto.subtle.digest('SHA-256', arrayBuffer)`, *Then* UI menampilkan hasil hash tepat 66 karakter (`0x` diikuti 64 karakter heksadesimal lowercase) yang kompatibel dengan tipe `bytes32` Solidity.
  * **AC-02.2:** *Given* pengguna mengunggah file yang identik dua kali, *When* hashing selesai, *Then* output hash harus 100% deterministik dan identik.

### F-03: Pre-Check Duplikasi On-Chain (P0)
* **Deskripsi:** Mengecek status keberadaan hash di blockchain sebelum kreator diminta menandatangani pesan atau membayar gas.
* **Acceptance Criteria:**
  * **AC-03.1:** *Given* hash `bytes32` selesai dihitung, *When* sistem memanggil fungsi baca `verifyWork(_hash)`, *Then* jika `timestamp > 0`, tombol registrasi dinonaktifkan dan UI menampilkan status **"Sudah Terdaftar"** beserta alamat pemilik pertama dan waktu pencatatan.
  * **AC-03.2:** *Given* `timestamp == 0`, *Then* tombol **"Sign & Register Work"** diaktifkan.

### F-04: Cryptographic Signing (`personal_sign`) (P0)
* **Deskripsi:** Mengikat identitas dompet kreator dengan hash karya melalui tanda tangan ECDSA.
* **Acceptance Criteria:**
  * **AC-04.1:** *Given* dompet terhubung di Arbitrum Sepolia dan karya belum terdaftar, *When* kreator klik "Sign & Register Work", *Then* MetaMask memunculkan popup tanda tangan (`personal_sign`) atas hash karya untuk menghasilkan `_sig` (`bytes`).
  * **AC-04.2:** *Given* kreator menekan "Reject" pada popup tanda tangan (Error Code `4001`), *Then* proses dibatalkan dengan aman dan UI menampilkan notifikasi ramah tanpa *crash*.

### F-05: On-Chain Registration (`registerWork`) (P0)
* **Deskripsi:** Mengirim transaksi tulis ke *Smart Contract* `ProofOfExistence` beserta metadata opsional galeri (`_title`, `_category`, `_ipfsCid`).
* **Acceptance Criteria:**
  * **AC-05.1:** *Given* `_sig` berhasil dibuat (dan `_ipfsCid` didapat jika *toggle* galeri aktif), *When* transaksi `registerWork(_hash, _sig, _title, _category, _ipfsCid)` dikonfirmasi di Arbitrum Sepolia, *Then* UI menampilkan **Sertifikat Bukti Digital** berisi `fileHash`, `creator`, `timestamp`, `txHash`, dan tautan ke Arbiscan Sepolia.

### F-06: Public Verification Portal (P0)
* **Deskripsi:** Halaman audit terbuka bagi publik/verifikator (`/verify`) untuk mengecek keaslian karya tanpa perlu menginstal atau menghubungkan MetaMask.
* **Acceptance Criteria:**
  * **AC-06.1:** *Given* verifikator membuka `/verify` tanpa dompet terhubung, *When* verifikator memasukkan file karya atau string hash `0x...`, *Then* sistem memanggil `verifyWork(_hash)` melalui Public JSON-RPC secara gratis (0 gas) dan menampilkan hasil verifikasi lengkap.

### F-07: Opt-In Artist Gallery via IPFS/Pinata & Watermark Preview (P1 - Terintegrasi)
* **Deskripsi:** Memungkinkan kreator secara sukarela (*opt-in*) memamerkan karya terverifikasinya di halaman **Galeri Seniman** (`/gallery`) tanpa mengekspos file master asli.
* **Acceptance Criteria:**
  * **AC-07.1:** *Given* kreator mengaktifkan *toggle* **"Tampilkan Preview di Galeri Publik (IPFS)"**, *When* proses registrasi dimulai, *Then* browser otomatis menghasilkan gambar *preview* terkompresi dengan *watermark* halus (HTML5 Canvas untuk gambar, atau *cover/waveform* untuk audio/video), mengunggahnya ke Pinata IPFS untuk memperoleh `ipfsCid`, lalu menyertakan `ipfsCid` tersebut dalam transaksi `registerWork`.
  * **AC-07.2:** *Given* *toggle* galeri dalam keadaan mati (*default*), *Then* tidak ada file yang diunggah ke IPFS, dan parameter `_ipfsCid` dikirim sebagai string kosong (`""`).
  * **AC-07.3:** *Given* publik membuka halaman `/gallery`, *Then* aplikasi membaca *event log* `WorkRegistered` dari blockchain (memfilter entri dengan `ipfsCid != ""`) dan merender kartu karya lengkap dengan filter kategori (*Ilustrasi*, *Fotografi*, *Audio & Musik*, *Video*) serta pencarian berdasarkan alamat dompet atau hash SHA-256.

---

## 4. Kebutuhan Non-Fungsional (NFR)
* **Keamanan & Privasi:** File master tidak pernah dikirim ke jaringan; kunci rahasia `PINATA_JWT` hanya boleh diakses di sisi server (*Next.js Route Handler*), tidak boleh terekspos ke browser klien.
* **Performa:** Hashing file berukuran $\le 50\text{ MB}$ di browser selesai dalam $< 2$ detik; gambar *preview* IPFS dikompresi maksimal lebar `800px` (WebP/JPEG) agar pemuatan halaman `/gallery` cepat.
* **Kompatibilitas:** Mendukung browser modern berbasis Chromium (Chrome, Brave, Edge) dan Firefox yang mendukung ekstensi MetaMask serta `window.crypto.subtle` (wajib HTTPS atau `localhost`).

---

## 5. Batasan Sistem & Roadmap Pengembangan
* **Batasan:** Beroperasi di testnet (belum bernilai hukum formal DJKI), identitas pseudonim (`address`), tidak mencegah *screenshot* di luar aplikasi (dimitigasi dengan *watermark preview* pada Galeri).
* **Fase 1 (Fokus Saat Ini):** Inisialisasi Next.js, Design System, Connect MetaMask + Network Guard Arbitrum Sepolia, Local SHA-256 Hashing.
* **Fase 2:** Deploy Smart Contract `ProofOfExistence.sol` (dengan dukungan opsional `ipfsCid`), integrasi `personal_sign`, `registerWork`, dan *Client-Side Watermark + Pinata IPFS Upload*.
* **Fase 3:** Halaman Public Verification (`/verify`), Halaman Galeri Seniman (`/gallery`), dan Sertifikat Bukti Digital.
* **Fase 4 (Lanjutan):** *Batch registration* institusi, integrasi NFT opsional, dan migrasi ke Mainnet.