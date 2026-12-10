export type Lang = 'id' | 'en'

// The address printed on the Status card and in share captions. It follows the host the app is
// served from, so the card never points at a domain that is not attached yet.
const CANONICAL_SITE = 'secretadmirer.brianarfi.com'
export const SITE =
  typeof location !== 'undefined' && location.hostname.endsWith('.workers.dev') ? location.host : CANONICAL_SITE
export const TLN_URL = 'https://taaruflalunikah.id'
export const TLN_STORIES_URL = 'https://taaruflalunikah.id/kisah-sukses/'
export const REPO_URL = 'https://github.com/BrianArfi/secret-admirer'

export const STRINGS = {
  id: {
    locale: 'id-ID',
    brand: 'Secret Admirer',

    // ---- landing ----
    kicker: 'Ketemu lagi di bukber, reuni, atau walimah teman?',
    heroTitle: 'Simpan nomornya diam-diam. Kalau dia juga, kalian dipertemukan.',
    heroBody:
      'Kalau tidak saling menyimpan, tidak ada yang tahu, termasuk dia. Kalau saling, kalian taaruf di ruang yang didampingi moderator. Nama tidak pernah disebut, dan tidak ada chat berdua.',
    start: 'Simpan nama pertama',
    continue: 'Lanjut ke daftarmu',
    ctaNote: 'Gratis. Cukup kirim satu pesan WhatsApp. Kami tidak pernah meminta kode OTP.',
    sceneSaved: 'Disimpan diam-diam',
    sceneRoom: 'Ruang taaruf dibuka',
    curiousTitle: 'Mungkin ada yang sudah menyimpan nomormu.',
    curiousBody:
      'Setelah verifikasi, kamu bisa melihat berapa orang yang menyimpan nomormu. Siapa orangnya tidak pernah ditampilkan. Kalau kamu juga menyimpan nomornya, ruang taaruf dibuka.',
    curiousCta: 'Cek nomorku',
    proofKicker: 'Dibuat oleh tim di balik Taaruf Lalu Nikah',
    proofCouples: 'pasangan menikah',
    proofSessions: 'sesi taaruf',
    proofMembers: 'member',
    proofLive: 'Angka langsung dari Taaruf Lalu Nikah, platform taaruf sejak 2017.',
    proofSnapshot: 'Angka dari Taaruf Lalu Nikah per 10 Desember 2026, platform taaruf sejak 2017.',
    proofStories: 'Baca kisah mereka',
    howTitle: 'Cara kerjanya',
    how: [
      {
        title: 'Verifikasi nomormu',
        body: 'Kirim satu kode dari WhatsApp-mu. Nomor itu jadi akunmu, jadi tidak ada akun palsu.',
      },
      {
        title: 'Simpan sampai 3 nama',
        body: 'Nomor WhatsApp orang yang kamu harapkan jadi pasangan. Dia tidak diberi tahu, dan kami tidak pernah mengirim pesan kepadanya.',
      },
      {
        title: 'Kalau saling, ruang taaruf dibuka',
        body: 'Kalian tampil sebagai Ikhwan dan Akhwat. Moderator membaca semua pesan dan mendampingi prosesnya.',
      },
    ],
    whyTitle: 'Kenapa namanya tidak pernah disebut?',
    whyBody:
      'Tahu siapa orangnya biasanya berujung chat berdua di luar, dan itu yang ingin kami cegah. Di sini kalian bicara di ruang yang ditemani moderator, dengan adab yang disepakati sejak awal.',
    promisesTitle: 'Janji kami',
    promises: [
      'Kami tidak pernah memberi tahu siapa yang menyimpan nomormu.',
      'Kami tidak pernah mengirim pesan ke nomor yang kamu simpan.',
      'Kami tidak pernah meminta kode OTP. Kamu yang mengirim kode dari WhatsApp-mu sendiri.',
      'Kodenya terbuka di GitHub, jadi siapa pun bisa memeriksa cara kerjanya.',
    ],
    faqTitle: 'Pertanyaan yang sering muncul',
    faq: [
      {
        q: 'Kalau dia tidak menyimpan nomorku?',
        a: 'Tidak terjadi apa-apa. Dia tidak tahu, dan nama yang kamu simpan tetap ada sampai kamu hapus.',
      },
      {
        q: 'Apa yang terlihat kalau ada yang menyimpan nomorku?',
        a: 'Hanya jumlahnya. Siapa orangnya tidak pernah ditampilkan. Kalau kamu juga menyimpan nomor orang itu, ruang taaruf dibuka.',
      },
      {
        q: 'Kalau aku cuma menyimpan satu nomor, apa aku bisa tahu itu dia?',
        a: 'Kamu bisa menebaknya, begitu juga dia kalau cuma menyimpan satu nomor. Kami tetap tidak menyebut nama. Adabnya dijaga di dalam ruang: selalu ada moderator, tidak pernah cuma kalian berdua. Kalau sudah bisa menebak, jangan hubungi dia di luar ruang.',
      },
      {
        q: 'Kenapa cuma 3 nama?',
        a: 'Supaya niatnya serius, bukan coba-coba. Kamu bisa mengganti nama kapan saja.',
      },
      {
        q: 'Siapa moderatornya?',
        a: 'Moderator Secret Admirer. Dia membaca semua pesan, boleh menegur, dan boleh menutup ruang kalau adabnya dilanggar.',
      },
      { q: 'Berapa biayanya?', a: 'Gratis.' },
      {
        q: 'Bisa dipasang seperti aplikasi?',
        a: 'Bisa. Di Android, tekan Pasang. Di iPhone, buka lewat Safari, tekan tombol Bagikan, lalu pilih Tambahkan ke Layar Utama.',
      },
    ],
    roomPreviewCaption: 'Contoh tampilan ruang taaruf',
    roomPreview: [
      { who: 'Akhwat', body: "Assalamu'alaikum. Bismillah, semoga prosesnya baik.", side: 'other' },
      { who: 'Moderator', body: "Wa'alaikumussalam. Silakan mulai dari visi pernikahan masing-masing.", side: 'staff' },
      { who: 'Ikhwan', body: "Wa'alaikumussalam. Baik, saya mulai.", side: 'mine' },
    ],
    judgesSteps: [
      'Mulai sandbox. Tiga akun uji dibuat untukmu.',
      'Sebagai Ahmad, simpan nomor Aisyah. Lalu pindah ke Aisyah dan simpan nomor Ahmad. Nomornya ada di panduan.',
      'Pindah ke Moderator, buka ruang dari konsol pendamping, lalu ikuti percakapannya dari tiap sisi.',
    ],
    finalTitle: 'Siapa yang selama ini kamu harapkan?',
    codeLink: 'Kode di GitHub',
    promise: 'Kami tidak pernah memberi tahu siapa yang menyimpan nomormu, dan tidak pernah mengirim pesan duluan.',

    // ---- install (PWA) ----
    install: 'Pasang',
    installTitle: 'Pasang di HP',
    installBody: 'Buka langsung dari layar utama, tanpa toko aplikasi.',
    installIos: 'Di iPhone: buka lewat Safari, tekan tombol Bagikan, lalu pilih Tambahkan ke Layar Utama.',
    installDone: 'Sudah terpasang.',

    // ---- verify ----
    verifyTitle: 'Verifikasi WhatsApp-mu',
    verifyBody: 'Kirim kode ini dari WhatsApp-mu sendiri. Nomor yang mengirim kode akan jadi akunmu.',
    verifySend: 'Kirim lewat WhatsApp',
    verifyWaiting: 'Menunggu pesanmu, biasanya kurang dari satu menit',
    verifyExpired: 'Kode ini sudah kedaluwarsa.',
    verifyRetry: 'Minta kode baru',
    verifyManual: (n: string) => `Atau kirim manual ke ${n}`,
    verifySafety: 'Kirim kode hanya ke nomor resmi di atas. Kami tidak pernah mengirim atau meminta kode OTP.',

    // ---- profile ----
    profileTitle: 'Tentang kamu',
    profileName: 'Namamu',
    profileNameHint: 'Namamu hanya terlihat oleh moderator dan pembimbing.',
    profileGender: 'Aku seorang',
    ikhwan: 'Ikhwan (laki-laki)',
    akhwat: 'Akhwat (perempuan)',
    save: 'Simpan',

    // ---- home ----
    savedByLabel: (_n: number): string => 'orang menyimpan nomormu',
    savedByBody: (n: number): string =>
      n === 1
        ? 'Siapa dia tidak pernah ditampilkan. Kalau kamu juga menyimpan nomornya, ruang taaruf dibuka.'
        : 'Siapa mereka tidak pernah ditampilkan. Kalau kamu juga menyimpan nomor salah satunya, ruang taaruf dibuka.',
    savedByHint: 'Simpan hanya orang yang benar-benar kamu harapkan.',
    savedByZeroTitle: 'Belum ada yang menyimpan nomormu',
    savedByZeroBody:
      'Orang yang kamu harapkan mungkin belum kenal Secret Admirer. Pasang di Status WhatsApp-mu, tanpa menyebut siapa pun.',
    homeTitle: 'Nama yang kamu simpan',
    count: (a: number, m: number) => `${a} dari ${m}`,
    empty: 'Belum ada nama. Siapa yang selama ini kamu harapkan?',
    phoneLabel: 'Nomor WhatsApp-nya',
    phonePlaceholder: '0812 3456 7890',
    noteLabel: 'Catatan pribadi',
    noteHint: 'Cuma kamu yang bisa melihat ini.',
    notePlaceholder: 'misalnya: teman SMA',
    saveSecretly: 'Simpan diam-diam',
    oneNameNote:
      'Kalau cuma satu nomor yang kamu simpan lalu ruang taaruf dibuka, kamu bisa menebak orangnya. Karena itu obrolannya tetap di ruang yang didampingi moderator.',
    savedNote: 'Tersimpan. Dia tidak diberi tahu. Kalau dia juga menyimpan nomormu, ruang taaruf disiapkan.',
    shareInvite: 'Titip undangan anonim',
    remove: 'Hapus',
    copied: 'Tersalin',
    inviteText: (link: string) =>
      `Ada yang punya niat baik ke kamu. Kalau kamu juga menyimpan nomornya di Secret Admirer, kalian dipertemukan di ruang taaruf yang didampingi moderator. Kalau tidak, tidak ada yang tahu. ${link}`,
    inviteTip: 'Supaya tetap anonim, titipkan lewat orang yang kalian berdua percaya.',
    limitReached: 'Kamu sudah menyimpan 3 nama. Hapus satu dulu kalau ingin menggantinya.',
    statusTitle: 'Biar dia bisa menemukanmu',
    statusBody:
      'Pasang kartu ini di Status WhatsApp. Semua kontakmu melihatnya, dan tidak ada yang tahu ditujukan ke siapa.',
    statusBtn: 'Pasang di Status WhatsApp',
    statusPreparing: 'Menyiapkan kartu',
    statusSaved: 'Gambar tersimpan. Buka WhatsApp, lalu pasang di Status.',
    statusCaption: `Ada yang diam-diam menyimpan nomormu? Cek di ${SITE}`,
    cardTitle: 'Ada yang diam-diam menyimpan nomormu?',
    cardBody: 'Kalau kalian saling menyimpan, ruang taaruf dibuka. Didampingi moderator, tanpa nama, tanpa chat berdua.',
    cardProof: 'Dari tim di balik Taaruf Lalu Nikah',
    roomsTitle: 'Ruang taaruf',
    roomReady: 'Ruang taaruf sudah disiapkan untukmu.',
    roomClosed: 'Ruang taaruf ini sudah ditutup.',
    enterRoom: 'Masuk ruang',
    staffConsole: 'Konsol pendamping',
    blockTitle: 'Blokir nomor',
    blockHint: 'Nomor ini tidak akan pernah dipertemukan denganmu.',
    blockDone: 'Nomor diblokir.',
    logout: 'Keluar',

    // ---- room ----
    roomTitle: 'Ruang taaruf',
    roomIntro:
      'Kalian berdua saling memilih. Di ruang ini kalian tampil sebagai Ikhwan dan Akhwat. Moderator dan pembimbing ikut membaca dan mendampingi.',
    rulesTitle: 'Sebelum mulai, sepakati adabnya',
    rules: [
      'Niat kami taaruf menuju pernikahan.',
      'Selama taaruf, kami tidak saling menghubungi di luar ruang ini.',
      'Kami menjaga adab: tidak menggoda dan tidak membahas hal yang tidak perlu.',
      'Moderator dan pembimbing membaca semua pesan, boleh menegur, dan boleh menutup ruang.',
      'Kami boleh mundur kapan saja dengan cara yang baik.',
    ],
    agree: 'Aku sepakat',
    topicsTitle: 'Topik taaruf',
    topics: [
      'Visi pernikahan dan tujuan hidup',
      'Ibadah dan kajian yang diikuti',
      'Keluarga dan peran wali',
      'Pekerjaan, keuangan, dan tempat tinggal',
      'Harapan tentang peran suami dan istri',
      'Kesehatan dan hal penting yang perlu diketahui',
    ],
    you: 'Kamu',
    hiddenMsg: 'Pesan ini disembunyikan moderator.',
    hiddenTag: 'disembunyikan',
    warningTag: 'Teguran',
    composerPlaceholder: 'Tulis pesan dengan adab',
    send: 'Kirim',
    closedBanner: (reason: string | null) => (reason ? `Ruang ditutup: ${reason}` : 'Ruang ini sudah ditutup.'),
    waitingStaff: 'Menunggu pendamping bergabung.',

    // ---- staff ----
    staffTitle: 'Konsol pendamping',
    staffEmpty: 'Belum ada ruang taaruf.',
    staffWaiting: 'Menunggu pendamping',
    staffOpen: 'Berjalan',
    staffClosed: 'Ditutup',
    staffMessages: (n: number) => `${n} pesan`,
    joinAs: (r: string) => `Gabung sebagai ${r}`,
    moderator: 'moderator',
    pembimbing: 'pembimbing',
    asWarning: 'Kirim sebagai teguran',
    hide: 'Sembunyikan',
    closeRoom: 'Tutup ruang',
    closeReason: 'Alasan (opsional)',
    confirmClose: 'Ya, tutup ruang',
    cancel: 'Batal',
    openRoom: 'Buka',

    // ---- invite ----
    inviteTitle: 'Ada yang punya niat baik ke kamu.',
    inviteBody:
      'Seseorang yang kamu kenal menyimpan nomormu di Secret Admirer karena berharap bisa menikah denganmu. Kami tidak akan bilang siapa. Kalau kamu juga menyimpan nomornya, kalian dipertemukan di ruang taaruf yang didampingi moderator. Kalau tidak, tidak ada yang tahu.',
    inviteCta: 'Cari tahu dengan cara halal',
    inviteInvalid: 'Link undangan ini tidak berlaku.',

    // ---- judges sandbox ----
    judgesKicker: 'Ramadan Buildathon 2026',
    judgesTitle: 'Untuk juri Buildathon',
    judgesBody:
      'Masuk sungguhan butuh dua nomor WhatsApp yang saling menyimpan, ditambah moderator. Sandbox ini membuat tiga akun uji (Ahmad, Aisyah, dan moderator) supaya seluruh alurnya bisa dilihat dalam dua menit. Akun uji hanya bisa cocok satu sama lain dan tidak pernah terlihat oleh pengguna asli.',
    judgesBtn: 'Mulai sandbox',
    demoAs: 'Sandbox, masuk sebagai:',
    demoGuideTitle: 'Panduan sandbox',
    demoGuideSave: (who: string, whom: string, phone: string) => `${who} menyimpan nomor ${whom}: ${phone}`,
    demoGuideOpen: 'Moderator membuka ruang taaruf dari konsol pendamping.',
    demoStaffTip: 'Ruang muncul di sini setelah Ahmad dan Aisyah saling menyimpan nomor.',

    room404: 'Ruang ini belum dibuka atau tidak ada.',
    sysOpened: 'Pendamping bergabung. Ruang dibuka.',
    sysClosed: 'Ruang ditutup oleh pendamping.',
    back: 'Kembali',
    loading: 'Memuat',
    error: 'Belum berhasil. Coba lagi.',
    errors: {
      invalid_phone: 'Nomornya belum benar.',
      self: 'Itu nomormu sendiri.',
      duplicate: 'Nomor ini sudah kamu simpan.',
      limit_reached: 'Kamu sudah menyimpan 3 nama.',
      profile_required: 'Isi namamu dulu.',
      rules_required: 'Sepakati adabnya dulu.',
      room_not_open: 'Ruang belum dibuka atau sudah ditutup.',
      rate_limited: 'Terlalu banyak percobaan. Coba lagi sebentar lagi.',
    } as Record<string, string>,
  },
  en: {
    locale: 'en-GB',
    brand: 'Secret Admirer',

    kicker: 'Met them again at iftar, a reunion, or a friend’s wedding?',
    heroTitle: 'Save their number in secret. If they save yours, you meet.',
    heroBody:
      'If it isn’t mutual, nobody ever knows, not even them. If it is, you do taaruf in a room with a moderator. No names are shown, and there is no private chat.',
    start: 'Save your first name',
    continue: 'Go to your names',
    ctaNote: 'Free. You send one WhatsApp message. We never ask you for an OTP code.',
    sceneSaved: 'Saved in secret',
    sceneRoom: 'Taaruf room opened',
    curiousTitle: 'Someone may have saved your number already.',
    curiousBody:
      'After you verify, you can see how many people saved your number. Who they are is never shown. If you saved theirs too, a taaruf room opens.',
    curiousCta: 'Check my number',
    proofKicker: 'Built by the team behind Taaruf Lalu Nikah',
    proofCouples: 'couples married',
    proofSessions: 'taaruf sessions',
    proofMembers: 'members',
    proofLive: 'Live numbers from Taaruf Lalu Nikah, a taaruf platform since 2017.',
    proofSnapshot: 'Numbers from Taaruf Lalu Nikah as of 10 December 2026, a taaruf platform since 2017.',
    proofStories: 'Read their stories',
    howTitle: 'How it works',
    how: [
      {
        title: 'Verify your number',
        body: 'Send one code from your WhatsApp. That number becomes your account, so there are no fake profiles.',
      },
      {
        title: 'Save up to 3 names',
        body: 'The WhatsApp number of someone you hope to marry. They are not told, and we never message them.',
      },
      {
        title: 'If it’s mutual, a taaruf room opens',
        body: 'You appear only as Ikhwan and Akhwat. A moderator reads every message and guides the conversation.',
      },
    ],
    whyTitle: 'Why is the name never shown?',
    whyBody:
      'Knowing who usually leads to private chatting outside, and that is the line we want to keep. Here you talk in a room with a moderator, with the adab agreed at the start.',
    promisesTitle: 'Our promises',
    promises: [
      'We never tell anyone who saved their number.',
      'We never message the numbers you save.',
      'We never ask for an OTP code. You send the code from your own WhatsApp.',
      'The code is open on GitHub, so anyone can check how it works.',
    ],
    faqTitle: 'Questions',
    faq: [
      {
        q: 'What if they don’t save my number?',
        a: 'Nothing happens. They never know, and the name you saved stays until you remove it.',
      },
      {
        q: 'What do I see if someone saved my number?',
        a: 'Only how many. Who they are is never shown. If you saved that person’s number too, a taaruf room opens.',
      },
      {
        q: 'If I save only one number, can I tell it’s them?',
        a: 'You can guess, and so can they if they saved only one. We still never say the name. The adab is kept inside the room: a moderator is always there, never just the two of you. If you have guessed, please don’t contact them outside the room.',
      },
      {
        q: 'Why only 3 names?',
        a: 'To keep the intention serious. You can change a name at any time.',
      },
      {
        q: 'Who is the moderator?',
        a: 'A Secret Admirer moderator. They read every message, may warn you, and may close the room if the adab is broken.',
      },
      { q: 'How much does it cost?', a: 'Nothing. It is free.' },
      {
        q: 'Can I install it like an app?',
        a: 'Yes. On Android, tap Install. On iPhone, open it in Safari, tap Share, then Add to Home Screen.',
      },
    ],
    roomPreviewCaption: 'What a taaruf room looks like',
    roomPreview: [
      { who: 'Akhwat', body: "Assalamu'alaikum. Bismillah, I hope this goes well.", side: 'other' },
      { who: 'Moderator', body: "Wa'alaikumussalam. Please begin with your vision for marriage.", side: 'staff' },
      { who: 'Ikhwan', body: "Wa'alaikumussalam. Alright, I'll start.", side: 'mine' },
    ],
    judgesSteps: [
      'Start the sandbox. Three test accounts are created for you.',
      "As Ahmad, save Aisyah's number. Then switch to Aisyah and save Ahmad's. The numbers are in the guide.",
      'Switch to the moderator, open the room from the guide console, then follow the conversation from each side.',
    ],
    finalTitle: 'Who have you been hoping for?',
    codeLink: 'Code on GitHub',
    promise: 'We never tell anyone who saved their number, and we never message anyone first.',

    install: 'Install',
    installTitle: 'Install on your phone',
    installBody: 'Open it from your home screen, no app store needed.',
    installIos: 'On iPhone: open it in Safari, tap Share, then Add to Home Screen.',
    installDone: 'Installed.',

    verifyTitle: 'Verify your WhatsApp',
    verifyBody: 'Send this code from your own WhatsApp. The number that sends it becomes your account.',
    verifySend: 'Send via WhatsApp',
    verifyWaiting: 'Waiting for your message, usually under a minute',
    verifyExpired: 'This code has expired.',
    verifyRetry: 'Get a new code',
    verifyManual: (n: string) => `Or send it yourself to ${n}`,
    verifySafety: 'Only send the code to the official number above. We never send or ask for OTP codes.',

    profileTitle: 'About you',
    profileName: 'Your name',
    profileNameHint: 'Only moderators and mentors see your name.',
    profileGender: 'I am',
    ikhwan: 'A man (ikhwan)',
    akhwat: 'A woman (akhwat)',
    save: 'Save',

    savedByLabel: (n: number): string => (n === 1 ? 'person saved your number' : 'people saved your number'),
    savedByBody: (n: number): string =>
      n === 1
        ? 'Who they are is never shown. If you saved their number too, a taaruf room opens.'
        : 'Who they are is never shown. If you saved one of their numbers too, a taaruf room opens.',
    savedByHint: 'Only save someone you truly hope for.',
    savedByZeroTitle: 'Nobody has saved your number yet',
    savedByZeroBody:
      'The person you hope for may not know Secret Admirer yet. Post it to your WhatsApp Status, without naming anyone.',
    homeTitle: 'Your saved names',
    count: (a: number, m: number) => `${a} of ${m}`,
    empty: 'No names yet. Who have you been hoping for?',
    phoneLabel: 'Their WhatsApp number',
    phonePlaceholder: '+62 812 3456 7890',
    noteLabel: 'Private note',
    noteHint: 'Only you can see this.',
    notePlaceholder: 'e.g. friend from high school',
    saveSecretly: 'Save secretly',
    oneNameNote:
      'If you save only one number and a taaruf room opens, you can guess who it is. That is why the talking stays in a room with a moderator.',
    savedNote: 'Saved. They are not told. If they save your number too, a taaruf room will be prepared.',
    shareInvite: 'Pass on an anonymous invite',
    remove: 'Remove',
    copied: 'Copied',
    inviteText: (link: string) =>
      `Someone has a good intention towards you. If you also save their number on Secret Admirer, you will meet in a taaruf room guided by a moderator. If not, nobody will ever know. ${link}`,
    inviteTip: 'To stay anonymous, pass it on through someone you both trust.',
    limitReached: 'You have saved 3 names. Remove one first if you want to change it.',
    statusTitle: 'Help them find you',
    statusBody: 'Post this card to your WhatsApp Status. All your contacts see it, and nobody knows who it is for.',
    statusBtn: 'Post to WhatsApp Status',
    statusPreparing: 'Preparing the card',
    statusSaved: 'Image saved. Open WhatsApp and post it to your Status.',
    statusCaption: `Has someone quietly saved your number? Find out at ${SITE}`,
    cardTitle: 'Has someone quietly saved your number?',
    cardBody: 'If you both saved each other, a taaruf room opens. With a moderator, no names, no private chat.',
    cardProof: 'From the team behind Taaruf Lalu Nikah',
    roomsTitle: 'Taaruf room',
    roomReady: 'A taaruf room has been prepared for you.',
    roomClosed: 'This taaruf room has been closed.',
    enterRoom: 'Enter the room',
    staffConsole: 'Guide console',
    blockTitle: 'Block a number',
    blockHint: 'This number will never be matched with you.',
    blockDone: 'Number blocked.',
    logout: 'Log out',

    roomTitle: 'Taaruf room',
    roomIntro:
      'You both chose each other. In this room you appear as Ikhwan and Akhwat. A moderator and a mentor read along and guide you.',
    rulesTitle: 'Before you begin, agree on the adab',
    rules: [
      'Our intention is taaruf towards marriage.',
      'During taaruf we do not contact each other outside this room.',
      'We keep good manners: no flirting, nothing unnecessary.',
      'The moderator and mentor read every message, may warn us, and may close the room.',
      'Either of us may step back at any time, kindly.',
    ],
    agree: 'I agree',
    topicsTitle: 'Taaruf topics',
    topics: [
      'Vision for marriage and life goals',
      'Worship and the study circles you follow',
      'Family and the role of the wali',
      'Work, finances and where to live',
      'Expectations of husband and wife',
      'Health and anything important to know',
    ],
    you: 'You',
    hiddenMsg: 'This message was hidden by a moderator.',
    hiddenTag: 'hidden',
    warningTag: 'Warning',
    composerPlaceholder: 'Write with good manners',
    send: 'Send',
    closedBanner: (reason: string | null) => (reason ? `Room closed: ${reason}` : 'This room has been closed.'),
    waitingStaff: 'Waiting for a guide to join.',

    staffTitle: 'Guide console',
    staffEmpty: 'No taaruf rooms yet.',
    staffWaiting: 'Waiting for a guide',
    staffOpen: 'In progress',
    staffClosed: 'Closed',
    staffMessages: (n: number) => `${n} messages`,
    joinAs: (r: string) => `Join as ${r}`,
    moderator: 'moderator',
    pembimbing: 'mentor',
    asWarning: 'Send as a warning',
    hide: 'Hide',
    closeRoom: 'Close room',
    closeReason: 'Reason (optional)',
    confirmClose: 'Yes, close the room',
    cancel: 'Cancel',
    openRoom: 'Open',

    inviteTitle: 'Someone has a good intention towards you.',
    inviteBody:
      'Someone you know saved your number on Secret Admirer, hoping to marry you. We won’t say who. If you save their number too, you will meet in a taaruf room guided by a moderator. If not, nobody will ever know.',
    inviteCta: 'Find out the halal way',
    inviteInvalid: 'This invite link is not valid.',

    judgesKicker: 'Ramadan Buildathon 2026',
    judgesTitle: 'For Buildathon judges',
    judgesBody:
      'Real sign-in needs two WhatsApp numbers that save each other, plus a moderator. This sandbox creates three test accounts (Ahmad, Aisyah and a moderator) so you can see the whole flow in two minutes. Test accounts can only match each other and are never visible to real users.',
    judgesBtn: 'Start the sandbox',
    demoAs: 'Sandbox, signed in as:',
    demoGuideTitle: 'Sandbox guide',
    demoGuideSave: (who: string, whom: string, phone: string) => `${who} saves ${whom}'s number: ${phone}`,
    demoGuideOpen: 'Moderator opens the taaruf room from the guide console.',
    demoStaffTip: "A room appears here after Ahmad and Aisyah save each other's number.",

    room404: 'This room is not open yet, or it does not exist.',
    sysOpened: 'A guide joined. The room is open.',
    sysClosed: 'The room was closed by a guide.',
    back: 'Back',
    loading: 'Loading',
    error: 'Something went wrong. Please try again.',
    errors: {
      invalid_phone: "That number doesn't look right.",
      self: "That's your own number.",
      duplicate: 'You already saved this number.',
      limit_reached: 'You have saved 3 names.',
      profile_required: 'Add your name first.',
      rules_required: 'Agree on the adab first.',
      room_not_open: 'The room is not open yet, or it has been closed.',
      rate_limited: 'Too many tries. Please wait a moment.',
    } as Record<string, string>,
  },
}

export type Strings = (typeof STRINGS)['id']

export function detectLang(): Lang {
  const saved = localStorage.getItem('sa:lang')
  if (saved === 'id' || saved === 'en') return saved
  return navigator.language?.toLowerCase().startsWith('id') ? 'id' : 'en'
}

/** Groups digits the Indonesian way: 60569 -> 60.569 (id) or 60,569 (en). */
export const fmtNum = (n: number, locale: string) => n.toLocaleString(locale)

/** +628971435924 -> +62 897-1435-924 */
export function fmtWa(n: string) {
  const d = n.replace(/\D/g, '')
  if (d.startsWith('62') && d.length >= 11) return `+62 ${d.slice(2, 5)}-${d.slice(5, 9)}-${d.slice(9)}`
  return `+${d}`
}
