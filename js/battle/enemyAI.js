// =============================================================
// 通常敵の行動パターン
//   chase   : 追跡            erratic : ふらふら飛行
//   spore   : 胞子をばら撒く   charger : 予兆→突進
//   ranged  : 距離を保ち射撃   orbiter : 周回しつつ射撃
//   bomber  : 接近して自爆     caster  : 瞬間移動＋足元魔法陣
//   flee    : 逃走（宝ゴブリン）
// =============================================================

export function updateEnemy(b, e, dt) {
  if (e.frozenT > 0) { e.frozenT -= dt; return; }
  if (e.stunT > 0) { e.stunT -= dt; return; }
  const p = b.player;
  const d = e.def;
  const dx = p.x - e.x, dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;
  const spd = e.speed * e.slowF;
  e.face = dx > 0 ? 1 : -1;
  switch (d.ai) {
    case 'erratic': {
      const wob = Math.sin(e.t * 3 + e.phase) * 0.9;
      const a = Math.atan2(ny, nx) + wob;
      e.x += Math.cos(a) * spd * dt; e.y += Math.sin(a) * spd * dt;
      break;
    }
    case 'spore': {
      e.x += nx * spd * dt; e.y += ny * spd * dt;
      e.shootT -= dt;
      if (e.shootT <= 0 && dist < d.shoot.range) {
        e.shootT = d.shoot.cd;
        const n = d.shoot.n + (e.elite ? 4 : 0);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + e.t;
          b.addEBullet(e.x, e.y, Math.cos(a) * d.shoot.speed, Math.sin(a) * d.shoot.speed, e.atk * d.shoot.dmg, { color: '#d86bff', r: 7, life: 3.2 });
        }
        e.puff = 0.3;
      }
      if (e.puff > 0) e.puff -= dt;
      break;
    }
    case 'charger': {
      e.stateT -= dt;
      if (e.state === 'walk') {
        e.x += nx * spd * dt; e.y += ny * spd * dt;
        if (dist < d.dash.range && e.stateT <= 0) {
          e.state = 'aim'; e.stateT = d.dash.warn * (e.elite ? 0.8 : 1);
          e.aimX = nx; e.aimY = ny;
          b.addTelegraph({ shape: 'rect', x: e.x, y: e.y, ang: Math.atan2(ny, nx), len: d.dash.speed * d.dash.len + 30, w: e.r * 2, warn: e.stateT, dmg: 0, hit: false, color: '#ff8a3b', owner: e });
        }
      } else if (e.state === 'aim') {
        e.shake = 1;
        if (e.stateT <= 0) { e.state = 'dash'; e.stateT = d.dash.len; b.emit('sfx', { name: 'dash' }); }
      } else if (e.state === 'dash') {
        e.shake = 0;
        e.x += e.aimX * d.dash.speed * dt; e.y += e.aimY * d.dash.speed * dt;
        e.face = e.aimX > 0 ? 1 : -1;
        if (b.fxScale > 0.3 && Math.random() < 0.5) b.addPart(e.x, e.y + e.r * 0.6, -e.aimX * 40, -e.aimY * 40, 0.4, 6, '#c8b090', 'smoke');
        if (e.stateT <= 0) { e.state = 'rest'; e.stateT = 0.7; }
      } else if (e.state === 'rest') {
        if (e.stateT <= 0) { e.state = 'walk'; e.stateT = d.dash.cd; }
      }
      break;
    }
    case 'ranged': {
      const keep = d.keep;
      if (dist > keep + 30) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
      else if (dist < keep - 50) { e.x -= nx * spd * 0.8 * dt; e.y -= ny * spd * 0.8 * dt; }
      else { e.x += -ny * spd * 0.5 * dt * Math.sign(Math.sin(e.phase)); e.y += nx * spd * 0.5 * dt * Math.sign(Math.sin(e.phase)); }
      e.shootT -= dt;
      if (e.shootT <= 0 && dist < keep + 160) {
        e.shootT = d.shoot.cd * (e.elite ? 0.6 : 1);
        const sp = d.shoot.speed;
        const n = e.elite ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const a = Math.atan2(ny, nx) + (i - (n - 1) / 2) * 0.22;
          b.addEBullet(e.x, e.y - 6, Math.cos(a) * sp, Math.sin(a) * sp, e.atk * d.shoot.dmg, { color: '#e8e0c8', r: 5, kind: 'arrow', life: 3 });
        }
        e.draw = 0.25;
      }
      if (e.draw > 0) e.draw -= dt;
      break;
    }
    case 'orbiter': {
      const R = 175;
      const tx = p.x - nx * R + -ny * 60 * Math.sin(e.t + e.phase);
      const ty = p.y - ny * R + nx * 60 * Math.sin(e.t + e.phase);
      const ox = tx - e.x, oy = ty - e.y, od = Math.hypot(ox, oy) || 1;
      e.x += ox / od * spd * dt; e.y += oy / od * spd * dt;
      e.shootT -= dt;
      if (e.shootT <= 0 && dist < 380) {
        e.shootT = d.shoot.cd * (e.elite ? 0.6 : 1);
        const n = d.shoot.n + (e.elite ? 2 : 0);
        for (let i = 0; i < n; i++) {
          const a = Math.atan2(ny, nx) + (i - (n - 1) / 2) * d.shoot.spread;
          b.addEBullet(e.x, e.y, Math.cos(a) * d.shoot.speed, Math.sin(a) * d.shoot.speed, e.atk * d.shoot.dmg, { color: '#7ad8ff', r: 7, life: 3.5 });
        }
      }
      break;
    }
    case 'bomber': {
      if (e.state === 'walk') {
        e.x += nx * spd * dt; e.y += ny * spd * dt;
        if (dist < 58) { e.state = 'fuse'; e.stateT = d.fuse; }
      } else if (e.state === 'fuse') {
        e.stateT -= dt;
        e.x += nx * spd * 0.15 * dt; e.y += ny * spd * 0.15 * dt;
        if (e.stateT <= 0) {
          const R = d.blast * (e.elite ? 1.6 : 1);
          if (dist < R + p.r) b.hurtPlayer(e.atk, e.x, e.y);
          // 周囲の敵も巻き込む
          b.damageArea(e.x, e.y, R, b.atkF * 3, { elem: 'fire', sfx: false, noText: true });
          b.addFx({ type: 'explosion', x: e.x, y: e.y, r: R, life: 0.45, color: '#ff7a3d' });
          b.emit('sfx', { name: 'explode' });
          b.emit('shake', { amt: 5 });
          e.hp = 0;
          b.killEnemy(e);
        }
      }
      break;
    }
    case 'caster': {
      if (dist > 210) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
      e.stateT -= dt;
      if (e.stateT <= 0) {
        e.stateT = d.cast.cd * (e.elite ? 0.6 : 1) * (0.8 + Math.random() * 0.4);
        if (Math.random() < 0.35 && dist < 400) {
          // 瞬間移動
          b.addFx({ type: 'puff', x: e.x, y: e.y, r: 24, life: 0.35, color: '#b06bff' });
          const a = Math.random() * Math.PI * 2, r = 170 + Math.random() * 90;
          e.x = p.x + Math.cos(a) * r; e.y = p.y + Math.sin(a) * r;
          b.addFx({ type: 'puff', x: e.x, y: e.y, r: 24, life: 0.35, color: '#b06bff' });
        } else {
          const n = e.elite ? 3 : 1;
          for (let i = 0; i < n; i++) {
            const ox = i ? (Math.random() - 0.5) * 160 : 0, oy = i ? (Math.random() - 0.5) * 160 : 0;
            b.addTelegraph({ shape: 'circle', x: p.x + ox, y: p.y + oy, r: d.cast.r, warn: d.cast.warn, dmg: e.atk * 1.4, color: '#b06bff', sfx: 'dark' });
          }
          e.cast = 0.5;
        }
      }
      if (e.cast > 0) e.cast -= dt;
      break;
    }
    case 'flee': {
      e.x -= nx * spd * dt; e.y -= ny * spd * dt;
      e.x += Math.sin(e.t * 2 + e.phase) * 40 * dt;
      e.life -= dt;
      if (Math.random() < 0.3) b.addPart(e.x, e.y, 0, -20, 0.5, 3, '#ffe14d', 'spark');
      if (e.life <= 0) {
        e.dead = true;
        b.addFx({ type: 'puff', x: e.x, y: e.y, r: 30, life: 0.5, color: '#ffe14d' });
        b.emit('banner', { text: '宝ゴブリンに逃げられた…', color: '#aaaaaa' });
      }
      break;
    }
    case 'chase':
    default:
      e.x += nx * spd * dt; e.y += ny * spd * dt;
      break;
  }
}
