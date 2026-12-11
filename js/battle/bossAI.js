// =============================================================
// ボス AI：形態（phase）ごとに攻撃パターンを順番に繰り出す。
//   すべての範囲攻撃は予兆（telegraph）を表示してから発動する。
// =============================================================

const TAU = Math.PI * 2;

export function createBossEntity(b, e, id, def) {
  e.boss = true; e.bossId = id; e.bossDef = def;
  e.type = id; e.def = { name: def.name, sprite: def.sprite, c1: def.c1, c2: def.c2, ai: 'boss' };
  e.r = def.r;
  e.maxHp = e.hp = def.hp * b.hpMulF * (1 + b.t / 300);
  e.atk = def.atk * b.atkMulF * (1 + b.t / 400);
  e.speed = def.speed; e.elem = def.elem; e.kbRes = 1; e.xp = 0;
  e.phaseIdx = 0; e.act = null; e.actCd = 1.6; e.patIdx = 0; e.invuln = 1.2; e.jump = 0; e.alpha = 1;
  e.enter = 1.2;
}

function phaseOf(e) { return e.bossDef.phases[e.phaseIdx]; }

export function updateBoss(b, e, dt) {
  const p = b.player;
  if (e.invuln > 0) e.invuln -= dt;
  if (e.enter > 0) { e.enter -= dt; return; }
  // 形態変化
  const phases = e.bossDef.phases;
  const ratio = e.hp / e.maxHp;
  if (e.phaseIdx + 1 < phases.length && ratio <= phases[e.phaseIdx + 1].at) {
    e.phaseIdx++;
    e.act = null; e.jump = 0; e.alpha = 1;
    e.invuln = 1.4; e.actCd = 1.4;
    b.telegraphs.length = 0;
    b.emit('bossPhase', { msg: phases[e.phaseIdx].msg || '' });
    b.emit('shake', { amt: 16 });
    b.addFx({ type: 'ring', x: e.x, y: e.y, r0: e.r, r1: e.r * 5, life: 0.7, color: e.bossDef.c2 });
    // 衝撃波で押し返す
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (d < 220) { p.x = e.x + dx / d * 220; p.y = e.y + dy / d * 220; }
    return;
  }
  e.face = p.x > e.x ? 1 : -1;
  if (e.act) {
    e.act.t += dt;
    e.act.step(b, e, dt, e.act);
    if (e.act.t >= e.act.dur) { e.act = null; e.jump = 0; }
    return;
  }
  // 通常移動（ゆっくり追跡）
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (d > e.r + 70) { e.x += dx / d * e.speed * e.slowF * dt; e.y += dy / d * e.speed * e.slowF * dt; }
  e.actCd -= dt;
  if (e.actCd <= 0) {
    const ph = phaseOf(e);
    const name = ph.patterns[e.patIdx % ph.patterns.length];
    e.patIdx++;
    const mk = PATTERNS[name];
    if (mk) e.act = Object.assign({ t: 0, name }, mk(b, e));
    e.actCd = ph.cd * (0.85 + Math.random() * 0.3);
  }
}

// ---- ヘルパー ----
function ring(b, e, n, speed, dmgMul, color, off = 0, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    b.addEBullet(e.x, e.y, Math.cos(a) * speed, Math.sin(a) * speed, e.atk * dmgMul, Object.assign({ color, r: 8, life: 4 }, o));
  }
}
function aimAt(e, p) { return Math.atan2(p.y - e.y, p.x - e.x); }
function summon(b, e, type, n, dist = 90) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Math.random();
    const m = b.spawnEnemy(type, e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist, { force: true });
    if (m) b.addFx({ type: 'puff', x: m.x, y: m.y, r: 20, life: 0.4, color: e.bossDef.c2 });
  }
}
/** 突進：予兆→高速移動 */
function dashAction(b, e, warn = 0.75, len = 520, w = 76, speed = 1100) {
  const p = b.player;
  return {
    dur: warn + len / speed + 0.25,
    init: false,
    step(b, e, dt, a) {
      if (!a.init) {
        a.init = true; a.ang = aimAt(e, p);
        b.addTelegraph({ shape: 'rect', x: e.x, y: e.y, ang: a.ang, len, w, warn, dmg: e.atk * 1.3, color: '#ff4a4a' });
      }
      if (a.t < warn) { e.shake = 1; return; }
      e.shake = 0;
      if (a.t < warn + len / speed) {
        e.x += Math.cos(a.ang) * speed * dt; e.y += Math.sin(a.ang) * speed * dt;
        if (b.fxScale > 0.3) b.addPart(e.x, e.y, 0, 0, 0.35, e.r * 0.6, e.bossDef.c1, 'ghost');
      }
    },
  };
}

// ---- 攻撃パターン ----
export const PATTERNS = {
  // キングジェリー
  slam: (b, e) => ({
    dur: 1.6,
    step(b, e, dt, a) {
      const p = b.player;
      if (a.t < 0.7) {
        e.jump = Math.sin(Math.min(1, a.t / 0.7) * Math.PI / 2) * 160; e.invuln = 0.1;
        e.x += (p.x - e.x) * Math.min(1, dt * 3.2); e.y += (p.y - e.y) * Math.min(1, dt * 3.2);
      } else if (!a.tg) {
        a.tg = b.addTelegraph({ shape: 'circle', x: e.x, y: e.y, r: 120, warn: 0.6, dmg: e.atk * 1.6, color: '#ff4a4a', art: e.type === 'kingSlime' ? 'water_wave' : null,
          onFire: (b) => { b.emit('shake', { amt: 12 }); ring(b, e, e.phaseIdx ? 16 : 12, 170, 0.8, '#ffe14d'); } });
      } else if (a.t < 1.3) { e.jump = 160 * (1 - (a.t - 0.7) / 0.6); e.invuln = 0.05; }
      else e.jump = 0;
    },
  }),
  slam2: (b, e) => {
    const first = PATTERNS.slam(b, e);
    let second = null;
    return {
      dur: 3.3,
      step(b, e, dt, a) {
        if (a.t < 1.6) { first.t = a.t; first.step(b, e, dt, first); first.t = a.t; return; }
        if (!second) { second = Object.assign({ t: 0 }, PATTERNS.slam(b, e)); }
        second.t += dt; second.step(b, e, dt, second);
      },
    };
  },
  summonSlimes: (b, e) => ({ dur: 0.8, step(b, e, dt, a) { if (!a.done) { a.done = true; summon(b, e, 'minislime', e.phaseIdx ? 8 : 5, e.r + 30); } } }),
  ring: (b, e) => ({
    dur: 1.2,
    step(b, e, dt, a) {
      const waves = e.phaseIdx ? 3 : 2;
      for (let i = 0; i < waves; i++) {
        if (!a['w' + i] && a.t >= i * 0.35) { a['w' + i] = 1; ring(b, e, 14, 150, 0.8, '#ffd34f', i * 0.22); b.emit('sfx', { name: 'magic' }); }
      }
    },
  }),
  // 狼王
  dash: (b, e) => dashAction(b, e, 0.75, 560, 80, 1150),
  tripleDash: (b, e) => {
    let cur = null, n = 0;
    return {
      dur: 4.2,
      step(b, e, dt, a) {
        if (!cur || cur.t >= cur.dur) { if (n >= 3) return; cur = Object.assign({ t: 0 }, dashAction(b, e, 0.55, 480, 76, 1200)); n++; }
        cur.t += dt; cur.step(b, e, dt, cur);
      },
    };
  },
  howl: (b, e) => ({
    dur: 1.0,
    step(b, e, dt, a) {
      if (!a.done) {
        a.done = true;
        b.emit('shake', { amt: 8 });
        b.addFx({ type: 'ring', x: e.x, y: e.y, r0: e.r, r1: 260, life: 0.6, color: '#bfe8ff' });
        summon(b, e, 'wolf', e.phaseIdx ? 6 : 4, 120);
      }
    },
  }),
  iceBreath: (b, e) => ({
    dur: 1.4,
    step(b, e, dt, a) {
      if (!a.done) {
        a.done = true;
        const ang = aimAt(e, b.player);
        b.addTelegraph({ shape: 'cone', x: e.x, y: e.y, ang, r: 340, half: 0.45, warn: 0.85, dmg: e.atk * 1.4, color: '#59c8ff', sfx: 'ice',
          onFire: (b) => { for (let i = 0; i < 9; i++) { const aa = ang + (i - 4) * 0.1; b.addEBullet(e.x, e.y, Math.cos(aa) * 240, Math.sin(aa) * 240, e.atk * 0.7, { color: '#bfe8ff', r: 7 }); } } });
      }
    },
  }),
  iceRing: (b, e) => ({
    dur: 1.3,
    step(b, e, dt, a) {
      if (!a.done) { a.done = true; const p = b.player; b.addTelegraph({ shape: 'ring', x: p.x, y: p.y, r1: 80, r2: 230, warn: 1.0, dmg: e.atk * 1.5, color: '#59c8ff', sfx: 'ice' }); }
    },
  }),
  // 茨の魔女
  spiral: (b, e) => ({
    dur: 2.2,
    step(b, e, dt, a) {
      a.acc = (a.acc || 0) + dt;
      while (a.acc > 0.09) {
        a.acc -= 0.09; a.ang = (a.ang || 0) + 0.38;
        for (let k = 0; k < 2; k++) { const an = a.ang + k * Math.PI; b.addEBullet(e.x, e.y, Math.cos(an) * 150, Math.sin(an) * 150, e.atk * 0.7, { color: '#ff5a9a', r: 7 }); }
      }
    },
  }),
  spiral2: (b, e) => ({
    dur: 2.6,
    step(b, e, dt, a) {
      a.acc = (a.acc || 0) + dt;
      while (a.acc > 0.08) {
        a.acc -= 0.08; a.ang = (a.ang || 0) + 0.3;
        for (let k = 0; k < 4; k++) { const an = a.ang + k * Math.PI / 2; b.addEBullet(e.x, e.y, Math.cos(an) * 165, Math.sin(an) * 165, e.atk * 0.7, { color: '#ff5a9a', r: 7, curve: 0.25 }); }
      }
    },
  }),
  thornLines: (b, e) => ({
    dur: 1.3,
    step(b, e, dt, a) {
      if (a.done) return; a.done = true;
      const p = b.player, ang = aimAt(e, p);
      for (let i = -1; i <= 1; i++) {
        const px = -Math.sin(ang) * i * 110, py = Math.cos(ang) * i * 110;
        b.addTelegraph({ shape: 'rect', x: e.x + px - Math.cos(ang) * 100, y: e.y + py - Math.sin(ang) * 100, ang, len: 800, w: 56, warn: 1.0, dmg: e.atk * 1.3, color: '#ff3d8a', sfx: 'dark' });
      }
    },
  }),
  thornCross: (b, e) => ({
    dur: 1.4,
    step(b, e, dt, a) {
      if (a.done) return; a.done = true;
      const p = b.player, base = Math.random() * Math.PI;
      for (let i = 0; i < 4; i++) {
        const ang = base + i * Math.PI / 4;
        b.addTelegraph({ shape: 'rect', x: p.x - Math.cos(ang) * 400, y: p.y - Math.sin(ang) * 400, ang, len: 800, w: 50, warn: 1.1, dmg: e.atk * 1.3, color: '#ff3d8a', sfx: 'dark' });
      }
    },
  }),
  thornRing: (b, e) => ({
    dur: 1.3,
    step(b, e, dt, a) { if (!a.done) { a.done = true; const p = b.player; b.addTelegraph({ shape: 'ring', x: p.x, y: p.y, r1: 90, r2: 260, warn: 1.05, dmg: e.atk * 1.4, color: '#ff3d8a', sfx: 'dark' }); } },
  }),
  teleport: (b, e) => ({
    dur: 1.0,
    step(b, e, dt, a) {
      if (a.t < 0.4) { e.alpha = 1 - a.t / 0.4; e.invuln = 0.1; }
      else if (!a.moved) {
        a.moved = true;
        const p = b.player, an = Math.random() * TAU, r = 240 + Math.random() * 80;
        b.addFx({ type: 'puff', x: e.x, y: e.y, r: 50, life: 0.4, color: '#b06bff' });
        e.x = p.x + Math.cos(an) * r; e.y = p.y + Math.sin(an) * r;
        if (b.arena) { const dx = e.x - b.arena.x, dy = e.y - b.arena.y, d = Math.hypot(dx, dy); if (d > b.arena.r - 60) { e.x = b.arena.x + dx / d * (b.arena.r - 60); e.y = b.arena.y + dy / d * (b.arena.r - 60); } }
      } else { e.alpha = Math.min(1, (a.t - 0.4) / 0.4); }
      if (a.t >= a.dur - dt) e.alpha = 1;
    },
  }),
  summonBats: (b, e) => ({ dur: 0.8, step(b, e, dt, a) { if (!a.done) { a.done = true; summon(b, e, 'thornbat', e.phaseIdx ? 10 : 7, 70); } } }),
  // 千年樹王
  rootLines: (b, e) => ({
    dur: 1.5,
    step(b, e, dt, a) {
      if (a.done) return; a.done = true;
      const p = b.player, base = aimAt(e, p);
      const n = e.phaseIdx >= 1 ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const ang = i === 0 ? base : base + (i / n) * TAU;
        b.addTelegraph({ shape: 'rect', x: e.x, y: e.y, ang, len: 760, w: 60, warn: 1.1, dmg: e.atk * 1.4, color: '#c08a3a', burstColor: '#8a5a2a', art: 'vines' });
      }
    },
  }),
  rootRing: (b, e) => ({
    dur: 1.4,
    step(b, e, dt, a) { if (!a.done) { a.done = true; const p = b.player; b.addTelegraph({ shape: 'ring', x: p.x, y: p.y, r1: 85, r2: 280, warn: 1.1, dmg: e.atk * 1.5, color: '#c08a3a', burstColor: '#6b4a2a', art: 'vines' }); } },
  }),
  sporeRing: (b, e) => ({
    dur: 1.2,
    step(b, e, dt, a) {
      if (!a.w0) { a.w0 = 1; ring(b, e, 20, 120, 0.8, '#b8ff6b'); }
      if (!a.w1 && a.t > 0.5) { a.w1 = 1; ring(b, e, 20, 120, 0.8, '#b8ff6b', Math.PI / 20); }
    },
  }),
  sporeSpiral: (b, e) => ({
    dur: 2.4,
    step(b, e, dt, a) {
      a.acc = (a.acc || 0) + dt;
      while (a.acc > 0.1) {
        a.acc -= 0.1; a.ang = (a.ang || 0) + 0.45;
        for (let k = 0; k < 3; k++) { const an = a.ang + k * TAU / 3; b.addEBullet(e.x, e.y, Math.cos(an) * 140, Math.sin(an) * 140, e.atk * 0.75, { color: '#b8ff6b', r: 8 }); }
      }
    },
  }),
  summonTreants: (b, e) => ({ dur: 1.0, step(b, e, dt, a) { if (!a.done) { a.done = true; summon(b, e, 'treant', e.phaseIdx ? 3 : 2, 110); summon(b, e, 'goblin', 4, 140); } } }),
  leafRain: (b, e) => ({
    dur: 2.0,
    step(b, e, dt, a) {
      const p = b.player;
      a.acc = (a.acc || 0) + dt;
      while (a.acc > 0.18) {
        a.acc -= 0.18;
        const onP = Math.random() < 0.35;
        const x = onP ? p.x : p.x + (Math.random() - 0.5) * 520, y = onP ? p.y : p.y + (Math.random() - 0.5) * 520;
        b.addTelegraph({ shape: 'circle', x, y, r: 58, warn: 0.9, dmg: e.atk * 1.2, color: '#6bdf6b', burstColor: '#3aa84a' });
      }
    },
  }),
  // グリードミミック
  chomp: (b, e) => dashAction(b, e, 0.6, 380, 90, 1000),
  tripleChomp: (b, e) => PATTERNS.tripleDash(b, e),
  coinSpit: (b, e) => ({
    dur: 1.0,
    step(b, e, dt, a) {
      if (a.done) return; a.done = true;
      const ang = aimAt(e, b.player);
      for (let i = 0; i < 9; i++) { const an = ang + (i - 4) * 0.14; b.addEBullet(e.x, e.y, Math.cos(an) * 230, Math.sin(an) * 230, e.atk * 0.8, { color: '#ffd34f', r: 8, kind: 'coin' }); }
      b.emit('sfx', { name: 'coin' });
    },
  }),
  coinRing: (b, e) => ({
    dur: 1.2,
    step(b, e, dt, a) {
      if (!a.w0) { a.w0 = 1; ring(b, e, 24, 160, 0.8, '#ffd34f', 0, { kind: 'coin' }); }
      if (!a.w1 && a.t > 0.5) { a.w1 = 1; ring(b, e, 24, 160, 0.8, '#ffd34f', Math.PI / 24, { kind: 'coin' }); }
    },
  }),
};
