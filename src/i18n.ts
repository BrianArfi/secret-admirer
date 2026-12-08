export type Lang = 'id' | 'en'

export const STRINGS = {
  id: {
    brand: 'Secret Admirer',
    heroTitle: 'Orang yang sudah kamu kenal. Cara halal untuk menunjukkan keseriusanmu.',
    heroBody:
      'Simpan nomor orang yang kamu harapkan jadi pasangan. Kalau dia juga menyimpan nomormu, kalian berdua akan tahu. Kalau tidak, tidak akan ada yang tahu.',
    ramadan:
      'Ramadan mempertemukan lagi teman lama di acara bukber. Mungkin salah satunya orang yang diam-diam kamu harapkan. Sampaikan niatmu tanpa takut ditolak, dan tanpa melewati batas.',
    steps: [
      'Verifikasi nomor WhatsApp-mu.',
      'Simpan sampai 3 nama, tanpa ada yang tahu.',
      'Saling memilih? Kalian berdua akan tahu, lalu libatkan wali.',
    ],
    start: 'Mulai',
    demo: 'Coba demo (dua akun uji)',
    promise: 'Kami tidak pernah memberi tahu siapa pun bahwa nomornya disimpan, dan tidak pernah mengirim pesan duluan.',

    verifyTitle: 'Verifikasi WhatsApp-mu',
    verifyBody: 'Kirim kode ini dari WhatsApp-mu sendiri. Nomor yang mengirim kode akan jadi akunmu.',
    verifySend: 'Kirim lewat WhatsApp',
    verifyWaiting: 'Menunggu pesanmu',
    verifyExpired: 'Kode ini sudah kedaluwarsa.',
    verifyRetry: 'Minta kode baru',
    verifyManual: (n: string) => `Atau kirim manual ke +${n}`,

    profileTitle: 'Tentang kamu',
    profileName: 'Namamu',
    profileNameHint: 'Namamu hanya muncul kalau kalian saling memilih.',
    profileGender: 'Aku seorang',
    ikhwan: 'Ikhwan (laki-laki)',
    akhwat: 'Akhwat (perempuan)',
    save: 'Simpan',

    homeTitle: 'Nama yang kamu simpan',
    count: (a: number, m: number) => `${a} dari ${m}`,
    empty: 'Belum ada nama. Siapa yang selama ini kamu harapkan?',
    phoneLabel: 'Nomor WhatsApp-nya',
    phonePlaceholder: '0812 3456 7890',
    noteLabel: 'Catatan pribadi',
    noteHint: 'Cuma kamu yang bisa melihat ini.',
    notePlaceholder: 'misalnya: teman SMA',
    saveSecretly: 'Simpan diam-diam',
    waiting: 'Menunggu',
    mutual: 'Saling memilih',
    shareInvite: 'Bagikan undangan anonim',
    remove: 'Hapus',
    copied: 'Tersalin',
    inviteText: (link: string) =>
      `Ada yang punya niat baik ke kamu. Kalau kamu juga menyimpan nomornya di Secret Admirer, kalian berdua akan tahu. Kalau tidak, tidak ada yang tahu. ${link}`,
    inviteTip: 'Supaya tetap anonim, kirim lewat orang yang kalian berdua percaya.',
    limitReached: 'Kamu sudah menyimpan 3 nama. Hapus satu dulu kalau ingin menggantinya.',
    matchesTitle: 'Saling memilih',
    openMatch: 'Lihat langkah berikutnya',
    blockTitle: 'Blokir nomor',
    blockHint: 'Nomor ini tidak akan pernah dicocokkan denganmu.',
    blockDone: 'Nomor diblokir.',
    logout: 'Keluar',

    matchEyebrow: 'Saling memilih',
    matchBody: 'Kalian berdua saling menyimpan nomor. Ini langkah halal berikutnya:',
    matchSteps: [
      'Shalat istikharah sebelum memutuskan apa pun.',
      'Sampaikan ke wali atau keluarga yang kamu percaya. Pesannya sudah kami siapkan.',
      'Lanjutkan taaruf dengan pendamping di Taaruf Lalu Nikah.',
    ],
    copyWali: 'Salin pesan untuk wali',
    waliText: (other: string) =>
      `Assalamu'alaikum. Aku ingin menyampaikan sesuatu. Ada seseorang yang aku kenal, ${other}, dan kami berdua punya niat serius untuk saling mengenal menuju pernikahan. Aku ingin minta bimbingan, dan ingin proses taarufnya didampingi.`,
    continueTln: 'Lanjut taaruf di Taaruf Lalu Nikah',

    inviteTitle: 'Ada yang punya niat baik ke kamu.',
    inviteBody:
      'Seseorang yang kamu kenal menyimpan nomormu di Secret Admirer karena berharap bisa menikah denganmu. Kami tidak akan bilang siapa. Kalau kamu juga menyimpan nomornya, kalian berdua akan tahu. Kalau tidak, tidak ada yang tahu.',
    inviteCta: 'Cari tahu dengan cara halal',
    inviteInvalid: 'Link undangan ini tidak berlaku.',

    demoBar: (me: string) => `Demo: kamu masuk sebagai ${me}.`,
    demoSwitch: (other: string) => `Ganti ke ${other}`,
    demoTip: (other: string, phone: string) => `Coba simpan nomor ${other}: ${phone}. Lalu ganti ke ${other} dan simpan nomormu.`,
    demoTipNext: (other: string, phone: string) => `Sekarang ganti ke ${other} dan simpan nomormu dari sana: ${phone}.`,
    back: 'Kembali',
    loading: 'Memuat',
    error: 'Belum berhasil. Coba lagi.',
    errors: {
      invalid_phone: 'Nomornya belum benar.',
      self: 'Itu nomormu sendiri.',
      duplicate: 'Nomor ini sudah kamu simpan.',
      limit_reached: 'Kamu sudah menyimpan 3 nama.',
      profile_required: 'Isi namamu dulu.',
    } as Record<string, string>,
  },
  en: {
    brand: 'Secret Admirer',
    heroTitle: "Someone you already know. A halal way to say you're serious.",
    heroBody:
      "Save the number of someone you hope to marry. If they save yours too, you both find out. If not, nobody ever knows.",
    ramadan:
      'Ramadan brings old friends back together at iftar. Some of them you have quietly hoped for. Say it without the fear of rejection, and without crossing a line.',
    steps: [
      'Verify your WhatsApp number.',
      'Save up to 3 names. Nobody sees them.',
      'Mutual? You both find out, then involve your wali.',
    ],
    start: 'Get started',
    demo: 'Try the demo (two test accounts)',
    promise: 'We never tell anyone their number was saved, and we never message anyone first.',

    verifyTitle: 'Verify your WhatsApp',
    verifyBody: 'Send this code from your own WhatsApp. The number that sends it becomes your account.',
    verifySend: 'Send via WhatsApp',
    verifyWaiting: 'Waiting for your message',
    verifyExpired: 'This code has expired.',
    verifyRetry: 'Get a new code',
    verifyManual: (n: string) => `Or send it yourself to +${n}`,

    profileTitle: 'About you',
    profileName: 'Your name',
    profileNameHint: 'Shown only if it is mutual.',
    profileGender: 'I am',
    ikhwan: 'A man (ikhwan)',
    akhwat: 'A woman (akhwat)',
    save: 'Save',

    homeTitle: 'Your saved names',
    count: (a: number, m: number) => `${a} of ${m}`,
    empty: 'No names yet. Who have you been hoping for?',
    phoneLabel: 'Their WhatsApp number',
    phonePlaceholder: '+62 812 3456 7890',
    noteLabel: 'Private note',
    noteHint: 'Only you can see this.',
    notePlaceholder: 'e.g. friend from high school',
    saveSecretly: 'Save secretly',
    waiting: 'Waiting',
    mutual: 'Mutual',
    shareInvite: 'Share an anonymous invite',
    remove: 'Remove',
    copied: 'Copied',
    inviteText: (link: string) =>
      `Someone has a good intention towards you. If you also save their number on Secret Admirer, you'll both find out. If not, nobody will ever know. ${link}`,
    inviteTip: 'To stay anonymous, pass it on through someone you both trust.',
    limitReached: 'You have saved 3 names. Remove one first if you want to change it.',
    matchesTitle: 'Mutual',
    openMatch: 'See the next steps',
    blockTitle: 'Block a number',
    blockHint: 'This number will never be matched with you.',
    blockDone: 'Number blocked.',
    logout: 'Log out',

    matchEyebrow: 'Mutual',
    matchBody: "You both saved each other's number. Here is a halal way forward:",
    matchSteps: [
      'Pray istikhara before deciding anything.',
      'Tell your wali or a family member you trust. We prepared a message for you.',
      'Continue the taaruf with a mediator on Taaruf Lalu Nikah.',
    ],
    copyWali: 'Copy the message for my wali',
    waliText: (other: string) =>
      `Assalamu'alaikum. There is something I want to tell you. There is someone I know, ${other}, and we both have a serious intention to get to know each other for marriage. I would like your guidance, and I would like you to be part of the taaruf.`,
    continueTln: 'Continue on Taaruf Lalu Nikah',

    inviteTitle: 'Someone has a good intention towards you.',
    inviteBody:
      "Someone you know saved your number on Secret Admirer, hoping to marry you. We won't say who. If you save their number too, you'll both find out. If not, nobody will ever know.",
    inviteCta: 'Find out the halal way',
    inviteInvalid: 'This invite link is not valid.',

    demoBar: (me: string) => `Demo: you are signed in as ${me}.`,
    demoSwitch: (other: string) => `Switch to ${other}`,
    demoTip: (other: string, phone: string) => `Try saving ${other}'s number: ${phone}. Then switch to ${other} and save yours.`,
    demoTipNext: (other: string, phone: string) => `Now switch to ${other} and save your number there: ${phone}.`,
    back: 'Back',
    loading: 'Loading',
    error: 'Something went wrong. Please try again.',
    errors: {
      invalid_phone: "That number doesn't look right.",
      self: "That's your own number.",
      duplicate: 'You already saved this number.',
      limit_reached: 'You have saved 3 names.',
      profile_required: 'Add your name first.',
    } as Record<string, string>,
  },
}

export type Strings = (typeof STRINGS)['id']

export function detectLang(): Lang {
  const saved = localStorage.getItem('sa:lang')
  if (saved === 'id' || saved === 'en') return saved
  return navigator.language?.toLowerCase().startsWith('id') ? 'id' : 'en'
}
