# 05. DApps Architecture (End-to-End Technical Specification)
**Proyek:** Sistem Registrasi Hak Cipta Karya Digital (*Proof of Existence*)
**Versi Dokumen:** 2.1 (+ Opt-In IPFS Gallery & Event Indexing)
**Tujuan Dokumen:** Memetakan arsitektur 4 lapisan, spesifikasi *Smart Contract* Solidity, alur kriptografi + *watermarking* lokal, dan model ancaman keamanan.

---

## 1. Empat Lapisan Arsitektur & Keputusan Penyimpanan

| Lapisan | Teknologi | Tanggung Jawab Eksplisit |
| :--- | :--- | :--- |
| **1. Storage** | On-Chain (Arbitrum Sepolia) & Off-Chain (Lokal Master + Opsional IPFS/Pinata Preview) | Blockchain menyimpan `struct Record` (`fileHash`, `creator`, `timestamp`, `signature`, dan metadata opsional `title`, `category`, `ipfsCid`). File master tetap di lokal kreator; hanya *preview* ber-*watermark* yang disimpan di IPFS jika *opt-in*. |
| **2. Computation** | Web Crypto API & HTML5 Canvas (Off-Chain) + EVM Arbitrum Sepolia (On-Chain) | Browser menghitung SHA-256 (0 gas) dan membuat *watermark preview*. EVM mengeksekusi validasi *atomicity* dan penyimpanan *state* dengan kompleksitas $O(1)$ tanpa perulangan (*loop*). |
| **3. Communication** | HTTPS & JSON-RPC (`ethers.js` + MetaMask Provider) + Stateless Pinata Proxy | Mengirim transaksi tulis (via MetaMask), panggilan baca `view` & `queryFilter` event (via Public RPC), serta unggahan *preview* IPFS via Next.js Route Handler. |
| **4. Identity** | ECDSA (`secp256k1`) melalui MetaMask (`personal_sign`) | Identifikasi pseudonim via `address` dan pembuktian kepemilikan kunci privat via tanda tangan digital. |

---

## 2. Diagram Arsitektur End-to-End

```text
+======================================================================================+
|                      LAYER 1: CLIENT SIDE (NEXT.JS BROWSER)                          |
|                                                                                      |
|  [Master File Lokal] ---> [Web Crypto API] ---> SHA-256 Digest (bytes32)             |
|         |                 (0 Gas, 100% Lokal)              |                         |
|         |                                                  v                         |
|         | (Jika Toggle Galeri ON)                [Registration UI]                   |
|         v                                           |           |                    |
|  [HTML5 Canvas Watermarker]                         |           |                    |
|  (Kompresi + Watermark)                             |           |                    |
|         |                                           v           |                    |
|         v                                   [MetaMask Wallet]   |                    |
|  [/api/ipfs/upload] ---> [Pinata IPFS]      (personal_sign)     |                    |
|  (Stateless Proxy)       Return ipfsCid            |            |                    |
+====================================================|============|====================+
                                                     |            |
                                    Signed Write Tx  |            | Public RPC (Read)
                                    (Gas Fee Faucet) |            | verifyWork() &
                                                     v            v queryFilter()
+======================================================================================+
|                LAYER 2: BLOCKCHAIN NETWORK (ARBITRUM SEPOLIA L2)                     |
|                                                                                      |
|  Smart Contract: ProofOfExistence.sol (Tokenless, Immutable, No Admin, No Oracle)    |
|  +--------------------------------------------------------------------------------+  |
|  | registerWork(bytes32 _hash, bytes _sig, string _title, string _cat, string _cid)|  |
|  |   1. require(records[_hash].timestamp == 0, "Karya sudah terdaftar!");         |  |
|  |   2. Simpan ke mapping records[_hash] -> O(1)                                  |  |
|  |   3. emit WorkRegistered(_hash, msg.sender, block.timestamp, _title, _cat, _cid)| |
|  +--------------------------------------------------------------------------------+  |
|  | verifyWork(bytes32 _hash) external view                                        |  |
|  |   -> Return: (creator, timestamp, signature, title, category, ipfsCid)         |  |
|  +--------------------------------------------------------------------------------+  |
+======================================================================================+
```

---

## 3. Spesifikasi Smart Contract (`ProofOfExistence.sol`)
Kontrak tetap mempertahankan kompleksitas $O(1)$ tanpa *loop* saat penulisan maupun pembacaan. Data untuk **Galeri Seniman** diambil dari *Event Log* `WorkRegistered` menggunakan `provider.getLogs()` di frontend agar tidak membebani biaya gas penyimpanan array di *on-chain*.

Cuplikan berikut menjelaskan struktur data. Source kontrak yang dikompilasi dan di-deploy berada di `contracts/ProofOfExistence.sol`; implementasi aktual juga memverifikasi bahwa `_sig` berasal dari `msg.sender` sebelum menyimpan catatan. Galeri website membaca event dalam halaman rentang blok agar tidak memindai seluruh histori dalam satu permintaan.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ProofOfExistence {
    struct Record {
        bytes32 fileHash;
        address creator;
        uint256 timestamp;
        bytes signature;
        string title;      // Opsional (kosong "" jika registrasi privat)
        string category;   // Opsional: "Ilustrasi" | "Fotografi" | "Audio" | "Video"
        string ipfsCid;    // Opsional: CID preview ber-watermark di Pinata IPFS
    }

    mapping(bytes32 => Record) public records;

    event WorkRegistered(
        bytes32 indexed fileHash,
        address indexed creator,
        uint256 timestamp,
        string title,
        string category,
        string ipfsCid
    );

    function registerWork(
        bytes32 _hash,
        bytes calldata _sig,
        string calldata _title,
        string calldata _category,
        string calldata _ipfsCid
    ) external {
        require(_hash != bytes32(0), "Hash tidak valid!");
        require(records[_hash].timestamp == 0, "Karya sudah terdaftar!");

        records[_hash] = Record({
            fileHash: _hash,
            creator: msg.sender,
            timestamp: block.timestamp,
            signature: _sig,
            title: _title,
            category: _category,
            ipfsCid: _ipfsCid
        });

        emit WorkRegistered(_hash, msg.sender, block.timestamp, _title, _category, _ipfsCid);
    }

    function verifyWork(bytes32 _hash)
        external
        view
        returns (
            address creator,
            uint256 timestamp,
            bytes memory signature,
            string memory title,
            string memory category,
            string memory ipfsCid
        )
    {
        Record memory rec = records[_hash];
        return (rec.creator, rec.timestamp, rec.signature, rec.title, rec.category, rec.ipfsCid);
    }
}
```

---

## 4. Model Ancaman Keamanan (*Threat Model*) & Mitigasi
* **Ancaman 1: Klaim Duplikat oleh Penjiplak** $\rightarrow$ *Mitigasi:* Aturan *Atomicity* `require(records[_hash].timestamp == 0)` menolak transaksi kedua secara permanen.
* **Ancaman 2: Pencurian File Asli dari Galeri Publik** $\rightarrow$ *Mitigasi:* Hash `bytes32` dihitung dari file master resolusi penuh di lokal browser, sedangkan yang diunggah ke IPFS hanyalah versi *preview* terkompresi dengan *watermark* diagonal. Penjiplak yang mengunduh gambar galeri akan menghasilkan hash SHA-256 yang sama sekali berbeda.
* **Ancaman 3: Kebocoran API Key Pinata** $\rightarrow$ *Mitigasi:* `PINATA_JWT` hanya disimpan di sisi server Next.js (`/api/ipfs/upload/route.ts`) dan tidak pernah dikirim ke browser klien.
* **Ancaman 4: Manipulasi Data oleh Admin/Developer** $\rightarrow$ *Mitigasi:* Kontrak tidak memiliki modifier `onlyOwner`, fungsi `update`, maupun `delete`.
