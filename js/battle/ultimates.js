// =============================================================
// 必殺技（15種）
//   startUlt で効果オブジェクトを生成し、updateUlts が毎フレーム進める。
//   power はキャラごとの倍率（高レアほど大きい）。
// =============================================================
const TAU = Math.PI * 2;

export const ULT_INFO = {
  bladeStorm: '周囲を連続で斬り払う', meteor: '画面全体に隕石を降らせる', shadowStrike: '敵の間を駆け抜け確定会心', arrowRain: '全方位へ矢を連射',
  summonSpirits: '精霊を大量召喚', holyShield: '無敵＋聖なる衝撃波＋回復', berserk: '攻撃速度・攻撃力が大幅上昇', blizzard: '氷柱を降らせ鈍足化',
  netherGate: '冥界の門から亡者を解放', dragonBreath: '前方へ竜のブレス', demonSwords: '巨大な魔剣を周囲に展開', timeStop: '敵の時間を停止',
  judgment: '光柱で敵を浄化', blackHole: 'ブラックホールで全てを吸い込む', genesis: '画面内の全てを浄化しHP全回復',
};

export function startUlt(b, ult) {
  const p = b.player;
  const pw = ult.power || 1;
  const dmg = b.atkF * pw;
  const elem = ult.elem || b.st.elem;
  const color = b.charColor();
  const fx = { type: ult.type, t: 0, dur: 1, pw, dmg, elem, color, step: null };
  p.iframes = Math.max(p.iframes, 1.0);
  b.addFx({ type: 'ultFlash', x: p.x, y: p.y, life: 0.6, color });
  b.emit('sfx', { name: 'ult' });
  b.emit('shake', { amt: 8 });
  const S = STARTERS[ult.type] || STARTERS.bladeStorm;
  S(b, fx);
  b.ultFx.push(fx);
}

export function updateUlts(b, dt) {
  for (let i = b.ultFx.length - 1; i >= 0; i--) {
    const u = b.ultFx[i];
    u.t += dt;
    if (u.step) u.step(b, u, dt);
    if (u.t >= u.dur) { if (u.end) u.end(b, u); b.ultFx.splice(i, 1); }
  }
}

function every(u, dt, interval, fn) {
  u.acc = (u.acc || 0) + dt;
  while (u.acc >= interval) { u.acc -= interval; fn(); }
}
function inView(b, e, m = 0) {
  const p = b.player;
  return Math.abs(e.x - p.x) < b.view.w / 2 + m && Math.abs(e.y - p.y) < b.view.h / 2 + m;
}

const STARTERS = {
  bladeStorm(b, u) {
    u.dur = 1.5;
    u.step = (b, u, dt) => every(u, dt, 0.28, () => {
      const p = b.player, R = 230 * b.st.area;
      b.addFx({ type: 'slash', x: p.x, y: p.y - 10, ang: u.t * 6, r: R, arc: TAU, life: 0.3, color: u.color, evo: true, lv: 8 });
      b.damageArea(p.x, p.y, R, u.dmg * 6, { elem: u.elem, kb: 2, sfx: false });
      b.emit('sfx', { name: 'slash' }); b.emit('shake', { amt: 4 });
    });
  },
  meteor(b, u) {
    u.dur = 2.2;
    u.step = (b, u, dt) => every(u, dt, 0.12, () => {
      const p = b.player;
      const x = p.x + (Math.random() - 0.5) * b.view.w, y = p.y + (Math.random() - 0.5) * b.view.h;
      const R = 95 * b.st.area * Math.min(1.6, u.pw);
      b.addProj({ kind: 'falling', sprite: 'meteor', x, y, r: R, delay: 0.45, life: 0.5, color: u.elem === 'light' ? '#fff3b0' : '#ff6b3d', evo: true, pierce: 999,
        onLand: (bb) => { bb.explosion(x, y, R, u.dmg * 10, u.elem === 'light' ? '#fff3b0' : '#ff6b3d', u.elem); } });
    });
  },
  blizzard(b, u) {
    u.dur = 2.4;
    u.step = (b, u, dt) => every(u, dt, 0.1, () => {
      const p = b.player;
      const x = p.x + (Math.random() - 0.5) * b.view.w, y = p.y + (Math.random() - 0.5) * b.view.h;
      const R = 80 * b.st.area;
      b.addProj({ kind: 'falling', sprite: 'icicle', x, y, r: R, delay: 0.35, life: 0.4, color: '#bfe8ff', pierce: 999,
        onLand: (bb) => { bb.addFx({ type: 'explosion', x, y, r: R, life: 0.35, color: '#bfe8ff' }); bb.damageArea(x, y, R, u.dmg * 7, { elem: 'ice', freeze: 0.5, sfx: false }); bb.emit('sfx', { name: 'ice' }); } });
    });
  },
  shadowStrike(b, u) {
    u.dur = 1.4;
    const p = b.player;
    p.buffs.invuln = 1.6;
    const hit = new Set();
    u.step = (b, u, dt) => every(u, dt, 0.09, () => {
      const e = b.nearestEnemy(p.x, p.y, 520, hit);
      if (!e) return;
      hit.add(e.id);
      const ox = p.x, oy = p.y;
      p.x = e.x - (e.x - p.x) * 0.1; p.y = e.y - (e.y - p.y) * 0.1;
      b.addFx({ type: 'chain', x: ox, y: oy, x2: p.x, y2: p.y, life: 0.25, color: u.color });
      b.addFx({ type: 'slash', x: e.x, y: e.y, ang: Math.random() * TAU, r: 70, arc: 2.2, life: 0.2, color: u.color });
      b.damageArea(e.x, e.y, 70, u.dmg * 9, { elem: u.elem, forceCrit: true, sfx: false });
      b.emit('sfx', { name: 'crit' });
    });
  },
  arrowRain(b, u) {
    u.dur = 1.5;
    u.step = (b, u, dt) => every(u, dt, 0.25, () => {
      const p = b.player, n = 28;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + u.t;
        b.addProj({ kind: 'bullet', sprite: 'arrow', x: p.x, y: p.y - 12, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, r: 9, dmg: u.dmg * 2.6, pierce: 6, life: 0.8, elem: u.elem, color: u.color, ang: a, trail: true });
      }
      b.emit('sfx', { name: 'arrow' });
    });
  },
  summonSpirits(b, u) {
    u.dur = 0.1;
    const p = b.player;
    const n = Math.round(6 * Math.min(2, u.pw));
    for (let i = 0; i < n; i++) b.addAlly('spirit', p.x, p.y, { life: 12, dmg: u.dmg * 2.2, speed: 330, cd: 0.4, aoe: 45, elem: u.elem, color: u.color, r: 13 });
    b.addFx({ type: 'ring', x: p.x, y: p.y, r0: 20, r1: 200, life: 0.6, color: u.color });
  },
  holyShield(b, u) {
    u.dur = 0.1;
    const p = b.player;
    p.buffs.invuln = 5;
    b.healPct(0.3);
    const R = 280 * b.st.area;
    b.addFx({ type: 'ring', x: p.x, y: p.y, r0: 20, r1: R, life: 0.6, color: '#fff3b0', thick: 14 });
    b.damageArea(p.x, p.y, R, u.dmg * 12, { elem: 'light', kb: 3, sfx: false });
  },
  berserk(b, u) {
    u.dur = 0.1;
    const p = b.player;
    p.buffs.berserk = 8;
    const R = 180 * b.st.area;
    b.addFx({ type: 'ring', x: p.x, y: p.y, r0: 20, r1: R, life: 0.5, color: '#ff3b3b', thick: 12 });
    b.damageArea(p.x, p.y, R, u.dmg * 6, { elem: u.elem, kb: 2.5, sfx: false });
    b.healPct(0.15);
  },
  netherGate(b, u) {
    u.dur = 4;
    const p = b.player;
    u.gx = p.x; u.gy = p.y - 30;
    b.addFx({ type: 'portal', x: u.gx, y: u.gy, r: 70, life: 4, color: '#7cff9a' });
    for (let i = 0; i < 8; i++) b.addAlly('skeleton', p.x + Math.cos(i) * 40, p.y + Math.sin(i) * 40, { life: 14, dmg: u.dmg * 1.8, cd: 0.5, r: 12 });
    u.step = (b, u, dt) => every(u, dt, 0.12, () => {
      const a = Math.random() * TAU;
      b.addProj({ kind: 'bullet', sprite: 'skull', x: u.gx, y: u.gy, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 12, dmg: u.dmg * 3, pierce: 1, life: 2.5, elem: 'dark', color: '#7cff9a', homing: 6, curse: true, trail: true,
        onHit: (bb, pr) => { bb.addFx({ type: 'explosion', x: pr.x, y: pr.y, r: 50, life: 0.3, color: '#7cff9a' }); bb.damageArea(pr.x, pr.y, 50, u.dmg * 1.5, { elem: 'dark', sfx: false, noText: true }); } });
    });
  },
  dragonBreath(b, u) {
    u.dur = 2.6;
    u.step = (b, u, dt) => {
      const p = b.player;
      const e = b.nearestEnemy(p.x, p.y, 500);
      const ang = e ? Math.atan2(e.y - p.y, e.x - p.x) : Math.atan2(p.dirY, p.dirX);
      u.ang = u.ang === undefined ? ang : u.ang + Math.max(-dt * 3, Math.min(dt * 3, ((ang - u.ang + Math.PI * 3) % TAU) - Math.PI));
      const R = 360 * b.st.area;
      every(u, dt, 0.12, () => {
        b.addFx({ type: 'cone', x: p.x, y: p.y - 12, ang: u.ang, r: R, half: 0.5, life: 0.18, color: u.elem === 'ice' ? '#bfe8ff' : u.color, breath: true });
        const near = b.grid.query(p.x, p.y, R + 40, b._q).slice();
        for (const en of near) {
          if (en.dead) continue;
          const dx = en.x - p.x, dy = en.y - p.y, d = Math.hypot(dx, dy);
          if (d > R + en.r) continue;
          let a = Math.atan2(dy, dx) - u.ang;
          while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU;
          if (Math.abs(a) > 0.55) continue;
          b.hit(en, u.dmg * 1.6, { elem: u.elem, kb: 0.8, kx: dx, ky: dy, sfx: false, noText: Math.random() < 0.4 });
        }
        b.emit('sfx', { name: u.elem === 'ice' ? 'ice' : 'fire' });
      });
    };
  },
  demonSwords(b, u) {
    u.dur = 6;
    u.rot = 0;
    u.hit = new Map();
    u.step = (b, u, dt) => {
      const p = b.player;
      u.rot += dt * 3.2;
      const n = 6, R = 150 * b.st.area;
      u.swords = [];
      for (let i = 0; i < n; i++) {
        const a = u.rot + (i / n) * TAU;
        const x = p.x + Math.cos(a) * R, y = p.y - 10 + Math.sin(a) * R;
        u.swords.push({ x, y, a });
        const near = b.grid.query(x, y, 70, b._q);
        for (let j = 0; j < near.length; j++) {
          const e = near[j];
          if (e.dead || (e.x - x) ** 2 + (e.y - y) ** 2 > (40 + e.r) ** 2) continue;
          const nt = u.hit.get(e.id) || 0;
          if (b.t < nt) continue;
          u.hit.set(e.id, b.t + 0.3);
          b.hit(e, u.dmg * 3.5, { elem: u.elem, kb: 1.5, sfx: false });
        }
      }
    };
  },
  timeStop(b, u) {
    u.dur = 4.2;
    b.timeStop = 4;
    b.tsMul = 1.5 * Math.max(1, u.pw);
    b.emit('timeStop', {});
    b.emit('sfx', { name: 'timestop' });
  },
  judgment(b, u) {
    u.dur = 2.2;
    const hit = new Set();
    u.step = (b, u, dt) => every(u, dt, 0.09, () => {
      let e = null;
      for (const en of b.enemies) if (!en.dead && !hit.has(en.id) && inView(b, en)) { e = en; break; }
      const p = b.player;
      const x = e ? e.x : p.x + (Math.random() - 0.5) * b.view.w, y = e ? e.y : p.y + (Math.random() - 0.5) * b.view.h;
      if (e) hit.add(e.id);
      const col = u.elem === 'thunder' ? '#fff7a0' : '#fff3b0';
      b.addFx({ type: 'pillar', x, y, r: 55, life: 0.5, color: col });
      b.damageArea(x, y, 60 * b.st.area, u.dmg * 9, { elem: u.elem, sfx: false });
      b.emit('sfx', { name: u.elem === 'thunder' ? 'thunder' : 'magic' });
    });
  },
  blackHole(b, u) {
    u.dur = 4;
    const p = b.player;
    let best = null, bc = -1;
    for (let k = 0; k < 8; k++) {
      const e = b.randomEnemyInView(0);
      if (!e) continue;
      const c = b.grid.query(e.x, e.y, 150, b._q).length;
      if (c > bc) { bc = c; best = e; }
    }
    u.x = best ? best.x : p.x + p.dirX * 150; u.y = best ? best.y : p.y + p.dirY * 150;
    u.R = 340 * b.st.area * Math.min(1.5, u.pw / 2 + 0.5);
    b.addFx({ type: 'blackhole', x: u.x, y: u.y, r: u.R, life: 4, color: u.color });
    u.step = (b, u, dt) => {
      for (const e of b.enemies) {
        if (e.dead || e.boss) continue;
        const dx = u.x - e.x, dy = u.y - e.y, d = Math.hypot(dx, dy);
        if (d < u.R * 1.6 && d > 6) { const f = Math.min(d, 380 * dt); e.x += dx / d * f; e.y += dy / d * f; }
      }
      every(u, dt, 0.2, () => b.damageArea(u.x, u.y, u.R * 0.5, u.dmg * 2, { elem: 'dark', sfx: false, noText: Math.random() < 0.6 }));
    };
    u.end = (b, u) => { b.explosion(u.x, u.y, u.R * 0.8, u.dmg * 25, '#b06bff', 'dark'); b.emit('shake', { amt: 18 }); b.addFx({ type: 'flash', life: 0.35, color: '#ffffff' }); };
  },
  genesis(b, u) {
    u.dur = 1.2;
    b.addFx({ type: 'flash', life: 1.0, color: '#ffffff' });
    b.addFx({ type: 'ring', x: b.player.x, y: b.player.y, r0: 20, r1: 900, life: 1.0, color: '#fff3b0', thick: 30 });
    b.player.hp = b.player.maxHp;
    b.ebullets.length = 0;
    b.telegraphs.length = 0;
    b.schedule(0.25, () => {
      for (const e of b.enemies) if (!e.dead && inView(b, e, 60)) b.hit(e, u.dmg * 40, { elem: 'light', kb: 3, sfx: false });
      b.emit('shake', { amt: 20 });
    });
  },
};
