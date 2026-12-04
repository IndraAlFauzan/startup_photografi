/**
 * Foto contoh untuk website publik (demo). Sumber: Unsplash — boleh dipakai gratis termasuk komersial.
 * Semuanya karya fotografer di Indonesia / berlatar Indonesia. Kredit ditampilkan di galeri.
 * Ganti dengan karya bisnis sendiri lewat Portfolio di admin (field cover / foto koleksi).
 */
import type { ServiceType } from "@/domain/types";

export type Photo = { id: string; alt: string; by: string; tags: (ServiceType | "Bali" | "Landscape")[] };

export const PHOTOS: Photo[] = [
  // Wisuda
  { id: "1709777863741-e6bd986dda74", alt: "Wisudawati berhijab duduk di tepian dengan toga", by: "Bayu Nugroho", tags: ["Wisuda"] },
  { id: "1709777865544-ae37e42312f6", alt: "Dua wisudawan berdiri berdampingan", by: "Bayu Nugroho", tags: ["Wisuda"] },
  { id: "1709777861106-316a990d6c9d", alt: "Dua wisudawati berhijab berpose bersama", by: "Bayu Nugroho", tags: ["Wisuda"] },
  { id: "1709777858933-1b0133efc318", alt: "Wisudawati memegang ijazah", by: "Bayu Nugroho", tags: ["Wisuda"] },
  { id: "1709777860231-f1a1fb0a3c8e", alt: "Wisudawati dengan toga memegang ijazah", by: "Bayu Nugroho", tags: ["Wisuda"] },
  { id: "1757441126393-9fde5b4d0db9", alt: "Wisudawati tersenyum di depan dinding", by: "Krisna Putra Pratama", tags: ["Wisuda", "Personal"] },
  { id: "1746646600602-450db55a4744", alt: "Wisudawati bangga memegang ijazah", by: "Agus Subagio", tags: ["Wisuda"] },
  { id: "1746645512738-d32a51305282", alt: "Wisudawan duduk di tangga dengan ijazah", by: "Agus Subagio", tags: ["Wisuda"] },
  { id: "1746645862219-65131616123a", alt: "Wisudawati berpose dengan toga", by: "Agus Subagio", tags: ["Wisuda", "Personal"] },
  { id: "1746646325011-ff24f898c64d", alt: "Wisudawati dengan topi dan toga", by: "Agus Subagio", tags: ["Wisuda"] },
  // Prewedding & couple
  { id: "1650472185090-a8cfdd9a38d3", alt: "Pasangan duduk berdua di kursi", by: "Galuh Hari Setiawan", tags: ["Prewedding", "Couple"] },
  { id: "1632294920473-322fc1740e84", alt: "Pasangan berdiri di hutan", by: "Red Cat Studio", tags: ["Prewedding", "Couple"] },
  { id: "1650768985749-52b5fa18a7d3", alt: "Pasangan berpose untuk foto prewedding", by: "Budi Firdaus", tags: ["Prewedding"] },
  { id: "1650768985442-5500dbba3f9f", alt: "Pasangan dengan busana tradisional", by: "Budi Firdaus", tags: ["Prewedding", "Wedding"] },
  { id: "1650768985402-fadbfe7d1d72", alt: "Pasangan berjalan di jalan pada malam hari", by: "Budi Firdaus", tags: ["Prewedding", "Couple"] },
  { id: "1650982053401-f903ef601ccb", alt: "Pasangan duduk di bangku taman", by: "Galuh Hari Setiawan", tags: ["Couple", "Prewedding"] },
  { id: "1650982053383-8bc119efa064", alt: "Pasangan berbaring di rumput", by: "Galuh Hari Setiawan", tags: ["Couple"] },
  { id: "1577855058253-14ff16d840e8", alt: "Pasangan di ruangan temaram", by: "Rio Tamada", tags: ["Couple", "Prewedding"] },
  { id: "1541700513212-79f419c0221d", alt: "Pasangan berjalan di antara tanaman hijau", by: "Fahmi Ramadhan", tags: ["Prewedding", "Couple"] },
  // Wedding
  { id: "1650377509454-1bbd8392e122", alt: "Pengantin dengan busana pernikahan adat", by: "Galuh Hari Setiawan", tags: ["Wedding"] },
  { id: "1650377509428-11e7fe8614a9", alt: "Pengantin wanita dengan gaun putih dan hiasan kepala", by: "Galuh Hari Setiawan", tags: ["Wedding"] },
  { id: "1667353931407-ac2a38e2724b", alt: "Pengantin pria berjas dan pengantin wanita bermahkota", by: "Fery Abdurrahman", tags: ["Wedding"] },
  { id: "1667353931393-7cf46f3d0649", alt: "Pasangan pengantin dengan busana formal", by: "Fery Abdurrahman", tags: ["Wedding"] },
  { id: "1525584681959-6689239c35bb", alt: "Pengantin di atas mobil klasik dikelilingi pepohonan", by: "Muchammad Rizky", tags: ["Wedding"] },
  { id: "1673073180049-9ef7846f28dd", alt: "Pengantin wanita bercadar menangkupkan tangan", by: "Ahmad Syarif Maulana", tags: ["Wedding"] },
  { id: "1678782086537-0cefd87257b6", alt: "Detail tangan pengantin saat prosesi", by: "Salman Mukti", tags: ["Wedding", "Event"] },
  // Keluarga
  { id: "1667354436356-a6264939ff27", alt: "Ibu bersama dua anak", by: "Fery Abdurrahman", tags: ["Family"] },
  { id: "1667354434979-6af41c883e0e", alt: "Potret ibu dan anak-anak", by: "Fery Abdurrahman", tags: ["Family"] },
  { id: "1656414010505-e9dfb85d2687", alt: "Keluarga bermain di pantai", by: "Devi Puspita Amartha Yahya", tags: ["Family"] },
  { id: "1622996061359-0da030a44e6b", alt: "Ayah menggendong bayi", by: "Ivan Andriavani", tags: ["Family"] },
  { id: "1729695632364-e057cdf7eb2f", alt: "Ayah dan anak dengan sepeda", by: "Azmi Hidayat", tags: ["Family"] },
  { id: "1795000117832-2d9ce612c4b7", alt: "Keluarga berbusana adat Bali di pura", by: "Polina Kuzovkova", tags: ["Family", "Bali"] },
  { id: "1660485059700-06b4bbc2e628", alt: "Dua perempuan berlari di padang rumput", by: "Muhamad Iqbal Akbar", tags: ["Personal", "Couple"] },
  { id: "1507829688508-f27bcd5f0aa2", alt: "Potret perempuan berhijab putih", by: "Muhammad Raufan Yusup", tags: ["Personal"] },
  { id: "1603651308320-8006d20255c3", alt: "Dua perempuan berpose dengan busana anggun", by: "Gema Saputera", tags: ["Personal", "Event"] },
  { id: "1623210412831-e29c8c5b81cf", alt: "Sekelompok orang berpose bersama", by: "febri al barents", tags: ["Event", "Corporate"] },
  { id: "1542897643-8158da5b4607", alt: "Arak-arakan budaya di jalan", by: "Ruben Hutabarat", tags: ["Event"] },
  // Lokasi
  { id: "1537996194471-e657df975ab4", alt: "Pura bertingkat terpantul di danau, Bali", by: "Aron Visuals", tags: ["Bali", "Landscape"] },
  { id: "1518548419970-58e3b4079ab2", alt: "Pura Tanah Lot saat golden hour", by: "Harry Kessell", tags: ["Bali", "Landscape"] },
  { id: "1501179691627-eeaa65ea017c", alt: "Gapura candi bentar di Bali", by: "Jeremy Bishop", tags: ["Bali", "Landscape"] },
  { id: "1604999333679-b86d54738315", alt: "Pura di tepi danau di bawah langit biru", by: "Guillaume Marques", tags: ["Bali", "Landscape"] },
];

export const img = (id: string, w = 1200, q = 70) => `https://images.unsplash.com/photo-${id}?w=${w}&q=${q}&auto=format&fit=crop`;
export const byTag = (t: Photo["tags"][number]) => PHOTOS.filter((p) => p.tags.includes(t));
export const SERVICE_COVER: Record<ServiceType, string> = {
  Wisuda: "1709777863741-e6bd986dda74", Prewedding: "1650768985749-52b5fa18a7d3", Wedding: "1650377509428-11e7fe8614a9", Couple: "1650982053401-f903ef601ccb",
  Family: "1667354436356-a6264939ff27", Personal: "1757441126393-9fde5b4d0db9", Event: "1678782086537-0cefd87257b6", Corporate: "1623210412831-e29c8c5b81cf",
};
export const SERVICE_COPY: Record<ServiceType, { title: string; line: string }> = {
  Wisuda: { title: "Wisuda", line: "Toga, keluarga, dan sahabat — di kampus atau gedung wisudamu." },
  Prewedding: { title: "Prewedding", line: "Cerita kalian berdua, di kota atau alam yang kalian pilih." },
  Wedding: { title: "Wedding", line: "Akad hingga resepsi, didokumentasikan utuh tanpa terlewat." },
  Couple: { title: "Couple", line: "Sesi santai untuk anniversary atau sekadar merayakan berdua." },
  Family: { title: "Keluarga", line: "Momen hangat bersama orang tersayang, di taman atau studio." },
  Personal: { title: "Personal", line: "Potret diri untuk profil, ulang tahun, atau personal branding." },
  Event: { title: "Event", line: "Dokumentasi acara: seminar, ulang tahun, hingga gathering." },
  Corporate: { title: "Corporate", line: "Headshot tim dan dokumentasi kegiatan perusahaan." },
};
