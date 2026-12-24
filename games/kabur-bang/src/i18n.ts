export type Lang = 'id' | 'en';
const T = {
  tagline: ['Dia nengok? Diam. Dia lengah? Kabur.', 'He looks? Freeze. He looks away? Go.'], hold: ['Tahan untuk ngegas', 'Hold to ride'], release: ['Lepas untuk ngerem', 'Release to brake'],
  best: ['Rekor', 'Best'], garage: ['Garasi', 'Garage'], missions: ['Misi harian', 'Daily missions'], sound: ['Suara', 'Sound'], music: ['Musik', 'Music'], lang: ['Bahasa', 'Language'], settings: ['Pengaturan', 'Settings'], close: ['Tutup', 'Close'],
  saved: ['Uang selamat', 'Money saved'], newBest: ['Rekor baru', 'New record'], again: ['Main lagi', 'Play again'], revive: ['Kabur lagi', 'Keep running'], reviveAd: ['Lanjut (tonton iklan)', 'Continue (watch ad)'], share: ['Bagikan', 'Share'], challenge: ['Tantang teman', 'Challenge a friend'], home: ['Beranda', 'Home'],
  lot: ['Parkiran', 'Lot'], escaped: ['LOLOS', 'ESCAPED'], near: ['NYARIS', 'CLOSE CALL'], bonus: ['SATGAS DATANG!', 'PATROL IS HERE!'], gaspol: ['Gas pol, ambil koinnya', 'Full gas, grab the coins'], suspicious: ['Dia mulai curiga', 'He is getting suspicious'], cat: ['AWAS KUCING', 'MIND THE CAT'], trolley: ['AWAS TROLI', 'MIND THE CART'],
  caught: ['KETANGKAP!', 'CAUGHT!'], caughtSub: ['Terpaksa bayar parkir', 'You had to pay for parking'], beat: ['Kalahkan', 'Beat'], beaten: ['Rekor teman lewat!', 'You beat your friend!'], from: ['dari', 'from'],
  civic: ['Petugas resmi punya karcis dan tanda pengenal. Dipaksa bayar? Hubungi 110.', 'Official attendants give a ticket and carry ID. Forced to pay in Indonesia? Call 110.'], fiction: ['Cerita, tokoh, dan toko di game ini fiktif.', 'All people and shops in this game are fictional.'],
  wallet: ['Receh', 'Coins'], use: ['Pakai', 'Use'], used: ['Dipakai', 'In use'], buy: ['Beli', 'Buy'], rider: ['Pengendara', 'Rider'], bike: ['Motor', 'Bike'], color: ['Warna', 'Colour'], done: ['Selesai', 'Done'], loading: ['Menyiapkan parkiran', 'Setting up the lot'], loadFail: ['Gagal memuat. Cek koneksi, lalu coba lagi.', 'Could not load. Check your connection and try again.'], retry: ['Coba lagi', 'Try again'],
  noAd: ['Iklan belum ada. Gratis buat Abang.', 'No ad available. This one is free.'], copied: ['Tautan disalin', 'Link copied'], paused: ['Jeda', 'Paused'], resume: ['Lanjut', 'Resume'], adSlot: ['Pasang iklan di sini', 'Advertise here'], sponsor: ['Didukung oleh', 'Supported by'], privacy: ['Privasi', 'Privacy'], tip1: ['Tahan layar untuk ngegas', 'Hold the screen to ride'], tip2: ['Musik mati = dia nengok. LEPAS!', 'Music stops = he is looking. LET GO!'],
  mLots: ['Lolos dari {n} parkiran', 'Escape {n} lots'], mNear: ['{n} kali nyaris ketahuan', '{n} close calls'], mCoins: ['Ambil {n} koin', 'Grab {n} coins'], mReach: ['Sampai parkiran ke-{n}', 'Reach lot {n}'], mSaved: ['Selamatkan {n} sekali jalan', 'Save {n} in one run'],
  shareText: ['Aku selamatkan {x} dari Kang Parkir. Kamu bisa berapa?', 'I saved {x} from the parking man. How much can you save?'], place_warung: ['Warung Bu Tini', "Bu Tini's Stall"], place_mart: ['Ceria Mart', 'Ceria Mart'], place_atm: ['ATM', 'ATM'], place_kafe: ['Kopi Senja', 'Kopi Senja'], place_pasar: ['Pasar Kaget', 'Street Market'],
} satisfies Record<string, [string, string]>;
export type Key = keyof typeof T;
export const LINES = [['Dua ribu, Bang!', 'Two thousand, Bang!'], ['Eits, mau ke mana?', 'Hey, where to?'], ['Parkirnya dulu, Bos!', 'Parking fee first, Boss!'], ['Kok buru-buru, Kak?', 'Why in a hurry?'], ['Mundur, mundur… dua ribu!', 'Back up, back up… pay up!'], ['Saya jagain lho dari tadi!', 'I was guarding it all along!']];
let lang: Lang = 'id';
export const setLang = (l: Lang) => { lang = l; document.documentElement.lang = l; };
export const getLang = () => lang;
export const t = (k: Key, v: Record<string, string | number> = {}) => T[k][lang === 'id' ? 0 : 1].replace(/\{(\w)\}/g, (_, n: string) => String(v[n] ?? ''));
export const line = () => LINES[Math.floor(Math.random() * LINES.length)]![lang === 'id' ? 0 : 1]!;
/** Indonesian for Indonesian browsers, and for anyone whose clock is in Indonesia even if the phone is set to English. */
export const guessLang = (): Lang => (/^(id|ms|jv|su)/i.test(navigator.language || 'id') || /^Asia\/(Jakarta|Pontianak|Makassar|Jayapura)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'id' : 'en');
