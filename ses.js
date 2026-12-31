// Sesler gerçek kayıtlardır (ses/ klasörü, kaynakları ses/KAYNAK.txt). Aynı ses üst üste gelmesin diye her seferinde başka kayıt çalar.
const AD = ['sayfa1', 'sayfa2', 'sayfa3', 'sayfa4', 'sayfa5', 'kapak', 'pati1', 'pati2', 'zincir', 'dugme', 'miyav1', 'miyav2', 'miyav3', 'miyav4', 'miril'];
let c, cikis, hazir, olcer; const ham = {}, ses = {}, sonCalan = {};
export const sesAcik = () => localStorage.getItem('nd-ses2') !== '0';
export const sesAyarla = a => { localStorage.setItem('nd-ses2', a ? '1' : '0'); if (a) uyan(); else odaSesi(null); };
for (const a of AD) ham[a] = fetch(`ses/${a}.mp3`).then(r => { if (!r.ok) throw Error(`ses/${a}.mp3 yok`); return r.arrayBuffer(); }).catch(e => { console.error(e); return null; });
// Tarayıcı sesi ancak ilk dokunuştan sonra açar; kayıtlar o anda çözülüp bekletilir
function uyan(zorla) {
  if (!sesAcik() && zorla !== true) return;
  if (!c) {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone ve iPad sessiz modda da çalsın
    c = new AudioContext(); olcer = c.createAnalyser(); olcer.fftSize = 2048; cikis = c.createDynamicsCompressor(); cikis.threshold.value = -10; cikis.connect(olcer).connect(c.destination);
    hazir = Promise.all(AD.map(async a => { const b = await ham[a]; if (b) ses[a] = await c.decodeAudioData(b); })).catch(console.error);
  }
  if (c.state !== 'running') c.resume().catch(console.error);
}
// Dokunmatik ekranda izin parmak kalkınca, farede basınca doğar
addEventListener('pointerdown', e => e.pointerType === 'mouse' && uyan(), true);
for (const o of ['touchend', 'click', 'keydown']) addEventListener(o, uyan, true);
addEventListener('visibilitychange', () => { if (!document.hidden && c && sesAcik()) c.resume().catch(console.error); });
async function cal(secenek, { guc = 1, bas = 0, hiz = .05 } = {}) {
  if (!sesAcik()) return; uyan(); const an = c.currentTime + bas; if (!ses[secenek[0]]) await hazir;
  const k = secenek.length > 1 ? secenek.filter(a => a !== sonCalan[secenek[0]]) : secenek, a = k[Math.floor(Math.random() * k.length)]; sonCalan[secenek[0]] = a;
  if (c.state !== 'running') await Promise.race([c.resume().catch(() => {}), new Promise(r => setTimeout(r, 350))]);
  if (c.state !== 'running' || !ses[a]) { const e = new Audio(`ses/${a}.mp3`); e.volume = Math.min(1, guc); await e.play(); return; } // ses motoru açılmazsa düz oynatıcı
  const n = c.createBufferSource(), g = c.createGain(); n.buffer = ses[a]; n.playbackRate.value = 1 + (Math.random() * 2 - 1) * hiz; g.gain.value = guc;
  n.connect(g).connect(cikis); n.start(Math.max(an, c.currentTime)); return g;
}
const SAYFA = ['sayfa1', 'sayfa2', 'sayfa3', 'sayfa4', 'sayfa5'], hata = e => console.error(e);
export const sayfaSesi = (bas = 0) => cal(SAYFA, { guc: .85, bas }).catch(hata);
export const acilisSesi = () => { cal(['kapak'], { guc: .35 }).catch(hata); sayfaSesi(.16); };
export const zincirSesi = () => { cal(['zincir'], { guc: .7 }).catch(hata); cal(['dugme'], { guc: .75, bas: .13 }).catch(hata); };
export const patiSesi = () => cal(['pati1', 'pati2'], { guc: .8 }).catch(hata);
let miril = null;
export const mirilti = async () => {
  try {
    const m = Math.random(); await cal([['miyav1', 'miyav2', 'miyav3', 'miyav4'][m < .4 ? 0 : m < .65 ? 1 : m < .85 ? 2 : 3]], { guc: m < .85 ? .8 : .55, hiz: .03 });
    miril?.gain.setTargetAtTime(0, c.currentTime, .15); miril = await cal(['miril'], { guc: 1, bas: .5, hiz: .02 }); // sevdikçe mırıltı üst üste binmez
  } catch (e) { hata(e); }
};
// Oda sesi: kesintisiz dönen yağmur ya da şömine. Uygulama her açılışta sessiz başlar.
let oda = null, odaNo = 0; const odaKayit = {};
export const odaGuc = () => { const g = parseFloat(localStorage.getItem('nd-oda-guc')); return g >= 0 && g <= 1 ? g : .5; };
export const odaCalan = () => oda?.ad ?? null;
export function odaGucYap(g) { localStorage.setItem('nd-oda-guc', String(g)); oda?.g?.gain.setTargetAtTime(g * g * 3.2, c.currentTime, .08); }
export async function odaSesi(ad) {
  const no = ++odaNo, eski = oda; oda = ad ? { ad } : null;
  if (eski?.n) { eski.g.gain.setTargetAtTime(0, c.currentTime, .35); eski.n.stop(c.currentTime + 2); }
  if (!ad) return; uyan(true);
  try {
    odaKayit[ad] ??= await fetch(`ses/${ad}.mp3`).then(r => { if (!r.ok) throw Error(`ses/${ad}.mp3 yok`); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b));
    if (c.state !== 'running') await c.resume(); if (no !== odaNo) return;
    const n = c.createBufferSource(), g = c.createGain(); n.buffer = odaKayit[ad]; n.loop = true; n.loopStart = .1; n.loopEnd = 54.1; // kaydın sonu başıyla birebir aynı, ek yeri duyulmaz
    g.gain.value = 0; n.connect(g).connect(olcer); n.start(0, .1 + Math.random() * 50); g.gain.setTargetAtTime(odaGuc() ** 2 * 3.2, c.currentTime, .6); oda = { ad, n, g };
  } catch (e) { if (no === odaNo) oda = null; hata(e); throw new Error('Oda sesi açılamadı.'); }
}
// Ses denemesi: bir miyav çalar ve ne olduğunu söyler
export async function dene() {
  if (!sesAcik()) return { tamam: false, yazi: 'Sesler kapalı' };
  uyan(); let tepe = 0; const v = new Float32Array(2048); const o = setInterval(() => { olcer.getFloatTimeDomainData(v); for (const x of v) tepe = Math.max(tepe, Math.abs(x)); }, 30);
  try { await cal(['miyav2'], { guc: 1, hiz: 0 }); } catch (e) { hata(e); clearInterval(o); return { tamam: false, yazi: `Ses açılamadı (${e.name})` }; }
  await new Promise(r => setTimeout(r, 700)); clearInterval(o); const n = Object.keys(ses).length;
  return tepe > .02 ? { tamam: true, yazi: 'Ses çalındı' } : { tamam: false, yazi: `Ses çıkmadı (${c.state}, ${n}/${AD.length})` };
}
