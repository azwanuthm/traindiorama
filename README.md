# Diorama Kereta Api (Fasa 2 - Sandbox 3D)

Permainan *relaxing sandbox* bertemakan lokomotif di dalam diorama pulau terapung 3D, dibina menggunakan **Three.js** dan **Vite**.

## Ciri Utama (Fasa 2)
- **Pulau Diorama 24x24** dengan 4 paras ketinggian (Air, Tanah Rata, Bukit Rendah, Bukit Tinggi).
- **Alat Muka Bumi:** Naikkan tanah (`+`) untuk bina bukit atau turunkan (`-`) untuk gali sungai/tasik.
- **Landasan Pintar (Auto-Tiling):** Lurus, selekoh 90°, cerun mendaki (*ramp*), jambatan kayu/viaduct automatik di atas air, dan **terowong** menembusi bukit.
- **Kereta Api Wap Procedural:** Lokomotif dengan zarah asap + 3 gerabak yang mendaki/menurun mengikut lengkung 3D.
- **Kualiti Hidup (QoL):** Simpan/Muat automatik (`localStorage`), Eksport/Import JSON, *Undo* (`Ctrl+Z`), dan Mod Foto (sorok UI).
- **Sedia untuk Aset `.glb`:** Semua model *procedural* diasingkan dalam `src/props.js` dan `src/train.js` supaya mudah digantikan dengan model 3D luaran nanti.

## Cara Jalankan di Komputer (Local)
1. Pastikan **Node.js** sudah dipasang.
2. Buka terminal dalam folder projek ini dan jalankan:
   ```bash
   npm install
   npm run dev
   ```
3. Buka pautan `http://localhost:5173` di pelayar web anda.

## Cara Muat Naik ke GitHub & Deploy ke Vercel
1. Cipta repositori baharu di **GitHub** (contoh: `diorama-kereta-api`).
2. Muat naik semua fail dalam folder ini ke repositori tersebut (melalui GitHub Desktop, VS Code, atau `git push`).
3. Log masuk ke **Vercel.com**, klik **Add New Project**, dan pilih repositori GitHub anda.
4. Klik **Deploy** (Vercel akan mengesan tetapan Vite secara automatik).
