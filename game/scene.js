// Escena de «Chispa y Trueno: guardafaros», dibujada en código (canvas 2D) con la paleta
// del paquete Bold Comic de Game-Anything. Usa los ayudantes de dibujo de la plantilla (draw.js).
import { line, oval, poly, rect, seeded, sparks } from './draw.js';
import tokens from './style-pack/tokens.mjs';

const TAU = Math.PI * 2;
const P = tokens.palette;
const N_RED = '#d8382f';
const S_BLUE = '#2f63c9';
const COPPER = '#c9772f';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const frac = (x) => x - Math.floor(x);
const blend = (a, b, k) => {
  const ch = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = ch(a), B = ch(b);
  return '#' + A.map((v, i) => Math.round(v + k * (B[i] - v)).toString(16).padStart(2, '0')).join('');
};
const ink = P.ink;

function geometry(w, h) {
  const cx = w * 0.5;
  const cy = h * 0.45;
  const R = Math.min(w * 0.2, h * 0.095);
  return { w, h, cx, cy, R, gx: w * 0.53, gy: h * 0.75, gr: Math.min(w * 0.26, 100),
    lx: w * 0.86, ly: h * 0.33 };
}

function burst(c, x, y, r, color, spikes = 12) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = i / (spikes * 2) * TAU;
    const rr = i % 2 ? r * 0.72 : r;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  poly(c, pts, color, ink, 3);
}

function text(c, value, x, y, size, color, stroke = ink, rot = 0, align = 'center') {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.font = `${size}px Anton, system-ui, sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (stroke) { c.lineWidth = Math.max(3, size / 7); c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(value, 0, 0); }
  c.fillStyle = color;
  c.fillText(value, 0, 0);
  c.restore();
}

function sky(c, g, level, time, gust, light) {
  const { w, h } = g;
  if (level < 2) {
    rect(c, 0, 0, w, h, P.sky);
    // rayos de cómic
    c.save();
    c.translate(w * 0.5, h * 0.45);
    c.rotate(time * 0.03);
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, h, i / 16 * TAU, (i + 0.5) / 16 * TAU);
      c.closePath();
      c.fillStyle = i % 2 ? blend(P.sky, P.surface, 0.35) : blend(P.sky, P.danger, 0.18);
      c.fill();
    }
    c.restore();
  } else {
    rect(c, 0, 0, w, h, blend(P.night, S_BLUE, 0.18));
    if (gust) {
      c.save(); c.globalAlpha = 0.18 + 0.12 * Math.sin(time * 40); rect(c, 0, 0, w, h, '#ffffff'); c.restore();
    }
    c.save();
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const x = frac(seeded(i) + time * (gust ? 0.9 : 0.35)) * (w + 60) - 30;
      const y = frac(seeded(i + 99) + time * 1.6) * h;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - (gust ? 22 : 8), y + 18); c.stroke();
    }
    c.restore();
  }
  // mar y costa
  const seaY = h * 0.39;
  const sea = level < 2 ? blend(S_BLUE, P.sky, 0.25) : blend(P.night, S_BLUE, 0.4);
  const pts = [[0, h]];
  for (let x = 0; x <= w + 10; x += 10) pts.push([x, seaY + Math.sin(x / 26 + time * 2) * 3]);
  pts.push([w, h]);
  poly(c, pts, sea);
  // halftone sobre el mar
  c.save(); c.fillStyle = 'rgba(255,255,255,.18)';
  for (let y = seaY + 10; y < h; y += 14) for (let x = (y / 14 % 2) * 7; x < w; x += 14) { c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
  c.restore();
  // muelle donde trabaja la cuadrilla
  rect(c, 0, h * 0.53, w, h * 0.47, level < 2 ? blend(P.ground, P.surface, 0.25) : blend(P.mid, P.night, 0.4));
  line(c, [[0, h * 0.53], [w, h * 0.53]], ink, 3);
  for (let x = 20; x < w; x += 46) line(c, [[x, h * 0.53], [x - 8, h]], 'rgba(36,31,58,.25)', 2);
}

function lighthouse(c, g, light, time, level) {
  const { lx, ly, h } = g;
  const base = h * 0.41;
  const on = clamp(light / 100, 0, 1);
  // haz
  if (on > 0.15) {
    c.save();
    c.globalAlpha = 0.15 + 0.4 * on;
    const a = Math.sin(time * 1.4) * 0.6 + Math.PI;
    c.beginPath(); c.moveTo(lx, ly);
    c.arc(lx, ly, 260 * on, a - 0.16, a + 0.16); c.closePath();
    c.fillStyle = '#fff6b0'; c.fill();
    c.restore();
  }
  poly(c, [[lx - 16, base], [lx + 16, base], [lx + 10, ly + 12], [lx - 10, ly + 12]], '#ffffff', ink, 3);
  for (let k = 0; k < 3; k++) {
    const y0 = base - (base - ly - 12) * (k * 2 + 1) / 6, y1 = base - (base - ly - 12) * (k * 2 + 2) / 6;
    const s0 = 16 - 6 * (base - y0) / (base - ly - 12), s1 = 16 - 6 * (base - y1) / (base - ly - 12);
    poly(c, [[lx - s0, y0], [lx + s0, y0], [lx + s1, y1], [lx - s1, y1]], N_RED);
  }
  oval(c, lx, ly, 13 + 10 * on, 13 + 10 * on, `rgba(255,240,140,${0.25 + 0.6 * on})`);
  rect(c, lx - 11, ly - 10, 22, 22, on > 0.1 ? blend('#5a5a6e', '#fff27a', on) : '#5a5a6e', 3);
  c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(lx - 11, ly - 10, 22, 22);
  poly(c, [[lx - 14, ly - 10], [lx + 14, ly - 10], [lx, ly - 24]], P.accent, ink, 3);
  // barco que espera la luz
  const bx = g.w * 0.18 + Math.sin(time * 0.5) * 8, by = h * 0.405;
  poly(c, [[bx - 26, by], [bx + 26, by], [bx + 18, by + 12], [bx - 18, by + 12]], level < 2 ? P.success : '#333', ink, 2);
  line(c, [[bx, by], [bx, by - 26]], ink, 3);
  poly(c, [[bx + 2, by - 24], [bx + 20, by - 6], [bx + 2, by - 6]], '#ffffff', ink, 2);
}

function robot(c, x, y, size, color, active, bounce, name, time, big) {
  const hop = -Math.abs(Math.sin(bounce * Math.PI)) * size * 0.35;
  const yy = y + hop + Math.sin(time * 3 + x) * 1.5;
  oval(c, x, y + size * 0.55, size * 0.7, size * 0.14, 'rgba(36,31,58,.25)');
  if (big) {
    rect(c, x - size * 0.5, yy - size * 0.55, size, size * 0.95, color, 6);
    c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(x - size * 0.5, yy - size * 0.55, size, size * 0.95);
    rect(c, x - size * 0.36, yy - size * 1.05, size * 0.72, size * 0.5, blend(color, '#ffffff', 0.2), 6);
    c.strokeRect(x - size * 0.36, yy - size * 1.05, size * 0.72, size * 0.5);
  } else {
    oval(c, x, yy - size * 0.1, size * 0.45, size * 0.48, color);
    c.beginPath(); c.ellipse(x, yy - size * 0.1, size * 0.45, size * 0.48, 0, 0, TAU); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
    oval(c, x, yy - size * 0.72, size * 0.34, size * 0.27, blend(color, '#ffffff', 0.2));
    c.beginPath(); c.ellipse(x, yy - size * 0.72, size * 0.34, size * 0.27, 0, 0, TAU); c.stroke();
    line(c, [[x, yy - size * 0.98], [x, yy - size * 1.2]], ink, 3);
    burst(c, x, yy - size * 1.26, 7 + Math.sin(time * 9) * 1.5, P.surface, 6);
  }
  const eyeY = big ? yy - size * 0.8 : yy - size * 0.74;
  oval(c, x - size * 0.13, eyeY, size * 0.07, size * 0.08, active ? '#fff' : ink);
  oval(c, x + size * 0.13, eyeY, size * 0.07, size * 0.08, active ? '#fff' : ink);
  text(c, name, x, y + size * 0.82, 15, active ? P.surface : '#ffffff', ink);
  if (active) {
    text(c, '▼', x, yy - size * (big ? 1.35 : 1.6), 16, P.surface, ink);
  }
}

function generator(c, g, S, angle, time, recent) {
  const { cx, cy, R } = g;
  const turns = S.up.vueltas ? 10 : 6;
  // base
  rect(c, cx - R * 1.35, cy + R * 0.7, R * 2.7, R * 0.6, P.mid, 4);
  c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(cx - R * 1.35, cy + R * 0.7, R * 2.7, R * 0.6);
  // ventana de fase (zona de la bobina)
  const n = window.GAME_RULES.nearest({ ...S, angle });
  const winHalf = window.GAME_RULES.config.window * (1 + 0.2 * Math.min(S.levelFails || 0, 2)) * TAU;
  const live = S.mode === 'play' && Math.abs(n.d) * TAU <= winHalf && S.speed > 0 && S.used !== n.index;
  c.save();
  c.beginPath(); c.moveTo(cx, cy);
  c.arc(cx, cy, R * 1.28, -Math.PI / 2 - winHalf, -Math.PI / 2 + winHalf); c.closePath();
  c.fillStyle = live ? (n.pole === 'N' ? 'rgba(216,56,47,.55)' : 'rgba(47,99,201,.55)') : 'rgba(255,225,116,.55)';
  c.fill(); c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
  c.restore();
  // disco del rotor
  oval(c, cx, cy, R, R, '#f3ead2');
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.strokeStyle = ink; c.lineWidth = 4; c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU + angle * TAU;
    line(c, [[cx + Math.sin(a) * R * 0.86, cy - Math.cos(a) * R * 0.86], [cx + Math.sin(a) * R * 0.97, cy - Math.cos(a) * R * 0.97]], ink, 2);
  }
  // imán de barra: N en "angle", S opuesto
  const a = angle * TAU;
  const ux = Math.sin(a), uy = -Math.cos(a);
  const px = -uy, py = ux;
  const half = R * 0.82, wd = R * 0.26;
  const quad = (s0, s1, col) => poly(c, [
    [cx + ux * s0 + px * wd, cy + uy * s0 + py * wd], [cx + ux * s1 + px * wd, cy + uy * s1 + py * wd],
    [cx + ux * s1 - px * wd, cy + uy * s1 - py * wd], [cx + ux * s0 - px * wd, cy + uy * s0 - py * wd]], col, ink, 3);
  quad(0, half, N_RED);
  quad(-half, 0, S_BLUE);
  text(c, 'N', cx + ux * half * 0.6, cy + uy * half * 0.6, 20, '#fff', ink);
  text(c, 'S', cx - ux * half * 0.6, cy - uy * half * 0.6, 20, '#fff', ink);
  oval(c, cx, cy, 7, 7, ink);
  // manivela
  const ca = a + Math.PI / 2;
  line(c, [[cx, cy], [cx + Math.sin(ca) * R * 0.55, cy - Math.cos(ca) * R * 0.55]], ink, 7);
  oval(c, cx + Math.sin(ca) * R * 0.55, cy - Math.cos(ca) * R * 0.55, 8, 8, P.accent);
  // bobina arriba
  const bw = R * 1.05, bh = R * 0.42, by = cy - R - bh - 4;
  rect(c, cx - bw / 2 - 6, by - 4, bw + 12, bh + 8, P.mid, 3);
  for (let i = 0; i < turns; i++) {
    const x = cx - bw / 2 + (i + 0.5) * bw / turns;
    const glow = clamp(Math.abs(S.needle), 0, 1);
    rect(c, x - bw / turns * 0.42, by, bw / turns * 0.84, bh, blend(COPPER, '#ffe9a0', glow * 0.7), 4);
  }
  c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(cx - bw / 2 - 6, by - 4, bw + 12, bh + 8);
  text(c, S.up.vueltas ? 'BOBINA CON MÁS VUELTAS' : 'BOBINA', cx, by - 14, 15, P.surface, ink);
  if (S.up.iman) text(c, 'IMÁN FUERTE', cx, cy + R * 1.0, 14, '#fff', ink);
  if (live) text(c, '¡AHORA!', cx + bw * 0.9, by + bh / 2, 22, P.surface, ink, -0.15);
  if (recent && recent.ok && recent.age < 1050) sparks(c, cx, by + bh / 2, recent.age, P.surface, recent.perfect ? 1.3 : 0.9);
  return { coilX: cx, coilY: by + bh / 2, coilW: bw };
}

function gauge(c, g, S, level, peakMark) {
  const { gx, gy, gr } = g;
  rect(c, gx - gr - 14, gy - gr - 18, gr * 2 + 28, gr + 46, '#fffbe8', 6);
  c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(gx - gr - 14, gy - gr - 18, gr * 2 + 28, gr + 46);
  c.beginPath(); c.arc(gx, gy, gr, Math.PI, TAU); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
  const span = Math.PI / 3;
  if (peakMark) {
    // Marcas de meta del mismo color neutro en ambos lados: nada debe sugerir «N = derecha».
    for (const sgn of [1, -1]) {
      c.beginPath();
      const a0 = -Math.PI / 2 + sgn * span * peakMark, a1 = -Math.PI / 2 + sgn * span * 1.4;
      c.arc(gx, gy, gr - 9, Math.min(a0, a1), Math.max(a0, a1));
      c.strokeStyle = ink; c.lineWidth = 14; c.stroke();
    }
  }
  for (let i = -6; i <= 6; i++) {
    const a = -Math.PI / 2 + i / 6 * span * 1.4;
    line(c, [[gx + Math.cos(a) * gr * 0.82, gy + Math.sin(a) * gr * 0.82], [gx + Math.cos(a) * gr, gy + Math.sin(a) * gr]], ink, i === 0 ? 4 : 2);
  }
  text(c, '⇐', gx - gr * 0.9, gy - 6, 24, ink, '#fffbe8');
  text(c, '⇒', gx + gr * 0.9, gy - 6, 24, ink, '#fffbe8');
  text(c, '0', gx, gy - gr - 4, 14, ink, null);
  const a = -Math.PI / 2 + clamp(S.needle, -1.4, 1.4) * span;
  line(c, [[gx, gy], [gx + Math.cos(a) * gr * 0.92, gy + Math.sin(a) * gr * 0.92]], P.accent, 5);
  oval(c, gx, gy, 9, 9, ink);
  text(c, 'DETECTOR DE CORRIENTE', gx, gy + 16, 15, ink, null);
}

function leds(c, g, light, thresholds) {
  const y = g.cy - g.R * 2.15;
  thresholds.forEach((th, i) => {
    const x = g.w * 0.13 + i * 34;
    const on = light >= th;
    if (on) oval(c, x, y, 18, 18, 'rgba(255,240,120,.55)');
    oval(c, x, y, 11, 12, on ? '#fff27a' : '#7d7590');
    c.beginPath(); c.ellipse(x, y, 11, 12, 0, 0, TAU); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
    rect(c, x - 6, y + 11, 12, 8, '#9aa', 2);
  });
  text(c, 'LED', g.w * 0.13 + 34, y + 32, 14, '#fff', ink);
}

function application(c, g, level, light) {
  // aplicaciones reales de la inducción, una por nivel
  const x = 42, y = g.h * 0.665;
  const on = clamp(light / 80, 0, 1);
  c.save();
  if (level === 0) { // dinamo de bici
    c.lineWidth = 3; c.strokeStyle = ink;
    c.beginPath(); c.arc(x - 14, y, 13, 0, TAU); c.stroke(); c.beginPath(); c.arc(x + 20, y, 13, 0, TAU); c.stroke();
    line(c, [[x - 14, y], [x, y - 14], [x + 20, y], [x + 4, y], [x - 14, y]], ink, 3);
    rect(c, x + 22, y - 24, 8, 12, COPPER, 2);
    oval(c, x + 34, y - 18, 5 + 4 * on, 5 + 4 * on, on > 0.2 ? '#fff27a' : '#777');
  } else if (level === 1) { // linterna de manivela
    rect(c, x - 22, y - 10, 40, 20, P.accent, 5);
    line(c, [[x - 4, y - 10], [x - 4, y - 24], [x + 8, y - 24]], ink, 3);
    poly(c, [[x + 18, y - 12], [x + 30, y - 18], [x + 30, y + 18], [x + 18, y + 12]], '#ddd', ink, 2);
    if (on > 0.2) { c.globalAlpha = on * 0.6; poly(c, [[x + 30, y - 18], [x + 70, y - 34], [x + 70, y + 34], [x + 30, y + 18]], '#fff6b0'); }
  } else { // Eco-refugio con su generador
    poly(c, [[x - 24, y], [x + 24, y], [x + 24, y - 22], [x, y - 40], [x - 24, y - 22]], P.success, ink, 3);
    rect(c, x - 8, y - 18, 16, 14, on > 0.3 ? '#fff27a' : '#333', 2);
  }
  c.restore();
  const label = [['DINAMO', 'DE BICI'], ['LINTERNA', 'DE MANIVELA'], ['GENERADOR', 'ECO-REFUGIO']][level];
  text(c, label[0], 6, y + 30, 14, '#fff', ink, 0, 'left');
  text(c, label[1], 6, y + 47, 14, '#fff', ink, 0, 'left');
}

export function mountScene(canvas) {
  const c = canvas.getContext('2d');
  let g;
  let shake = 0;
  return {
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!g || g.w !== w || g.h !== h) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        g = geometry(w, h);
      }
      return g;
    },
    kick(power) { shake = Math.max(shake, power); },
    paint({ S, fraction, time, recent, reduced, players }) {
      if (!g) return;
      const angle = S.angle + S.speed * fraction;
      c.save();
      if (shake > 0.05 && !reduced) { c.translate((seeded(time * 60) - 0.5) * shake * 10, (seeded(time * 77) - 0.5) * shake * 10); shake *= 0.86; }
      sky(c, g, S.level, reduced ? 0 : time, S.gust, S.light);
      lighthouse(c, g, S.level === 2 ? S.light : S.light * 0.6, reduced ? 0 : time, S.level);
      application(c, g, S.level, S.light);
      if (S.level === 1) leds(c, g, S.light, window.GAME_RULES.config.levels[1].leds);
      const coil = generator(c, g, S, angle, time, recent);
      // cables de la bobina al detector
      line(c, [[coil.coilX - coil.coilW / 2 - 6, coil.coilY], [g.cx - g.R * 1.2, coil.coilY], [g.cx - g.R * 1.2, g.gy - g.gr - 18]], ink, 3);
      line(c, [[coil.coilX + coil.coilW / 2 + 6, coil.coilY], [g.cx + g.R * 1.2, coil.coilY], [g.cx + g.R * 1.2, g.gy - g.gr - 18]], ink, 3);
      const age = recent ? recent.age : 99999;
      const bounce = age < 400 ? age / 400 : 0;
      const act = S.level === 2 ? S.player : (S.good % 2);
      robot(c, g.cx - g.R * 1.75, g.cy + g.R * 0.55, 46, P.surface, act === 0, act === 0 ? bounce : 0, players[0], time, false);
      robot(c, g.cx + g.R * 1.75, g.cy + g.R * 0.55, 54, '#9b6bd0', act === 1, act === 1 ? bounce : 0, players[1], time, true);
      gauge(c, g, S, S.level, S.level === 0 ? window.GAME_RULES.config.levels[0].peak : 0);
      if (recent && recent.age < 900) {
        const k = recent.age / 900;
        const label = { perfectHit: '¡PERFECTO!', hit: '¡BIEN!', early: '¡PRONTO!', late: '¡TARDE!', start: '¡ARRANCA!' }[recent.notice];
        if (label) {
          const col = recent.ok ? (recent.notice === 'perfectHit' ? P.surface : '#ffffff') : '#ffb3a8';
          const y = g.cy - g.R * 2.5 - k * 20;
          c.save(); c.globalAlpha = 1 - k * k;
          if (recent.notice === 'perfectHit') burst(c, g.cx, y, 70 + 10 * Math.sin(k * 6), P.accent, 14);
          text(c, label, g.cx, y, recent.notice === 'perfectHit' ? 34 : 28, col, ink, -0.08);
          if (S.streak > 1 && recent.ok) text(c, `RACHA x${S.streak}`, g.cx, y + 34, 18, '#fff', ink, -0.08);
          c.restore();
        }
      }
      if (S.gust && S.mode === 'play') text(c, '¡RÁFAGA!', g.w * 0.5, g.h * 0.36, 26, '#fff', ink, 0.08);
      c.restore();
    },
  };
}
