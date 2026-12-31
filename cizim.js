// Fotoğrafın üstüne ok, daire, serbest çizgi ve yazı. Fotoğrafın kendisi değişmez; çizim onun yanında ayrı saklanır.
// Ölçüler fotoğrafın eni 1000 birim sayılarak yazılır, bu yüzden fotoğraf büyüyüp küçülünce çizim de birlikte gider.
export const RENK = ['#e23b2e', '#ffcf3a', '#2f86e0', '#ffffff'];
const NS = 'http://www.w3.org/2000/svg';
function oku(t) {
  const o = [];
  for (const p of (t || '').split(';')) {
    const [tur, renk, sayi, yazi] = p.split(':'); if (!/^[odky]$/.test(tur) || !/^[0-3]$/.test(renk)) continue;
    const n = (sayi || '').split(',').map(Number); if (n.some(v => !Number.isFinite(v) || Math.abs(v) > 9999)) continue;
    if (tur === 'k' ? n.length < 4 || n.length % 2 : n.length !== (tur === 'y' ? 2 : 4)) continue;
    let y = ''; if (tur === 'y') { try { y = decodeURIComponent(yazi || '').replace(/\s+/g, ' ').trim().slice(0, 120); } catch { continue; } if (!y) continue; }
    o.push({ tur, renk: +renk, n: n.map(Math.round), y });
  }
  return o;
}
const yaz = l => l.map(s => `${s.tur}:${s.renk}:${s.n.map(Math.round).join(',')}${s.tur === 'y' ? ':' + encodeURIComponent(s.y) : ''}`).join(';');
export const cizimTemiz = t => yaz(oku(t));
export const yazilar = t => oku(t).filter(s => s.tur === 'y').map(s => s.y);

function sekil(s, canli) {
  const g = document.createElementNS(NS, 'g'), e = (t, o) => { const x = document.createElementNS(NS, t); for (const k in o) x.setAttribute(k, o[k]); g.append(x); return x; }, r = RENK[s.renk], n = s.n;
  if (s.tur === 'y') { const t = e('text', { x: n[0], y: n[1], fill: r, stroke: s.renk === 0 || s.renk === 2 ? '#fffdf7' : '#2b1a14', 'stroke-width': 13, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }); t.textContent = s.y; return g; }
  let d;
  if (s.tur === 'o') {
    const [a, b, c, f] = n, u = Math.hypot(c - a, f - b) || 1, k = Math.min(46, u * .45), q = Math.atan2(f - b, c - a), z = w => `${(c - k * Math.cos(q + w)).toFixed(1)} ${(f - k * Math.sin(q + w)).toFixed(1)}`;
    d = `M${a} ${b}L${c} ${f}M${z(.5)}L${c} ${f}L${z(-.5)}`;
  } else if (s.tur === 'd') d = `M${n[0] - n[2]} ${n[1]}a${n[2]} ${n[3]} 0 1 1 ${2 * n[2]} 0a${n[2]} ${n[3]} 0 1 1 ${-2 * n[2]} 0`;
  else { d = `M${n[0]} ${n[1]}`; for (let i = 2; i < n.length - 2; i += 2) d += `Q${n[i]} ${n[i + 1]} ${(n[i] + n[i + 2]) / 2} ${(n[i + 1] + n[i + 3]) / 2}`; d += `L${n.at(-2)} ${n.at(-1)}`; }
  const ort = { d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  e('path', { ...ort, stroke: s.renk === 3 || s.renk === 1 ? '#2b1a14aa' : '#fffdf7dd', 'stroke-width': 17 }); e('path', { ...ort, stroke: r, 'stroke-width': 10 });
  if (canli) e('path', { ...ort, stroke: 'transparent', 'stroke-width': 46 });
  return g;
}
function tuval(img, t, canli) {
  const v = document.createElementNS(NS, 'svg'), h = Math.round(1000 * (img.naturalHeight / img.naturalWidth || .7)); v.setAttribute('viewBox', `0 0 1000 ${h}`); v.setAttribute('class', 'cizim'); v.setAttribute('aria-hidden', 'true');
  oku(t).forEach(s => v.append(sekil(s, canli))); return v;
}
// Sayfadaki fotoğrafın üstüne çizimi koyar
export function cizimKoy(f) {
  f.querySelector('.cizim')?.remove(); const img = f.querySelector('img'); if (!f.dataset.c || !img?.naturalWidth) return;
  img.after(tuval(img, f.dataset.c));
}
function sadelestir(p, e) { // elle çizilen çizginin gereksiz noktalarını atar
  if (p.length < 3) return p; const [a, z] = [p[0], p.at(-1)], L = Math.hypot(z[0] - a[0], z[1] - a[1]); let en = 0, i = 0;
  p.forEach((q, k) => { const u = L < 1 ? Math.hypot(q[0] - a[0], q[1] - a[1]) : Math.abs((z[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (z[1] - a[1])) / L; if (u > en) [en, i] = [u, k]; });
  return en > e ? [...sadelestir(p.slice(0, i + 1), e).slice(0, -1), ...sadelestir(p.slice(i), e)] : [a, z];
}
// Çizim masası. Her çizgi anında fotoğrafa yazılır, pencere nasıl kapanırsa kapansın çizim kaybolmaz.
export function cizimAc(f, { el, panel, degisti }) {
  const img = f.querySelector('img'), l = oku(f.dataset.c), buyuk = el('img', { src: img.src, alt: '', draggable: 'false' }), alan = el('div', { class: 'ciz-alan' }, buyuk);
  let arac = 'o', renk = 0, v, geri = [];
  const isle = () => { const t = yaz(l); if (t) f.dataset.c = t; else delete f.dataset.c; cizimKoy(f); degisti(); boya(); };
  const boya = () => { const y = tuval(img, yaz(l), true); v ? v.replaceWith(y) : alan.append(y); v = y; geriD.disabled = !geri.length; };
  const once = () => { geri.push(yaz(l)); if (geri.length > 60) geri.shift(); };
  const dugme = (k, t) => el('button', { class: 'dug', type: 'button', 'data-a': k, 'aria-pressed': String(k === arac), onclick: () => { arac = k; alan.dataset.a = k; araclar.querySelectorAll('[data-a]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.a === k))); } }, t);
  const boyaD = i => el('button', { class: 'ciz-renk', type: 'button', style: `--r:${RENK[i]}`, 'aria-label': ['Kırmızı', 'Sarı', 'Mavi', 'Beyaz'][i], title: ['Kırmızı', 'Sarı', 'Mavi', 'Beyaz'][i], 'aria-pressed': String(!i), onclick: e => { renk = i; e.currentTarget.parentElement.querySelectorAll('.ciz-renk').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } });
  const geriD = el('button', { class: 'dug', type: 'button', onclick: () => { l.splice(0, l.length, ...oku(geri.pop())); isle(); } }, 'Geri al');
  const araclar = el('div', { class: 'ciz-arac' }, dugme('o', 'Ok'), dugme('d', 'Daire'), dugme('k', 'Kalem'), dugme('y', 'Yazı'), dugme('s', 'Silgi'), el('span', { class: 'ciz-renkler' }, [0, 1, 2, 3].map(boyaD)), geriD);
  const yer = e => { const r = v.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.width * 1000]; };
  let yazanBitir = null;
  function yaziAc([x, y]) {
    const r = v.getBoundingClientRect(), g = el('input', { class: 'ciz-yazi', maxlength: 60, 'aria-label': 'Fotoğrafın üstüne yazı', placeholder: 'Yaz, Enter’a bas', style: `left:${Math.min(x / 10, 62)}%;top:${y / (r.height / r.width * 1000) * 100}%;color:${RENK[renk]}` }), c = renk;
    x = Math.min(x, 620); let bitti = false; const bitir = kaydet => { if (bitti) return; bitti = true; yazanBitir = null; const t = g.value.replace(/\s+/g, ' ').trim(); g.remove(); if (kaydet && t) { once(); l.push({ tur: 'y', renk: c, n: [x, y + 18], y: t }); isle(); } };
    g.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); bitir(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); bitir(false); } }; g.onblur = () => bitir(true); yazanBitir = bitir; alan.append(g); g.focus();
  }
  alan.onpointerdown = e => {
    if (e.button || e.target.closest('.ciz-yazi')) return; e.preventDefault(); if (yazanBitir) return yazanBitir(true); const b = yer(e);
    if (arac === 'y') return yaziAc(b);
    if (arac === 's') { const i = [...v.children].indexOf(e.target.closest('g')); if (i >= 0) { once(); l.splice(i, 1); isle(); } return; }
    alan.setPointerCapture(e.pointerId); let s = null, g = null; const p = [b], c = renk, a = arac;
    const kur = q => {
      if (a === 'k') { const o = p.at(-1); if (Math.hypot(q[0] - o[0], q[1] - o[1]) > 3) p.push(q); if (p.length > 1) s = { tur: 'k', renk: c, n: p.flat() }; }
      else if (Math.hypot(q[0] - b[0], q[1] - b[1]) < 14) s = null;
      else s = a === 'o' ? { tur: 'o', renk: c, n: [...b, ...q] } : { tur: 'd', renk: c, n: [(b[0] + q[0]) / 2, (b[1] + q[1]) / 2, Math.max(8, Math.abs(q[0] - b[0]) / 2), Math.max(8, Math.abs(q[1] - b[1]) / 2)] };
      g?.remove(); g = null; if (s) v.append(g = sekil(s));
    };
    alan.onpointermove = m => kur(yer(m));
    alan.onpointerup = alan.onpointercancel = () => { alan.onpointermove = alan.onpointerup = alan.onpointercancel = null; g?.remove(); if (!s) return; if (a === 'k') s.n = sadelestir(p, 2.2).flat(); once(); l.push(s); isle(); };
  };
  alan.dataset.a = arac; const d = panel('Fotoğrafa çiz', araclar, alan, el('div', { class: 'dugmeler' }, el('button', { class: 'dug ana', type: 'button', onclick: () => d.close() }, 'Bitti')));
  d.classList.add('genis'); d.addEventListener('close', () => yazanBitir?.(true)); buyuk.decode().catch(() => {}).then(boya); return d;
}
