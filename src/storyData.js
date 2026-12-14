export const CHARACTERS = [
  {
    id: 'pepe',
    name: 'Pepe',
    role: 'Teman Dekat • Pencair Suasana',
    activity: 'guitar', // main gitar & manggut-manggut santai
    position: [-3.25, 0, 2.05],
    rotationY: 2.35, // menghadap ke sudut snack/gitar
    shirtColor: '#d98a2b',
    pantsColor: '#2c3542',
    skinColor: '#e0b08a',
    hairColor: '#1f1a17',
    dialogues: [
      {
        speaker: 'Pepe',
        role: 'Pencair Suasana',
        color: '#f2b149',
        text: 'Eh Tam! Bentar gue taruh gitar dulu—sini duduk, gue baru beli gorengan nih. Lumayan buat ganjel perut sore-sore.',
      },
      {
        speaker: 'Tama',
        role: 'Karakter Utama',
        color: '#e59a4c',
        text: 'Haha, lo mah tiap kumpul pasti nyari makan sama gitaran duluan, Pe. Anak-anak udah pada lengkap semua?',
      },
      {
        speaker: 'Pepe',
        role: 'Pencair Suasana',
        color: '#f2b149',
        text: 'Kurang Dimas doang tuh, katanya lagi nge-print sesuatu. Btw habis UAS enak kali ya jalan-jalan bareng—asal jangan ke tempat serem lah, gue penakut aslinya haha!',
      },
    ],
    journalNote: 'Pepe: Selalu mencairkan suasana dengan gitar & candaan. Kelihatannya santai, tapi mengaku gampang panik kalau suasana mulai mistis.',
  },
  {
    id: 'regi',
    name: 'Regi',
    role: 'Senior • Berpengalaman di Gunung Indonesia',
    activity: 'map', // menunduk & menunjuk peta kontur di meja
    position: [0.0, 0, -1.25],
    rotationY: 0, // menghadap ke meja peta (+Z)
    shirtColor: '#2f6f62',
    pantsColor: '#3a352c',
    skinColor: '#cf9b74',
    hairColor: '#1b1816',
    dialogues: [
      {
        speaker: 'Regi',
        role: 'Senior Ekspedisi',
        color: '#4f9d8c',
        text: 'Oh, Tam! Sini lihat peta kontur di meja ini. Kalau suatu saat lo ikut ekspedisi beneran, jangan cuma modal nekat sama gaya.',
      },
      {
        speaker: 'Tama',
        role: 'Karakter Utama',
        color: '#e59a4c',
        text: 'Siap Bang Regi! Abang kan udah hampir semua gunung di Indonesia pernah didaki ya?',
      },
      {
        speaker: 'Regi',
        role: 'Senior Ekspedisi',
        color: '#4f9d8c',
        text: 'Dari Rinjani sampai Kerinci udah pernah. Makanya gue bilang: musuh terbesar di gunung itu bukan hantu, tapi ego sendiri dan cuaca yang diremehin.',
      },
    ],
    journalNote: 'Edukasi Bang Regi: Musuh terbesar pendaki adalah ego sendiri, meremehkan cuaca, dan tidak paham navigasi peta kontur.',
  },
  {
    id: 'aldi',
    name: 'Aldi',
    role: 'Dokumentasi & Arsip • Teliti',
    activity: 'camera', // pegang kamera & mengecek rak arsip
    position: [3.65, 0, -2.75],
    rotationY: 2.4, // menghadap rak arsip pojok kanan belakang
    shirtColor: '#415f94',
    pantsColor: '#252a33',
    skinColor: '#ddb08c',
    hairColor: '#1c1b1a',
    dialogues: [
      {
        speaker: 'Aldi',
        role: 'Tim Arsip & Kamera',
        color: '#6e8fc7',
        text: 'Eh Tam, pas banget lo ke sini. Nanti habis rapat bantuin gue rapihin rak arsip belakang ini ya. Banyak map tua tahun 90-an yang belum didata.',
      },
      {
        speaker: 'Tama',
        role: 'Karakter Utama',
        color: '#e59a4c',
        text: 'Oke Di, aman. Itu kamera udah beres diservis?',
      },
      {
        speaker: 'Aldi',
        role: 'Tim Arsip & Kamera',
        color: '#6e8fc7',
        text: 'Udah. Cuma tadi pas gue bongkar rak atas, ada satu map ekspedisi tahun 1998 yang disegel lakban hitam... agak bikin merinding sih.',
      },
    ],
    journalNote: 'Aldi menemukan map arsip ekspedisi tahun 1998 yang disegel lakban hitam di rak belakang sekretariat.',
  },
  {
    id: 'nadia',
    name: 'Nadia',
    role: 'Wakil Ketua • Terorganisir',
    activity: 'clipboard', // mencatat di clipboard sambil cek mading
    position: [-1.45, 0, -3.55],
    rotationY: 2.85, // menghadap papan mading (-Z)
    shirtColor: '#b34d6c',
    pantsColor: '#292930',
    skinColor: '#e7bda0',
    hairColor: '#241815',
    dialogues: [
      {
        speaker: 'Nadia',
        role: 'Wakil Ketua Organisasi',
        color: '#d96f8f',
        text: 'Tama, sini sebentar. Lagi ngecek jadwal di mading nih—semester ini kita belum bikin kegiatan lapangan besar, tapi izin kampus lagi ketat banget.',
      },
      {
        speaker: 'Tama',
        role: 'Karakter Utama',
        color: '#e59a4c',
        text: 'Belum sempat baca detail, Nad. Memangnya rencana terdekat mau ke mana?',
      },
      {
        speaker: 'Nadia',
        role: 'Wakil Ketua Organisasi',
        color: '#d96f8f',
        text: 'Belum diputusin. Yang jelas gue maunya tempat yang aman dan jelas surat izinnya, jangan yang aneh-aneh.',
      },
    ],
    journalNote: 'Nadia menekankan pentingnya surat izin resmi dan keamanan jalur untuk setiap kegiatan organisasi.',
  },
  {
    id: 'salsa',
    name: 'Salsa',
    role: 'Humas & Medsos • Aktif Konten',
    activity: 'vlog', // merekam vlog pakai HP di dekat jendela
    position: [-4.15, 0, -1.2],
    rotationY: -1.45, // menghadap cahaya jendela kiri
    shirtColor: '#8d52a8',
    pantsColor: '#2d3240',
    skinColor: '#e5b89a',
    hairColor: '#2b1c17',
    dialogues: [
      {
        speaker: 'Salsa',
        role: 'Divisi Media Sosial',
        color: '#c97ce0',
        text: 'Tama! Pas banget! Senyum dikit dong buat story akun organisasi, pencahayaan sore dari jendela ini lagi estetik banget!',
      },
      {
        speaker: 'Tama',
        role: 'Karakter Utama',
        color: '#e59a4c',
        text: 'Waduh, mendadak banget Sal haha.',
      },
      {
        speaker: 'Salsa',
        role: 'Divisi Media Sosial',
        color: '#c97ce0',
        text: 'Hehe, kalau kita bikin trip ke gunung berkabut yang jarang didaki orang, kontennya pasti rame banget sih!',
      },
    ],
    journalNote: 'Salsa antusias membuat konten dokumentasi pendakian gunung untuk menaikkan pamor organisasi.',
  },
  {
    id: 'maya',
    name: 'Maya',
    role: 'Tim Medis / P3K • Rasional',
    activity: 'medkit', // memeriksa kotak P3K
    position: [2.2, 0, 1.3],
    rotationY: -2.2, // fokus memeriksa kotak P3K
    shirtColor: '#438a62',
    pantsColor: '#2b3036',
    skinColor: '#deb290',
    hairColor: '#1f1814',
    dialogues: [
      {
        speaker: 'Maya',
        role: 'Divisi P3K',
        color: '#6bc48c',
        text: 'Eh Tam! Lagi ngecek isi kotak P3K sekretariat nih. Banyak obat yang udah kedaluwarsa, untung dicek duluan.',
      },
      {
        speaker: 'Tama',
        role: 'Karakter Utama',
        color: '#e59a4c',
        text: 'Rajin banget, May. Emang apa aja sih yang paling wajib dibawa kalau naik gunung?',
      },
      {
        speaker: 'Maya',
        role: 'Divisi P3K',
        color: '#6bc48c',
        text: 'Minimal perban, antiseptik, obat pribadi, dan emergency blanket buat cegah hipotermia. Banyak pendaki pemula ngeremehin suhu dingin malam hari.',
      },
    ],
    journalNote: 'Edukasi Maya: Hipotermia adalah ancaman nyata di gunung; siapkan P3K dan emergency blanket sebelum berangkat.',
  },
  {
    id: 'ririn',
    name: 'Ririn',
    role: 'Anggota • Peka Suasana',
    activity: 'tea_sit', // duduk santai di sofa pegang gelas teh hangat
    position: [4.38, 0, 2.55],
    rotationY: -1.57, // duduk di sofa menghadap ke dalam ruangan (-X)
    shirtColor: '#c46c5c',
    pantsColor: '#302c36',
    skinColor: '#e8c1a6',
    hairColor: '#211816',
    dialogues: [
      {
        speaker: 'Ririn',
        role: 'Anggota',
        color: '#e69b86',
        text: 'Sore ini kelihatannya hangat ya, Tam... tapi kok barusan angin dari luar terasa dingin banget, bikin merinding.',
      },
      {
        speaker: 'Tama',
        role: 'Karakter Utama',
        color: '#e59a4c',
        text: 'Mungkin malam ini bakal hujan deras, Rin. Habisin dulu teh hangatnya biar nggak masuk angin.',
      },
      {
        speaker: 'Ririn',
        role: 'Anggota',
        color: '#e69b86',
        text: 'Iya... semoga aja kalau kita jadi jalan bareng, bukan ke gunung yang auranya nggak enak ya.',
      },
    ],
    journalNote: 'Ririn cepat lelah tapi sangat peka terhadap perubahan cuaca dan suasana sekitar.',
  },
];

export const DIMAS_CHARACTER = {
  id: 'dimas',
  name: 'Dimas',
  role: 'Ambisius • Keras Kepala',
  activity: 'brochure',
  position: [0.2, 0, 3.6],
  rotationY: Math.PI,
  shirtColor: '#b83c32',
  pantsColor: '#23262c',
  skinColor: '#d4a37c',
  hairColor: '#171413',
};

export const PACKING_ITEMS = [
  {
    id: 'jaket_wp',
    icon: '🧥',
    name: 'Jaket Windproof & Tahan Air',
    tag: 'Wajib • Lindungi dari angin & hujan',
    good: true,
    edu: 'TEPAT! Jaket tahan angin & air mencegah suhu tubuh turun drastis (hipotermia) saat kabut atau hujan gunung turun.',
  },
  {
    id: 'senter',
    icon: '🔦',
    name: 'Headlamp + Baterai Cadangan',
    tag: 'Wajib • Penerangan malam',
    good: true,
    edu: 'TEPAT! Jangan pernah mengandalkan flash HP di gunung. Headlamp bikin kedua tangan bebas menjaga keseimbangan.',
  },
  {
    id: 'kompas',
    icon: '🧭',
    name: 'Kompas & Peta Kontur',
    tag: 'Wajib • Navigasi darurat',
    good: true,
    edu: 'TEPAT! Sinyal HP hampir pasti hilang di dalam hutan berkabut. Kompas dan peta adalah penyelamat arah.',
  },
  {
    id: 'p3k',
    icon: '🩹',
    name: 'Kotak P3K & Obat Pribadi',
    tag: 'Wajib • Pertolongan pertama',
    good: true,
    edu: 'TEPAT! Luka kecil, kram, atau demam di jalur pendakian harus langsung ditangani sebelum memburuk.',
  },
  {
    id: 'blanket',
    icon: '🛡️',
    name: 'Jas Hujan & Emergency Blanket',
    tag: 'Wajib • Anti-hipotermia',
    good: true,
    edu: 'TEPAT! Emergency blanket (foil) sangat ringan tapi mampu menahan panas tubuh saat kondisi darurat di suhu dingin.',
  },
  {
    id: 'logistik',
    icon: '🥤',
    name: 'Air Minum & Logistik Kalori',
    tag: 'Wajib • Energi & hidrasi',
    good: true,
    edu: 'TEPAT! Dehidrasi dan kurang gula darah membuat fokus buyar dan lebih rentan tersesat atau panik.',
  },
  {
    id: 'jeans',
    icon: '👖',
    name: 'Celana & Jaket Jeans Keren',
    tag: 'Gaya • Biar kece di foto',
    good: false,
    edu: 'BAHAYA! Bahan denim/katun menyerap air dan sangat lama kering—ini penyebab umum hipotermia pada pendaki pemula!',
  },
  {
    id: 'speaker',
    icon: '🔊',
    name: 'Speaker Bluetooth Besar',
    tag: 'Hiburan • Biar rame di jalur',
    good: false,
    edu: 'KURANG TEPAT! Selain menambah beban, suara keras mengganggu satwa liar, pendaki lain, dan melanggar etika gunung.',
  },
  {
    id: 'sandal',
    icon: '🩴',
    name: 'Sandal Jepit Tipis Saja',
    tag: 'Ringan • Biar nggak ribet',
    good: false,
    edu: 'BAHAYA! Jalur gunung yang licin, berakar, dan berkabut butuh sepatu tracking dengan grip kuat agar tidak terkilir.',
  },
  {
    id: 'tripod',
    icon: '📱',
    name: 'Ring Light & Tripod Besar',
    tag: 'Konten • Permintaan Salsa',
    good: false,
    edu: 'KURANG TEPAT! Mengambil terlalu banyak slot dan beban ransel tanpa fungsi keselamatan saat situasi darurat.',
  },
];
