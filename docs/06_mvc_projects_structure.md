# 06. MVC Projects Structure & Implementation Contracts
**Proyek:** Sistem Registrasi Hak Cipta Karya Digital (*Proof of Existence*)
**Versi Dokumen:** 2.1 (+ Opt-In IPFS Gallery & Watermark Modules)
**Tujuan Dokumen:** Menjadi *blueprint* struktur folder, kontrak antarmuka TypeScript (*Model-View-Controller*), dan aturan penulisan kode bagi AI Agent.

---

## 1. Adaptasi Pola MVC pada Next.js DApps
* **Model (`src/models/`):** Mendefinisikan struktur data (`CopyrightRecord`, `GalleryItem`), konfigurasi jaringan blockchain (`Arbitrum Sepolia`), dan ABI *Smart Contract*.
* **Controller (`src/controllers/`):** Berisi *Custom React Hooks* yang menangani logika bisnis, komunikasi MetaMask, *Web Crypto API*, unggahan *preview* IPFS, dan eksekusi transaksi kontrak.
* **View (`src/app/` & `src/components/`):** Komponen antarmuka murni yang merender UI berdasarkan *state* dari Controller tanpa mencampurkan logika Web3 langsung di dalam JSX.

---

## 2. Struktur Direktori Proyek Lengkap

```text
proof-of-existence-dapp/
├── src/
│   ├── app/                              # [VIEW - Next.js App Router Pages & Stateless API]
│   │   ├── api/
│   │   │   └── ipfs/
│   │   │       └── upload/
│   │   │           └── route.ts          # Stateless Proxy Upload Watermark Preview ke Pinata IPFS
│   │   ├── layout.tsx                    # Root layout, Google Fonts, & global styles
│   │   ├── globals.css                   # Tailwind directives & custom brutalist utilities
│   │   ├── page.tsx                      # Halaman Utama: Hero + Creation & Registration Workspace
│   │   ├── verify/
│   │   │   └── page.tsx                  # Halaman Publik: Verify Work (Zero-Wallet)
│   │   └── gallery/
│   │       └── page.tsx                  # Halaman Publik: Galeri Seniman Terverifikasi (Zero-Wallet)
│   │
│   ├── components/                       # [VIEW - Modular UI Components]
│   │   ├── layout/
│   │   │   └── Navbar.tsx                # Header, Network Badge, & Connect MetaMask Button
│   │   ├── registration/
│   │   │   ├── StepperStatus.tsx         # Progress Indicator Registrasi
│   │   │   ├── FileDropzone.tsx          # Drag & Drop Area, SHA-256 Display, & Opt-In Gallery Toggle
│   │   │   └── ReceiptModal.tsx          # On-Chain Digital Certificate Modal
│   │   ├── verification/
│   │   │   └── VerifierCard.tsx          # Public File/Hash Verification Component
│   │   └── gallery/
│   │       ├── GalleryGrid.tsx           # Filter Kategori, Search Bar, & Grid Galeri
│   │       └── ArtworkCard.tsx           # Kartu Karya IPFS Preview + Verified On-Chain Badge
│   │
│   ├── controllers/                      # [CONTROLLER - Business Logic & Web3 Hooks]
│   │   ├── useWallet.ts                  # MetaMask Connection, Account & Chain Listeners, Auto-Switch
│   │   ├── useFileHasher.ts              # Web Crypto API (Master File -> bytes32 SHA-256)
│   │   ├── useCopyrightContract.ts       # Pre-check, Watermark+IPFS, personal_sign, & registerWork()
│   │   └── useIpfsGallery.ts             # Membaca Event WorkRegistered (queryFilter) & filter Galeri
│   │
│   ├── models/                           # [MODEL - Types, Network Config, & Contract ABI]
│   │   ├── Record.ts                     # TypeScript Interfaces (CopyrightRecord, RegistrationStep, Category)
│   │   ├── networkConfig.ts              # Arbitrum Sepolia Chain Params, RPC URL, & IPFS Gateway
│   │   └── ProofOfExistenceABI.json      # ABI JSON dari ProofOfExistence.sol (v2.1)
│   │
│   └── utils/                            # [UTILITIES - Pure Helper Functions]
│       ├── formatters.ts                 # shortenAddress(), formatTimestamp(), isValidBytes32()
│       └── watermark.ts                  # HTML5 Canvas: kompresi gambar & tempel watermark diagonal
│
├── .env.local                            # Environment Variables (Contract, RPC, & PINATA_JWT)
├── next.config.mjs                       # Konfigurasi Next.js (termasuk remotePatterns IPFS Gateway)
├── tailwind.config.ts                    # Konfigurasi Design Tokens (Warna & Font)
└── package.json                          # Dependensi (next, react, ethers, lucide-react, tailwindcss)
```

---

## 3. Kontrak Antarmuka (Interface Contracts untuk AI Agent)

### A. Model Contract (`src/models/Record.ts`)
```ts
export type WorkCategory = 'Ilustrasi' | 'Fotografi' | 'Audio & Musik' | 'Video' | 'Lainnya';

export interface CopyrightRecord {
  fileHash: string;          // bytes32 hex string (0x...)
  creator: string;           // EVM Wallet Address
  timestamp: number;         // UNIX timestamp in seconds (0 jika belum terdaftar)
  signature: string;         // ECDSA signature bytes
  title: string;             // Judul opsional
  category: string;          // Kategori opsional
  ipfsCid: string;           // CID IPFS preview ber-watermark ("" jika privat)
  isRegistered: boolean;     // Helper boolean (timestamp > 0)
}

export interface RegistrationMetadata {
  publishToGallery: boolean;
  title: string;
  category: WorkCategory;
  originalFile: File;
}

export type RegistrationStep =
  | 'IDLE'
  | 'HASHING'
  | 'PRE_CHECKING'
  | 'DUPLICATE_DETECTED'
  | 'READY_TO_SIGN'
  | 'UPLOADING_PREVIEW'
  | 'AWAITING_SIGNATURE'
  | 'AWAITING_TX_APPROVAL'
  | 'MINING'
  | 'SUCCESS'
  | 'ERROR';
```

### B. Controller Contract 1: `useWallet.ts`
```ts
export interface UseWalletReturn {
  address: string | null;
  chainId: number | null;
  isConnected: boolean;
  isCorrectNetwork: boolean;       // true jika chainId === 421614
  isConnecting: boolean;
  hasMetaMask: boolean;
  error: string | null;
  connectWallet: () => Promise<void>;
  switchToArbitrumSepolia: () => Promise<void>;
  disconnectWallet: () => void;
}
```

### C. Controller Contract 2: `useFileHasher.ts`
```ts
export interface UseFileHasherReturn {
  file: File | null;
  fileHash: string | null;         // 0x + 64 hex chars
  isHashing: boolean;
  hashError: string | null;
  hashFile: (selectedFile: File) => Promise<string | null>;
  resetHasher: () => void;
}
```

### D. Controller Contract 3: `useCopyrightContract.ts`
```ts
export interface UseCopyrightContractReturn {
  step: RegistrationStep;
  existingRecord: CopyrightRecord | null;
  txHash: string | null;
  uploadedCid: string | null;
  errorMessage: string | null;
  checkWorkExistence: (hash: string) => Promise<CopyrightRecord | null>;
  signAndRegisterWork: (hash: string, metadata?: RegistrationMetadata) => Promise<void>;
  resetFlow: () => void;
}
```

### E. Controller Contract 4: `useIpfsGallery.ts`
```ts
export interface UseIpfsGalleryReturn {
  items: CopyrightRecord[];        // Hanya record dengan ipfsCid !== ""
  isLoading: boolean;
  error: string | null;
  refreshGallery: () => Promise<void>;
}
```

---

## 4. Aturan Implementasi Kode untuk AI Agent
1. **Strict `'use client'` Placement:** Tambahkan `'use client';` di baris pertama seluruh file dalam `src/controllers/` dan komponen interaktif di `src/components/`.
2. **Server-Only Pinata Secret:** File `src/app/api/ipfs/upload/route.ts` adalah satu-satunya tempat yang boleh membaca `process.env.PINATA_JWT`.
3. **No `any` Type:** Gunakan tipe eksplisit dari `ethers` dan interface dari `src/models/Record.ts`.
4. **Clean Separation:** Komponen View (`FileDropzone.tsx`, `Navbar.tsx`, `GalleryGrid.tsx`) **tidak boleh** mengimpor `ethers` secara langsung. Seluruh panggilan blockchain harus melalui *Controller Hooks*.
5. **Memory Cleanup:** Setiap `window.ethereum.on('accountsChanged', ...)` dan `window.ethereum.on('chainChanged', ...)` di dalam `useEffect` wajib memiliki fungsi *cleanup* `removeListener`.