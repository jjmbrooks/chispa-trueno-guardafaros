// Interfaz de «Chispa y Trueno: guardafaros».
// Se conserva de la plantilla timing-arcade: kernel GAKernel, window.__GA__, reloj de ticks
// fijos con requestAnimationFrame, banderas __GA_READY__/__GA_LIFE__, sonido sintetizado.
import { mountScene } from './scene.js';
import { playCue } from './sound.js';

const $ = (s) => document.querySelector(s);
const game = window.GAKernel(window.GAME_RULES);
const G = game.api;
const { config } = game.def;
const R = game.def;
const query = new URLSearchParams(location.search);
const seed = (Number(query.get('seed')) >>> 0) || 1;
const fast = query.has('fast');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const stage = $('#stage');
const scene = mountScene($('canvas'));
const BEST_KEY = 'chispa-trueno-guardafaros.best';
const players = ['CHISPA', 'TRUENO'];
let T;                // textos
let muted = true;     // sonido apagado por defecto
let elapsed = 0, time = 0, lastFrame, recent = null, lastMode, cardBlob = null, swapTimer = 0;
let names = '';

const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const setState = (s) => { root.dataset.gaState = s; };
const best = () => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } };
const saveBest = (v) => { try { if (v > best()) localStorage.setItem(BEST_KEY, String(v)); } catch {} };
const playerName = () => (($('#names').value || '').replace(/\s+/g, ' ').trim().slice(0, 40)) || T.defaultNames;

window.__GA__ = G;
window.__GA_READY__ = false;
window.__GA_LIFE__ = () => ({ actors: [{ id: 'instrument', action: game.S.last, revision: game.S.round,
  state: recent && recent.age < 900 ? (recent.ok ? 'contact' : 'miss') : 'idle' }] });

function vars(S) {
  const lv = config.levels[S.level];
  return { rights: S.rights, lefts: S.lefts, goalR: lv.goalRight, goalL: lv.goalLeft,
    held: Math.round((S.held || 0) * config.tickMs / 100) / 10 + ' s', hold: Math.round((lv.hold || 0) * config.tickMs / 1000) + ' s',
    streak: S.streak, points: S.points, pct: Math.round(S.light) };
}

function toast(msg, ok = true) {
  const n = $('#news');
  n.textContent = msg; n.dataset.tone = ok ? 'success' : 'danger'; n.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { n.hidden = true; }, 1800);
}

function hud() {
  const S = game.S;
  const lv = T.levels[S.level];
  const v = vars(S);
  $('#level').textContent = lv.name;
  $('#goal').textContent = fill(lv.goal, v);
  $('#progress').textContent = S.level === 0 ? fill(T.progressL1, v) : fill(T.progressHold, v);
  $('#streak').textContent = fill(T.streak, v);
  $('#points').textContent = fill(T.points, v);
  const left = 1 - S.t / config.levels[S.level].ticks;
  $('#timebar i').style.width = Math.max(0, left * 100).toFixed(1) + '%';
  $('#timebar').classList.toggle('low', left < 0.25);
  $('#impulse').disabled = S.mode !== 'play' || root.dataset.gaState !== 'playing';
  $('#prompt').textContent = T.prompt;
  $('#prompt').hidden = !(S.level === 0 && S.goodLevel < 6 && S.mode === 'play');
  $('#impulse').textContent = S.mode === 'release' ? 'SUELTEN…' : S.speed < config.stopped ? '¡ARRANCAR!' : '¡IMPULSO!';
}

function overlay() {
  const S = game.S;
  const st = root.dataset.gaState;
  $('#intro').hidden = st !== 'ready';
  $('#menu').hidden = st !== 'paused';
  $('#shop').hidden = !(st === 'playing' && S.mode === 'shop');
  $('#interlude').hidden = !(st === 'playing' && (S.mode === 'clear' || S.mode === 'failed'));
  $('#end').hidden = st !== 'ended';
  stage.dataset.overlay = [...document.querySelectorAll('.panel')].some((p) => !p.hidden) ? 'on' : 'off';
  stage.dataset.status = G.status();
  $('#pause').disabled = st !== 'playing';
}

function showInterlude() {
  const S = game.S;
  const box = $('#interlude');
  if (S.mode === 'clear') {
    const n = S.stars[S.level];
    $('#stars').innerHTML = '★★★'.split('').map((s, i) => `<span class="${i < n ? '' : 'off'}">★</span>`).join('');
    box.querySelector('h2').textContent = T.clearTitle[S.level];
    box.querySelector('.why').textContent = T.levels[S.level].clear;
    box.querySelector('.nextgoal').textContent = T.levels[S.level].next;
    $('#continue').textContent = T.continue;
  } else {
    $('#stars').innerHTML = '';
    box.querySelector('h2').textContent = T.fail.title;
    box.querySelector('.why').textContent = T.fail.why;
    box.querySelector('.nextgoal').textContent = T.levels[S.level].intro;
    $('#continue').textContent = T.fail.button;
  }
}

function showShop() {
  const wrap = $('#upgrades');
  wrap.replaceChildren();
  for (const a of G.legalActions()) {
    const key = a.id.slice(3);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.dataset.gaAction = a.id;
    b.innerHTML = `<span>${T.upgrades[key][0]}</span><small>${T.upgrades[key][1]}</small>`;
    b.onclick = () => { G.step(a.id); toast('Mejora: ' + T.upgrades[key][0]); sync(); };
    wrap.append(b);
  }
}

function sync() {
  const S = game.S;
  if (S.mode !== lastMode) {
    if (S.mode === 'shop') showShop();
    if (S.mode === 'clear' || S.mode === 'failed') showInterlude();
    if (S.mode === 'play' && (lastMode === 'clear' || lastMode === 'failed' || lastMode === undefined)) toast(T.levels[S.level].intro);
    if (S.mode === 'release') toast(T.notices.release);
    if (S.mode === 'won') finish();
    if (G.status() === 'lost' && root.dataset.gaState !== 'ended') finish();
    lastMode = S.mode;
  }
  overlay();
  hud();
}

function interact() {
  if (root.dataset.gaState !== 'playing' || game.S.mode !== 'play') return;
  const before = game.S.round;
  if (!G.step('act')) return;
  elapsed = Math.min(elapsed, config.tickMs);
  const S = game.S;
  if (S.round !== before || S.notice === 'again') {
    recent = { notice: S.notice, ok: S.ok, perfect: S.notice === 'perfectHit', age: 0 };
    if (S.notice === 'perfectHit') scene.kick(1);
    if (['early', 'late', 'again', 'start'].includes(S.notice)) toast(T.notices[S.notice], S.ok !== false);
    if (!muted) playCue(S.ok ? (S.notice === 'perfectHit' ? 'perfect' : 'good') : 'miss', 'square');
    if (navigator.vibrate && S.notice === 'perfectHit') { try { navigator.vibrate(25); } catch {} }
    const btn = $('#impulse'); btn.classList.add('flash'); setTimeout(() => btn.classList.remove('flash'), 120);
  }
  sync();
}

function onEvents(S) {
  for (const e of S.events || []) {
    if (e === 'swap') {
      const sw = $('#swap'); sw.textContent = fill(T.swap, { name: players[S.player] === 'CHISPA' ? 'Chispa' : 'Trueno' }); sw.hidden = false;
      swapTimer = 1600;
      if (!muted) playCue('good', 'triangle');
    }
    if (/^(right|left):/.test(e) && S.level === 0) toast(T.notices[e.endsWith(':llega') ? 'arriving' : 'leaving']);
    if (e === 'missed') toast(T.notices.missed, false);
    if (e === 'timeout' && !muted) playCue('miss', 'square');
    if ((e === 'clear' || e === 'won') && !muted) playCue('won', 'square');
  }
  S.events = [];
}

function frame(now) {
  const dt = lastFrame === undefined ? 0 : Math.min(100, now - lastFrame);
  lastFrame = now;
  if (!document.hidden) {
    time = (now % 256000) / 1000;
    if (recent) recent.age += dt;
    if (swapTimer > 0) { swapTimer -= dt; if (swapTimer <= 0) $('#swap').hidden = true; }
    const S = game.S;
    if (!fast && root.dataset.gaState === 'playing' && (S.mode === 'play' || S.mode === 'release')) {
      elapsed += dt;
      let guard = 0;
      while (elapsed >= config.tickMs && guard++ < 6) {
        elapsed -= config.tickMs;
        G.step('wait');
        onEvents(game.S);
        if (game.S.mode !== 'play' && game.S.mode !== 'release') { elapsed = 0; break; }
      }
      sync();
    }
  }
  scene.resize();
  const S = game.S;
  scene.paint({ S, fraction: (S.mode === 'play' || S.mode === 'release') && root.dataset.gaState === 'playing' && !reduced.matches ? Math.min(1, elapsed / config.tickMs) : 0,
    time, recent, reduced: reduced.matches, players });
  requestAnimationFrame(frame);
}

// ---------- tarjeta de logro (mismo enfoque que la opción B) ----------
function star(c, x, y, r, on) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fillStyle = on ? '#ffe174' : 'rgba(255,255,255,.35)'; c.fill();
  c.lineWidth = 6; c.strokeStyle = '#241f3a'; c.stroke();
}
function wrapText(c, text, x, y, maxW, lh) {
  const words = text.split(' '); let lineTxt = ''; const lines = [];
  for (const w of words) { const t = lineTxt ? lineTxt + ' ' + w : w; if (c.measureText(t).width > maxW && lineTxt) { lines.push(lineTxt); lineTxt = w; } else lineTxt = t; }
  lines.push(lineTxt);
  lines.forEach((l, i) => c.fillText(l, x, y + i * lh));
  return lines.length;
}
async function makeCard(S) {
  const W = 1080, H = 1350;
  const k = document.createElement('canvas'); k.width = W; k.height = H;
  const c = k.getContext('2d');
  try { await document.fonts.load('80px Anton'); } catch {}
  const F = (s) => `${s}px Anton, system-ui, sans-serif`;
  c.fillStyle = '#e3a94b'; c.fillRect(0, 0, W, H);
  c.save(); c.translate(W / 2, 470);
  for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 1400, i / 24 * Math.PI * 2, (i + 0.5) / 24 * Math.PI * 2); c.closePath(); c.fillStyle = i % 2 ? '#f0c264' : '#d99a45'; c.fill(); }
  c.restore();
  c.fillStyle = '#241f3a'; c.fillRect(0, 0, W, 150);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#ffe174'; c.font = F(64); c.fillText('CHISPA Y TRUENO: GUARDAFAROS', W / 2, 78);
  // faro
  c.fillStyle = 'rgba(255,246,176,.75)'; c.beginPath(); c.moveTo(W / 2, 330); c.lineTo(W / 2 - 520, 230); c.lineTo(W / 2 - 520, 430); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(W / 2, 330); c.lineTo(W / 2 + 520, 230); c.lineTo(W / 2 + 520, 430); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.strokeStyle = '#241f3a'; c.lineWidth = 8;
  c.beginPath(); c.moveTo(W / 2 - 60, 640); c.lineTo(W / 2 + 60, 640); c.lineTo(W / 2 + 38, 360); c.lineTo(W / 2 - 38, 360); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#d8382f'; c.fillRect(W / 2 - 52, 560, 104, 50); c.fillRect(W / 2 - 44, 450, 88, 50);
  c.fillStyle = '#fff27a'; c.fillRect(W / 2 - 40, 290, 80, 70); c.strokeRect(W / 2 - 40, 290, 80, 70);
  c.fillStyle = '#842950'; c.beginPath(); c.moveTo(W / 2 - 55, 290); c.lineTo(W / 2 + 55, 290); c.lineTo(W / 2, 220); c.closePath(); c.fill(); c.stroke();
  // título del logro
  c.fillStyle = '#ffe174'; c.strokeStyle = '#241f3a'; c.lineWidth = 14; c.lineJoin = 'round'; c.font = F(96);
  c.strokeText('¡EL FARO ESTÁ ENCENDIDO!', W / 2, 735); c.fillText('¡EL FARO ESTÁ ENCENDIDO!', W / 2, 735);
  // nombres
  c.fillStyle = '#fffbe8'; c.fillRect(70, 800, W - 140, 150); c.lineWidth = 8; c.strokeRect(70, 800, W - 140, 150);
  c.fillStyle = '#241f3a'; c.font = F(names.length > 24 ? 60 : 76); c.fillText(names, W / 2, 875, W - 180);
  // estrellas por nivel
  const lv = ['AGUJA', 'CORRIENTE', 'APAGÓN'];
  lv.forEach((n, i) => {
    const x = 220 + i * 320;
    c.fillStyle = '#241f3a'; c.font = F(40); c.fillText(n, x, 1000);
    for (let s = 0; s < 3; s++) star(c, x - 80 + s * 80, 1065, 34, s < S.stars[i]);
  });
  c.fillStyle = '#241f3a'; c.fillRect(0, 1130, W, 220);
  c.fillStyle = '#ffffff'; c.font = F(46);
  c.fillText(`${S.points} PUNTOS · RACHA MÁXIMA X${S.best} · ${S.perfect} PERFECTOS`, W / 2, 1180, W - 80);
  c.fillStyle = '#ffe174'; c.font = F(40);
  c.fillText('SOLO HAY CORRIENTE MIENTRAS EL IMÁN SE MUEVE', W / 2, 1240, W - 80);
  c.fillStyle = '#ffffff'; c.font = F(32);
  const date = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  c.fillText(`Del Átomo al Universo · Prepa 42 · ${date}`, W / 2, 1300, W - 80);
  return new Promise((res) => k.toBlob((b) => res(b), 'image/png'));
}
async function finish() {
  const S = game.S;
  saveBest(S.points);
  setState('ended');
  $('#end h2').textContent = G.status() === 'won' ? T.clearTitle[2] : T.lostTitle;
  $('#end .why').textContent = fill(T.endWhy, { names, points: S.points, best: best() });
  cardBlob = await makeCard(S);
  const img = $('#card');
  if (img.src) URL.revokeObjectURL(img.src);
  img.src = URL.createObjectURL(cardBlob);
  overlay();
}
$('#share').onclick = async () => {
  if (!cardBlob) return;
  const file = new File([cardBlob], 'faro-encendido.png', { type: 'image/png' });
  const text = `¡${names} encendimos el faro con ${game.S.points} puntos en «Chispa y Trueno: guardafaros»!`;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Chispa y Trueno: guardafaros', text }); }
    catch (e) { if (e && e.name !== 'AbortError') toast('No se pudo compartir; usen «Descargar imagen».', false); }
  } else {
    toast('Este navegador no comparte imágenes; se descargará la tarjeta.', false);
    $('#download').click();
  }
};
$('#download').onclick = () => {
  if (!cardBlob) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(cardBlob); a.download = 'faro-encendido.png';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};

// ---------- controles ----------
$('#impulse').addEventListener('pointerdown', (e) => { if (e.button === 0 || e.pointerType !== 'mouse') { e.preventDefault(); interact(); } });
$('#impulse').addEventListener('click', (e) => { if (!e.detail) interact(); });
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && root.dataset.gaState === 'playing' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); if (!e.repeat) interact(); }
  if (e.key === 'Escape') { if (root.dataset.gaState === 'playing') { setState('paused'); sync(); } else if (root.dataset.gaState === 'paused') { setState('playing'); lastFrame = undefined; sync(); } }
});
$('#start').onclick = () => { names = playerName(); setState('playing'); lastFrame = undefined; elapsed = 0; recent = null; sync(); };
$('#names').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#start').click(); });
$('#continue').onclick = () => { const id = G.legalActions()[0]?.id; if (id) G.step(id); recent = null; elapsed = 0; sync(); };
$('#pause').onclick = () => { setState('paused'); sync(); };
$('#resume').onclick = () => { setState('playing'); lastFrame = undefined; sync(); };
$('#reset').onclick = backToNames;
// «Jugar otra vez»: vuelve a la pantalla de nombre, vacío, para que la siguiente pareja
// no herede los nombres anteriores en su tarjeta.
function backToNames() {
  clearNames();
  G.reset(seed);
  lastMode = undefined;
  recent = null;
  setState('ready');
  sync();
}
function clearNames() {
  names = '';
  $('#names').value = '';
  try {
    for (const k of Object.keys(localStorage)) {
      if (/name|nombre|apodo|nick/i.test(k) && !/best/i.test(k)) localStorage.removeItem(k);
    }
  } catch {}
}
$('#restart').onclick = backToNames;
// Al cargar (incluye recarga y volver con el botón atrás del navegador) el nombre empieza vacío.
window.addEventListener('pageshow', () => { clearNames(); });
clearNames();
$('#sound').onclick = () => {
  muted = !muted;
  $('#sound').textContent = muted ? 'Sonido' : 'Sonido ✓';
  $('#sound').setAttribute('aria-pressed', String(!muted));
  if (!muted) playCue('good', 'square');
};

const res = await fetch('./i18n/es.json');
if (!res.ok) throw new Error('No se pudo cargar el texto en español');
T = await res.json();
G.reset(seed);
setState('ready');
lastMode = game.S.mode;
sync();
try { await document.fonts.load('20px Anton'); } catch {}
performance.mark('ga:first-playable-frame');
window.__GA_READY__ = true;
requestAnimationFrame(frame);
