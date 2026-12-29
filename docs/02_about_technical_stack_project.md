# 02. About & Technical Stack Project
**Proyek:** Sistem Registrasi Hak Cipta Karya Digital (*Proof of Existence*)
**Versi Dokumen:** 2.1 (+ IPFS/Pinata & Client-Side Watermarking)
**Tujuan Dokumen:** Menetapkan fondasi teknologi, versi pustaka, konfigurasi jaringan, dan aturan arsitektur teknis untuk pengembangan berbasis React/Next.js + Arbitrum Sepolia + Pinata IPFS.

---

## 1. Tentang Proyek
DApp ini adalah aplikasi web *client-heavy* tanpa database terpusat yang menjembatani **Web Crypto API** (hashing lokal), **HTML5 Canvas API** (*watermarking* lokal), **IPFS/Pinata** (penyimpanan *preview* galeri terdesentralisasi secara *opt-in*), dan **Smart Contract EVM** di jaringan Layer-2 **Arbitrum Sepolia**.

---

## 2. Analisis Kompatibilitas: React / Next.js + Arbitrum Sepolia + Pinata IPFS
**Status: 100% Kompatibel dan Direkomendasikan.**

### Mengapa Next.js (App Router) Sangat Ideal untuk Arsitektur Ini?
1. **EVM Native Compatibility:** Arbitrum Sepolia adalah Layer-2 EVM-Compatible. Pustaka `ethers.js v6` dapat berinteraksi langsung melalui protokol JSON-RPC dan objek `window.ethereum` milik MetaMask.
2. **Keamanan API Key Pinata (Server-Side Route Handler):** Mengunggah *preview* ke Pinata membutuhkan `PINATA_JWT`. Dengan Next.js App Router, kita dapat membuat satu *stateless* API Route (`/api/ipfs/upload`) yang hanya meneruskan *blob* gambar *preview* ber-*watermark* ke Pinata tanpa pernah membocorkan `PINATA_JWT` ke browser klien dan tanpa menyimpan file apa pun di server.
3. **Zero-Wallet Public Read:** Halaman `/verify` dan `/gallery` menggunakan `ethers.JsonRpcProvider` (Public RPC) untuk membaca kontrak dan *event log* `WorkRegistered` secara gratis tanpa memerlukan MetaMask.

---

## 3. Matriks Technical Stack

| Kategori | Teknologi Pilihan | Versi Target | Alasan Pemilihan |
| :--- | :--- | :--- | :--- |
| **Core Framework** | Next.js (App Router) + React | Next `16.x` / React `19.x` | Routing modern, *API Route Handler* untuk proxy Pinata yang aman, dukungan TypeScript penuh. |
| **Bahasa Pemrograman** | TypeScript | `5.x` | *Strict type-safety* untuk `bytes32`, `bigint` (timestamp), `address`, dan respons IPFS. |
| **Styling Engine** | Tailwind CSS | `4.x` | Implementasi cepat *Design Tokens* (Editorial Brutalism, hard shadows, responsive grid). |
| **UI Icons** | `lucide-react` | Latest | Ikon vektor minimalis yang tajam untuk indikator kriptografi, galeri, & status dompet. |
| **Web3 Library** | `ethers` | `v6.x` | Ringan, dukungan native `BrowserProvider`, `JsonRpcProvider`, `queryFilter` (untuk Galeri), `getBytes`, dan `signMessage`. |
| **Local Cryptography** | Native Web Crypto API | Browser Built-in | `crypto.subtle.digest('SHA-256', buffer)`. Nol dependensi eksternal, eksekusi native C++ di browser. |
| **Client-Side Watermark** | Native HTML5 Canvas API | Browser Built-in | Mengompresi gambar (max `800px`) dan menempelkan *watermark* teks diagonal di browser sebelum diunggah ke IPFS. |
| **Decentralized Storage** | IPFS via Pinata API | REST API v3 | Menyimpan *preview* karya ber-*watermark* secara terdesentralisasi untuk fitur **Galeri Seniman Opt-In**. |
| **Blockchain Network** | Arbitrum Sepolia Testnet | L2 EVM | Biaya gas sangat rendah, finalitas cepat, mewarisi keamanan Ethereum. |
| **Smart Contract** | Solidity | Source `^0.8.20`; compiler `0.8.30` dengan target EVM Shanghai | Keamanan *overflow* bawaan, efisiensi gas tinggi untuk tipe `bytes32` dan *Event Logs*. |

---

## 4. Konfigurasi Jaringan Arbitrum Sepolia Testnet
AI Agent wajib menggunakan parameter eksak berikut untuk **Network Guard** (`wallet_switchEthereumChain` & `wallet_addEthereumChain`):

```json
{
  "chainIdDecimal": 421614,
  "chainIdHex": "0x66eee",
  "chainName": "Arbitrum Sepolia",
  "nativeCurrency": {
    "name": "Arbitrum Sepolia Ether",
    "symbol": "ETH",
    "decimals": 18
  },
  "rpcUrls": [
    "https://sepolia-rollup.arbitrum.io/rpc"
  ],
  "blockExplorerUrls": [
    "https://sepolia.arbiscan.io/"
  ]
}
```

---

## 5. Spesifikasi Environment Variables (`.env.local`)
Perhatikan pemisahan ketat antara variabel publik (`NEXT_PUBLIC_`) dan rahasia server (tanpa prefiks `NEXT_PUBLIC_`):

```env
# --- PUBLIC (Aman diakses di Browser) ---
# Mode nyata dengan kontrak bersama di Arbitrum Sepolia.
NEXT_PUBLIC_USE_MOCK_CONTRACT=false
NEXT_PUBLIC_ENABLE_CONTRACT_DEPLOY=false
NEXT_PUBLIC_CONTRACT_ADDRESS=0x2F5fC1DBCf5709c48484c46180F7bDe5d9F63505
NEXT_PUBLIC_CONTRACT_START_BLOCK=342219152

# Public RPC URL untuk Verify Work & Artist Gallery (Read-Only tanpa MetaMask)
NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC=https://sepolia-rollup.arbitrum.io/rpc

# Chain ID 421614 ditetapkan di src/models/networkConfig.ts

# URL Block Explorer untuk tautan sertifikat transaksi
NEXT_PUBLIC_EXPLORER_URL=https://sepolia.arbiscan.io

# Dedicated Gateway Pinata untuk merender gambar di Galeri Seniman
NEXT_PUBLIC_PINATA_GATEWAY=https://gateway.pinata.cloud/ipfs

# --- SERVER-ONLY (Hanya diakses di app/api/ipfs/upload/route.ts) ---
# JWT Rahasia Pinata (JANGAN PERNAH diberi prefiks NEXT_PUBLIC_)
PINATA_JWT=
```

---

## 6. Aturan Teknis Khusus Next.js Web3 (AI Agent Guidelines)
1. **Hydration Safety:** Jangan pernah mengakses `window.ethereum` di luar `useEffect` atau *event handler*. Selalu cek `typeof window !== 'undefined' && typeof window.ethereum !== 'undefined'`.
2. **BigInt Serialization:** `block.timestamp` dari `ethers.js v6` bertipe `bigint`. Konversi ke `number` (`Number(timestamp)`) sebelum diformat ke tanggal JS (`new Date(Number(timestamp) * 1000)`).
3. **Secure Context Requirement:** `window.crypto.subtle` hanya tersedia pada *Secure Context* (`https://` atau `http://localhost`).
4. **Preview IPFS:** Komponen galeri saat ini menggunakan `<img>` dengan URL dari `NEXT_PUBLIC_PINATA_GATEWAY`. Jika beralih ke `<Image />`, tambahkan domain gateway ke `images.remotePatterns` di `next.config.mjs`.
