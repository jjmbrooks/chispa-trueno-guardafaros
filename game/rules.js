// Chispa y Trueno: guardafaros. Reglas del juego.
// Basado en la plantilla timing-arcade de Game-Anything (MIT): se conserva el contrato
// register()/GAME_RULES, el reloj de ticks fijos, las acciones contacto/esperar, las rachas,
// el «perfecto», las fases y el entorno para agentes (observe/task/setup/verify).
// Se reemplaza el modelo: en vez de contar aciertos, cada impulso a tiempo acelera un rotor
// con imán; la corriente (aguja) y la luz dependen de su movimiento.
(() => {
  const config = {
    family: 'timing-arcade', tickMs: 50,
    window: 0.065, perfect: 0.018,          // ventana de fase (fracción de vuelta)
    stopped: 0.0016, starter: 0.009,        // rotor parado y empujón de arranque
    boost: 0.0042, friction: 0.9952,        // impulso y freno natural por tick
    cap: 0.030, fullSpeed: 0.030,
    levels: [
      { id: 'aguja', ticks: 2400, goalRight: 10, goalLeft: 10, peak: 0.5, swapEvery: 400 },
      { id: 'corriente', ticks: 3000, leds: [30, 55, 80], hold: 200, shopAt: [5, 12], swapEvery: 400 },
      { id: 'apagon', ticks: 2400, lit: 45, hold: 700, gustEvery: 160, gustLen: 45, gustFriction: 0.986, swapEvery: 300, release: 90 },
    ],
    upgrades: { vueltas: { turns: 1.35 }, iman: { magnet: 1.35 }, engrane: { boost: 1.3, cap: 1.2 } },
    tiers: [ { window: 1.25, friction: 1.0005 }, { window: 1, friction: 1 }, { window: 0.8, friction: 0.9995 } ],
  };
  const cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const wait = { id: 'wait', type: 'wait', idle: true };
  const impulse = { id: 'act', type: 'contact' };
  const next = { id: 'next', type: 'continue' };
  const retry = { id: 'retry', type: 'continue' };
  const frac = (x) => x - Math.floor(x);

  function freshLevel(S, level) {
    Object.assign(S, {
      level, mode: level === 0 ? 'play' : 'play', t: 0, angle: 0.25, speed: 0, needle: 0, light: 0,
      used: -1, swing: 0, rights: 0, lefts: 0, held: 0, gust: 0, player: 0, shop: false,
      goodLevel: 0, notice: '', ok: null, lastDelta: null, released: 0,
    });
    if (level < 2) S.up = S.level === 0 ? { vueltas: false, iman: false, engrane: false } : S.up;
  }
  function initial(seed, tier, offset = 0) {
    const S = { seed, tier, offset, round: 0, good: 0, bad: 0, streak: 0, best: 0, perfect: 0, points: 0,
      fails: 0, done: [false, false, false], stars: [0, 0, 0], last: '', events: [], up: { vueltas: false, iman: false, engrane: false } };
    freshLevel(S, 0);
    return S;
  }
  const L = (S) => config.levels[S.level];
  const tier = (S) => config.tiers[S.tier] ?? config.tiers[1];
  const turns = (S) => S.up.vueltas ? config.upgrades.vueltas.turns : 1;
  const magnet = (S) => S.up.iman ? config.upgrades.iman.magnet : 1;
  const topSpeed = (S) => config.cap * (S.up.engrane ? config.upgrades.engrane.cap : 1);
  const kick = (S) => config.boost * (S.up.engrane ? config.upgrades.engrane.boost : 1);
  // Distancia (con signo, en fracción de vuelta) del polo más cercano a la bobina (ángulo 0).
  // Polo N en angle, polo S en angle + 0.5. Devuelve { pole: 'N'|'S', d }.
  function nearest(S) {
    const dn = frac(S.angle + 0.5) - 0.5;
    const ds = frac(S.angle) - 0.5;
    return Math.abs(dn) <= Math.abs(ds) ? { pole: 'N', d: dn, index: Math.floor(S.angle + 0.5) * 2 }
      : { pole: 'S', d: ds, index: Math.floor(S.angle) * 2 + 1 };
  }
  const assist = (S) => 1 + 0.2 * Math.min(S.levelFails || 0, 2);
  const inWindow = (S) => Math.abs(nearest(S).d) <= config.window * tier(S).window * assist(S);
  // Corriente inducida (cualitativa): solo con movimiento; el sentido depende del CAMBIO:
  // se usa la derivada de la campana respecto a la posición del polo. Polo acercándose
  // (d < 0): aguja a un lado; polo alejándose (d > 0): aguja al otro lado (pasa por 0 en el
  // centro). El polo S invierte el sentido. Girar al revés invierte la aguja. Sin clamp.
  function current(S) {
    if (Math.abs(S.speed) < 1e-6) return 0;
    const n = nearest(S);
    const bump = -(n.d / 0.09) * Math.exp(-Math.pow(n.d / 0.09, 2)) * 2.33;
    const size = (S.speed / config.fullSpeed) * turns(S) * magnet(S) * bump;
    return (n.pole === 'N' ? 1 : -1) * size;
  }
  const power = (S) => cap((Math.abs(S.speed) / config.fullSpeed) * turns(S) * magnet(S) * 72, 0, 100);
  const status = (S) => S.done[2] && S.mode === 'won' ? 'won' : S.fails >= 5 ? 'lost' : 'playing';

  function actions(S) {
    if (S.mode === 'shop') return ['vueltas', 'iman', 'engrane'].filter((k) => !S.up[k]).map((k) => ({ id: 'up-' + k, type: 'upgrade' }));
    if (S.mode === 'clear') return [next];
    if (S.mode === 'failed') return [retry];
    if (S.mode === 'release') return [wait];
    return [impulse, wait];
  }
  const phase = (S) => ['opening', 'rhythm', 'finale'][S.level];
  function result(S, notice, ok) { S.notice = notice; S.ok = ok; S.events = [notice]; S.round++; }

  function tick(S) {
    const lv = L(S);
    const before = nearest(S);
    let friction = config.friction * tier(S).friction;
    if (S.level === 2 && S.mode === 'play') {
      S.gust = (S.t % lv.gustEvery) >= lv.gustEvery - lv.gustLen ? 1 : 0;
      if (S.gust) friction = lv.gustFriction;
    }
    if (S.mode === 'play' && S.t > 0 && S.t % lv.swapEvery === 0) { S.player = 1 - S.player; S.notice = 'swap'; S.events = ['swap']; }
    if (S.mode === 'release') friction = 0.95;
    S.speed *= friction;
    if (Math.abs(S.speed) < config.stopped * 0.35) S.speed = 0;
    S.angle += S.speed;
    S.needle = current(S);
    S.light += (power(S) - S.light) * (S.mode === 'release' ? 0.15 : 0.08);
    if (S.light < 2 && S.speed === 0) S.light = 0;
    const after = nearest(S);
    // Vaivenes de la aguja: un vaivén termina cuando la aguja vuelve a la zona central
    // (o cruza directo al otro lado) después de haber llegado a una marca.
    const thr = lv.peak;
    const center = thr * 0.4;
    if (Math.abs(S.speed) > 0) S.approachDir = Math.sign(S.speed);
    const countSwing = () => {
      if (S.level !== 0) return;
      // El vaivén de llegada termina cuando el polo está en la bobina (d ≈ 0);
      // el de salida termina cuando el polo ya se alejó.
      const tag = Math.abs(after.d) < 0.08 ? ':llega' : ':aleja';
      if (S.swing === 1 && S.rights < lv.goalRight) { S.rights++; S.events.push('right' + tag); }
      if (S.swing === -1 && S.lefts < lv.goalLeft) { S.lefts++; S.events.push('left' + tag); }
    };
    if (S.needle >= thr) {
      if (S.swing === -1) countSwing();
      S.swing = 1;
    } else if (S.needle <= -thr) {
      if (S.swing === 1) countSwing();
      S.swing = -1;
    } else if (Math.abs(S.needle) < center && S.swing) {
      countSwing();
      S.swing = 0;
    }
    if (Math.abs(before.d) <= 0.12 && Math.abs(after.d) > 0.12) {
      // el polo salió de la bobina sin recibir impulso
      if (S.used !== before.index && Math.abs(S.speed) > config.stopped && S.mode === 'play') { if (S.streak) S.events.push('missed'); S.streak = 0; }
    }
    S.t++;
    if (S.mode === 'release') {
      S.released++;
      if (S.released >= lv.release && S.speed === 0 && S.light === 0) { S.mode = 'won'; S.done[2] = true; S.notice = 'won'; S.events = ['won']; }
      return;
    }
    // metas
    if (S.level === 1) { if (S.light >= lv.leds[2]) S.held++; }
    if (S.level === 2) { if (S.light >= lv.lit - 5 * Math.min(S.levelFails || 0, 2)) S.held++; }
    const goal = S.level === 0 ? S.rights >= lv.goalRight && S.lefts >= lv.goalLeft
      : S.held >= lv.hold;
    if (goal) {
      S.stars[S.level] = Math.max(S.stars[S.level], starsFor(S));
      if (S.level === 2) { S.mode = 'release'; S.released = 0; S.notice = 'release'; S.events = ['release']; }
      else { S.mode = 'clear'; S.done[S.level] = true; S.notice = 'clear'; S.events = ['clear']; }
      return;
    }
    if (S.t >= lv.ticks) { S.mode = 'failed'; S.fails++; S.levelFails = (S.levelFails || 0) + 1; S.notice = 'timeout'; S.events = ['timeout']; S.streak = 0; }
  }
  function starsFor(S) {
    const left = 1 - S.t / L(S).ticks;
    return left > 0.45 ? 3 : left > 0.2 ? 2 : 1;
  }

  function apply(S, action) {
    S.events = [];
    if (action.id === 'wait') { tick(S); return; }
    if (action.id === 'next') { freshLevel(S, S.level + 1); S.levelFails = 0; result(S, 'level', true); return; }
    if (action.id === 'retry') { freshLevel(S, S.level); result(S, 'retry', true); return; }
    if (action.type === 'upgrade') {
      S.up[action.id.slice(3)] = true; S.mode = 'play'; result(S, 'upgrade', true); return;
    }
    // Impulso
    if (S.speed < config.stopped) {
      S.speed = Math.max(S.speed, config.starter); S.lastDelta = null; result(S, 'start', true); return;
    }
    const n = nearest(S);
    const win = config.window * tier(S).window * assist(S);
    if (Math.abs(n.d) <= win) {
      if (S.used === n.index) { S.notice = 'again'; S.events = ['again']; return; }
      S.used = n.index;
      const perfect = Math.abs(n.d) <= config.perfect;
      S.speed = Math.min(topSpeed(S), S.speed + kick(S) * (perfect ? 1.3 : 1));
      S.good++; S.goodLevel++; S.streak++; S.best = Math.max(S.best, S.streak);
      S.perfect += Number(perfect);
      S.points += (perfect ? 120 : 80) + Math.min(S.streak - 1, 8) * 10;
      S.lastDelta = n.d;
      result(S, perfect ? 'perfectHit' : 'hit', true);
      if (S.level === 1 && L(S).shopAt.includes(S.goodLevel) && actions({ ...S, mode: 'shop' }).length) S.mode = 'shop';
    } else {
      S.bad++; S.streak = 0; S.speed *= 0.9; S.lastDelta = n.d;
      result(S, n.d < 0 ? 'early' : 'late', false);
    }
  }

  function observe(S) {
    const n = nearest(S);
    return { level: S.level, mode: S.mode, t: S.t, ticks: L(S).ticks, speed: S.speed, needle: S.needle,
      light: S.light, pole: n.pole, phase: n.d, streak: S.streak, points: S.points, rights: S.rights, lefts: S.lefts,
      held: S.held, gust: S.gust, upgrades: { ...S.up } };
  }

  const tiers = [0, 1, 2];
  window.GAME_RULES = {
    config, status, actions, apply, phase, observe, current, power, nearest, inWindow,
    init(seed, tools) { return initial(seed, 1); },
    progress(S) { return cap((S.done.filter(Boolean).length + (S.mode === 'play' ? S.held / ((L(S).hold) || 1) * 0.3 : 0)) / 3, 0, 1); },
    tags(S, action) { return [(action.idle ? !inWindow(S) || S.used === nearest(S).index : inWindow(S)) ? 'K1:follow' : 'K1:violate']; },
    env: {
      observe,
      task({ difficulty }, random) { return { tier: tiers[difficulty] ?? 1, offset: 1 + Math.floor(random() * 31) }; },
      setup(S, task) { Object.assign(S, initial(S.seed, task.spec.tier, task.spec.offset)); S.angle = 0.25 + task.spec.offset / 1000; },
      verify(S) {
        const outcome = status(S);
        return { success: outcome === 'won', outcome, score: S.points,
          metrics: { levels: S.done.filter(Boolean).length, good: S.good, bad: S.bad, fails: S.fails } };
      },
      counterfactual(S) { return [{ ...clone(S), _rng: S._rng ^ 311 }]; },
    },
  };
})();
