/** The "Album Keresahan": small everyday annoyances, collected one per patrol lot. [title, line] in Indonesian and English. */
export const CARDS: { id: [string, string]; en: [string, string] }[] = [
  ['Parkir gratis', 'Tulisannya gratis. Bayarnya dua ribu.', 'Free parking', 'The sign says free. The man says two thousand.'],
  ['Kembalian permen', 'Lima ratus berubah jadi dua permen.', 'Change in candy', 'Five hundred became two sweets.'],
  ['Biaya admin', 'Transfer sepuluh ribu, adminnya dua setengah.', 'Admin fee', 'Send ten thousand, pay two and a half more.'],
  ['Belum termasuk pajak', 'Di menu 25 ribu. Di kasir 29 ribu.', 'Tax not included', 'One price on the menu, another at the till.'],
  ['OTW', 'Masih di kasur.', 'On my way', 'Still in bed.'],
  ['Sein kiri', 'Beloknya kanan.', 'Left indicator', 'Turns right.'],
  ['Jalan baru', 'Diaspal Senin, digali Rabu.', 'New road', 'Paved on Monday, dug up on Wednesday.'],
  ['Klakson 0,1 detik', 'Lampu baru hijau, belakang sudah bunyi.', 'The 0.1 second horn', 'The light just turned green.'],
  ['Rapat dua jam', 'Isinya bisa satu chat.', 'Two-hour meeting', 'It could have been one message.'],
  ['Sesuai aplikasi', 'Titiknya di tengah sawah.', 'As in the app', 'The pin is in a rice field.'],
  ['Sinyal satu bar', 'Muncul kalau tangan diangkat.', 'One bar of signal', 'Only if you raise your arm.'],
  ['Grup keluarga', 'Selamat pagi. 47 stiker.', 'Family group', 'Good morning. 47 stickers.'],
  ['Kapan nikah?', 'Ditanya sambil dibungkusin rendang.', 'When will you marry?', 'Asked while packing you leftovers.'],
  ['Pinjam dulu seratus', 'Dulunya sudah tiga tahun.', 'Lend me a hundred', 'That was three years ago.'],
  ['Gaji numpang lewat', 'Masuk jam sembilan, habis jam sepuluh.', 'Salary passing by', 'In at nine, gone by ten.'],
  ['Hujan pas jemur', 'Pas diangkat, panas lagi.', 'Rain on laundry day', 'Sunny again once it is inside.'],
  ['Lowongan fresh graduate', 'Pengalaman minimal lima tahun.', 'Fresh graduate wanted', 'Five years of experience required.'],
  ['Antre', 'Tiba-tiba ada yang titip di depan.', 'The queue', 'Someone was "just holding a spot".'],
  ['Paket sudah diterima', 'Diterima siapa?', 'Parcel delivered', 'Delivered to whom?'],
  ['Ongkir', 'Barangnya lima ribu, ongkirnya dua puluh.', 'Shipping', 'Costs four times the item.'],
  ['Galon habis', 'Selalu jam sebelas malam.', 'Out of water', 'Always at eleven at night.'],
  ['Sound hajatan', 'Tetangga sebelah, terasa di dada.', 'Wedding speakers', 'Next door, felt in your chest.'],
  ['Kondangan', 'Empat undangan, satu gaji.', 'Wedding season', 'Four invitations, one salary.'],
  ['Fotokopi KTP', 'Padahal sudah elektronik.', 'Photocopy of your ID', 'The electronic one.'],
  ['Loket istirahat', 'Buka lagi jam satu. Katanya.', 'Counter closed', 'Back at one. Supposedly.'],
  ['Kabel charger', 'Jalan kalau miring 37 derajat.', 'Charging cable', 'Works at exactly 37 degrees.'],
  ['Angkot ngetem', 'Satu lagi berangkat. Dari tadi.', 'Waiting minibus', 'One more passenger, for an hour now.'],
  ['Diskon 90%', 'Harganya dinaikkan dulu.', '90% off', 'After raising the price first.'],
  ['Macet', 'Ternyata cuma pada nonton.', 'Traffic jam', 'Everyone slowed down to look.'],
  ['Tukang tiba-tiba ada', 'Datang kosong, pergi ditagih.', 'He appeared', 'Nobody on arrival. A bill on leaving.'],
].map(([a, b, c, d]) => ({ id: [a!, b!], en: [c!, d!] }));
export const DUPLICATE = 1000;
/** A new card three times out of four while any are missing; otherwise a repeat, worth a little money. */
export function drawCard(owned: readonly number[], rng: () => number): { card: number; fresh: boolean } {
  const missing = CARDS.map((_, i) => i).filter((i) => !owned.includes(i)); const fresh = missing.length > 0 && (owned.length === 0 || rng() < 0.75);
  return fresh ? { card: missing[Math.floor(rng() * missing.length)]!, fresh } : { card: owned[Math.floor(rng() * owned.length)]!, fresh };
}
