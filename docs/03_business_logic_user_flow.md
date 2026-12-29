# 03. Business Logic, User Flow & State Machine
**Proyek:** Sistem Registrasi Hak Cipta Karya Digital (*Proof of Existence*)
**Versi Dokumen:** 2.1 (+ Opt-In IPFS Gallery Flow)
**Tujuan Dokumen:** Mendefinisikan matriks hak akses aktor, *Finite State Machine* (FSM) untuk Frontend & Smart Contract, alur interaksi (*sequence*), serta penanganan *edge-case*.

---

## 1. Matriks Aktor & Hak Akses (RBAC Terdesentralisasi)

| Aktor | Autentikasi | Hak Akses (Diperbolehkan) | Pembatasan (Dilarang Mutlak) |
| :--- | :--- | :--- | :--- |
| **Kreator Karya Digital** | MetaMask (`address` + `personal_sign`) | Menghubungkan dompet, menghitung hash lokal dari file master, opsional mengunggah *watermark preview* ke IPFS, menandatangani hash, memanggil `registerWork(...)`. | Mendaftarkan ulang hash yang sudah ada; mengubah/menghapus catatan yang sudah tercatat. |
| **Publik / Verifikator** | Tidak Ada (Tanpa Dompet) | Memverifikasi file/hash di `/verify` secara gratis; menjelajahi & mencari karya terverifikasi di `/gallery`. | Mengubah *state* kontrak; mengunduh file master resolusi asli dari blockchain. |
| **Deployer Kontrak** | MetaMask (Saat Inisialisasi) | Men-deploy `ProofOfExistence.sol` ke Arbitrum Sepolia. | Tidak memiliki hak admin (`onlyOwner` ditiadakan); tidak bisa menyensor atau menghapus data. |

---

## 2. Finite State Machine (FSM)

### A. Smart Contract State Machine
| State Awal | Pemicu (*Trigger*) | Syarat (*Guard*) | State Tujuan | Efek Storage & Event |
| :--- | :--- | :--- | :--- | :--- |
| `UNREGISTERED` (`timestamp == 0`) | `registerWork(_hash, _sig, _title, _category, _ipfsCid)` | `records[_hash].timestamp == 0` | `REGISTERED` (`timestamp > 0`) | Menyimpan `Record` + memancarkan `event WorkRegistered(...)`. |
| `REGISTERED` (`timestamp > 0`) | `registerWork(...)` | Guard bernilai `false` | Tetap `REGISTERED` | Transaksi **REVERT** atomis (`"Karya sudah terdaftar!"`). |
| `ANY` | `verifyWork(_hash)` | Tanpa syarat | Tidak berubah | Read-only (0 gas), mengembalikan detail `Record`. |

### B. Frontend Registration UI State Machine
AI Agent wajib mengelola UI pendaftaran menggunakan state eksplisit berikut:
1. `IDLE`: Menunggu input file dari pengguna.
2. `HASHING`: Browser membaca `ArrayBuffer` file master dan menjalankan `SHA-256`.
3. `PRE_CHECKING`: Memanggil `verifyWork(hash)` secara otomatis di latar belakang.
4. `DUPLICATE_DETECTED`: Hash sudah terdaftar (`timestamp > 0`). Menampilkan detail pemilik asli. Registrasi diblokir.
5. `READY_TO_SIGN`: Hash unik (`timestamp == 0`). Kreator dapat mengisi judul/kategori & mengaktifkan *toggle* **"Tampilkan Preview di Galeri Publik (IPFS)"** (opsional), lalu klik **"Sign & Register Work"**.
6. `AWAITING_SIGNATURE`: Menunggu kreator menyetujui popup `personal_sign` di MetaMask atas `fileHash`.
7. `UPLOADING_PREVIEW`: *(Hanya jika toggle Galeri aktif)* Browser membuat *watermark preview* via HTML5 Canvas lalu mengunggahnya ke `/api/ipfs/upload` bersama tanda tangan wallet untuk mendapatkan `ipfsCid`.
8. `AWAITING_TX_APPROVAL`: Menunggu kreator menyetujui popup *gas fee* `registerWork` di MetaMask.
9. `MINING`: Transaksi sudah terkirim (`tx.hash` didapat), menunggu konfirmasi blok di Arbitrum Sepolia (`tx.wait()`).
10. `SUCCESS`: Transaksi terkonfirmasi. Menampilkan **Sertifikat Bukti Digital**.
11. `ERROR`: Menampilkan pesan error spesifik dengan tombol *Retry*.

---

## 3. Alur Pengguna Utama (Sequence Diagrams)

### Flow 1: Connect MetaMask & Network Guard
```text
User                  Web UI (Navbar)         useWallet Controller       MetaMask Extension
 |                          |                          |                         |
 |-- Klik Connect Wallet -->|                          |                         |
 |                          |-- connectWallet() ------>|                         |
 |                          |                          |-- Cek window.ethereum ->|
 |                          |                          |-- eth_requestAccounts ->|
 |<=========================|== Popup Izin Koneksi ====|=========================|
 |-- Approve -------------->|                          |<-- Return [address] ----|
 |                          |                          |-- Cek eth_chainId ----->|
 |                          |                          |<-- Return chainId ------|
 |                          |                          |                         |
 |                          |       [IF chainId !== 0x66eee (421614)]            |
 |                          |                          |-- wallet_switchChain -->|
 |<=========================|== Popup Switch Network ==|=========================|
 |-- Approve Switch ------->|                          |<-- Switched to 421614 --|
 |                          |<-- Update State (Ready) -|                         |
 |<-- Tampil 0x123...abc ---|                          |                         |
```

### Flow 2: Creation, Local Hashing, Opt-In IPFS Watermark & Registration
```text
Kreator            Registration UI     Web Crypto / Canvas   /api/ipfs/upload    MetaMask / Arbitrum
 |                        |                     |                   |                     |
 |-- Pilih File Master -->|                     |                   |                     |
 |                        |-- SHA-256 Master -->|                   |                     |
 |                        |<-- bytes32 hash ----|                   |                     |
 |                        |-- Pre-check: verifyWork(hash) ------------------------------->|
 |                        |<-- timestamp == 0 (Unregistered) -----------------------------|
 |-- [Opsional] Aktifkan Toggle Galeri + Isi Judul & Kategori                             |
 |-- Klik Sign & Daftar ->|                                                               |
 |                        |-- signer.signMessage(getBytes(hash)) ------------------------>|
 |<=======================|== Popup personal_sign ========================================|
 |-- Approve Sign ------->|<-- Return _sig (bytes) ---------------------------------------|
 |                        |  [IF Toggle Galeri ON]                                        |
 |                        |-- Generate Watermark Preview ->|                              |
 |                        |<-- Compressed Blob ------------|                              |
 |                        |-- POST FormData (Blob + _sig) --------->|                     |
 |                        |<-- Return { ipfsCid } ------------------|                     |
 |                        |-- registerWork(hash, _sig, title, category, ipfsCid) -------->|
 |<=======================|== Popup Konfirmasi Gas Fee ===================================|
 |-- Confirm Tx --------->|<-- Tx Mined (Receipt & Event WorkRegistered) -----------------|
 |<-- Tampil Sertifikat --|                                                               |
```

### Flow 3: Public Verification (Zero-Wallet)
```text
Publik / Verifikator     Verify Page UI      Web Crypto API      Public RPC (Arbitrum Sepolia)
 |                             |                    |                          |
 |-- Pilih File / Paste Hash ->|                    |                          |
 |                             |-- (Jika File) ---->|                          |
 |                             |<-- bytes32 hash ---|                          |
 |                             |-- verifyWork(hash) via JsonRpcProvider ------>|
 |                             |<-- (creator, timestamp, signature, metadata) -|
 |<-- Tampil Status Verified --|                                               |
```

### Flow 4: Public Artist Gallery Discovery (`/gallery` - Zero-Wallet)
```text
Publik / Pengunjung       Gallery Page UI      useIpfsGallery Hook     Arbitrum RPC / IPFS Gateway
 |                              |                       |                           |
 |-- Buka Halaman /gallery ---->|                       |                           |
 |                              |-- fetchGallery() ---->|                           |
 |                              |                       |-- queryFilter(WorkRegistered) -->|
 |                              |                       |<-- Array of Event Logs ----------|
 |                              |                       |-- Filter (ipfsCid != "")         |
 |                              |<-- List Karya --------|                           |
 |                              |-- Load Image Preview (gateway.pinata.cloud/ipfs/{cid}) ->|
 |<-- Tampil Grid Galeri -------|                                                   |
```

---

## 4. Matriks Penanganan Error & Edge Cases

| Skenario Error | Kode / Penyebab | Respons Sistem & Pesan UI |
| :--- | :--- | :--- |
| **MetaMask Tidak Terinstal** | `typeof window.ethereum === 'undefined'` | Tampilkan tombol **"Install MetaMask"** menuju `https://metamask.io/download/`. |
| **User Menolak Koneksi / Sign / Tx** | EIP-1193 Error Code `4001` (`ACTION_REJECTED`) | Kembalikan state ke `READY_TO_SIGN`. Tampilkan toast: *"Permintaan dibatalkan oleh pengguna."* |
| **Jaringan Arbitrum Sepolia Belum Ada** | Error Code `4902` saat `wallet_switchEthereumChain` | Tangkap kode `4902`, lalu otomatis panggil `wallet_addEthereumChain` dengan parameter Arbitrum Sepolia. |
| **Gagal Upload Preview ke Pinata IPFS** | HTTP 500 / Timeout dari `/api/ipfs/upload` | Tampilkan opsi: *"Gagal mengunggah preview ke IPFS. Coba lagi atau matikan toggle Galeri untuk mendaftar secara privat."* |
| **File Non-Gambar (Audio/Video) saat Galeri ON** | MIME type `audio/*` atau `video/*` | Jangan paksa HTML5 Canvas merender video; gunakan *placeholder* visual/cover khusus bertuliskan kategori & hash untuk *preview* galeri. |
| **Race Condition Duplikasi Hash** | Revert `"Karya sudah terdaftar!"` | Tangkap revert message, ubah state ke `DUPLICATE_DETECTED`, dan muat ulang data pemilik asli via `verifyWork`. |
