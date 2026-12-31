// İki cihazın notlarını birleştirir. Saf hesap: depoya dokunmaz, sırası değişse de iki cihaz aynı sonuca varır.
// Her sayfanın dört parçası ayrı izlenir; v[parça] = { cihaz: o cihazda kaç kez değişti }. Böylece "öbürü bunu görmüş müydü" sorusu saate bakmadan bilinir.
export const PARCA = { m: ['ad', 'govde'], y: ['ust', 'sira'], g: ['renk', 'kapak'], s: ['silindi', 'yerlesti'] };
const G = Object.keys(PARCA), deger = (s, g) => JSON.stringify(PARCA[g].map(k => k === 'yerlesti' ? !!s[k] : s[k] ?? null));
export const iz = (s, g) => s.v?.[g] ?? { ['0' + s.degisti]: 1 }; // iz tutmayan eski sürümde yazılmış sayfa: sürümü tarihidir
export const enCok = (a, b) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] || 0, b[k]); return Object.fromEntries(Object.entries(o).sort(([x], [y]) => x < y ? -1 : 1)); };
export function kars(a, b) { // 0 aynı, 1 a daha yeni, -1 b daha yeni, 2 birbirinden habersiz iki değişiklik
  let x = 0, y = 0; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const f = (a[k] || 0) - (b[k] || 0); if (f > 0) x = 1; else if (f < 0) y = 1; }
  return x && y ? 2 : x - y;
}
// Kayıttan hemen önce: hangi parça değiştiyse izine bu cihazı işler
export function damgala(s, eski, cihaz) {
  const v = {}; for (const g of G) { const i = eski ? iz(eski, g) : {}; v[g] = !eski || deger(s, g) !== deger(eski, g) ? { ...i, [cihaz]: (i[cihaz] || 0) + 1 } : i; }
  return { ...s, v };
}
export const izBirlestir = (a, b) => Object.fromEntries(G.map(g => [g, enCok(iz(a, g), iz(b, g))]));
const ozet = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ b >>> 16) >>> 0).toString(36) + ((b ^ a >>> 13) >>> 0).toString(36); };
const buyuk = (a, b) => (a || '') > (b || '') ? a : b, dolu = s => /data-g=|[^\s<>]/.test(s.govde.replace(/<(?!figure)[^>]*>/g, '')), EK = ' (öbür hâli)';

function ikisi(l, r, duz) {
  const sirala = x => JSON.stringify([x.degisti, ...G.map(g => deger(x, g))]), yeni = l.degisti === r.degisti ? (sirala(l) >= sirala(r) ? l : r) : l.degisti > r.degisti ? l : r, o = { ...l, v: {} }; let kopya = null, silen = null;
  for (const g of G) {
    const a = iz(l, g), b = iz(r, g), ayni = deger(l, g) === deger(r, g) || g === 'm' && l.ad === r.ad && duz(l.govde) === duz(r.govde), k = kars(a, b), s = ayni ? k === -1 ? r : l : k === 1 ? l : k === -1 ? r : yeni;
    PARCA[g].forEach(x => { o[x] = s[x]; }); o.v[g] = enCok(a, b);
    if (g === 'm' && !ayni && (k === 2 || k === 0)) { const e = s === l ? r : l; if (dolu(e)) kopya = e; }
    if (g === 's' && !ayni && s.silindi && !(s === l ? r : l).silindi) silen = s === l ? 'l' : 'r';
  }
  o.degisti = buyuk(l.degisti, r.degisti); o.acildi = buyuk(l.acildi, r.acildi); return { o, kopya, silen };
}

export function esitle(yerel, gelen, duz = x => x) { // Map, dizi, yazıyı aynı kalıba sokan işlev → yazılacak kayıtlar ve özet
  const L = yerel, R = new Map(gelen.map(s => [s.id, s])), M = new Map(), kopyalar = [], silen = new Map(), donen = [];
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(id), r = R.get(id); if (!l || !r) { M.set(id, l || r); continue; }
    const x = ikisi(l, r, duz); M.set(id, x.o); if (x.silen) silen.set(id, x.silen); if (x.kopya) kopyalar.push([id, x.kopya]);
  }
  // Bir tarafta silinen sayfaya öbür tarafta yazı eklendiyse silinmez
  const cocuk = new Map(); M.forEach(s => { if (s.ust) cocuk.set(s.ust, [...(cocuk.get(s.ust) || []), s.id]); });
  const habersiz = (id, X, O) => { const o = O.get(id), x = X.get(id); if (!o) return false; if (!x || kars(iz(o, 'm'), iz(x, 'm')) > 0 && deger(o, 'm') !== deger(x, 'm')) return true; return o.ust !== x.ust && kars(iz(o, 'y'), iz(x, 'y')) > 0; };
  const icinde = (id, X, O, g = new Set()) => { if (g.has(id)) return false; g.add(id); return habersiz(id, X, O) || (cocuk.get(id) || []).some(c => !M.get(c).silindi && icinde(c, X, O, g)); };
  for (let d = true; d;) { d = false; for (const [id, t] of silen) if (icinde(id, t === 'l' ? L : R, t === 'l' ? R : L)) { const s = M.get(id); M.set(id, { ...s, silindi: null, yerlesti: false, v: { ...s.v, s: enCok(s.v.s, { geri: (s.v.s.geri || 0) + 1 }) } }); silen.delete(id); donen.push(id); d = true; } }
  // İki tarafta da değişen yazı: yenisi yerinde kalır, öbürü yanında ayrı sayfa olur
  const cift = [];
  for (const [id, e] of kopyalar) {
    const s = M.get(id), k = `${id}-${ozet(JSON.stringify(enCok(iz(e, 'm'), {})))}`; if (M.has(k)) continue; const b = { es: 1 };
    M.set(k, { ...e, id: k, ust: s.ust, sira: s.sira + .5, ad: s.ust === 'pano' || e.ad.endsWith(EK) ? e.ad : e.ad + EK, silindi: s.silindi, yerlesti: s.yerlesti, v: { m: b, y: b, g: b, s: b } }); cift.push({ id, kopya: k });
  }
  // Birbirinin içine taşınmış sayfalar kaybolmasın
  for (const id of [...M.keys()].sort()) { const g = [id]; for (let u = M.get(M.get(id).ust); u; u = M.get(u.ust)) { if (u.id === id) { const e = g.sort()[0], s = M.get(e); M.set(e, { ...s, ust: null, v: { ...s.v, y: enCok(iz(s, 'y'), { geri: (iz(s, 'y').geri || 0) + 1 }) } }); break; } if (g.includes(u.id)) break; g.push(u.id); } }
  const ortak = s => JSON.stringify([s.degisti, s.acildi, ...G.map(g => [deger(s, g), enCok(iz(s, g), {})])]);
  const yaz = [...M.values()].filter(s => !L.has(s.id) || ortak(s) !== ortak(L.get(s.id)));
  const say = { yeni: [], guncel: [], tasinan: [], silinen: [], donen: donen.filter(id => !M.get(id).silindi), cift: cift.filter(c => !M.get(c.id).silindi) }, ck = new Set(cift.flatMap(c => [c.kopya, c.id]).concat(donen));
  yaz.forEach(s => { const l = L.get(s.id); if (ck.has(s.id)) return; if (!l) { if (!s.silindi) say.yeni.push(s.id); } else if (s.silindi && !l.silindi) say.silinen.push(s.id); else if (!s.silindi && 'mgs'.split('').some(g => deger(s, g) !== deger(l, g))) say.guncel.push(s.id); else if (!s.silindi && deger(s, 'y') !== deger(l, 'y')) say.tasinan.push(s.id); });
  return { yaz, ...say };
}
