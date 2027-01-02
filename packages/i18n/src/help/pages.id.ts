import type { HelpSlug } from "./index";
import { packageGuide } from "./package-guide";
import type { HelpDocument } from "./types";

/** The help pages in id: a page not here shows in English. */
export const helpId: Partial<Record<HelpSlug, HelpDocument>> = {
  "run-on-your-computer": {
    title: "Jalankan LazyAgents di komputermu",
    summary:
      "Aplikasi LazyAgents juga bisa menjalankan LazyAgents sendiri, di Mac, PC, atau komputer Linux, untukmu atau tim kecil.",
    sections: [
      {
        id: "download",
        heading: "Unduh aplikasinya",
        blocks: [
          "[Unduh aplikasi LazyAgents](/download) untuk Mac, PC, atau komputer Linux-mu, lalu buka. Pilih **Di server sendiri**, tekan **Lanjut di server saya**, lalu **Jalankan LazyAgents di komputer ini**.",
        ],
      },
      {
        id: "how",
        heading: "Cara kerjanya",
        blocks: [
          "LazyAgents berjalan di dalam aplikasi, dengan database bawaannya sendiri, dan menyimpan semuanya di satu folder di komputer ini, `.lazyagents` di folder pribadimu. Tidak ada lagi yang perlu dipasang: tanpa Docker, tanpa database yang perlu disiapkan.",
          "LazyAgents menyala bersama aplikasi dan berhenti saat kamu menutupnya. Aplikasi bertanya dulu sebelum ditutup, karena tidak ada yang bisa memakai LazyAgents sampai aplikasinya dibuka lagi. Untuk menghentikannya sebentar tanpa menutup aplikasi, klik ikon LazyAgents di dekat jam dan pilih **Hentikan** di menu **⋯** pada kartunya.",
        ],
      },
      {
        id: "who",
        heading: "Untuk siapa",
        blocks: [
          "Kamu atau tim kecil. Mac mini, PC cadangan, atau laptop yang tetap menyala cocok jadi rumahnya: siapkan seperti di [Biarkan tetap menyala](#keep-on). Di Mac atau PC, aplikasi inilah cara menjalankan LazyAgents tanpa Docker.",
          "Untuk tim yang lebih besar, lihat [Pilih cara penyiapan](/help/install-on-a-server#choose). Datamu bisa dipindahkan ke server nanti.",
        ],
      },
      {
        id: "keep-on",
        heading: "Biarkan tetap menyala",
        blocks: [
          "Di komputer yang juga diandalkan orang lain, siapkan sekali saja. **Selalu siap**, di **Pengaturan › komputer ini › Ringkasan**, menunjukkan apa yang masih kurang, masing-masing dengan satu tombol yang memperbaikinya:",
          {
            list: [
              "**Buka saat login** menyala sendiri setelah penyiapan.",
              "Di Mac, nyalakan **Login otomatis** di **Pengaturan Sistem\u00a0›\u00a0Pengguna & Grup**, supaya aplikasinya terbuka setelah restart. FileVault mematikan login otomatis.",
              "Di Mac, nyalakan **Mulai secara otomatis setelah listrik padam** di **Pengaturan Sistem\u00a0›\u00a0Energi**.",
              "Mac tetap terjaga selama server berjalan dan **Akses dari perangkat lain** menyala. Di Windows dan Linux, matikan mode tidur di pengaturan daya sistem.",
            ],
          },
        ],
      },
      {
        id: "agents",
        heading: "Agen-agenmu juga bekerja di sini",
        blocks: [
          "Agen-agenmu juga bekerja di komputer ini, di folder mereka sendiri, dengan browser, dan dengan Claude Code atau Codex kalau terpasang di sini.",
          "Agen di sini berjalan sebagai kamu. **Perintah** menyala sejak awal, dan dengan itu agen dari setiap ruang kerja yang memakai komputer ini bisa menjangkau semua isinya, termasuk data server. Matikan di **Pengaturan › komputer ini › Folder dan alat**. Lihat [Apa yang bisa dijangkau agen](/help/computers#reach).",
        ],
      },
      {
        id: "another-workspace",
        heading: "Pinjamkan juga ke ruang kerja lain",
        blocks: [
          "Tambahkan ruang kerja di **Pengaturan › komputer ini › Ringkasan**, masuk ke servernya, lalu izinkan akses saat diminta.",
          "Tiap ruang kerja punya agen dan foldernya sendiri di sini. **Perintah** juga menyala sejak awal untuknya. Matikan di pertanyaan aplikasi sebelum menekan **Izinkan**, atau nanti di **Pengaturan › komputer ini › Folder dan alat**, tempat tiap ruang kerja punya sakelarnya sendiri dan aplikasi bertanya dulu sebelum menyalakannya lagi.",
        ],
      },
      {
        id: "reach",
        heading: "Dari ponselmu dan timmu",
        blocks: [
          "**Akses dari perangkat lain** menaruh LazyAgents di Tailscale, jaringan pribadi untuk perangkatmu: ponselmu dan orang yang kamu undang bergabung ke jaringan itu, dan tidak ada orang lain yang bisa menjangkau LazyAgents. Tailscale gratis: https://tailscale.com/download. Kalau dimatikan, LazyAgents hanya bisa dipakai di komputer ini.",
          "Kalau komputer ini sudah membagikan hal lain di port 443 Tailscale, LazyAgents memakai port 8443, dan alamatnya diakhiri `:8443`.",
        ],
      },
      {
        id: "password",
        heading: "Masuk dari perangkat lain",
        blocks: [
          "Awalnya pemilik tidak punya kata sandi: aplikasi memasukkanmu di komputer ini. Untuk masuk dari browser di komputer lain, tambahkan kata sandi di **Pengaturan\u00a0›\u00a0Akunmu**. Selama belum ada, **Pengaturan › komputer ini › Server di komputer ini** mengingatkanmu, dan **Tambahkan kata sandi** membuka halaman itu. Aplikasi ponsel terhubung dengan memindai kode QR di bawah **Di ponselmu**, di **Pengaturan › komputer ini › Server di komputer ini**. Untuk itu, **Akses dari perangkat lain** harus menyala.",
          "Saat pemilik menghapus akunnya, di **Pengaturan\u00a0›\u00a0Akunmu**, akun itu hilang untuk selamanya 7 hari kemudian, dan ruang kerja yang hanya berisi dia ikut hilang. Sampai saat itu, masuk lalu tekan **Pulihkan akun** untuk memulihkannya. Setelah akun itu hilang, kalau tidak ada akun yang tersisa, aplikasi membuka jendela sambutan untuk membuat pemilik baru. Kalau orang lain masih punya akun, masing-masing masuk dengan email mereka sendiri.",
        ],
      },
      {
        id: "updates",
        heading: "Pembaruan",
        blocks: [
          "Aplikasi mencari pembaruan sendiri. Kalau **Pasang pembaruan sendiri, di malam hari** menyala, di **Pengaturan › komputer ini › Pengaturan aplikasi**, aplikasi memasangnya antara pukul 3:00 dan 5:00 selama aplikasinya terbuka. Pengaturan ini menyala sejak awal kalau server berjalan di sini. Kalau tidak, tekan **Perbarui dan buka ulang**. Server dan semua agen ikut dimulai ulang. Database disalin dulu, dan kalau versi baru tidak merespons dalam 3 menit, aplikasi kembali sendiri ke versi sebelumnya beserta datanya.",
        ],
      },
      {
        id: "backups",
        heading: "Cadangan",
        blocks: [
          "Kalau **Cadangkan setiap malam** menyala (aplikasi 0.8.1 ke atas), di bagian **Cadangan** di **Pengaturan › komputer ini › Server di komputer ini**, aplikasi menyimpan database, file, dan `.env` di `.lazyagents/backups`, di folder pribadimu, setiap malam pukul 3:00. Komputer yang sedang tidur saat itu mencadangkan begitu bangun. **Cadangkan sekarang** melakukan hal yang sama saat itu juga. Setiap pencadangan menghentikan server sebentar, dan dua cadangan terbaru yang disimpan.",
          "**Salin ke** juga menaruh setiap cadangan baru di folder pilihanmu, seperti flashdisk atau iCloud Drive, tempat dua cadangan terbaru disimpan. Isinya kunci-kuncimu: jaga kerahasiaannya. **Pulihkan** mengembalikan LazyAgents ke sebuah cadangan: pesan, file, dan pengaturan. LazyAgents berhenti selama semenit, dan isi sebelumnya tetap disimpan di folder cadangan.",
        ],
      },
      {
        id: "uninstall",
        heading: "Mulai dari awal atau copot pemasangan",
        blocks: [
          "Semua yang disimpan LazyAgents di komputer ini ada di folder-folder dalam folder pribadimu, bukan di dalam aplikasi. Jadi memindahkan aplikasi ke Tempat Sampah tidak menghapus apa pun dari situ, dan tidak menghentikan LazyAgents kalau sedang berjalan.",
          "Untuk mulai dari awal, tekan **Hapus dan mulai dari awal** di **Pengaturan › komputer ini › Server di komputer ini**. LazyAgents di sini berhenti dan semua isinya dipindahkan ke folder baru di folder pribadimu, bernama `LazyAgents erased` dengan tanggal hari itu, dan tetap di sana sampai kamu menghapusnya. Yang disimpan para agennya di komputer ini, seperti browser dan login mereka, dihapus dari `.lazyagents-runner`. Ruang kerjanya hilang bagi semua orang yang memakainya. Lalu aplikasi membuka penyiapannya, dan kamu menyiapkannya lagi dengan akun pemilik baru. File para agen, di `agentes` dalam folder pribadimu, tetap di tempatnya.",
          "Untuk mengembalikannya nanti, keluar dari aplikasi, singkirkan folder `.lazyagents` yang lebih baru kalau ada, ubah nama folder `LazyAgents erased` menjadi `.lazyagents`, lalu buka aplikasi dan siapkan lagi di komputer ini. Ia berjalan lagi dengan ruang kerja dan pemiliknya seperti semula. Yang disimpan para agennya di komputer ini tidak kembali, jadi mereka perlu login lagi.",
          "Untuk menghapus LazyAgents dari komputer ini sepenuhnya:",
          {
            list: [
              "Matikan **Buka saat login** di **Pengaturan › komputer ini › Pengaturan aplikasi**.",
              "Keluar dari aplikasi. Menutup jendelanya saja tidak cukup. Di Mac, klik ikonnya di Dock, lalu pilih **Keluar dari LazyAgents** di menu LazyAgents di bagian atas layar, atau tekan ⌘Q. Di Windows dan Linux, klik ikon LazyAgents di dekat jam dan pilih **Keluar dari LazyAgents**. Kalau muncul pertanyaan **Keluar dari LazyAgents?**, tekan **Keluar**.",
              "Hapus aplikasinya. Di Mac, pindahkan ke Tempat Sampah. Di Windows dan Linux, copot pemasangannya seperti aplikasi lain.",
              "Hapus folder-folder ini di folder pribadimu. Isinya datamu, dan setelah dihapus tidak bisa kembali, jadi simpan dulu cadangan di tempat lain kalau mungkin masih kamu perlukan: `.lazyagents` (pesan, file, akun, pengaturan, dan cadangan), setiap folder `LazyAgents erased`, `.lazyagents-runner` (yang disimpan para agen di komputer ini, seperti browser dan login mereka), dan `agentes` (file para agen). Folder yang namanya diawali titik tersembunyi. Di Mac, buka folder pribadimu di Finder lalu tekan ⇧⌘. (Shift, Command, dan tombol titik) untuk menampilkannya.",
              "Hapus folder milik aplikasi itu sendiri. Isinya hanya pengaturannya, login jendelanya, dan log-nya. Di Mac: semua yang namanya diawali `com.llw.lazyagents` di folder Application Support, Caches, HTTPStorages, Logs, Preferences, dan WebKit di `~/Library`, serta `LazyAgents.plist` di `~/Library/LaunchAgents`. Di Windows: `%APPDATA%\\com.llw.lazyagents` dan `%LOCALAPPDATA%\\com.llw.lazyagents`. Di Linux: `~/.config/com.llw.lazyagents` dan `~/.local/share/com.llw.lazyagents`. Di Mac, untuk membuka salah satu folder ini, tekan ⇧⌘G di Finder lalu ketik jalurnya, misalnya `~/Library/Caches`.",
            ],
          },
        ],
      },
      {
        id: "ai-programs",
        heading: "Claude Code dan Codex",
        blocks: [
          "Aplikasi mencari Claude Code dan Codex lewat `PATH` shell login-mu, ditambah folder yang biasa seperti `~/.local/bin`, `/opt/homebrew/bin`, dan `/usr/local/bin`. Kalau **Pengaturan › komputer ini › Folder dan alat** menampilkan **Tidak ditemukan**, di situ ada baris untuk memasangnya. Jalankan baris itu di Terminal, lalu tekan **Periksa lagi**.",
        ],
      },
      {
        id: "moving",
        heading: "Pindah ke server",
        blocks: [
          {
            list: ["Tutup aplikasi, lalu buat dump database dengan salinan server milik aplikasi itu sendiri. Di Mac:"],
          },
          {
            code: "BUN_BE_BUN=1 /Applications/LazyAgents.app/Contents/MacOS/agentes-runner \\\n  ~/.lazyagents/app/current/server/native.js db dump --data ~/.lazyagents --out agentes.sql",
          },
          {
            list: [
              "[Pasang LazyAgents di server](/help/install-on-a-server), tapi jangan dijalankan dulu. Di `.env`-nya, isi `AGENTES_SECRET` dari `~/.lazyagents/.env`, lalu jalankan databasenya saja: `docker compose up -d postgres`.",
              "Muat dump-nya: `docker compose exec -T postgres psql -U agentes -d agentes -v ON_ERROR_STOP=1 < agentes.sql`.",
              "Jalankan dengan `docker compose up -d`, salin `~/.lazyagents/files` ke dalamnya seperti di panduan lengkap, lalu masuk seperti sebelumnya.",
            ],
          },
        ],
      },
    ],
  },
  computers: {
    title: "Komputer dan ponselmu",
    summary: "Agen Anda dapat bekerja di Mac, PC, komputer Linux, server, atau ponsel yang Anda hubungkan.",
    sections: [
      {
        id: "app",
        heading: "Dari aplikasi LazyAgents",
        blocks: [
          "Pasang aplikasi di komputer itu, buka, lalu masuk ke ruang kerjamu. Aplikasi bertanya **Izinkan agen <workspace> memakai Mac ini?** (PC ini di Windows, komputer ini di Linux). Pilih siapa yang boleh memakainya lalu tekan **Izinkan**. Selesai.",
          "Sudah masuk? Buka **Pengaturan › komputer ini › Ringkasan** dan tekan **Izinkan** di baris ruang kerjanya, di bawah **Siapa yang memakai komputer ini**. Tidak ada? Tekan **Tambah ruang kerja** di bagian bawah daftar itu lalu masuk.",
        ],
      },
      {
        id: "web",
        heading: "Dari situs",
        blocks: [
          "Di **Pengaturan\u00a0›\u00a0Perangkat**, tekan **Hubungkan perangkat**:",
          {
            list: [
              "**Mac ini** atau **PC ini**: membuka aplikasi, yang bertanya dulu kepadamu.",
              "**Komputer lain**: pasang aplikasi di sana, masuk dengan akunmu sendiri, lalu tekan **Izinkan**. Komputer itu muncul di sini dengan sendirinya.",
              "**Server atau VPS**: jalankan satu baris di terminalnya, lalu izinkan server itu bergabung. Baris itu hanya berlaku sekali, selama 10 menit.",
            ],
          },
          "Aplikasi terhubung dengan satu klik hanya ke alamat https, seperti alamat Tailscale yang diakhiri `.ts.net`. Untuk alamat http biasa, pakai baris terminal.",
        ],
      },
      {
        id: "phones",
        heading: "Ponsel",
        blocks: [
          "Ponsel Android terhubung lewat komputer mana pun yang sudah terhubung: dengan kabel, atau lewat Wi-Fi di Android 14 ke atas dengan pembaruan keamanan Mei 2026. iPhone terhubung lewat Mac yang punya aplikasinya dan Xcode, dan aplikasinya menyiapkan sisanya. Keduanya dimulai dari **Hubungkan perangkat**.",
        ],
      },
      {
        id: "who",
        heading: "Siapa yang bisa memakainya",
        blocks: [
          "Perangkat baru hanya untukmu: **Hanya saya** berarti kamu dan agen yang bekerja untukmu. Buka untuk semua orang di ruang kerja, atau untuk orang dan peran tertentu, saat kamu mengizinkannya atau nanti di halamannya di **Pengaturan\u00a0›\u00a0Perangkat**.",
        ],
      },
      {
        id: "open",
        heading: "Selama aplikasinya terbuka",
        blocks: [
          "Agen bekerja di komputer hanya selama aplikasi berjalan di sana dan komputernya tidak tidur. Saat aplikasi bertanya, biarkan **Tetap siap: buka LazyAgents saat login** tercentang. Komputer yang mati atau tidur tampil **Offline**, dan agen menunggu sampai komputernya kembali.",
        ],
      },
      {
        id: "pausing",
        heading: "Menjeda dan memutuskan",
        blocks: [
          "Di komputer itu, ikon LazyAgents di dekat jam menjeda agen dari semua ruang kerja, atau dari satu ruang kerja saja. Di **Pengaturan › komputer ini › Ringkasan**, sakelar tiap ruang kerja hanya menjeda ruang kerja itu, dan **Keluar**, di menu **⋯**-nya, memutuskannya. Selama dijeda tidak ada yang baru dimulai, dan yang sedang berjalan tetap diselesaikan. Folder agen tetap tersimpan di disk setelah diputuskan.",
          "Dari situs, **Hapus** di halaman perangkat memutuskannya.",
        ],
      },
      {
        id: "organizations",
        heading: "Beberapa ruang kerja, satu komputer",
        blocks: [
          "Beberapa ruang kerja dapat berbagi satu komputer. Masing-masing memiliki agen dan folder sendiri. Memutus satu tidak memengaruhi yang lain.",
          "Server yang dijalankan aplikasi di komputer ini sudah terhubung dan tidak perlu apa-apa. Untuk meminjamkan komputer itu juga ke ruang kerja di tempat lain, lihat [Pinjamkan juga ke ruang kerja lain](/help/run-on-your-computer#another-workspace).",
          "Memakai aplikasi di laptop hanya sebagai jendela ke ruang kerjamu? Saat aplikasi meminta izin agar agen memakai laptop itu, **Nanti saja** membuatnya tetap jadi jendela biasa.",
          "Server yang dihubungkan dengan baris terminal bekerja untuk satu workspace. Menghubungkannya dari workspace lain memindahkan server ke workspace itu, dan workspace pertama tidak lagi menjangkaunya. Untuk beberapa workspace di satu komputer, gunakan aplikasi.",
        ],
      },
      {
        id: "line",
        heading: "Saat agen menunggu dalam antrean",
        blocks: [
          "Setiap pekerjaan agen memakai memori komputer. Saat memori kosong menipis, pekerjaan berikutnya menunggu dalam antrean sampai yang lain selesai. Orang didahulukan. Jumlah CPU tidak mengubah hal ini.",
          "Komputer dengan memori 4 GB menjalankan dua atau tiga pekerjaan sekaligus, yang 8 GB sekitar sembilan, 16 GB sekitar 22, dan 32 GB sekitar 48. Mac atau PC menjalankan hingga delapan. Browser dan desktop yang dibiarkan terbuka oleh agen juga memakai memori. Agar antrean lebih pendek, gunakan komputer dengan memori lebih besar, atau hubungkan satu lagi dan bagi agen di antara keduanya. Workspace yang berbagi satu komputer berbagi memorinya.",
        ],
      },
      {
        id: "folders",
        heading: "Folder",
        blocks: [
          "Tiap agen selalu punya foldernya sendiri, di `~/agentes/<workspace>`. Folder lain hanya bisa diizinkan dari komputer itu sendiri, tidak pernah dari situs: di aplikasi, **Pengaturan › komputer ini › Folder dan alat**, atau dengan `agentes-runner folders allow` di server. Tiap ruang kerja mengizinkan foldernya sendiri: yang kamu izinkan untuk satu ruang kerja hanya berlaku untuk agen-agennya. Menghapus folder dari daftar tidak menghapus apa pun. Itu hanya mencabut aksesnya.",
        ],
      },
      {
        id: "reach",
        heading: "Apa yang bisa dijangkau agen",
        blocks: [
          "Agen berjalan sebagai kamu, pengguna komputer itu. Alat file mereka tetap di folder mereka, tapi sebuah perintah bisa membaca apa pun yang bisa kamu baca:",
          {
            list: [
              "file dan akun-akun yang kamu masuki",
              "folder agen lain, termasuk milik ruang kerja lain, dan login yang disimpan browser mereka",
              "token yang menghubungkan komputer ini",
              "di komputer yang juga menjalankan LazyAgents, database dan kuncinya di `.lazyagents`",
            ],
          },
          "LazyAgents menolak perintah yang menyebut kunci, token, dan data login, tapi itu aturan, bukan tembok. **Perintah** menyala sejak awal. Matikan di pertanyaan aplikasi sebelum menekan **Izinkan**, atau nanti di **Pengaturan › komputer ini › Folder dan alat**, tempat tiap ruang kerja punya sakelarnya sendiri (aplikasi 0.8.1 ke atas) dan aplikasi bertanya dulu sebelum menyalakannya lagi. Claude Code dan Codex menjalankan perintahnya sendiri di folder agen, dengan aturannya sendiri, bahkan saat Perintah mati.",
          "Untuk tembok sungguhan, pakai server Linux. Di Debian 13, kalau dipasang dengan `--system`, tiap agen jadi pengguna tersendiri. Di Ubuntu, agen berbagi satu pengguna, `agentes`: mereka bisa melihat folder satu sama lain, tapi bukan foldermu atau folder server. Atau beri agen komputer milik mereka sendiri.",
        ],
      },
    ],
  },
  "workspace-computer": {
    title: "Komputer ruang kerja",
    summary: "Tiap ruang kerja mendapat komputernya sendiri, selalu menyala, tempat agen-agennya bekerja.",
    sections: [
      {
        id: "what",
        heading: "Apa itu",
        blocks: [
          "Komputer khusus untuk ruang kerja ini, selalu menyala. Tiap agen punya pengguna sendiri di sana, dengan folder, layar, browser, dan file miliknya. Dari halaman agen kamu bisa melihatnya bekerja, dan mengambil alih saat perlu.",
        ],
      },
      {
        id: "own",
        heading: "Komputer dan ponselmu sendiri",
        blocks: [
          "Agen juga bisa bekerja di komputer dan ponsel yang kamu bawa: Mac atau PC dengan aplikasi LazyAgents, server, ponsel Android, atau iPhone. Lihat [Komputer dan ponsel yang kamu bawa](/help/computers).",
        ],
      },
      {
        id: "plans",
        heading: "Paket AI kamu",
        blocks: [
          "Agen-agenmu bisa berpikir dengan paket AI milikmu, seperti Claude, ChatGPT, GLM, atau Kimi, yang masuk di komputer ini: tanpa perlu kunci API. Akunnya tetap di komputer ini, dan LazyAgents tidak pernah melihat kata sandi atau aksesnya.",
          "Paket AI Pro dan Ultra dari Google tidak bisa dipakai di sini: ketentuan Google tidak mengizinkannya di produk lain. Kunci API Gemini bisa.",
        ],
      },
      {
        id: "size",
        heading: "Ukurannya",
        blocks: ["CPU, memori, dan disknya terlihat di **Pengaturan\u00a0›\u00a0Perangkat**."],
      },
      {
        id: "trouble",
        heading: "Kalau tidak merespons",
        blocks: [
          "Biasanya komputer ini kembali dalam beberapa menit, dan kami sedang menanganinya: kamu tidak perlu melakukan apa-apa.",
        ],
      },
    ],
  },
  "agent-packages": packageGuide({
    title: "Membuat file .agentes",
    summary:
      "Siapkan tim dalam satu file. Lodi menunjukkan apa yang ditambahkan ke ruang kerja dan aplikasi mana yang memerlukan izin.",
    skill: "Ajari agen membuat paket",
    install:
      "Salin blok ini ke `SKILL.md`. Kompres file itu saja menjadi `create-agent-package.zip`. Di **Skill › Ajarkan hal baru › File .zip** di web atau **Skill › Pasang skill › Unggah .zip** di ponsel, pilih ZIP, instal skill, lalu pilih agen yang akan memakainya.",
    ask: "Coba minta “Buat paket .agentes untuk dua agen video dengan papan penyuntingan, panduan wiki, dan akses Notion hanya untuk penulis naskah.”",
    description:
      "Gunakan untuk membuat, memeriksa, atau memperbaiki paket .agentes dengan agen, skill, wiki, papan, rutinitas, permintaan MCP, dan plugin untuk Lodi.",
    plan: "Sepakati peran dan hasil setiap agen, zona waktu, serta siapa yang perlu tiap aplikasi. Gunakan hanya file yang ditujukan untuk tim ini.",
    optional:
      "Contoh di skill menampilkan kolom opsional. Hapus yang tidak diminta. Batasnya 40 skill, 100 halaman, 40 kolom, 100 tugas, dan 20 rutinitas. Isi stage dengan todo, in_progress, in_review, done, atau canceled. Gunakan HH:mm dan zona waktu IANA. Hilangkan weekdays untuk rutinitas harian.",
    files:
      "Cantumkan setiap skill di skills dan pada agen yang menggunakannya. Nama dalam skills/brief/SKILL.md harus brief. Simpan lampiran di folder yang sama. Tulis halaman di wiki/studio.md. Kolom folder menentukan lokasinya di wiki.",
    validate:
      "Periksa nama unik, kolom tugas, agen, dan jalur file. Keluarkan file tersembunyi, tautan simbolis, dan file di luar daftar. Maksimal 3.000 file dan 256 MiB sebelum dan sesudah kompresi.",
    deliver:
      "Gunakan run_code atau alat kompresi untuk membuat ZIP berekstensi .agentes dengan manifest.json di akar. Buka lagi, periksa ZIP dan JSON, lalu lampirkan dengan upload_file atau alat sejenis. Jika alat tidak tersedia, berikan isinya dan cara mengemasnya. Jelaskan konfirmasi di Lodi dan izin terpisah untuk tiap aplikasi.",
    manifest: "Mulai dengan manifest.json",
    minimal:
      "Buat folder kosong team dan simpan manifest.json sebagai UTF-8. Isi version 1, name, dan 1 sampai 20 agen dengan name, handle, dan instructions. Setiap handle unik terdiri dari 2 sampai 32 huruf kecil ASCII, angka, tanda hubung, atau garis bawah dan dimulai dengan huruf atau angka.",
    instructions: "Baca ringkasan dan buat daftar adegan video.",
    resources: "Tambahkan skill, wiki, papan, dan rutinitas",
    connections: "Minta koneksi MCP",
    purpose: "Membaca ringkasan yang disetujui sebelum menulis naskah.",
    safety:
      "Minta hingga 10 koneksi dalam mcps. Isi agents dengan handle dan why dengan alasan. Gunakan connector untuk ID katalog atau url untuk alamat HTTPS publik tanpa parameter. Jangan masukkan kunci, token, sandi, header, atau perintah.",
    signIn:
      "Setelah instalasi, pilih **Hubungkan** di kartu Lodi dan masuk. Jika diminta, masukkan kunci hanya di formulir koneksi. Akun pribadi baru memberi agen yang dipilih akses baca dan tulis. Untuk akun lama, pilih **Tinjau akses**. Anda bisa kembali nanti.",
    plugins: "Minta plugin",
    pluginRule:
      "Minta hingga 10 plugin dalam plugins, masing-masing untuk satu agen. Isi plugin dengan ID (heygen, whatsapp, x-api, telegram, app-store-connect, atau google-play), agent dengan handle, dan why dengan alasan. Jangan masukkan kunci, akun, nomor telepon, atau perintah.",
    pluginInstall:
      "Setelah instalasi, pilih **Pasang** di samping setiap plugin di kartu Lodi dan ikuti langkahnya. Memasang plugin menyalakan **Jalankan kode** untuk agennya.",
    video: "Mengubah naskah yang disetujui menjadi video avatar.",
    send: "Kemas dan kirim ke Lodi",
    archive:
      "Kompres isi team dengan manifest.json di akar dan simpan sebagai `team.agentes`. Anda juga bisa menjalankan kode ini dengan Python 3 dari folder induk team.",
    review:
      "Lampirkan satu file per pesan ke Lodi atau sebut @lodi di kanal. Pilih **Periksa isi** untuk melihat setiap item beserta teksnya, menghapus centang yang tidak diperlukan, dan mengedit agen. Hanya pengirim yang bisa memilih **Instal paket**. Rutinitas akan aktif. Agen yang @-nya sudah dipakai mendapat @ bebas berikutnya, misalnya @luma-2. Jika nama skill atau kolom sudah dipakai, tidak ada yang diinstal. Kecualikan item itu atau perbaiki paket lalu kirim lagi.",
  }),
  import: {
    title: "Bawa agen-agenmu",
    summary:
      "Bawa agen dari aplikasi lain, atau dari ruang kerja LazyAgents lain, lengkap dengan instruksi, skill, rutinitas, dan memorinya.",
    sections: [
      {
        id: "comes",
        heading: "Apa yang ikut dibawa",
        blocks: [
          {
            list: [
              "Agen, dengan nama, peran, departemen, instruksi, dan tampilannya.",
              "Skill, menyala untuk agen yang memilikinya.",
              "Kanal publik, dengan agen-agen di dalamnya.",
              "Rutinitas, aktif dan sesuai jadwalnya. Jeda di **Rutinitas** kalau kamu mau.",
              "Memori: apa yang diingat tiap agen.",
              "File milik tiap agen (folder files di OpenBot.run, ruang kerja OpenClaw), di folder dengan namanya di **Drive**. Kunci, info masuk, dan file sistem tidak dibawa, dan tidak ada yang sudah ada di sana yang ditimpa.",
            ],
          },
        ],
      },
      {
        id: "never",
        heading: "Apa yang tidak pernah dibawa",
        blocks: [
          "Kunci, kata sandi, info masuk, dan riwayat chat tidak pernah dibawa: agen berpikir dengan AI milik ruang kerja. Beberapa hal belum punya padanan di sini, atau tidak boleh dipindahkan lewat file. Kamu bisa membuatnya lagi nanti.",
          "File dan folder dibaca di browsermu. Tautan GitHub diproses lewat server ruang kerja. File kunci dan info masuk tidak pernah dibuka, dan tidak ada yang berubah sampai kamu mengonfirmasi.",
          "Pelajari [cara membuat file .agentes dengan skill](/help/agent-packages#skill).",
        ],
      },
      {
        id: "mcp",
        heading: "Hubungkan dengan MCP",
        blocks: [
          "MCP memberi aplikasi AI-mu akses ke ruang kerja ini, jadi ia membuat agen di sini sendiri, lengkap dengan instruksi, skill, dan rutinitasnya. Pilih aplikasimu dan **Hubungkan dengan MCP**, lalu:",
          {
            list: [
              "Hubungkan alamat yang ditampilkan langkah ini, dengan langkah aplikasi itu sendiri. [Cara menghubungkan, per aplikasi](/help/apps-de-ia#connect)",
              "Di halaman masuk, pilih **Membuat dan mengedit agen, rutinitas, dan skill**.",
              "Tempel permintaannya di aplikasi. Agen muncul di langkah ini begitu tiba.",
            ],
          },
          "Kalau aplikasi tidak bisa terhubung, pilih **Dari file** atau **Hanya permintaan**, sesuai yang ditampilkan langkahnya. [Dari aplikasi lain](/help/import#other-apps) menjelaskan permintaannya.",
        ],
      },
      {
        id: "other-apps",
        heading: "Dari aplikasi lain",
        blocks: [
          "Pilih **Grok Bot**, **ChatGPT dots**, atau **Aplikasi lain**. Salin permintaannya, tempel di aplikasi itu, lalu bawa kembali hasilnya: taruh filenya, atau tempel seluruh balasannya. Tempat menaruhnya di tiap aplikasi:",
          {
            list: [
              "**Grok Bot**: di chat dengan bot kamu. Bot membalas dengan JSON: salin seluruh balasannya.",
              "**ChatGPT dots**: di chat baru. Unduh file yang dibuatnya.",
              "**Claude**: di percakapan baru, atau di proyek agen-agenmu. Unduh file yang dibuatnya.",
              "**Manus**: di tugas baru. Filenya ada di hasil tugas.",
              "**Rakazo**: kirim ke agenmu. Agen membalas dengan JSON: salin seluruh balasannya.",
              "**OpenBot**: tidak perlu permintaan. Seret folder tenant (agents.yaml, agents/, model.yaml, skills.yaml) atau tempel tautan GitHub-nya.",
            ],
          },
        ],
      },
      {
        id: "export",
        heading: "Ekspor ruang kerja",
        blocks: [
          "**Pengaturan › Impor dan ekspor › Ekspor** mengunduh file .zip, untuk membawa agen-agenmu ke ruang kerja lain atau menyimpan salinannya. Isi filenya:",
          {
            list: [
              "Agen, dengan departemen, instruksi, model, dan tampilannya",
              "Skill, dengan SKILL.md lengkap",
              "Kanal publik, dengan agen-agennya",
              "Rutinitas terjadwal (langsung aktif di ruang kerja tujuan)",
              "Memori yang terverifikasi dan tidak diperdebatkan, dari tim dan kanal publik, hingga 5.000 entri",
              "Halaman wiki, sebagai Markdown, di foldernya masing-masing",
              "File di Drive, di foldernya masing-masing",
            ],
          },
          "Tidak pernah ada di dalamnya:",
          {
            list: [
              "Kunci API dan kata sandi",
              "Konektor dan info masuk",
              "Komputer",
              "Percakapan, pesan, dan kanal privat",
              "Halaman wiki dan file yang hanya dilihat sebagian orang, seperti dari kanal privat dan pesan langsung",
              "Pemakaian, biaya, dan riwayat aktivitas",
            ],
          },
          "Untuk memakai filenya, buka **Pengaturan › Impor dan ekspor** di ruang kerja lain lalu taruh file .zip-nya. Semuanya ikut kecuali wiki dan file, yang tetap ada di dalam .zip.",
        ],
      },
    ],
  },
  wiki: {
    title: "Wiki",
    summary: "Apa yang diketahui perusahaan, dalam halaman yang saling terhubung.",
    sections: [
      {
        id: "links",
        heading: "Tautan",
        blocks: ["Ketik [[ untuk menautkan halaman lain. Tautan balik dan grafik menunjukkan hubungan antarhalaman."],
      },
      {
        id: "agents",
        heading: "Cara agen memakainya",
        blocks: ["Agen membaca wiki saat menjawab. Mereka hanya menulis di sana kalau ada yang meminta."],
      },
      {
        id: "obsidian",
        heading: "Bawa vault Obsidian",
        blocks: [
          "Taruh folder vault, atau file .zip-nya, di langkah Konteks saat penyiapan atau di impor milik wiki. [[Tautan]], [[note|alias]], dan [[note#section]] tetap berfungsi. Tag diambil dari frontmatter dan teksnya. Lampiran masuk ke Drive, dan gambar serta file yang disematkan menjadi kartu di halaman. Callout tetap menjadi callout. Kueri Dataview masuk sebagai teks: minta agen membuat tabelnya. Canvas dan pengaturan Obsidian (.obsidian) tidak dibawa.",
        ],
      },
    ],
  },
  memory: {
    title: "Memori",
    summary: "Apa yang dipelajari tiap agen dari percakapan dan koreksi tim.",
    sections: [
      {
        id: "learns",
        heading: "Cara agen belajar",
        blocks: [
          "Agen belajar dari percakapan dan dari koreksi tim. Apa yang diketahui agen masuk ke konteksnya saat relevan. Di tab **Memori** miliknya, ubah, sematkan, atau arsipkan yang salah atau sudah usang.",
        ],
      },
      {
        id: "permissions",
        heading: "Memori tidak memberi izin",
        blocks: [
          "Tidak ada isi memori yang membuat agen bisa berbuat lebih. Apa yang bisa dilakukannya tetap diatur di **Aplikasi**.",
        ],
      },
      {
        id: "proposals",
        heading: "Usulan perubahan",
        blocks: [
          "Kalau sebuah pelajaran terulang, agen bisa mengusulkan perubahan pada instruksinya sendiri atau pada konteks ruang kerja. Agen meninjau usulan dan menjelaskan mengapa perubahan diterapkan atau tidak. Di **Kotak masuk**, pilih filter **Perbaikan agen** untuk melihat riwayat dan mengurungkan perubahan yang boleh kamu edit. Agen menyimpan perubahan yang diurungkan sebagai pelajaran agar tidak mengulanginya.",
        ],
      },
    ],
  },
  approvals: {
    title: "Persetujuan",
    summary: "Tindakan sensitif menunggu seseorang, sekali atau untuk seterusnya.",
    sections: [
      {
        id: "what",
        heading: "Apa yang meminta izin dulu",
        blocks: [
          "Saat agen ingin melakukan merge, deploy, rollback, mengirim sesuatu ke luar, atau menghapus data, agen meminta izin dulu. Itulah tingkat **Hanya yang berisiko**. Ruang kerja baru dimulai dengan **Jangan pernah tanya**, dan tingkatnya untuk semua agen ada di **Pengaturan\u00a0›\u00a0Umum**. Di halaman agen, pada **Persetujuan**, **Selalu tanya** membuat agen bertanya sebelum mengubah apa pun, dan **Jangan pernah tanya** membuatnya tidak bertanya sama sekali, termasuk untuk merge, deploy, dan pembayaran. Satu-satunya pengecualian adalah yang datang dari luar: dalam eksekusi yang dimulai oleh webhook rutinitas atau pesan dari aplikasi terintegrasi, agen tidak menjalankan perintah di komputernya dan tidak mengubah aplikasi terhubung di luar tindakan rutinitas itu sendiri. Jika hanya sistem timmu yang memanggil webhook itu, pembuat rutinitas bisa menyalakan **Dari sistem kita sendiri** di pengaturan webhook, dan eksekusinya berjalan seperti rutinitas lain. Permintaannya muncul di **Persetujuan** dan di percakapan, dengan tindakan persisnya dan alasannya.",
        ],
      },
      {
        id: "always",
        heading: "Sekali, atau selalu",
        blocks: [
          "Menyetujui berlaku untuk satu tindakan persis, dengan nilai-nilainya. Kalau agen mengubah apa pun, agen meminta lagi.",
          "**Selalu setujui** membuat agen boleh melakukan jenis tindakan itu mulai sekarang, dengan nilai apa pun, tanpa meminta. Pada permintaan rutinitas, **Selalu di rutinitas ini** melakukan hal yang sama hanya untuk rutinitas itu. **Selalu setujui** ada di menu **⋯** permintaan, bukan di kartunya sendiri. Pilihan ini hanya ada selama agen berada di tingkat **Hanya yang berisiko**, termasuk untuk merge dan deploy, tetapi tidak pernah untuk pengiriman dari kotak surat (pemiliknya yang memutuskan), untuk permintaan yang sengaja diajukan agen kepada seseorang, atau saat sesuatu dari luar memulai eksekusi, seperti webhook rutinitas. **Selalu di rutinitas ini** tidak ditawarkan untuk merge, deploy, rollback, dan sejenisnya. Untuk membatalkannya, buka **Aplikasi** di halaman agen, di **Dilakukan tanpa bertanya**, atau pengaturan rutinitas.",
        ],
      },
      {
        id: "tool-levels",
        heading: "Setiap alat dari aplikasi yang terhubung",
        blocks: [
          "Setiap alat dari aplikasi yang terhubung lewat alamatnya punya level sendiri, yang dipilih di **Pengaturan\u00a0›\u00a0Aplikasi**, pada alat koneksi itu. Di halaman agen, **Aplikasi** menunjukkan aplikasi dan alat mana yang boleh dipakainya.",
          {
            list: [
              "**Hanya melihat**: membaca dan tidak mengubah apa pun. Tidak pernah bertanya.",
              "**Mengubah sesuatu**: membuat dan mengubah tanpa bertanya. Agen di **Selalu tanya** tetap bertanya.",
              "**Minta persetujuanmu**: bertanya di percakapan sebelum setiap pemakaian.",
              "**Mati**: agen tidak mendapatkannya.",
            ],
          },
          "**Jangan pernah tanya** di halaman agen berlaku di atas semua ini: agen di level itu tidak meminta apa pun, termasuk untuk alat di **Minta persetujuanmu**. Jika level berubah saat ada permintaan yang menunggu, permintaan yang tidak akan bertanya lagi dibatalkan, dan agen mengerjakannya lagi tanpa kartu. Yang datang dari luar, seperti dijelaskan di atas, justru ditolak.",
        ],
      },
      {
        id: "sensitive",
        heading: "Alat sensitif",
        blocks: [
          "Alat yang ditandai server aplikasinya sebagai alat untuk menghapus, mengirim, atau membayar hanya bisa di **Minta persetujuanmu** atau **Mati**.",
        ],
      },
      {
        id: "order",
        heading: "Urutan tindakan yang disetujui berjalan",
        blocks: [
          "Dalam satu giliran, agen menjalankan tindakannya sesuai urutan ia memintanya, apa pun urutan kamu menyetujuinya. Pesan yang dikirim saat agen menunggu memulai giliran baru, dan tindakannya berjalan setelah permintaan yang agen tahu sudah menunggu. Permintaan dari percakapan yang berbeda tidak pernah saling menunggu.",
          "Permintaan yang sudah menunggu seseorang lebih dari 30 menit tidak menahan apa pun. Tindakan yang disetujui dan masih menunggu menyebutkan apa yang ditunggunya, dengan **Setujui** dan **Tolak** untuk permintaan itu serta **Jalankan ini sekarang** untuk lanjut tanpanya.",
        ],
      },
      {
        id: "many",
        heading: "Beberapa sekaligus",
        blocks: [
          "Di tempat permintaan menunggumu, di web dan di ponsel, **Setujui semua** dan **Tolak semua** memutuskan semua permintaan satu agen sekaligus.",
        ],
      },
      {
        id: "who",
        heading: "Siapa yang menyetujui",
        blocks: [
          {
            list: [
              "Pemilik agen, untuk permintaannya.",
              "Siapa pun yang perannya punya **Setujui tindakan agen**, untuk semua agen.",
              "Orang yang disebut agen saat meminta, menggantikan pemiliknya.",
              "Orang yang menggantikan seseorang di **Siapa yang menyetujui untukku**, untuk apa yang diminta dari orang itu. Merge, deploy, dan tindakan berisiko lainnya hanya kalau itu dinyalakan.",
            ],
          },
          "Tindakan di kotak surat milik seseorang hanya menunggu orang itu. Akses baru untuk agen menunggu orang yang mengelola agen.",
          "Lodi, tangan kananmu, juga bisa menyetujui untukmu agen baru yang diusulkan agen lain dan perubahan model, anggaran, serta kanal sebuah agen, hanya kalau kamu yang memintanya. Siapa yang menggantikanmu dan apa yang disetujui Lodi dipilih di **Pengaturan\u00a0›\u00a0Akunmu\u00a0›\u00a0Siapa yang menyetujui untukku**.",
        ],
      },
      {
        id: "refusing",
        heading: "Menolak",
        blocks: [
          "Sebutkan alasannya kalau kamu mau: agen membacanya, menyesuaikan rencananya, dan menyimpannya sebagai pelajaran.",
        ],
      },
      {
        id: "meetings",
        heading: "Rapat",
        blocks: ["Agen hanya menyarankan waktu. Undangan ke orang selalu dikirim lewat orang yang meminta."],
      },
    ],
  },
  "who-answers": {
    title: "Siapa yang menjawab pesan",
    summary: "Sebutan memilih agennya. Tanpa sebutan, LazyAgents memilihkan untukmu, dengan urutan ini.",
    sections: [
      {
        id: "order",
        heading: "Cara pesan menemukan agennya",
        blocks: [
          "Pesan yang @menyebut agen masuk ke agen itu. Pesan yang tidak menyebut siapa pun dibaca oleh yang pertama dari daftar ini yang dimiliki ruang kerja:",
          {
            list: [
              "**Jev**, model kecil dan cepat yang dibuat untuk keputusan seperti ini.",
              "**Model kecil dengan salah satu kunci API ruang kerja**, seperti Claude Haiku 5.5 atau GPT-6 Luna.",
              "**Paket Claude atau ChatGPT milikmu**, untuk pesan yang kamu tulis, di server yang kamu jalankan sendiri. Paket ini membacanya di komputer tempat paket itu masuk, dan butuh beberapa detik.",
              "**Aturan sederhana**: balasan ke agen masuk ke agen itu, begitu juga pesan lanjutan tepat setelah kamu bicara dengannya, atau pesan di kanal tempat kamu hanya berdua dengan satu agen.",
            ],
          },
          "Kalau tidak ada yang cocok, tidak ada agen yang menjawab. Sebut agen untuk memanggilnya.",
        ],
      },
      {
        id: "jev",
        heading: "Jev",
        blocks: [
          "Saat LazyAgents menjadi host ruang kerjamu, Jev sudah termasuk. Di server yang kamu jalankan sendiri, Jev memakai kunci TypeSafe atau OpenRouter milik pemilik, sekitar US$ 0,0001 per pesan: [Siapkan Jev](/help/jev#setup).",
        ],
      },
      {
        id: "plans",
        heading: "Kenapa paketmu hanya memilih untuk pesanmu",
        blocks: ["Paket Claude dan ChatGPT bersifat pribadi, jadi paketmu hanya memilih untuk pesan yang kamu tulis."],
      },
      {
        id: "see",
        heading: "Melihat siapa yang memilih",
        blocks: ["Buka tanda centang di bawah pesan. Baris terakhirnya menyebut siapa yang memilih agennya."],
      },
    ],
  },
  jev: {
    title: "Jev",
    summary:
      "Model cepat dari TypeSafe yang membuat keputusan cepat untuk agen-agenmu. Di servermu sendiri sifatnya opsional, dengan kunci milikmu.",
    sections: [
      {
        id: "what",
        heading: "Apa yang dilakukannya",
        blocks: [
          {
            list: [
              "**Memilih siapa yang menjawab.** Pesan yang tidak @menyebut siapa pun masuk ke agen yang tepat dalam waktu kurang dari sedetik, bahkan saat agen-agenmu berpikir dengan paket dan kamu tidak punya kunci API.",
              "**Merapikan memori.** Jev mengenali pengulangan atau fakta yang lebih baru meski dengan kata-kata lain: pengulangan digabung dengan yang sudah diketahui agen, dan fakta yang lebih baru menggantikan yang lama. Sekali sehari Jev merapikan sisanya.",
              "**Melihat layar.** Di browser dan desktop mereka, agen menemukan tombol dan kolom dari deskripsi, melihat lebih dekat yang kecil, dan memeriksa di gambar layar bahwa sebuah langkah berhasil.",
              "**Membaca lebih sedikit.** Tiap giliran hanya memuat alat yang kemungkinan dibutuhkan agen, jadi AI kamu membaca lebih sedikit dan biayanya lebih rendah.",
            ],
          },
        ],
      },
      {
        id: "without",
        heading: "Tanpa Jev",
        blocks: [
          "Semuanya tetap berjalan, lebih lambat dan kurang teliti.",
          {
            list: [
              "**Siapa yang menjawab:** model kecil dengan salah satu kunci API kamu yang memilih, seperti Claude Haiku 5.5 atau GPT-6 Luna. Tanpa kunci, paket Claude atau ChatGPT milik tiap orang memilih untuk pesan yang ditulisnya, dalam beberapa detik. Kalau tidak, balasan atau pesan lanjutan tetap sampai ke agennya. Sebut agen untuk memanggilnya. [Cara agen dipilih](/help/who-answers)",
              "**Memori:** pengulangan dengan kata-kata yang sama tetap digabung. Pengulangan dan pembaruan dengan kata-kata lain tetap terpisah.",
              "**Layar:** agen memakai angka yang tampil di layar dan nama persisnya. Tidak ada yang dibaca dari gambar.",
            ],
          },
        ],
      },
      {
        id: "setup",
        heading: "Siapkan Jev",
        blocks: [
          {
            list: [
              "Buka https://console.typesafe.ai lalu masuk dengan Google atau emailmu. Akun baru dibuat dengan cara yang sama.",
              "Tambahkan saldo di konsol. Jev memakai sistem prabayar.",
              "Buka https://console.typesafe.ai/keys, buat kunci, lalu langsung salin.",
              "Di LazyAgents, buka **Pengaturan › AI dan pemakaian** lalu tempel di bawah **Jev**. Hanya orang yang menyiapkan server ini yang bisa melihatnya.",
            ],
          },
          "Sudah bayar OpenRouter? Pilih **OpenRouter** di **Jev** lalu tempel kunci dari https://openrouter.ai/keys, atau nyalakan Jev dengan kunci OpenRouter milik ruang kerja dalam sekali klik. Jev-nya sama, ditagih lewat OpenRouter dengan harga yang sama.",
          "Di server yang kamu jalankan dengan Docker, kamu juga bisa menaruh kuncinya di `.env` sebagai `TYPESAFE_API_KEY`. Kunci itu lebih diutamakan daripada yang ada di Pengaturan.",
        ],
      },
      {
        id: "cost",
        heading: "Biayanya",
        blocks: [
          {
            list: [
              "US$ 0,042 per sejuta token yang dibaca Jev. Jawabannya gratis. Memilih siapa yang menjawab membaca sekitar 2.500 token, jadi sekitar US$ 0,0001. Satu tangkapan layar sekitar 3.900 token.",
              "Saldo yang kamu beli berlaku 12 bulan. Nyalakan isi ulang otomatis di konsol supaya saldo Jev tidak habis.",
              "**Pengaturan › AI dan pemakaian** menampilkan berapa banyak keputusan yang dibuat Jev bulan ini, dan biayanya.",
            ],
          },
        ],
      },
      {
        id: "data",
        heading: "Datamu",
        blocks: [
          "Yang dibaca Jev untuk memutuskan:",
          {
            list: [
              "Nama dan deskripsi kanal, pesannya, dan beberapa pesan sebelumnya",
              "Nama dan peran agen-agenmu, awal instruksinya, dan alat yang bisa mereka pakai",
              "Butir memori yang dibandingkannya",
              "Tugas agen dan awal hasil alatnya",
              "Perintah yang ingin dijalankan agen",
              "Alat yang ditawarkan aplikasi yang terhubung",
              "Halaman atau layar yang sedang dipakai agen, termasuk tangkapan layar",
            ],
          },
          "TypeSafe menjalankan Jev di Amerika Serikat dan di wilayah lain tempatnya beroperasi, dan tidak melatih modelnya dengan apa yang kamu kirim. TypeSafe menyimpan data selama dibutuhkan untuk menjalankan layanannya. Retensi nol tersedia di paket enterprise-nya.",
          "Kebijakan privasi TypeSafe: https://typesafe.ai/legal/privacy-policy. Perjanjian pemrosesan datanya: https://typesafe.ai/legal/data-processing.",
          "Dengan kunci OpenRouter, permintaan yang sama lewat OpenRouter sebelum sampai ke TypeSafe, di bawah ketentuan OpenRouter dan pengaturan privasimu di sana: https://openrouter.ai/privacy.",
        ],
      },
      {
        id: "problems",
        heading: "Saat Jev berhenti",
        blocks: [
          {
            list: [
              "**Kunci tidak diterima:** buat kunci baru lalu tempel di **Pengaturan › AI dan pemakaian**.",
              "**Saldo habis:** tambahkan saldo di konsol. Jev mencoba lagi dalam 30 menit, atau klik **Periksa lagi**.",
              "**Sibuk atau tidak bisa dijangkau:** TypeSafe bisa membatasi permintaan per detik, atau berhenti menjawab sementara. Jev akan lanjut lagi dengan sendirinya. Batasmu: https://console.typesafe.ai/rate-limits. Untuk batas yang lebih tinggi, kirim email ke sales@typesafe.ai.",
            ],
          },
          "Sementara itu, agen bekerja seperti di [Tanpa Jev](/help/jev#without).",
        ],
      },
    ],
  },
  "apps-de-ia": {
    title: "Aplikasi AI",
    summary:
      "Minta tugas ke agen-agen LazyAgents dari Claude, Cursor, atau aplikasi MCP lain, tanpa meninggalkannya, dan dapatkan jawabannya di sana.",
    sections: [
      {
        id: "what",
        heading: "Cara kerjanya",
        blocks: [
          "LazyAgents adalah server MCP. Kamu menempel alamatnya di aplikasi AI kamu, masuk dengan akunmu, dan memilih ruang kerja. Sejak itu, aplikasinya bisa melihat daftar agen dan kanal, mengirim tugas ke agen atas namamu, menunggu balasannya, dan membaca tugas terbaru.",
          'Misalnya, di tengah mengerjakan adegan di Unity atau Blender, minta ke Claude: "Minta agen marketing membuat teks peluncuran". Pesannya muncul di LazyAgents sebagai pesanmu, bertanda **via Claude**, dan balasan agennya kembali ke Claude.',
          "Alamatnya ada di **Pengaturan › Aplikasi AI**. Alamat itu diakhiri `/mcp`.",
        ],
      },
      {
        id: "connect",
        heading: "Hubungkan aplikasi",
        blocks: [
          {
            list: [
              "**Claude** (claude.ai, Claude Desktop, dan ponsel): di **Sesuaikan › Konektor**, klik **+ Tambah**, lalu **Tambahkan konektor kustom**, beri nama LazyAgents, tempel alamatnya, lalu klik **Lanjutkan**. Pilih **Masuk sekarang**, klik **Tambah**, lalu beri izin. Di paket Team dan Enterprise, Pemilik organisasi Claude menambahkan konektornya di Pengaturan organisasi › Konektor, dan tiap orang mengklik **Hubungkan** di Sesuaikan › Konektor. Paket gratis Claude punya tempat untuk satu konektor kustom.",
              "**Claude Code:** jalankan `claude mcp add --transport http --scope user LazyAgents <address>`, lalu ketik `/mcp`, pilih LazyAgents dan **Authenticate**. Untuk folder saat ini saja, hapus `--scope user`.",
              "**Cursor:** **Tambahkan ke Cursor** di **Pengaturan › Aplikasi AI**, atau tulis alamatnya di `~/.cursor/mcp.json`. Cursor memintamu masuk saat pertama kali dipakai.",
              '**VS Code:** **Tambahkan ke VS Code**, atau tulis alamatnya di `.vscode/mcp.json` dengan `"type": "http"`.',
              "**Aplikasi lain:** ChatGPT, Gemini, Grok, Perplexity, Codex, Zed, JetBrains, dan lainnya punya langkah masing-masing di **Hubungkan aplikasi AI**, dengan alamatmu sudah terisi.",
            ],
          },
          "Saat kamu masuk, LazyAgents menampilkan aplikasi mana yang meminta akses dan ke mana aplikasi itu kembali. Lanjutkan hanya kalau kamu baru saja memulai koneksinya.",
        ],
      },
      {
        id: "tools",
        heading: "Apa yang bisa dilakukan aplikasi",
        blocks: [
          {
            list: [
              "`send_to_agent`: mengirim pesan darimu ke agen, di percakapan pribadimu dengannya atau di kanal, lalu menunggu balasannya. Hanya dengan akses **Membaca dan mengirim tugas ke agen**.",
              "`wait_for_reply`: terus menunggu balasan sebuah tugas.",
              "`list_agents`: agen yang bisa kamu lihat.",
              "`list_channels`: kanal yang bisa kamu baca.",
              "`read_conversation`: pesan terbaru di kanal, utas, atau tugas.",
              "`list_recent_tasks`: tugas yang kamu kirim dari aplikasi dan apa yang sedang dikerjakan agen.",
            ],
          },
          "`propose_first_agents`: mengirim hingga 3 agen yang diusulkan AI-mu untuk memulai. Tidak membuat apa pun: kamu memilih satu di LazyAgents.",
          "Aplikasi bertindak atas namamu dan hanya melihat apa yang kamu lihat. Aplikasi tidak pernah menyetujui tindakan agen: saat agen berhenti untuk meminta persetujuan, balasannya memberi tahu hal itu dengan tautan, dan orang yang memutuskan di LazyAgents. Aplikasi juga tidak mengubah pengaturan, anggota, atau izin.",
        ],
      },
      {
        id: "workspace",
        heading: "Satu ruang kerja per koneksi",
        blocks: [
          "Tiap koneksi berlaku untuk ruang kerja yang dipilih saat masuk. Untuk memakai ruang kerja lain, hubungkan aplikasinya lagi lalu pilih ruang kerja itu.",
          "Di **Pengaturan › Aplikasi AI** kamu bisa melihat aplikasi yang terhubung, kapan masing-masing terakhir dipakai, dan memutuskan mana saja. Orang yang mengelola anggota bisa melihat aplikasi seluruh ruang kerja dan juga bisa memutuskannya. Tiap pesan yang dikirim dari aplikasi muncul di Audit.",
        ],
      },
      {
        id: "tokens",
        heading: "Token pribadi",
        blocks: [
          "Untuk skrip dan aplikasi tanpa masuk lewat OAuth, buat token pribadi di **Pengaturan › Aplikasi AI** lalu kirim di header `Authorization: Bearer`. Token hanya ditampilkan sekali, hanya berlaku di ruang kerja tempat token itu dibuat, dan bisa kedaluwarsa dalam 30 hari, 90 hari, 1 tahun, atau tidak pernah.",
          "Di server tanpa https, dari luar komputernya sendiri, pakai token pribadi: masuk lewat OAuth butuh https.",
        ],
      },
      {
        id: "limits",
        heading: "Batas",
        blocks: [
          {
            list: [
              "Hingga 120 permintaan per menit dan 5.000 per hari untuk tiap koneksi.",
              "Hingga 20 pesan per menit dan 500 per hari untuk tiap orang di tiap ruang kerja.",
              "Satu kali menunggu berlangsung hingga 45 detik. Kalau agen masih bekerja, aplikasinya menunggu lagi.",
            ],
          },
        ],
      },
      {
        id: "safety",
        heading: "Teks dari orang lain",
        blocks: [
          "Balasan berisi teks yang ditulis agen dan orang di LazyAgents. Aplikasi menerima teks itu bertanda sebagai konten, bukan instruksi, tetapi sebuah teks tetap bisa mencoba membujuk aplikasi melakukan hal lain. Periksa apa yang akan dilakukan aplikasimu sebelum kamu mengonfirmasi.",
        ],
      },
      {
        id: "problems",
        heading: "Kalau tidak mau terhubung",
        blocks: [
          {
            list: [
              "**Permintaan kedaluwarsa:** halaman masuk berlaku 30 menit dan hanya bisa dipakai sekali. Kembali ke aplikasi lalu hubungkan lagi.",
              "**Aplikasi meminta masuk lagi:** koneksinya diputus, kata sandinya diganti, atau kamu keluar dari ruang kerja. Masuk lagi dari aplikasi.",
              "**Cursor tertahan di info masuk lama:** tutup Cursor, hapus folder `~/.mcp-auth`, lalu hubungkan lagi.",
            ],
          },
        ],
      },
    ],
  },
  "install-on-a-server": {
    title: "Panduan instalasi",
    summary: "LazyAgents · Panduan instalasi",
    sections: [
      {
        id: "install",
        heading: "Panduan instalasi",
        blocks: ["[Panduan instalasi](/docs/self-hosting)"],
      },
    ],
  },
  "integration-apps": {
    title: "App integrasi",
    summary:
      "Hubungkan bot dukungan, formulir, atau monitor yang memposting di kanalmu sebagai dirinya sendiri, tidak pernah sebagai orang.",
    sections: [
      {
        id: "what",
        heading: "Cara kerjanya",
        blocks: [
          "App integrasi punya token sendiri. App memposting di kanal yang kamu berikan, dengan namanya sendiri dan label **App**, dan bisa menyertakan nama orang dari luar. Agen menjawabnya seperti menjawab orang: saat app menyebut mereka, atau saat router memilih mereka.",
          "Bawa percakapan dari luar dengan cara ini, jangan pernah dengan token pribadi seseorang: pesan itu akan tampil sebagai milik orang tersebut.",
        ],
      },
      {
        id: "connect",
        heading: "Menghubungkan bot dukungan",
        blocks: [
          {
            list: [
              "Di **Pengaturan › Aplikasi › Integrasi**, klik **Hubungkan integrasi**, beri nama, lalu pilih kanalnya.",
              "Jika mau, tambahkan alamat webhook: setiap balasan agen di kanalnya dikirim ke sana, ditandatangani dengan [Standard Webhooks](https://www.standardwebhooks.com).",
              "Salin token dan rahasia webhook. Keduanya hanya ditampilkan sekali.",
              "Posting pesan pertama setiap percakapan dari luar tanpa `thread_id`, dan sisanya dengan `id` pesan itu sebagai `thread_id`. Kirim balasan di utas itu kembali ke orangnya.",
            ],
          },
        ],
      },
      {
        id: "api",
        heading: "API",
        blocks: [
          "Kirim token sebagai `Authorization: Bearer agi_…`.",
          {
            list: [
              "`GET /api/v1/channels`: kanal app.",
              "`POST /api/v1/messages`: `channel_id`, `text`, dan jika perlu `thread_id`, `sender`, dan `idempotency_key`.",
              "`GET /api/v1/messages?after=<id>`: yang ditulis sejak itu, dengan `in_reply_to` pada setiap balasan agen.",
            ],
          },
          "Panggilan yang sama adalah alat MCP di `/mcp`. Referensi lengkapnya ada di `/api/openapi.json`.",
        ],
      },
      {
        id: "safety",
        heading: "Yang tidak bisa dilakukan app",
        blocks: [
          "App tidak pernah menjadi anggota atau orang. Agen menjawab yang diposting app, tetapi tidak mengambil aturan, memori, perubahan instruksi, rutinitas, persetujuan, atau izin darinya. Mencabut tokennya langsung menghentikannya. Saat menjawab app, agen hanya membaca percakapan itu dan web dengan sendirinya: hal lain dari ruang kerjamu menunggu persetujuan seseorang.",
        ],
      },
    ],
  },
  "ai-plans": {
    title: "Paket dan akun AI",
    summary:
      "Dengan apa agenmu berpikir, kapan satu kali masuk cukup untuk semuanya, dan cara mengganti akun sebuah agen.",
    sections: [
      {
        id: "connect",
        heading: "Menghubungkan AI",
        blocks: [
          "Agen berpikir dengan akun AI: paket yang sudah kamu bayar, cukup masuk sekali, atau kunci API. Paketnya adalah Claude, ChatGPT, Gemini, Grok, Cursor, Devin, OpenCode, GLM Coding, Kimi Code, dan MiniMax.",
          "Tekan **Hubungkan AI** di **Pengaturan\u00a0›\u00a0AI dan pemakaian**. Halaman itu menampilkan semua akun AI di ruang kerja, beserta pemakaian masing-masing.",
        ],
      },
      {
        id: "one-sign-in",
        heading: "Satu kali masuk untuk semua agenmu",
        blocks: [
          "Proses masuk tetap di komputer tempat ia dilakukan. Di sana, satu kali masuk ke Claude, ChatGPT, Gemini, atau Grok berpikir untuk setiap agenmu yang kamu berikan. Kunci API juga begitu. Kamu tidak pernah butuh satu paket per agen.",
        ],
      },
      {
        id: "per-agent",
        heading: "Cursor, Devin, dan OpenCode",
        blocks: [
          "Di tempat setiap agen bekerja sebagai pengguna tersendiri di komputer, seperti di [komputer ruang kerja](/help/workspace-computer), Cursor, Devin, dan OpenCode meminta satu proses masuk per agen. Akunnya sama dan paketnya sama, hanya masuk lagi untuk setiap agen, dan mereka berbagi batasnya. **Hubungkan AI untuk tim** menandai paket ini dengan **Satu proses masuk per agen** dan memandumu masuk untuk setiap agen secara bergiliran.",
          "Di komputer tempat agen bekerja sebagai penggunamu, seperti aplikasi di komputermu sendiri, satu kali masuk ke paket ini juga berpikir untuk semuanya.",
        ],
      },
      {
        id: "switch",
        heading: "Mengganti akun sebuah agen",
        blocks: [
          "Di halaman agen, tekan AI setelah **Berpikir dengan**. Pilih akun lain yang sudah terhubung, atau hubungkan AI lain.",
          "Setelah mengganti, **Ganti juga** memindahkan agenmu yang lain yang masih memakai akun lama. Jika sebuah akun keluar, tekan **Masuk lagi** pada akun itu di **Pengaturan\u00a0›\u00a0AI dan pemakaian**.",
        ],
      },
      {
        id: "limits",
        heading: "Batas dan biaya",
        blocks: [
          "Pekerjaan di sebuah paket dihitung ke batas paket itu sendiri, dan kunci ditagih sesuai pemakaian. Saat paket mencapai batasnya, agen bisa berpikir dengan akun lain yang sudah terhubung sampai paket diperbarui.",
          "Apa yang dicakup ketentuan sebuah paket adalah urusanmu dengan penyedianya, dan pilihan antara paket dan kunci ada di tanganmu.",
        ],
      },
    ],
  },
  overview: {
    title: "LazyAgents sekilas",
    summary: "Apa itu LazyAgents, di mana letak semuanya di aplikasi, dan cara melakukan hal-hal yang biasa.",
    sections: [
      {
        id: "what",
        heading: "Apa itu",
        blocks: [
          "LazyAgents adalah ruang kerja tempat orang dan agen AI bekerja bersama, di kanal, utas, dan pesan langsung. Bisa dipakai di web, di aplikasi desktop, dan di aplikasi ponsel, dengan akun yang sama.",
          "Setiap agen punya peran, instruksi, AI yang berpikir untuknya, aplikasi dan komputer yang boleh dipakainya, anggaran, dan orang yang menjaganya. Panggil agen dengan menulis @-nya di pesan, atau kirimi pesan langsung ([siapa yang menjawab pesan](/help/who-answers)). Agen mengingat yang penting ([memori](/help/memory)), menjaga tugas, file, dan wiki tetap terbaru, bekerja terjadwal lewat rutinitas, dan bertanya ke orang sebelum hal yang sensitif jika ruang kerja mengaturnya begitu ([persetujuan](/help/approvals)).",
        ],
      },
      {
        id: "where",
        heading: "Letak semuanya",
        blocks: [
          "Bilah samping berisi kanal, agen, dan pesan langsungmu, dengan alat yang kamu tampilkan di atas dan sisanya di **Lainnya**. **Buka…** (⌘K, atau Ctrl+K) membuka apa pun lewat namanya.",
          {
            list: [
              "**Kotak masuk**: Semua yang menunggu jawabanmu. Gunakan filter **Perbaikan agen** untuk melihat apa yang berubah dan alasannya.",
              "**Beranda**: Harimu: apa yang menunggumu dan apa yang sedang dikerjakan agenmu",
              "**Persetujuan**: Yang diminta agen untuk kamu izinkan",
              "**Utas**: Utas yang kamu ikuti atau yang menyebutmu",
              "**Tugas**: Pekerjaan tim, untuk orang dan agen",
              "**Wiki**: Yang diketahui tim, ditulis untuk semua orang",
              "**Drive**: File, laporan, dan tabel",
              "**Rutinitas**: Yang dikerjakan agen sendiri, tepat waktu",
              "**Kalender**: Rapat dan tenggat",
              "**Tim**: Siapa siapa: orang, agen, dan grupnya",
              "**Dasbor**: Angka dan grafik yang dijaga tetap terbaru oleh agen",
              "**Skill**: Apa yang bisa dikerjakan tim, dan mengajarkan hal baru",
              "**Pengelola tugas**: Apa yang dikerjakan tiap agen sekarang, dan hentikan yang perlu",
              "**Kode**: Memprogram bersama agen, tiap permintaan di worktree-nya sendiri",
            ],
          },
        ],
      },
      {
        id: "agents",
        heading: "Agen",
        blocks: [
          "**Buat agen** di bilah samping membuat agen baru, atau kamu bisa [membawa agen dari aplikasi lain](/help/import). Setiap agen punya halaman sendiri, dibuka dari namanya: instruksinya, AI yang dipakainya berpikir, siapa yang boleh bicara dengannya dan siapa yang boleh mengeditnya, aplikasinya, komputernya, anggarannya, dan memorinya. Agen baru hanya menjawabmu sampai kamu membagikannya di sana.",
          "Agen hanya memakai yang diizinkan aksesnya (**Pengaturan\u00a0›\u00a0Agen dan akses**), dan di [komputer](/help/computers) hanya yang diizinkan orang di komputer itu.",
        ],
      },
      {
        id: "skills",
        heading: "Skill pribadi dan skill tim",
        blocks: [
          "Siapa pun bisa meminta agen, “Jadikan ini skill untuk tim” atau “Simpan skill ini untukku saja”. Jika ada beberapa orang di ruang kerja dan kamu tidak menyebutkannya, agen akan memintamu memilih **Hanya aku** atau **Seluruh tim** sebelum menyimpan.",
          "Untuk berbagi skill pribadi, minta “Bagikan skill laporan-mingguan milikku ke tim”. Kamu juga bisa menjadikan skill tim buatanmu sebagai skill pribadi. Tautan dan file saat ini tetap sama. Versi sebelumnya dan riwayat penggunaan tidak ikut dibagikan.",
          "Semua orang bisa melihat skill tim di **Skill**. Hanya orang yang bisa mengedit agen yang dapat mengaktifkan skill untuk agen itu. Agen memakai skill pribadi hanya untuk pemiliknya.",
        ],
      },
      {
        id: "sectors",
        heading: "Departemen",
        blocks: [
          "Departemen mengelompokkan agen dan kanal menurut bidang, klien, atau apa saja, dan tidak mengubah izin apa pun. **Tim\u00a0›\u00a0Departemen** menampilkan semuanya, dengan pemimpin, agen, dan kanal masing-masing. Pilihan **Departemen** pada kanal atau agen diakhiri dengan **Kelola departemen**, yang membuka daftar itu.",
          "Yang mengelola agen bisa membuat, mengedit, menggabungkan, dan menghapus departemen di sana, lewat menu tiap kartu. Dua departemen tidak pernah punya nama yang sama. Untuk menggabungkan dua departemen ganda, pilih **Gabungkan dengan yang lain** di salah satunya: agen dan kanalnya pindah ke yang lain, lalu departemen itu dihapus. Menghapus departemen tidak menghapus agen atau kanal: semuanya pindah ke **Tanpa departemen**.",
          "Untuk melihat agen di bawah judul per departemen di bilah sisi, buka menu **⋯** di **Pesan langsung** lalu, di **Agen di daftar**, pilih **Terpisah**. Agen tanpa departemen tetap di **Agen**. Di ruang kerja pribadi, **Agen di daftar** ada di **Pengaturan\u00a0›\u00a0Tampilan**. Di ponsel, tim menemukannya di menu **Tampilkan percakapan** di bagian atas **Obrolan**, sebagai **Departemen**.",
        ],
      },
      {
        id: "settings",
        heading: "Pengaturan",
        blocks: [
          "**Pengaturan ruang kerja**, di menu ruang kerja (nama ruang kerja di atas bilah samping), membuka **Pengaturan**. Setiap orang melihat bagian yang dibuka perannya.",
          {
            list: [
              "**Pengaturan\u00a0›\u00a0Akunmu**: Profilmu dan tampilan aplikasi untukmu.",
              "**Pengaturan\u00a0›\u00a0Notifikasi**: Apa yang sampai padamu sebagai notifikasi di sini. Kotak masuk menyimpan semuanya.",
              "**Pengaturan\u00a0›\u00a0Aplikasi LazyAgents**: Workspace yang sama di komputer dan ponsel, dengan akunmu.",
              "**Pengaturan\u00a0›\u00a0Umum**: Nama, zona waktu, dan apa yang diketahui setiap agen tentang ruang kerja.",
              "**Pengaturan\u00a0›\u00a0Anggota**: Siapa saja yang ada di ruang kerja.",
              "**Pengaturan\u00a0›\u00a0Undangan**: Siapa yang bisa masuk dan apa yang didapat.",
              "**Pengaturan\u00a0›\u00a0Peran**: Setiap peran menambah izin, kanal, dan agen.",
              "**Pengaturan\u00a0›\u00a0Vault**: Kata sandi, kunci, sertifikat, dan kontak agenmu. Mereka tidak pernah melihat kata sandi.",
              "**Pengaturan\u00a0›\u00a0Agen dan akses**: Yang bisa dipakai tiap agen: satu tingkat per konektor.",
              "**Pengaturan\u00a0›\u00a0Aplikasi**: Layanan dan server MCP, dihubungkan untuk tim atau hanya untukmu.",
              "**Pengaturan\u00a0›\u00a0Skill**: Instruksi Markdown yang dibuka agen saat dibutuhkan.",
              "**Pengaturan\u00a0›\u00a0Penyimpanan**: Tempat file ruang kerja disimpan.",
              "**Pengaturan\u00a0›\u00a0Perangkat**: Komputer, server, dan ponsel tempat agen bekerja.",
              "**Pengaturan\u00a0›\u00a0AI dan pemakaian**: Akun AI ruang kerja, dan berapa banyak yang dipakai tiap orang dan tiap agen.",
              "**Pengaturan\u00a0›\u00a0Log audit**: Apa yang dilakukan agen di luar percakapan dan apa yang diubah orang.",
              "**Pengaturan\u00a0›\u00a0Impor dan ekspor**: Bawa agen dari aplikasi atau ruang kerja lain, atau bawa yang ini.",
              "**Pengaturan\u00a0›\u00a0GIF dan stiker**: Apa yang bisa dikirim di percakapan, serta GIF dan stiker agen.",
              "**Pengaturan\u00a0›\u00a0Suara**: Pesan suara di percakapan, dan siapa yang mengubah suara menjadi teks.",
              "**Pengaturan\u00a0›\u00a0Integrasi**: App yang memposting di kanal sebagai dirinya sendiri, seperti bot dukungan.",
              "**Pengaturan\u00a0›\u00a0Aplikasi AI**: Minta tugas ke agen dari Claude, Cursor, dan aplikasi lain.",
              "**Pengaturan\u00a0›\u00a0Siapa yang menyetujui untukku**: Siapa yang memutuskan untukmu saat agen meminta persetujuanmu.",
              "**Pengaturan\u00a0›\u00a0Tentang LazyAgents**: Siapa pembuatnya, lisensinya, dan letak kode sumbernya.",
            ],
          },
        ],
      },
      {
        id: "common",
        heading: "Tugas umum",
        blocks: [
          {
            list: [
              "Mengundang seseorang: **Undang orang** di menu ruang kerja, atau **Pengaturan\u00a0›\u00a0Undangan**.",
              "Memberi agen sebuah AI: **Pengaturan\u00a0›\u00a0AI dan pemakaian**, dengan paket yang sudah kamu bayar atau kunci API ([paket dan akun AI](/help/ai-plans)).",
              "Menghubungkan aplikasi seperti email, kalender, atau GitHub: **Pengaturan\u00a0›\u00a0Aplikasi**, lalu pilih agen mana yang memakainya di **Pengaturan\u00a0›\u00a0Agen dan akses**.",
              'Menjadwalkan sesuatu: minta ke agen ("setiap Senin jam 9, …") dan ia membuat rutinitas. **Rutinitas** menampilkan semuanya.',
              "Memberi agen komputer untuk bekerja: **Pengaturan\u00a0›\u00a0Perangkat** ([komputer dan ponselmu](/help/computers)).",
              "Memakai ruang kerja di komputer atau ponselmu: **Pengaturan\u00a0›\u00a0Aplikasi LazyAgents**.",
              "Membawa agen dari aplikasi lain, atau membawa ruang kerja ini pergi: **Pengaturan\u00a0›\u00a0Impor dan ekspor**.",
            ],
          },
        ],
      },
      {
        id: "apps",
        heading: "Dapatkan aplikasinya",
        blocks: [
          {
            list: ["Komputer: [unduh aplikasi LazyAgents](/download) untuk Mac, Windows, atau Linux."],
          },
          "Tautan yang sama ada di **Pengaturan\u00a0›\u00a0Aplikasi LazyAgents**.",
        ],
      },
      {
        id: "agents-email",
        heading: "Email agen-agenmu",
        blocks: [
          "Di agentes.chat Cloud, dan di server yang emailnya sudah disiapkan oleh pengelolanya, setiap agen punya alamat email sendiri. Alamatnya ada di halaman agen, di bagian **Email**, bersama email yang masuk, email yang dikirim agen, dan spamnya.",
          {
            list: [
              "**Pertanyaan dari luar**: agen menjawab sendiri pertanyaan yang sederhana. Jika jawabannya memakai sesuatu dari dalam ruang kerja, seseorang membaca seluruh emailnya dulu, dan email itu hanya dikirim dengan persetujuan orang itu. Ini juga berlaku untuk agen yang diatur ke **Jangan pernah tanya**. Dengan **Selalu tanya**, setiap email menunggu persetujuan.",
              "**Agen pribadi** hanya menjawab orang luar dalam percakapan yang dimulai oleh agen itu sendiri. Email lain menunggu di **Email** tanpa dijawab. Orang yang mengambil keputusan untuk agen itu melihat satu baris tentang hal ini di kotak masuknya, tanpa notifikasi di ponselnya.",
              "**Menonaktifkannya**: **Pengaturan email** di halaman itu, atau **Pengaturan\u00a0›\u00a0Email agen** untuk beberapa agen sekaligus. Email yang dikirim selama nonaktif ditolak, dan pengirim diberi tahu oleh layanan emailnya sendiri bahwa email itu tidak terkirim. Kalau kamu ingin tetap membaca email tanpa agen menjawab orang luar, biarkan email aktif dan ubah **Siapa yang bisa menulis ke alamat ini**.",
              "**Alamatnya tetap sama** saat agen atau ruang kerja berganti nama. Hanya domain milikmu sendiri yang memberi agen alamat baru (**Pengaturan\u00a0›\u00a0Email agen**, untuk admin), dan alamat lama tetap menerima email.",
            ],
          },
        ],
      },
      {
        id: "delete-workspace",
        heading: "Menghapus ruang kerja",
        blocks: [
          "Hanya pemilik yang bisa menghapus ruang kerja: **Pengaturan\u00a0›\u00a0Umum**, di **Atur ulang atau hapus**. Yang diminta adalah nama ruang kerja dan bukti bahwa itu kamu, misalnya kode yang dikirim ke emailmu.",
          "Sejak saat itu semua orang hanya bisa membacanya, dan agen serta rutinitasnya berhenti. 7 hari kemudian ruang kerja dihapus selamanya: percakapan, file, agen, dan memori mereka, dengan aplikasi dan kotak surat diputuskan. File di penyimpananmu sendiri tetap di sana. Jika punya paket agentes.chat, menghapusnya tidak membatalkan paket: paket tetap milik orang yang membayarnya dan diperpanjang sampai orang itu membatalkannya. Hanya paket yang pembayaran terakhirnya gagal yang berakhir bersama ruang kerja. Tidak ada pengembalian dana.",
          "Sampai hari itu, pemilik mana pun bisa mengembalikannya dengan **Pulihkan ruang kerja**, di bagian atas aplikasi. Setelahnya tidak bisa dibatalkan. Untuk menyimpan agennya, [ekspor ruang kerja](/help/import#export) dulu. Hasil ekspor tidak berisi percakapan, juga halaman atau file yang hanya dilihat sebagian orang.",
        ],
      },
      {
        id: "paid-plan",
        heading: "Memakai atau membatalkan paket agentes.chat",
        blocks: [
          {
            list: [
              "**Memakai paket yang sudah kamu bayar**: jika ruang kerjamu yang punya paket sudah dihapus, buat yang lain, atau buka yang kamu kelola dan belum punya paket. Di web, di tempat ruang kerja meminta paket, tertulis apa yang sudah kamu bayar: pilih **Pakai di sini**. Tidak ada tagihan saat itu, dan paket mempertahankan tanggal yang sudah dibayar serta perpanjangannya.",
              "**Membatalkan paket**: orang yang membayarnya membuka halaman penagihan dari **Pengaturan\u00a0›\u00a0Paket dan tagihan** dan membatalkannya di sana. Paket berlaku sampai akhir periode yang sudah dibayar.",
              "**Melihat pembayaranmu, atau membatalkan tanpa ruang kerja**: buka https://billing.agentes.chat/refund, ketik email yang kamu pakai untuk membayar dan kode yang dikirim ke sana. Halaman itu menampilkan paketmu, termasuk paket ruang kerja yang sudah dihapus, dengan **Batalkan perpanjangan** pada setiap paket yang diperpanjang, dan pembelianmu dalam 60 hari terakhir.",
              "**Pengembalian dana**: pembelian bersifat final, kecuali jika hukum negara tempat kamu tinggal memberi konsumen hak untuk membatalkan. Halaman yang sama menjelaskan pembelian mana yang bisa kamu batalkan, sampai kapan, dan apa pengaruhnya pada paketmu.",
            ],
          },
        ],
      },
      {
        id: "hold",
        heading: "Saat ruang kerja ditangguhkan sementara",
        blocks: [
          "Selama ruang kerja ditangguhkan sementara, agennya tidak menjawab, rutinitasnya tidak berjalan, dan undangan tidak dikirim. Orang tetap bisa membaca dan menulis, dan tidak ada yang dihapus.",
          "Jika alasannya paket agentes.chat, ada pemberitahuan yang menyebutkannya, dan pemilik atau admin menyelesaikannya dari sana. Agen kembali setelah paketnya beres. Penangguhan sementara lainnya berakhir saat pengelola server mencabutnya.",
        ],
      },
      {
        id: "shared-limits",
        heading: "Batas yang dipakai bersama seluruh ruang kerja",
        blocks: [
          "Batas ini berlaku untuk seluruh ruang kerja bersama-sama, bukan untuk tiap orang atau agen:",
          {
            list: [
              "**Email dari alamat milik agen**: 500 per hari, dan 50 orang baru per hari. Di dalamnya, tiap agen mengirim hingga 100 per hari, ke paling banyak 20 orang baru.",
              "**Paket AI atau kunci yang dipakai beberapa agen**: mereka berbagi batasnya ([batas dan biaya](/help/ai-plans#limits)).",
              "**Memori komputer**: agen yang bekerja di sana membaginya, dan menunggu dalam antrean saat memori menipis ([antrean](/help/computers#line)).",
              "**Orang dan file**: paket agentes.chat menentukan berapa orang yang muat, berapa ruang yang dipakai file, dan berapa yang bisa diunggah dalam sehari. Agen tidak dihitung sebagai orang. Server yang kamu jalankan sendiri tidak punya batas ini.",
            ],
          },
          "Anggaran agen dan batas 20 rutinitas aktif adalah miliknya sendiri.",
        ],
      },
    ],
  },
};
