// =============================================================
// 戦闘描画（Canvas 2D）
//   画質設定に応じて解像度・エフェクト量を調整。
//   描画順：地面 → 危険地帯/予兆 → ドロップ → 影 → キャラ（Y ソート）→ 弾/エフェクト → 文字 → 画面効果
// =============================================================
import { Ground } from './background.js';
import {
  setSpriteScale, enemySprite, bossSprite, projSprite, pickupSprite, gemTier, flashOf, sprite,
} from './sprites.js';
import { heroSprite, heroSpriteKey, summonSprite, summonStyle } from './heroSprites.js';
import { heroBox } from './charArt.js';
import { heroAssetSprite, assetSprite, assetFrames } from './assets.js';
import { fmtScaled } from '../core/format.js';
import { rgba } from '../core/util.js';
import { ENEMIES } from '../data/enemies.js';

const TAU = Math.PI * 2;
const QUALITY = { low: 1, medium: 1.5, high: 2, max: 3 };
/** 戦闘中の主人公の表示倍率（判定の大きさは変えない） */
const HERO_SCALE = 1.3;

export class BattleRenderer {
  constructor(canvas, settings) {
    this.cv = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.ground = new Ground();
    this.cam = { x: 0, y: 0 };
    this.shake = 0; this.flash = 0; this.flashColor = '#fff';
    this.settings = settings;
    this.drawList = [];
    this.time = 0;
    this.resize();
  }

  applySettings(s) { this.settings = s; this.resize(); }

  resize() {
    const cssW = this.cv.clientWidth || window.innerWidth, cssH = this.cv.clientHeight || window.innerHeight;
    const cap = QUALITY[this.settings.quality] || 2;
    this.dpr = Math.min(window.devicePixelRatio || 1, cap);
    this.cv.width = Math.round(cssW * this.dpr);
    this.cv.height = Math.round(cssH * this.dpr);
    this.cssW = cssW; this.cssH = cssH;
    this.zoom = Math.max(0.6, Math.min(1.5, Math.min(cssW / 470, cssH / 800)));
    this.s = this.zoom * this.dpr;
    setSpriteScale(this.s);
    this.ground.setScale(this.s);
    this.viewW = cssW / this.zoom; this.viewH = cssH / this.zoom;
  }

  worldToScreen(x, y) {
    return { x: (x - this.cam.x) * this.zoom + this.cssW / 2, y: (y - this.cam.y) * this.zoom + this.cssH / 2 };
  }

  render(b, dt) {
    const g = this.g, s = this.s;
    this.time += dt; this.lastDt = dt;
    b.setView(this.viewW, this.viewH);
    b.showDmg = this.settings.dmgNumbers;
    b.maxTexts = this.settings.quality === 'low' ? 35 : 70;
    this.ground.setTheme(b.stage.theme || 'forest');
    const p = b.player;
    // カメラ
    const k = Math.min(1, dt * 9);
    this.cam.x += (p.x - this.cam.x) * k; this.cam.y += (p.y - 8 - this.cam.y) * k;
    let sx = 0, sy = 0;
    if (this.shake > 0) {
      if (this.settings.shake) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; }
      this.shake = Math.max(0, this.shake - dt * 40);
    }
    const cx = this.cam.x + sx, cy = this.cam.y + sy;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0a0a14'; g.fillRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(s, 0, 0, s, -cx * s + this.cv.width / 2, -cy * s + this.cv.height / 2);
    g.imageSmoothingEnabled = true;
    const vw = this.viewW + 80, vh = this.viewH + 80;
    this.ground.draw(g, cx, cy, vw, vh);
    this.vx0 = cx - vw / 2; this.vx1 = cx + vw / 2; this.vy0 = cy - vh / 2; this.vy1 = cy + vh / 2;
    const fxs = this.settings.effects;

    this.drawHazards(g, b);
    this.drawZones(g, b);
    this.drawTelegraphs(g, b);
    this.drawArena(g, b);
    this.drawPickups(g, b);
    this.drawAura(g, b);
    this.drawEntities(g, b);
    this.drawOrbits(g, b);
    this.drawProjs(g, b);
    this.drawUltFx(g, b);
    this.drawFx(g, b);
    this.drawEnemyBullets(g, b);
    if (fxs > 0) this.drawParticles(g, b);
    this.drawTelegraphEdges(g, b);
    // 夜
    if (b.gim && b.gim.has('night')) this.drawNight(g, b, cx, cy);
    this.drawTexts(g, b);
    // 画面効果
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (b.timeStop > 0) { g.fillStyle = 'rgba(60,40,140,0.28)'; g.fillRect(0, 0, this.cv.width, this.cv.height); }
    if (this.flash > 0) {
      const a = Math.min(1, this.flash) * (this.settings.flashReduce ? 0.15 : 0.6);
      g.fillStyle = rgba(this.flashColor, a); g.fillRect(0, 0, this.cv.width, this.cv.height);
      this.flash -= dt * 3;
    }
    const hpR = p.hp / p.maxHp;
    if (hpR < 0.3 && b.phase === 'play') {
      const W = this.cv.width, H = this.cv.height;
      const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
      gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, rgba('#ff1a1a', 0.35 + Math.sin(this.time * 6) * 0.1));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
  }

  inView(x, y, m = 60) { return x > this.vx0 - m && x < this.vx1 + m && y > this.vy0 - m && y < this.vy1 + m; }

  drawSprite(g, sp, x, y, scale = 1, alpha = 1) {
    if (alpha < 1) g.globalAlpha = alpha;
    g.drawImage(sp.c, x - sp.ax * scale, y - sp.ay * scale, sp.w * scale, sp.h * scale);
    if (alpha < 1) g.globalAlpha = 1;
  }

  glow(color, r) {
    return sprite('glow_' + color + '_' + Math.round(r), r * 2, r * 2, r, r, (g) => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, rgba(color, 0.85)); gr.addColorStop(0.4, rgba(color, 0.35)); gr.addColorStop(1, rgba(color, 0));
      g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2);
    });
  }
  shadow() { return sprite('shadow', 40, 14, 20, 7, (g) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 20); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.scale(1, 0.35); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill(); }); }

  // ------------------------------------------------------------
  drawHazards(g, b) {
    for (const h of b.hazards) {
      if (!this.inView(h.x, h.y, h.r)) continue;
      const a = Math.min(1, h.t) * Math.min(1, (h.life - h.t) / 1.5);
      g.globalAlpha = a;
      const gr = g.createRadialGradient(h.x, h.y, h.r * 0.2, h.x, h.y, h.r);
      gr.addColorStop(0, 'rgba(120,40,160,0.7)'); gr.addColorStop(0.8, 'rgba(90,20,120,0.55)'); gr.addColorStop(1, 'rgba(90,20,120,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(200,120,255,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(h.x, h.y, h.r * 0.92, 0, TAU); g.stroke();
      for (let i = 0; i < 4; i++) {
        const t = (this.time * 0.8 + i * 0.25) % 1;
        const bx = h.x + Math.cos(i * 2.4 + h.x) * h.r * 0.5, by = h.y + Math.sin(i * 1.7 + h.y) * h.r * 0.4;
        g.fillStyle = 'rgba(220,160,255,' + (0.6 * (1 - t)) + ')';
        g.beginPath(); g.arc(bx, by - t * 6, 2 + t * 4, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  drawZones(g, b) {
    for (const z of b.zones) {
      if (!this.inView(z.x, z.y, z.r)) continue;
      const a = Math.min(1, z.t * 4) * Math.min(1, (z.life - z.t) * 2);
      const fl = 0.85 + Math.sin(this.time * 20 + z.x) * 0.15;
      g.globalAlpha = a * 0.85;
      this.drawSprite(g, this.glow('#ff6b2a', 40), z.x, z.y, z.r / 40 * fl);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(255,200,80,0.5)';
      for (let i = 0; i < 3; i++) {
        const t = (this.time * 1.5 + i * 0.33 + z.x * 0.01) % 1;
        g.beginPath(); g.arc(z.x + Math.cos(i * 2.1 + z.y) * z.r * 0.4, z.y - t * 16 + Math.sin(i * 1.3) * z.r * 0.2, 3 * (1 - t) + 1, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  drawTelegraphs(g, b) {
    for (const t of b.telegraphs) {
      const pr = Math.min(1, t.t / t.warn);
      const col = t.color;
      const blink = 0.55 + 0.45 * Math.sin(this.time * 18);
      g.save();
      g.translate(t.x, t.y);
      if (t.shape === 'circle') {
        g.fillStyle = rgba(col, 0.18); g.beginPath(); g.arc(0, 0, t.r, 0, TAU); g.fill();
        g.fillStyle = rgba(col, 0.35); g.beginPath(); g.arc(0, 0, t.r * pr, 0, TAU); g.fill();
        g.strokeStyle = rgba(col, 0.6 + 0.4 * blink); g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, t.r, 0, TAU); g.stroke();
      } else if (t.shape === 'ring') {
        g.fillStyle = rgba(col, 0.2 + 0.15 * pr);
        g.beginPath(); g.arc(0, 0, t.r2, 0, TAU); g.arc(0, 0, t.r1, 0, TAU, true); g.fill();
        g.strokeStyle = rgba(col, 0.8); g.lineWidth = 2.5;
        g.beginPath(); g.arc(0, 0, t.r2, 0, TAU); g.stroke();
        g.strokeStyle = rgba('#ffffff', 0.5 * blink); g.beginPath(); g.arc(0, 0, t.r1, 0, TAU); g.stroke();
      } else if (t.shape === 'rect') {
        g.rotate(t.ang);
        const hit = t.hit !== false && t.dmg > 0;
        g.fillStyle = rgba(col, hit ? 0.18 : 0.12); g.fillRect(0, -t.w / 2, t.len, t.w);
        g.fillStyle = rgba(col, hit ? 0.38 : 0.3); g.fillRect(0, -t.w / 2, t.len * pr, t.w);
        g.strokeStyle = rgba(col, 0.6 + 0.4 * blink); g.lineWidth = 2; g.strokeRect(0, -t.w / 2, t.len, t.w);
        if (!hit) { g.fillStyle = rgba(col, 0.8); g.beginPath(); g.moveTo(t.len, 0); g.lineTo(t.len - 16, -10); g.lineTo(t.len - 16, 10); g.fill(); }
      } else if (t.shape === 'cone') {
        g.rotate(t.ang);
        g.fillStyle = rgba(col, 0.18); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, t.r, -t.half, t.half); g.closePath(); g.fill();
        g.fillStyle = rgba(col, 0.35); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, t.r * pr, -t.half, t.half); g.closePath(); g.fill();
        g.strokeStyle = rgba(col, 0.6 + 0.4 * blink); g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, t.r, -t.half, t.half); g.closePath(); g.stroke();
      }
      g.restore();
    }
  }
  /** 予兆の縁だけをエフェクトの上にもう一度描く（エフェクトで攻撃予兆が隠れないように） */
  drawTelegraphEdges(g, b) {
    if (!b.telegraphs.length) return;
    const blink = 0.55 + 0.45 * Math.sin(this.time * 18);
    g.save(); g.lineWidth = 1.6;
    for (const t of b.telegraphs) {
      g.strokeStyle = rgba(t.color, 0.5 + 0.4 * blink);
      g.save(); g.translate(t.x, t.y);
      if (t.shape === 'circle') { g.beginPath(); g.arc(0, 0, t.r, 0, TAU); g.stroke(); }
      else if (t.shape === 'ring') { g.beginPath(); g.arc(0, 0, t.r2, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, t.r1, 0, TAU); g.stroke(); }
      else if (t.shape === 'rect') { g.rotate(t.ang); g.strokeRect(0, -t.w / 2, t.len, t.w); }
      else if (t.shape === 'cone') { g.rotate(t.ang); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, t.r, -t.half, t.half); g.closePath(); g.stroke(); }
      g.restore();
    }
    g.restore();
  }
  drawArena(g, b) {
    const a = b.arena;
    if (!a) return;
    g.save();
    g.strokeStyle = 'rgba(255,60,90,0.65)'; g.lineWidth = 5;
    g.setLineDash([24, 14]); g.lineDashOffset = -this.time * 40;
    g.beginPath(); g.arc(a.x, a.y, a.r, 0, TAU); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(255,200,220,0.25)'; g.lineWidth = 14; g.beginPath(); g.arc(a.x, a.y, a.r + 8, 0, TAU); g.stroke();
    g.restore();
  }
  drawPickups(g, b) {
    for (const pk of b.pickups) {
      if (!this.inView(pk.x, pk.y)) continue;
      const bob = Math.sin(this.time * 4 + pk.x * 0.1) * 2 - pk.z;
      let sp;
      if (pk.type === 'xp') sp = pickupSprite('xp', gemTier(pk.value));
      else if (pk.type === 'chest') sp = pickupSprite('chest', pk.value);
      else sp = pickupSprite(pk.type);
      if (pk.type === 'chest' || pk.type === 'diamond') this.drawSprite(g, this.glow(pk.type === 'chest' ? '#ffe14d' : '#2ad8ff', 30), pk.x, pk.y + bob, 1 + Math.sin(this.time * 5) * 0.1, 0.7);
      this.drawSprite(g, sp, pk.x, pk.y + bob);
    }
  }
  drawAura(g, b) {
    const p = b.player;
    for (const w of b.weapons) {
      if (w.beh !== 'aura' || !w.radius) continue;
      const pulse = 1 + Math.sin(this.time * 3) * 0.03;
      const R = w.radius * pulse;
      g.save();
      const gr = g.createRadialGradient(p.x, p.y, R * 0.2, p.x, p.y, R);
      gr.addColorStop(0, rgba(w.color, 0.05)); gr.addColorStop(0.75, rgba(w.color, w.evolved ? 0.22 : 0.14)); gr.addColorStop(1, rgba(w.color, 0.0));
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, R, 0, TAU); g.fill();
      g.strokeStyle = rgba(w.color, 0.5); g.lineWidth = w.evolved ? 3 : 2;
      g.setLineDash([10, 8]); g.lineDashOffset = this.time * 30;
      g.beginPath(); g.arc(p.x, p.y, R * 0.97, 0, TAU); g.stroke(); g.setLineDash([]);
      if (w.evolved) {
        g.translate(p.x, p.y); g.rotate(this.time * 0.6);
        g.strokeStyle = rgba('#ffffff', 0.35); g.lineWidth = 1.5;
        g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 * 2; g.lineTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); } g.stroke();
      }
      g.restore();
    }
  }

  drawEntities(g, b) {
    const L = this.drawList; L.length = 0;
    for (const e of b.enemies) if (!e.dead && this.inView(e.x, e.y, e.r * 2)) L.push(e);
    for (const a of b.allies) L.push(a);
    L.push(b.player);
    L.sort((a, c) => a.y - c.y);
    const sh = this.shadow();
    for (const o of L) {
      if (o === b.player) this.drawPlayer(g, b);
      else if (o.kind) this.drawAlly(g, o, b);
      else this.drawEnemy(g, b, o, sh);
    }
  }
  drawEnemy(g, b, e, sh) {
    const r = e.r;
    const jump = e.jump || 0;
    this.drawSprite(g, sh, e.x, e.y + r * 0.8, r / 14 * (jump ? Math.max(0.4, 1 - jump / 250) : 1), e.alpha);
    if (e.elite) this.drawSprite(g, this.glow('#ffcf3f', 40), e.x, e.y, r / 22 * (1 + Math.sin(this.time * 6) * 0.08), 0.8);
    if (e.boss) this.drawSprite(g, this.glow(e.bossDef.c2, 60), e.x, e.y - jump, r / 30, 0.55);
    const t = b.timeStop > 0 ? 0 : this.time;
    const frame = Math.floor((t * (e.boss ? 5 : 8) + e.phase) % 4);
    const flip = e.face < 0;
    let sp = this.enemyAsset(e, r, t);
    if (sp) { // 画像素材（monsters/・bosses/）
      if (e.hitFlash > 0) sp = flashOf('as_' + (e.boss ? e.bossId : e.type) + '_' + sp.c.width + '_' + this.assetFrame, sp);
      this.drawHero(g, sp, e.x, e.y - jump + Math.sin(t * 6 + e.id) * r * 0.04, flip, 1, e.alpha);
      this.drawEnemyStatus(g, b, e, r);
      return;
    }
    if (e.boss) sp = bossSprite(e.def.sprite, r, frame, flip, e.def.c1, e.def.c2);
    else {
      const d = e.def;
      const baseR = e.elite ? d.r * 1.5 : d.r;
      sp = enemySprite(e.type, d.sprite, baseR, frame, flip, d.c1, d.c2);
    }
    if (e.hitFlash > 0) sp = flashOf((e.boss ? 'bs_' + e.def.sprite : 'en_' + e.type) + frame + flip + Math.round(r), sp);
    let ox = 0;
    if (e.shake || e.state === 'aim' || e.state === 'fuse') ox = (Math.random() - 0.5) * 3;
    const fuseBlink = e.state === 'fuse' && Math.floor(this.time * 14) % 2;
    this.drawSprite(g, sp, e.x + ox, e.y - jump, 1, e.alpha);
    if (fuseBlink) this.drawSprite(g, flashOf('en_' + e.type + frame + flip + Math.round(r), sp), e.x + ox, e.y, 1, 0.7);
    this.drawEnemyStatus(g, b, e, r);
  }
  /** 画像素材のモンスター・ボス（monsters/{敵ID}・bosses/{ボスID}）。無ければ null */
  enemyAsset(e, r, t) {
    const cat = e.boss ? 'boss' : 'monster';
    const id = e.boss ? e.bossId : e.type;
    if (!id) return null;
    const n = assetFrames(cat, id);
    if (!n) return null;
    this.assetFrame = Math.floor(t * (e.boss ? 6 : 8) + e.phase) % n;
    return assetSprite(cat, id, r * (e.boss ? 2.7 : 2.5), this.s, this.assetFrame, 0.72);
  }
  drawEnemyStatus(g, b, e, r) {
    if (e.frozenT > 0) { g.fillStyle = 'rgba(160,230,255,0.45)'; g.beginPath(); g.arc(e.x, e.y, r * 1.05, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.stroke(); }
    else if (e.burnT > 0 && Math.floor(this.time * 10 + e.id) % 3 === 0) { g.fillStyle = 'rgba(255,120,40,0.8)'; g.beginPath(); g.arc(e.x + (Math.random() - 0.5) * r, e.y - r * 0.5, 2.5, 0, TAU); g.fill(); }
    if (e.curseT > 0) { g.fillStyle = 'rgba(176,107,255,0.25)'; g.beginPath(); g.arc(e.x, e.y, r * 0.9, 0, TAU); g.fill(); }
    if (e.stunT > 0) { g.fillStyle = '#ffe14d'; for (let i = 0; i < 3; i++) { const a = this.time * 6 + i * 2.1; g.beginPath(); g.arc(e.x + Math.cos(a) * r * 0.6, e.y - r - 4 + Math.sin(a) * 3, 2, 0, TAU); g.fill(); } }
    if (e.elite && e.hp < e.maxHp) {
      const w = r * 2;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(e.x - w / 2, e.y - r - 10, w, 4);
      g.fillStyle = '#ffcf3f'; g.fillRect(e.x - w / 2, e.y - r - 10, w * Math.max(0, e.hp / e.maxHp), 4);
    }
    if (e.def.treasure) {
      const w = r * 2;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(e.x - w / 2, e.y - r - 10, w, 3);
      g.fillStyle = '#ffe14d'; g.fillRect(e.x - w / 2, e.y - r - 10, w * Math.max(0, e.life / (e.def.life || 14)), 3);
    }
  }
  heroState() { return this.hero || (this.hero = { atkT: 0, combo: false, lastAtk: 0, ultT: 0, sumT: 0, allies: 0 }); }
  /** 必殺技の発動（戦闘画面のイベントから呼ばれる） */
  onUlt() { this.heroState().ultT = 0.8; }
  /** 主人公の状態からアニメーションとフレームを決める（見た目のみ。判定は変えない） */
  heroAnim(b, dt) {
    const p = b.player, H = this.heroState();
    if (p.atkAnim > H.lastAtk + 0.01) { H.atkT = 0.26; H.combo = !H.combo; }
    H.lastAtk = p.atkAnim;
    H.atkT = Math.max(0, H.atkT - dt); H.ultT = Math.max(0, H.ultT - dt); H.sumT = Math.max(0, H.sumT - dt);
    if (b.allies.length > H.allies) H.sumT = 0.45;
    H.allies = b.allies.length;
    if (p.dead) return ['death', Math.min(2, Math.floor(p.deadT / 0.25))];
    if (b.phase === 'clearing' || (b.over && b.result && b.result.cleared)) return ['victory', Math.floor(this.time * 3) % 3];
    if (H.ultT > 0) return ['ult', H.ultT > 0.5 ? 0 : (Math.floor(this.time * 8) % 2) + 1];
    if (p.hurtT > 0) return ['hurt', p.hurtT > 0.12 ? 0 : 1];
    if (p.dashT > 0) return ['dash', p.dashT > 0.08 ? 0 : 1];
    if (H.atkT > 0) return [H.combo ? 'combo' : 'attack', Math.min(2, Math.floor((1 - H.atkT / 0.26) * 3))];
    if (H.sumT > 0) return ['summon', Math.min(2, Math.floor((1 - H.sumT / 0.45) * 3))];
    if (p.moving) return ['run', Math.floor(p.moveT * 11) % 6];
    return ['idle', Math.floor(this.time * 3) % 4];
  }
  drawPlayer(g, b) {
    const p = b.player, def = b.charDef, L = def.look;
    const [anim, frame] = this.heroAnim(b, this.lastDt || 0.016);
    const wid = b.visualWeaponId || null;
    const flip = p.face < 0;
    const asset = heroAssetSprite(def.id, anim, frame, heroBox(def).h * HERO_SCALE, this.s, this.time);
    const heroSp = () => (asset ? asset[0] : heroSprite(def, anim, frame, wid));
    const spScale = asset ? 1 : HERO_SCALE;
    if (p.dead) {
      const t = Math.min(1, p.deadT / 1.6);
      this.drawHero(g, heroSp(), p.x, p.y, flip, spScale, 1 - t * t);
      return;
    }
    this.drawSprite(g, this.shadow(), p.x, p.y + 1, 0.9 * heroBox(def).w / 96);
    if (L.aura || p.buffs.berserk) {
      const col = p.buffs.berserk ? '#ff2a2a' : L.aura;
      this.drawSprite(g, this.glow(col, 44), p.x, p.y - 24, 1 + Math.sin(this.time * 4) * 0.06, p.buffs.berserk ? 0.45 : 0.3);
    }
    let sp = heroSp();
    const blink = p.iframes > 0 && p.iframes < 5 && Math.floor(this.time * 20) % 2 === 0 && b.phase === 'play';
    if (p.hurtT > 0) sp = flashOf(asset ? 'as_' + asset[1] + '_' + sp.c.width : heroSpriteKey(def, anim, frame, wid), sp);
    this.drawHero(g, sp, p.x, p.y, flip, spScale, blink ? 0.45 : 1);
    if (p.shield) {
      g.strokeStyle = 'rgba(255,243,176,' + (0.5 + Math.sin(this.time * 5) * 0.2) + ')'; g.lineWidth = 2;
      g.beginPath(); g.arc(p.x, p.y - 22, 30, 0, TAU); g.stroke();
    }
    if (p.buffs.invuln) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y - 22, 34 + Math.sin(this.time * 8) * 2, 0, TAU); g.stroke(); }
    // HP バー（足元）
    const w = 34, hr = Math.max(0, p.hp / p.maxHp);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(p.x - w / 2, p.y + 8, w, 4);
    g.fillStyle = hr < 0.3 ? '#ff3b3b' : '#5aff8a'; g.fillRect(p.x - w / 2, p.y + 8, w * hr, 4);
  }
  /** 左右反転に対応したスプライト描画（足元の点が x,y） */
  drawHero(g, sp, x, y, flip, scale, alpha) {
    if (!flip) { this.drawSprite(g, sp, x, y, scale, alpha); return; }
    g.save(); g.translate(x, y); g.scale(-1, 1); this.drawSprite(g, sp, 0, 0, scale, alpha); g.restore();
  }
  drawAlly(g, a, b) {
    const frame = Math.floor((this.time * 8 + a.x * 0.01) % 4) & 3;
    const style = summonStyle(b.charDef, a.kind);
    const sp = summonSprite(style, a.color || '#ffd6f0', frame, a.face < 0, a.big);
    const bump = a.bump > 0 ? 1.2 : 1;
    const ground = a.kind === 'skeleton' || style === 'sprout';
    if (!ground) this.drawSprite(g, this.glow(a.color || '#ffd6f0', 22), a.x, a.y - 6, 1, 0.45);
    this.drawSprite(g, sp, a.x, a.y + (ground ? 0 : Math.sin(this.time * 5 + a.x) * 3), bump);
  }
  drawOrbits(g, b) {
    for (const w of b.weapons) {
      if (w.beh !== 'orbit' || !w.orbs.length) continue;
      const r = w.orbR || 14;
      for (const o of w.orbs) {
        this.drawSprite(g, this.glow(w.color, 30), o.x, o.y, r / 14, 0.9);
        g.save(); g.translate(o.x, o.y); g.rotate(this.time * 4);
        g.fillStyle = '#ffffff'; g.beginPath();
        for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.4 : r * 0.9; const a = i * Math.PI / 5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fill();
        g.restore();
      }
    }
  }
  drawProjs(g, b) {
    for (const pr of b.projs) {
      if (pr.dead || !this.inView(pr.x, pr.y, 80)) continue;
      switch (pr.kind) {
        case 'falling': {
          const k = Math.min(1, pr.t / pr.delay);
          g.strokeStyle = rgba(pr.color, 0.5 + k * 0.5); g.lineWidth = 2;
          g.fillStyle = rgba(pr.color, 0.12 + k * 0.15);
          g.beginPath(); g.arc(pr.x, pr.y, pr.r * (0.3 + 0.7 * k), 0, TAU); g.fill(); g.stroke();
          const fy = pr.y - (1 - k) * 340, fx = pr.x + (1 - k) * 120;
          const R = pr.sprite === 'star' ? 12 : pr.evo ? 26 : 16;
          this.drawSprite(g, this.glow(pr.color, 40), fx, fy, R / 18, 0.9);
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(fx, fy, R * 0.45, 0, TAU); g.fill();
          g.strokeStyle = rgba(pr.color, 0.6); g.lineWidth = R * 0.5; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 50, fy - 140); g.stroke();
          break;
        }
        case 'gorb': {
          const pulse = 1 + Math.sin(this.time * 8) * 0.08;
          this.drawSprite(g, this.glow(pr.color, 60), pr.x, pr.y, pr.pull / 60 * 0.9, 0.35);
          g.fillStyle = '#0a0014'; g.beginPath(); g.arc(pr.x, pr.y, pr.r * 0.5 * pulse, 0, TAU); g.fill();
          g.strokeStyle = rgba(pr.color, 0.9); g.lineWidth = 3;
          g.beginPath(); g.ellipse(pr.x, pr.y, pr.r * 0.9, pr.r * 0.35, this.time * 2, 0, TAU); g.stroke();
          g.strokeStyle = rgba('#ffffff', 0.4); g.lineWidth = 1.5;
          g.beginPath(); g.ellipse(pr.x, pr.y, pr.r * 0.75, pr.r * 0.28, -this.time * 3, 0, TAU); g.stroke();
          break;
        }
        case 'wave': break;
        default: {
          const sp = pr.sprite ? projSprite(pr.sprite, pr.color) : projSprite('orb', pr.color);
          const sc = pr.r / ({ orb: 8, dagger: 7, arrow: 7, icelance: 9, axe: 17, skull: 10, demonblade: 18, swordwave: 22 }[pr.sprite] || 8);
          const ang = pr.rot !== undefined ? pr.rot : (pr.sprite === 'orb' || pr.sprite === 'skull' ? 0 : Math.atan2(pr.vy || 0, pr.vx || 1));
          if (pr.sprite === 'orb' || pr.sprite === 'demonblade' || pr.big) this.drawSprite(g, this.glow(pr.color, 24), pr.x, pr.y, sc, 0.7);
          if (ang) { g.save(); g.translate(pr.x, pr.y); g.rotate(ang); this.drawSprite(g, sp, 0, 0, sc); g.restore(); }
          else this.drawSprite(g, sp, pr.x, pr.y, sc);
        }
      }
    }
  }
  drawEnemyBullets(g, b) {
    for (const bl of b.ebullets) {
      if (!this.inView(bl.x, bl.y)) continue;
      if (bl.kind === 'arrow') {
        g.save(); g.translate(bl.x, bl.y); g.rotate(Math.atan2(bl.vy, bl.vx));
        this.drawSprite(g, projSprite('earrow', '#fff'), 0, 0); g.restore();
      } else if (bl.kind === 'coin') this.drawSprite(g, projSprite('coin', '#fff'), bl.x, bl.y, bl.r / 7);
      else this.drawSprite(g, projSprite('ebullet', bl.color), bl.x, bl.y, bl.r / 6.5);
    }
  }
  drawUltFx(g, b) {
    for (const u of b.ultFx) {
      if (u.type === 'demonSwords' && u.swords) {
        for (const s of u.swords) {
          this.drawSprite(g, this.glow(u.color, 40), s.x, s.y, 1.2, 0.6);
          g.save(); g.translate(s.x, s.y); g.rotate(s.a + Math.PI / 2 + Math.PI / 4);
          this.drawSprite(g, projSprite('demonblade', u.color), 0, 0, 2.2); g.restore();
        }
      }
    }
  }

  drawFx(g, b) {
    for (const f of b.fx) {
      const k = f.t / f.life;
      const a = 1 - k;
      switch (f.type) {
        case 'slash': {
          g.save(); g.translate(f.x, f.y); g.rotate(f.ang);
          const R = f.r * (0.75 + 0.25 * Math.min(1, k * 3));
          const half = f.arc / 2;
          const sweep = Math.min(1, k * 4);
          const s0 = f.flip ? half : -half, s1 = f.flip ? half - f.arc * sweep : -half + f.arc * sweep;
          const lo = Math.min(s0, s1), hi = Math.max(s0, s1);
          g.globalAlpha = a;
          g.fillStyle = rgba(f.color, 0.35);
          g.beginPath(); g.arc(0, 0, R, lo, hi); g.arc(0, 0, R * 0.55, hi, lo, true); g.closePath(); g.fill();
          g.fillStyle = rgba('#ffffff', 0.85);
          g.beginPath(); g.arc(0, 0, R, lo, hi); g.arc(0, 0, R * 0.86, hi, lo, true); g.closePath(); g.fill();
          if (f.evo) { g.strokeStyle = rgba(f.color, 0.9); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, R * 1.08, lo, hi); g.stroke(); }
          g.restore(); g.globalAlpha = 1;
          break;
        }
        case 'thrust': {
          g.save(); g.translate(f.x, f.y); g.rotate(f.ang); g.globalAlpha = a;
          const L = f.len * Math.min(1, k * 5);
          const gr = g.createLinearGradient(0, 0, L, 0);
          gr.addColorStop(0, rgba(f.color, 0)); gr.addColorStop(0.6, rgba(f.color, 0.6)); gr.addColorStop(1, '#ffffff');
          g.fillStyle = gr; g.beginPath(); g.moveTo(0, -f.w / 2); g.lineTo(L, 0); g.lineTo(0, f.w / 2); g.closePath(); g.fill();
          g.restore(); g.globalAlpha = 1;
          break;
        }
        case 'bolt': {
          g.globalAlpha = a;
          g.strokeStyle = f.color; g.lineWidth = 4 * (f.w || 1);
          g.beginPath(); let x = f.x + 30, y = f.y - 360; g.moveTo(x, y);
          for (let i = 0; i < 7; i++) { x = f.x + 30 * (1 - (i + 1) / 7) + (Math.random() - 0.5) * 26; y = f.y - 360 + (i + 1) * 360 / 7; g.lineTo(x, y); }
          g.stroke();
          g.strokeStyle = '#ffffff'; g.lineWidth = 1.6 * (f.w || 1); g.stroke();
          this.drawSprite(g, this.glow(f.color, 40), f.x, f.y, 1.2 * (f.w || 1), a);
          g.globalAlpha = 1;
          break;
        }
        case 'chain': {
          g.globalAlpha = a; g.strokeStyle = f.color; g.lineWidth = 3;
          g.beginPath(); g.moveTo(f.x, f.y);
          for (let i = 1; i < 5; i++) { const t = i / 5; g.lineTo(f.x + (f.x2 - f.x) * t + (Math.random() - 0.5) * 18, f.y + (f.y2 - f.y) * t + (Math.random() - 0.5) * 18); }
          g.lineTo(f.x2, f.y2); g.stroke();
          g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
          break;
        }
        case 'explosion': {
          const R = f.r * (0.4 + 0.6 * Math.min(1, k * 2.5));
          this.drawSprite(g, this.glow(f.color, 60), f.x, f.y, R / 50, a);
          g.strokeStyle = rgba('#ffffff', a * 0.8); g.lineWidth = 3 * a + 1;
          g.beginPath(); g.arc(f.x, f.y, R, 0, TAU); g.stroke();
          break;
        }
        case 'starburst': {
          g.save(); g.translate(f.x, f.y); g.rotate(k * 2); g.globalAlpha = a;
          this.drawSprite(g, this.glow(f.color, 50), 0, 0, f.r / 40);
          g.fillStyle = '#ffffff'; g.beginPath();
          const R = f.r * (0.6 + k * 0.6);
          for (let i = 0; i < 16; i++) { const rr = i % 2 ? R * 0.25 : R; const an = i * Math.PI / 8; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
          g.closePath(); g.fill(); g.restore(); g.globalAlpha = 1;
          break;
        }
        case 'ring': {
          const R = f.r0 + (f.r1 - f.r0) * Math.min(1, k * 1.3);
          g.strokeStyle = rgba(f.color, a); g.lineWidth = (f.thick || 5) * a + 1;
          g.beginPath(); g.arc(f.x, f.y, R, 0, TAU); g.stroke();
          break;
        }
        case 'puff': {
          g.fillStyle = rgba(f.color, a * 0.5);
          g.beginPath(); g.arc(f.x, f.y, f.r * (0.6 + k * 0.8), 0, TAU); g.fill();
          break;
        }
        case 'beam': {
          g.save(); g.translate(f.x, f.y); g.rotate(f.ang);
          g.fillStyle = rgba(f.color, a * 0.7); g.fillRect(0, -f.w / 2 * (1 + k), f.len, f.w * (1 + k));
          g.fillStyle = rgba('#ffffff', a * 0.6); g.fillRect(0, -f.w / 6, f.len, f.w / 3);
          g.restore();
          break;
        }
        case 'cone': {
          g.save(); g.translate(f.x, f.y); g.rotate(f.ang);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, f.r);
          gr.addColorStop(0, rgba('#ffffff', a * 0.8)); gr.addColorStop(0.5, rgba(f.color, a * 0.6)); gr.addColorStop(1, rgba(f.color, 0));
          g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, f.r, -f.half, f.half); g.closePath(); g.fill();
          g.restore();
          break;
        }
        case 'pillar': {
          const w = f.r * (1 - k * 0.5);
          const gr = g.createLinearGradient(f.x - w, 0, f.x + w, 0);
          gr.addColorStop(0, rgba(f.color, 0)); gr.addColorStop(0.5, rgba('#ffffff', a)); gr.addColorStop(1, rgba(f.color, 0));
          g.fillStyle = gr; g.fillRect(f.x - w, f.y - 600, w * 2, 600);
          this.drawSprite(g, this.glow(f.color, 60), f.x, f.y, f.r / 40, a);
          break;
        }
        case 'flash': this.flash = Math.max(this.flash, 1 - k); this.flashColor = f.color; break;
        case 'ultFlash': {
          g.strokeStyle = rgba(f.color, a); g.lineWidth = 6;
          g.beginPath(); g.arc(f.x, f.y - 20, 30 + k * 220, 0, TAU); g.stroke();
          this.drawSprite(g, this.glow(f.color, 60), f.x, f.y - 20, 2 + k * 2, a * 0.7);
          break;
        }
        case 'portal': {
          g.save(); g.translate(f.x, f.y); g.scale(1, 0.45);
          const R = f.r * Math.min(1, k * 6) * (k > 0.9 ? (1 - k) * 10 : 1);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
          gr.addColorStop(0, '#000000'); gr.addColorStop(0.7, rgba(f.color, 0.6)); gr.addColorStop(1, rgba(f.color, 0));
          g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
          g.rotate(this.time * 2); g.strokeStyle = rgba(f.color, 0.9); g.lineWidth = 3; g.setLineDash([12, 8]); g.beginPath(); g.arc(0, 0, R * 0.9, 0, TAU); g.stroke(); g.setLineDash([]);
          g.restore();
          break;
        }
        case 'blackhole': {
          const grow = Math.min(1, k * 5) * (k > 0.92 ? (1 - k) * 12 : 1);
          const R = f.r * grow;
          this.drawSprite(g, this.glow('#7a2aff', 80), f.x, f.y, R / 50, 0.8);
          g.save(); g.translate(f.x, f.y);
          for (let i = 0; i < 3; i++) { g.rotate(this.time * (1.5 + i)); g.strokeStyle = rgba(i ? '#b06bff' : '#ffffff', 0.6); g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, R * (0.6 - i * 0.1), R * 0.22, 0, 0, TAU); g.stroke(); }
          g.restore();
          g.fillStyle = '#000000'; g.beginPath(); g.arc(f.x, f.y, R * 0.22, 0, TAU); g.fill();
          g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke();
          break;
        }
        case 'bossDeath': {
          if (Math.random() < 0.5 && k < 0.8) b.addFx({ type: 'explosion', x: f.x + (Math.random() - 0.5) * f.r * 2.5, y: f.y + (Math.random() - 0.5) * f.r * 2.5, r: 40 + Math.random() * 50, life: 0.5, color: Math.random() < 0.5 ? f.color : '#ffffff' });
          this.drawSprite(g, this.glow('#ffffff', 80), f.x, f.y, (f.r / 40) * (1 + k * 3), a);
          break;
        }
        default: break;
      }
    }
  }
  drawParticles(g, b) {
    for (const q of b.parts) {
      const a = 1 - q.t / q.life;
      if (q.kind === 'ghost') { g.fillStyle = rgba(q.color, a * 0.35); g.beginPath(); g.arc(q.x, q.y, q.size * 1.6, 0, TAU); g.fill(); continue; }
      if (q.kind === 'smoke') { g.fillStyle = rgba(q.color, a * 0.4); g.beginPath(); g.arc(q.x, q.y, q.size * (1 + (1 - a)), 0, TAU); g.fill(); continue; }
      if (q.kind === 'glow') { this.drawSprite(g, this.glow(q.color, 16), q.x, q.y, q.size / 10, a * 0.7); continue; }
      g.fillStyle = q.color; g.globalAlpha = a;
      g.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size * a + 0.5, q.size * a + 0.5);
      g.globalAlpha = 1;
    }
  }
  drawNight(g, b, cx, cy) {
    const p = b.player;
    const R0 = 120, R1 = 300;
    const gr = g.createRadialGradient(p.x, p.y - 15, R0, p.x, p.y - 15, R1);
    gr.addColorStop(0, 'rgba(5,5,20,0)'); gr.addColorStop(1, 'rgba(5,5,20,0.88)');
    g.fillStyle = gr;
    g.fillRect(cx - this.viewW, cy - this.viewH, this.viewW * 2, this.viewH * 2);
    // 光る敵の目・魔法
    for (const e of b.enemies) {
      if (e.dead || !this.inView(e.x, e.y)) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > R0 + 40) { g.fillStyle = 'rgba(255,80,80,0.8)'; g.fillRect(e.x + e.face * e.r * 0.2 - 2, e.y - e.r * 0.3, 2, 2); g.fillRect(e.x + e.face * e.r * 0.45 - 1, e.y - e.r * 0.3, 2, 2); }
    }
  }
  drawTexts(g, b) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const labels = ['', '', '超会心!', '極会心!!', '神会心!!!'];
    for (const q of b.texts) {
      const k = q.t / q.life;
      const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const pop = q.tier >= 2 ? 1 + Math.max(0, 0.4 - k) * 1.5 : 1 + Math.max(0, 0.15 - k) * 2;
      const size = q.size * pop;
      const txt = q.text !== null && q.text !== undefined ? q.text : fmtScaled(q.val, b.Sd);
      g.globalAlpha = a;
      g.font = (q.tier >= 1 ? '900 ' : 'bold ') + size + 'px "Hiragino Sans","Noto Sans JP",sans-serif';
      g.lineWidth = q.tier >= 3 ? 4 : 3;
      g.strokeStyle = q.tier >= 3 ? '#2a0010' : 'rgba(0,0,0,0.85)';
      let col = q.color;
      if (q.tier === 4) col = 'hsl(' + ((this.time * 600) % 360) + ',100%,65%)';
      g.strokeText(txt, q.x, q.y);
      g.fillStyle = col; g.fillText(txt, q.x, q.y);
      if (q.tier >= 2) {
        g.font = '900 ' + Math.round(size * 0.5) + 'px "Hiragino Sans","Noto Sans JP",sans-serif';
        g.strokeText(labels[q.tier], q.x, q.y - size * 0.75);
        g.fillStyle = q.tier === 4 ? col : '#ffffff';
        g.fillText(labels[q.tier], q.x, q.y - size * 0.75);
      }
      g.globalAlpha = 1;
    }
  }
}
