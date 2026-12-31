// Notların cihazdaki deposu (IndexedDB). Bütün sayfalar açılışta belleğe alınır.
import { damgala } from './esitle.js';
export const sayfalar = new Map();
// Bu cihazın eşitleme adı. Depo boşsa ya da eski yedeğe dönülünce yenilenir ki eski izlerle karışmasın
export const cihaz = yeni => { let c = localStorage.getItem('nd-cihaz'); if (!c || yeni) localStorage.setItem('nd-cihaz', c = crypto.randomUUID().slice(0, 8)); return c; };
let db;
const kanal = 'BroadcastChannel' in window ? new BroadcastChannel('not-defterim') : null;
const dinle = [];
export const degisince = f => dinle.push(f);
if (kanal) kanal.onmessage = async e => {
  if (e.data === 'hepsi') await yukle();
  else {
    const s = await iste(db.transaction('sayfa').objectStore('sayfa').get(e.data));
    if (s) sayfalar.set(s.id, s);
  }
  dinle.forEach(f => f(e.data));
};

const iste = r => new Promise((ok, hata) => { r.onsuccess = () => ok(r.result); r.onerror = () => hata(r.error); });
const bitir = t => new Promise((ok, hata) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => hata(t.error || new Error('Kayıt yarıda kaldı')); });

export async function ac() {
  const r = indexedDB.open('not-defterim', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('sayfa', { keyPath: 'id' }); r.result.createObjectStore('gorsel', { keyPath: 'id' }); };
  db = await iste(r);
  db.onversionchange = () => db.close();
  await yukle(); cihaz(!sayfalar.size);
  // Kapanırken yarım kalan son yazı varsa geri al
  try {
    const t = JSON.parse(localStorage.getItem('nd-taslak') || 'null'), s = t && sayfalar.get(t.id);
    if (s && t.degisti > s.degisti) await kaydet({ ...s, ad: t.ad, govde: t.govde, degisti: t.degisti });
    localStorage.removeItem('nd-taslak');
  } catch (e) { console.error(e); }
  navigator.storage?.persist?.();
}
async function yukle() {
  const h = await iste(db.transaction('sayfa').objectStore('sayfa').getAll());
  sayfalar.clear(); h.forEach(s => sayfalar.set(s.id, s));
}
export async function kaydet(...liste) {
  const c = cihaz(); liste = liste.map(s => damgala(s, sayfalar.get(s.id), c));
  liste.forEach(s => sayfalar.set(s.id, s)); // sıradaki kayıtlar bunun üstüne yazsın
  const t = db.transaction('sayfa', 'readwrite', { durability: 'strict' }), b = bitir(t);
  liste.forEach(s => t.objectStore('sayfa').put(s));
  await b;
  liste.forEach(s => kanal?.postMessage(s.id));
}
export const simdi = () => new Date().toISOString();
export const guncelle = (id, d) => kaydet({ ...sayfalar.get(id), ...d, degisti: simdi() });
// Açılma zamanı içerik değişikliği sayılmaz
export const acildi = id => kaydet({ ...sayfalar.get(id), acildi: simdi() });

// Mantar panodaki hızlı notlar da aynı depoda durur; üstleri 'pano' olduğu için rafta ve defterlerde görünmezler
export const PANO = 'pano';
export async function panodanKoy(notId, sayfaId) {
  const n = sayfalar.get(notId), s = sayfalar.get(sayfaId), z = simdi(), eski = s.govde, yeni_ = eski.replace(/(<p><br><\/p>)+$/, '') + n.govde;
  await kaydet({ ...s, govde: yeni_, degisti: z }, { ...n, silindi: z, degisti: z, yerlesti: true });
  return async () => { const t = sayfalar.get(sayfaId); if (t.govde !== yeni_) return false; const y = simdi(); await kaydet({ ...t, govde: eski, degisti: y }, { ...sayfalar.get(notId), silindi: null, yerlesti: false, degisti: y }); return true; };
}

export const altlar = ust => [...sayfalar.values()].filter(s => s.ust === ust && !s.silindi).sort((a, b) => a.sira - b.sira || (a.olustu < b.olustu ? -1 : 1));
export function yol(id) { const y = []; for (let s = sayfalar.get(id); s && y.length < 99; s = sayfalar.get(s.ust)) y.unshift(s); return y; }
export const canli = s => !!s && yol(s.id).every(x => !x.silindi) && !yol(s.id)[0].ust;
export function agac(id) { return [sayfalar.get(id), ...altlar(id).flatMap(a => agac(a.id))]; }

export async function yeni(ust, ek = {}) {
  const k = altlar(ust), z = simdi();
  const s = { id: crypto.randomUUID(), ust, ad: '', govde: '', sira: k.length ? k.at(-1).sira + 1 : 0, renk: 0, kapak: null, olustu: z, degisti: z, acildi: z, silindi: null, ...ek };
  await kaydet(s); return sayfalar.get(s.id);
}
export async function tasi(id, ust, yer) {
  if (ust && yol(ust).some(s => s.id === id)) return false; // kendi içine taşınamaz
  const k = altlar(ust).filter(s => s.id !== id), z = simdi();
  k.splice(yer ?? k.length, 0, { ...sayfalar.get(id), ust });
  await kaydet(...k.map((s, i) => ({ s, i })).filter(({ s, i }) => s.sira !== i || s.id === id).map(({ s, i }) => ({ ...s, sira: i, degisti: z })));
  return true;
}
export const sil = id => guncelle(id, { silindi: simdi() });
export async function geriAl(id) {
  const s = sayfalar.get(id), u = s.ust && sayfalar.get(s.ust);
  await guncelle(id, { silindi: null, ...(s.ust && s.ust !== PANO && !canli(u) ? { ust: null, sira: altlar(null).length } : {}) });
}
export const bosMu = s => !s.ad.trim() && !/data-g=|[^\s<>]/.test(s.govde.replace(/<(?!figure)[^>]*>/g, '')) && ![...sayfalar.values()].some(x => x.ust === s.id);
export const silinenler = () => [...sayfalar.values()].filter(s => s.silindi && !s.yerlesti && !bosMu(s)).sort((a, b) => a.silindi < b.silindi ? 1 : -1);

const adres = new Map();
export async function gorselEkle(dosya) {
  const b = await kucult(dosya), id = crypto.randomUUID(), t = db.transaction('gorsel', 'readwrite', { durability: 'strict' }), s = bitir(t);
  t.objectStore('gorsel').put({ id, veri: b, ad: dosya.name || 'görsel', olustu: simdi() });
  await s; return id;
}
export async function gorsel(id) {
  if (!adres.has(id)) {
    const g = await iste(db.transaction('gorsel').objectStore('gorsel').get(id));
    if (!g) return '';
    adres.set(id, URL.createObjectURL(g.veri));
  }
  return adres.get(id);
}
export const gorselKayit = id => iste(db.transaction('gorsel').objectStore('gorsel').get(id));
async function kucult(dosya) {
  const r = await createImageBitmap(dosya).catch(() => { throw new Error('Bu dosya görsel olarak açılamadı.'); });
  const o = Math.min(1, 1600 / Math.max(r.width, r.height)), c = new OffscreenCanvas(Math.round(r.width * o), Math.round(r.height * o));
  c.getContext('2d').drawImage(r, 0, 0, c.width, c.height);
  return c.convertToBlob({ type: 'image/webp', quality: .86 });
}
// Yedekten yükleme: hepsi tek işlemde yazılır, bir hata olursa hiçbiri yazılmaz
export async function topluYaz(liste, gorseller, sifirla) {
  const t = db.transaction(['sayfa', 'gorsel'], 'readwrite', { durability: 'strict' }), b = bitir(t);
  if (sifirla) t.objectStore('sayfa').clear();
  liste.forEach(s => t.objectStore('sayfa').put(s));
  gorseller.forEach(g => t.objectStore('gorsel').put(g));
  await b; await yukle(); kanal?.postMessage('hepsi');
}
