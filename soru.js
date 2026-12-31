// Aklıma takılanlar: cümleyi soru olarak işaretleme, Claude'un cevabını kâğıt olarak saklama
import { sayfalar } from './depo.js';
import { temizle, cevapTemiz, cevaptan, mdHtml } from './metin.js';
import * as ses from './ses.js';

// Basılan yerde parmak ya da fare kalkınca çalışır; tıklama yarım kalırsa sonraki tıklamaya sarkmaz
export function tiklaninca(is) {
  const s = new AbortController(), o = { capture: true, signal: s.signal }; addEventListener('click', () => { s.abort(); setTimeout(is); }, o); setTimeout(() => addEventListener('pointerdown', () => s.abort(), o)); addEventListener('pointercancel', () => s.abort(), o);
}
export function soruMasasi({ el, menu, panel, bildir, degisti, guvenli, acik: ac, olcu, secim, blok, imleciGoster, sayfaAc, hareketsiz, neZaman }) {
  const kimlik = () => crypto.randomUUID().slice(0, 12);
  const akis = () => ac().akis, bul = (t, id) => [...akis().querySelectorAll(`${t}[data-s="${id}"]`)], kutu = id => bul('aside', id)[0];
  const parca = (a, t) => [...(a?.children || [])].find(c => c.nodeName === t), yazi = (a, t) => parca(a, t)?.textContent.trim() || '';
  const ust = n => { while (n && n.parentNode !== akis()) n = n.parentNode; return n; };
  const tamamMi = id => bul('', id).some(e => e.dataset.t === '1'), tamamYap = (id, t) => bul('', id).forEach(e => { if (t) e.dataset.t = '1'; else delete e.dataset.t; });
  const yer = r => { const s = ac().m.getBoundingClientRect(); return { x: (r.left - s.left) / olcu(), y: (r.top - s.top) / olcu(), sag: (r.right - s.left) / olcu(), alt: (r.bottom - s.top) / olcu() }; };
  let kagit = null, balon = null, yazan = null;

  // Yazıdaki işaretleri, sorunun kutusunu ve "?" rozetini birbirine uydurur; her değişiklikten sonra çalışır
  function kur() {
    const a = akis(); if (!a.querySelector('[data-s]')) return;
    const son = new Map(); a.querySelectorAll('mark:not([data-s])').forEach(m => m.replaceWith(...m.childNodes));
    for (const m of a.querySelectorAll('mark[data-s]')) if (m.textContent.replace(/\u200b/g, '').trim()) son.set(m.dataset.s, m); else m.replaceWith(...m.childNodes);
    for (const r of a.querySelectorAll('i.im')) { const m = son.get(r.dataset.s); if (!m || r.previousSibling !== m || r.closest('aside')) r.remove(); }
    for (const [id, m] of son) {
      if (m.nextSibling?.className !== 'im') m.after(el('i', { class: 'im', 'data-s': id, contenteditable: 'false', role: 'button', 'aria-label': 'Soru', title: 'Soruyu aç' }));
      const r = m.nextSibling; if (!r.nextSibling || r.nextSibling.nodeName === 'BR') r.after('\u200b');
      const t = tamamMi(id); tamamYap(id, t);
    }
    const gorulen = new Set();
    for (const k of a.querySelectorAll('aside[data-s]')) {
      if (gorulen.has(k.dataset.s)) k.dataset.s = kimlik(); const id = k.dataset.s, m = son.get(id); gorulen.add(id);
      if (!yazi(k, 'Q') && !parca(k, 'SECTION')) { k.remove(); continue; }
      k.contentEditable = 'false'; k.classList.toggle('tek', !m); k.classList.toggle('cevapli', !!parca(k, 'SECTION')); k.classList.toggle('anladim', !!yazi(k, 'CITE'));
      const imza = [!m, k.dataset.t, k.dataset.d, !!parca(k, 'SECTION')].join(); if (k.imza !== imza || !k.querySelector(':scope > .sus') !== (!!m && !parca(k, 'SECTION'))) {
      k.imza = imza; k.querySelectorAll(':scope > .sus').forEach(e => e.remove());
      if (!m) k.prepend(el('i', { class: 'im sus', 'data-s': id, role: 'button', 'aria-label': 'Soru', title: 'Soruyu aç', 'data-t': k.dataset.t || null }));
      if (parca(k, 'SECTION')) k.append(el('b', { class: 'sus kim' }, el('span', {}, 'Claude’dan'), el('span', {}, k.dataset.d ? neZaman(k.dataset.d + 'T12:00').replace(/ \d\d\.\d\d$/, '') : '')), el('b', { class: 'sus kat' }, 'Aç'));
      }
      if (m) { // kutu, sorulan cümlenin hemen altında kalsın
        const b = ust(m); let o = k.previousElementSibling; while (o?.nodeName === 'ASIDE') o = o.previousElementSibling; if (o !== b) { let h = b; while (h.nextElementSibling?.nodeName === 'ASIDE' && h.nextElementSibling !== k) h = h.nextElementSibling; h.after(k); }
      }
    }
    if (a.lastElementChild?.nodeName === 'ASIDE') a.append(el('p', {}, el('br')));
    if (kagit && !kutu(kagit.id)) kagitKapat(true);
  }
  function kutuYap(id, sonra) {
    let k = kutu(id); if (k) return k; k = el('aside', { 'data-s': id }); const m = bul('mark', id).at(-1), b = m ? ust(m) : sonra; let h = b;
    while (h?.nextElementSibling?.nodeName === 'ASIDE') h = h.nextElementSibling;
    if (!m && b?.nodeName === 'P' && !b.textContent.replace(/\u200b/g, '') && !b.querySelector('figure')) b.before(k); else h ? h.after(k) : akis().append(k);
    if (m && tamamMi(id)) k.dataset.t = '1'; return k;
  }
  const koy = (k, t, v, html) => { let p = parca(k, t); if (!v) { p?.remove(); return; } if (!p) { p = el(t.toLowerCase()); const sonra = { Q: ['SECTION', 'CITE'], SECTION: ['CITE'], CITE: [] }[t].map(x => parca(k, x)).find(Boolean); sonra ? sonra.before(p) : k.append(p); } html ? p.innerHTML = v : p.textContent = v; };
  const imlecSonraya = id => { const r = bul('mark', id).at(-1)?.nextSibling?.nextSibling, h = kutu(id)?.nextElementSibling; akis().focus({ preventScroll: true }); if (r?.nodeType === 3) getSelection().collapse(r, Math.min(1, r.length)); else if (h) getSelection().collapse(h, 0); };

  // ---- Soru sorma
  function secili() {
    const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !ac() || !akis().contains(s.anchorNode) || !akis().contains(s.focusNode)) return null;
    const r = s.getRangeAt(0), w = document.createTreeWalker(akis(), 4), l = [];
    for (let n; n = w.nextNode();) {
      if (!r.intersectsNode(n) || n.parentElement.closest('aside,figure,.im')) continue;
      const b = n === r.startContainer ? r.startOffset : 0, z = n === r.endContainer ? r.endOffset : n.length; if (z <= b || !n.data.slice(b, z).replace(/\u200b/g, '').trim()) continue;
      if (n.parentElement.closest('mark')) return null; l.push([n, b, z]);
    }
    return l.length && l.map(([n, b, z]) => n.data.slice(b, z)).join('').trim().length > 1 ? l : null;
  }
  function isaretle() {
    const l = secili(); if (!l) return; const id = kimlik(), a = l[0], z = l.at(-1);
    a[1] += a[0].data.slice(a[1], a[2]).match(/^\s*/)[0].length; z[2] -= z[0].data.slice(z[1], z[2]).match(/\s*$/)[0].length;
    for (let [n, b, s] of l) { if (s < n.length) n.splitText(s); if (b) n = n.splitText(b); const m = el('mark', { 'data-s': id }); n.replaceWith(m); m.append(n); }
    balonKapat(); getSelection().removeAllRanges(); kur(); degisti(); ses.patiSesi(); soruYaz(id); return id;
  }
  function soruAlet() { // kırmızı kalem
    if (yazan) return yazan.bitir(true); if (secili()) return isaretle();
    const s = secim(), m = s && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest('mark[data-s]'); if (m) return soruMenu(m.dataset.s);
    if (s && !s.isCollapsed) return bildir('Bu yerde zaten bir soru var. Yanındaki işarete basınca açılır.');
    soruYaz(null, ust(s?.anchorNode) || akis().lastElementChild);
  }
  // Soru yazma kâğıdı: cümlenin yanındaki soru ya da tek başına duran soru
  function soruYaz(id, sonra) {
    yazan?.bitir(true); const a = ac(), k = id && kutu(id), eski = yazi(k, 'Q'), m = id && bul('mark', id).at(-1);
    const g = el('textarea', { rows: 2, maxlength: 400, 'aria-label': 'Sorun', placeholder: m ? 'İstersen sorunu yaz' : 'Aklına ne takıldı?' }); g.value = eski;
    const e = el('div', { class: 'soruyaz' }, g, el('button', { class: 'dug ana', type: 'button', onclick: () => bitir(true) }, 'Tamam'));
    const hedef = m ? m.nextSibling : k || sonra, q = hedef && [...hedef.getClientRects()].at(-1), y = q ? yer(q) : { x: 120, alt: 300, y: 270 }, sagda = y.x > 560;
    e.style.left = Math.max(sagda ? 596 : 92, Math.min(sagda ? 712 : 208, y.x - 30)) + 'px'; e.style.top = Math.min(566, (m ? y.alt : k ? y.y : y.alt) + 8) + 'px'; a.m.append(e); setTimeout(() => g.isConnected && g.focus({ preventScroll: true }));
    let bitti = false; const dis = x => { if (!e.contains(x.target) && !x.target.closest?.('[data-k=soru]')) bitir(true); };
    const bitir = kaydet => {
      if (bitti) return; bitti = true; yazan = null; removeEventListener('pointerdown', dis, true); e.remove(); if (ac() !== a) return; const t = g.value.replace(/\s+/g, ' ').trim();
      if (kaydet && t !== eski) { if (!id && t) id = kimlik(); if (id && (t || kutu(id))) { koy(kutuYap(id, sonra?.isConnected ? sonra : akis().lastElementChild), 'Q', t); kur(); degisti(); } }
      if (id) imlecSonraya(id);
    };
    g.onkeydown = x => { if (x.key === 'Enter' && !x.shiftKey) { x.preventDefault(); bitir(true); } else if (x.key === 'Escape') { x.preventDefault(); x.stopPropagation(); bitir(false); } };
    setTimeout(() => !bitti && addEventListener('pointerdown', dis, true)); yazan = { bitir };
  }
  function soruMenu(id) {
    const r = (bul('i.im', id)[0] || kutu(id)).getBoundingClientRect(), c = !!parca(kutu(id), 'SECTION'), t = tamamMi(id);
    menu(r.right + 8, r.top - 6, [c && ['Cevabı aç', () => kagitAc(id)], [c ? 'Cevabı değiştir' : 'Cevabı yapıştır', () => cevapPanel(id)], [yazi(kutu(id), 'Q') ? 'Soruyu değiştir' : 'Soruyu yaz', () => soruYaz(id)], [t ? 'Soruyu yeniden aç' : 'Soruyu kapat', () => { tamamYap(id, !t); kur(); degisti(); if (!t) ses.patiSesi(); }], ['Soruyu kaldır', () => kaldir(id), 'kirmizi']].filter(Boolean));
  }
  function kaldir(id) {
    const a = ac(), once = temizle(akis().innerHTML), c = !!parca(kutu(id), 'SECTION'); if (kagit?.id === id) kagitKapat(true);
    bul('mark', id).forEach(m => { const p = m.parentNode; m.replaceWith(...m.childNodes); p.normalize(); }); kutu(id)?.remove(); bul('i.im', id).forEach(r => r.remove()); kur(); degisti(); const sonra = temizle(akis().innerHTML);
    bildir(c ? 'Soru ve Claude’un cevabı kaldırıldı. Cümlen yerinde.' : 'Soru kaldırıldı. Cümlen yerinde.', 'Geri al', async () => { if (ac() !== a) return; if (temizle(akis().innerHTML) !== sonra) return bildir('Arada başka şeyler yazdığın için geri alınamadı.'); akis().innerHTML = once; await sayfaAc(); degisti(); }, 12000);
  }

  // ---- Cevabı yapıştırma
  function cevapPanel(id) {
    const eski = parca(kutu(id), 'SECTION')?.innerHTML || '', g = el('div', { class: 'yapistir kagit-yazi', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Claude’un cevabı', 'data-bos': 'Claude’un cevabını kopyala, buraya yapıştır (Ctrl+V)' }); g.innerHTML = eski;
    const al = () => /<(p|h3|ul|ol|table|div)\b/i.test(g.innerHTML) ? cevapTemiz(g.innerHTML) : mdHtml(g.innerText), bak = () => { const d = !!g.textContent.trim(); g.classList.toggle('bos', !d); tamam.disabled = !d; };
    g.onpaste = e => { e.preventDefault(); const c = e.clipboardData, z = cevaptan(c.getData('text/html'), c.getData('text/plain')); if (!z) return; if (!g.textContent.trim()) g.innerHTML = z; else document.execCommand('insertHTML', false, z); bak(); };
    g.oninput = bak;
    const tamam = el('button', { class: 'dug ana', type: 'button', onclick: guvenli(() => {
      const c = al(); if (!c) return; p.close(); if (!bul('', id).length) return; const k = kutuYap(id); koy(k, 'SECTION', c, true); const t = new Date(); k.dataset.d = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; kur(); degisti(); ses.sayfaSesi();
      goster(k); if (!hareketsiz()) k.animate([{ opacity: 0, translate: '0 -26px', rotate: '-4deg' }, { opacity: 1, translate: '0 0', rotate: '0deg' }], { duration: 420, easing: 'cubic-bezier(.2,1.1,.35,1)' });
    }) }, 'Kâğıda bantla');
    const p = panel(eski ? 'Cevabı değiştir' : 'Cevabı yapıştır', el('p', { class: 'hangi' }, yazi(kutu(id), 'Q') || `“${bul('mark', id).map(m => m.textContent).join(' ').trim()}”`), g, el('div', { class: 'dugmeler' }, tamam, el('button', { class: 'dug', type: 'button', onclick: () => p.close() }, 'Vazgeç'))); bak(); g.focus();
  }
  const goster = k => { const q = k.getClientRects()[0]; if (!q) return; const n = Math.max(0, Math.floor(((q.left - akis().getBoundingClientRect().left) / olcu() + 8) / 1008)); if (n !== ac().p) ac().git?.(n); };

  // ---- Claude'un kâğıdı: karşı sayfanın üstünde açılır, yazıların yeri kaymaz
  function kagitAc(id) {
    if (kagit?.id === id) return kagitKapat(); kagitKapat(true); const k = kutu(id), c = parca(k, 'SECTION'); if (!c) return cevapPanel(id);
    const y = yer(k.getBoundingClientRect()), sagda = y.x > 560, g = el('textarea', { rows: 1, maxlength: 600, placeholder: 'Kendi cümlenle yaz, soru kapansın', 'aria-label': 'Ben ne anladım?' }); g.value = yazi(k, 'CITE');
    const ic = el('div', { class: 'kagit-yazi' }); ic.innerHTML = c.innerHTML;
    const e = el('section', { class: 'cevap-kagidi' + (sagda ? ' solda' : ''), 'aria-label': 'Claude’un cevabı' }, el('div', { class: 'kim' }, el('span', {}, 'Claude’dan'), el('button', { type: 'button', onclick: () => kagitKapat() }, 'Katla')), ic, el('label', { class: 'ne' }, el('b', {}, 'Ben ne anladım?'), g));
    const boy = () => { if (!CSS.supports('field-sizing', 'content')) { g.style.height = 0; g.style.height = g.scrollHeight + 'px'; } };
    g.oninput = () => { const o = kutu(id); if (!o) return; const t = g.value.trim(), v = !!yazi(o, 'CITE'); koy(o, 'CITE', t); if (!!t !== v) { tamamYap(id, !!t); if (t) ses.patiSesi(); } boy(); kur(); degisti(); };
    e.onkeydown = x => { if (x.key === 'Escape' || (x.key === 'Enter' && x.target === g && !x.shiftKey)) { x.preventDefault(); x.stopPropagation(); kagitKapat(); } };
    ac().m.append(e); boy(); kagit = { id, e, m: ac().m }; k.classList.add('acildi'); ses.sayfaSesi();
    if (!hareketsiz()) { const h = yer(e.getBoundingClientRect()); e.animate([{ transform: `translate(${y.x - h.x}px,${y.y - h.y}px) scale(${(y.sag - y.x) / (h.sag - h.x)},${Math.max(.1, (y.alt - y.y) / (h.alt - h.y))})`, opacity: .5 }, { opacity: 1, offset: .35 }, { transform: 'rotate(.6deg)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.22,.8,.25,1)' }); }
  }
  function kagitKapat(hemen) {
    if (!kagit) return; const { id, e, m } = kagit, k = ac()?.m === m ? kutu(id) : null; kagit = null; k?.classList.remove('acildi'); if (hemen || hareketsiz() || !k) return e.remove();
    ses.sayfaSesi(); e.inert = true; const y = yer(k.getBoundingClientRect()), h = yer(e.getBoundingClientRect());
    e.animate([{ transform: 'rotate(.6deg)', opacity: 1 }, { opacity: .9, offset: .6 }, { transform: `translate(${y.x - h.x}px,${y.y - h.y}px) scale(${(y.sag - y.x) / (h.sag - h.x)},${Math.max(.1, (y.alt - y.y) / (h.alt - h.y))})`, opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }).finished.catch(() => {}).then(() => e.remove());
  }

  // ---- Seçince çıkan sarı "?"
  const balonKapat = () => { balon?.remove(); balon = null; };
  let bas = false, saat; const bak = () => {
    clearTimeout(saat); if (!ac() || !secili()) return balonKapat(); if (bas) return; saat = setTimeout(() => {
      if (!ac() || !secili()) return balonKapat(); const q = [...getSelection().getRangeAt(0).getClientRects()].filter(r => r.width > 1).at(-1); if (!q) return; const y = yer(q), a = yer(ac().kagit.getBoundingClientRect()); if (y.sag < a.x || y.sag > a.sag + 4) return balonKapat();
      if (!balon?.isConnected) { balon = el('button', { class: 'balon', type: 'button', 'aria-label': 'Bunu sor', title: 'Bunu sor', onpointerdown: e => e.preventDefault(), onclick: guvenli(isaretle) }); ac().m.append(balon); }
      balon.style.left = y.sag + 12 + 'px'; balon.style.top = (y.y + y.alt) / 2 - 22 + 'px';
    }, 120);
  };
  document.addEventListener('selectionchange', bak); addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') bas = true; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { bas = false; bak(); }, true);

  // ---- Yazı alanının tuşları ve dokunuşları; işi üstlenirse true döner
  function dokun(e) {
    const r = e.target.closest('i.im'), k = e.target.closest('aside[data-s]'); if (!r && !k) return false; e.preventDefault(); if (e.button) return true;
    const id = (r || k).dataset.s, is = r ? () => soruMenu(id) : parca(k, 'SECTION') && !e.target.closest('q') ? () => kagitAc(id) : () => soruYaz(id); tiklaninca(is); return true;
  }
  function tus(e) {
    const s = secim(); if (!s?.isCollapsed || (e.key !== 'Backspace' && e.key !== 'Delete')) return false; const n = s.anchorNode, o = s.anchorOffset, b = ust(n);
    if (e.key === 'Backspace') {
      const once = n.nodeType === 3 ? !n.data.slice(0, o).replace(/\u200b/g, '') && n.previousSibling : n.childNodes[o - 1];
      if (once?.className === 'im') { const m = once.previousSibling, t = document.createTreeWalker(m, 4); let z; while (t.nextNode()) z = t.currentNode; if (z) s.collapse(z, z.length); return false; } // rozeti değil, cümlenin son harfini sil
      const r = document.createRange(); if (b) { r.selectNodeContents(b); r.setEnd(n, o); }
      if (b && b.previousElementSibling?.nodeName === 'ASIDE' && !r.toString().replace(/\u200b/g, '') && !(b.nodeName === 'UL' && blok('li'))) { // geri silme, Claude'un kâğıdını silmesin
        e.preventDefault(); let p = b.previousElementSibling; while (p && /^(ASIDE|FIGURE)$/.test(p.nodeName)) p = p.previousElementSibling; if (p && !b.textContent.replace(/\u200b/g, '') && b.nextElementSibling && b.nextElementSibling.nodeName !== 'ASIDE') b.remove();
        if (p) { s.selectAllChildren(p); s.collapseToEnd(); } degisti(); return true;
      }
    } else if (b?.nextElementSibling?.nodeName === 'ASIDE') { const r = document.createRange(); r.selectNodeContents(b); r.setStart(n, o); if (!r.toString().replace(/\u200b/g, '')) { e.preventDefault(); return true; } }
    return false;
  }
  // Yapıştırılan yazıda, defterde zaten duran bir sorunun işareti varsa ikinci kez eklenmesin
  function yapisan(z) {
    if (!/data-s=/.test(z)) return z; const b = new DOMParser().parseFromString(z, 'text/html').body, baska = [...sayfalar.values()].filter(s => s.id !== ac().id && !s.silindi).map(s => s.govde).join('');
    for (const e of b.querySelectorAll('[data-s]')) if (akis().querySelector(`[data-s="${e.dataset.s}"]`) || baska.includes(`data-s="${e.dataset.s}"`)) e.nodeName === 'ASIDE' ? e.remove() : e.replaceWith(...e.childNodes);
    return b.innerHTML;
  }
  return { kur, bitir: () => yazan?.bitir(true), soruAlet, dokun, tus, yapisan, kagitKapat, kapat() { yazan?.bitir(true); kagitKapat(true); balonKapat(); }, kagitAc, soruMenu };
}
