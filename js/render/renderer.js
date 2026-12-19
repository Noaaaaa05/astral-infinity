// =============================================================
// 戦闘描画（Canvas 2D）
//   画質設定に応じて解像度・エフェクト量を調整。
//   描画順：地面 → 危険地帯/予兆 → ドロップ → 影 → キャラ・敵・配置物（足元の Y でソート）→ 弾/エフェクト → 文字 → 画面効果
//   提供素材（ドット絵）があればそれを使い、静止画は motion.js の仮アニメーションで動かす。
//   素材が無い・未読み込み・素材を使わない設定のときは、従来の手続き描画にフォールバックする。
// =============================================================
import { Ground } from './background.js';
import { FieldProps } from './field.js';
import { fieldArtOf } from '../data/worldArt.js';
import {
  heroPose, enemyPose, defeatPose, enemyVis, basePose, HERO_VIS_H, monsterPose,
} from './motion.js';
import { MonsterAnimator, corpseFrame, corpseLength } from './monsterAnimator.js';
import { fxFor, FX_DIR, WEAPON_TYPE_FX, elemOfColor, ultFxFor } from './fxArt.js';
import {
  setSpriteScale, enemySprite, bossSprite, projSprite, pickupSprite, gemTier, flashOf, sprite,
} from './sprites.js';
import { heroSprite, heroSpriteKey, summonSprite, summonStyle } from './heroSprites.js';
import { heroBox } from './charArt.js';
import {
  heroAssetSprite, assetSprite, assetSpriteFit, assetEntry, assetsEnabled, tintedSprite, outlinedSprite,
  hasCharAnims, resolveCharAnim, charAnimInfo, charSheetFace, animFrameSprite, animHotspot,
} from './assets.js';
import { HeroAnimator, motionProfileFor } from './heroAnimator.js';
import { fmtScaled } from '../core/format.js';
import { rgba } from '../core/util.js';
import { ENEMIES } from '../data/enemies.js';
import { ultPeakFrame } from '../data/charMotions.js';
import {
  drawGiant, drawGiantCorpse, drawGiantFloors, drawGiantTelegraph, drawGiantBullet, drawGiantIntro, giantDarken, GIANT_FOOT,
} from './giantRender.js';
import {
  drawElite, drawEliteCorpse, drawEliteIntro, eliteDarken, eliteCamera, drawPlayerStatus, ELITE_FOOT,
} from './eliteRender.js';

const TAU = Math.PI * 2;
const QUALITY = { low: 1, medium: 1.5, high: 2, max: 3 };
/** 戦闘中の主人公の表示倍率（手続き描画のとき。判定の大きさは変えない） */
const HERO_SCALE = 1.3;
/** 撃破時の消滅演出の長さ（秒）と同時に出す上限 */
const DEFEAT_T = 0.28;
const MAX_CORPSES = 36;
const q8 = (v) => Math.max(8, Math.round(v / 8) * 8);
/** 素材が左向きに描かれている敵（-1）。それ以外は右向き・正面として扱う */
const ENEMY_FACE = { goblin: -1, boar: -1, bomber: -1, wolf: -1 };
const BOSS_FACE = {};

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
    this.props = new FieldProps();
    this.propList = [];
    this.corpses = [];
    this.trail = [];
    this.fxImgs = [];
    this.pose = basePose();
    this.animator = new HeroAnimator(); // 正式アニメーション（スプライトシート）の再生管理
    this.animB = null;
    // モンスターの正式アニメーション（monsterAnimator.js。素材の無い敵はこれまでどおり 1 枚絵＋仮アニメーション）
    this.mon = new MonsterAnimator((type, act) => { const e = assetEntry('manim', type + '_' + act); return e ? { n: e.frames || 1, ms: e.ms || 100 } : null; });
    this.cf = { act: null, f: 0, k: 0, alpha: 1 };
    // 魔術師の正式アニメーション：杖先の位置（主人公の足元からのずれ）・演出の合図の既読・必殺技の演出の待ち・着弾済みの弾
    this.staff = null; this.mageNow = false;
    this.sigSeen = { shot: 0, castPeak: 0, ultPeak: 0 };
    this.pendingUltFx = null;
    this.boltBurst = new WeakMap();
    this.resize();
  }

  applySettings(s) { this.settings = s; this.resize(); }

  resize() {
    const cssW = this.cv.clientWidth || window.innerWidth, cssH = this.cv.clientHeight || window.innerHeight;
    const cap = Math.min(QUALITY[this.settings.quality] || 2, this.settings.lowLoad ? 1.25 : 9); // 低負荷モードは解像度を抑える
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
    b.maxTexts = this.settings.quality === 'low' || this.settings.lowLoad ? 35 : 70;
    this.ground.setTheme(b.stage.theme || 'forest');
    if (this.artStage !== b.stage) { this.artStage = b.stage; this.art = fieldArtOf(b.stage); this.corpses.length = 0; this.trail.length = 0; }
    this.ground.setArt(this.art);
    this.props.setArt(this.art);
    this.useArt = assetsEnabled();
    this.lowLoad = !!this.settings.lowLoad;
    this.lowFx = this.settings.quality === 'low' || this.settings.effects === 0 || this.lowLoad;
    const p = b.player;
    // カメラ
    const k = Math.min(1, dt * 9);
    let tx = p.x, ty = p.y - 8;
    const gw = b.gw;
    if (gw && (gw.warnT > 0 || gw.introT > 0) && !this.lowLoad) { // 巨大ボスの登場：出現位置へカメラを寄せる（操作は止めない）
      const boss = b.enemies.find((e) => e.giant && !e.dead);
      const bx = boss ? boss.x : p.x, by = boss ? boss.y : p.y - 290;
      const w = gw.warnT > 0 ? Math.min(1, (2.6 - gw.warnT) / 1.2) : Math.min(1, gw.introT / 0.9);
      tx += (bx - p.x) * 0.45 * w; ty += (by - p.y) * 0.5 * w;
    }
    const ec = b.ew && !this.lowLoad ? eliteCamera(b) : null;
    if (ec) { tx += (ec.x - p.x) * 0.4 * ec.k; ty += (ec.y - p.y) * 0.45 * ec.k; } // 強敵の出現：出現位置へ少し寄せる（操作は止めない）
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    let sx = 0, sy = 0;
    if (this.shake > 0) {
      // 画面揺れ：OFF／弱（shakeLevel 0.5）／標準（1）
      const m = this.settings.shake ? Math.max(0, Math.min(1, this.settings.shakeLevel === undefined ? 1 : this.settings.shakeLevel)) : 0;
      if (m > 0) { sx = (Math.random() - 0.5) * this.shake * m; sy = (Math.random() - 0.5) * this.shake * m; }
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
    if (b.gw) { drawGiantFloors(this, g, b); drawGiantIntro(this, g, b); }
    if (b.ew) drawEliteIntro(this, g, b);
    this.drawTelegraphs(g, b);
    this.drawArena(g, b);
    this.drawFxImgs(g, b, true);
    this.drawPickups(g, b);
    this.drawAura(g, b);
    const heroTop = this.heroOverFx(b);
    this.drawEntities(g, b, heroTop);
    if (b.pst) drawPlayerStatus(this, g, b);
    this.drawOrbits(g, b);
    this.drawProjs(g, b);
    this.drawUltFx(g, b);
    this.drawFx(g, b);
    this.drawFxImgs(g, b, false);
    if (heroTop) this.drawPlayer(g, b); // 必殺技の動作中は本体をエフェクトの手前に（heroOverFx）
    this.drawEnemyBullets(g, b);
    if (fxs > 0) this.drawParticles(g, b);
    this.drawTelegraphEdges(g, b);
    // 夜
    if (b.gim && b.gim.has('night')) this.drawNight(g, b, cx, cy);
    this.drawTexts(g, b);
    // 画面効果
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (b.timeStop > 0) { g.fillStyle = 'rgba(60,40,140,0.28)'; g.fillRect(0, 0, this.cv.width, this.cv.height); }
    const dk = Math.max(b.gw ? giantDarken(b) : 0, b.ew ? eliteDarken(b) : 0);
    if (dk > 0) { g.fillStyle = 'rgba(4,2,12,' + dk.toFixed(3) + ')'; g.fillRect(0, 0, this.cv.width, this.cv.height); }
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

  /**
   * 仮アニメーションの姿勢（motion.js の pose）を付けて描く。x,y は足元。
   *   ドット絵は補間せず、変形の無いときはデバイスのピクセルに揃えて滲みを防ぐ。
   */
  drawPosed(g, sp, x, y, P, flip, afterColor) {
    const s = this.s;
    const dir = flip ? -1 : 1;
    let tx = x + P.dx * dir, ty = y + P.dy;
    const plain = !P.rot && P.sx === 1 && P.sy === 1;
    if (plain) { tx = Math.round(tx * s) / s; ty = Math.round(ty * s) / s; }
    g.save();
    g.translate(tx, ty);
    if (P.rot) g.rotate(P.rot * dir);
    g.scale(P.sx * dir, P.sy);
    g.imageSmoothingEnabled = !plain;
    const x0 = -sp.ax, y0 = -sp.ay;
    if (afterColor) { g.globalAlpha = P.alpha; g.drawImage(tintedSprite(sp, afterColor, 0.65).c, x0, y0, sp.w, sp.h); }
    else {
      g.globalAlpha = P.alpha;
      g.drawImage(sp.c, x0, y0, sp.w, sp.h);
      if (P.tint && P.tintA > 0.01) { g.globalAlpha = P.alpha * Math.min(1, P.tintA); g.drawImage(tintedSprite(sp, P.tint, 1).c, x0, y0, sp.w, sp.h); }
      if (P.flash > 0.01) { g.globalAlpha = P.alpha * Math.min(1, P.flash); g.drawImage(tintedSprite(sp, '#ffffff', 1).c, x0, y0, sp.w, sp.h); }
    }
    g.restore();
  }
  /** エフェクト画像（中心基準）。大きさは 8 単位に丸めて拡縮キャッシュを抑え、描画時に正確な大きさへ合わせる */
  fxSprite(name, size, cat = 'fx') {
    if (!this.useArt) return null;
    return assetSpriteFit(cat, name, q8(size), this.s, 0, 0.5);
  }
  /** エフェクト画像を描く。size＝長辺（ワールド単位）。rot＝回転。stretch＝横方向の伸縮。戻り値：描けたか */
  drawFxImage(g, name, x, y, size, rot = 0, alpha = 1, stretch = 1, anchorX = 0.5, cat = 'fx') {
    const sp = name && this.fxSprite(name, size, cat);
    if (!sp) return false;
    const k = size / Math.max(sp.w, sp.h);
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.globalAlpha = Math.max(0, Math.min(1, alpha));
    const w = sp.w * k * stretch, h = sp.h * k;
    g.drawImage(sp.c, -w * anchorX, -h / 2, w, h);
    g.restore();
    return true;
  }
  /** エフェクト画像を幅 w・高さ h の箱に合わせて描く（ax＝回転の中心の横位置 0..1） */
  drawFxBox(g, name, x, y, w, h, rot = 0, alpha = 1, ax = 0.5) {
    const sp = name && this.fxSprite(name, Math.max(w, h));
    if (!sp) return false;
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    g.globalAlpha = Math.max(0, Math.min(1, alpha));
    g.drawImage(sp.c, -w * ax, -h / 2, w, h);
    g.restore();
    return true;
  }
  /** 装備中の武器の種類と格（レアリティ 0..8）。近接エフェクトの種類・輝きに使う（性能は変えない） */
  weaponLook(b) {
    if (this.wlookFor !== b) {
      this.wlookFor = b;
      const m = /^w_([a-z]+)_(\d)$/.exec(b.visualWeaponId || '');
      this.wType = m ? m[1] : null; this.wRank = m ? +m[2] : 0;
    }
    return this.wType;
  }
  /** 向きのある画像を進行方向 ang へ向けるための回転量 */
  dirRot(name, ang) { const d = FX_DIR[name]; return d === undefined || d === null ? 0 : ang - d; }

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
      // 毒沼の素材（見た目）＋実際の範囲の円（判定と一致）
      const pool = this.useArt && assetSpriteFit('prop', 'poison_pool', q8(h.r * 2.1), this.s, 0, 0.5);
      if (pool) {
        g.globalAlpha = a * 0.55;
        g.fillStyle = 'rgba(70,10,100,0.6)'; g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU); g.fill();
        g.globalAlpha = a;
        const k = h.r * 2.1 / Math.max(pool.w, pool.h);
        g.drawImage(pool.c, h.x - pool.w * k / 2, h.y - pool.h * k / 2, pool.w * k, pool.h * k);
        g.strokeStyle = 'rgba(210,140,255,0.75)'; g.lineWidth = 2; g.setLineDash([8, 6]); g.lineDashOffset = -this.time * 12;
        g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU); g.stroke(); g.setLineDash([]);
        for (let i = 0; i < 3; i++) {
          const t = (this.time * 0.8 + i * 0.33) % 1;
          const bx = h.x + Math.cos(i * 2.4 + h.x) * h.r * 0.45, by = h.y + Math.sin(i * 1.7 + h.y) * h.r * 0.3;
          g.fillStyle = 'rgba(220,160,255,' + (0.7 * (1 - t)) + ')';
          g.beginPath(); g.arc(bx, by - t * 10, 2 + t * 3, 0, TAU); g.fill();
        }
        g.globalAlpha = 1;
        continue;
      }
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
      g.globalAlpha = 1;
      // 燃える地面（炎の素材を範囲の大きさで揺らす）
      if (!this.lowFx) this.drawFxImage(g, 'fire_burst', z.x, z.y - z.r * 0.35, z.r * 2 * fl, 0, a * 0.75);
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
      if (t.giant || t.elite || t.shape === 'path' || t.shape === 'cross') { drawGiantTelegraph(this, g, t); continue; }
      if (t.t < 0) continue;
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
      if (t.t < 0 || t.shape === 'path') continue;
      g.strokeStyle = rgba(t.color, 0.5 + 0.4 * blink);
      g.save(); g.translate(t.x, t.y);
      if (t.shape === 'circle') { g.beginPath(); g.arc(0, 0, t.r, 0, TAU); g.stroke(); }
      else if (t.shape === 'ring') { g.beginPath(); g.arc(0, 0, t.r2, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, t.r1, 0, TAU); g.stroke(); }
      else if (t.shape === 'rect') { g.rotate(t.ang); g.strokeRect(0, -t.w / 2, t.len, t.w); }
      else if (t.shape === 'cone') { g.rotate(t.ang); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, t.r, -t.half, t.half); g.closePath(); g.stroke(); }
      else if (t.shape === 'cross') { g.rotate(t.ang || 0); const hw = t.w / 2; g.strokeRect(-t.len, -hw, t.len * 2, t.w); g.strokeRect(-hw, -t.len, t.w, t.len * 2); }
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
      if (pk.type === 'chest') { // 宝箱の素材（中身の格で見た目を変える）
        const name = pk.value >= 3 ? 'mythic_chest' : pk.value >= 2 ? 'rare_chest' : 'chest';
        const csp = this.useArt && assetSpriteFit('prop', name, 34 + pk.value * 4, this.s, 0, 1);
        if (csp) {
          if (!this.lowFx) this.drawFxImage(g, 'item_drop', pk.x, pk.y - 8, 54, 0, 0.55 + Math.sin(this.time * 4) * 0.2);
          this.drawSprite(g, this.shadow(), pk.x, pk.y + 2, csp.w / 40);
          this.drawSprite(g, csp, pk.x, pk.y + 4 + bob * 0.5);
          continue;
        }
      }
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

  drawEntities(g, b, heroTop = false) {
    const L = this.drawList; L.length = 0;
    const p = b.player;
    const MA = this.useArt ? this.mon : null;
    if (MA) MA.begin(b);
    for (const e of b.enemies) {
      if (e.dead) { this.addCorpse(e, b); continue; }
      if (e.giant) { if (this.inView(e.x, e.y - e.r * 2, e.r * 4 + 60)) { e.rsy = e.y + e.r * GIANT_FOOT; L.push(e); } continue; }
      if (e.eliteMon) { if (this.inView(e.x, e.y - e.r * 2, e.r * 3 + 80)) { e.rsy = e.y + e.r * ELITE_FOOT; L.push(e); } continue; }
      const iv = this.inView(e.x, e.y, e.r * 2 + 40);
      if (MA) MA.update(e, iv); // 画面外は 4 フレームに 1 回だけ進める
      if (!iv) continue;
      const vis = enemyVis(e);
      e.rsy = e.y + e.r * vis.foot;
      L.push(e);
    }
    // 2 回の描画のあいだにエンジンの更新が 2 回以上あると（30fps・処理落ち）、倒れた敵は描画が見る前に取り除かれて
    // 再利用の待ち（enemyPool）に入る。そこも見て、死亡・逃走の演出を取りこぼさない（敵 ID ごとに 1 回だけ）
    if (this.useArt && b.enemyPool) for (const e of b.enemyPool) if (e.dead && e.corpseOf !== e.id) this.addCorpse(e, b);
    if (MA && MA.vanish.length) { for (const v of MA.vanish) this.addVanish(v); MA.vanish.length = 0; }
    for (const a of b.allies) { a.rsy = a.y; L.push(a); }
    p.rsy = p.y; L.push(p);
    // 立ち物（木・岩・柱…）
    const PL = this.propList; PL.length = 0;
    if (this.useArt) this.props.collect(this.vx0, this.vy0, this.vx1, this.vy1, PL);
    for (const o of PL) { o.rsy = o.y; o.isProp = true; L.push(o); }
    for (const c of this.corpses) { c.rsy = c.y; L.push(c); }
    const gc = b.giantCorpse;
    if (gc && this.useArt) { gc.isGiantCorpse = true; gc.rsy = gc.y + (gc.r || 60) * GIANT_FOOT; L.push(gc); }
    const ecp = b.eliteCorpse;
    if (ecp && ecp.t < 6) { ecp.isEliteCorpse = true; ecp.rsy = ecp.y + (ecp.r || 32) * ELITE_FOOT; L.push(ecp); }
    L.sort((a, c) => a.rsy - c.rsy);
    const sh = this.shadow();
    for (const o of L) {
      if (o === p) { if (!heroTop) this.drawPlayer(g, b); } // 手前に描くときは drawFx のあとで 1 回だけ
      else if (o.isProp) this.drawProp(g, o, p);
      else if (o.isCorpse) this.drawCorpse(g, o);
      else if (o.isGiantCorpse) drawGiantCorpse(this, g, b, o);
      else if (o.isEliteCorpse) drawEliteCorpse(this, g, b, o);
      else if (o.kind) this.drawAlly(g, o, b);
      else this.drawEnemy(g, b, o, sh);
    }
    this.updateCorpses(this.lastDt || 0.016);
  }
  /** 配置物（立ち物）。プレイヤーが後ろに隠れるときは半透明にする */
  drawProp(g, o, p) {
    const sp = assetSpriteFit('prop', o.name, q8(o.size), this.s, 0, 1);
    if (!sp) return;
    const k = o.size / Math.max(sp.w, sp.h);
    const w = sp.w * k, h = sp.h * k;
    let alpha = 1;
    if (p.y < o.y && p.y > o.y - h * 0.95 && Math.abs(p.x - o.x) < w * 0.42) alpha = 0.42;
    this.drawSprite(g, this.shadow(), o.x + 3, o.y - 1, w / 44, 0.8);
    g.save(); g.translate(Math.round(o.x * this.s) / this.s, Math.round(o.y * this.s) / this.s);
    if (o.flip) g.scale(-1, 1);
    g.imageSmoothingEnabled = k < 0.98 || k > 1.02;
    g.globalAlpha = alpha;
    g.drawImage(sp.c, -w / 2, -h, w, h);
    g.restore();
  }
  /**
   * 撃破された敵の消滅演出（エンジンの敵オブジェクトは再利用されるので、必要な情報だけを写す）。
   *   正式アニメーションのある敵：死亡 → 消滅を 1 回だけ再生（敵 ID ごとに 1 回。立ち上がらない）。
   *   宝ゴブリンが逃げたとき（倒されずに消えた）は出現の逆再生で金貨の中へ消える。浮いている敵は死亡の間に地面へ落ちる
   */
  addCorpse(e, b) {
    if (e.corpseOf === e.id || !this.useArt || e.boss) return;
    e.corpseOf = e.id;
    if (this.corpses.length >= MAX_CORPSES || !this.inView(e.x, e.y, 40)) return;
    const vis = enemyVis(e);
    const m = e.ma;
    if (m && m.id === e.id && m.T && m.T.acts.death) {
      const esc = e.hp > 0 && e.def.ai === 'flee' && !!m.spec.escape && !!b && b.phase === 'play';
      const kind = esc ? 'vanish' : 'death';
      this.corpses.push({
        isCorpse: true, mon: m.T, kind, wpp: vis.size / m.spec.bodyPx, x: e.x, y: e.y + e.r * vis.foot,
        fall: m.spec.fly && !esc ? e.r * 0.9 : 0, flip: this.mon.flipOf(e, m), t: 0, len: corpseLength(m.T.acts, kind), elite: e.elite, size: vis.size,
      });
      return;
    }
    const sp = this.enemySprite(e, vis);
    if (!sp) return;
    this.corpses.push({ isCorpse: true, sp, x: e.x, y: e.y + e.r * vis.foot, flip: this.enemyFlip(e), t: 0, elite: e.elite, size: vis.size });
  }
  /** 瞬間移動で元の位置から消える（出現の逆再生） */
  addVanish(v) {
    const e = v.e, m = e.ma;
    if (!m || !m.T || this.corpses.length >= MAX_CORPSES || !this.inView(v.x, v.y, 40)) return;
    const vis = enemyVis(e);
    this.corpses.push({
      isCorpse: true, mon: m.T, kind: 'vanish', wpp: vis.size / m.spec.bodyPx, x: v.x, y: v.y + e.r * vis.foot,
      fall: 0, flip: v.flip, t: 0, len: corpseLength(m.T.acts, 'vanish'), elite: e.elite, size: vis.size,
    });
  }
  updateCorpses(dt) {
    const C = this.corpses;
    // 正式アニメーションの消滅は戦闘時間で進める（一時停止・時間停止で止まる）。大量に倒したときは早送りして数を抑える
    const gdt = this.useArt ? this.mon.dt * (C.length > 24 ? 1.6 : 1) : dt;
    for (let i = C.length - 1; i >= 0; i--) {
      const c = C[i];
      c.t += c.mon ? gdt : dt;
      if (c.t >= (c.mon ? c.len : DEFEAT_T)) { C[i] = C[C.length - 1]; C.pop(); }
    }
  }
  drawCorpse(g, c) {
    if (c.mon) { this.drawMonsterCorpse(g, c); return; }
    const k = c.t / DEFEAT_T;
    this.drawPosed(g, c.sp, c.x, c.y, defeatPose(k, this.pose), c.flip);
    if (k < 0.6 && !this.lowFx) this.drawFxImage(g, 'enemy_defeat', c.x, c.y - c.size * 0.35, c.size * (0.9 + k * 0.6), 0, (1 - k / 0.6) * 0.9);
  }
  drawMonsterCorpse(g, c) {
    const F = corpseFrame(c.mon.acts, c.kind, c.t, this.cf);
    if (!F) return;
    const sp0 = animFrameSprite('manim', c.mon.type + '_' + F.act, F.f, c.wpp, this.s);
    if (!sp0) return;
    const P = this.pose;
    P.sx = 1; P.sy = 1; P.rot = 0; P.dx = 0; P.dy = 0; P.alpha = F.alpha; P.flash = 0; P.tint = null; P.tintA = 0; P.after = false;
    const y = c.y + (c.fall ? c.fall * Math.min(1, F.k * F.k * 1.3) : 0);
    this.drawPosed(g, this.lowFx ? sp0 : outlinedSprite(sp0), c.x, y, P, c.flip);
    if (c.kind === 'death' && c.t < 0.22 && !this.lowFx) this.drawFxImage(g, 'enemy_defeat', c.x, c.y - c.size * 0.35, c.size * (0.9 + c.t * 2), 0, (1 - c.t / 0.22) * 0.55);
  }
  /** 敵の画像（戦闘用 1 枚絵 bmon/bboss）。無ければ null。正式アニメーション（manim）は monsterSprite */
  enemySprite(e, vis) {
    if (!this.useArt) return null;
    const cat = e.boss ? 'bboss' : 'bmon';
    const id = e.boss ? e.bossId : e.type;
    return assetSpriteFit(cat, id, vis.size, this.s, 0, 1);
  }
  /**
   * 正式アニメーションの今のコマ（monsterAnimator が決めたもの）。大きさは種類ごとに一定（待機 1 コマ目の長辺 ＝ vis.size）。
   *   同じコマが続く間は前のスプライトをそのまま使う（毎フレームの検索・文字列を作らない）。
   *   シートがまだ読み込まれていなければ待機の 1 コマ目、それも無ければ null（1 枚絵で描く）
   */
  monsterSprite(e, vis) {
    const m = e.ma;
    if (!m || m.id !== e.id || !m.T) return null;
    const k = vis.size / m.spec.bodyPx;
    if (m.sp && m.sa === m.act && m.sf === m.f && m.sk === k && m.ss === this.s) return m.sp;
    let sp = animFrameSprite('manim', m.T.type + '_' + m.act, m.f, k, this.s);
    if (sp) { m.sa = m.act; m.sf = m.f; m.sk = k; m.ss = this.s; }
    else {
      sp = animFrameSprite('manim', m.T.type + '_idle', 0, k, this.s);
      m.sa = null;
      if (!sp) return null;
    }
    if (sp !== m.sp) { m.sp = sp; m.so = null; }
    return sp;
  }
  /** 素材の向き：左向きに描かれた素材は face を反転して扱う */
  enemyFlip(e) {
    const base = (e.boss ? BOSS_FACE[e.bossId] : ENEMY_FACE[e.type]) || 1;
    return (e.face || 1) * base < 0;
  }
  drawEnemy(g, b, e, sh) {
    if (e.giant && drawGiant(this, g, b, e)) return;
    if (e.eliteMon && drawElite(this, g, b, e)) return;
    const r = e.r;
    const jump = e.jump || 0;
    const vis = enemyVis(e);
    if (this.useArt && e.ma) {
      const msp = this.monsterSprite(e, vis);
      if (msp) { this.drawMonsterArt(g, b, e, msp, vis); return; }
    }
    const asp = this.enemySprite(e, vis);
    if (asp) { this.drawEnemyArt(g, b, e, asp, vis); return; }
    this.drawSprite(g, sh, e.x, e.y + r * 0.8, r / 14 * (jump ? Math.max(0.4, 1 - jump / 250) : 1), e.alpha);
    if (e.elite) this.drawSprite(g, this.glow('#ffcf3f', 40), e.x, e.y, r / 22 * (1 + Math.sin(this.time * 6) * 0.08), 0.8);
    if (e.boss) this.drawSprite(g, this.glow(e.bossDef.c2, 60), e.x, e.y - jump, r / 30, 0.55);
    const t = b.timeStop > 0 ? 0 : this.time;
    const frame = Math.floor((t * (e.boss ? 5 : 8) + e.phase) % 4);
    const flip = e.face < 0;
    let sp;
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
  /**
   * 正式アニメーションの敵：足元の影 → エリートのオーラ → 本体（コマ送り。変形しない）→ 状態表示。
   *   影・オーラ・HP バーの位置は種類ごとの大きさで決める（コマごとに揺れない）
   */
  drawMonsterArt(g, b, e, sp, vis) {
    const m = e.ma;
    const t = b.timeStop > 0 ? 0 : this.time;
    const footY = e.y + e.r * vis.foot;
    const P = monsterPose(e, t, vis, this.pose);
    const flip = this.mon.flipOf(e, m);
    const fly = vis.foot === 0;
    const H = vis.size * 0.86;
    const a = e.alpha === undefined ? 1 : e.alpha;
    const shw = vis.size * (fly ? 0.36 : 0.5);
    this.drawSprite(g, this.shadow(), e.x, fly ? e.y + e.r * 0.9 : footY - 1, shw / 20, (fly ? 0.55 : 0.85) * a);
    if (e.elite) {
      const pulse = 1 + Math.sin(this.time * 6) * 0.06;
      this.drawSprite(g, this.glow('#ffcf3f', 40), e.x, footY - H * 0.45, H / 60 * pulse, 0.55);
      g.strokeStyle = 'rgba(255,214,90,' + (0.55 + Math.sin(this.time * 6) * 0.2) + ')'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(e.x, footY - 1, shw * 0.6, shw * 0.2, 0, 0, TAU); g.stroke();
    }
    if (P.after && !this.lowFx) { // 突進の残像
      const dx = -(e.vx || (e.face || 1) * 60) * 0.05, dy = -(e.vy || 0) * 0.05;
      for (let i = 2; i >= 1; i--) {
        const a0 = P.alpha;
        P.alpha = a0 * 0.22 * (3 - i);
        this.drawPosed(g, sp, e.x + dx * i, footY + dy * i, P, flip, e.def.c1 || '#ffffff');
        P.alpha = a0;
      }
    }
    const osp = this.lowFx ? sp : (m.so || (m.so = outlinedSprite(sp)));
    this.drawPosed(g, osp, e.x, footY, P, flip);
    this.drawEnemyStatus(g, b, e, e.r, H, footY);
  }
  /** 提供素材の敵（1 枚絵）：足元の影 → オーラ → 本体（仮アニメーション）→ 状態表示 */
  drawEnemyArt(g, b, e, sp, vis) {
    const t = b.timeStop > 0 ? 0 : this.time;
    const footY = e.y + e.r * vis.foot;
    const P = enemyPose(e, t, vis, this.pose);
    const flip = this.enemyFlip(e);
    const fly = vis.foot === 0;
    // 足元の影（浮いている敵・跳躍中のボスは小さく薄く）
    const jump = e.jump || 0;
    const shw = sp.w * (fly ? 0.42 : 0.55) * (jump ? Math.max(0.35, 1 - jump / 250) : 1);
    this.drawSprite(g, this.shadow(), e.x, fly ? e.y + e.r * 0.9 : footY - 1, shw / 20, (fly ? 0.55 : 0.85) * (e.alpha === undefined ? 1 : e.alpha));
    if (e.elite) { // エリート：金色のオーラと足元の輪
      const pulse = 1 + Math.sin(this.time * 6) * 0.06;
      this.drawSprite(g, this.glow('#ffcf3f', 40), e.x, footY - sp.h * 0.45, sp.h / 60 * pulse, 0.55);
      g.strokeStyle = 'rgba(255,214,90,' + (0.55 + Math.sin(this.time * 6) * 0.2) + ')'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(e.x, footY - 1, shw * 0.6, shw * 0.2, 0, 0, TAU); g.stroke();
    }
    if (e.boss) { // ボス：属性色のオーラ（激昂中は赤く強く）
      const enr = e.phaseIdx > 0;
      this.drawSprite(g, this.glow(enr ? '#ff2a3a' : e.bossDef.c2, 60), e.x, footY - sp.h * 0.45 - jump, sp.h / 90 * (1 + Math.sin(this.time * 3) * 0.05), enr ? 0.6 : 0.4);
    }
    // 残像（突進中）
    if (P.after && !this.lowFx) {
      const dx = -(e.vx || (e.face || 1) * 60) * 0.05, dy = -(e.vy || 0) * 0.05;
      for (let i = 2; i >= 1; i--) {
        const a0 = P.alpha;
        P.alpha = a0 * 0.22 * (3 - i);
        this.drawPosed(g, sp, e.x + dx * i, footY + dy * i, P, flip, e.def.c1 || '#ffffff');
        P.alpha = a0;
      }
    }
    this.drawPosed(g, this.lowFx ? sp : outlinedSprite(sp), e.x, footY, P, flip);
    this.drawEnemyStatus(g, b, e, e.r, sp.h * P.sy, footY);
  }
  /**
   * 状態異常・HP バー。visH / footY を渡すと（素材の敵）頭上の位置に合わせる。
   *   通常の敵は削れたときだけ細いバー、エリートは金枠、宝ゴブリンは逃走までの残り時間。
   */
  drawEnemyStatus(g, b, e, r, visH, footY) {
    const top = visH ? footY - visH * 0.92 : e.y - r;
    const cy = visH ? footY - visH * 0.45 : e.y;
    if (e.frozenT > 0) { g.fillStyle = 'rgba(160,230,255,0.35)'; g.beginPath(); g.arc(e.x, cy, r * 1.05, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.stroke(); }
    else if (e.burnT > 0 && Math.floor(this.time * 10 + e.id) % 3 === 0) { g.fillStyle = 'rgba(255,120,40,0.85)'; g.beginPath(); g.arc(e.x + (Math.random() - 0.5) * r, cy - r * 0.5, 2.5, 0, TAU); g.fill(); }
    if (e.curseT > 0) { g.fillStyle = 'rgba(176,107,255,0.22)'; g.beginPath(); g.arc(e.x, cy, r * 0.9, 0, TAU); g.fill(); }
    if (e.stunT > 0) { g.fillStyle = '#ffe14d'; for (let i = 0; i < 3; i++) { const a = this.time * 6 + i * 2.1; g.beginPath(); g.arc(e.x + Math.cos(a) * r * 0.6, top - 4 + Math.sin(a) * 3, 2, 0, TAU); g.fill(); } }
    if (e.boss) return; // ボスの HP は画面上部の HUD
    const hr = Math.max(0, e.hp / e.maxHp);
    if (e.elite && hr < 1) {
      const w = Math.max(r * 2, 34), y = top - 8;
      g.fillStyle = 'rgba(20,12,0,0.75)'; g.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 6);
      g.fillStyle = '#ffcf3f'; g.fillRect(e.x - w / 2, y, w * hr, 4);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(e.x - w / 2, y, w * hr, 1);
    } else if (!e.elite && !e.def.treasure && hr < 1 && visH && !this.lowFx) {
      const w = Math.max(14, Math.min(40, visH * 0.5)), y = top - 4;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(e.x - w / 2, y, w, 3);
      g.fillStyle = hr < 0.35 ? '#ff5a4a' : '#ff9a5a'; g.fillRect(e.x - w / 2, y, w * hr, 2);
    }
    if (e.def.treasure) {
      const w = Math.max(r * 2, 30), y = top - 8;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(e.x - w / 2, y, w, 3);
      g.fillStyle = '#ffe14d'; g.fillRect(e.x - w / 2, y, w * Math.max(0, e.life / (e.def.life || 14)), 3);
    }
  }
  heroState() { return this.hero || (this.hero = { atkT: 0, combo: false, lastAtk: 0, ultT: 0, sumT: 0, allies: 0 }); }
  /** このキャラは正式アニメーション（スプライトシート）で描くか */
  formalHero(b) { return this.useArt && !!b.charDef && hasCharAnims(b.charDef.id) && !(typeof window !== 'undefined' && window.__noFormalAnim); }
  /**
   * 必殺技の動作中、本体をエフェクト（ブラックホールなど）の手前に描くか。
   * 「放つ」コマ（ultPeak）を持つ正式アニメーションのキャラだけ。大きな演出の下で必殺技の動作が隠れないようにする。
   * ultPeak のない既存のキャラ（リオ・ミナを含む）は今までどおり本体 → エフェクトの順。判定・ダメージは変えない
   */
  heroOverFx(b) {
    const a = this.animator.act;
    return this.animB === b && !!a && a.name === 'ult' && !!b.player && !b.player.dead
      && ultPeakFrame(b.charDef.id) !== null && this.formalHero(b);
  }
  /** 発動したばかりの必殺技の継続時間（エンジンの値を読むだけ） */
  ultDur(b) { const u = b.ultFx && b.ultFx[b.ultFx.length - 1]; return u && u.dur ? u.dur : 1.2; }
  /** 必殺技の発動（戦闘画面のイベントから呼ばれる） */
  onUlt() { this.heroState().ultT = 0.8; }
  /**
   * 戦闘イベントに合わせた画像エフェクト（見た目のみ）。battle 画面のイベント処理から呼ばれる。
   */
  onEvent(e, b) {
    if (!this.useArt || !b) return;
    const p = b.player;
    switch (e.type) {
      case 'levelup': this.addFxImg('level_up', 0, -44, 120, 0.9, 0, { follow: true, grow: 0.15 }); break;
      case 'ult': {
        // 正式アニメーションのキャラは、コマに描かれた溜めの光が隠れないようにオーラを足元側・薄めに
        const formal = this.formalHero(b);
        if (formal) this.animator.startUlt(this.ultDur(b), (a) => resolveCharAnim(b.charDef.id, a), ultPeakFrame(b.charDef.id));
        // 魔術師は杖を掲げたコマ（流星を呼ぶ瞬間）に、「放つ」コマが決まっているキャラ（charMotions の ultPeak）はそのコマに、
        // 必殺技の演出を出す（ultFxAtPeak が受け取る）。判定・ダメージはエンジンのまま
        const act = formal && this.animator.act && this.animator.act.name === 'ult' ? this.animator.act : null;
        const wait = !!act && (this.animator.profile === 'mage' || act.peakT !== undefined);
        const mage = wait && this.animator.profile === 'mage';
        if (wait) this.pendingUltFx = [];
        this.addFxImg(b.charDef.rarity === 'EX' || b.charDef.rarity === 'GR' ? 'transcend_awaken' : 'awaken_aura', 0, -40, 150, 0.9, 0, formal ? { follow: true, under: true, alpha: 0.5 } : { follow: true });
        // 必殺技ごとの提供エフェクト。大きさは実際の範囲（基準半径 × 範囲倍率）に合わせる
        const area = (b.st && b.st.area) || 1;
        for (const [name, r, mul, life, pos, spin] of ultFxFor(b.charDef)) {
          const size = r * area * mul;
          // 大きいものほど薄く（キャラ・敵・予兆が隠れないように）
          const alpha = pos === 'under' ? 0.9 : size > 260 ? 0.55 : size > 160 ? 0.72 : 0.9;
          // 正式アニメーションのキャラは、本人の周りの演出（self）を足元側に描き、コマに描かれた斬撃・魔力が隠れないようにする
          const under = pos === 'under' || (formal && pos === 'self');
          // 魔術師は掲げた杖の上から降るように、頭上の演出を少し高く（杖・帽子に重ならないように）
          const ay = pos === 'above' ? -70 - size * 0.25 - (mage ? 36 : 0) : pos === 'under' ? 0 : -24;
          const args = [name, 0, ay, size, life, 0, { follow: true, under, grow: 0.15, spin: spin || 0, alpha: formal && pos === 'self' ? alpha * 0.85 : alpha }];
          if (wait) this.pendingUltFx.push(args); else this.addFxImg(...args);
        }
        break;
      }
      case 'evolution': this.addFxImg('transcend_awaken', 0, -40, 160, 1.2, 0, { follow: true }); break;
      case 'revive': this.addFxImg('revive', 0, -40, 140, 1.2, 0, { follow: true }); break;
      case 'magnet': this.addFxImg('xp_gain', 0, -30, 110, 1.0, 0, { follow: true }); break;
      case 'chest': this.addFxImg('item_drop', 0, -30, 90, 0.8, 0, { follow: true }); break;
      case 'sfx': if (e.name === 'heal') this.addFxImg('heal', 0, -36, 80, 0.7, 0, { follow: true }); break;
      case 'bossSpawn': {
        for (const en of b.enemies) {
          // 強敵モンスターは属性ごとの出現演出（eliteRender の drawEliteIntro）を使う。共通の魔法陣と次元の裂け目は重ねない
          if (!en.boss || en.dead || !(en.enter > 0) || en.eliteMon) continue;
          const vis = enemyVis(en);
          this.addFxImg('summon_circle', en.x, en.y + en.r * vis.foot - vis.size * 0.12, vis.size * 1.5, 1.6, 0, { grow: 0.05, under: true });
          this.addFxImg('boss_circle', en.x, en.y + en.r * vis.foot, vis.size * 1.25, 2.4, 0, { grow: 0, under: true, cat: 'prop', alpha: 0.85 });
          this.addFxImg('dimension_rift', en.x, en.y + en.r * vis.foot - vis.size * 0.5, vis.size * 1.2, 1.2, 0, { grow: 0.2 });
        }
        break;
      }
      default: break;
    }
    void p;
  }
  /** 一時的な画像エフェクトを追加（follow＝プレイヤーに追従、under＝キャラより下に描く） */
  addFxImg(name, x, y, size, life, rot = 0, o = {}) {
    // 同時に出す画像エフェクトの上限（低画質・エフェクト少では 16）
    if (!this.useArt || this.fxImgs.length >= (this.lowFx ? 16 : 48)) return;
    this.fxImgs.push({ name, cat: o.cat || 'fx', x, y, size, life, t: 0, rot, grow: o.grow === undefined ? 0.25 : o.grow, follow: !!o.follow, under: !!o.under, spin: o.spin || 0, alpha: o.alpha === undefined ? 1 : o.alpha });
  }
  drawFxImgs(g, b, under) {
    const dt = this.lastDt || 0.016;
    const p = b.player;
    for (let i = this.fxImgs.length - 1; i >= 0; i--) {
      const f = this.fxImgs[i];
      if (f.under !== under) continue;
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { this.fxImgs.splice(i, 1); continue; }
      const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      const x = f.follow ? p.x + f.x : f.x, y = f.follow ? p.y + f.y : f.y;
      this.drawFxImage(g, f.name, x, y, f.size * (1 + f.grow * k), f.rot + f.spin * f.t, a * f.alpha, 1, 0.5, f.cat);
    }
  }
  /** 主人公の状態からアニメーション・フレーム・進み具合（0..1）を決める（見た目のみ。判定は変えない） */
  heroAnim(b, dt) {
    const p = b.player, H = this.heroState();
    if (p.atkAnim > H.lastAtk + 0.01) { H.atkT = 0.26; H.combo = !H.combo; }
    H.lastAtk = p.atkAnim;
    H.atkT = Math.max(0, H.atkT - dt); H.ultT = Math.max(0, H.ultT - dt); H.sumT = Math.max(0, H.sumT - dt);
    if (b.allies.length > H.allies) H.sumT = 0.45;
    H.allies = b.allies.length;
    if (p.dead) return ['death', Math.min(2, Math.floor(p.deadT / 0.25)), Math.min(1, p.deadT / 1.6)];
    if (b.phase === 'clearing' || (b.over && b.result && b.result.cleared)) return ['victory', Math.floor(this.time * 3) % 3, 0];
    if (H.ultT > 0) return ['ult', H.ultT > 0.5 ? 0 : (Math.floor(this.time * 8) % 2) + 1, 1 - H.ultT / 0.8];
    if (p.hurtT > 0) return ['hurt', p.hurtT > 0.12 ? 0 : 1, 1 - p.hurtT / 0.25];
    if (p.dashT > 0) return ['dash', p.dashT > 0.08 ? 0 : 1, 1 - p.dashT / 0.17];
    if (H.atkT > 0) return [H.combo ? 'combo' : 'attack', Math.min(2, Math.floor((1 - H.atkT / 0.26) * 3)), 1 - H.atkT / 0.26];
    if (H.sumT > 0) return ['summon', Math.min(2, Math.floor((1 - H.sumT / 0.45) * 3)), 1 - H.sumT / 0.45];
    if (p.moving) return ['run', Math.floor(p.moveT * 11) % 6, 0];
    return ['idle', Math.floor(this.time * 3) % 4, 0];
  }
  drawPlayer(g, b) {
    const p = b.player, def = b.charDef;
    const dt = this.lastDt || 0.016;
    if (this.animB !== b) {
      this.animB = b; this.animator.reset(); this.animator.setProfile(motionProfileFor(def));
      this.sigSeen = { shot: 0, castPeak: 0, ultPeak: 0 }; this.pendingUltFx = null;
    }
    // 正式アニメーション（スプライトシート）：経過時間・進んだ距離でコマを決める。武器（剣・杖）はコマに描かれているので重ねない
    this.formalNow = false; this.mageNow = false; this.staff = null;
    if (this.formalHero(b)) {
      const info = charAnimInfo(def.id);
      const A = this.animator.update(b, dt, (a) => resolveCharAnim(def.id, a));
      const fsp = animFrameSprite('banim', def.id + '_' + A.sheet, A.frame, HERO_VIS_H / info.bh, this.s);
      const flip = A.face * charSheetFace(def.id, A.sheet) < 0; // 動作ごとに素材の向きが違うことがある
      if (this.animator.profile === 'mage') this.mageFx(b, def, info, A, flip, !!fsp);
      else this.ultFxAtPeak();
      if (fsp) { this.formalNow = true; this.drawPlayerArt(g, b, [fsp, 'banim/' + def.id + '_' + A.sheet + '#' + A.frame, true], A.anim, A.k, flip); return; }
      // シートが読み込めていない（通信エラーなど）ときは、下の 1 枚絵＋仮アニメーションに戻る
    }
    const [anim, frame, k] = this.heroAnim(b, dt);
    const flip = p.face < 0;
    // 提供素材（戦闘用 1 枚絵）。武器は画像に描かれているので重ねて描かない
    const asset = this.useArt ? heroAssetSprite(def.id, anim, frame, HERO_VIS_H, this.s, this.time) : null;
    if (asset) { this.drawPlayerArt(g, b, asset, anim, k, flip); return; }
    const L = def.look;
    const wid = b.visualWeaponId || null;
    const heroSp = () => heroSprite(def, anim, frame, wid);
    if (p.dead) {
      const t = Math.min(1, p.deadT / 1.6);
      this.drawHero(g, heroSp(), p.x, p.y, flip, HERO_SCALE, 1 - t * t);
      return;
    }
    this.drawSprite(g, this.shadow(), p.x, p.y + 1, 0.9 * heroBox(def).w / 96);
    if (L.aura || p.buffs.berserk) {
      const col = p.buffs.berserk ? '#ff2a2a' : L.aura;
      this.drawSprite(g, this.glow(col, 44), p.x, p.y - 24, 1 + Math.sin(this.time * 4) * 0.06, p.buffs.berserk ? 0.45 : 0.3);
    }
    let sp = heroSp();
    const blink = p.iframes > 0 && p.iframes < 5 && Math.floor(this.time * 20) % 2 === 0 && b.phase === 'play';
    if (p.hurtT > 0) sp = flashOf(heroSpriteKey(def, anim, frame, wid), sp);
    this.drawHero(g, sp, p.x, p.y, flip, HERO_SCALE, blink ? 0.45 : 1);
    this.drawPlayerBuffs(g, p, 22, false);
    this.drawPlayerHp(g, p);
  }
  /**
   * 魔術師（ミナ）の正式アニメーションに合わせた演出（見た目のみ。判定・威力・タイミングは変えない）
   *   杖先 … いま表示しているコマの「杖の炎」の位置（animHotspot）。魔弾はここから飛び出すように描く（drawProjs）
   *   発射 … 杖先に小さな炎の光／詠唱で杖を掲げた瞬間 … 杖先の光と足元の魔法陣
   *   必殺技で杖を掲げた瞬間 … 杖先の閃光・足元の魔法陣・流星群の演出（発動時から待たせておいたもの）
   */
  mageFx(b, def, info, A, flip, drawn) {
    let tip = null;
    if (drawn) {
      const hs = animHotspot('banim', def.id + '_' + A.sheet, A.frame);
      if (hs) { const wpp = HERO_VIS_H / info.bh; tip = { dx: (hs.x - info.ax) * wpp * (flip ? -1 : 1), dy: (hs.y - info.ay) * wpp }; }
    }
    // 倒れている間は弾が止まる（エンジンの仕様）ので、杖先へ寄せない（地面の杖が燃えて見えないように）
    this.staff = b.player.dead ? null : tip; this.mageNow = drawn;
    const S = this.animator.sig, seen = this.sigSeen;
    const t = tip || { dx: 0, dy: -HERO_VIS_H * 0.6 };
    const w0 = b.weapons && b.weapons[0];
    const col = (w0 && w0.color) || '#ff9a5a';
    if (S.shot !== seen.shot) {
      seen.shot = S.shot;
      if (drawn) this.addFxImg(fxFor('burst', col, 'fire_burst'), t.dx, t.dy, 26, 0.18, 0, { follow: true, grow: 0.6, alpha: 0.9 });
    }
    if (S.castPeak !== seen.castPeak) {
      seen.castPeak = S.castPeak;
      const cw = this.animator.castW, cc = (cw && cw.color) || col;
      if (drawn) {
        this.addFxImg(fxFor('ball', cc, 'light_ball'), t.dx, t.dy, 30, 0.35, 0, { follow: true, grow: 0.5, alpha: 0.95 });
        this.addFxImg('summon_circle', 0, 0, 70, 0.6, 0, { follow: true, under: true, grow: 0.1, alpha: 0.55 });
      }
    }
    if (S.ultPeak !== seen.ultPeak) {
      seen.ultPeak = S.ultPeak;
      if (drawn) {
        this.addFxImg(fxFor('burst', col, 'fire_burst'), t.dx, t.dy, 44, 0.35, 0, { follow: true, grow: 0.7 });
        this.addFxImg('summon_circle', 0, 0, 96, 1.5, 0, { follow: true, under: true, grow: 0.05, spin: 0.6, alpha: 0.7 });
      }
      for (const f of this.pendingUltFx || []) this.addFxImg(...f);
      this.pendingUltFx = null;
    }
    // 掲げる前に必殺技が終わった・中断された（移動など）ときも、待たせた演出は出す
    if (this.pendingUltFx && !(this.animator.act && this.animator.act.name === 'ult')) {
      for (const f of this.pendingUltFx) this.addFxImg(...f);
      this.pendingUltFx = null;
    }
  }
  /**
   * 「放つ」コマが決まっているキャラ（js/data/charMotions.js の ultPeak）：必殺技でそのコマに入った瞬間に、
   *   発動時から待たせておいた必殺技の提供エフェクトを出す（見た目のみ）。放つ前に必殺技の動作が終わったときもすぐ出す
   */
  ultFxAtPeak() {
    const S = this.animator.sig, seen = this.sigSeen;
    if (S.castPeak !== seen.castPeak) seen.castPeak = S.castPeak;
    if (S.shot !== seen.shot) seen.shot = S.shot;
    if (S.ultPeak !== seen.ultPeak) {
      seen.ultPeak = S.ultPeak;
      for (const f of this.pendingUltFx || []) this.addFxImg(...f);
      this.pendingUltFx = null;
    }
    if (this.pendingUltFx && !(this.animator.act && this.animator.act.name === 'ult')) {
      for (const f of this.pendingUltFx) this.addFxImg(...f);
      this.pendingUltFx = null;
    }
  }
  /** 提供素材の主人公：影 → オーラ → 残像 → 本体（仮アニメーション）→ バフ → HP */
  drawPlayerArt(g, b, asset, anim, k, flip) {
    const p = b.player, def = b.charDef, L = def.look;
    const [sp, , formal] = asset;
    const P = heroPose(anim, k, this.time, formal, this.pose);
    // 正式アニメーションのコマは余白を詰めてあり大きさがコマごとに違うので、身長・影はキャラ共通の値を使う
    const bodyH = formal ? HERO_VIS_H : sp.h;
    if (anim !== 'death') this.drawSprite(g, this.shadow(), p.x, p.y - 1, (formal ? HERO_VIS_H * 0.5 : sp.w * 0.5) / 20, 0.9);
    if ((L.aura || p.buffs.berserk) && anim !== 'death') {
      const col = p.buffs.berserk ? '#ff2a2a' : L.aura;
      this.drawSprite(g, this.glow(col, 44), p.x, p.y - bodyH * 0.45, 1.1 + Math.sin(this.time * 4) * 0.06, p.buffs.berserk ? 0.45 : 0.28);
    }
    // 回避の残像（直近の位置をシルエットで）
    const T = this.trail;
    if (P.after && b.phase === 'play') {
      if (!T.length || Math.hypot(T[T.length - 1].x - p.x, T[T.length - 1].y - p.y) > 6) T.push({ x: p.x, y: p.y, t: 0, flip });
      if (T.length === 1 && !this.lowFx) this.addFxImg('dodge_afterimage', p.x, p.y - bodyH * 0.4, bodyH * 1.1, 0.3, flip ? Math.PI : 0);
    }
    for (let i = T.length - 1; i >= 0; i--) { T[i].t += this.lastDt || 0.016; if (T[i].t > 0.22) T.splice(i, 1); }
    if (T.length && !this.lowFx) {
      const base = basePose(), col = L.aura || def.color || '#9fd8ff';
      for (const q of T) { base.alpha = 0.4 * (1 - q.t / 0.22); this.drawPosed(g, sp, q.x, q.y, base, q.flip, col); }
    }
    // 無敵時間の点滅（正式アニメーションの回避・ダッシュ・必殺技は、動作そのものが無敵の合図なので点滅させない）
    const blink = p.iframes > 0 && p.iframes < 5 && Math.floor(this.time * 20) % 2 === 0 && b.phase === 'play' && anim !== 'death'
      && !(formal && (anim === 'dash' || anim === 'dodge' || anim === 'ult'));
    if (blink) P.alpha *= 0.45;
    this.drawPosed(g, outlinedSprite(sp), p.x, p.y, P, flip);
    if (anim === 'death') return;
    this.drawPlayerBuffs(g, p, bodyH * 0.45, true);
    this.drawPlayerHp(g, p);
  }
  /** バリア・無敵・狂戦士化（素材があれば画像で） */
  drawPlayerBuffs(g, p, cy, art) {
    if (p.shield) {
      if (!(art && this.drawFxImage(g, 'shield', p.x, p.y - cy, 84, 0, 0.32 + Math.sin(this.time * 5) * 0.08))) {
        g.strokeStyle = 'rgba(255,243,176,' + (0.5 + Math.sin(this.time * 5) * 0.2) + ')'; g.lineWidth = 2;
        g.beginPath(); g.arc(p.x, p.y - cy, 30, 0, TAU); g.stroke();
      }
    }
    if (p.buffs.invuln) {
      if (!(art && this.drawFxImage(g, 'invincible_shield', p.x, p.y - cy, 96 + Math.sin(this.time * 8) * 3, 0, 0.45))) {
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y - cy, 34 + Math.sin(this.time * 8) * 2, 0, TAU); g.stroke();
      }
    }
    if (art && p.buffs.berserk && !this.lowFx) this.drawFxImage(g, 'attack_buff', p.x, p.y - cy * 1.9, 30, 0, 0.75 + Math.sin(this.time * 6) * 0.2);
  }
  /** 足元の HP バー（縁取り付き） */
  drawPlayerHp(g, p) {
    const w = 38, hr = Math.max(0, p.hp / p.maxHp), y = p.y + 7;
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(p.x - w / 2 - 1, y - 1, w + 2, 6);
    g.fillStyle = 'rgba(60,20,20,0.9)'; g.fillRect(p.x - w / 2, y, w, 4);
    g.fillStyle = hr < 0.3 ? '#ff3b3b' : hr < 0.6 ? '#ffd23f' : '#5aff8a'; g.fillRect(p.x - w / 2, y, w * hr, 4);
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(p.x - w / 2, y, w * hr, 1);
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
        if (this.useArt && this.drawFxImage(g, 'light_ball', o.x, o.y, r * 2.6, this.time * 3, 1)) continue;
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
      // 魔術師の魔弾が敵に当たって消える瞬間：着弾の小さな炎（爆発する進化魔弾はエンジンの爆発があるので重ねない）
      if (pr.dead && this.mageNow && pr.sprite === 'orb' && !pr.onHit && pr.t < pr.life - 0.02 && this.boltBurst.get(pr) !== b.t && this.inView(pr.x, pr.y, 40)) {
        this.boltBurst.set(pr, b.t);
        this.addFxImg(fxFor('burst', pr.color, 'fire_burst'), pr.x, pr.y, Math.max(20, pr.r * 3.6), 0.22, 0, { grow: 0.5, alpha: 0.9 });
      }
      if (pr.dead || !this.inView(pr.x, pr.y, 80)) continue;
      switch (pr.kind) {
        case 'falling': {
          const k = Math.min(1, pr.t / pr.delay);
          g.strokeStyle = rgba(pr.color, 0.5 + k * 0.5); g.lineWidth = 2;
          g.fillStyle = rgba(pr.color, 0.12 + k * 0.15);
          g.beginPath(); g.arc(pr.x, pr.y, pr.r * (0.3 + 0.7 * k), 0, TAU); g.fill(); g.stroke();
          const fy = pr.y - (1 - k) * 340, fx = pr.x + (1 - k) * 120;
          const R = pr.sprite === 'star' ? 12 : pr.evo ? 26 : 16;
          if (this.useArt) { // 隕石・星の画像（落下方向へ向ける）
            // 星 → 光球、氷柱（吹雪）→ 氷の槍を下向きに、それ以外 → 隕石
            const nm = pr.sprite === 'star' ? 'light_ball' : pr.sprite === 'icicle' ? 'ice_spear' : 'meteor';
            if (this.drawFxImage(g, nm, fx, fy, R * (nm === 'meteor' ? 4.2 : nm === 'ice_spear' ? 3.6 : 3.2), this.dirRot(nm, Math.atan2(340, -120)), 1)) break;
          }
          this.drawSprite(g, this.glow(pr.color, 40), fx, fy, R / 18, 0.9);
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(fx, fy, R * 0.45, 0, TAU); g.fill();
          g.strokeStyle = rgba(pr.color, 0.6); g.lineWidth = R * 0.5; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 50, fy - 140); g.stroke();
          break;
        }
        case 'gorb': {
          const pulse = 1 + Math.sin(this.time * 8) * 0.08;
          if (this.useArt && this.fxSprite('black_hole', pr.r * 2.6)) {
            this.drawFxBox(g, 'gravity_field', pr.x, pr.y, pr.pull * 2, pr.pull * 1.1, 0, 0.45);
            this.drawFxImage(g, 'black_hole', pr.x, pr.y, pr.r * 2.6 * pulse, this.time * 2, 1);
            break;
          }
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
          // 魔術師の魔弾：出た直後は杖先から飛び出すように描く（0.12 秒で本来の位置へ。判定の位置は変えない）
          let ox = 0, oy = 0;
          if (this.staff && pr.sprite === 'orb' && pr.t < 0.12) { const k = 1 - pr.t / 0.12; ox = this.staff.dx * k; oy = (this.staff.dy + 14) * k; }
          if (ox || oy) { g.save(); g.translate(ox, oy); }
          const done = this.useArt && this.drawProjArt(g, pr);
          if (ox || oy) g.restore();
          if (done) break;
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
  /** 弾の画像（属性の魔力弾・氷槍・怨霊・剣閃）。大きさは弾の判定半径から。描けたら true */
  drawProjArt(g, pr) {
    const ang = Math.atan2(pr.vy || 0, pr.vx || 1);
    switch (pr.sprite) {
      case 'orb': { const nm = fxFor('ball', pr.color, 'light_ball'); return this.drawFxImage(g, nm, pr.x, pr.y, pr.r * 4.4, this.dirRot(nm, ang), 1); }
      case 'icelance': return this.drawFxImage(g, 'ice_spear', pr.x, pr.y, pr.r * 5.2, this.dirRot('ice_spear', ang), 1);
      case 'skull': { const nm = fxFor('ball', pr.color, 'dark_ball'); return this.drawFxImage(g, nm, pr.x, pr.y, pr.r * 3.6, this.dirRot(nm, ang), 1); }
      case 'swordwave': return this.drawFxImage(g, 'vacuum_slash', pr.x, pr.y, pr.r * 2.6, this.dirRot('vacuum_slash', pr.ang !== undefined ? pr.ang : ang), 0.95);
      default: return false;
    }
  }
  drawEnemyBullets(g, b) {
    for (const bl of b.ebullets) {
      if (!this.inView(bl.x, bl.y)) continue;
      if (bl.path || bl.owner) { drawGiantBullet(this, g, bl); continue; }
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
          // 画像：斬撃の三日月を範囲（半径 f.r・角度 f.arc）の中に収めて振り抜く
          if (this.useArt) {
            const wt = f.lv !== undefined ? this.weaponLook(b) : null;
            let name = f.evo ? 'giant_slash' : wt && WEAPON_TYPE_FX[wt] && /slash/.test(WEAPON_TYPE_FX[wt]) ? WEAPON_TYPE_FX[wt] : fxFor('slash', f.color, 'slash');
            if (f.lv === undefined && elemOfColor(f.color) === 'dark') name = 'dark_slash';
            const sweep = Math.min(1, k * 4);
            const dir = f.flip ? -1 : 1;
            const rot = f.ang + (sweep - 0.5) * f.arc * 0.35 * dir;
            const R = f.r * (0.85 + 0.15 * Math.min(1, k * 3));
            // 正式アニメーションのキャラは剣を振るコマが体の前に描かれているので、三日月を少し外側に置いて体と重ねない（範囲の内側に収まる）
            const off = this.formalNow && f.lv !== undefined ? 0.55 : 0.45;
            const cx = f.x + Math.cos(rot) * R * off, cy = f.y + Math.sin(rot) * R * off;
            const rank = f.lv !== undefined ? this.wRank : 4;
            if (rank >= 3 || f.evo) this.drawSprite(g, this.glow(f.color, 40), cx, cy, R / 40 * (0.6 + rank * 0.05), a * 0.35);
            g.save(); g.translate(cx, cy); g.rotate(rot); if (f.flip) g.scale(1, -1);
            const bw = R * (off > 0.45 ? 0.95 : 1.1);
            const ok = this.drawFxBox(g, name, 0, 0, bw, bw * Math.min(1.4, 2 * Math.sin(Math.min(Math.PI / 2, f.arc / 2)) + 0.2), 0, a);
            g.restore();
            if (ok) break;
          }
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
          if (this.useArt && this.drawFxBox(g, elemOfColor(f.color) === 'thunder' ? 'lightning_spear' : 'thrust', f.x, f.y, f.len * Math.min(1, k * 5), f.w * 1.8, f.ang, a, 0)) break;
          g.save(); g.translate(f.x, f.y); g.rotate(f.ang); g.globalAlpha = a;
          const L = f.len * Math.min(1, k * 5);
          const gr = g.createLinearGradient(0, 0, L, 0);
          gr.addColorStop(0, rgba(f.color, 0)); gr.addColorStop(0.6, rgba(f.color, 0.6)); gr.addColorStop(1, '#ffffff');
          g.fillStyle = gr; g.beginPath(); g.moveTo(0, -f.w / 2); g.lineTo(L, 0); g.lineTo(0, f.w / 2); g.closePath(); g.fill();
          g.restore(); g.globalAlpha = 1;
          break;
        }
        case 'bolt': {
          if (this.useArt) {
            const H = 190 * Math.sqrt(f.w || 1);
            if (this.drawFxBox(g, 'lightning', f.x, f.y - H * 0.45, H * 0.5, H, 0, a)) { this.drawSprite(g, this.glow(f.color, 40), f.x, f.y, 1.1 * (f.w || 1), a * 0.8); break; }
          }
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
          if (this.useArt) { // 爆発の画像（大きさは爆発の範囲）＋範囲の縁
            const name = f.art || (f.color === '#ffcf3f' ? 'holy_burst' : fxFor('burst', f.color, 'impact'));
            if (this.drawFxImage(g, name, f.x, f.y - R * 0.15, R * 2.3, 0, a)) {
              g.strokeStyle = rgba('#ffffff', a * 0.45); g.lineWidth = 1.5; g.beginPath(); g.arc(f.x, f.y, R, 0, TAU); g.stroke();
              break;
            }
          }
          this.drawSprite(g, this.glow(f.color, 60), f.x, f.y, R / 50, a);
          g.strokeStyle = rgba('#ffffff', a * 0.8); g.lineWidth = 3 * a + 1;
          g.beginPath(); g.arc(f.x, f.y, R, 0, TAU); g.stroke();
          break;
        }
        case 'starburst': {
          if (this.useArt && this.drawFxImage(g, f.r > 90 ? 'supernova' : 'holy_burst', f.x, f.y, f.r * 2.2 * (0.7 + k * 0.4), k * 1.2, a)) break;
          g.save(); g.translate(f.x, f.y); g.rotate(k * 2); g.globalAlpha = a;
          this.drawSprite(g, this.glow(f.color, 50), 0, 0, f.r / 40);
          g.fillStyle = '#ffffff'; g.beginPath();
          const R = f.r * (0.6 + k * 0.6);
          for (let i = 0; i < 16; i++) { const rr = i % 2 ? R * 0.25 : R; const an = i * Math.PI / 8; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
          g.closePath(); g.fill(); g.restore(); g.globalAlpha = 1;
          break;
        }
        case 'ring': {
          if (f.art && this.useArt && this.fxSprite(f.art, 80)) { // 輪の範囲（r0〜r1）に沿って画像を並べる（根の輪など）
            const mid = (f.r0 + f.r1) / 2, n = Math.max(8, Math.round(TAU * mid / 85)), sz = Math.min(110, f.r1 - f.r0) * (0.8 + 0.3 * Math.min(1, k * 3));
            for (let i = 0; i < n; i++) { const an = (i / n) * TAU; this.drawFxImage(g, f.art, f.x + Math.cos(an) * mid, f.y + Math.sin(an) * mid - sz * 0.2, sz, 0, a); }
            g.strokeStyle = rgba(f.color, a * 0.6); g.lineWidth = 2;
            g.beginPath(); g.arc(f.x, f.y, f.r0, 0, TAU); g.stroke(); g.beginPath(); g.arc(f.x, f.y, f.r1, 0, TAU); g.stroke();
            break;
          }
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
          if (f.art && this.useArt && this.fxSprite(f.art, 80)) { // 線の範囲に沿って画像を並べる（地を這う根など）
            const step = f.w * 1.2, n = Math.ceil(f.len / step), cs = Math.cos(f.ang), sn = Math.sin(f.ang);
            const sz = f.w * 1.5 * (0.8 + 0.3 * Math.min(1, k * 3));
            for (let i = 0; i < n; i++) { const d = (i + 0.5) * step; this.drawFxImage(g, f.art, f.x + cs * d, f.y + sn * d - sz * 0.2, sz, 0, a); }
            break;
          }
          g.save(); g.translate(f.x, f.y); g.rotate(f.ang);
          g.fillStyle = rgba(f.color, a * 0.7); g.fillRect(0, -f.w / 2 * (1 + k), f.len, f.w * (1 + k));
          g.fillStyle = rgba('#ffffff', a * 0.6); g.fillRect(0, -f.w / 6, f.len, f.w / 3);
          g.restore();
          break;
        }
        case 'cone': {
          if (this.useArt && this.drawFxBox(g, (f.art && this.fxSprite(f.art, 80)) ? f.art : fxFor('cone', f.color, 'windstorm'), f.x, f.y, f.r, 2 * f.r * Math.sin(Math.min(Math.PI / 2, f.half)) * 1.05, f.ang, a, 0)) break;
          g.save(); g.translate(f.x, f.y); g.rotate(f.ang);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, f.r);
          gr.addColorStop(0, rgba('#ffffff', a * 0.8)); gr.addColorStop(0.5, rgba(f.color, a * 0.6)); gr.addColorStop(1, rgba(f.color, 0));
          g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, f.r, -f.half, f.half); g.closePath(); g.fill();
          g.restore();
          break;
        }
        case 'pillar': {
          if (this.useArt) {
            const H = Math.max(160, f.r * 4), W = f.r * 2.2 * (1 - k * 0.3);
            if (this.drawFxBox(g, fxFor('pillar', f.color, 'light_pillar'), f.x, f.y + f.r * 0.3 - H / 2, W, H, 0, a)) { this.drawSprite(g, this.glow(f.color, 60), f.x, f.y, f.r / 40, a * 0.6); break; }
          }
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
          if (this.useArt) {
            const R = f.r * Math.min(1, k * 6) * (k > 0.9 ? (1 - k) * 10 : 1);
            if (this.drawFxBox(g, 'summon_circle', f.x, f.y, R * 2.2, R * 1.1, 0, 0.9)) break;
          }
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
          if (this.useArt && this.drawFxImage(g, 'black_hole', f.x, f.y, R * 2.2, this.time * 1.5, 0.95)) break;
          this.drawSprite(g, this.glow('#7a2aff', 80), f.x, f.y, R / 50, 0.8);
          g.save(); g.translate(f.x, f.y);
          for (let i = 0; i < 3; i++) { g.rotate(this.time * (1.5 + i)); g.strokeStyle = rgba(i ? '#b06bff' : '#ffffff', 0.6); g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, R * (0.6 - i * 0.1), R * 0.22, 0, 0, TAU); g.stroke(); }
          g.restore();
          g.fillStyle = '#000000'; g.beginPath(); g.arc(f.x, f.y, R * 0.22, 0, TAU); g.fill();
          g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke();
          break;
        }
        case 'bossDeath': {
          if (this.useArt && k < 0.85) this.drawFxImage(g, 'boss_defeat', f.x, f.y - f.r * 0.6, f.r * 3 * (0.8 + k * 1.2), 0, Math.min(1, (0.85 - k) * 3));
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
      if (q.kind === 'ghost') {
        if (this.formalNow) continue; // 正式アニメーションでは回避の残像（シルエット）で表すので、緑の玉は重ねない
        g.fillStyle = rgba(q.color, a * 0.35); g.beginPath(); g.arc(q.x, q.y, q.size * 1.6, 0, TAU); g.fill(); continue; }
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
    const sparks = this.useArt && !this.lowFx;
    for (const q of b.texts) {
      const k = q.t / q.life;
      if (sparks && q.val !== null && q.val !== undefined && q.t < 0.12) { // 命中の火花
        const nm = q.tier >= 2 ? 'heavy_hit' : q.tier === 1 ? 'critical_hit' : 'hit';
        this.drawFxImage(g, nm, q.x, q.y + 16 + q.t * 70, 22 + q.tier * 12, 0, 1 - q.t / 0.12);
      }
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
