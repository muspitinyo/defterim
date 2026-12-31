// Dokunmatik ekranların ortak işleri (telefon ve tablet): basılı tutma, sürükleme, dosya verme
import * as ses from './ses.js';
import * as yedek from './yedek.js';
export const DOKUN = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)) /* faresi bağlı iPad */;
export const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Dışına dokunup kapatınca aynı dokunuş arkadaki düğmeye basmasın
export function yutTik() { const y = e => { e.preventDefault(); e.stopPropagation(); }; addEventListener('click', y, { capture: true, once: true }); setTimeout(() => removeEventListener('click', y, true), 400); }

// Tutarken sayfa kaymasın. Dinleyici öğenin kendisinde olunca Chrome bazen kaçırıyor, o yüzden bütün pencerede durur
export const tutulan = { var: false };
addEventListener('touchstart', () => {}, { passive: false }); addEventListener('touchmove', e => { if (tutulan.var && e.cancelable) e.preventDefault(); }, { passive: false });

// Basılı tutma: bırakınca menü, sürükleyince taşıma. yer(x, y, kutu, hedef) once/sonra/icine/hedef sınıfını söyler, birak(hedef, sınıf) işi yapar
export function tutma(a, { secici, menuAc, yer, birak, kap, kilif = '', ustkat }) {
  let saat = 0, bas = null, hayalet = null, hedef = null, kare = 0, son = null, sonMenu = 0;
  const sil = () => document.querySelectorAll('.once,.sonra,.icine,.cetvel .hedef').forEach(e => e.classList.remove('once', 'sonra', 'icine', 'hedef'));
  const bitir = () => { clearTimeout(saat); cancelAnimationFrame(kare); removeEventListener('pointermove', oynat); removeEventListener('pointerup', kalk); removeEventListener('pointercancel', vazgec); hayalet?.parentElement.remove(); hayalet = null; a.classList.remove('basili', 'tutulan'); sil(); bas = null; tutulan.var = false; };
  const kay = () => { // kenara gelince liste kendiliğinden kayar
    const k = kap && a.closest(kap); if (k && son) { const r = k.getBoundingClientRect(), v = son.clientY < r.top + 46 ? -7 : son.clientY > r.bottom - 46 ? 7 : 0; if (v) { k.scrollTop += v; bak(); } } kare = requestAnimationFrame(kay);
  };
  const bak = () => {
    sil(); hedef = null; const h = document.elementsFromPoint(son.clientX, son.clientY).map(e => e.closest?.(secici)).find(e => e && e !== a && !e.closest('.tut-kilif')); if (!h) return;
    const y = yer(son.clientX, son.clientY, h.getBoundingClientRect(), h); if (y) { h.classList.add(y); hedef = [h, y]; }
  };
  const oynat = e => {
    if (!bas || e.pointerId !== bas.id) return; const dx = e.clientX - bas.x, dy = e.clientY - bas.y;
    if (!tutulan.var) { if (Math.hypot(dx, dy) > 9) bitir(); return; }
    if (!hayalet) { if (Math.hypot(dx, dy) < 7) return; a.classList.remove('basili'); const r = a.getBoundingClientRect(); hayalet = a.cloneNode(true); Object.assign(hayalet.style, { left: r.left + 'px', top: r.top + 'px', width: a.offsetWidth + 'px', height: a.offsetHeight + 'px' }); hayalet.classList.add('tut-hayalet'); const g = document.createElement('div'); g.className = 'tut-kilif ' + kilif; g.style.display = 'contents'; g.append(hayalet); ustkat.append(g); a.classList.add('tutulan'); kare = requestAnimationFrame(kay); }
    son = e; hayalet.style.translate = `${dx}px ${dy}px`; bak();
  };
  const kalk = e => {
    if (!bas || e.pointerId !== bas.id) return; const t = tutulan.var, h = hedef, suruk = !!hayalet; bitir(); if (!t) return; yutTik();
    if (suruk) { ses.patiSesi(); if (h) birak(...h); } else { sonMenu = Date.now(); menuAc(e.clientX - 20, e.clientY + 12); }
  };
  const vazgec = e => { if (!bas || e.pointerId === bas.id) bitir(); };
  a.addEventListener('pointerdown', e => {
    if (e.button || bas) return; bas = { x: e.clientX, y: e.clientY, id: e.pointerId };
    addEventListener('pointermove', oynat); addEventListener('pointerup', kalk); addEventListener('pointercancel', vazgec);
    saat = setTimeout(() => { if (!a.isConnected) return bitir(); tutulan.var = true; a.classList.add('basili'); navigator.vibrate?.(12); }, 420);
  });
  a.addEventListener('contextmenu', e => { e.preventDefault(); if (!bas && e.button === 2 && Date.now() - sonMenu > 600) menuAc(e.clientX, e.clientY); });
}

// Dosya: iPhone ve iPad paylaş menüsünü açar, ötekiler indirir. Nereye gideceği her seferinde elle seçilir. Vazgeçilirse false döner
export async function ver(ad, icerik, tip) {
  if (IOS && !globalThis.onizlemeIndir) { const f = new File([icerik], ad, { type: tip }); if (navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; console.error(e); } }
  await yedek.indir(ad, icerik, tip); return true;
}
const damga = () => { const t = new Date(), i = n => String(n).padStart(2, '0'); return `${t.getFullYear()}-${i(t.getMonth() + 1)}-${i(t.getDate())}-${i(t.getHours())}${i(t.getMinutes())}`; };
export const yedekVer = (tur, ek = '') => yedek.yedekMetni().then(m => ver(`not-defterim-${tur}-${damga()}${ek}.json`, m, 'application/json'));

// iPhone ve iPad'de ana ekrana eklenen uygulamanın notları Safari sekmesinden ayrıdır; yazmaya başlamadan söylenir
export function kurulumNotu(bildir) { if (IOS && !navigator.standalone && window.top === window && location.protocol === 'https:') bildir('Önce ana ekrana ekle: Paylaş, sonra Ana Ekrana Ekle. Burada yazdıkların oraya geçmez.', 'Tamam', () => {}, 0); }
