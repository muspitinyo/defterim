// Oda, duvar rengi, yazı tipi, isim ve tam ekran ayarları. Hepsi bu bilgisayarda, notlardan ayrı durur.
import * as ses from './ses.js';
const K = document.documentElement, oku = a => localStorage.getItem(a), yaz = (a, v) => v == null || v === '' ? localStorage.removeItem(a) : localStorage.setItem(a, v);
// golge: duvarın kenarındaki ışık payı, pencere kalan boşluğu duvarla aynı renge boyar
const ODA = {
  ahsap: { ad: 'Ahşap kitaplık', ek: '', zemin: { aksam: '#05303a', gunduz: '#528f85' }, masa: { aksam: '#7b523a', gunduz: '#c5a181' }, tugla: { aksam: '#532213', gunduz: '#6f4030' }, golge: { aksam: [.62, .58, .53], gunduz: [.66, .65, .63] } },
  pembe: { ad: 'Pembe oda', ek: '-pembe', zemin: { aksam: '#6a2a37', gunduz: '#b7827e' }, masa: { aksam: '#8e5858', gunduz: '#d3ad9d' }, tugla: { aksam: '#411611', gunduz: '#884f39' }, golge: { aksam: [.33, .31, .35], gunduz: [.69, .67, .65] } },
};
const DUVAR = [['#f6dfb4', 'Krem'], ['#f7c948', 'Limon'], ['#f59f6c', 'Şeftali'], ['#ee8f98', 'Gül'], ['#b79be8', 'Lavanta'], ['#7fb4ee', 'Gökyüzü'], ['#5fc7bd', 'Turkuaz'], ['#8fce8f', 'Nane'], ['#a9a765', 'Zeytin'], ['#d8d2ca', 'Taş'], ['tugla', 'Tuğla']];
const BASLIK = [['el', 'El yazısı', 'Caveat,cursive'], ['tombul', 'Tombul', '"Baslik Tombul",Caveat'], ['kitap', 'Kitap', '"Baslik Kitap",Caveat'], ['daktilo', 'Daktilo', '"Baslik Daktilo",Caveat'], ['firca', 'Fırça', '"Baslik Firca",Caveat']];
const NOT = [['arial', 'Arial', 'Arial,"Liberation Sans",sans-serif'], ['plex', 'Plex', '"Yazi Plex",Arial'], ['yuvarlak', 'Yuvarlak', '"Yazi Yuvarlak",Arial'], ['kitap', 'Kitap', '"Yazi Kitap",Georgia'], ['daktilo', 'Daktilo', '"Yazi Daktilo","Courier New"'], ['el', 'El yazısı', '"Yazi El",Arial']];
const sec = (l, k) => l.find(x => x[0] === k) || l[0];
export const tema = () => K.dataset.tema, oda = () => K.dataset.oda;
export const odaResmi = (ne, o = oda(), t = tema()) => `img/${ne}${ODA[o].ek}-${t}.webp`;
const duvar = () => { const r = oku('nd-duvar-' + oda()); return DUVAR.some(x => x[0] === r) ? r : null; };
export const esya = ad => `img/${ad}${tema() === 'gunduz' ? '-gunduz' : ''}.webp`; // rafın eşyaları iki ışıkta ayrı çizildi
// Boya: beyaz duvarın ışığı seçilen renkle çarpılır. Tuğla: kendi görüntüsü var.
const duvarResmi = r => `img/${r === 'tugla' ? 'tugla' : 'duvar'}${ODA[oda()].ek}-${tema()}.webp`;
export function odaKat(el) {
  const r = duvar(), ek = ODA[oda()].ek;
  return el('div', { class: 'oda' }, el('img', { class: 'zemin', src: odaResmi('raf'), alt: '' }), r && el('img', { class: 'gizli', src: duvarResmi(r), alt: '' }),
    r && el('div', { class: 'zemin duvar', style: `background-color:${r === 'tugla' ? 'transparent' : r};background-image:url(${duvarResmi(r)});mask-image:url(img/maske${ek}${ek && tema() === 'aksam' ? '-aksam' : ''}.webp)` }));
}
export function odaKur() {
  K.dataset.tema = oku('nd-tema') === 'gunduz' ? 'gunduz' : 'aksam'; K.dataset.oda = oku('nd-oda') === 'pembe' ? 'pembe' : 'ahsap';
  const o = ODA[oda()], t = tema(), r = duvar(), z = r === 'tugla' ? o.tugla[t] : r ? `rgb(${[1, 3, 5].map((i, n) => Math.round(parseInt(r.slice(i, i + 2), 16) * o.golge[t][n])).join()})` : o.zemin[t];
  K.dataset.duvar = r === 'tugla' ? 'tugla' : 'boya';   K.style.setProperty('--zemin', z); K.style.setProperty('--masa', o.masa[t]);
  K.style.setProperty('--el', sec(BASLIK, oku('nd-baslik'))[2]); K.style.setProperty('--yazi', sec(NOT, oku('nd-yazi'))[2]);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', o.zemin[t]);
}

// ---------- Tam ekran: programda pencerenin kendisi, tarayıcıda tarayıcının tam ekranı
const PARMAK = matchMedia('(pointer:coarse)').matches, P = globalThis.pencere; let tam = false; const tamDinle = new Set();
const tamVar = () => !!P || document.fullscreenEnabled;
const tamYap = v => P ? P.tamYap(v) : v ? K.requestFullscreen() : document.exitFullscreen();
export function tamKur(bildir) {
  const oldu = v => { if (v === tam) return; tam = v; tamDinle.forEach(f => f()); if (v && !PARMAK) bildir('Tam ekrandasın. Çıkmak için F11’e bas.', null, null, 4000); };
  if (P) { P.tam().then(v => { tam = v; tamDinle.forEach(f => f()); }); P.degisince(oldu); } else document.addEventListener('fullscreenchange', () => oldu(!!document.fullscreenElement));
}

// ---------- Ayarlar tabelası
export function ayarPaneli({ el, panel, bildir, guvenli, az, hareketYaz, SURUM, odaYenile, yaziYenile, rafCiz, kur }) {
  const satir = (t, ...ic) => el('div', { class: 'satir' }, el('span', {}, t), ...ic);
  const grup = (ad, sinif, l, simdi, is) => { const b = l.map(([k, icerik, o]) => el('button', { type: 'button', 'aria-pressed': String(k === simdi()), ...o, onclick: guvenli(async () => { if (k === simdi()) return; await is(k); b.forEach((x, i) => x.setAttribute('aria-pressed', String(l[i][0] === simdi()))); }) }, icerik)); return el('div', { class: sinif, role: 'group', 'aria-label': ad }, b); };
  const isim = el('input', { class: 'isim', maxlength: 24, placeholder: 'Adını yaz', 'aria-label': 'Adın', autocomplete: 'off', spellcheck: 'false', value: oku('nd-ad') || '', oninput: () => localStorage.setItem('nd-ad', isim.value.trim()) });
  const renkler = () => grup('Duvar rengi', 'renkler', [[null, '', { class: 'kendi', title: 'Odanın kendi rengi', 'aria-label': 'Odanın kendi rengi', style: `background:${oda() === 'pembe' ? '#eea79f' : '#1f7f86'}` }], ...DUVAR.map(([r, t]) => [r, '', { title: t, 'aria-label': t, style: r === 'tugla' ? 'background:url(img/tugla-ornek.webp) center/cover' : `background:${r}` }])], duvar, r => { yaz('nd-duvar-' + oda(), r); odaYenile(); });
  let rk = renkler(); const acKapa = (ad, simdi, is) => { const b = el('button', { type: 'button', class: 'anahtar', role: 'switch', 'aria-label': ad, 'aria-checked': String(simdi()), onclick: guvenli(async () => { await is(!simdi()); b.setAttribute('aria-checked', String(simdi())); }) }); return b; };
  const tamD = acKapa('Tam ekran', () => tam, async v => { await tamYap(v); await new Promise(r => setTimeout(r, 250)); });
  const kapatD = P && el('button', { class: 'dug', onclick: () => P.kapat() }, 'Uygulamayı kapat');
  const tamYenile = () => { tamD.setAttribute('aria-checked', String(tam)); if (kapatD) kapatD.hidden = !tam; }; tamYenile(); tamDinle.add(tamYenile);
  const p = panel('Ayarlar',
    el('label', { class: 'satir' }, 'Adın', isim),
    tamVar() && satir(PARMAK ? 'Tam ekran' : 'Tam ekran (F11)', kapatD, tamD),
    el('h3', {}, 'Oda'),
    grup('Oda', 'odalar', Object.entries(ODA).map(([k, o]) => [k, [el('img', { src: `img/oda-${k}.webp`, alt: '' }), el('span', {}, o.ad)]]), oda, k => { yaz('nd-oda', k); odaYenile(); const y = renkler(); rk.replaceWith(y); rk = y; }),
    satir('Işık', grup('Işık', 'ikili', [['gunduz', 'Gündüz'], ['aksam', 'Gece']], tema, k => { yaz('nd-tema', k); ses.zincirSesi(); odaYenile(); })),
    satir('Duvar', rk),
    el('h3', {}, 'Yazı tipi'),
    el('div', { class: 'alt' }, 'Başlıklar'), grup('Başlıkların yazı tipi', 'yazilar', BASLIK.map(([k, t, f]) => [k, t, { style: `font:700 23px/26px ${f}` }]), () => sec(BASLIK, oku('nd-baslik'))[0], async k => { yaz('nd-baslik', k); odaKur(); await yaziYenile(); }),
    el('div', { class: 'alt' }, 'Notlar'), grup('Notların yazı tipi', 'yazilar', NOT.map(([k, t, f]) => [k, t, { style: `font:16px/26px ${f}` }]), () => sec(NOT, oku('nd-yazi'))[0], async k => { yaz('nd-yazi', k); odaKur(); await yaziYenile(); }),
    el('h3', {}, 'Uygulama'),
    satir('Sesler', acKapa('Sesler', ses.sesAcik, v => { ses.sesAyarla(v); rafCiz(); ses.mirilti(); })),
    satir('Hareketler', acKapa('Hareketler', () => !az.matches, v => { localStorage.setItem('nd-hareket', v ? '1' : '0'); hareketYaz(); rafCiz(); })),
    kur && satir('Bilgisayara kur', el('button', { class: 'dug', onclick: () => { p.close(); kur(); } }, 'Kur')),
    el('p', { class: 'surum' }, `Not Defterim ${SURUM}`));
  p.classList.add('kutu', 'ayarlar'); p.addEventListener('close', () => tamDinle.delete(tamYenile));
}

// ---------- Açılış karşılaması
export function karsila({ el, panel, az }) {
  try { if (sessionStorage.getItem('nd-karsilandi')) return; sessionStorage.setItem('nd-karsilandi', '1'); } catch { /* önizlemede oturum kaydı yok */ }
  const ad = oku('nd-ad'); if (ad === null) return ilkAd({ el, panel, az }); selam(el, az, ad);
}
function ilkAd({ el, panel, az }) {
  const g = el('input', { class: 'isim', maxlength: 24, placeholder: 'Adını yaz', 'aria-label': 'Adın', autocomplete: 'off', spellcheck: 'false' }); let ad = '';
  const p = panel('Hoş geldin', el('form', { onsubmit: e => { e.preventDefault(); ad = g.value.trim(); p.close(); } }, el('p', {}, 'Sana nasıl sesleneyim? Sonra Ayarlar’dan değiştirebilirsin.'), g,
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana' }, 'Tamam'), el('button', { type: 'button', class: 'dug', onclick: () => p.close() }, 'Şimdi değil'))));
  p.classList.add('ilk'); g.focus(); p.addEventListener('close', () => { localStorage.setItem('nd-ad', ad); if (ad) selam(el, az, ad); });
}
function selam(el, az, ad) {
  const k = el('div', { class: 'selam', role: 'status' }, el('div', { class: 'selam-kart' }, el('img', { src: esya('kedi-w'), alt: '' }), el('b', {}, ad ? 'Hoş geldin,' : 'Hoş geldin'), ad && el('b', { class: 'kim' }, ad)));
  let bitti = false; const git = () => { if (bitti) return; bitti = true; removeEventListener('keydown', git, true); removeEventListener('pointerdown', git, true); k.classList.add('gidiyor'); setTimeout(() => k.remove(), az.matches ? 0 : 420); };
  addEventListener('keydown', git, true); addEventListener('pointerdown', git, true); document.body.append(k); setTimeout(git, 2600);
}
