// Yazının temizlenmesi, düz metne ve Markdown'a çevrilmesi
import { sayfalar, altlar } from './depo.js';
import { cizimTemiz, yazilar } from './cizim.js';
const oku = h => new DOMParser().parseFromString(h || '', 'text/html').body;
const kac = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const BLOK = /^(P|DIV|H[1-6]|UL|OL|LI|FIGURE|BLOCKQUOTE|PRE|TABLE|TR|SECTION|ARTICLE|HEADER|FOOTER|MAIN|ASIDE)$/;
const KIMLIK = /^[\w-]{4,64}$/;

function satir(n) { // yalnız yazı, kalın ve satır sonu
  if (n.nodeType === 3) return kac(n.data.replace(/\u200b/g, ''));
  if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|HEAD|TITLE|SVG|IMG|ASIDE|BUTTON)$/i.test(n.nodeName) || n.className === 'im') return '';
  if (n.nodeName === 'BR') return '<br>';
  const i = [...n.childNodes].map(satir).join('');
  if (n.nodeName === 'MARK' && KIMLIK.test(n.dataset.s || '')) return i.replace(/<br>/g, '').trim() ? `<mark data-s="${n.dataset.s}"${n.dataset.t === '1' ? ' data-t="1"' : ''}>${i.replace(/<\/?mark[^>]*>/g, '')}</mark>` : i;
  const kalin = /^(B|STRONG)$/.test(n.nodeName) ? !/normal|400/.test(n.style.fontWeight) : /^(bold|[6-9]00)$/.test(n.style?.fontWeight || '');
  return kalin && i.trim() ? `<b>${i}</b>` : i;
}
function maddeler(ul, yap) {
  let o = '';
  for (const l of ul.children) {
    if (/^(UL|OL)$/.test(l.nodeName)) { o += maddeler(l, yap); continue; }
    if (l.nodeName !== 'LI') continue;
    const ic = [...l.childNodes].filter(c => !/^(UL|OL)$/.test(c.nodeName));
    o += `<li${yap ? ` data-b="${l.dataset.b === '1' ? 1 : 0}"` : ''}>${ic.map(satir).join('') || '<br>'}</li>`;
    [...l.children].filter(c => /^(UL|OL)$/.test(c.nodeName)).forEach(c => o += maddeler(c, yap));
  }
  return o;
}
// Fotoğrafın eni, yeri ve hangi yana yaslandığı; yalnız beklenen değerler geçer
const fotoOzellik = d => ['w', 'x', 'm'].filter(k => /^\d{1,3}$/.test(d[k] ?? '')).map(k => ` data-${k}="${d[k]}"`).join('') + (/^(sol|sag)$/.test(d.y ?? '') ? ` data-y="${d.y}"` : '') + (d.k === '1' ? ' data-k="1"' : '') + (d.c && cizimTemiz(d.c) ? ` data-c="${cizimTemiz(d.c)}"` : '');
// Soru kutusu: senin sorun (q), Claude'un cevabı (section), senin anladığın (cite)
function soruKutusu(a) {
  const al = t => [...a.children].find(c => c.nodeName === t), q = al('Q')?.textContent.replace(/\s+/g, ' ').trim(), c = al('SECTION') && cevapTemiz(al('SECTION').innerHTML), n = al('CITE')?.textContent.trim();
  if (!q && !c && !n) return '';
  return `<aside data-s="${a.dataset.s}"${a.dataset.t === '1' ? ' data-t="1"' : ''}${/^\d{4}-\d\d-\d\d$/.test(a.dataset.d || '') ? ` data-d="${a.dataset.d}"` : ''}>${q ? `<q>${kac(q)}</q>` : ''}${c ? `<section>${c}</section>` : ''}${n ? `<cite>${kac(n)}</cite>` : ''}</aside>`;
}
export function cevapTemiz(html) { // Claude'un kâğıdı: başlık, liste, numaralı liste, tablo, kalın
  let o = '', sira = '';
  const kapat = () => { if (sira.replace(/<br>/g, '').trim()) o += `<p>${sira.replace(/^(<br>|\s)+|(<br>|\s)+$/g, '')}</p>`; sira = ''; };
  const liste = (u, d) => { const t = u.nodeName.toLowerCase(); let z = ''; for (const l of u.children) if (l.nodeName === 'LI') { const ic = [...l.childNodes].filter(c => !/^(UL|OL)$/.test(c.nodeName)); z += `<li>${ic.map(c => satir(c) + (BLOK.test(c.nodeName) ? '<br>' : '')).join('').trim().replace(/(<br>|\s)+$/, '')}${d < 3 ? [...l.querySelectorAll(':scope > ul, :scope > ol')].map(x => liste(x, d + 1)).join('') : ''}</li>`; } return z ? `<${t}>${z}</${t}>` : ''; };
  const gez = n => { for (const c of n.childNodes) {
    const t = c.nodeName;
    if (c.nodeType !== 1 || !(BLOK.test(t) || c.querySelector('p,div,ul,ol,h1,h2,h3,h4,h5,h6,pre,table'))) { if (t !== 'HR') sira += satir(c); else kapat(); continue; }
    kapat();
    if (/^(UL|OL)$/.test(t)) o += liste(c, 0);
    else if (t === 'TABLE') { const r = [...c.querySelectorAll('tr')].map(r => `<tr>${[...r.children].filter(h => /^T[DH]$/.test(h.nodeName)).map(h => `<td>${h.nodeName === 'TH' && h.textContent.trim() ? `<b>${kac(h.textContent.trim())}</b>` : satir(h)}</td>`).join('')}</tr>`).join(''); if (r) o += `<table><tbody>${r}</tbody></table>`; }
    else if (t === 'PRE') o += `<p>${kac(c.textContent.trimEnd()).replace(/\n/g, '<br>')}</p>`;
    else if (/^H[1-6]$/.test(t)) { const i = satir(c).replace(/<\/?b>/g, '').trim(); if (i) o += `<h3>${i}</h3>`; }
    else gez(c), kapat();
  } };
  gez(oku(html)); kapat(); return o;
}
// Claude'un "Kopyala" düğmesi yıldızlı, kareli düz yazı verir; onu biçimli yazıya çevirir
export function mdHtml(t) {
  const ic = s => kac(s).replace(/\\([\\`*_[\]#+\-.!>])/g, (_, c) => `&#${c.charCodeAt(0)};`).replace(/`([^`]+)`/g, '$1').replace(/!?\[([^\]]+)\]\([^)\s]+[^)]*\)/g, '$1').replace(/\*\*(?=\S)(.+?)\*\*|__(?=\S)(.+?)__(?!\w)/g, (_, a, b) => `<b>${a ?? b}</b>`).replace(/(^|[^*\w])\*(?=[^\s*])([^*]+?)\*(?![*\w])/g, '$1$2').replace(/(^|[^\w])_(?=\S)([^_]+?)_(?!\w)/g, '$1$2');
  const o = [], S = t.replace(/\r/g, '').split('\n'); let p = [];
  const kapat = () => { if (p.length) o.push(`<p>${p.map(ic).join('<br>')}</p>`); p = []; };
  const LI = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
  for (let i = 0; i < S.length; i++) {
    const s = S[i]; let m;
    if (/^\s*(```|~~~)/.test(s)) { kapat(); const k = []; while (++i < S.length && !/^\s*(```|~~~)/.test(S[i])) k.push(S[i]); o.push(`<pre>${kac(k.join('\n'))}</pre>`); }
    else if (!s.trim()) kapat();
    else if (m = s.match(/^\s{0,3}#{1,6}\s+(.*?)\s*#*$/)) { kapat(); o.push(`<h3>${ic(m[1])}</h3>`); }
    else if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(s)) kapat();
    else if (/^\s*\|.*\|\s*$/.test(s) && /^\s*\|[\s:|-]+\|\s*$/.test(S[i + 1] || '')) {
      kapat(); const h = x => x.trim().slice(1, -1).split(/(?<!\\)\|/).map(y => ic(y.trim())); let z = `<tr>${h(s).map(y => `<th>${y}</th>`).join('')}</tr>`; i++;
      while (/^\s*\|.*\|\s*$/.test(S[i + 1] || '')) z += `<tr>${h(S[++i]).map(y => `<td>${y}</td>`).join('')}</tr>`; o.push(`<table>${z}</table>`);
    } else if (LI.test(s)) {
      kapat(); const y = []; let z = '';
      for (; i < S.length; i++) {
        const q = S[i].match(LI);
        if (q) {
          const g = q[1].replace(/\t/g, '    ').length, t2 = /\d/.test(q[2]) ? 'ol' : 'ul'; while (y.length > 1 && y.at(-1).g > g && y.at(-2).g >= g) z += `</li></${y.pop().t}>`;
          if (!y.length || g > y.at(-1).g + 1) { y.push({ g, t: t2 }); z += `<${t2}><li>`; } else if (y.at(-1).t !== t2) { z += `</li></${y.at(-1).t}><${t2}><li>`; y[y.length - 1] = { g, t: t2 }; } else z += '</li><li>';
          z += ic(q[3]);
        } else if (!S[i].trim()) { let j = i + 1; while (j < S.length && !S[j].trim()) j++; if (!(j < S.length && (LI.test(S[j]) || /^\s{2,}\S/.test(S[j])))) break; }
        else if (/^\s{2,}\S/.test(S[i])) z += '<br>' + ic(S[i].trim()); else { i--; break; }
      }
      while (y.length) z += `</li></${y.pop().t}>`; o.push(z);
    } else p.push(s.replace(/^\s*>\s?/, '').trim());
  }
  kapat(); return cevapTemiz(o.join(''));
}
// Panodan gelen cevap: biçimli gelmişse onu, düz geldiyse işaretlerini çöz
export function cevaptan(html, duzYazi) {
  const z = html && cevapTemiz(html), bicimli = z && /<(h3|ul|ol|table|b)>/.test(z), isaretli = /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+[.)]\s|\|.*\|)|\*\*\S/.test(duzYazi || '');
  return bicimli || !duzYazi?.trim() || (z && !isaretli) ? z || '' : mdHtml(duzYazi);
}
// Bir sayfadaki sorular, yazıdaki sırasıyla
export function sorular(html) {
  if (!/data-s="/.test(html || '')) return [];
  const m = new Map();
  for (const e of oku(html).querySelectorAll('mark[data-s],aside[data-s]')) {
    const id = e.dataset.s, s = m.get(id) || { id, cumle: '', soru: '', cevap: '', anladim: '', tamam: false }; m.set(id, s); if (e.dataset.t === '1') s.tamam = true;
    if (e.nodeName === 'MARK') s.cumle += (s.cumle && !/\s$/.test(s.cumle) && !/^\s/.test(e.textContent) && e.previousSibling?.nodeName !== 'MARK' ? ' ' : '') + e.textContent;
    else { s.soru = e.querySelector('q')?.textContent || ''; s.cevap = e.querySelector('section')?.innerHTML || ''; s.anladim = e.querySelector(':scope > cite')?.textContent || ''; }
  }
  return [...m.values()].map(s => ({ ...s, cumle: s.cumle.replace(/\s+/g, ' ').trim() }));
}
const bekleyenler = new WeakMap();
export function bekleyen(s) { if (!bekleyenler.has(s)) bekleyenler.set(s, sorular(s.govde).filter(q => !q.tamam && !q.cevap).length); return bekleyenler.get(s); }
export function temizle(html) {
  let o = '', sira = '';
  const kapat = () => { if (sira.replace(/<br>/g, '').trim()) o += `<p>${sira}</p>`; sira = ''; };
  const gez = n => {
    for (const c of n.childNodes) {
      if (c.nodeType !== 1 || !(BLOK.test(c.nodeName) || c.querySelector?.('p,div,ul,ol,h1,h2,h3,h4,figure,aside'))) { sira += satir(c); continue; }
      kapat();
      if (c.nodeName === 'FIGURE') { if (/^[\w-]{8,64}$/.test(c.dataset.g || '')) o += `<figure data-g="${c.dataset.g}"${fotoOzellik(c.dataset)}></figure>`; }
      else if (/^(UL|OL)$/.test(c.nodeName)) { const y = c.classList.contains('yap'), m = maddeler(c, y); if (m) o += `<ul${y ? ' class="yap"' : ''}>${m}</ul>`; }
      else if (c.nodeName === 'ASIDE' && KIMLIK.test(c.dataset.s || '')) o += soruKutusu(c);
      else if (c.querySelector('p,div,ul,ol,h1,h2,h3,h4,h5,h6,figure,table,tr,aside')) gez(c), kapat();
      else { const t = /^H/.test(c.nodeName) && c.nodeName !== 'HEADER' ? 'h2' : 'p'; o += `<${t}>${[...c.childNodes].map(satir).join('') || '<br>'}</${t}>`; }
    }
  };
  gez(oku(html)); kapat(); return o;
}
export const duzMetinden = t => t.replace(/\r/g, '').split('\n').map(s => `<p>${kac(s) || '<br>'}</p>`).join('');
export function duz(html) { const b = oku(html); b.querySelectorAll('p,h2,h3,li,br,q,td').forEach(e => e.after(' ')); return b.textContent.replace(/\s+/g, ' ').trim(); }

const mdKac = t => t.replace(/([\\`*_[\]])/g, '\\$1');
function mdSatir(n) {
  if (n.nodeType === 3) return mdKac(n.data.replace(/\u00a0/g, ' '));
  if (n.nodeName === 'BR') return '\n';
  const i = [...n.childNodes].map(mdSatir).join('');
  if (n.nodeName !== 'B' || !i.trim()) return i;
  const [, a, m, z] = i.match(/^(\s*)([\s\S]*?)(\s*)$/); return `${a}**${m}**${z}`;
}
// Claude'un eski cevabı da götürülecekse yeniden Markdown'a çevrilir
export function cevapMd(html) {
  const liste = (u, g) => [...u.children].map((l, i) => g + (u.nodeName === 'OL' ? `${i + 1}. ` : '- ') + [...l.childNodes].filter(c => !/^(UL|OL)$/.test(c.nodeName)).map(mdSatir).join('').trim().replace(/\n/g, `\n${g}  `) + [...l.children].filter(c => /^(UL|OL)$/.test(c.nodeName)).map(c => '\n' + liste(c, g + '   ')).join('')).join('\n');
  return [...oku(cevapTemiz(html)).children].map(e => e.nodeName === 'H3' ? `**${e.textContent}**` : /^(UL|OL)$/.test(e.nodeName) ? liste(e, '') : e.nodeName === 'TABLE' ? [...e.rows].map((r, i) => `| ${[...r.cells].map(c => mdSatir(c).replace(/\n/g, ' ').replace(/\|/g, '\\|')).join(' | ')} |` + (i ? '' : `\n|${' --- |'.repeat(r.cells.length)}`)).join('\n') : mdSatir(e).trim()).join('\n\n');
}
export function markdownGovde(html, d, { no = new Map(), cevap = false } = {}) {
  const o = [], b = oku(temizle(html)), son = new Map(); b.querySelectorAll('mark').forEach(m => son.set(m.dataset.s, m));
  for (const [id, m] of son) if (no.has(id)) m.after(` (soru ${no.get(id)})`);
  for (const e of b.children) {
    if (e.nodeName === 'ASIDE') {
      const c = e.querySelector('section'), a = e.querySelector(':scope > cite'), q = e.querySelector('q');
      if (q && !no.has(e.dataset.s) && (a || (cevap && c))) o.push(`**Sorum:** ${mdKac(q.textContent)}`);
      if (cevap && c) o.push(('**Claude’un eski cevabı:**\n\n' + cevapMd(c.innerHTML)).replace(/^/gm, '> ').replace(/^> $/gm, '>'));
      if (a) o.push(`**Benim anladığım:** ${mdKac(a.textContent)}`); continue;
    }
    const t = mdSatir(e).trim();
    if (e.nodeName === 'H2') { if (t) o.push('#'.repeat(Math.min(6, d + 1)) + ' ' + t.replace(/\n/g, ' ')); }
    else if (e.nodeName === 'UL') o.push([...e.children].map(l => (e.className ? `- [${l.dataset.b === '1' ? 'x' : ' '}] ` : '- ') + mdSatir(l).trim().replace(/\n/g, '\n  ')).join('\n'));
    else if (e.nodeName === 'FIGURE') { const y = yazilar(e.dataset.c); o.push(`*(burada bir görsel var${y.length ? `, üstüne şunları yazdım: ${mdKac(y.join('; '))}` : ''})*`); }
    else if (t) o.push(t.replace(/^(#{1,6}\s|[-+]\s|\d+\.\s|>)/gm, '\\$1').replace(/\n/g, '  \n'));
  }
  return o.join('\n\n');
}
export function markdown(id, secili, { sorular: soru = [], cevap = false } = {}) {
  const o = [], no = new Map(soru.map((q, i) => [q.id, i + 1]));
  if (soru.length) o.push('# Sorularım', soru.map((q, i) => { const g = ' '.repeat(String(i + 1).length + 2), c = q.cumle && `“${mdKac(q.cumle)}”`; return `${i + 1}. ` + (q.soru ? mdKac(q.soru) + (c ? `\n${g}Takıldığım cümle: ${c}` : '') : `Şu cümle aklıma takıldı: ${c}`); }).join('\n'));
  if (soru.length && secili.size) o.push('# Notlarım');
  const gez = (s, d) => {
    const var_ = secili.has(s.id);
    if (var_) { o.push('#'.repeat(Math.min(6, d)) + ' ' + (s.ad.trim() || 'Adsız sayfa')); const g = markdownGovde(s.govde, d, { no, cevap }); if (g) o.push(g); }
    altlar(s.id).forEach(a => gez(a, var_ ? d + 1 : d));
  };
  gez(sayfalar.get(id), soru.length ? 2 : 1);
  return o.join('\n\n') + '\n';
}
// Arama: büyük küçük harf ve Türkçe harf farkına takılmaz
const H = { ı: 'i', i: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' };
export const sade = t => [...t].map(c => { const k = c.toLocaleLowerCase('tr')[0] || c; return H[k] || k; }).join('');
export function ara(soz) {
  const k = sade(soz.trim()).split(/\s+/).filter(Boolean); if (!k.length) return [];
  const o = [];
  for (const s of sayfalar.values()) {
    const m = duz(s.govde), a = [...s.ad], t = [...m], sa = sade(s.ad), sm = sade(m);
    if (!k.every(x => sa.includes(x) || sm.includes(x))) continue;
    const y = Math.max(0, Math.min(...k.map(x => sm.indexOf(x)).filter(i => i >= 0).concat(sm.length ? [] : [0])));
    const b = isFinite(y) ? y : 0, bas = Math.max(0, b - 36);
    o.push({ s, puan: k.every(x => sa.includes(x)) ? 0 : 1, ozet: (bas ? '…' : '') + t.slice(bas, bas + 110).join('') + (t.length > bas + 110 ? '…' : '') });
  }
  return o.sort((x, y) => x.puan - y.puan || (x.s.degisti < y.s.degisti ? 1 : -1));
}
