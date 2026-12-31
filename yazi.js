// Yazı alanının iki sürümde de aynı olan işleri: blokları toparlama ve liste düğmeleri
export function toparla(a, el) { // listeler paragrafın içinde kalmasın, sayfa hiç bloksuz kalmasın
  a.querySelectorAll('p > ul, p > ol, h2 > ul').forEach(u => { const p = u.parentElement, s = getSelection(), n = s.anchorNode, o = s.anchorOffset; p.replaceWith(...p.childNodes); if (n?.isConnected) s.collapse(n, o); });
  let ciplak = null; for (const n of [...a.childNodes]) { // listeden çıkınca kalan bloksuz satır paragrafa girsin
    if (n.nodeType === 1 && /^(P|H2|UL|OL|FIGURE|ASIDE|DIV|BLOCKQUOTE)$/.test(n.nodeName)) { ciplak = null; continue; }
    if (n.nodeType === 3 && !n.data.trim() && !ciplak) continue; const s = getSelection(), an = s.anchorNode, o = s.anchorOffset, kokte = an === a; if (!ciplak) { ciplak = el('p'); n.before(ciplak); } ciplak.append(n); if (document.activeElement === a && (kokte || ciplak.contains(an))) kokte ? s.collapse(ciplak, 0) : s.collapse(an, o); if (n.nodeName === 'BR') ciplak = null;
  }
  if (!a.firstChild || (a.childNodes.length === 1 && a.firstChild.nodeName === 'BR')) { a.innerHTML = '<p><br></p>'; if (document.activeElement === a) getSelection().collapse(a.firstChild, 0); }
  a.querySelectorAll('ul.yap > li:not([data-b])').forEach(l => l.dataset.b = '0');
}
export function listeYap(akis, blok, el, yap) {
  const kom = k => document.execCommand(k, false), u = blok('ul');
  if (u && u.classList.contains('yap') !== yap) { u.classList.toggle('yap', yap); if (!u.className) u.removeAttribute('class'); [...u.children].forEach(l => yap ? l.dataset.b = '0' : delete l.dataset.b); }
  else { if (blok('h2')) document.execCommand('formatBlock', false, 'p'); 
    // Yanındaki liste öteki türdense ona karışmasın: araya geçici bir satır konur
    const b = blok('p'), ayri = [], ara_ = (k, yer) => { if (k?.nodeName === 'UL' && k.classList.contains('yap') !== yap) { const p = el('p', {}, 'x'); k[yer](p); ayri.push(p); } };
    if (b?.parentElement === akis) { ara_(b.previousElementSibling, 'after'); ara_(b.nextElementSibling, 'before'); }
    kom('insertUnorderedList'); ayri.forEach(p => p.remove()); toparla(akis, el); const n = blok('ul'); if (n && yap) n.classList.add('yap'); }
}
