// =============================================================
// 武器の挙動（自動攻撃）
//   BEHAVIORS[beh].fire(b, w)   : クールダウン毎に呼ばれる
//   BEHAVIORS[beh].update(b, w) : 毎フレーム（常駐型の武器）
//   進化武器は元武器の挙動を共有し、パラメータ（w.p）で強化される。
//   Lv・進化に応じて見た目の規模（サイズ・色・エフェクト量）も変化する。
// =============================================================

const TAU = Math.PI * 2;
const sfxFor = { fire: 'fire', ice: 'ice', thunder: 'thunder', dark: 'dark', light: 'magic', wind: 'shoot' };

function ctx(b, w) {
  const st = b.st, p = w.p;
  return {
    dmg: p.dmg * b.atkF,
    area: (p.area || 1) * st.area,
    amount: Math.max(1, (p.amount || 1) + st.amount),
    speed: (p.speed || 0) * st.projSpeed,
    dur: (p.dur || 1) * st.dur,
    pierce: (p.pierce || 1) + st.pierce,
  };
}
function aimAngle(b, range = 320) {
  const p = b.player;
  const e = b.nearestEnemy(p.x, p.y, range);
  if (e) return Math.atan2(e.y - p.y, e.x - p.x);
  return Math.atan2(p.dirY, p.dirX);
}
function lvScale(w) { return w.evolved ? 1.5 : 1 + (w.lv - 1) * 0.04; }

export const BEHAVIORS = {
  // ---------------- 星刃斬 ----------------
  slash: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      const base = aimAngle(b, 260);
      const R = 95 * c.area;
      const full = w.evolved;
      const n = full ? 2 : Math.min(2, c.amount);
      const doSlash = (ang, delay, k) => {
        const run = () => {
          const arc = full ? TAU : 2.45;
          b.addFx({ type: 'slash', x: p.x, y: p.y - 10, ang, r: R, arc, life: 0.24, color: w.color, evo: full, lv: w.lv, flip: k % 2 });
          const near = b.grid.query(p.x, p.y, R + 40, b._q).slice();
          for (const e of near) {
            if (e.dead) continue;
            const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
            if (d > R + e.r) continue;
            if (!full) {
              let a = Math.atan2(dy, dx) - ang;
              while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU;
              if (Math.abs(a) > arc / 2 + 0.15) continue;
            }
            b.hit(e, c.dmg, { elem: w.elem, kb: w.p.kb || 1, kx: dx, ky: dy, sfx: false });
          }
          b.emit('sfx', { name: 'slash' });
        };
        if (delay) b.schedule(delay, run); else run();
      };
      for (let i = 0; i < n; i++) doSlash(base + (full ? i * 0.6 : i * Math.PI), i * (full ? 0.14 : 0.08), i);
      if (full && w.p.waves) {
        for (let i = 0; i < w.p.waves; i++) {
          const a = base + (i / w.p.waves) * TAU;
          b.addProj({ kind: 'bullet', sprite: 'swordwave', x: p.x, y: p.y - 10, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 22 * c.area, dmg: c.dmg * 0.8, pierce: 999, life: 0.8, elem: w.elem, color: w.color, ang: a });
        }
      }
    },
  },
  // ---------------- 魔弾 ----------------
  bolt: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      const n = w.evolved ? 1 + Math.floor(b.st.amount / 2) : c.amount;
      const targets = [];
      const ex = new Set();
      for (let i = 0; i < n; i++) { const e = b.nearestEnemy(p.x, p.y, 600, ex); if (e) { targets.push(e); ex.add(e.id); } }
      for (let i = 0; i < n; i++) {
        const t = targets[i % Math.max(1, targets.length)] || null;
        const fire = () => {
          const a = t ? Math.atan2(t.y - p.y, t.x - p.x) + (Math.random() - 0.5) * 0.4 : Math.random() * TAU;
          b.addProj({ kind: 'bullet', sprite: 'orb', x: p.x, y: p.y - 14, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, r: 8 * c.area * lvScale(w), dmg: c.dmg,
            pierce: c.pierce, life: 2.2, elem: w.elem, color: w.color, homing: 7, target: t, trail: true,
            onHit: w.p.explode ? (bb, pr) => { bb.addFx({ type: 'explosion', x: pr.x, y: pr.y, r: w.p.explode * c.area, life: 0.3, color: w.color }); bb.damageArea(pr.x, pr.y, w.p.explode * c.area, c.dmg * 0.5, { elem: w.elem, sfx: false, noText: true }); } : null });
        };
        if (i === 0) fire(); else b.schedule(i * 0.07, fire);
      }
      b.emit('sfx', { name: 'magic' });
    },
  },
  // ---------------- 影短剣 ----------------
  dagger: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      if (w.evolved) {
        const n = (w.p.amount || 16) + b.st.amount * 2;
        const off = b.t * 1.7;
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * TAU;
          b.addProj({ kind: 'bullet', sprite: 'dagger', x: p.x, y: p.y - 12, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, r: 7 * c.area, dmg: c.dmg, pierce: c.pierce, life: 0.7, elem: w.elem, color: w.color, ang: a });
        }
      } else {
        const base = Math.atan2(p.dirY, p.dirX);
        for (let i = 0; i < c.amount; i++) {
          const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
          const a = base + k * 0.13;
          b.schedule(i * 0.035, () => b.addProj({ kind: 'bullet', sprite: 'dagger', x: p.x, y: p.y - 12, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, r: 7 * c.area, dmg: c.dmg, pierce: c.pierce, life: 0.9, elem: w.elem, color: w.color, ang: a }));
        }
      }
      b.emit('sfx', { name: 'arrow' });
    },
  },
  // ---------------- 天弓 ----------------
  arrow: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      for (let i = 0; i < c.amount; i++) {
        b.schedule(i * 0.06, () => {
          const e = b.randomEnemyInView(80) || b.nearestEnemy(p.x, p.y, 700);
          const a = e ? Math.atan2(e.y - p.y, e.x - p.x) : Math.random() * TAU;
          const split = w.p.split;
          b.addProj({ kind: 'bullet', sprite: 'arrow', x: p.x, y: p.y - 14, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, r: 7 * c.area, dmg: c.dmg, pierce: c.pierce, life: 1.1, elem: w.elem, color: w.color, ang: a, crit: w.p.crit || 0, trail: w.evolved,
            onHit: split ? (bb, pr, en) => {
              if (pr.child) return;
              for (let k = 0; k < split; k++) {
                const aa = Math.atan2(pr.vy, pr.vx) + (k - (split - 1) / 2) * 0.5;
                const ch = bb.addProj({ kind: 'bullet', sprite: 'arrow', x: pr.x, y: pr.y, vx: Math.cos(aa) * c.speed * 0.8, vy: Math.sin(aa) * c.speed * 0.8, r: 6 * c.area, dmg: c.dmg * 0.5, pierce: 2, life: 0.5, elem: w.elem, color: w.color, ang: aa, crit: w.p.crit || 0 });
                ch.child = true; ch.hitSet = new Set([en.id]);
              }
            } : null });
        });
      }
      b.emit('sfx', { name: 'arrow' });
    },
  },
  // ---------------- 守護星環 ----------------
  orbit: {
    update(b, w, dt) {
      const c = ctx(b, w), p = b.player;
      w.timer = (w.timer || 0) + dt;
      const permanent = w.p.permanent;
      const on = permanent || (w.timer % (c.dur + w.p.cd * b.st.cdMul)) < c.dur;
      w.active = on;
      if (!on) { w.orbs.length = 0; return; }
      w.rot = (w.rot || 0) + dt * w.p.speed;
      const n = c.amount;
      const R = 88 * c.area;
      const rings = w.p.ring2 ? [[n, R, 1], [w.p.ring2 + Math.floor(b.st.amount / 2), R * 1.75, -1.3]] : [[n, R, 1]];
      w.orbs.length = 0;
      for (const [cnt, rad, dir] of rings) {
        for (let i = 0; i < cnt; i++) {
          const a = w.rot * dir + (i / cnt) * TAU;
          w.orbs.push({ x: p.x + Math.cos(a) * rad, y: p.y - 10 + Math.sin(a) * rad, a });
        }
      }
      const rr = 15 * c.area * lvScale(w);
      w.orbR = rr;
      for (const o of w.orbs) {
        const near = b.grid.query(o.x, o.y, rr + 40, b._q);
        for (let j = 0; j < near.length; j++) {
          const e = near[j];
          if (e.dead) continue;
          const dx = e.x - o.x, dy = e.y - o.y;
          if (dx * dx + dy * dy > (rr + e.r) ** 2) continue;
          const nt = w.hit.get(e.id) || 0;
          if (b.t < nt) continue;
          w.hit.set(e.id, b.t + 0.45);
          b.hit(e, c.dmg, { elem: w.elem, kb: 1, kx: e.x - p.x, ky: e.y - p.y, sfx: false });
        }
      }
      if (w.hit.size > 600) w.hit.clear();
    },
  },
  // ---------------- 聖域 ----------------
  aura: {
    update(b, w, dt) {
      const c = ctx(b, w), p = b.player;
      w.radius = 72 * c.area;
      w.tickT = (w.tickT || 0) - dt;
      if (w.tickT > 0) return;
      w.tickT = w.p.cd * b.st.cdMul;
      b.damageArea(p.x, p.y, w.radius, c.dmg, { elem: w.elem, slow: 0.75, kb: w.p.kb ? 0.6 : 0, sfx: false, noText: Math.random() < 0.5 });
      if (w.p.heal) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * w.p.heal); }
      w.pulse = 0.2;
    },
  },
  // ---------------- 雷撃 ----------------
  lightning: {
    fire(b, w) {
      const c = ctx(b, w);
      const chain = (w.p.chain || 0) + b.st.chain;
      for (let i = 0; i < c.amount; i++) {
        b.schedule(i * 0.05, () => {
          const e = b.randomEnemyInView(20);
          if (!e) return;
          b.addFx({ type: 'bolt', x: e.x, y: e.y, life: 0.28, color: w.color, w: w.evolved ? 2.2 : 1 + w.lv * 0.08 });
          b.damageArea(e.x, e.y, 32 * c.area, c.dmg, { elem: 'thunder', sfx: false });
          let px = e.x, py = e.y;
          const hs = new Set([e.id]);
          for (let k = 0; k < chain; k++) {
            const nx = b.nearestEnemy(px, py, 170 * Math.sqrt(c.area), hs);
            if (!nx) break;
            hs.add(nx.id);
            b.addFx({ type: 'chain', x: px, y: py, x2: nx.x, y2: nx.y, life: 0.22, color: w.color });
            b.hit(nx, c.dmg * 0.75, { elem: 'thunder', sfx: false });
            px = nx.x; py = nx.y;
          }
        });
      }
      b.emit('sfx', { name: 'thunder' });
      if (w.evolved) b.emit('shake', { amt: 3 });
    },
  },
  // ---------------- 隕石 ----------------
  meteor: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      for (let i = 0; i < c.amount; i++) {
        const e = b.randomEnemyInView(-20);
        const x = e ? e.x + (Math.random() - 0.5) * 30 : p.x + (Math.random() - 0.5) * 300;
        const y = e ? e.y + (Math.random() - 0.5) * 30 : p.y + (Math.random() - 0.5) * 300;
        const R = 70 * c.area;
        const delay = 0.55 + i * 0.12;
        b.addProj({ kind: 'falling', sprite: 'meteor', x, y, r: R, delay, life: delay + 0.05, color: w.color, evo: w.evolved, pierce: 999,
          onLand: (bb) => {
            bb.explosion(x, y, R, c.dmg, w.color, 'fire');
            bb.addZone({ x, y, r: R * 0.8, life: 2.2 * b.st.dur, rate: 0.4, dmg: c.dmg * 0.18, elem: 'fire', burn: true, kind: 'fire' });
            if (w.evolved) bb.emit('shake', { amt: 6 });
          } });
      }
    },
  },
  // ---------------- 氷槍 ----------------
  frost: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      const base = aimAngle(b, 600);
      for (let i = 0; i < c.amount; i++) {
        const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
        const a = base + k * 0.16;
        b.schedule(i * 0.05, () => b.addProj({ kind: 'bullet', sprite: 'icelance', x: p.x, y: p.y - 12, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, r: 9 * c.area * lvScale(w), dmg: c.dmg, pierce: c.pierce, life: 1.3, elem: 'ice', color: w.color, ang: a, freeze: w.p.freeze, trail: true,
          onHit: w.p.shatter ? (bb, pr) => { bb.addFx({ type: 'explosion', x: pr.x, y: pr.y, r: w.p.shatter * c.area, life: 0.3, color: '#e0fbff' }); bb.damageArea(pr.x, pr.y, w.p.shatter * c.area, c.dmg * 0.4, { elem: 'ice', freeze: 0.3, sfx: false, noText: true }); } : null }));
      }
      b.emit('sfx', { name: 'ice' });
    },
  },
  // ---------------- 重力球 ----------------
  gravity: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      for (let i = 0; i < c.amount; i++) {
        const a = Math.random() * TAU;
        const R = 40 * c.area * (w.evolved ? 1.4 : 1);
        b.addProj({ kind: 'gorb', x: p.x + Math.cos(a) * 30, y: p.y + Math.sin(a) * 30, r: R, pull: 130 * c.area, speed: c.speed, life: c.dur, dmg: c.dmg, elem: 'dark', color: w.color, tick: 0, evo: w.evolved,
          onEnd: w.p.implode ? (bb, pr) => { bb.explosion(pr.x, pr.y, pr.pull * 0.9, c.dmg * w.p.implode, '#7a2aff', 'dark'); bb.emit('shake', { amt: 8 }); } : null });
      }
      b.emit('sfx', { name: 'dark' });
    },
  },
  // ---------------- 小精霊 ----------------
  familiar: {
    update(b, w, dt) {
      const c = ctx(b, w), p = b.player;
      const want = (w.evolved ? (w.p.amount || 6) : c.amount) + b.st.summons;
      const mine = b.allies.filter((a) => a.weapon === w);
      for (let i = mine.length; i < want; i++) {
        b.addAlly('familiar', p.x, p.y, { weapon: w, elem: w.elem, color: w.color, r: w.evolved ? 13 : 10 });
      }
      for (const a of mine) {
        a.dmg = c.dmg; a.speed = c.speed; a.cd = w.p.cd * b.st.cdMul; a.aoe = (w.lv >= 8 || w.evolved) ? 40 * c.area : 0; a.big = w.evolved;
      }
    },
  },
  // ---------------- 怨霊 ----------------
  skull: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      const R = 46 * c.area;
      const onHit = (bb, pr) => {
        bb.addFx({ type: 'explosion', x: pr.x, y: pr.y, r: R, life: 0.35, color: '#7cff9a' });
        bb.damageArea(pr.x, pr.y, R, c.dmg * 0.6, { elem: 'dark', curse: true, sfx: false, noText: true });
        if (w.p.drain) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * w.p.drain);
      };
      if (w.evolved) {
        const n = (w.p.amount || 10) + b.st.amount;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + b.t;
          b.addProj({ kind: 'bullet', sprite: 'skull', x: p.x + Math.cos(a) * 30, y: p.y + Math.sin(a) * 30, vx: Math.cos(a) * c.speed * 0.6, vy: Math.sin(a) * c.speed * 0.6, r: 11 * c.area, dmg: c.dmg, pierce: 1, life: 2.6, elem: 'dark', color: w.color, homing: 3.5, curse: true, onHit, trail: true });
        }
      } else {
        for (let i = 0; i < c.amount; i++) {
          const a = Math.random() * TAU;
          b.schedule(i * 0.1, () => b.addProj({ kind: 'bullet', sprite: 'skull', x: p.x, y: p.y - 14, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, r: 10 * c.area, dmg: c.dmg, pierce: 1, life: 3, elem: 'dark', color: w.color, homing: 5, curse: true, onHit, trail: true }));
        }
      }
      b.emit('sfx', { name: 'dark' });
    },
  },
  // ---------------- 旋回斧 ----------------
  axe: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      if (w.p.spiral) {
        for (let i = 0; i < c.amount; i++) {
          b.addProj({ kind: 'spiral', sprite: 'axe', x: p.x, y: p.y, ang: (i / c.amount) * TAU + b.t, angV: 4.2, rad: 20, radV: 170 * c.area, r: 22 * c.area, dmg: c.dmg, pierce: 999, life: 2.2, elem: w.elem, color: w.color, hitCd: 0.3, big: true });
        }
      } else {
        for (let i = 0; i < c.amount; i++) {
          const side = i % 2 ? -1 : 1;
          b.schedule(i * 0.1, () => b.addProj({ kind: 'axe', sprite: 'axe', x: p.x, y: p.y - 16, vx: side * (70 + Math.random() * 110) * (p.face || 1), vy: -470 - Math.random() * 90, r: 17 * c.area * lvScale(w), dmg: c.dmg, pierce: c.pierce, life: 2.2, elem: w.elem, color: w.color, kb: 1.3 }));
        }
      }
      b.emit('sfx', { name: 'slash' });
    },
  },
  // ---------------- 雷鳴衝 ----------------
  quake: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      const R = 165 * c.area;
      const wave = () => {
        b.addProj({ kind: 'wave', x: p.x, y: p.y, r0: 10, r1: R, r: 10, dur: 0.42, life: 0.45, dmg: c.dmg, elem: w.elem, kb: 2.4, stun: w.p.stun, color: w.color, pierce: 999 });
        b.addFx({ type: 'ring', x: p.x, y: p.y, r0: 10, r1: R, life: 0.45, color: w.color, thick: 8 });
        b.emit('sfx', { name: 'thunder' });
        b.emit('shake', { amt: 3 });
      };
      wave();
      for (let i = 1; i < c.amount; i++) b.schedule(i * 0.3, wave);
    },
  },
  // ---------------- 竜槍 ----------------
  spear: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      const base = b.player.moving ? Math.atan2(p.dirY, p.dirX) : aimAngle(b, 400);
      const len = 195 * c.area, wid = 34 * c.area;
      const dirs = [0];
      if (c.amount >= 2) dirs.push(Math.PI);
      if (c.amount >= 4) dirs.push(Math.PI / 2, -Math.PI / 2);
      if (c.amount >= 6) dirs.push(Math.PI / 4, -Math.PI / 4, Math.PI * 3 / 4, -Math.PI * 3 / 4);
      dirs.forEach((d, i) => b.schedule(i * 0.04, () => {
        const a = base + d;
        b.addFx({ type: 'thrust', x: p.x, y: p.y - 10, ang: a, len, w: wid, life: 0.22, color: w.color });
        b.damageLine(p.x, p.y - 10, a, len, wid, c.dmg, { elem: w.elem, kb: 1.4, sfx: false });
      }));
      b.emit('sfx', { name: 'slash' });
    },
  },
  // ---------------- 炎の轍 ----------------
  firetrail: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      if (w.lx !== undefined && !p.moving && Math.hypot(p.x - w.lx, p.y - w.ly) < 10 && Math.random() < 0.6) return;
      w.lx = p.x; w.ly = p.y;
      b.addZone({ x: p.x + (Math.random() - 0.5) * 10, y: p.y + 4, r: 32 * c.area, life: c.dur, rate: 0.3, dmg: c.dmg, elem: 'fire', burn: true, kind: 'fire' });
    },
  },
  // ---------------- 星落 ----------------
  starfall: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      for (let i = 0; i < c.amount; i++) {
        const e = b.randomEnemyInView(-10);
        const x = e ? e.x : p.x + (Math.random() - 0.5) * 300, y = e ? e.y : p.y + (Math.random() - 0.5) * 300;
        const R = 52 * c.area;
        const delay = 0.28 + i * 0.07;
        b.addProj({ kind: 'falling', sprite: 'star', x, y, r: R, delay, life: delay + 0.05, color: w.color, pierce: 999,
          onLand: (bb) => { bb.addFx({ type: 'starburst', x, y, r: R, life: 0.4, color: w.color }); bb.damageArea(x, y, R, c.dmg, { elem: 'light', sfx: false }); bb.emit('sfx', { name: 'magic' }); } });
      }
    },
  },
  // ---------------- 魔剣 ----------------
  demonblade: {
    fire(b, w) {
      const c = ctx(b, w), p = b.player;
      const base = aimAngle(b, 500);
      for (let i = 0; i < c.amount; i++) {
        const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
        const a = base + k * 0.35;
        b.addProj({ kind: 'boomerang', sprite: 'demonblade', x: p.x, y: p.y - 12, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, speed: c.speed, outT: 0.45, r: 18 * c.area * lvScale(w), dmg: c.dmg, pierce: 999, life: 2.5, elem: w.elem, color: w.color, hitCd: 0.35, trail: true });
      }
      b.emit('sfx', { name: 'slash' });
    },
  },
};
