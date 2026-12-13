# Cilegon DO — 3D Store Delivery Monitor & Dashboard OS

Aplikasi web 3D real-time untuk memantau **Delivery Order (DO) ST Cilegon & IE Cilegon** dari gudang hingga diterima oleh customer, dilengkapi:
- **Visual 3D Isometrik Interaktif (Three.js)**: Armada biru `#13447C`, pencahayaan **Mode Pagi Terang / Mode Malam Lighting Hidup** otomatis sesuai jam lokal (dengan tombol switcher `Auto / Pagi / Malam`), cutaway interior gudang, rute tol, gantry crane, dan zona customer.
- **Dashboard OS & Peta Rute Interaktif**: Peta rute Banten–Jawa interaktif dengan kartu inspektor DO, progres 4 tahap (`Persiapan Barang` -> `Siap Kirim` -> `Dalam Pengiriman` -> `Diterima Customer`), dan sinkronisasi Google Sheet.
- **Rekapitulasi Kontribusi Wilayah + Export XLS & PDF**: Klasifikasi alamat otomatis ke `Kota Cilegon`, `Kota Serang`, `Kab. Serang`, `Kab. Pandeglang`, `Kab. Lebak`, `Kota Tangerang`, dan `Luar Banten`, lengkap dengan ranking dan export `.xls` / `.pdf`.
- **Otomasi Notifikasi WhatsApp & Google Apps Script (GAS)**: Webhook WhatsApp gateway + link `wa.me` + script `Code.gs` siap pakai di Google Spreadsheet.

---

## 1. Struktur Repository untuk Upload ke GitHub

```text
.
├── api/                         # Vercel Serverless API (/api/bootstrap, /api/sync, dll)
├── scripts/
│   └── google-apps-script/
│       └── Code.gs              # Script Google Apps Script (Web App + Auto-WA Trigger)
├── src/
│   ├── components/
│   │   ├── three/               # Scene & aset 3D Three.js (#13447C + Day/Night Lighting)
│   │   └── dashboard/           # Peta, Logbook, Rekap Wilayah, WhatsApp, Armada & Tim
│   ├── data/
│   │   └── sheetSeed.json       # Snapshot fallback data Google Sheet
│   ├── utils/
│   │   ├── sheetParser.ts       # Parser CSV, geocoder Banten, klasifikasi kota
│   │   └── exportReport.ts      # Export laporan ke .xls & .pdf
│   ├── App.tsx
│   └── main.tsx
├── server.ts                    # Express + Vite server (development lokal / Node server)
├── vercel.json                  # Konfigurasi build & rewrite Vercel
└── package.json
```

### Langkah Upload ke GitHub:
```bash
git init
git add .
git commit -m "feat: Cilegon DO 3D Monitor, City Recap XLS/PDF, GAS & Vercel setup"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<NAMA-REPO>.git
git push -u origin main
```

---

## 2. Cara Pasang Google Apps Script (`Code.gs`)

1. Buka Google Spreadsheet Anda (`13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM`).
2. Klik menu **Ekstensi (Extensions) -> Apps Script**.
3. Salin seluruh isi file `scripts/google-apps-script/Code.gs` ke dalam `Code.gs`, lalu **Simpan**.
4. *(Opsional WhatsApp Gateway)* Buka **Project Settings (ikon gerigi) -> Script Properties**, tambahkan:
   - `WHATSAPP_WEBHOOK_URL`: Endpoint gateway WA Anda (misalnya Fonnte / Wablas / API pribadi).
   - `WHATSAPP_API_TOKEN`: Token otorisasi gateway WA Anda.
5. Klik **Deploy -> New deployment -> Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Salin URL Web App yang dihasilkan jika ingin menghubungkan penulisan balik ke Google Sheets melalui env `GAS_WEBAPP_URL` di Vercel.
7. *(Opsional Auto-WA saat edit langsung di Sheet)* Buka menu **Triggers -> Add Trigger**, pilih fungsi `onSheetEditAutoWA`, Event source `From spreadsheet`, Event type `On edit`.

---

## 3. Deploy ke Vercel

1. Masuk ke [vercel.com](https://vercel.com) dan pilih **Add New... -> Project**.
2. Import repository GitHub yang sudah di-push.
3. Pastikan konfigurasi build (otomatis terbaca dari `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Tambahkan **Environment Variables** (opsional sesuai kebutuhan integrasi):
   - `GAS_WEBAPP_URL` *(URL Web App Google Apps Script jika ingin sinkronisasi 2 arah ke Sheet)*
   - `WHATSAPP_WEBHOOK_URL` *(Endpoint gateway WhatsApp eksternal)*
5. Klik **Deploy**. Dalam ±1 menit aplikasi beserta route `/api/*` aktif di domain `.vercel.app`.

---

## 4. Menjalankan di Lokal

```bash
npm install
npm run dev
```
Aplikasi berjalan di `http://localhost:3000`.
