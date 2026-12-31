// Telefon sürümü. Notlar, yedek, eşitleme ve temizlik bilgisayarla aynı dosyalardan gelir; burada yalnız telefonun ekranları var.
import * as d from './depo.js';
import { temizle, duzMetinden, markdown, ara, sorular, bekleyen, duz } from './metin.js';
import * as yedek from './yedek.js';
import * as ses from './ses.js';
import { cizimKoy } from './cizim.js';
import { tutma as tut, tutulan, yutTik, ver, yedekVer, kurulumNotu } from './dokun.js';
import { toparla as ortakToparla, listeYap } from './yazi.js';
import { oda, tema, odaKur, esya, ayarPaneli, karsila } from './ayar.js';

export const SURUM = '0.6.3';
const KAPAK = [['isik', 'Lambalar'], ['mutfak', 'Mutfak'], ['ahsap', 'Ahşap'], ['ergo', 'Koltuk'], ['renk', 'Renkler'], ['akustik', 'Hoparlör'], ['kumas', 'Kumaş'], ['bitki', 'Bitkiler'], ['masa', 'Çalışma masası']];
// Kitap çizimlerinin ölçüleri ve fotoğrafın yeri (uygulama.js ile aynı)
const KITAP = [{w:167,h:256,dip:250,foto:[36.4,26.3,113.4,134.2],aci:.71},{w:162,h:237,dip:231,foto:[34.6,25.4,110.3,124.1],aci:-.21},{w:165,h:266,dip:260,foto:[35.5,26.6,112.6,139.8],aci:.46},{w:164,h:246,dip:240,foto:[34.7,26.4,111.5,128.7],aci:-.54},{w:160,h:243,dip:237.2,foto:[33.8,25.6,108.4,126.9],aci:.55},{w:166,h:264,dip:257.7,foto:[35.6,26,112.8,137.8],aci:-.66},{w:163,h:238,dip:232.2,foto:[34.5,25.4,111,124.6],aci:.23},{w:163,h:257,dip:250.6,foto:[35.8,25.8,110.1,133.8],aci:-.78}];
const SIRA = 3, TAHTA = 14, K = document.documentElement;
const ekran = document.getElementById('ekran'), ustkat = document.getElementById('ustkat'), bildirimKutu = document.getElementById('bildirim'), odakYeri = document.getElementById('odak');
const az = { get matches() { return localStorage.getItem('nd-hareket') === '0'; } };
const hareketYaz = () => { K.dataset.hareket = az.matches ? 'kapali' : 'acik'; };
const bekle = ms => new Promise(r => setTimeout(r, ms));
const YUMUSAK = 'cubic-bezier(.22,.8,.25,1)';
let acik = null, mesgul = false, panoAcik = false;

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
const adi = s => s.ad.trim() || (s.ust ? 'Adsız sayfa' : 'Adsız konu');
const guvenli = f => async (...a) => { try { return await f(...a); } catch (e) { console.error(e); bildir(e.message || 'Bir şey ters gitti.'); } };

// ---------- Ekran ölçüsü: klavye açılınca görünen alan küçülür, sayfa onun içine sığar
const gorunen = window.visualViewport;
const OLCEK = .56; // kitapların ve rafların boyu
function boyutla() {
  let h = gorunen?.height ?? innerHeight; const t = gorunen?.offsetTop ?? 0;
  // iPhone ana ekrandan açılınca görünen boyu saat şeridi kadar eksik bildiriyor; klavye kapalıyken ekranın gerçek boyu alınır
  if (navigator.standalone && !acik?.odakta) { const tam = innerWidth < innerHeight ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height); if (tam > h && tam - h < 100) h = tam; }
  if (gorunen && gorunen.scale > 1.02) return; // parmakla büyütülmüşse düzen oynamasın
  K.style.setProperty('--vh', h + 'px'); K.style.setProperty('--vt', t + 'px');
  K.style.setProperty('--k', Math.min(innerWidth, 480) / 390 * OLCEK);
  if (acik?.odakta) requestAnimationFrame(imleciGoster);
}
let sonEn = 0;
addEventListener('resize', () => { boyutla(); if (Math.min(innerWidth, 480) !== sonEn) { sonEn = Math.min(innerWidth, 480); if (!acik && d.sayfalar.size) evCiz(); } });
gorunen?.addEventListener('resize', boyutla); gorunen?.addEventListener('scroll', boyutla);

let bildirimSaat;
function bildir(yazi, dugme, is, sure = 7000) {
  clearTimeout(bildirimSaat);
  bildirimKutu.replaceChildren(el('span', {}, yazi), dugme ? el('button', { onclick: guvenli(async () => { bildirimKutu.replaceChildren(); await is(); }) }, dugme) : '');
  if (sure) bildirimSaat = setTimeout(() => bildirimKutu.replaceChildren(), sure);
}
function panel(ad, ...ic) {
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
  const dis = e => { if (!m.contains(e.target)) { yutTik(); kapa(); } };
  const tus = e => { const b = [...m.children], i = b.indexOf(document.activeElement); if (e.key === 'Escape') kapa(); else if (e.key === 'ArrowDown') b[(i + 1) % b.length].focus(); else if (e.key === 'ArrowUp') b[(i - 1 + b.length) % b.length].focus(); else return; e.preventDefault(); e.stopPropagation(); };
  ustkat.append(m); m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
  addEventListener('pointerdown', dis, true); addEventListener('keydown', tus, true);
}
// iPhone klavyeyi yalnız dokunuşun içinde açar; asıl yazı alanı hazır olana kadar odak burada bekler
const klavyeAc = () => odakYeri.focus({ preventScroll: true });

// ---------- Oda: duvar, tahta ve kâğıt seçilen odaya ve ışığa uyar
function odaGiy() {
  odaKur(); const g = tema() === 'gunduz' ? '-gunduz' : '', ek = oda() === 'pembe' ? '-pembe' : '', s = localStorage.getItem('nd-duvar-' + oda()), renk = /^#[0-9a-f]{6}$/i.test(s || '') && K.dataset.duvar === 'boya' ? s : null;
  const koy = (a, r) => K.style.setProperty(a, `url(img/${r}.webp)`);
  K.toggleAttribute('data-renkli', !!renk); K.style.setProperty('--duvar', renk || 'transparent');
  koy('--duvar-resim', `tel-${K.dataset.duvar === 'tugla' ? 'tugla' : renk ? 'duvar' : 'oda'}${ek}-${tema()}`);
  koy('--tahta', 'tel-tahta' + ek + g); koy('--dolap', 'tel-dolap' + g); koy('--cetvel', 'tel-cetvel' + g); koy('--kutu', 'tel-kutu' + g); koy('--kagit-resim', 'tel-kagit' + g);
}

// ---------- Kapaklar
function kapagi(s) { for (let x = s, n = 0; x && n < 99; x = d.sayfalar.get(x.ust), n++) if (x.kapak) return x.kapak; return { c: 'isik' }; }
async function kapakAdresi(k) { return k.g ? await d.gorsel(k.g) : k.c === 'yok' ? '' : KAPAK.some(x => x[0] === k.c) ? `kapak/${k.c}.webp` : 'kapak/isik.webp'; }
const resim = (k, o = {}) => { const i = el('img', { alt: '', draggable: 'false', ...o }); kapakAdresi(k).then(a => { if (a) i.src = a; else i.hidden = true; }).catch(console.error); return i; };
const enAz = (secenek, say) => secenek.reduce((a, b) => say(b) < say(a) ? b : a);
function kapakSec(id) {
  const s = d.sayfalar.get(id), simdiki = kapagi(s);
  const sec = guvenli(async k => { await d.guncelle(id, { kapak: k }); p.close(); if (!acik) evCiz(); });
  const dosya = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: guvenli(async () => dosya.files[0] && sec({ g: await d.gorselEkle(dosya.files[0]) })) });
  const p = panel('Kapağı değiştir', el('div', { class: 'kapaklar' },
    KAPAK.map(([c, t]) => el('button', { 'aria-label': t, 'aria-pressed': String(simdiki.c === c), onclick: () => sec({ c }) }, el('img', { src: `kapak/${c}.webp`, alt: '' }))),
    simdiki.g && el('button', { 'aria-label': 'Kendi görselin', 'aria-pressed': 'true', onclick: () => p.close() }, resim(simdiki)),
    el('button', { onclick: () => sec({ c: 'yok' }), 'aria-pressed': String(simdiki.c === 'yok') }, 'Kapaksız')), dosya,
  el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: () => dosya.click() }, 'Kendi görselimi seç')));
}

// ---------- Ana ekran
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
function neZaman(t) {
  const a = new Date(t), b = new Date(), gun = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), f = Math.round((gun(b) - gun(a)) / 864e5);
  return f === 0 ? `Bugün ${String(a.getHours()).padStart(2, '0')}.${String(a.getMinutes()).padStart(2, '0')}` : f === 1 ? 'Dün' : `${a.getDate()} ${AY[a.getMonth()]}${a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : ''}`;
}
const soruSayisi = s => { const n = d.agac(s.id).reduce((t, x) => t + bekleyen(x), 0); return n ? el('span', { class: 'sayac', title: `${n} soru cevap bekliyor` }, n > 99 ? '99' : n, el('i', {}, '?')) : null; };
function kitapYap(s, i) {
  const n = s.renk & 7, b = KITAP[n], kp = kapagi(s), en = Math.min(innerWidth, 480), k = en / 390 * OLCEK, sutun = (en - 24) / SIRA, px = v => v * k + 'px';
  const [fx, fy, fw, fh] = b.foto, fs = `left:${px(fx)};top:${px(fy)};width:${px(fw)};height:${px(fh)};transform:rotate(${b.aci}deg)`, at = fy + fh + 4;
  const a = el('a', { class: 'kitap' + (n === 0 ? ' koyu' : ''), href: '#/' + s.id, 'data-id': s.id, draggable: 'false', style: `left:${12 + sutun * (i % SIRA) + (sutun - b.w * k) / 2}px;top:${300 * k - TAHTA - b.dip * k + 2}px;width:${px(b.w)};height:${px(b.h)}` },
    el('img', { class: 'cilt', src: esya('kitap' + n), alt: '', draggable: 'false' }),
    kp.c === 'yok' ? el('span', { class: 'harf', style: fs, 'aria-hidden': 'true' }, [...adi(s)][0].toLocaleUpperCase('tr')) : resim(kp, { class: 'foto', style: fs }),
    el('span', { class: 'ad' + (adi(s).length > 20 ? ' uzun' : ''), style: `top:${px(at)};height:${px(b.dip - at - 4)}` }, el('span', {}, adi(s))), soruSayisi(s));
  a.onclick = e => { e.preventDefault(); ac(s.id); };
  tutma(a, s.id, '.raflar .kitap', { menu: () => [['Aç', () => ac(s.id)], ['Kapağı değiştir', () => kapakSec(s.id)], ['Başka yere taşı', () => tasiPanel(s.id)], ['Sil', () => silSor(s.id), 'kirmizi']],
    yer: (x, r) => x < r.left + r.width / 2 ? 'once' : 'sonra', birak: async (hedef, y) => { const l = d.altlar(null).filter(z => z.id !== s.id); await d.tasi(s.id, null, l.findIndex(z => z.id === hedef) + (y === 'sonra' ? 1 : 0)); evCiz(); } });
  return a;
}
function evCiz() {
  const eskiYer = ekran.querySelector('.raflar')?.scrollTop || 0, eskiPano = ekran.querySelector('.ic-pano')?.scrollTop || 0, konu = d.altlar(null), sira = Math.max(2, Math.ceil((konu.length + 1) / SIRA));
  const kitap = konu.map(kitapYap), raflar = el('nav', { class: 'raflar', 'aria-label': 'Konularım' }, Array.from({ length: sira }, (_, i) => el('div', { class: 'sira' }, kitap.slice(i * SIRA, i * SIRA + SIRA), i === sira - 1 && kediYap(), !konu.length && i === 0 && el('div', { class: 'ilk-not' }, el('b', {}, 'İlk defterini aç'), 'Aşağıdaki sarı deftere bas, yazmaya başla.'))));
  const e = el('section', { class: 'ev' + (panoAcik ? ' pano-acik' : '') },
    el('header', {}, el('h1', {}, 'Not Defterim'),
      el('button', { class: 'esya', 'aria-label': 'Notlarda ara', onclick: araPanel }, el('img', { src: esya('tel-ara'), alt: '', width: 37, height: 40 })),
      el('button', { class: 'esya', 'aria-label': 'Ayarlar', onclick: ayarlar }, el('img', { src: esya('tel-ayar'), alt: '', width: 45, height: 40 }))),
    el('button', { class: 'pano-kagit', 'aria-expanded': String(panoAcik), onclick: () => panoYap(true) }, 'Pano'),
    raflar,
    el('div', { class: 'alt-raf' }, el('button', { class: 'yeni-konu', 'aria-label': 'Yeni konu', onclick: () => { klavyeAc(); guvenli(yeniKonu)(); } }, el('img', { src: esya('tel-yeni'), alt: '' })), el('button', { class: 'hizli-kagit', onclick: () => hizliNot() }, 'Hızlı not')),
    el('div', { class: 'perde', onclick: () => panoYap(false) }), panoCiz());
  kaydirKenar(e); ekran.replaceChildren(e); raflar.scrollTop = eskiYer; e.querySelector('.ic-pano').scrollTop = eskiPano; panoErisim(); document.title = 'Not Defterim'; return e;
}
async function yeniKonu() {
  const k = d.altlar(null), renk = enAz([0, 1, 2, 3, 4, 5, 6, 7], r => k.filter(s => s.renk === r).length), c = enAz(KAPAK.map(x => x[0]), c => k.filter(s => s.kapak?.c === c).length);
  const s = await d.yeni(null, { renk, kapak: { c } }); await ac(s.id);
}
let kediNo = 0;
function kediYap() {
  const no = ++kediNo, r = (n, c) => el('img', { src: esya('kedi-' + n), alt: '', class: c, draggable: 'false' }), b = el('button', { class: 'kedi', 'aria-label': 'Kedi' }, r('k00'), r('s', 'yuz-s'), r('h', 'yuz-h'));
  b.onclick = async () => { ses.mirilti(); b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop', 'mutlu'); const k = el('span', { class: 'kalp', 'aria-hidden': 'true' }, '♥'); b.append(k); setTimeout(() => k.remove(), 1500); await bekle(1900); b.classList.remove('mutlu'); };
  (async () => { while (no === kediNo) { await bekle(2400 + Math.random() * 3200); if (no !== kediNo || az.matches) return; b.classList.add('kirp'); await bekle(150); b.classList.remove('kirp'); } })();
  return b;
}
const ayarlar = () => {
  ayarPaneli({ el, panel, bildir, guvenli, az, hareketYaz, SURUM, odaYenile: () => { odaGiy(); if (!acik) evCiz(); }, rafCiz: () => { if (!acik) evCiz(); }, yaziYenile: async () => { if (!acik) evCiz(); }, kur: null });
  const p = [...document.querySelectorAll('dialog.ayarlar')].at(-1), satir = [...p.querySelectorAll('.satir')], tam = satir.find(s => s.textContent.startsWith('Tam ekran')); tam?.remove();
  p.querySelector('.surum').before(el('div', { class: 'satir' }, el('span', {}, 'Yedek ve eşitleme'), el('button', { class: 'dug', onclick: () => { p.close(); yedekPanel(); } }, 'Aç')));
};

// ---------- Pano: kenardaki kâğıttan açılan hızlı notlar
const panoda = id => d.sayfalar.get(id)?.ust === d.PANO;
const panoNotlari = () => d.altlar(d.PANO).reverse();
const notMetni = s => { const b = new DOMParser().parseFromString(s.govde, 'text/html').body; b.querySelectorAll('br').forEach(e => e.replaceWith('\n')); return [...b.children].map(p => p.textContent.replace(/\n$/, '')).join('\n'); };
let panoKapan = null;
function panoErisim() { const e = ekran.querySelector('.ev'); if (!e) return; for (const x of e.children) if (!x.matches('.pano,.perde')) x.inert = panoAcik; e.querySelector('.pano').inert = !panoAcik; }
function panoYap(a) {
  if (a === panoAcik) return; panoAcik = a; ses.sayfaSesi();
  const e = ekran.querySelector('.ev'); if (!e) return; e.classList.toggle('pano-acik', a); e.querySelector('.pano-kagit').setAttribute('aria-expanded', String(a)); panoErisim();
  panoKapan?.destroy(); panoKapan = null; if (a && 'CloseWatcher' in window) { panoKapan = new CloseWatcher(); panoKapan.onclose = () => { panoKapan = null; panoYap(false); }; } // Android'in geri tuşu
}
addEventListener('keydown', e => { if (e.key === 'Escape' && panoAcik && !('CloseWatcher' in window) && !document.querySelector('dialog[open],.menu')) panoYap(false); });
function panoCiz() {
  const l = panoNotlari(), son = [...d.sayfalar.values()].filter(s => d.canli(s) && !d.bosMu(s)).sort((a, b) => a.acildi < b.acildi ? 1 : -1).slice(0, 3), igne = ['#d6413f', '#2f78c4', '#e9b32c', '#1f9a90'];
  return el('aside', { class: 'pano', 'aria-label': 'Pano' }, el('div', { class: 'bas' }, el('h2', {}, 'Pano'), el('button', { class: 'kapat', 'aria-label': 'Panoyu kapat', onclick: () => panoYap(false) }, '×')),
    el('div', { class: 'ic-pano' }, l.map((s, i) => el('button', { class: `kagitcik r${s.renk & 3}`, 'data-id': s.id, style: `--e:${[-.7, .8, -.4, .6][i % 4]}deg;--igne:${igne[i % 4]}`, onclick: () => hizliNot(s.id) }, el('span', {}, duz(s.govde).slice(0, 200)), el('small', {}, neZaman(s.degisti)))),
      !l.length && el('p', { class: 'bos-pano' }, 'Henüz hızlı not yok.'),
      son.length > 0 && el('h3', {}, 'Son açılanlar'),
      son.map((s, i) => { const r = kapagi(s).c !== 'yok'; return el('a', { class: 'kart' + (r ? '' : ' resimsiz'), href: '#/' + s.id, style: `--igne:${igne[(i + 1) % 4]};transform:rotate(${[.5, -.6, .4][i]}deg)`, onclick: e => { e.preventDefault(); ac(s.id); } }, r && resim(kapagi(s)), el('b', {}, adi(s)), el('small', {}, neZaman(s.acildi))); })),
    el('button', { class: 'hizli-kagit', onclick: () => hizliNot() }, 'Hızlı not'));
}
// Ana ekranda sola çekince pano açılır, sağa çekince kapanır
function kaydirKenar(e) {
  let b = null; e.addEventListener('pointerdown', x => { b = x.pointerType === 'mouse' || x.target.closest('.basili') ? null : { x: x.clientX, y: x.clientY, id: x.pointerId }; });
  e.addEventListener('pointermove', x => { if (!b || x.pointerId !== b.id || tutulan.var) return; const dx = x.clientX - b.x, dy = x.clientY - b.y; if (Math.abs(dy) > 40) b = null; else if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.8) { b = null; if ((dx < 0) !== panoAcik) { yutTik(); panoYap(dx < 0); } } });
  for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, () => { b = null; });
}
function hizliNot(id = null) {
  const s0 = id && d.sayfalar.get(id), renk = s0 ? s0.renk & 3 : enAz([0, 1, 2, 3], r => panoNotlari().filter(s => (s.renk & 3) === r).length), g = el('textarea', { placeholder: 'Aklına geleni yaz, sonra bir deftere koyarsın', 'aria-label': 'Hızlı not', autofocus: true, maxlength: 20000 }); g.value = s0 ? notMetni(s0) : '';
  let son = g.value, saat = null, sira = Promise.resolve(), bitti = false;
  const yaz = () => { clearTimeout(saat); saat = null; const t = g.value.replace(/\s+$/, ''); if (bitti || t === (son ?? '').replace(/\s+$/, '')) return sira; son = t; return sira = sira.catch(() => {}).then(async () => { // yazarken de kaydeder
    if (!t.trim()) return; const v = { ad: t.trim().split('\n')[0].slice(0, 80), govde: duzMetinden(t.replace(/^\s*\n/, '')) }; if (id) await d.guncelle(id, v); else id = (await d.yeni(d.PANO, { renk, ...v })).id; }); };
  const hata = e => { console.error(e); bildir('Hızlı not kaydedilemedi. Uygulamayı kapatma, yeniden dene.', null, null, 0); son = null; };
  g.oninput = () => { saat ??= setTimeout(() => yaz().catch(hata), 350); }; const cik = () => { if (son !== null) yaz().catch(hata); }, gizle = () => { if (document.hidden) cik(); }; addEventListener('pagehide', cik); document.addEventListener('visibilitychange', gizle);
  const p = panel('Hızlı not', g, el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: () => p.close() }, s0 ? 'Tamam' : 'Panoya iliştir'),
    el('button', { class: 'dug', onclick: guvenli(async () => { await yaz(); if (!id || !g.value.trim()) return g.focus(); bitti = true; p.close(); koyPanel(id); }) }, 'Deftere koy'), s0 && el('button', { class: 'dug', onclick: guvenli(() => { bitti = true; p.close(); return panodanSil(id); }) }, 'Sil')));
  p.classList.add('hizli', 'ustte', 'r' + renk); g.setSelectionRange(g.value.length, g.value.length); g.focus({ preventScroll: true });
  p.addEventListener('close', () => { removeEventListener('pagehide', cik); document.removeEventListener('visibilitychange', gizle); const bos = !g.value.trim(); yaz().then(async () => { if (bitti) return; if (bos && id) return panodanSil(id); if (!acik) evCiz(); if (!s0 && id) { ses.patiSesi(); const k = ekran.querySelector('.pano-kagit'); if (!az.matches) k?.animate([{ transform: 'none' }, { transform: 'translateX(-9px) rotate(-4deg)', offset: .4 }, { transform: 'none' }], { duration: 480, easing: YUMUSAK }); if (!panoAcik) bildir('Panoya iliştirildi.', null, null, 2500); } }).catch(hata); });
}
async function panodanSil(id) { await d.sil(id); if (!acik) evCiz(); bildir('Hızlı not silindi.', 'Geri al', async () => { await d.geriAl(id); if (!acik) evCiz(); }, 12000); }
function koyPanel(id) {
  const sec = el('select', { 'aria-label': 'Hangi sayfaya' }), son = [...d.sayfalar.values()].filter(s => d.canli(s)).sort((a, b) => a.acildi < b.acildi ? 1 : -1)[0]; if (!son) { if (!acik) evCiz(); return bildir('Önce bir defter aç. Not panoda duruyor.'); }
  const gez = (u, n) => d.altlar(u).forEach(x => { sec.append(el('option', { value: x.id, selected: x.id === son.id }, '\u2003'.repeat(n) + adi(x))); gez(x.id, n + 1); }); gez(null, 0);
  const p = panel('Deftere koy', el('p', {}, 'Not, seçtiğin sayfanın sonuna eklenir ve panodan kalkar.'), sec, el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: guvenli(async () => { p.close(); await deftereKoy(id, sec.value); }) }, 'Koy'), el('button', { class: 'dug', onclick: () => p.close() }, 'Panoda kalsın'))); p.addEventListener('close', () => !acik && evCiz());
}
async function deftereKoy(id, sayfa) {
  const geri = await d.panodanKoy(id, sayfa); ses.sayfaSesi(); if (!acik) evCiz();
  bildir(`Not “${adi(d.sayfalar.get(sayfa))}” sayfasının sonuna eklendi.`, 'Geri al', async () => { if (!await geri()) return bildir('O sayfa bu arada değiştiği için geri alınamadı. Not sayfada duruyor.'); if (!acik) evCiz(); }, 12000);
}

// ---------- Basılı tutma: bırakınca menü, sürükleyince sıra değişir
const tutma = (a, id, secici, { menu: maddeler, yer, birak }) => tut(a, { secici, ustkat, kap: '.raflar,.kay', kilif: secici.includes('post') ? 'postlarim' : 'raflar', menuAc: (x, y) => menu(x, y, maddeler()), yer: (x, y, r) => yer(x, r), birak: (h, y) => h.dataset.id && guvenli(birak)(h.dataset.id, y) });

// ---------- Konu sayfası
const yerler = () => { try { return JSON.parse(localStorage.getItem('nd-yer')) || {}; } catch { return {}; } };
function yerYaz() { if (!acik) return; const y = yerler(); y[acik.id] = { ...y[acik.id], p: y[acik.id]?.p ?? 0, c: imlecSira() ?? y[acik.id]?.c ?? null, t: Math.round(acik.kay.scrollTop) }; localStorage.setItem('nd-yer', JSON.stringify(y)); }
async function bosuAt(id, hedef) { const s = d.sayfalar.get(id); if (s && d.bosMu(s) && !(hedef && d.yol(hedef).some(x => x.id === id))) await d.sil(id); }
async function birakAcik(hedef) { if (!acik) return; await kaydetSimdi(); if (acik.kirli) throw new Error('Bu sayfa kaydedilemedi, o yüzden açık bırakıldı.'); yerYaz(); await bosuAt(acik.id, hedef); }

async function ac(id, { yon = 1, gecmis = true } = {}) {
  if (mesgul || !d.canli(d.sayfalar.get(id))) return; mesgul = true;
  try {
    const ilk = !acik; await birakAcik(id);
    if (gecmis) history.pushState({ id }, '', '#/' + id);
    d.acildi(id).catch(console.error); panoAcik = false; panoKapan?.destroy(); panoKapan = null;
    ilk ? ses.acilisSesi() : ses.sayfaSesi(.05); konuCiz(id);
    if (!az.matches) acik.m.animate(ilk ? [{ opacity: 0, transform: 'translateY(26px) scale(.985)' }, { opacity: 1, transform: 'none' }] : [{ opacity: .3, transform: `translateX(${yon * 34}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: YUMUSAK });
    const s = d.sayfalar.get(id); if (!s.ad) acik.ad.focus({ preventScroll: true }); else { if (document.activeElement === odakYeri) odakYeri.blur(); acik.kay.scrollTop = yerler()[id]?.t ?? 0; }
  } finally { mesgul = false; }
}
async function rafaDon(gecmis = true) {
  if (mesgul) return; mesgul = true;
  try { await birakAcik(); if (gecmis) history.pushState({}, '', location.pathname); acik = null; const e = evCiz(); ses.sayfaSesi(.02); if (!az.matches) e.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); }
  finally { mesgul = false; }
}

function konuCiz(id) {
  const s = d.sayfalar.get(id), y = d.yol(id), kok = y[0]; acik = { id, kirli: false };
  const ad = el('textarea', { class: 'ad-yaz', rows: 1, placeholder: s.ust ? 'Alt başlığın adı' : 'Konunun adı', 'aria-label': 'Başlık', spellcheck: 'false', maxlength: 160, enterkeyhint: 'next' }); ad.value = s.ad;
  const akis = el('div', { class: 'akis', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Not', spellcheck: 'true', lang: 'tr', autocapitalize: 'sentences' }); akis.innerHTML = temizle(s.govde) || '<p><br></p>';
  const git = (h, t) => el('a', { href: h ? '#/' + h : '#', onclick: e => { e.preventDefault(); guvenli(() => h ? ac(h, { yon: -1 }) : rafaDon())(); } }, t);
  const ara_ = y.slice(0, -1), kisa = ara_.length > 1 ? [null, ...ara_.slice(-1)] : ara_;
  const m = el('section', { class: 'konu', style: `--cilt:url(${esya('kitap' + (kok.renk & 7))})` },
    el('header', {}, el('div', { class: 'cetvelim' }, el('nav', { class: 'yolum', 'aria-label': 'Yol' }, git(null, 'Konularım'), kisa.flatMap(x => [el('i', {}, '›'), x ? git(x.id, adi(x)) : el('i', {}, '…')])),
      el('button', { class: 'delik', 'aria-label': 'Seçenekler', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.right - 210, r.bottom + 6, [!s.ust && ['Kapağı değiştir', () => kapakSec(id)], ['Claude’a götür', claudePanel], ['Başka yere taşı', () => tasiPanel(id)], ['Sil', () => silSor(id), 'kirmizi']].filter(Boolean)); } }, el('span', { 'aria-hidden': 'true' }, '⋯'))),
      el('button', { class: 'zarfim', 'aria-label': 'Claude’a götür', onclick: guvenli(claudePanel) }, el('img', { src: esya('tel-zarf'), alt: '' }))),
    el('div', { class: 'kay' }, el('div', { class: 'defter' }, ad, akis, el('div', { class: 'postlarim' }))),
    el('div', { class: 'kutum', role: 'toolbar', 'aria-label': 'Yazı araçları' }, [['baslik', 'Başlık'], ['kalin', 'Kalın'], ['liste', 'Liste'], ['yapilacak', 'Yapılacak'], ['gorsel', 'Görsel']].map(([k, t]) => el('button', { 'data-k': k, tabindex: '-1', 'aria-pressed': k === 'gorsel' ? null : 'false', onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(), onclick: guvenli(() => alet[k]()) }, el('span', {}, t)))));
  Object.assign(acik, { m, ad, akis, kay: m.querySelector('.kay') });
  ekran.replaceChildren(m); document.title = adi(s) + ' · Not Defterim'; adBoyu(); editorKur(); postCiz(); gorselleriDoldur();
}
const adBoyu = () => { const a = acik.ad; if (!CSS.supports('field-sizing', 'content')) { a.style.height = 0; a.style.height = a.scrollHeight + 'px'; } };

const YAPRAK = ['#8fc4f2', '#f09aae', '#c3a6ee'];
function postCiz() {
  const p = acik.m.querySelector('.postlarim'), id = acik.id, k = d.altlar(id);
  p.replaceChildren(...k.map(s => {
    const n = d.altlar(s.id).length, kat = Math.min(3, n);
    const a = el('a', { class: 'post', 'data-id': s.id, href: '#/' + s.id, draggable: 'false', 'aria-label': adi(s) + (n ? `, içinde ${n} alt başlık` : '') }, YAPRAK.slice(0, kat).map((r, j) => el('i', { style: `background:${r};transform:translate(${(kat - j) * 5}px,${(kat - j) * 4}px)` })), el('img', { src: `img/post${s.renk % 6}.webp`, alt: '', draggable: 'false' }), el('span', { class: adi(s).length > 15 ? 'uzun' : null }, el('b', {}, adi(s))));
    a.onclick = e => { e.preventDefault(); guvenli(() => ac(s.id))(); };
    tutma(a, s.id, '.postlarim .post', { menu: () => [['Aç', () => ac(s.id)], ['Başka yere taşı', () => tasiPanel(s.id)], ['Sil', () => silSor(s.id), 'kirmizi']],
      yer: (x, r) => { const o = (x - r.left) / r.width; return o < .3 ? 'once' : o > .7 ? 'sonra' : 'icine'; },
      birak: async (h, t) => { if (t === 'icine') { await d.tasi(s.id, h); bildir(`“${adi(s)}” artık “${adi(d.sayfalar.get(h))}” içinde.`, 'Geri al', async () => { await d.tasi(s.id, id, k.findIndex(z => z.id === s.id)); if (acik) postCiz(); }); } else { const l = d.altlar(id).filter(z => z.id !== s.id); await d.tasi(s.id, id, l.findIndex(z => z.id === h) + (t === 'sonra' ? 1 : 0)); } if (acik) postCiz(); } });
    return a;
  }), el('button', { class: 'blok', onclick: () => { klavyeAc(); guvenli(async () => { await kaydetSimdi(); const y = await d.yeni(id, { renk: d.altlar(id).length % 6 }); await ac(y.id); })(); } }, '+  Alt başlık'));
}

// ---------- Yazma
const secim = () => { const s = getSelection(); return s.rangeCount && acik?.akis.contains(s.anchorNode) ? s : null; };
const blok = sec => { const s = secim(); let n = s?.anchorNode; if (n === acik.akis) n = n.childNodes[Math.min(s.anchorOffset, n.childNodes.length - 1)]; return (n?.nodeType === 1 ? n : n?.parentElement)?.closest(sec) ?? null; };
function odakla() { if (secim()) return acik.akis.focus({ preventScroll: true }); acik.akis.focus({ preventScroll: true }); const s = getSelection(), son = acik.akis.lastElementChild; if (son && !/^(FIGURE|ASIDE)$/.test(son.nodeName)) { s.selectAllChildren(son); s.collapseToEnd(); } }
const kom = (k, v) => document.execCommand(k, false, v);
const toparla = () => ortakToparla(acik.akis, el);
const alet = {
  baslik() { odakla(); if (blok('li')) { kom('insertUnorderedList'); toparla(); } kom('formatBlock', blok('h2') ? 'p' : 'h2'); degisti(); },
  kalin() { odakla(); if (!blok('h2')) kom('bold'); degisti(); },
  liste() { liste(false); }, yapilacak() { liste(true); },
  gorsel() { const a = acik, s = secim(), r = s && s.getRangeAt(0).cloneRange(), f = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: guvenli(async () => { try { if (acik !== a) return; if (r?.startContainer.isConnected) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } for (const x of f.files) await gorselKoy(x); } finally { f.remove(); } }) }); document.body.append(f); f.click(); }
};
function liste(yap) { odakla(); listeYap(acik.akis, blok, el, yap); degisti(); }
async function gorselKoy(dosya) {
  const a = acik, sonra0 = secim() ? blok('p,h2,ul,figure') : a.akis.lastElementChild, id = await d.gorselEkle(dosya); if (acik !== a) return; let sonra = sonra0; while (sonra?.nextElementSibling?.nodeName === 'ASIDE') sonra = sonra.nextElementSibling;
  const f = el('figure', { 'data-g': id, 'data-w': 300 }), p = el('p', {}, el('br')), bos = sonra && sonra.nodeName === 'P' && !sonra.textContent;
  if (sonra?.isConnected) sonra.after(f); else a.akis.append(f); if (bos) sonra.remove();
  if (!f.nextElementSibling || f.nextElementSibling.nodeName === 'FIGURE') f.after(p);
  await gorselleriDoldur(); if (acik !== a) return; const i = f.querySelector('img'), oran = i?.naturalHeight / i?.naturalWidth; if (oran) f.dataset.w = Math.round(Math.min(300, 300 / oran)); fotoKur(f); // bilgisayarda da aynı ölçüde görünsün
  const s = f.nextElementSibling; getSelection().collapse(s && !/^(FIGURE|ASIDE)$/.test(s.nodeName) ? s : p, 0); degisti(); f.scrollIntoView({ block: 'nearest' });
}
// Bilgisayarda verilen yer ve boy sayfada olduğu gibi durur; telefonda yalnız ekrana sığacak kadar gösterilir
function fotoKur(f) {
  f.contentEditable = 'false'; f.querySelectorAll('button').forEach(b => b.remove()); const i = f.querySelector('img'), w = +f.dataset.w || 300; if (i) i.style.width = w + 'px';
  f.append(el('button', { class: 'foto-sil', type: 'button', tabindex: '-1', 'aria-label': 'Fotoğrafı kaldır', onclick: e => { e.stopPropagation(); fotoSil(f); } }, '×')); cizimKoy(f);
}
function fotoSil(f) {
  const y = f.cloneNode(true), sonra = f.nextElementSibling, a = acik; f.remove(); degisti();
  bildir('Fotoğraf kaldırıldı.', 'Geri al', () => { if (acik !== a) return; y.classList.remove('secili'); sonra?.isConnected ? sonra.before(y) : a.akis.append(y); fotoKur(y); degisti(); });
}
async function gorselleriDoldur() {
  const a = acik; a.akis.querySelectorAll('aside').forEach(x => { x.contentEditable = 'false'; });
  await Promise.all([...a.akis.querySelectorAll('figure')].map(async f => { if (f.querySelector('img')) return fotoKur(f); const i = el('img', { alt: 'Görsel', draggable: 'false' }); f.replaceChildren(i); fotoKur(f); const u = await d.gorsel(f.dataset.g); if (!u) { i.alt = 'Görsel bulunamadı'; return; } i.src = u; await i.decode().catch(() => {}); cizimKoy(f); }));
}
// Yapıştırılan yazıdaki soru işareti başka yerde de duruyorsa iki kez sayılmasın
function yapisan(z) {
  if (!/data-s=/.test(z)) return z; const b = new DOMParser().parseFromString(z, 'text/html').body, baska = [...d.sayfalar.values()].filter(s => s.id !== acik.id && !s.silindi).map(s => s.govde).join('');
  for (const e of b.querySelectorAll('[data-s]')) if (acik.akis.querySelector(`[data-s="${e.dataset.s}"]`) || baska.includes(`data-s="${e.dataset.s}"`)) e.nodeName === 'ASIDE' ? e.remove() : e.replaceWith(...e.childNodes);
  return b.innerHTML;
}
const basta = l => { const s = getSelection(), r = document.createRange(); r.selectNodeContents(l); r.setEnd(s.anchorNode, s.anchorOffset); return !r.toString(); };
const bosluk = () => acik.akis.classList.toggle('bossa', !acik.akis.textContent && !acik.akis.querySelector('figure,ul,h2,aside'));
function editorKur() {
  const { ad, akis, kay, m } = acik, a = acik; kom('defaultParagraphSeparator', 'p'); kom('styleWithCSS', false);
  ad.oninput = () => { if (/\n/.test(ad.value)) ad.value = ad.value.replace(/\s*\n\s*/g, ' '); adBoyu(); degisti(); };
  ad.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); akis.focus(); getSelection().collapse(akis.firstChild, 0); } };
  akis.addEventListener('focus', () => { a.odakta = true; m.classList.add('yaziyor'); requestAnimationFrame(() => acik === a && imleciGoster()); });
  akis.addEventListener('blur', () => { a.odakta = false; setTimeout(() => { if (!a.odakta) m.classList.remove('yaziyor'); }, 120); });
  akis.oninput = () => { akis.querySelector('.secili')?.classList.remove('secili'); degisti(); };
  // Telefon klavyeleri tuş adını söylemez, ne yapılacağını söyler
  akis.addEventListener('beforeinput', e => {
    if (/^format(Italic|Underline)$/.test(e.inputType)) return e.preventDefault();
    if (e.inputType === 'insertParagraph') setTimeout(() => { if (acik !== a) return; const l = blok('ul.yap > li'); if (l && !l.textContent) l.dataset.b = '0'; if (blok('h2') && !blok('h2').textContent) kom('formatBlock', 'p'); });
    if (e.inputType === 'deleteContentBackward') { const s = secim(), l = blok('li'); if (l && s.isCollapsed && basta(l)) { e.preventDefault(); setTimeout(() => { if (acik !== a) return; kom('insertUnorderedList'); toparla(); degisti(); }); } }
  });
  // Kutucuğa, fotoğrafa ya da soru kâğıdına dokunmak klavyeyi açmaz
  let ilk = null; const dokun = (t, x) => {
    if (t.closest('.foto-sil')) return false; const f = t.closest('figure'); akis.querySelectorAll('.secili').forEach(e => e !== f && e.classList.remove('secili')); if (f) { f.classList.toggle('secili'); return true; }
    const k = t.closest('aside'); if (k) { k.classList.toggle('acik'); return true; }
    const l = t.closest('ul.yap > li'); if (l && x - l.getBoundingClientRect().left < 33) { l.dataset.b = l.dataset.b === '1' ? '0' : '1'; if (l.dataset.b === '1') ses.patiSesi(); degisti(); return true; } return false;
  };
  akis.addEventListener('touchstart', e => { const t = e.touches[0]; ilk = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, z: Date.now() } : null; }, { passive: true });
  akis.addEventListener('touchend', e => { const t = e.changedTouches[0]; if (ilk && Math.hypot(t.clientX - ilk.x, t.clientY - ilk.y) < 10 && Date.now() - ilk.z < 500 && dokun(e.target, t.clientX)) e.preventDefault(); ilk = null; });
  akis.addEventListener('mousedown', e => { if (!e.button && dokun(e.target, e.clientX)) e.preventDefault(); });
  akis.addEventListener('dragstart', e => e.preventDefault());
  akis.onpaste = guvenli(async e => {
    e.preventDefault(); const c = e.clipboardData, r = [...c.files].filter(f => f.type.startsWith('image/')); if (r.length) { for (const f of r) await gorselKoy(f); return; }
    const h = c.getData('text/html'), t = c.getData('text/plain'), z = yapisan((h && temizle(h)) || duzMetinden(t)), tek = z.match(/^<p>((?:(?!<p>)[\s\S])*)<\/p>$/);
    kom('insertHTML', blok('h2') ? duzMetinden(t.replace(/\s*\n\s*/g, ' ')).slice(3, -4) : tek ? tek[1] : z); toparla(); await gorselleriDoldur(); if (acik === a) degisti();
  });
  m.querySelector('.defter').addEventListener('click', e => { if (e.target.matches('.defter')) odakla(); });
  let s = null; kay.addEventListener('scroll', () => { s ??= setTimeout(() => { s = null; if (acik === a) yerYaz(); }, 500); }, { passive: true }); bosluk();
}
document.addEventListener('selectionchange', () => {
  if (!acik || !secim()) return; const h = !!blok('h2'), u = blok('ul'), v = { baslik: h, kalin: !h && document.queryCommandState('bold'), liste: !!u && !u.classList.contains('yap'), yapilacak: !!u?.classList.contains('yap') };
  for (const k in v) acik.m.querySelector(`[data-k=${k}]`).setAttribute('aria-pressed', v[k]);
});
function imlecSira() { const s = secim(); if (!s) return null; const r = document.createRange(); r.selectNodeContents(acik.akis); r.setEnd(s.anchorNode, s.anchorOffset); let n = r.toString().length; for (const k of acik.akis.querySelectorAll('aside')) if (r.comparePoint(k, 0) <= 0 && r.intersectsNode(k)) n -= k.textContent.length; return Math.max(0, n); }
function imleciGoster() { // yazılan satır klavyenin ve kutunun üstünde kalsın
  if (!acik?.odakta) return; const s = secim(); if (!s) return; const r = s.getRangeAt(0); let q = r.getClientRects()[0]; if (!q) { let n = r.startContainer; if (n.nodeType === 1 && n.childNodes[r.startOffset]?.nodeType === 1) n = n.childNodes[r.startOffset]; q = (n.nodeType === 1 ? n : n.parentElement).getBoundingClientRect(); q = { top: q.top, bottom: Math.min(q.bottom, q.top + 27) }; }
  const k = acik.kay.getBoundingClientRect(); if (q.bottom > k.bottom - 14) acik.kay.scrollTop += q.bottom - k.bottom + 26; else if (q.top < k.top + 8) acik.kay.scrollTop -= k.top - q.top + 26;
}

// ---------- Otomatik kayıt
let kayitSaat = null;
function degisti() { if (!acik) return; toparla(); bosluk(); acik.kirli = true; imleciGoster(); kayitSaat ??= setTimeout(kaydetSimdi, 400); }
const iceri = () => ({ ad: acik.ad.value.trim(), govde: temizle(acik.akis.innerHTML).replace(/^(<p><br><\/p>)+$/, '') });
let kayitHatasi = false;
async function kaydetSimdi() {
  clearTimeout(kayitSaat); kayitSaat = null; const a = acik; if (!a?.kirli) { await a?.is; return; } a.kirli = false; a.suren = (a.suren || 0) + 1;
  try {
    await (a.is = d.guncelle(a.id, iceri()).finally(() => a.suren--)); if (!a.kirli && !a.suren) localStorage.removeItem('nd-taslak'); if (kayitHatasi) { kayitHatasi = false; bildir('Yazdıkların kaydedildi.', null, null, 2500); }
    if (acik === a) { document.title = adi(d.sayfalar.get(a.id)) + ' · Not Defterim'; yerYaz(); }
  } catch (e) { console.error(e); a.is = null; a.kirli = true; if (acik === a) { taslakYaz(); kayitSaat ??= setTimeout(kaydetSimdi, 3000); } kayitHatasi = true; bildir('Son yazdıkların kaydedilemedi. Uygulamayı kapatma, yeniden deniyorum.', null, null, 0); }
}
// Kayıt bitmeden uygulama kapanırsa son yazı buradan geri gelir; taslak ancak kayıt gerçekten bitince silinir
function taslakYaz() { if (acik?.kirli || acik?.suren) try { localStorage.setItem('nd-taslak', JSON.stringify({ id: acik.id, ...iceri(), degisti: d.simdi() })); } catch (e) { console.error(e); } }
const cikis = () => { taslakYaz(); yerYaz(); kaydetSimdi(); };
addEventListener('pagehide', cikis); document.addEventListener('visibilitychange', () => { if (document.hidden) cikis(); });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); kaydetSimdi(); } });

// ---------- Silme ve taşıma
function silSor(id) {
  const s = d.sayfalar.get(id), n = d.agac(id).length - 1;
  const p = panel('Silinsin mi?', el('p', {}, `“${adi(s)}”${n ? ` ve içindeki ${n} alt başlık` : ''} silinecek. İstersen sonra Ayarlar’daki Yedek’ten geri alırsın.`), el('div', { class: 'dugmeler' }, el('button', { class: 'dug tehlike', onclick: guvenli(async () => {
    p.close(); if (acik) await kaydetSimdi(); await d.sil(id); const ic = acik && !d.canli(d.sayfalar.get(acik.id));
    if (ic) s.ust ? await ac(s.ust, { yon: -1 }) : await rafaDon(); else acik ? postCiz() : evCiz();
    bildir(`“${adi(s)}” silindi.`, 'Geri al', async () => { await d.geriAl(id); acik ? postCiz() : evCiz(); }, 12000);
  }) }, 'Sil'), el('button', { class: 'dug', autofocus: true, onclick: () => p.close() }, 'Vazgeç')));
}
function tasiPanel(id) {
  const s = d.sayfalar.get(id), yasak = new Set(d.agac(id).map(x => x.id)), sec = el('select', { 'aria-label': 'Nereye' }, el('option', { value: '' }, 'Raf (ayrı bir konu olsun)'));
  const gez = (u, n) => d.altlar(u).forEach(x => { if (yasak.has(x.id)) return; sec.append(el('option', { value: x.id, selected: x.id === s.ust }, '\u2003'.repeat(n) + adi(x))); gez(x.id, n + 1); }); gez(null, 0);
  const p = panel('Başka yere taşı', el('p', {}, `“${adi(s)}” şunun içine taşınsın:`), sec, el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: guvenli(async () => { p.close(); await kaydetSimdi(); if ((sec.value || null) !== s.ust) await d.tasi(id, sec.value || null); if (acik) { const t = acik.kay.scrollTop; konuCiz(acik.id); acik.kay.scrollTop = t; } else evCiz(); }) }, 'Taşı')));
}

// ---------- Arama
function araPanel() {
  const g = el('input', { class: 'ara-kutu', type: 'search', placeholder: 'Bir kelime yaz', 'aria-label': 'Aranacak kelime', autofocus: true, enterkeyhint: 'search' }), l = el('ul', { class: 'sonuc' });
  const bul = () => { const s = ara(g.value).filter(x => d.canli(x.s) || (panoda(x.s.id) && !x.s.silindi)).slice(0, 40); l.replaceChildren(...s.map(x => el('li', {}, el('button', { onclick: () => { p.close(); panoda(x.s.id) ? hizliNot(x.s.id) : ac(x.s.id); } }, el('b', {}, adi(x.s)), panoda(x.s.id) ? el('small', {}, 'Panoda') : x.s.ust && el('small', {}, d.yol(x.s.ust).map(adi).join(' › ')), el('small', {}, x.ozet)))), ...(g.value.trim() && !s.length ? [el('li', {}, 'Bu kelime hiçbir notta geçmiyor.')] : [])); };
  g.oninput = bul; g.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); g.blur(); } };
  const p = panel('Notlarda ara', g, l); p.classList.add('ustte'); g.focus({ preventScroll: true });
}

// ---------- Claude'a götür
async function kopyala(t, kap) {
  try { await navigator.clipboard.writeText(t); } catch (e) { const g = el('textarea', { style: 'position:fixed;opacity:0;font-size:16px', readonly: true }); g.value = t; kap.append(g); g.select(); g.setSelectionRange(0, t.length); const o = document.execCommand('copy'); g.remove(); if (!o) { console.error(e); throw new Error('Kopyalanamadı. ".md dosyası indir" düğmesini dene.'); } }
}
async function claudePanel() {
  await kaydetSimdi(); const kok = acik.id, secili = new Set(d.agac(kok).map(s => s.id)), l = el('ul', { class: 'agac' }), say_ = el('p', { style: 'margin-top:12px' });
  const hepsi = d.agac(kok).flatMap(s => sorular(s.govde).map(q => ({ ...q, s }))), acikS = hepsi.filter(q => !q.tamam), sorulan = new Set(acikS.filter(q => !q.cevap)), eskiler = hepsi.some(q => q.cevap);
  const soruL = el('ul', { class: 'sorular' }, acikS.map(q => { const i = el('input', { type: 'checkbox', checked: sorulan.has(q), onchange: () => { i.checked ? sorulan.add(q) : sorulan.delete(q); yenile(); } }); return el('li', {}, el('label', {}, i, el('span', {}, q.soru || `“${q.cumle}”`, q.cevap && el('small', {}, 'Cevabı var, henüz kapatmadın')))); }));
  const eski = el('input', { type: 'checkbox' }), yaz = () => markdown(kok, secili, { sorular: acikS.filter(q => sorulan.has(q)), cevap: eski.checked }), kutular = new Map();
  const gez = (s, n) => { const i = el('input', { type: 'checkbox', checked: true, onchange: () => { d.agac(s.id).forEach(x => { i.checked ? secili.add(x.id) : secili.delete(x.id); kutular.get(x.id).checked = i.checked; }); yenile(); } }); kutular.set(s.id, i); l.append(el('li', { style: `padding-left:${Math.min(n, 5) * 20}px` }, el('label', {}, i, adi(s)))); d.altlar(s.id).forEach(a => gez(a, n + 1)); };
  gez(d.sayfalar.get(kok), 0);
  const kopya = el('button', { class: 'dug ana', onclick: guvenli(async () => { await kopyala(yaz(), p); p.close(); bildir('Kopyalandı. Claude’a yapıştırabilirsin.'); }) }, 'Kopyala');
  const dosya = el('button', { class: 'dug', onclick: guvenli(async () => { const ad = adi(d.sayfalar.get(secili.size === 1 ? [...secili][0] : kok)).replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').trim().slice(0, 80); if (await ver(ad + '.md', yaz(), 'text/markdown')) p.close(); }) }, '.md indir');
  const yenile = () => { const g = [...secili].some(id => /<figure/.test(d.sayfalar.get(id).govde)), n = sorulan.size; say_.textContent = secili.size || n ? `${[n && `${n} soru`, secili.size && `${secili.size} sayfa`].filter(Boolean).join(', ')} seçili.${g ? ' Görseller metinle gitmez, yerleri işaretlenir.' : ''}` : 'En az bir soru ya da sayfa seç.'; kopya.disabled = dosya.disabled = !secili.size && !n; };
  const p = panel('Claude’a götür', acikS.length > 0 && el('h3', {}, 'Sorularım'), acikS.length > 0 && soruL, acikS.length > 0 && el('h3', {}, 'Notlarım'), l, eskiler && el('label', { class: 'eskiler' }, eski, 'Claude’un eski cevaplarını da ekle'), say_, el('div', { class: 'dugmeler' }, kopya, dosya)); p.classList.add('gotur'); yenile();
}

// ---------- Yedek ve eşitleme
const evde = () => { if (!acik) evCiz(); };
function yedekPanel() {
  const son = localStorage.getItem('nd-yedek'), sl = d.silinenler(), sec = (sinif, is) => { const f = el('input', { type: 'file', accept: '.json,application/json', class: sinif, hidden: true, onchange: guvenli(async () => { const x = f.files[0]; f.value = ''; if (x) await is(yedek.yedekOku(await x.text())); }) }); return f; };
  const dosya = sec('ye-dosya', y => { p.close(); geriYukle(y); }), esDosya = sec('es-dosya', async y => { const r = await yedek.dosyadanEsitle(y); p.close(); evde(); esSonuc(r); });
  const p = panel('Yedek ve eşitleme',
    el('p', {}, son ? `Son yedeğin: ${neZaman(son)}.` : 'Henüz yedek almadın.', ' Notların yalnız bu telefonda durduğu için arada bir yedek al.'),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', onclick: guvenli(async () => { if (!await yedekVer('yedek')) return; localStorage.setItem('nd-yedek', d.simdi()); p.close(); bildir('Yedek dosyası verildi.'); }) }, 'Yedek al'), el('button', { class: 'dug', onclick: () => dosya.click() }, 'Yedekten geri yükle')), dosya,
    el('h3', {}, 'Bilgisayarla eşitle'), el('p', {}, 'Burada “Dışarı ver”, dosyayı bilgisayara taşı, orada “Dosyadan eşitle”. Dönerken aynısını tersine yap.'),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug', onclick: guvenli(async () => { if (!await yedekVer('esitleme')) return; p.close(); bildir('Eşitleme dosyası verildi. Bilgisayarda Yedek sandığından “Dosyadan eşitle” ile aç.', null, null, 10000); }) }, 'Dışarı ver'), el('button', { class: 'dug', onclick: () => esDosya.click() }, 'Dosyadan eşitle')), esDosya,
    sl.length > 0 && el('h3', {}, 'Silinenler'), sl.map(s => { const r = el('div', { class: 'satir' }, el('span', {}, adi(s), el('br'), el('small', {}, neZaman(s.silindi) + ' silindi')), el('button', { class: 'dug', onclick: guvenli(async () => { await d.geriAl(s.id); r.remove(); evde(); }) }, 'Geri al')); return r; })); p.classList.add('sandik');
}
function esSonuc(r) {
  const ad = id => `“${adi(d.sayfalar.get(id))}”`, liste = l => l.slice(0, 5).map(ad).join(', ') + (l.length > 5 ? ` ve ${l.length - 5} tane daha` : ''), satir = (l, t) => l.length > 0 && el('p', {}, el('b', {}, `${l.length} ${t}: `), liste(l));
  if (!r.yaz.length) return bildir('Zaten aynı. Dosyada burada olmayan bir şey yok.');
  const bos = ![r.yeni, r.guncel, r.tasinan, r.silinen, r.donen, r.cift].some(l => l.length);
  const p = panel('Eşitlendi', satir(r.yeni, 'yeni not geldi'), satir(r.guncel, 'not güncellendi'), satir(r.tasinan, 'notun yeri değişti'), satir(r.silinen, 'not öbür tarafta silinmiş, burada da silindi'), bos && el('p', {}, 'Yazılarda fark yoktu.'),
    satir(r.donen, 'not bir tarafta silinmiş ama öbür tarafta yazılmış, silinmedi'),
    r.cift.length > 0 && el('p', {}, el('b', {}, `${r.cift.length} not iki tarafta da değişmiş: `), liste(r.cift.map(c => c.id)), '. Yeni hâli yerinde duruyor, öbür hâli hemen yanında ayrı duruyor. Bakıp birini silebilirsin.'),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', autofocus: true, onclick: () => p.close() }, 'Tamam'), el('button', { class: 'dug', onclick: guvenli(async () => { p.close(); await r.geri(); evde(); bildir('Eşitleme geri alındı. Notların önceki hâlinde.'); }) }, 'Geri al')));
}
function geriYukle(y) {
  const n = y.sayfalar.filter(s => !s.silindi && s.ust !== d.PANO).length, h = y.sayfalar.filter(s => !s.silindi && s.ust === d.PANO).length, bitti = async (f, t) => { p.close(); await f(y); evde(); bildir(t); };
  const p = panel('Yedekten geri yükle', el('p', {}, `Bu yedekte ${n} sayfa${h ? `, ${h} hızlı not` : ''} ve ${y.gorseller.length} görsel var${y.tarih ? `, ${neZaman(y.tarih)} alınmış` : ''}.`),
    el('p', {}, el('b', {}, 'Birleştir: '), 'şimdiki notların kalır, yedektekiler eklenir. Aynı not ikisinde de varsa en son yazdığın hâli durur.'),
    el('p', {}, el('b', {}, 'Yedekteki hâle dön: '), 'şimdiki notların yerine yalnız yedektekiler gelir. Önce şimdiki notlarının yedeği verilir.'),
    el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', autofocus: true, onclick: guvenli(() => bitti(yedek.birlestir, 'Yedek notlarınla birleştirildi.')) }, 'Birleştir'),
      el('button', { class: 'dug', onclick: guvenli(async () => { if (d.sayfalar.size && !await yedekVer('yedek', '-oncesi')) return bildir('Şimdiki notların yedeklenmeden dönülmedi.'); await bitti(yedek.yedegeDon, 'Yedekteki hâle dönüldü.'); }) }, 'Yedekteki hâle dön'))); p.classList.add('sandik');
}

// ---------- Başlangıç
addEventListener('popstate', guvenli(async () => {
  const id = location.hash.slice(2), p = document.querySelector('dialog[open]'), geri = () => history.pushState(acik ? { id: acik.id } : {}, '', acik ? '#/' + acik.id : location.pathname);
  document.querySelector('.menu')?.remove(); if (p) { p.close(); return geri(); } if (panoAcik) { panoYap(false); return geri(); }
  id && d.canli(d.sayfalar.get(id)) ? id !== acik?.id && await ac(id, { yon: -1, gecmis: false }) : acik && await rafaDon(false);
}));
d.degisince(m => { // başka pencerede yapılan değişiklik
  if (!acik) { if (!document.querySelector('dialog[open],.menu') && !mesgul && !tutulan.var) evCiz(); return; }
  if (!d.canli(d.sayfalar.get(acik.id))) { acik.kirli = false; acik = null; evCiz(); return; }
  if ((m === acik.id || m === 'hepsi') && !acik.kirli) { const s = d.sayfalar.get(acik.id); if (s.ad !== acik.ad.value.trim() || temizle(s.govde) !== iceri().govde) { const t = acik.kay.scrollTop; konuCiz(acik.id); acik.kay.scrollTop = t; } } else postCiz();
});
sonEn = Math.min(innerWidth, 480); boyutla(); odaGiy(); hareketYaz();
try { await d.ac(); history.replaceState({}, '', location.pathname); evCiz(); if (localStorage.getItem('nd-ad')) karsila({ el, panel, az }); }
catch (e) { console.error(e); bildir('Notların deposu açılamadı. Uygulama başka yerde de açıksa kapatıp yeniden dene.', 'Yeniden dene', () => location.reload(), 0); }
if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) {
  const eski = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(console.error); kurulumNotu(bildir);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (eski) bildir('Yeni sürüm hazır.', 'Yenile', async () => { await kaydetSimdi(); location.reload(); }, 0); });
}
