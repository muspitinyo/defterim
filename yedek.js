import { sayfalar, gorselKayit, topluYaz, cihaz } from './depo.js';
import { esitle, damgala, izBirlestir, PARCA } from './esitle.js';
import { temizle } from './metin.js';
const b64 = b => new Promise((ok, h) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => h(r.error); r.readAsDataURL(b); });
const kullanilan = l => new Set(l.flatMap(s => [...(s.govde.matchAll(/data-g="([\w-]+)"/g))].map(m => m[1]).concat(s.kapak?.g || [])));
export function indir(ad, icerik, tip) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([icerik], { type: tip })); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export async function yedekMetni() {
  const l = [...sayfalar.values()], g = [];
  for (const id of kullanilan(l)) { const k = await gorselKayit(id); if (k) g.push({ id, ad: k.ad, olustu: k.olustu, tip: k.veri.type, veri: await b64(k.veri) }); }
  return JSON.stringify({ uygulama: 'not-defterim', bicim: 1, tarih: new Date().toISOString(), cihaz: cihaz(), sayfalar: l, gorseller: g });
}
const gun = () => { const d = new Date(), i = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${i(d.getMonth() + 1)}-${i(d.getDate())}-${i(d.getHours())}${i(d.getMinutes())}`; };
export async function disariVer() { await indir(`not-defterim-esitleme-${gun()}.json`, await yedekMetni(), 'application/json'); }
export async function yedekAl(ek = '') { await indir(`not-defterim-yedek-${gun()}${ek}.json`, await yedekMetni(), 'application/json'); }

const izOku = v => { const o = {}; for (const g in PARCA) { const e = v?.[g] && Object.entries(v[g]); if (!e?.length || e.length > 500 || e.some(([, n]) => !Number.isSafeInteger(n) || n < 1)) return null; o[g] = Object.fromEntries(e); } return o; };
const tarih = t => typeof t === 'string' && !isNaN(Date.parse(t));
export function yedekOku(metin) {
  let j; try { j = JSON.parse(metin); } catch { throw new Error('Bu dosya okunamadı. Yarım inmiş ya da bozulmuş olabilir.'); }
  if (j?.uygulama !== 'not-defterim' || !Array.isArray(j.sayfalar)) throw new Error('Bu dosya Not Defterim’den çıkmamış.');
  if (j.bicim !== 1) throw new Error('Bu yedek uygulamanın daha yeni bir sürümüyle alınmış.');
  const gor = new Set();
  const s = j.sayfalar.map(x => {
    if (!x || typeof x.id !== 'string' || typeof x.ad !== 'string' || typeof x.govde !== 'string' || !tarih(x.degisti) || gor.has(x.id)) throw new Error('Yedeğin içinde bozuk bir not var, bu yüzden hiçbir şey değiştirilmedi.');
    gor.add(x.id);
    const v = izOku(x.v), k = x.kapak && (typeof x.kapak.g === 'string' ? { g: x.kapak.g } : typeof x.kapak.c === 'string' ? { c: x.kapak.c } : null);
    return { id: x.id, ust: typeof x.ust === 'string' ? x.ust : null, ad: x.ad, govde: temizle(x.govde), sira: +x.sira || 0, renk: (x.renk | 0) & 7, kapak: k || null, olustu: tarih(x.olustu) ? x.olustu : x.degisti, degisti: x.degisti, acildi: tarih(x.acildi) ? x.acildi : x.degisti, silindi: tarih(x.silindi) ? x.silindi : null, ...(x.yerlesti === true ? { yerlesti: true } : {}), ...(v ? { v } : {}) };
  });
  // Üstü kayıp ya da birbirini üst gösteren sayfalar rafa çıkar, kaybolmaz
  const m = new Map(s.map(x => [x.id, x]));
  s.forEach(x => { if (x.ust && x.ust !== 'pano' && !m.has(x.ust) && !sayfalar.has(x.ust)) x.ust = null; });
  s.forEach(x => { const g = new Set([x.id]); for (let u = m.get(x.ust); u; u = m.get(u.ust)) { if (g.has(u.id)) { x.ust = null; break; } g.add(u.id); } });
  const gorseller = (j.gorseller || []).filter(g => typeof g?.id === 'string' && /^image\/(webp|png|jpeg|gif)$/.test(g.tip) && typeof g.veri === 'string').map(g => {
    let b; try { b = Uint8Array.from(atob(g.veri), c => c.charCodeAt(0)); } catch { throw new Error('Yedeğin içindeki bir görsel bozuk, bu yüzden hiçbir şey değiştirilmedi.'); }
    return { id: g.id, ad: String(g.ad || 'görsel'), olustu: g.olustu, veri: new Blob([b], { type: g.tip }) };
  });
  return { sayfalar: s, gorseller, tarih: j.tarih, cihaz: j.cihaz };
}
// Eşitleme dosyası: iki tarafın değişiklikleri birleşir. Dönen işlev, yapılanı geri alır
export async function dosyadanEsitle(y) {
  const once = [...sayfalar.values()], r = esitle(sayfalar, y.sayfalar, temizle);
  if (r.yaz.length) await topluYaz(r.yaz, y.gorseller, false);
  return { ...r, geri: () => topluYaz(once, [], true) };
}
// Yedekten birleştirirken her notun en son değişmiş hâli kalır
export const birlestir = y => topluYaz(y.sayfalar.filter(s => !sayfalar.has(s.id) || sayfalar.get(s.id).degisti < s.degisti).map(s => sayfalar.has(s.id) ? { ...s, v: izBirlestir(s, sayfalar.get(s.id)) } : s), y.gorseller, false);
// Yedeğe dönmek de bir değişikliktir: eşitleyince öbür cihaz da bu hâli alır
export function yedegeDon(y) {
  const c = cihaz(true); return topluYaz(y.sayfalar.map(s => { const e = sayfalar.get(s.id); return e ? damgala(s, { ...e, v: izBirlestir(s, e) }, c) : s; }), y.gorseller, true);
}
