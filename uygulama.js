import * as d from './depo.js';
import { temizle, duzMetinden, markdown, ara, sorular, bekleyen, duz } from './metin.js';
import * as yedek from './yedek.js';
import * as ses from './ses.js';
import { soruMasasi, tiklaninca } from './soru.js';
import { cizimKoy, cizimAc } from './cizim.js';
import { DOKUN, tutma, tutulan, yutTik, ver, yedekVer, kurulumNotu } from './dokun.js';
import { toparla as ortakToparla, listeYap } from './yazi.js';
import { oda, tema, odaKat, odaResmi, odaKur, esya, ayarPaneli, karsila, tamKur } from './ayar.js';

export const SURUM = '0.6.2';
const KAPAK = [['isik', 'Lambalar'], ['mutfak', 'Mutfak'], ['ahsap', 'Ahşap'], ['ergo', 'Koltuk'], ['renk', 'Renkler'], ['akustik', 'Hoparlör'], ['kumas', 'Kumaş'], ['bitki', 'Bitkiler'], ['masa', 'Çalışma masası']];
const KITAP = [{w:167,h:256,dip:250,foto:[36.4,26.3,113.4,134.2],aci:.71},{w:162,h:237,dip:231,foto:[34.6,25.4,110.3,124.1],aci:-.21},{w:165,h:266,dip:260,foto:[35.5,26.6,112.6,139.8],aci:.46},{w:164,h:246,dip:240,foto:[34.7,26.4,111.5,128.7],aci:-.54},{w:160,h:243,dip:237.2,foto:[33.8,25.6,108.4,126.9],aci:.55},{w:166,h:264,dip:257.7,foto:[35.6,26,112.8,137.8],aci:-.66},{w:163,h:238,dip:232.2,foto:[34.5,25.4,111,124.6],aci:.23},{w:163,h:257,dip:250.6,foto:[35.8,25.8,110.1,133.8],aci:-.78}];
// Aynı kitabın öteki raftaki duruşu: üst raf göz hizasında, alt raf yukarıdan görünür (0-3 alt rafta, 4-7 üst rafta)
const KITAPY = [{w:167,h:258,dip:249.8,foto:[36.4,26,113.4,134.2],aci:-0.81},{w:162,h:237,dip:230.6,foto:[34.6,25.2,110.3,124.2],aci:0.29},{w:165,h:267,dip:259.2,foto:[35.5,25.8,112.6,139.8],aci:-0.51},{w:164,h:246,dip:238.5,foto:[34.7,25.4,111.5,128.6],aci:0.64},{w:160,h:242,dip:236,foto:[33.8,25.4,108.4,127],aci:-0.45},{w:166,h:262,dip:256,foto:[35.6,26,112.8,137.8],aci:0.56},{w:163,h:238,dip:232,foto:[34.5,25.4,111,124.8],aci:-0.18},{w:163,h:255,dip:249,foto:[35.8,26.2,110.1,133.8],aci:0.70}];
const ALET = [['baslik', 'Başlık'], ['kalin', 'Kalın'], ['liste', 'Liste'], ['yapilacak', 'Yapılacak'], ['gorsel', 'Görsel'], ['soru', 'Soru']];
const ORTA = [182, 346, 517, 682], ADIM = 1008;
const sahne = document.getElementById('sahne'), ustkat = document.getElementById('ustkat'), bildirimKutu = document.getElementById('bildirim');
// Hareketler Windows ayarına değil, uygulamanın kendi ayarına bakar
const az = { get matches() { return localStorage.getItem('nd-hareket') === '0'; } };
const hareketYaz = () => { document.documentElement.dataset.hareket = az.matches ? 'kapali' : 'acik'; };
const bekle = ms => new Promise(r => setTimeout(r, ms));
const YUMUSAK = 'cubic-bezier(.22,.8,.25,1)', DENGE = 'cubic-bezier(.5,.05,.2,1)';
let olcu = 1, acik = null, rafNo = 0, mesgul = false;

function el(t, o = {}, ...ic) {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(o)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...ic.flat().filter(x => x != null && x !== false)); return e;
}
const kutu = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;
const adi = s => s.ad.trim() || (s.ust ? 'Adsız sayfa' : 'Adsız konu');
const guvenli = f => async (...a) => { try { return await f(...a); } catch (e) { console.error(e); bildir(e.message || 'Bir şey ters gitti.'); } };

let olcuY = 0, kaldir = 0, dik = false;
function boyutla() {
  // Tablet dik tutulunca defter ekranın enine göre büyür, alt başlıklar ve zarf altına iner
  dik = DOKUN && innerHeight > innerWidth * 1.08; document.documentElement.toggleAttribute('data-dik', dik); const masa = dik && !!acik;
  olcu = masa ? innerWidth / 1050 : dik ? Math.min(innerWidth / 1180, innerHeight / 900) : Math.min(innerWidth / 1280, innerHeight / 900);
  sahne.style.left = (masa ? -36 * olcu : dik ? (innerWidth - 1180 * olcu) / 2 - 40 * olcu : (innerWidth - 1280 * olcu) / 2) + 'px'; olcuY = masa ? -34 * olcu : (innerHeight - 900 * olcu) / 2;
  document.documentElement.style.setProperty('--olcu', olcu); document.documentElement.style.setProperty('--boy', (innerHeight / olcu + 34) + 'px'); yerlesSahne();
}
const yerlesSahne = () => { sahne.style.transform = `translate(0,${olcuY + kaldir}px) scale(${olcu})`; };
let sonDik = null;
addEventListener('resize', () => { boyutla(); if (DOKUN && sonDik !== dik) { sonDik = dik; if (acik) requestAnimationFrame(() => { if (acik) { say(); postCiz(); } }); } });

// ---------- Tablette ekran klavyesi: yazılan satır klavyenin üstünde kalır, kalem kutusu klavyenin hemen üstüne gelir
const gorunen = window.visualViewport, odakYeri = DOKUN && el('input', { id: 'odak', 'aria-hidden': 'true', tabindex: '-1' }); let kutum = null, klavyeSira = 0;
if (DOKUN) { document.documentElement.dataset.dokun = '1'; document.body.append(odakYeri); }
// iPad klavyeyi yalnız dokunuşun içinde açar; yazı alanı hazır olana kadar odak burada bekler
const klavyeAc = () => { if (DOKUN) odakYeri.focus({ preventScroll: true }); };
function klavye() {
  klavyeSira = 0; if (!DOKUN || !gorunen || gorunen.scale > 1.02) return; const h = gorunen.height, t = gorunen.offsetTop, k = document.documentElement.style; k.setProperty('--vh', h + 'px'); k.setProperty('--vt', t + 'px');
  const e = document.activeElement, acikK = innerHeight - h > 120 && acik?.m.contains(e), kutuAlt = acikK && acik.m.querySelector('.alet')?.getBoundingClientRect().bottom - kaldir, arac = acikK && e === acik.akis && !(kutuAlt <= t + h); // masadaki kalem kutusu klavyenin üstünde görünüyorsa ikincisi gelmez
  if (arac && !kutum?.isConnected) ustkat.append(kutum = el('div', { class: 'kutum', role: 'toolbar', 'aria-label': 'Yazı araçları' }, ALET.map(([k, t]) => el('button', { 'data-k': k, tabindex: '-1', onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(), onclick: guvenli(() => alet[k]()) }, el('span', {}, t))))); else if (!arac) kutum?.remove();
  let y = 0;
  if (acikK) {
    let q; if (e === acik.akis && secim()) { const r = getSelection().getRangeAt(0); q = r.getClientRects()[0]; if (!q) { let n = r.startContainer; if (n.nodeType === 1 && n.childNodes[r.startOffset]?.nodeType === 1) n = n.childNodes[r.startOffset]; q = (n.nodeType === 1 ? n : n.parentElement).getClientRects()[0]; } } q ??= e.getBoundingClientRect();
    const ust = q.top - kaldir, alt = Math.min(q.bottom, q.top + 60) - kaldir, a = t + 46, b = t + h - (arac ? 96 : 0) - 34; y = kaldir; if (alt + y > b) y = b - alt; if (ust + y < a) y = a - ust; y = Math.min(y, Math.max(0, t));
  }
  if (Math.abs(y - kaldir) > .5) { kaldir = y; yerlesSahne(); }
}
const tabletOda = () => { if (!DOKUN) return; const k = document.documentElement.style; k.setProperty('--masa-alt', `url(${odaResmi('masa-alt')})`); k.setProperty('--zarf', `url(img/tel-zarf${tema() === 'gunduz' ? '-gunduz' : ''}.webp)`); };
const klavyeBak = () => { if (DOKUN) klavyeSira ||= requestAnimationFrame(klavye); };
gorunen?.addEventListener('resize', klavyeBak); gorunen?.addEventListener('scroll', klavyeBak); for (const o of ['focusin', 'focusout']) addEventListener(o, () => { klavyeBak(); if (DOKUN) setTimeout(klavyeBak, 60); }); if (DOKUN) setTimeout(klavye); document.addEventListener('selectionchange', klavyeBak);
const CIHAZ = DOKUN ? 'cihazda' : 'bilgisayarda';
// Parmakla yana çekme: rafta sonraki raf, defterde sonraki yaprak
function cekme(e, is) {
  let b = null; e.addEventListener('pointerdown', x => { b = x.pointerType === 'mouse' || x.target.closest('figure,textarea,.im') ? null : { x: x.clientX, y: x.clientY, z: Date.now(), id: x.pointerId }; });
  const bitir = x => { const o = b; b = null; if (!o || x.pointerId !== o.id || tutulan.var || Date.now() - o.z > 600) return; const dx = x.clientX - o.x, dy = x.clientY - o.y; if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2 || (acik && secim() && !getSelection().isCollapsed)) return; yutTik(); is(dx < 0 ? 1 : -1); };
  e.addEventListener('pointerup', bitir); e.addEventListener('pointercancel', () => { b = null; });
}

let bildirimSaat;
function bildir(yazi, dugme, is, sure = 7000) {
  clearTimeout(bildirimSaat);
  bildirimKutu.replaceChildren(el('span', {}, yazi), dugme ? el('button', { onclick: guvenli(async () => { bildirimKutu.replaceChildren(); await is(); }) }, dugme) : '');
  if (sure) bildirimSaat = setTimeout(() => bildirimKutu.replaceChildren(), sure);
}
function panel(ad, ...ic) { // çerçeve (kâğıt, kutu, zarf) yerinde durur, yalnız .govde kayar
  const alt = ic.at(-1)?.classList?.contains('dugmeler') && ic.pop();
  const p = el('dialog', { class: 'panel', 'aria-label': ad }, el('h2', {}, ad, el('button', { class: 'kapat', 'aria-label': 'Kapat', onclick: () => p.close() }, '×')), el('div', { class: 'govde' }, ...ic), alt);
  p.addEventListener('close', () => { p.inert = true; setTimeout(() => p.remove(), az.matches ? 0 : 260); });
  p.addEventListener('pointerdown', e => { if (e.target === p) { const r = p.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { yutTik(); p.close(); } } });
  document.body.append(p); p.showModal(); return p;
}
function menu(x, y, maddeler) {
  document.querySelector('.menu')?.remove();
  const m = el('div', { class: 'menu', role: 'menu' }, maddeler.map(([t, f, k]) => el('button', { role: 'menuitem', class: k, onclick: () => { kapa(); guvenli(f)(); } }, t)));
  const kapa = () => { m.remove(); removeEventListener('pointerdown', dis, true); removeEventListener('keydown', tus, true); };
  const dis = e => { if (!m.contains(e.target)) { if (DOKUN) yutTik(); kapa(); } };
  const tus = e => { const b = [...m.children], i = b.indexOf(document.activeElement); if (e.key === 'Escape') kapa(); else if (e.key === 'ArrowDown') b[(i + 1) % b.length].focus(); else if (e.key === 'ArrowUp') b[(i - 1 + b.length) % b.length].focus(); else return; e.preventDefault(); e.stopPropagation(); };
  ustkat.append(m); m.style.left = Math.min(x, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 8) + 'px';
  addEventListener('pointerdown', dis, true); addEventListener('keydown', tus, true); if (!DOKUN) m.firstChild.focus();
}

// ---------- Kapaklar
function kapagi(s) { for (let x = s, n = 0; x && n < 99; x = d.sayfalar.get(x.ust), n++) if (x.kapak) return x.kapak; return { c: 'isik' }; }
async function kapakAdresi(k) { return k.g ? await d.gorsel(k.g) : k.c === 'yok' ? '' : KAPAK.some(x => x[0] === k.c) ? `kapak/${k.c}.webp` : 'kapak/isik.webp'; }
const resim = (k, o = {}) => { const i = el('img', { alt: '', draggable: 'false', ...o }); kapakAdresi(k).then(a => { if (a) i.src = a; else i.hidden = true; }); return i; };
const enAz = (secenek, say) => secenek.reduce((a, b) => say(b) < say(a) ? b : a);

function kapakSec(id) {
  const s = d.sayfalar.get(id), simdiki = kapagi(s);
  const sec = guvenli(async k => { await d.guncelle(id, { kapak: k }); p.close(); acik?.id === id ? kapakCiz(true) : acik ? 0 : rafCiz(); });
  const dosya = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: guvenli(async () => dosya.files[0] && sec({ g: await d.gorselEkle(dosya.files[0]) })) });
  const p = panel('Kapağı değiştir', el('div', { class: 'kapaklar' },
    KAPAK.map(([c, t]) => el('button', { 'aria-label': t, title: t, 'aria-pressed': String(simdiki.c === c), onclick: () => sec({ c }) }, el('img', { src: `kapak/${c}.webp`, alt: '' }))),
    simdiki.g && el('button', { 'aria-label': 'Kendi görselin', 'aria-pressed': 'true', onclick: () => p.close() }, resim(simdiki)),
    el('button', { onclick: () => sec({ c: 'yok' }), 'aria-pressed': String(simdiki.c === 'yok') }, 'Kapaksız')),
  el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: () => dosya.click() }, 'Kendi görselimi seç')), dosya);
}

// ---------- Raf
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
function neZaman(t) {
  const a = new Date(t), b = new Date(), gun = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), f = Math.round((gun(b) - gun(a)) / 864e5);
  return f === 0 ? `Bugün ${String(a.getHours()).padStart(2, '0')}.${String(a.getMinutes()).padStart(2, '0')}` : f === 1 ? 'Dün' : `${a.getDate()} ${AY[a.getMonth()]}${a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : ''}`;
}
let suruk = null;
const yerleri = s => new Map([...sahne.querySelectorAll(s)].map(e => [e.dataset.id, [e.offsetLeft, e.offsetTop]]));
function kaydir(eski, s) {
  if (az.matches || !eski.size) return;
  for (const e of sahne.querySelectorAll(s)) { const o = eski.get(e.dataset.id), x = o && o[0] - e.offsetLeft, y = o && o[1] - e.offsetTop; if (x || y) e.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 420, easing: YUMUSAK }); }
}
const soruSayisi = s => { const n = d.agac(s.id).reduce((t, x) => t + bekleyen(x), 0); return n ? el('span', { class: 'sayac', title: `${n} soru cevap bekliyor` }, n > 99 ? '99' : n, el('i', {}, '?')) : null; };
// Gündüz pencereden düşen gölge: yazının altında, eşyanın kendi yerine göre
const gunes = (x, y, ek = '') => el('i', { class: 'gunes', 'aria-hidden': 'true', style: `background-position:${-x - 360}px ${-y - 175}px;${ek}` });
function kitapYap(s, i) {
  const n = s.renk & 7, ote = n < 4 !== i < 4, k = (ote ? KITAPY : KITAP)[n], cilt = `kitap${n}${ote ? 'y' : ''}`, [fx, fy, fw, fh] = k.foto, x = ORTA[i % 4] - k.w / 2, y = (i < 4 ? 450.6 : 786) - k.dip, kp = kapagi(s);
  const fs = kutu(fx, fy, fw, fh) + `transform:rotate(${k.aci}deg)`, at = fy + fh + 6;
  const a = el('a', { class: 'kitap' + (s.renk === 0 ? ' koyu' : ''), href: '#/' + s.id, style: kutu(x, y, k.w, k.h), 'data-id': s.id, title: adi(s), draggable: String(!DOKUN) },
    el('img', { class: 'cilt', 'data-esya': cilt, src: esya(cilt), alt: '', draggable: 'false' }),
    kp.c === 'yok' ? el('span', { class: 'harf', style: fs, 'aria-hidden': 'true' }, [...adi(s)][0].toLocaleUpperCase('tr')) : resim(kp, { class: 'foto', style: fs }),
    gunes(x, y, `mask-image:url(img/${cilt}.webp)`),
    el('span', { class: 'ad' + (adi(s).length > 22 ? ' uzun' : ''), style: `top:${at}px;height:${k.dip - at - 6}px` }, el('span', {}, adi(s))), soruSayisi(s));
  a.onclick = e => { e.preventDefault(); ac(s.id, { kitap: a }); };
  const menuAc = (x, y) => menu(x, y, [['Aç', () => ac(s.id, { kitap: a })], ['Kapağı değiştir', () => kapakSec(s.id)], ['Başka yere taşı', () => tasiPanel(s.id)], ['Sil', () => silSor(s.id), 'kirmizi']]);
  if (DOKUN) { tutma(a, { secici: '.raf .kitap', ustkat, menuAc, yer: (x, y, r) => x < r.left + r.width / 2 ? 'once' : 'sonra', birak: guvenli(async (h, y) => { const k = d.altlar(null).filter(z => z.id !== s.id); await d.tasi(s.id, null, k.findIndex(z => z.id === h.dataset.id) + (y === 'sonra' ? 1 : 0)); rafCiz(); }) }); return a; }
  a.oncontextmenu = e => { e.preventDefault(); menuAc(e.clientX, e.clientY); };
  a.ondragstart = e => { suruk = s.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-nd', s.id); a.classList.add('suruk'); };
  a.ondragend = () => { suruk = null; a.classList.remove('suruk'); };
  const yer = e => (e.clientX - a.getBoundingClientRect().left) / a.getBoundingClientRect().width < .5 ? 'once' : 'sonra';
  a.ondragover = e => { if (!suruk || suruk === s.id) return; e.preventDefault(); a.classList.remove('once', 'sonra', 'icine'); a.classList.add(panoda(suruk) ? 'icine' : yer(e)); };
  a.ondragleave = () => a.classList.remove('once', 'sonra', 'icine');
  a.ondrop = guvenli(async e => { if (!suruk) return; e.preventDefault(); if (panoda(suruk)) return deftereKoy(suruk, s.id); const y = yer(e), id = suruk, k = d.altlar(null).filter(z => z.id !== id); await d.tasi(id, null, k.findIndex(z => z.id === s.id) + (y === 'sonra' ? 1 : 0)); rafCiz(); });
  return a;
}
function rafCiz() {
  const eskiYer = yerleri('.raf .kitap');
  const konu = d.altlar(null), son = Math.max(1, Math.ceil(konu.length / 8)); rafNo = Math.min(rafNo, son - 1);
  const cevir = y => { const n = Math.max(0, Math.min(son - 1, rafNo + y)); if (n !== rafNo) { rafNo = n; rafCiz(); } };
  const sonlar = [...d.sayfalar.values()].filter(s => d.canli(s) && !d.bosMu(s)).sort((a, b) => a.acildi < b.acildi ? 1 : -1).slice(0, 3);
  const kitaplar = konu.slice(rafNo * 8, rafNo * 8 + 8).map(kitapYap), ustRaf = el('div', { class: 'ust-raf' }, kitaplar.slice(0, 4)), altRaf = kitaplar.slice(4);
  const r = el('section', { class: 'sayfa raf', 'aria-label': 'Raf' },
    odaKat(el),
    el('div', { class: 'isik', style: kutu(980, 120, 420, 420), 'aria-hidden': 'true' }),
    el('h1', { class: 'gizli' }, 'Not Defterim'),
    el('button', { class: 'nesne', style: kutu(405, 52, 225, 90), 'aria-label': 'Notlarda ara', title: 'Notlarda ara', onclick: araPanel }),
    el('button', { class: 'nesne', style: kutu(632, 58, 126, 82), 'aria-label': 'Yedek', title: 'Yedek', onclick: yedekPanel }),
    el('button', { class: 'nesne', style: kutu(764, 22, 122, 118), 'aria-label': 'Yeni konu', title: 'Yeni konu', onclick: () => { klavyeAc(); guvenli(yeniKonu)(); } }),
    el('nav', { 'aria-label': 'Konularım' }, ustRaf, altRaf),
    !konu.length && el('div', { class: 'bos' }, el('b', {}, 'İlk defterini aç'), 'Yukarıdaki sarı deftere bas, yazmaya başla. Notların yalnız bu ' + CIHAZ + ' durur.'),
    son > 1 && el('div', { class: 'raf-sayi' }, el('button', { 'aria-label': 'Önceki raf', disabled: rafNo === 0, onclick: () => cevir(-1) }, '‹'), `Raf ${rafNo + 1} / ${son}`, el('button', { 'aria-label': 'Sonraki raf', disabled: rafNo === son - 1, onclick: () => cevir(1) }, '›')),
    el('h2', { class: 'baslik-kart' }, 'Son açılanlar'),
    sonlar.map((s, i) => el('a', { class: 'kart', href: '#/' + s.id, title: adi(s), style: `top:${299 + i * 96}px;transform:rotate(${[-1, .8, -.6, 1.1][i]}deg);--igne:${['#d6413f', '#2f78c4', '#e9b32c', '#1f9a90'][i]}`, onclick: e => { e.preventDefault(); ac(s.id); } }, kapagi(s).c !== 'yok' && resim(kapagi(s)), gunes(930, 299 + i * 96), el('b', {}, adi(s)), el('small', {}, neZaman(s.acildi)))),
    panoCiz(), radyoCiz(),
    el('button', { class: 'tabela', title: 'Ayarlar', onclick: ayarlar }, el('img', { 'data-esya': 'tabela', src: esya('tabela'), alt: '', draggable: 'false' }), el('span', {}, 'Ayarlar')),
    kediYap(),
    el('button', { class: 'nesne lamba', style: kutu(1160, 200, 60, 88), 'aria-label': 'Gece ya da gündüz', title: 'Lambanın zincirini çek', onclick: temaDegis }));
  let sonTeker = 0;
  r.addEventListener('wheel', e => { if (Date.now() - sonTeker < 350 || Math.abs(e.deltaY) < 8) return; sonTeker = Date.now(); cevir(Math.sign(e.deltaY)); }, { passive: true });
  cekme(r, cevir); if (dik) boyutla(); sahne.replaceChildren(r); kaydir(eskiYer, '.raf .kitap'); document.title = 'Not Defterim'; return r;
}
function temaDegis() {
  const y = tema() === 'aksam' ? 'gunduz' : 'aksam'; ses.zincirSesi();
  const b = document.querySelector('.lamba'); b?.animate([{ transform: 'none' }, { transform: 'translateY(9px)', offset: .3 }, { transform: 'translateY(-2px)', offset: .7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  localStorage.setItem('nd-tema', y); odaYenile();
}
// Oda, ışık ya da duvar değişince: yeni resim hazır olunca eskisi üstünden yumuşakça silinir
function odaYenile() {
  odaKur(); tabletOda(); const eski = sahne.querySelector('.zemin, .oda'); if (!eski) return;
  const yeni = acik ? el('img', { class: 'zemin', src: odaResmi('masa'), alt: '' }) : odaKat(el);
  eski.before(yeni); if (!acik) esyaYenile();
  Promise.all((yeni.matches('img') ? [yeni] : [...yeni.querySelectorAll('img')]).map(i => i.decode().catch(() => {}))).then(() => { eski.animate([{ opacity: 1 }, { opacity: 0 }], { duration: az.matches ? 1 : 800, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => eski.remove(); });
}
// Kitaplar, radyo ve tabela da yeni ışığa yumuşakça geçer
function esyaYenile() {
  kediIsik();
  for (const i of sahne.querySelectorAll('img[data-esya]')) {
    const y = i.cloneNode(); y.src = esya(i.dataset.esya); if (y.src === i.src) continue;
    y.decode().catch(() => {}).then(() => { if (!i.isConnected) return; i.after(y); y.animate([{ opacity: 0 }, { opacity: 1 }], { duration: az.matches ? 1 : 800, easing: 'ease-in-out' }).onfinish = () => i.remove(); });
  }
}
const ayarlar = () => ayarPaneli({ el, panel, bildir, guvenli, az, hareketYaz, SURUM, odaYenile, rafCiz: () => { if (!acik) rafCiz(); }, kur: kurIstegi && (() => { kurIstegi.prompt(); kurIstegi = null; }),
  yaziYenile: async () => { if (!acik) return rafCiz(); await kaydetSimdi(); yerYaz(); const i = acik.id; await document.fonts.ready; if (acik?.id === i) { masaCiz(i); kapakCiz(true); } } });
// ---------- Mantar pano: hızlı notlar
const panoda = id => d.sayfalar.get(id)?.ust === d.PANO;
const panoNotlari = () => d.altlar(d.PANO).reverse();
const notMetni = s => { const b = new DOMParser().parseFromString(s.govde, 'text/html').body; b.querySelectorAll('br').forEach(e => e.replaceWith('\n')); return [...b.children].map(p => p.textContent.replace(/\n$/, '')).join('\n'); };
function kagitcik(s, o = {}) {
  const a = el('button', { class: `kagitcik r${s.renk & 3}`, 'data-id': s.id, title: 'Aç ya da bir deftere sürükle', draggable: String(!DOKUN), onclick: () => hizliNot(s.id), ...o }, el('span', {}, duz(s.govde).slice(0, 160)));
  if (DOKUN) { tutma(a, { secici: '.raf .kitap', ustkat, menuAc: (x, y) => menu(x, y, [['Aç', () => hizliNot(s.id)], ['Deftere koy', () => koyPanel(s.id)], ['Sil', () => panodanSil(s.id), 'kirmizi']]), yer: () => 'icine', birak: guvenli(h => deftereKoy(s.id, h.dataset.id)) }); return a; }
  a.ondragstart = e => { suruk = s.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-nd', s.id); a.classList.add('suruk'); }; a.ondragend = () => { suruk = null; a.classList.remove('suruk'); }; return a;
}
function panoCiz() {
  const l = panoNotlari(), yer = i => `left:${930 + (i % 2) * 123}px;top:${591 + (i >> 1) * 88}px;`, egim = i => `transform:rotate(${[0, 1.6, -1.8, 1.1][i]}deg)`, tasan = l.length > 3;
  return [el('button', { class: 'kagitcik yeni', style: yer(0), title: 'Panoya hızlı not iliştir', onclick: () => hizliNot() }, el('b', {}, '+'), el('span', {}, 'Hızlı not')),
    ...l.slice(0, tasan ? 2 : 3).map((s, i) => kagitcik(s, { style: yer(i + 1) + egim(i + 1) })), tasan && el('button', { class: 'kagitcik daha', style: yer(3) + egim(3), onclick: panoPanel }, el('span', {}, `${l.length - 2} not daha`))];
}
function panoPanel() {
  const p = panel('Panodaki notlar', el('ul', { class: 'sonuc' }, panoNotlari().map(s => el('li', {}, el('button', { onclick: () => { p.close(); hizliNot(s.id); } }, el('b', {}, s.ad), el('small', {}, neZaman(s.degisti)))))));
}
function hizliNot(id = null) {
  const s0 = id && d.sayfalar.get(id), renk = s0 ? s0.renk & 3 : enAz([0, 1, 2, 3], r => panoNotlari().filter(s => (s.renk & 3) === r).length), g = el('textarea', { placeholder: 'Aklına geleni yaz, sonra bir deftere koyarsın', 'aria-label': 'Hızlı not', autofocus: true, maxlength: 20000 }); g.value = s0 ? notMetni(s0) : '';
  let son = g.value, saat = null, sira = Promise.resolve(), bitti = false;
  const yaz = () => { clearTimeout(saat); saat = null; const t = g.value.replace(/\s+$/, ''); if (bitti || t === (son ?? '').replace(/\s+$/, '')) return sira; son = t; return sira = sira.catch(() => {}).then(async () => { // yazarken de kaydeder
    if (!t.trim()) return; const v = { ad: t.trim().split('\n')[0].slice(0, 80), govde: duzMetinden(t.replace(/^\s*\n/, '')) }; if (id) await d.guncelle(id, v); else id = (await d.yeni(d.PANO, { renk, ...v })).id; }); };
  const hata = e => { console.error(e); bildir('Hızlı not diske kaydedilemedi. Pencereyi kapatma, yeniden dene.', null, null, 0); son = null; };
  g.oninput = () => { saat ??= setTimeout(() => yaz().catch(hata), 350); }; const cik = () => { if (son !== null) yaz(); }; addEventListener('pagehide', cik);
  const p = panel('Hızlı not', g, el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: () => p.close() }, s0 ? 'Tamam' : 'Panoya iliştir'),
    el('button', { class: 'dug', onclick: guvenli(async () => { await yaz(); if (!id || !g.value.trim()) return g.focus(); bitti = true; p.close(); koyPanel(id); }) }, 'Deftere koy'), s0 && el('button', { class: 'dug', onclick: guvenli(() => { bitti = true; p.close(); return panodanSil(id); }) }, 'Sil')));
  p.classList.add('hizli', 'r' + renk); g.setSelectionRange(g.value.length, g.value.length);
  p.addEventListener('close', () => { removeEventListener('pagehide', cik); const bos = !g.value.trim(); yaz().then(async () => { if (bitti) return; if (bos && id) return panodanSil(id); if (!acik) { rafCiz(); if (!s0 && id) { ses.patiSesi(); const k = sahne.querySelector(`.kagitcik[data-id="${id}"]`); if (k && !az.matches) k.animate([{ opacity: 0, translate: '0 -40px', scale: 1.3 }, { opacity: 1, translate: '0 0', scale: 1 }], { duration: 380, easing: YUMUSAK }); } } }).catch(hata); });
}
async function panodanSil(id) { await d.sil(id); if (!acik) rafCiz(); bildir('Hızlı not silindi.', 'Geri al', async () => { await d.geriAl(id); if (!acik) rafCiz(); }, 12000); }
function koyPanel(id) {
  const sec = el('select', { 'aria-label': 'Hangi sayfaya' }), son = [...d.sayfalar.values()].filter(s => d.canli(s)).sort((a, b) => a.acildi < b.acildi ? 1 : -1)[0]; if (!son) return bildir('Önce bir defter aç. Not panoda duruyor.');
  const gez = (u, n) => d.altlar(u).forEach(x => { sec.append(el('option', { value: x.id, selected: x.id === son.id }, '\u2003'.repeat(n) + adi(x))); gez(x.id, n + 1); }); gez(null, 0);
  const p = panel('Deftere koy', el('p', {}, 'Not, seçtiğin sayfanın sonuna eklenir ve panodan kalkar.'), sec, el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: guvenli(async () => { p.close(); await deftereKoy(id, sec.value); }) }, 'Koy'), el('button', { class: 'dug', onclick: () => p.close() }, 'Panoda kalsın'))); p.addEventListener('close', () => !acik && rafCiz());
}
async function deftereKoy(id, sayfa) {
  suruk = null; const geri = await d.panodanKoy(id, sayfa); ses.sayfaSesi(); if (!acik) rafCiz();
  bildir(`Not “${adi(d.sayfalar.get(sayfa))}” sayfasının sonuna eklendi.`, 'Geri al', async () => { if (!await geri()) return bildir('O sayfa bu arada değiştiği için geri alınamadı. Not sayfada duruyor.'); if (!acik) rafCiz(); }, 12000);
}

// ---------- Radyo: oda sesi
const ODA = [[null, 'Kapalı'], ['somine', 'Şömine'], ['somine-yagmur', 'Şömine ve yağmur'], ['yagmur', 'Evden yağmur']];
function radyoCiz() {
  const c = ses.odaCalan(); return [el('button', { class: 'radyo' + (c ? ' calar' : ''), 'aria-label': 'Oda sesi', title: c ? `Oda sesi: ${ODA.find(o => o[0] === c)[1]}` : 'Oda sesi', onclick: odaPanel }, el('img', { 'data-esya': 'radyo', src: esya('radyo'), alt: '', draggable: 'false' })), c && el('span', { class: 'nota', 'aria-hidden': 'true' }, '♪'), c && el('span', { class: 'nota', 'aria-hidden': 'true' }, '♫')];
}
function odaPanel() {
  const g = el('input', { type: 'range', min: 0, max: 100, value: Math.round(ses.odaGuc() * 100), 'aria-label': 'Oda sesinin yüksekliği', oninput: () => ses.odaGucYap(g.value / 100) });
  const b = ODA.map(([k, t]) => el('button', { class: 'dug', 'aria-pressed': String(ses.odaCalan() === k), onclick: guvenli(async () => { b.forEach((x, i) => x.setAttribute('aria-pressed', String(ODA[i][0] === k))); try { await ses.odaSesi(k); } finally { b.forEach((x, i) => x.setAttribute('aria-pressed', String(ODA[i][0] === ses.odaCalan()))); if (!acik) rafCiz(); } }) }, t));
  const p = panel('Oda sesi', el('div', { class: 'oda-sec' }, b), el('label', { class: 'oda-guc' }, 'Yükseklik', g), el('p', { style: 'margin:14px 0 0;font-size:14px;color:var(--soluk)' }, 'Deftere geçince de çalmaya devam eder. Uygulamayı kapatınca susar, açılışta hep sessiz başlar.')); p.classList.add('kutu', 'radyolu');
}
async function yeniKonu() {
  const k = d.altlar(null), renk = enAz([0, 1, 2, 3, 4, 5, 6, 7], r => k.filter(s => s.renk === r).length), c = enAz(KAPAK.map(x => x[0]), c => k.filter(s => s.kapak?.c === c).length);
  const s = await d.yeni(null, { renk, kapak: { c } }); await ac(s.id);
}

// ---------- Kedi
// Kuyruk 16 ara kareden, yüz ayrı bir katmandan çizilir; kareler birbirine karışarak geçer, sıçrama olmaz
const KUYRUK = 16, yumusat = f => (1 - Math.cos(Math.PI * f)) / 2;
const kediKare = {}, KEDI = [...Array(KUYRUK).keys()].map(n => 'k' + String(n).padStart(2, '0')), YUZ = ['s', 'h', 'l', 'r', 'w'];
let kediNo = 0, kediAd = '', kediCiz = null;
const kediResim = (n, a = kediAd) => kediKare[a + n] ??= Object.assign(new Image(), { src: a.replace('*', n) });
const kediHazir = a => Promise.all([...KEDI, ...YUZ].map(n => kediResim(n, a).decode())).catch(console.error);
async function kediIsik() { const a = esya('kedi-*'); await kediHazir(a); if (a === esya('kedi-*')) { kediAd = a; kediCiz?.(); } }
function kediYap() {
  const t = el('canvas', { width: 384, height: 588, 'aria-hidden': 'true' }), x = t.getContext('2d'), no = ++kediNo; kediAd = esya('kedi-*');
  const b = el('button', { class: 'kedi', 'aria-label': 'Kedi', title: 'Kediyi sev' }, t);
  const yuzTuval = Object.assign(document.createElement('canvas'), { width: 384, height: 588 }), yx = yuzTuval.getContext('2d'); x.scale(1.2, 1.2); yx.scale(1.2, 1.2);
  let u = 0, yuz = null, guc = 0, kuyrukIs = false, yuzIs = 0;
  const ciz = () => {
    const i = Math.min(KUYRUK - 1, Math.floor(u)), f = u - i; x.clearRect(0, 0, 320, 490); x.globalAlpha = 1; x.drawImage(kediResim(KEDI[i]), 0, 0, 320, 490); if (f > .01 && KEDI[i + 1]) { x.globalAlpha = f; x.drawImage(kediResim(KEDI[i + 1]), 0, 0, 320, 490); }
    if (yuz && guc > .01) { // yüzün kenarı yumuşak maskeli
      yx.globalCompositeOperation = 'source-over'; yx.clearRect(0, 0, 320, 490); yx.drawImage(kediResim(yuz), 0, 0, 320, 490); yx.globalCompositeOperation = 'destination-in';
      const m = yx.createRadialGradient(172, 200, 50, 172, 200, 88); m.addColorStop(0, '#000'); m.addColorStop(1, '#0000'); yx.fillStyle = m; yx.fillRect(0, 0, 320, 490); x.globalAlpha = guc; x.drawImage(yuzTuval, 0, 0, 320, 490);
    }
  };
  const canli = () => no === kediNo && (b.isConnected || !b.dataset.cizildi);
  const sur = (ms, f) => new Promise(bitti => { const bas = performance.now(); const adim = z => { if (!canli()) return bitti(false); const k = Math.min(1, Math.max(0, (z - bas) / ms)); f(yumusat(k)); ciz(); k < 1 ? requestAnimationFrame(adim) : bitti(true); }; requestAnimationFrame(adim); });
  const kuyrukGit = (h, ms) => { const o = u; return sur(ms, f => { u = o + (h - o) * f; }); };
  const yuzGit = async (n, ac, kal, kapa) => { const is = ++yuzIs; yuz = n; const o = guc; await sur(ac, f => { if (is === yuzIs) guc = o + (1 - o) * f; }); await bekle(kal); if (is !== yuzIs) return; await sur(kapa, f => { if (is === yuzIs) guc = 1 - f; }); };
  kediCiz = () => { if (canli()) ciz(); };
  kediHazir(kediAd).then(() => { ciz(); b.dataset.cizildi = '1'; if (!az.matches) yasa(); });
  function yasa() {
    const dongu = async (enaz, encok, f) => { while (canli()) { await bekle(enaz + Math.random() * (encok - enaz)); if (!canli()) return; if (!document.hidden) await f(); } };
    dongu(2400, 5600, async () => { if (guc) return; await yuzGit('s', 70, 60, 110); if (Math.random() < .25 && !guc) await yuzGit('s', 70, 50, 110); });
    dongu(1400, 4200, async () => { if (kuyrukIs) return; kuyrukIs = true; const e = KUYRUK - 1, r = Math.random(); await kuyrukGit(e * (.65 + r * .35), 1000); await kuyrukGit(e * .3, 760); if (r > .4) { await kuyrukGit(e * .75, 700); } await kuyrukGit(0, 1100); kuyrukIs = false; });
    dongu(6000, 12000, async () => { if (!guc) await yuzGit(Math.random() < .5 ? 'l' : 'r', 220, 1100, 260); });
  }
  b.onclick = async () => {
    ses.mirilti(); b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop');
    const k = el('span', { class: 'kalp', 'aria-hidden': 'true' }, '♥'); b.append(k); setTimeout(() => k.remove(), 1500);
    await yuzGit('h', 140, 1900, 320);
  };
  return b;
}

// ---------- Defter
const yerler = () => { try { return JSON.parse(localStorage.getItem('nd-yer')) || {}; } catch { return {}; } };
function yerYaz() { if (!acik) return; const y = yerler(); y[acik.id] = { p: acik.p, c: imlecSira() ?? y[acik.id]?.c ?? null }; localStorage.setItem('nd-yer', JSON.stringify(y)); }

async function ac(id, { kitap, yon, gecmis = true } = {}) {
  if (mesgul || !d.canli(d.sayfalar.get(id))) return; mesgul = true;
  try {
    soru.kapat(); const onceki = acik; if (acik) { await kaydetSimdi(); yerYaz(); await bosuAt(acik.id, id); }
    if (gecmis) history.pushState({ id }, '', '#/' + id);
    d.acildi(id).catch(console.error);
    if (onceki) { ses.sayfaSesi(.05); await cevir(yon ?? 1, () => masaCiz(id)); }
    else {
      await masaHazir(); const raf = sahne.querySelector('.raf'), u = !az.matches && kitap?.isConnected && kitapUcur(kitap); masaCiz(id); ses.acilisSesi();
      if (raf && !az.matches && !dik) {
        const m = acik.m; sahne.prepend(raf); raf.inert = true; if (u) sahne.append(u.e);
        m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 340, delay: u ? 170 : 0, easing: 'ease-in-out', fill: 'backwards' }).onfinish = () => raf.remove();
        if (u) { const a = acik; yereDon(); u.ac().then(() => u.e.remove()); await bekle(u.sure - 230); if (acik === a) kapakCiz(true); return; }
      }
    }
    kapakCiz(true); yereDon();
  } finally { mesgul = false; }
}
const masaHazir = () => { const i = new Image(); i.src = odaResmi('masa'); return Promise.race([i.decode().catch(() => {}), bekle(400)]); };
// Kitap raftan kalkıp defterin sağ sayfasına konar, kapağı sırtından açılıp sola yatar. Geri dönerken aynı yol tersten.
const SIRT = 561, UST = 150, YAPRAKW = 505, YAPRAKH = 541;
function kitapUcur(k) {
  const x = k.offsetLeft, y = k.offsetTop, w = k.offsetWidth, h = k.offsetHeight, e = el('div', { class: 'ucan', 'aria-hidden': 'true' }), c = k.cloneNode(true); c.style.left = c.style.top = 0; c.removeAttribute('href'); c.style.visibility = '';
  const f1 = k.querySelector('.foto'), f2 = c.querySelector('.foto'); if (f1 && !f1.getAttribute('src')) f1.addEventListener('load', () => { f2.src = f1.src; }, { once: true });
  const don = el('div', { class: 'ucan-kapak' }, el('div', { class: 'ucan-on' }, c), el('div', { class: 'ucan-ic' })), g = el('div', { class: 'ucan-kitap', style: kutu(0, 0, w, h) }, don); e.append(g); k.style.visibility = 'hidden';
  const raf = `translate(${x}px,${y}px) scale(1)`, orta = `translate(${(x + SIRT) / 2 - 20}px,${Math.min(y, UST) - 26}px) scale(${1 + (YAPRAKW / w - 1) * .45},${1 + (YAPRAKH / h - 1) * .45})`, masa = `translate(${SIRT}px,${UST}px) scale(${YAPRAKW / w},${YAPRAKH / h})`, sure = 860;
  const oynat = (o, kare, sec) => o.animate(kare, { fill: 'both', ...sec }).finished.catch(() => {});
  return { e, sure,
    ac: () => Promise.all([oynat(g, [{ transform: raf, easing: 'cubic-bezier(.45,0,.75,.75)' }, { transform: orta, offset: .42, easing: 'cubic-bezier(.25,.35,.3,1)' }, { transform: masa }], { duration: 470 }),
      oynat(don, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], { duration: 500, delay: 360, easing: DENGE }), oynat(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, delay: sure - 130, easing: 'ease-in' })]),
    kapa: () => Promise.all([oynat(don, [{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], { duration: 400, easing: DENGE }), oynat(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 90 }),
      oynat(g, [{ transform: masa, easing: 'cubic-bezier(.45,0,.75,.75)' }, { transform: orta, offset: .55, easing: 'cubic-bezier(.25,.35,.3,1)' }, { transform: raf }], { duration: 480, delay: 260 })]) };
}
async function rafaDon(gecmis = true) {
  if (mesgul) return; mesgul = true;
  try {
    soru.kapat(); const kok = acik && d.yol(acik.id)[0]?.id; if (acik) { await kaydetSimdi(); yerYaz(); await bosuAt(acik.id); }
    if (gecmis) history.pushState({}, '', location.pathname);
    const m = sahne.querySelector('.masa'); acik = null; rafCiz();
    if (m && !az.matches && !dik) {
      m.inert = true; sahne.append(m); const k = kok && sahne.querySelector(`.kitap[data-id="${kok}"]`), u = k && kitapUcur(k); if (u) { sahne.append(u.e); u.kapa().then(() => { k.style.visibility = ''; u.e.remove(); }); }
      m.querySelector('.kapak').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 340, delay: u ? 200 : 0, easing: 'ease-in-out', fill: 'both' }).onfinish = () => m.remove();
    }
  } finally { mesgul = false; }
}
// Hiç yazılmadan bırakılan boş sayfa rafta kalmaz
async function bosuAt(id, hedef) { const s = d.sayfalar.get(id); if (s && d.bosMu(s) && !(hedef && d.yol(hedef).some(x => x.id === id))) await d.sil(id); }
const yukari = () => { const s = acik && d.sayfalar.get(acik.id); return s?.ust ? ac(s.ust, { yon: -1 }) : rafaDon(); };

function masaCiz(id) {
  const s = d.sayfalar.get(id), y = d.yol(id);
  acik = { id, p: 0, toplam: 1, kirli: false };
  const ad = el('textarea', { class: 'ad-yaz', rows: 1, placeholder: s.ust ? 'Alt başlığın adı' : 'Konunun adı', 'aria-label': 'Başlık', spellcheck: 'false', maxlength: 160 }); ad.value = s.ad;
  const akis = el('div', { class: 'akis', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Not', spellcheck: 'true', lang: 'tr' });
  akis.innerHTML = temizle(s.govde) || '<p><br></p>';
  const kisa = y.length > 3 ? [y[0], null, ...y.slice(-2)] : y;
  const cetvel = el('nav', { class: 'cetvel', 'aria-label': 'Yol' }, birak(el('a', { href: '#', onclick: e => { e.preventDefault(); rafaDon(); } }, 'Konularım'), null),
    kisa.flatMap(x => [el('i', { 'aria-hidden': 'true' }, '›'), !x ? el('span', { title: y.map(adi).join(' › ') }, '…') : x.id === id ? el('span', { 'aria-current': 'page', class: 'simdi' }, adi(x)) : birak(el('a', { href: '#/' + x.id, title: adi(x), onclick: e => { e.preventDefault(); ac(x.id, { yon: -1 }); } }, adi(x)), x.id)]));
  const m = el('section', { class: 'sayfa masa', 'aria-label': 'Defter' },
    el('img', { class: 'zemin', src: odaResmi('masa'), alt: '' }), cetvel,
    el('button', { class: 'secenek', 'aria-label': 'Sayfa seçenekleri', title: 'Sayfa seçenekleri', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom + 6, [['Başka yere taşı', () => tasiPanel(id)], ['Ayarlar', ayarlar], ['Bu sayfayı sil', () => silSor(id), 'kirmizi']]); } }, '⋯'),
    el('div', { class: 'kapak' }),
    el('div', { class: 'kagit' }, el('div', { class: 'ic' }, ad, akis)),
    el('button', { class: 'etiket', onclick: () => kapakSec(id) }, 'Kapağı değiştir'),
    el('button', { class: 'kose sol', 'aria-label': 'Önceki sayfalar', onclick: () => sayfaCevir(-1) }, '‹'), el('span', { class: 'no', style: 'left:283px' }), el('span', { class: 'no', style: 'left:787px' }),
    el('button', { class: 'kose sag', 'aria-label': 'Sonraki sayfalar', onclick: () => sayfaCevir(1) }, '›'),
    el('nav', { class: 'postlar', 'aria-label': 'Alt başlıklar' }),
    el('button', { class: 'blok', onclick: () => { klavyeAc(); guvenli(async () => { await kaydetSimdi(); const k = await d.yeni(id, { renk: d.altlar(id).length % 6 }); await ac(k.id); })(); } }, '+  Alt başlık'),
    el('button', { class: 'zarf', onclick: guvenli(claudePanel) }, 'Claude’a götür'),
    ALET.map(([k, t], i) => el('button', { class: 'alet', 'data-k': k, style: `left:${56 + i * 167.5}px`, 'aria-pressed': k === 'gorsel' || k === 'soru' ? null : 'false', onpointerdown: e => e.preventDefault(), onclick: guvenli(() => alet[k]()) }, el('span', {}, t))),
    el('span', { class: 'kayit', role: 'status' }, 'Kaydedildi'),
    el('button', { class: 'pati', 'aria-label': 'Kedinin patisi', title: 'Beşlik çak', onclick: e => { const p = e.currentTarget; ses.patiSesi(); p.classList.add('kac'); setTimeout(() => p.classList.remove('kac'), 900); } }, el('img', { src: 'img/paw.webp', alt: '' })));
  const b = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); b.setAttribute('viewBox', '0 0 90 125'); b.setAttribute('class', 'buhar'); b.setAttribute('aria-hidden', 'true');
  b.innerHTML = '<path d="M30 105C12 80 48 66 30 42S42 14 34 2"/><path d="M48 108C66 84 32 68 50 44S38 18 48 4"/><path d="M64 104C50 82 80 66 64 44S72 18 62 6"/>'; m.querySelector('.postlar').before(b);
  Object.assign(acik, { m, ad, akis, ic: m.querySelector('.ic'), kagit: m.querySelector('.kagit') });
  if (dik) boyutla(); sahne.replaceChildren(m); document.title = adi(s) + ' · Not Defterim'; cekme(acik.kagit, sayfaCevir);
  acik.git = n => { const y = Math.sign(n - acik.p); if (!y || acik.donuyor) return; acik.toplam = Math.max(acik.toplam, n + 1); acik.p = n - y; sayfaYaz(); sayfaCevir(y); };
  editorKur(); soru.kur(); postCiz(); kapakCiz(false); gorselleriDoldur();
}
function kapakCiz(goster) {
  if (!acik) return; const s = d.sayfalar.get(acik.id), k = kapagi(s), yok = k.c === 'yok', kap = acik.m.querySelector('.kapak'), et = acik.m.querySelector('.etiket');
  acik.kapakli = !yok; et.classList.toggle('yukari', yok); et.hidden = kap.hidden = acik.p > 0; if (yok) kap.replaceChildren();
  else if (goster) {
    const lamba = k.c === 'isik', r = !lamba && el('span', { class: 'resim' }, resim(k));
    kap.replaceChildren(el('div', { class: 'arka' }, el('img', { src: lamba ? 'img/archL.webp' : 'img/arch.webp', alt: '' }), r), el('div', { class: 'on' }, el('img', { src: 'img/fg.webp', alt: '' })));
    kap.classList.remove('ac'); void kap.offsetWidth; kap.classList.add('ac');
  } else kap.replaceChildren();
  yerlestir();
}
function yerlestir() {
  const t = acik.kapakli ? 146 : 18; acik.ad.style.top = t + 'px'; if (!CSS.supports('field-sizing', 'content')) { acik.ad.style.height = 0; acik.ad.style.height = acik.ad.scrollHeight + 'px'; }
  acik.akis.style.setProperty('--pay', t + acik.ad.offsetHeight + 'px'); say();
}
// Yazı iki sayfayı doldurunca yeni yaprak açılır
function say() {
  const r = document.createRange(); r.selectNodeContents(acik.akis); const x = (Math.max(...[...acik.akis.children].flatMap(e => [...e.getClientRects()].map(q => q.right)), 0) - acik.akis.getBoundingClientRect().left) / olcu;
  acik.toplam = Math.max(1, Math.floor((x - 5) / ADIM) + 1); if (acik.p >= acik.toplam) { acik.p = acik.toplam - 1; sayfaYaz(); } koseler();
}
function koseler() {
  const [a, b] = acik.m.querySelectorAll('.no'), cok = acik.toplam > 1; acik.m.querySelector('.kose.sol').disabled = acik.p === 0; acik.m.querySelector('.kose.sag').disabled = acik.p >= acik.toplam - 1;
  a.textContent = cok ? acik.p * 2 + 1 : ''; b.textContent = cok ? acik.p * 2 + 2 : '';
}
function sayfaYaz() { acik.ic.style.transform = `translateX(${-acik.p * ADIM}px)`; acik.m.querySelector('.etiket').hidden = acik.m.querySelector('.kapak').hidden = acik.p > 0; koseler(); }
async function sayfaCevir(yon, imlec) {
  if (acik.donuyor) { acik.sira = yon; return; } // sayfa dönerken basılan tuş boşa gitmesin
  const n = acik.p + yon; if (n < 0 || n >= acik.toplam) return; soru.kapat(); const a = acik; a.donuyor = true; ses.sayfaSesi(.05);
  await cevir(yon, () => { a.p = n; sayfaYaz(); }); a.donuyor = false; if (acik !== a) return; const { imlecBak, sira } = a; a.imlecBak = false; a.sira = 0; if (n === 0) kapakCiz(true); yerYaz(); if (imlecBak) imleciGoster(); else if (sira) sayfaCevir(sira);
}
async function cevir(yon, uygula) {
  const zemin = `url(${odaResmi('masa')})`, SOL = 56, SAG = 561;
  const anlik = () => { const k = acik.kagit.cloneNode(true); k.querySelector('.ad-yaz').value = acik.ad.value; k.querySelectorAll('[contenteditable]').forEach(e => e.removeAttribute('contenteditable')); k.setAttribute('inert', ''); return k; };
  if (az.matches) return uygula();
  const yarim = (c, x, sinif) => { c.style.left = 96 - x + 'px'; c.style.top = '38px'; const e = el('div', { class: sinif, style: `background-image:${zemin};background-position:${-(x + 360)}px -325px` }, c); return e; };
  const kapak = acik.m.querySelector('.kapak:not([hidden])'), kat = kapak?.firstChild && kapak.cloneNode(true); // kabartma kapak sayfa dönerken katlanıp yatar
  const eski = anlik(), eski2 = anlik(); uygula(); const yeni = anlik(), ileri = yon > 0, y0 = ileri ? 1 : -1;
  const golge = () => el('i', { class: 'golge' + (ileri ? '' : ' ters') });
  const on = yarim(eski, ileri ? SAG : SOL, 'yuz'), arka = yarim(yeni, ileri ? SOL : SAG, 'yuz'); arka.style.transform = 'rotateY(180deg)'; const g1 = golge(), g2 = golge(); on.append(g1); arka.append(g2);
  const y = el('div', { class: 'yaprak', style: `left:${ileri ? SAG : SOL}px;transform-origin:${ileri ? 0 : 100}% 50%` }, on, arka), dur = yarim(eski2, ileri ? SOL : SAG, 'duran'); dur.style.left = (ileri ? SOL : SAG) + 'px';
  const yer1 = el('i', { class: 'dusen', style: `left:${ileri ? SAG : SOL}px` }), yer2 = el('i', { class: 'dusen', style: `left:${ileri ? SOL : SAG}px` });
  const c = el('div', { class: 'cevre', 'aria-hidden': 'true' }, dur, yer1, yer2, y); acik.m.append(c);
  if (kat) { kat.classList.remove('ac'); c.before(kat); for (const e of kat.children) e.animate([{ transform: 'perspective(900px)', opacity: 1 }, { transform: 'perspective(900px) rotateX(-70deg)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(() => kat.remove()); }
  // Sayfa kalkarken hafifçe burulur, ışık açısıyla koyulaşıp açılır, altındaki sayfaya gölgesi düşer
  const kare = [0, .25, .5, .75, 1].map(f => ({ transform: `rotateY(${-180 * f * y0}deg) skewY(${(Math.sin(Math.PI * f) * -2.4 * y0).toFixed(2)}deg)`, offset: f })), sec = { duration: 720, easing: DENGE, fill: 'both' };
  g1.animate([{ opacity: 0 }, { opacity: .85, offset: .5 }, { opacity: .85 }], sec); g2.animate([{ opacity: .85 }, { opacity: .85, offset: .5 }, { opacity: 0 }], sec);
  yer1.animate([{ opacity: .5 }, { opacity: .28, offset: .4 }, { opacity: 0 }], sec); yer2.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: .3, offset: .8 }, { opacity: 0 }], sec);
  await y.animate(kare, sec).finished.catch(() => {}); c.remove();
}

// ---------- Post-itler
const YAPRAK = ['#8fc4f2', '#f09aae', '#c3a6ee'];
function postCiz() {
  const p = acik.m.querySelector('.postlar'), id = acik.id, k = d.altlar(id), y = p.scrollTop;
  const eskiYer = yerleri('.masa .post'); p.replaceChildren(...k.map(s => {
    const n = d.altlar(s.id).length, kat = Math.min(3, n);
    const a = el('a', { class: 'post', 'data-id': s.id, href: '#/' + s.id, draggable: String(!DOKUN), title: adi(s) + (n ? `, içinde ${n} alt başlık` : '') }, YAPRAK.slice(0, kat).map((r, j) => el('i', { style: `background:${r};transform:translate(${(kat - j) * 7}px,${(kat - j) * 6}px)` })), el('img', { src: `img/post${s.renk % 6}.webp`, alt: '', draggable: 'false' }), el('span', { class: adi(s).length > 17 ? 'uzun' : null }, el('b', {}, adi(s))));
    a.onclick = e => { e.preventDefault(); ac(s.id); };
    const menuAc = (x, y) => menu(x, y, [['Aç', () => ac(s.id)], ['Başka yere taşı', () => tasiPanel(s.id)], ['Sil', () => silSor(s.id), 'kirmizi']]);
    const koy = async (x, t) => { const l = d.altlar(id).filter(z => z.id !== x); if (t === 'icine') { await d.tasi(x, s.id); bildir(`“${adi(d.sayfalar.get(x))}” artık “${adi(s)}” içinde.`); } else await d.tasi(x, id, l.findIndex(z => z.id === s.id) + (t === 'sonra' ? 1 : 0)); postCiz(); }; a.koy = koy;
    if (DOKUN) { tutma(a, { secici: '.masa .post,.masa .cetvel a', ustkat, kap: '.postlar', menuAc, yer: (x, y, r, h) => { if (h.koyUst) return 'hedef'; const o = dik ? (x - r.left) / r.width : (y - r.top) / r.height; return o < .28 ? 'once' : o > .72 ? 'sonra' : 'icine'; }, birak: guvenli((h, t) => h.koyUst ? h.koyUst(s.id) : h.koy(s.id, t)) }); return a; }
    a.oncontextmenu = e => { e.preventDefault(); menuAc(e.clientX, e.clientY); };
    a.ondragstart = e => { suruk = s.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-nd', s.id); a.classList.add('suruk'); };
    a.ondragend = () => { suruk = null; a.classList.remove('suruk'); };
    const yer = e => { const r = a.getBoundingClientRect(), o = (e.clientY - r.top) / r.height; return o < .28 ? 'once' : o > .72 ? 'sonra' : 'icine'; }, sil = () => a.classList.remove('once', 'sonra', 'icine');
    a.ondragover = e => { if (!suruk || suruk === s.id) return; e.preventDefault(); sil(); a.classList.add(yer(e)); };
    a.ondragleave = sil;
    a.ondrop = guvenli(async e => { if (!suruk || suruk === s.id) return; e.preventDefault(); await koy(suruk, yer(e)); });
    return a;
  }));
  kaydir(eskiYer, '.masa .post'); p.scrollTop = y; const golge = () => { p.classList.toggle('yukari', p.scrollTop > 4); p.classList.toggle('asagi', p.scrollTop + p.clientHeight < p.scrollHeight - 4); }; p.onscroll = golge; golge();
}
function birak(a, ust) {
  const koyUst = a.koyUst = async x => { await d.tasi(x, ust); postCiz(); bildir(`“${adi(d.sayfalar.get(x))}” ${ust ? `“${adi(d.sayfalar.get(ust))}” içine` : 'rafa'} taşındı.`); };
  a.ondragover = e => { if (suruk) { e.preventDefault(); a.classList.add('hedef'); } }; a.ondragleave = () => a.classList.remove('hedef');
  a.ondrop = guvenli(async e => { if (!suruk) return; e.preventDefault(); a.classList.remove('hedef'); await koyUst(suruk); }); return a;
}

// ---------- Yazma
const secim = () => { const s = getSelection(); return s.rangeCount && acik?.akis.contains(s.anchorNode) ? s : null; };
const blok = sec => { const s = secim(); let n = s?.anchorNode; if (n === acik.akis) n = n.childNodes[Math.min(s.anchorOffset, n.childNodes.length - 1)]; return (n?.nodeType === 1 ? n : n?.parentElement)?.closest(sec) ?? null; };
function odakla() { if (secim()) return acik.akis.focus({ preventScroll: true }); acik.akis.focus({ preventScroll: true }); const s = getSelection(), son = acik.akis.lastElementChild; if (son && !/^(FIGURE|ASIDE)$/.test(son.nodeName)) { s.selectAllChildren(son); s.collapseToEnd(); } }
const kom = (k, v) => document.execCommand(k, false, v);
const toparla = () => ortakToparla(acik.akis, el);
const alet = {
  baslik() { odakla(); if (blok('li')) kom('insertUnorderedList'); kom('formatBlock', blok('h2') ? 'p' : 'h2'); degisti(); },
  kalin() { odakla(); if (!blok('h2')) kom('bold'); degisti(); },
  soru() { if (!secim()) odakla(); soru.soruAlet(); },
  liste() { liste(false); }, yapilacak() { liste(true); },
  gorsel() { const f = el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: guvenli(async () => { for (const x of f.files) await gorselKoy(x); }) }); f.click(); }
};
function liste(yap) { odakla(); listeYap(acik.akis, blok, el, yap); degisti(); }
async function gorselKoy(dosya, yer) {
  const a = acik, sonra0 = secim() ? blok('p,h2,ul,figure') : a.akis.lastElementChild, id = await d.gorselEkle(dosya); if (acik !== a) return; let sonra = sonra0; while (sonra?.nextElementSibling?.nodeName === 'ASIDE') sonra = sonra.nextElementSibling;
  const f = el('figure', { 'data-g': id, 'data-w': 300 }), p = el('p', {}, el('br'));
  const bos = sonra && sonra.nodeName === 'P' && !sonra.textContent; if (sonra?.isConnected) sonra.after(f); else a.akis.append(f); if (bos) sonra.remove();
  if (!f.nextElementSibling || f.nextElementSibling.nodeName === 'FIGURE') f.after(p);
  await gorselleriDoldur(); if (yer) yerlesTut(f, yer.x - (fotoEn(f) + PAY) / 2, yer.y - f.offsetHeight / 2);
  const fi = f.querySelector('img'), enIyi = Math.round(Math.min(300, 300 / (fi?.naturalHeight / fi?.naturalWidth || 1))); f.dataset.w = enIyi; fotoBicim(f);
  const yaprak = () => Math.floor((fotoYeri(f)?.c ?? 0) / 2);
  for (const k of [.77, .57]) if (yaprak() !== a.p && !yer) { f.dataset.w = Math.round(enIyi * k); fotoBicim(f); } // sayfada yer azsa küçülüp sığsın
  if (yaprak() !== a.p) f.dataset.w = enIyi, fotoBicim(f); say(); if (yaprak() !== a.p) { const n = yaprak(), y = Math.sign(n - a.p); a.p = n - y; sayfaYaz(); await sayfaCevir(y); }
  a.akis.focus({ preventScroll: true }); getSelection().collapse(f.nextElementSibling?.nodeName === 'FIGURE' ? p : f.nextElementSibling || a.akis.lastElementChild, 0); degisti(); fotoSec(f);
  if (!localStorage.getItem('nd-foto-ipucu')) { localStorage.setItem('nd-foto-ipucu', '1'); bildir('Fotoğrafı tutup istediğin yere sürükle, köşesindeki sarı noktadan büyüt.'); }
}
// ---------- Fotoğrafı elle yerleştirme
// Fotoğraf yakınındaki paragrafa tutunur: üstüne yazı eklenince onunla iner, yazı da etrafından akar.
const SUTUN = 504, EN = 430, BOY = 490, PAY = 62; // PAY: beyaz çerçeve ve bant payı
const say0 = (v, y = 0) => Number.isFinite(+v) && v !== undefined && v !== '' ? +v : y;
const fotoEn = f => { const i = f.querySelector('img'), oran = i?.naturalHeight / i?.naturalWidth, w = say0(f.dataset.w, 300); return oran ? Math.round(Math.min(w, 440 / oran)) : w; };
function fotoBicim(f) {
  const { w, x, m, y, k } = f.dataset, img = f.querySelector('img'); f.style.cssText = ''; if (img) { // dik fotoğraf ezilmesin, sayfadan da uzun olmasın
    img.style.width = w ? fotoEn(f) + 'px' : ''; img.style.maxWidth = img.style.maxHeight = w ? 'none' : ''; }
  f.classList.toggle('yer', !!y && !k); f.classList.toggle('kol', !!k); if (!y) return;
  const W = fotoEn(f) + PAY, X = say0(x), M = say0(m);
  if (k) { f.style.margin = `${M}px 0 8px ${X}px`; return; }
  const sag = y === 'sag', bos = sag ? X : EN - X - W; // yazıya kalan yan boşluk
  const dis = sag ? EN - X - W : X, ic = bos < 130 ? bos : 0;
  f.style.cssFloat = sag ? 'right' : 'left'; f.style.margin = sag ? `${M}px ${dis}px 6px ${ic}px` : `${M}px ${ic}px 6px ${dis}px`; f.style.shapeOutside = `inset(${M}px 0 0 0) margin-box`;
}
const yeri = e => { const q = e.getClientRects()[0], a = acik.akis.getBoundingClientRect(); if (!q) return null; const x = (q.left - a.left) / olcu, c = Math.floor((x + 8) / SUTUN); return { c, x: x - c * SUTUN, y: (q.top - a.top) / olcu, alt: (q.bottom - a.top) / olcu }; };
const fotoYeri = f => { const r = f.style.transform; f.style.transform = 'none'; const y = yeri(f); f.style.transform = r; return y; };
// x, y: akışın sol üstünden (bütün yapraklar yan yana sayılır)
function yerlesTut(f, gx, gy) {
  const akis = acik.akis, W = fotoEn(f) + PAY; let c = Math.max(0, Math.floor((gx + W / 2 + 37) / SUTUN));
  const x = Math.round(Math.max(0, Math.min(EN - W, gx - c * SUTUN))), pay = parseFloat(akis.style.getPropertyValue('--pay')) || 0;
  delete f.dataset.k; f.dataset.y = x + W / 2 > EN / 2 ? 'sag' : 'sol'; f.dataset.x = x; f.dataset.m = 0; fotoBicim(f);
  const H = f.offsetHeight, y = Math.max(c === 0 ? pay : 0, Math.min(BOY - H - 9, gy)); f.style.display = 'none';
  const b = [...akis.children].filter(e => !/^(FIGURE|ASIDE)$/.test(e.nodeName)).map(e => { const r = [...e.getClientRects()], son = r.at(-1); return { e, ...yeri(e), sonC: Math.floor(((son?.left ?? 0) - akis.getBoundingClientRect().left) / olcu / SUTUN + .02) }; });
  const kolda = b.filter(q => q.c === c), once = kolda.filter(q => q.y <= y + 6).at(-1), sonra = kolda[0], icinde = b.find(q => q.c < c && q.sonC >= c); f.style.display = '';
  let bas = 0;
  if (once) { bas = once.y; koy(once.e); } else if (icinde) icinde.e.after(f); else if (sonra) { bas = sonra.y; koy(sonra.e); }
  else { const son = b.at(-1); f.dataset.k = '1'; (son && !son.e.textContent && b.length > 1 && son.e.previousElementSibling ? son.e : null) ? son.e.before(f) : akis.append(f); }
  function koy(e) { let h = e; while (h.previousElementSibling?.nodeName === 'FIGURE' && h.previousElementSibling !== f && !h.previousElementSibling.dataset.k && say0(h.previousElementSibling.dataset.m) > y - bas) h = h.previousElementSibling; if (h.previousElementSibling !== f) h.before(f); }
  // Önce boşluksuz koyup gerçek yerini ölç: başka fotoğraf yüzünden aşağı kaymışsa boşluk iki kez eklenmesin
  f.dataset.m = 0; fotoBicim(f);
  for (let i = 0; i < 3; i++) {
    const s = fotoYeri(f), m = say0(f.dataset.m); if (!s || (s.c === c && Math.abs(s.y - y) < 1.5)) break;
    if (s.c !== c) { if (!m) break; f.dataset.m = 0; fotoBicim(f); break; }
    f.dataset.m = Math.max(0, Math.round(m + y - s.y)); fotoBicim(f);
  }
  const l = akis.lastElementChild; if (l?.nodeName === 'FIGURE') akis.append(el('p', {}, el('br')));
}
// Yazı büyüyüp fotoğrafın sütununa ulaşınca fotoğraf boş bir yaprağa itilmesin
function kolDenetle() { for (const f of acik.akis.querySelectorAll('figure[data-k]')) { const o = f.previousElementSibling, a = acik.akis.getBoundingClientRect(), son = o && [...o.getClientRects()].at(-1); if (!son) continue; const oc = Math.floor((son.left - a.left) / olcu / SUTUN + .02), s = yeri(f); if (f.dataset.kc === undefined) f.dataset.kc = s.c; else if (oc >= +f.dataset.kc) { delete f.dataset.k; f.dataset.m = 0; delete f.dataset.kc; fotoBicim(f); } } }
function fotoSec(f) { acik.akis.querySelectorAll('.secili').forEach(e => e !== f && e.classList.remove('secili')); f?.classList.add('secili'); }
function fotoSil(f) {
  const yedekF = f.cloneNode(true), sonra = f.nextElementSibling, a = acik; f.remove(); degisti();
  bildir('Fotoğraf kaldırıldı.', 'Geri al', () => { if (acik !== a) return; sonra?.isConnected ? sonra.before(yedekF) : a.akis.append(yedekF); fotoKur(yedekF); degisti(); });
}
function fotoKur(f) {
  f.contentEditable = 'false'; f.querySelectorAll('button').forEach(b => b.remove());
  f.append(el('button', { class: 'foto-ciz', type: 'button', tabindex: '-1', 'aria-label': 'Fotoğrafa çiz', title: 'Fotoğrafa çiz' }, 'Çiz'), el('button', { class: 'foto-sil', type: 'button', tabindex: '-1', 'aria-label': 'Fotoğrafı kaldır', title: 'Fotoğrafı kaldır' }, '×'), el('span', { class: 'foto-boy', title: 'Tutup büyüt ya da küçült' }));
  f.title = 'Tutup sürükle'; fotoBicim(f); cizimKoy(f);
}
function fotoTut(e, f) {
  if (e.button) return; e.preventDefault(); if (e.target.closest('.foto-sil')) return fotoSil(f); if (e.target.closest('.foto-ciz')) return tiklaninca(() => f.querySelector('img')?.naturalWidth && cizimAc(f, { el, panel, degisti })); f.getAnimations().forEach(x => x.finish()); fotoSec(f); if (e.pointerType !== 'touch') acik.akis.focus({ preventScroll: true }); // parmakla dokununca klavye açılmasın
  const a = acik, sx = e.clientX, sy = e.clientY, bas = fotoYeri(f), gx = bas.c * SUTUN + bas.x, gy = bas.y, boy = e.target.closest('.foto-boy'), w0 = f.querySelector('img').offsetWidth - 18, oran = f.querySelector('img').naturalHeight / f.querySelector('img').naturalWidth || .7;
  let hayalet = null, son = null, kare = 0, basla = false, kenar = null; const kagitR = a.kagit.getBoundingClientRect(), iptal = f.outerHTML, yerO = f.nextElementSibling;
  const uygula = () => { kare = 0; if (acik !== a || !son) return; if (boy) { f.dataset.w = son.w; if (f.dataset.y) yerlesTut(f, gx, gy); else fotoBicim(f); } else yerlesTut(f, son.x, son.y); };
  const oynat = m => {
    const dx = (m.clientX - sx) / olcu, dy = (m.clientY - sy) / olcu; if (!basla && Math.hypot(dx, dy) < 4) return;
    if (!basla) { basla = true; document.body.classList.add(boy ? 'boylaniyor' : 'tasiniyor'); if (!boy) { hayalet = f.cloneNode(true); hayalet.classList.add('hayalet'); hayalet.removeAttribute('style'); hayalet.style.cssText = `position:absolute;margin:0;left:0;top:0;width:${f.offsetWidth}px`; a.m.append(hayalet); f.classList.add('iz'); } }
    if (boy) { const enCok = Math.min(EN - PAY - (f.dataset.y ? bas.x : 0), (BOY - 40) / oran - 0); son = { w: Math.round(Math.max(90, Math.min(enCok, w0 + dx))) }; }
    else {
      son = { x: gx + dx + (a.p - p0) * ADIM, y: gy + dy }; hayalet.style.transform = `translate(${96 + gx + dx - p0 * ADIM}px,${188 + gy + dy}px) rotate(2deg) scale(1.03)`;
      const yon = m.clientX > kagitR.right + 4 ? 1 : m.clientX < kagitR.left - 4 ? -1 : 0; // sayfanın kenarında bekleyince yaprak çevrilir
      if (!yon) { clearTimeout(kenar); kenar = null; } else kenar ??= setTimeout(async () => { kenar = null; await sayfaCevir(yon); son && (son.x = gx + dx + (a.p - p0) * ADIM); uygula(); }, 650);
    }
    kare ||= requestAnimationFrame(uygula);
  };
  const p0 = a.p, bitir = x => {
    removeEventListener('pointermove', oynat); removeEventListener('pointerup', bitir); removeEventListener('pointercancel', bitir); removeEventListener('keydown', kac, true); clearTimeout(kenar); if (kare) { cancelAnimationFrame(kare); uygula(); }
    document.body.classList.remove('boylaniyor', 'tasiniyor'); f.classList.remove('iz');
    const h = hayalet?.getBoundingClientRect(); hayalet?.remove();
    if (basla && acik === a) { delete f.dataset.kc; degisti(); } // yerini, süzülme hareketi başlamadan ölçsün
    if (h) { const r = f.getBoundingClientRect(); if (!az.matches) f.animate([{ translate: `${(h.left - r.left) / olcu}px ${(h.top - r.top) / olcu}px`, scale: 1.03 }, { translate: '0 0', scale: 1 }], { duration: 340, easing: YUMUSAK }); ses.patiSesi(); }
  };
  const kac = k => { if (k.key !== 'Escape') return; k.preventDefault(); son = null; const g = el('div'); g.innerHTML = iptal; const e2 = g.firstChild; bitir(); f.remove(); yerO?.isConnected ? yerO.before(e2) : a.akis.append(e2); fotoKur(e2); fotoSec(e2); degisti(); };
  addEventListener('pointermove', oynat); addEventListener('pointerup', bitir); addEventListener('pointercancel', bitir); addEventListener('keydown', kac, true);
}
async function gorselleriDoldur() {
  const a = acik; soru.kur(); await Promise.all([...a.akis.querySelectorAll('figure')].map(async f => { if (f.querySelector('img')) return fotoKur(f); const i = el('img', { alt: 'Görsel', draggable: 'false' }); f.replaceChildren(i); fotoKur(f); const u = await d.gorsel(f.dataset.g); if (!u) { i.alt = 'Görsel bulunamadı'; return; } i.src = u; await i.decode().catch(() => {}); fotoBicim(f); cizimKoy(f); })); if (acik === a) say();
}
function editorKur() {
  const { ad, akis, kagit, m } = acik, a = acik; akis.ondragstart = e => { if (e.target.closest?.('figure')) e.preventDefault(); }; kom('defaultParagraphSeparator', 'p'); kom('styleWithCSS', false);
  ad.oninput = () => { if (/\n/.test(ad.value)) ad.value = ad.value.replace(/\s*\n\s*/g, ' '); yerlestir(); m.querySelector('.simdi').textContent = ad.value.trim() || adi({ ...d.sayfalar.get(a.id), ad: '' }); degisti(); };
  ad.onkeydown = e => { if (e.key === 'Enter' || (e.key === 'ArrowDown' && ad.selectionEnd === ad.value.length)) { e.preventDefault(); akis.focus(); getSelection().collapse(akis.firstChild, 0); } };
  akis.oninput = () => { fotoSec(null); degisti(); };
  akis.onkeydown = e => {
    if (soru.tus(e)) return;
    const f = akis.querySelector('.secili'); if (f && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); return fotoSil(f); }
    const ok = f && { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; if (ok) { e.preventDefault(); const y = fotoYeri(f); yerlesTut(f, y.c * SUTUN + y.x + ok[0], y.y + ok[1]); return degisti(); } f?.classList.remove('secili');
    if (e.key === 'Enter' && !e.shiftKey) setTimeout(() => { const l = blok('ul.yap > li'); if (l && !l.textContent) l.dataset.b = '0'; if (blok('h2') && !blok('h2').textContent) kom('formatBlock', 'p'); });
    if (e.key === 'Backspace') { const s = secim(), l = blok('li'); if (l && s.isCollapsed && basta(l)) { e.preventDefault(); kom('insertUnorderedList'); toparla(); degisti(); } }
    if ((e.ctrlKey || e.metaKey) && 'biu'.includes(e.key.toLowerCase()) && e.key.toLowerCase() !== 'b') e.preventDefault();
  };
  akis.onpointerdown = e => {
    if (soru.dokun(e)) return;
    akis.querySelector('.secili')?.classList.remove('secili'); const f = e.target.closest('figure'); if (f) return fotoTut(e, f);
    const l = e.target.closest('ul.yap > li'); if (l && (e.clientX - l.getClientRects()[0].left) / olcu < 28) { e.preventDefault(); l.dataset.b = l.dataset.b === '1' ? '0' : '1'; if (l.dataset.b === '1') ses.patiSesi(); degisti(); }
  };
  if (DOKUN) akis.addEventListener('touchend', e => { if (!e.cancelable) return; const t = e.changedTouches[0], l = e.target.closest?.('ul.yap > li'); if (e.target.closest?.('figure') || (l && (t.clientX - l.getClientRects()[0].left) / olcu < 28)) e.preventDefault(); }); // kutucuğa ya da fotoğrafa dokununca klavye açılmasın
  akis.onpaste = guvenli(async e => {
    e.preventDefault(); const c = e.clipboardData, r = [...c.files].filter(f => f.type.startsWith('image/')); if (r.length) { for (const f of r) await gorselKoy(f); return; }
    const h = c.getData('text/html'), t = c.getData('text/plain'), z = soru.yapisan((h && temizle(h)) || duzMetinden(t)), tek = z.match(/^<p>((?:(?!<p>)[\s\S])*)<\/p>$/);
    kom('insertHTML', blok('h2') ? duzMetinden(t.replace(/\s*\n\s*/g, ' ')).slice(3, -4) : tek ? tek[1] : z); toparla(); await gorselleriDoldur(); degisti();
  });
  akis.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); };
  akis.ondrop = guvenli(async e => { if (suruk) return e.preventDefault(); const r = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); if (r.length) { e.preventDefault(); const q = akis.getBoundingClientRect(), yer = { x: (e.clientX - q.left) / olcu, y: (e.clientY - q.top) / olcu }; for (const f of r) await gorselKoy(f, yer); } else if (e.dataTransfer.types.includes('text/html')) setTimeout(() => { akis.innerHTML = temizle(akis.innerHTML); gorselleriDoldur(); degisti(); }); });
  kagit.onscroll = () => { if (kagit.scrollLeft || kagit.scrollTop) { kagit.scrollLeft = kagit.scrollTop = 0; imleciGoster(); } };
  let teker = 0; kagit.addEventListener('wheel', e => { if (Date.now() - teker < 550 || Math.abs(e.deltaY) < 8) return; teker = Date.now(); sayfaCevir(Math.sign(e.deltaY)); }, { passive: true });
  kagit.onpointerdown = e => { if (e.target === kagit || e.target === a.ic) { e.preventDefault(); odakla(); } };
  acik.toparla = toparla; bosluk(); 
}
const basta = l => { const s = getSelection(), r = document.createRange(); r.selectNodeContents(l); r.setEnd(s.anchorNode, s.anchorOffset); return !r.toString(); };
const bosluk = () => acik.akis.classList.toggle('bossa', !acik.akis.textContent && !acik.akis.querySelector('figure,ul,h2,aside'));
document.addEventListener('selectionchange', () => {
  if (!acik || !secim()) return; const h = !!blok('h2'), u = blok('ul'), v = { baslik: h, kalin: !h && document.queryCommandState('bold'), liste: !!u && !u.classList.contains('yap'), yapilacak: !!u?.classList.contains('yap') };
  for (const k in v) for (const e of [acik.m.querySelector(`[data-k=${k}]`), kutum?.querySelector(`[data-k=${k}]`)]) e?.setAttribute('aria-pressed', v[k]);
});
function imlecSira() { const s = secim(); if (!s) return null; const r = document.createRange(); r.selectNodeContents(acik.akis); r.setEnd(s.anchorNode, s.anchorOffset); let n = r.toString().length; for (const k of acik.akis.querySelectorAll('aside')) if (r.comparePoint(k, 0) <= 0 && r.intersectsNode(k)) n -= k.textContent.length; return Math.max(0, n); }
function imlecKoy(n) { const w = document.createTreeWalker(acik.akis, 5, { acceptNode: n => n.nodeType === 3 ? 1 : n.nodeName === 'ASIDE' ? 2 : 3 }); let t, son; while (t = w.nextNode()) { son = t; if (n <= t.length) break; n -= t.length; } son ? getSelection().collapse(son, Math.min(n, son.length)) : getSelection().collapse(acik.akis.firstChild, 0); }
function imlecSayfasi() { const s = secim(); if (!s) return null; const r = s.getRangeAt(0); let q = r.getClientRects()[0]; if (!q) { let n = r.startContainer; if (n.nodeType === 1 && n.childNodes[r.startOffset]?.nodeType === 1) n = n.childNodes[r.startOffset]; q = (n.nodeType === 1 ? n : n.parentElement).getClientRects()[0]; } return q ? Math.max(0, Math.floor(((q.left - acik.akis.getBoundingClientRect().left) / olcu + 2) / ADIM)) : null; }
function imleciGoster() { if (acik.donuyor) { acik.imlecBak = true; return; } const p = imlecSayfasi(); if (p == null || p === acik.p) return; acik.toplam = Math.max(acik.toplam, p + 1); const y = p > acik.p ? 1 : -1; acik.p = p - y; sayfaYaz(); sayfaCevir(y); }
function yereDon() {
  const s = d.sayfalar.get(acik.id), y = yerler()[acik.id]; if (!s.ad) return acik.ad.focus({ preventScroll: true });
  if (DOKUN) { if (document.activeElement === odakYeri) odakYeri.blur(); const p = Math.min(acik.toplam - 1, y?.p ?? 0); if (p !== acik.p) { acik.p = p; sayfaYaz(); } return; } // tablette okurken klavye açılmasın
  acik.akis.focus({ preventScroll: true }); if (y?.c != null) imlecKoy(y.c); else { getSelection().selectAllChildren(acik.akis); getSelection().collapseToEnd(); }
  acik.kagit.scrollLeft = 0; const p = Math.min(acik.toplam - 1, y?.p ?? 0); if (p !== acik.p) { acik.p = p; sayfaYaz(); }
}

// ---------- Aklıma takılanlar
const soru = soruMasasi({ el, menu, panel, bildir, guvenli, secim, blok, degisti: () => degisti(), acik: () => acik, olcu: () => olcu, imleciGoster: () => imleciGoster(), sayfaAc: () => gorselleriDoldur(), hareketsiz: () => az.matches, neZaman });

// ---------- Otomatik kayıt
let kayitSaat = null;
function degisti() { if (!acik) return; toparla(); soru.kur(); bosluk(); acik.kirli = true; klavyeBak(); kolDenetle(); say(); if (!acik.akis.querySelector('.secili')) imleciGoster(); durum('Yazılıyor…'); kayitSaat ??= setTimeout(kaydetSimdi, 400); }
function durum(t, hata) { const k = acik?.m.querySelector('.kayit'); if (k && k.textContent !== t) k.textContent = t; k?.classList.toggle('hata', !!hata); }
const iceri = () => ({ ad: acik.ad.value.trim(), govde: temizle(acik.akis.innerHTML).replace(/^(<p><br><\/p>)+$/, '') });
async function kaydetSimdi() {
  clearTimeout(kayitSaat); kayitSaat = null; const a = acik; if (!a?.kirli) return; a.kirli = false; a.suren = (a.suren || 0) + 1;
  try {
    await d.guncelle(a.id, iceri()).finally(() => a.suren--); if (!a.kirli && !a.suren) localStorage.removeItem('nd-taslak'); if (acik !== a) return; document.title = adi(d.sayfalar.get(a.id)) + ' · Not Defterim'; yerYaz();
    if (!a.kirli) { durum('Kaydedildi'); const p = a.m.querySelector('.pati'); p.classList.add('vur'); setTimeout(() => p.classList.remove('vur'), 420); }
  } catch (e) { console.error(e); a.kirli = true; if (acik === a) { durum('Kaydedilmedi', true); taslakYaz(); kayitSaat ??= setTimeout(kaydetSimdi, 3000); } bildir('Son yazdıkların diske kaydedilemedi. Pencereyi kapatma, yeniden deniyorum.', null, null, 0); }
}
// Kayıt bitmeden pencere kapanırsa son yazı buradan geri gelir; taslak ancak kayıt gerçekten bitince silinir
function taslakYaz() { if (acik?.kirli || acik?.suren) try { localStorage.setItem('nd-taslak', JSON.stringify({ id: acik.id, ...iceri(), degisti: d.simdi() })); } catch (e) { console.error(e); } }
addEventListener('pagehide', () => { soru.bitir(); taslakYaz(); yerYaz(); kaydetSimdi(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { taslakYaz(); yerYaz(); kaydetSimdi(); } });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); kaydetSimdi(); } });

// ---------- Silme ve taşıma
function silSor(id) {
  const s = d.sayfalar.get(id), n = d.agac(id).length - 1;
  const p = panel('Silinsin mi?', el('p', {}, `“${adi(s)}”${n ? ` ve içindeki ${n} alt başlık` : ''} silinecek. İstersen sonra Yedek sandığından geri alırsın.`), el('div', { class: 'dugmeler' }, el('button', { class: 'dug tehlike', onclick: guvenli(async () => {
    p.close(); if (acik) await kaydetSimdi(); await d.sil(id); const ic = acik && !d.canli(d.sayfalar.get(acik.id));
    if (ic) s.ust ? (mesgul = false, await ac(s.ust, { yon: -1 })) : await rafaDon(); else acik ? postCiz() : rafCiz();
    bildir(`“${adi(s)}” silindi.`, 'Geri al', async () => { await d.geriAl(id); acik ? postCiz() : rafCiz(); }, 12000);
  }) }, 'Sil'), el('button', { class: 'dug', autofocus: true, onclick: () => p.close() }, 'Vazgeç')));
}
function tasiPanel(id) {
  const s = d.sayfalar.get(id), yasak = new Set(d.agac(id).map(x => x.id)), sec = el('select', { 'aria-label': 'Nereye' }, el('option', { value: '' }, 'Raf (ayrı bir konu olsun)'));
  const gez = (u, n) => d.altlar(u).forEach(x => { if (yasak.has(x.id)) return; sec.append(el('option', { value: x.id, selected: x.id === s.ust }, '\u2003'.repeat(n) + adi(x))); gez(x.id, n + 1); }); gez(null, 0);
  const p = panel('Başka yere taşı', el('p', {}, `“${adi(s)}” şunun içine taşınsın:`), sec, el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: guvenli(async () => { p.close(); await kaydetSimdi(); if ((sec.value || null) !== s.ust) await d.tasi(id, sec.value || null); if (acik) { const a = acik.id; yerYaz(); masaCiz(a); kapakCiz(true); yereDon(); } else rafCiz(); }) }, 'Taşı')));
}

// ---------- Arama
function araPanel() {
  const g = el('input', { class: 'ara-kutu', type: 'search', placeholder: 'Bir kelime yaz', 'aria-label': 'Aranacak kelime', autofocus: true }), l = el('ul', { class: 'sonuc' });
  const bul = () => { const s = ara(g.value).filter(x => d.canli(x.s) || (panoda(x.s.id) && !x.s.silindi)).slice(0, 40); l.replaceChildren(...s.map(x => el('li', {}, el('button', { onclick: () => { p.close(); panoda(x.s.id) ? hizliNot(x.s.id) : ac(x.s.id); } }, el('b', {}, adi(x.s)), panoda(x.s.id) ? el('small', {}, 'Mantar panoda') : x.s.ust && el('small', {}, d.yol(x.s.ust).map(adi).join(' › ')), el('small', {}, x.ozet)))), ...(g.value.trim() && !s.length ? [el('li', {}, 'Bu kelime hiçbir notta geçmiyor.')] : [])); };
  g.oninput = bul; g.onkeydown = e => { if (e.key === 'Enter') l.querySelector('button')?.click(); };
  const p = panel('Notlarda ara', g, l);
}

// ---------- Claude'a götür
async function kopyala(t, kap) { // pano izni kapalıysa eski yoldan kopyalar
  try { await navigator.clipboard.writeText(t); } catch (e) { const g = el('textarea', { style: 'position:fixed;opacity:0', readonly: true }); g.value = t; kap.append(g); g.select(); const o = document.execCommand('copy'); g.remove(); if (!o) { console.error(e); throw new Error('Kopyalanamadı. ".md dosyası indir" düğmesini dene.'); } }
}
async function claudePanel() {
  await kaydetSimdi(); const kok = acik.id, secili = new Set(d.agac(kok).map(s => s.id)), l = el('ul', { class: 'agac' }), say_ = el('p', { style: 'margin-top:12px' });
  const hepsi = d.agac(kok).flatMap(s => sorular(s.govde).map(q => ({ ...q, s }))), acikS = hepsi.filter(q => !q.tamam), sorulan = new Set(acikS.filter(q => !q.cevap)), eskiler = hepsi.some(q => q.cevap);
  const soruL = el('ul', { class: 'sorular' }, acikS.map(q => { const i = el('input', { type: 'checkbox', checked: sorulan.has(q), onchange: () => { i.checked ? sorulan.add(q) : sorulan.delete(q); yenile(); } }); return el('li', {}, el('label', {}, i, el('span', {}, q.soru || `“${q.cumle}”`, q.cevap && el('small', {}, 'Cevabı var, henüz kapatmadın')))); }));
  const eski = el('input', { type: 'checkbox' }), yaz = () => markdown(kok, secili, { sorular: acikS.filter(q => sorulan.has(q)), cevap: eski.checked });
  const kutular = new Map();
  const gez = (s, n) => { const i = el('input', { type: 'checkbox', checked: true, onchange: () => { d.agac(s.id).forEach(x => { i.checked ? secili.add(x.id) : secili.delete(x.id); kutular.get(x.id).checked = i.checked; }); yenile(); } }); kutular.set(s.id, i); l.append(el('li', { style: `padding-left:${n * 24}px` }, el('label', {}, i, adi(s)))); d.altlar(s.id).forEach(a => gez(a, n + 1)); };
  gez(d.sayfalar.get(kok), 0);
  const kopya = el('button', { class: 'dug ana', autofocus: true, onclick: guvenli(async () => { await kopyala(yaz(), p); p.close(); bildir(sorulan.size ? 'Kopyalandı. Claude’un cevabını sorunun yanındaki “?” ile deftere koyabilirsin.' : 'Kopyalandı. Claude’a yapıştırabilirsin.'); }) }, 'Kopyala');
  const dosya = el('button', { class: 'dug', onclick: guvenli(async () => { const ad = adi(d.sayfalar.get([...secili].length === 1 ? [...secili][0] : kok)).replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').trim().slice(0, 80); if (await ver(ad + '.md', yaz(), 'text/markdown')) p.close(); }) }, '.md dosyası indir');
  const yenile = () => { const g = [...secili].some(id => /<figure/.test(d.sayfalar.get(id).govde)); const n = sorulan.size; say_.textContent = secili.size || n ? `${[n && `${n} soru`, secili.size && `${secili.size} sayfa`].filter(Boolean).join(', ')} seçili.${g ? ' Görseller metinle gitmez, yerleri işaretlenir.' : ''}` : 'En az bir soru ya da sayfa seç.'; kopya.disabled = dosya.disabled = !secili.size && !n; };
  const p = panel('Claude’a götür', acikS.length > 0 && el('h3', {}, 'Sorularım'), acikS.length > 0 && soruL, acikS.length > 0 && el('h3', {}, 'Notlarım'), l, eskiler && el('label', { class: 'eskiler' }, eski, 'Claude’un eski cevaplarını da ekle'), say_, el('div', { class: 'dugmeler' }, kopya, dosya)); p.classList.add('gotur'); yenile();
}

// ---------- Yedek sandığı
let kurIstegi = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); kurIstegi = e; });
function yedekPanel() {
  const son = localStorage.getItem('nd-yedek'), sl = d.silinenler();
  const dosya = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: guvenli(async () => { if (!dosya.files[0]) return; const y = yedek.yedekOku(await dosya.files[0].text()); p.close(); geriYukle(y); }) });
  const esDosya = el('input', { type: 'file', accept: '.json,application/json', class: 'es-dosya', hidden: true, onchange: guvenli(async () => { if (!esDosya.files[0]) return; const y = yedek.yedekOku(await esDosya.files[0].text()), r = await yedek.dosyadanEsitle(y); p.close(); rafNo = 0; rafCiz(); esSonuc(r); }) });
  const p = panel('Yedek sandığı',
    el('p', {}, son ? `Son yedeğin: ${neZaman(son)}.` : 'Henüz yedek almadın.', ` Notların yalnız bu ${CIHAZ} durduğu için arada bir yedek al.`),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: guvenli(async () => { if (!await yedekVer('yedek')) return; localStorage.setItem('nd-yedek', d.simdi()); p.close(); bildir('Yedek dosyası indirilenler klasörüne kaydedildi.'); }) }, 'Yedek al'), el('button', { class: 'dug', onclick: () => dosya.click() }, 'Yedekten geri yükle')), dosya,
    el('h3', {}, 'Başka cihazla eşitle'), el('p', {}, 'Burada “Dışarı ver”, dosyayı öbür cihaza taşı, orada “Dosyadan eşitle”. Dönerken aynısını tersine yap.'),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug', onclick: guvenli(async () => { if (!await yedekVer('esitleme')) return; p.close(); bildir('Eşitleme dosyası indirilenler klasörüne kaydedildi. Öbür cihazda “Dosyadan eşitle” ile aç.', null, null, 10000); }) }, 'Dışarı ver'), el('button', { class: 'dug', onclick: () => esDosya.click() }, 'Dosyadan eşitle')), esDosya,
    sl.length > 0 && el('h3', {}, 'Silinenler'), sl.map(s => { const r = el('div', { class: 'satir' }, el('span', {}, adi(s), el('br'), el('small', {}, neZaman(s.silindi) + ' silindi')), el('button', { class: 'dug', onclick: guvenli(async () => { await d.geriAl(s.id); r.remove(); rafCiz(); }) }, 'Geri al')); return r; })); p.classList.add('sandik');
}
function esSonuc(r) { // ne değişti, tek tek
  const ad = id => `“${adi(d.sayfalar.get(id))}”`, liste = l => l.slice(0, 5).map(ad).join(', ') + (l.length > 5 ? ` ve ${l.length - 5} tane daha` : ''), satir = (l, t) => l.length > 0 && el('p', {}, el('b', {}, `${l.length} ${t}: `), liste(l));
  if (!r.yaz.length) return bildir('Zaten aynı. Dosyada burada olmayan bir şey yok.');
  const bos = ![r.yeni, r.guncel, r.tasinan, r.silinen, r.donen, r.cift].some(l => l.length);
  const p = panel('Eşitlendi', satir(r.yeni, 'yeni not geldi'), satir(r.guncel, 'not güncellendi'), satir(r.tasinan, 'notun yeri değişti'), satir(r.silinen, 'not öbür tarafta silinmiş, burada da silindi'), bos && el('p', {}, 'Yazılarda fark yoktu.'),
    satir(r.donen, 'not bir tarafta silinmiş ama öbür tarafta yazılmış, silinmedi'),
    r.cift.length > 0 && el('p', {}, el('b', {}, `${r.cift.length} not iki tarafta da değişmiş: `), liste(r.cift.map(c => c.id)), '. Yeni hâli yerinde duruyor, öbür hâli hemen yanında ayrı duruyor. Bakıp birini silebilirsin.'),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', autofocus: true, onclick: () => p.close() }, 'Tamam'), el('button', { class: 'dug', onclick: guvenli(async () => { p.close(); await r.geri(); rafNo = 0; rafCiz(); bildir('Eşitleme geri alındı. Notların önceki hâlinde.'); }) }, 'Geri al')));
}
function geriYukle(y) {
  const n = y.sayfalar.filter(s => !s.silindi && s.ust !== d.PANO).length, h = y.sayfalar.filter(s => !s.silindi && s.ust === d.PANO).length, bitti = async (f, t) => { p.close(); await f(y); rafNo = 0; rafCiz(); bildir(t); };
  const p = panel('Yedekten geri yükle', el('p', {}, `Bu yedekte ${n} sayfa${h ? `, ${h} hızlı not` : ''} ve ${y.gorseller.length} görsel var${y.tarih ? `, ${neZaman(y.tarih)} alınmış` : ''}.`),
    el('p', {}, el('b', {}, 'Birleştir: '), 'şimdiki notların kalır, yedektekiler eklenir. Aynı not ikisinde de varsa en son yazdığın hâli durur.'),
    el('p', {}, el('b', {}, 'Yedekteki hâle dön: '), 'şimdiki notların yerine yalnız yedektekiler gelir. Önce şimdiki notlarının yedeği indirilir.'),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', autofocus: true, onclick: guvenli(() => bitti(yedek.birlestir, 'Yedek notlarınla birleştirildi.')) }, 'Birleştir'),
      el('button', { class: 'dug', onclick: guvenli(async () => { if (d.sayfalar.size && !await yedekVer('yedek', '-oncesi')) return bildir('Şimdiki notların yedeklenmeden dönülmedi.'); await bitti(yedek.yedegeDon, 'Yedekteki hâle dönüldü.'); }) }, 'Yedekteki hâle dön'))); p.classList.add('sandik');
}

// ---------- Başlangıç
addEventListener('popstate', () => { const id = location.hash.slice(2); document.querySelector('dialog[open]')?.close(); id && d.canli(d.sayfalar.get(id)) ? id !== acik?.id && ac(id, { yon: -1, gecmis: false }) : acik && rafaDon(false); });
d.degisince(m => { // başka pencerede yapılan değişiklik
  if (!acik) { if (!document.querySelector('dialog[open]') && !mesgul) rafCiz(); return; }
  if (!d.canli(d.sayfalar.get(acik.id))) { acik.kirli = false; acik = null; rafCiz(); return; }
  if ((m === acik.id || m === 'hepsi') && !acik.kirli) { const s = d.sayfalar.get(acik.id); if (s.ad !== acik.ad.value.trim() || temizle(s.govde) !== iceri().govde) { const i = acik.id; yerYaz(); masaCiz(i); kapakCiz(true); } } else postCiz();
});
odaKur(); tabletOda(); boyutla(); hareketYaz(); tamKur(bildir);
for (const a of ['raf', 'masa']) for (const t of ['aksam', 'gunduz']) new Image().src = odaResmi(a, oda(), t);
for (const a of ['mektup', 'kutu', 'zarfon', 'zarfarka', 'sandik', 'not0', 'not1', 'not2', 'not3']) new Image().src = `img/pn-${a}.webp`;
try { await d.ac(); history.replaceState({}, '', location.pathname); rafCiz(); karsila({ el, panel, az }); }
catch (e) { console.error(e); bildir('Notların deposu açılamadı. Uygulamanın başka penceresi açıksa kapatıp yeniden dene.', 'Yeniden dene', () => location.reload(), 0); }
if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) {
  const eski = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(console.error); kurulumNotu(bildir);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (eski) bildir('Yeni sürüm hazır.', 'Yenile', async () => { await kaydetSimdi(); location.reload(); }, 0); });
}
