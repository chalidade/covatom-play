/** Cities: the places and the attendant's way of speaking follow the player's city. Shared with ../../../board (the weekly ranking). */
export type Logat = 'umum' | 'betawi' | 'sunda' | 'jawa' | 'ngapak' | 'suroboyo' | 'bali' | 'medan' | 'minang' | 'palembang' | 'aceh' | 'banjar' | 'makassar' | 'manado' | 'ambon' | 'papua';
export interface City { id: string; name: string; logat: Logat; spots: string[] }
const c = (id: string, name: string, logat: Logat, spots: string): City => ({ id, name, logat, spots: spots.split(',') });
export const CITIES: City[] = [
  c('jaksel', 'Jakarta Selatan', 'betawi', 'Tebet,Kemang,Blok M,Fatmawati,Pasar Minggu'), c('jaktim', 'Jakarta Timur', 'betawi', 'Rawamangun,Jatinegara,Cakung,Condet,Duren Sawit'), c('jakbar', 'Jakarta Barat', 'betawi', 'Grogol,Palmerah,Kemanggisan,Cengkareng,Tambora'), c('jakpus', 'Jakarta Pusat', 'betawi', 'Tanah Abang,Cikini,Senen,Kemayoran,Menteng'), c('jakut', 'Jakarta Utara', 'betawi', 'Kelapa Gading,Pluit,Sunter,Tanjung Priok,Koja'),
  c('bekasi', 'Bekasi', 'betawi', 'Kalimalang,Rawalumbu,Jatiasih,Pondok Gede,Kranji'), c('depok', 'Depok', 'betawi', 'Margonda,Cinere,Sawangan,Beji,Kukusan'), c('bogor', 'Bogor', 'sunda', 'Pajajaran,Suryakencana,Dramaga,Ciawi,Cibinong'), c('tangerang', 'Tangerang', 'betawi', 'Cikokol,Karawaci,Ciledug,Cipondoh,Batuceper'), c('tangsel', 'Tangerang Selatan', 'betawi', 'Bintaro,Ciputat,Pamulang,Serpong,Pondok Aren'),
  c('serang', 'Serang', 'umum', 'Ciceri,Cipocok,Kasemen,Taktakan,Kepandean'), c('bandung', 'Bandung', 'sunda', 'Dago,Kopo,Buah Batu,Cihampelas,Antapani'), c('cimahi', 'Cimahi', 'sunda', 'Cibabat,Leuwigajah,Cimindi,Cihanjuang,Padasuka'), c('cirebon', 'Cirebon', 'umum', 'Kesambi,Kejaksan,Kanoman,Harjamukti,Plered'), c('tasik', 'Tasikmalaya', 'sunda', 'Cihideung,Indihiang,Tawang,Cikurubuk,Mangkubumi'), c('karawang', 'Karawang', 'sunda', 'Johar,Telukjambe,Klari,Cikampek,Rengasdengklok'),
  c('semarang', 'Semarang', 'jawa', 'Simpang Lima,Tembalang,Banyumanik,Pleburan,Ngaliyan'), c('solo', 'Solo', 'jawa', 'Manahan,Jebres,Laweyan,Kartasura,Klewer'), c('jogja', 'Yogyakarta', 'jawa', 'Malioboro,Seturan,Gejayan,Babarsari,Kotagede'), c('purwokerto', 'Purwokerto', 'ngapak', 'Grendeng,Pabuwaran,Sokaraja,Kober,Alun-alun'), c('tegal', 'Tegal', 'ngapak', 'Slawi,Margadana,Adiwerna,Debong,Alun-alun'),
  c('surabaya', 'Surabaya', 'suroboyo', 'Tunjungan,Rungkut,Gubeng,Wonokromo,Kenjeran'), c('malang', 'Malang', 'suroboyo', 'Dinoyo,Kayutangan,Sawojajar,Blimbing,Lowokwaru'), c('sidoarjo', 'Sidoarjo', 'suroboyo', 'Gedangan,Waru,Taman,Krian,Buduran'), c('kediri', 'Kediri', 'jawa', 'Dhoho,Pare,Mojoroto,Semampir,Ngronggo'), c('jember', 'Jember', 'suroboyo', 'Kaliwates,Patrang,Sumbersari,Tegalboto,Alun-alun'),
  c('denpasar', 'Denpasar', 'bali', 'Renon,Sesetan,Sanur,Teuku Umar,Kreneng'), c('mataram', 'Mataram', 'umum', 'Cakranegara,Ampenan,Udayana,Pagesangan,Selaparang'), c('kupang', 'Kupang', 'ambon', 'Oebobo,Oesapa,Kelapa Lima,Lasiana,Penfui'),
  c('aceh', 'Banda Aceh', 'aceh', 'Peunayong,Darussalam,Ulee Kareng,Neusu,Setui'), c('medan', 'Medan', 'medan', 'Setiabudi,Padang Bulan,Kesawan,Amplas,Helvetia'), c('padang', 'Padang', 'minang', 'Khatib Sulaiman,Pasar Raya,Lubuk Begalung,Ulak Karang,Air Tawar'), c('pekanbaru', 'Pekanbaru', 'umum', 'Panam,Sudirman,Marpoyan,Sukajadi,Tampan'), c('batam', 'Batam', 'umum', 'Nagoya,Batu Aji,Batam Center,Sekupang,Bengkong'), c('jambi', 'Jambi', 'palembang', 'Telanaipura,Kotabaru,Sipin,Thehok,Pasar Jambi'), c('palembang', 'Palembang', 'palembang', 'Ampera,Jakabaring,Plaju,Kertapati,Sekip'), c('bengkulu', 'Bengkulu', 'umum', 'Panorama,Pantai Panjang,Suprapto,Lingkar Barat,Gading Cempaka'), c('lampung', 'Bandar Lampung', 'umum', 'Kedaton,Teluk Betung,Rajabasa,Way Halim,Tanjung Karang'), c('pangkalpinang', 'Pangkalpinang', 'umum', 'Bukit Intan,Gerunggang,Air Itam,Girimaya,Rangkui'),
  c('pontianak', 'Pontianak', 'umum', 'Gajah Mada,Siantan,Kota Baru,Ahmad Yani,Sungai Jawi'), c('banjarmasin', 'Banjarmasin', 'banjar', 'Kayu Tangi,Veteran,Siring,Sultan Adam,Belitung'), c('palangka', 'Palangka Raya', 'banjar', 'Pahandut,Jekan Raya,Yos Sudarso,Tjilik Riwut,Bundaran Besar'), c('samarinda', 'Samarinda', 'banjar', 'Tepian,Citra Niaga,Antasari,Sempaja,Sungai Pinang'), c('balikpapan', 'Balikpapan', 'banjar', 'Klandasan,Kebun Sayur,Sepinggan,Manggar,MT Haryono'),
  c('makassar', 'Makassar', 'makassar', 'Losari,Panakkukang,Tamalanrea,Antang,Pettarani'), c('manado', 'Manado', 'manado', 'Boulevard,Bahu,Paal Dua,Tikala,Malalayang'), c('gorontalo', 'Gorontalo', 'manado', 'Limboto,Telaga,Andalas,Liluwo,Tapa'), c('palu', 'Palu', 'makassar', 'Talise,Tondo,Masomba,Besusu,Birobuli'), c('kendari', 'Kendari', 'makassar', 'Mandonga,Wua-Wua,Kadia,Baruga,Andonohu'),
  c('ambon', 'Ambon', 'ambon', 'Batu Merah,Mardika,Passo,Poka,Karang Panjang'), c('ternate', 'Ternate', 'ambon', 'Bastiong,Gamalama,Jati,Kalumata,Sasa'), c('jayapura', 'Jayapura', 'papua', 'Abepura,Entrop,Sentani,Waena,Hamadi'), c('sorong', 'Sorong', 'papua', 'Remu,Malanu,Rufei,Klademak,Boswesen'),
];
export const cityOf = (id: string | null | undefined): City | null => CITIES.find((x) => x.id === id) ?? null;
/** Everyone whose town is not listed plays for this group. */
export const OTHER = 'lainnya';
export const isGroup = (id: string): boolean => id === OTHER || !!cityOf(id);
const LOGAT: Record<Logat, string[]> = {
  umum: ['Dua ribu, Bang!', 'Eits, mau ke mana?', 'Parkirnya dulu, Bos!', 'Kok buru-buru, Kak?', 'Mundur, mundur… dua ribu!', 'Saya jagain lho dari tadi!'],
  betawi: ['Dua rebu, Bang!', 'Buset, mau ke mana lu?', 'Goceng juga boleh, Bang.', 'Udah gua jagain dari tadi!'],
  sunda: ['Dua rebu, A!', 'Eh, bade ka mana?', 'Kela, parkirna heula!', 'Ti tadi dijagaan ku abdi, A.'],
  jawa: ['Kalih ewu, Mas.', 'Lho, badhe tindak pundi?', 'Parkire riyin nggih, Mas.', 'Kawit wau kula jagani lho.'],
  ngapak: ['Rong ewu, Lik!', 'Arep maring ngendi, kowe?', 'Aja mlayu, bayar dhisit!', 'Inyong sing jaga kawit mau.'],
  suroboyo: ['Rong ewu, Cak!', 'Lho, arepe nang endi, rek?', 'Ojok mlayu, bayar sik!', 'Tak jagani ket mau, lho.'],
  bali: ['Duang tali, Bli!', 'Kija, Bli?', 'Parkirnya dulu, Bli.', 'Dari tadi tiang yang jaga, Bli.'],
  medan: ['Dua ribu, Bang!', 'Mau ke mana kau, Bang?', 'Main pigi aja Abang ini.', 'Kereta Abang kujaga dari tadi.'],
  minang: ['Duo ribu, Da!', 'Ka ma, Da?', 'Parkir dulu, Da.', 'Alah den jago dari tadi.'],
  palembang: ['Duo ribu, Kak!', 'Nak ke mano, Kak?', 'Bayar dulu, Kak.', 'La kujago dari tadi, Kak.'],
  aceh: ['Dua ribèe, Bang!', 'Ho neujak, Bang?', 'Parkirnya dulu, Bang.'],
  banjar: ['Dua ribu, Bang!', 'Handak ka mana, Bang?', 'Parkirnya dahulu, Bang.', 'Sudah ulun jagai matan tadi.'],
  makassar: ['Dua ribu, Bos!', 'Mau ke mana ki?', "Bayar parkir ki' dulu, Bos.", "Dari tadi kujagakan ki'."],
  manado: ['Dua ribu, Bos!', 'Mo pi mana ngana?', 'Bayar parkir dulu, kwa!', 'Kita so jaga dari tadi.'],
  ambon: ['Dua ribu, Kaka!', 'Mau pi mana, Kaka?', 'Bayar parkir dolo.', 'Beta su jaga dari tadi.'],
  papua: ['Dua ribu, Kaka!', 'Kaka mau pi mana?', 'Bayar parkir dulu, Kaka.', 'Sa su jaga dari tadi.'],
};
interface Season { from: string; to: string; lines: string[] }
/** Dates people already talk about. Islamic dates are the forecast ones; a day's difference does not matter here. */
export const SEASONS: Season[] = [
  { from: '2026-12-24', to: '2027-01-03', lines: ['Tarif tahun baru, Bang. Goceng!', 'Tahun baru, tarif baru.', 'Masuk sepuluh ribu, Bang. Musim liburan.'] },
  { from: '2027-02-08', to: '2027-03-09', lines: ['Jangan kabur, lagi puasa.', 'Buat bukaan, Bang.', 'Parkir war takjil, tiga ribu.'] },
  { from: '2027-03-10', to: '2027-03-24', lines: ['THR-nya, Bang!', 'Maaf lahir batin. Dua ribu.', 'Minal aidin, parkirnya dulu.'] },
  { from: '2027-08-14', to: '2027-08-18', lines: ['Merdeka! Parkir tetap bayar.', 'Buat iuran tujuh belasan, Bang.'] },
  { from: '2027-12-24', to: '2028-01-03', lines: ['Tarif tahun baru, Bang. Goceng!', 'Tahun baru, tarif baru.'] },
  { from: '2028-01-28', to: '2028-02-25', lines: ['Jangan kabur, lagi puasa.', 'Buat bukaan, Bang.'] },
  { from: '2028-02-26', to: '2028-03-11', lines: ['THR-nya, Bang!', 'Maaf lahir batin. Dua ribu.'] },
];
export function seasonLines(d = new Date()): string[] { const k = new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10); return SEASONS.find((s) => k >= s.from && k <= s.to)?.lines ?? []; }
/** What he says in Indonesian: the season one time in three, otherwise the city's own way of speaking. */
export function kangLine(city: string | null, rnd: () => number = Math.random, d = new Date()): string { const s = seasonLines(d), L = s.length && rnd() < 0.34 ? s : LOGAT[cityOf(city)?.logat ?? 'umum']; return L[Math.floor(rnd() * L.length)]!; }
export const logatLines = (city: string | null): string[] => LOGAT[cityOf(city)?.logat ?? 'umum'];
const PLACE_AT = ['mart', 'warung', 'atm', 'pasar', 'kafe'];
/** The neighbourhood for a kind of place; it rotates so one run visits all of them. */
export const spotOf = (city: string | null, place: string, n: number): string => { const x = cityOf(city); return x ? x.spots[(PLACE_AT.indexOf(place) + Math.floor(n / 5)) % x.spots.length]! : ''; };
