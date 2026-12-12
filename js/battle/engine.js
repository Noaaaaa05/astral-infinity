// =============================================================
// 戦闘エンジン（DOM 非依存・ヘッドレス実行可能）
//   - 固定タイムステップで update(dt) を呼ぶ
//   - 数値は「戦闘スケール」で浮動小数化：
//       与ダメージ系（攻撃力・敵HP）は 10^Sd、被ダメージ系（HP・敵攻撃）は 10^Sh で割った値を使う。
//       これにより JS の数値上限を超えるインフレ下でも戦闘内は高速な number 演算で済む。
//   - 描画・UI は events キューと公開状態を読むだけ
// =============================================================
import { Grid } from './spatial.js';
import { makeRng } from '../core/rng.js';
import { BigNum } from '../core/bignum.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { stageScale } from '../data/stages.js';
import { elementMul, ELEMENTS } from '../data/elements.js';
import { WEAPONS, EVOLUTIONS, PASSIVES, weaponParams } from '../data/battleSkills.js';
import { updateEnemy } from './enemyAI.js';
import { createBossEntity, updateBoss } from './bossAI.js';
import { isGiant, GIANT_HIT_CAP, createGiantEntity, updateGiant, giantOnHit, giantOnDeath, startGiantWarning, updateGiantWorld, pathPos, applyPlayerStatus as applyGiantStatus } from './giantAI.js';
import { isEliteMonster, createEliteEntity, updateElite, eliteOnHit, eliteOnDeath, startEliteWarning, updateEliteWorld } from './eliteAI.js';
import { BEHAVIORS } from './weapons.js';
import { startUlt, updateUlts } from './ultimates.js';
import { rollChoices, applyChoice, openChest } from './upgrades.js';

export const XP_NEED = (L) => Math.round(5 + 6 * (L - 1) + 0.3 * (L - 1) * (L - 1));
const BASE_MOVE = 150;
const BASE_MAGNET = 75;
const CRIT_TIER_MUL = [1, 1, 2.5, 6, 20];

let BID = 0;

export class Battle {
  /**
   * @param {object} o
   * @param {object} o.stage   ステージ定義
   * @param {object} o.stats   systems/stats.js computeStats() の結果
   * @param {object} o.charDef キャラ定義
   */
  constructor(o) {
    this.stage = o.stage;
    this.charDef = o.charDef;
    this.base = o.stats;
    this.rng = makeRng(o.seed || (Date.now() >>> 0));
    this.headless = !!o.headless;
    this.evolutionUnlocked = !!o.evolutionUnlocked;
    this.maxEnemies = o.maxEnemies || 260;
    this.fxScale = o.effects === undefined ? 1 : o.effects;
    this.battleId = o.battleId || ('b' + Date.now().toString(36) + (++BID));

    // ---- スケール計算 ----
    const n = this.stage.hidden ? 10 : this.stage.num;
    this.stageN = n;
    const sc = stageScale(n);
    const atkB = BigNum.from(o.stats.atk), hpB = BigNum.from(o.stats.hp);
    const enemyHpRef = sc.hp.mul(30);
    this.Sd = Math.max(0, Math.floor(Math.max(atkB.log10(), enemyHpRef.log10())) - 5);
    const enemyAtkRef = sc.atk.mul(10);
    this.Sh = Math.max(0, Math.floor(Math.max(hpB.log10(), enemyAtkRef.log10())) - 5);
    this.atkF = atkB.toScaled(this.Sd);
    this.hpF = hpB.toScaled(this.Sh);
    this.defF = BigNum.from(o.stats.def).toScaled(this.Sh);
    this.hpMulF = sc.hp.toScaled(this.Sd);
    this.atkMulF = sc.atk.toScaled(this.Sh);
    this.dmgToHp = Math.pow(10, Math.max(-300, Math.min(300, this.Sd - this.Sh)));

    // ---- 状態 ----
    this.t = 0; this.realT = 0; this.timeScale = 1; this.slowT = 0;
    this.phase = 'play'; // play | clearing | dying | over
    this.over = false; this.result = null;
    this.paused = false; this.awaitingChoice = false; this.choices = null; this.pendingLevels = 0;
    this.chestOpen = null;
    this.rerolls = 2;
    this.events = [];
    this.input = { x: 0, y: 0 };
    this.view = { w: 540, h: 960 };
    this.grid = new Grid(96);
    this._q = [];

    this.enemies = []; this.enemyPool = [];
    this.projs = []; this.projPool = [];
    this.ebullets = []; this.ebPool = [];
    this.pickups = []; this.pickPool = [];
    this.allies = [];
    this.telegraphs = [];
    this.hazards = [];
    this.zones = [];
    this.fx = [];
    this.parts = []; this.partPool = [];
    this.texts = []; this.textPool = [];
    this.sched = [];
    this.ultFx = [];
    this.eid = 0;

    this.kills = 0; this.eliteKills = 0; this.goldgobKills = 0; this.enemyKills = {};
    this.goldCollected = 0; this.diamondsCollected = 0;
    this.maxHit = 0; this.godCrits = 0; this.ults = 0; this.dashes = 0; this.evolutions = 0;
    this.bossKilled = null; this.hiddenKilled = null; this.eliteMonKilled = null;
    this.hitGroups = new Set(); // 1 回しか当たらない予兆のまとまり（強敵の薙ぎ払い・回転ビーム）
    this.boss = null; this.bossWarned = false; this.bossSpawned = false; this.arena = null;
    this.mimic = null;
    this.timeStop = 0;
    this.killHealT = 0; this.lsBudget = 0;

    // 戦闘内成長
    this.weapons = [];
    this.passives = {};
    this.pmods = {};
    this.level = 1; this.xp = 0; this.xpNext = XP_NEED(1);

    const sp = o.stats.special || {};
    this.special = sp;
    this.player = {
      x: 0, y: 0, r: 14, hp: 1, maxHp: 1, face: 1, dirX: 1, dirY: 0, moving: false, moveT: 0,
      iframes: 1.0, hurtT: 0, dashT: 0, dashDirX: 0, dashDirY: 0, dashCharges: 1, dashCdT: 0,
      ult: 30, shield: !!sp.shieldEvery, shieldT: 0, buffs: {}, reviveUsed: false, killStack: 0, dead: false, deadT: 0, atkAnim: 0,
    };
    this.recalc(true);
    this.player.hp = this.player.maxHp;
    this.player.dashCharges = this.st.dashCharges;

    // 開始武器
    this.addWeapon(o.stats.weapon || o.charDef.weapon, true);

    // ステージ準備
    this.waveIdx = 0;
    this.spawnAcc = 0;
    this.evIdx = 0;
    this.events_ = (this.stage.events || []).slice().sort((a, b) => a.t - b.t);
    this.gim = new Set(this.stage.gimmicks || []);
    if (this.gim.has('poison')) for (let i = 0; i < 7; i++) this.spawnHazard(true);
    this.hazardT = 6;
    const obj = this.stage.objective;
    this.objective = obj;
    this.extraEliteT = 0;
    if (!this.stage.boss && n >= 6 && this.rng() < 0.04 * (1 + this.st.luck)) this.mimicAt = 45 + this.rng() * 70;
    else this.mimicAt = -1;
    if (o.forceMimicAt) this.mimicAt = o.forceMimicAt;
  }

  // ------------------------------------------------------------
  // ステータス再計算（パッシブ取得時）
  // ------------------------------------------------------------
  recalc(init) {
    const s = this.base, pm = this.pmods, p = this.player;
    const prevMax = p.maxHp;
    this.st = {
      dmgMul: 1 + (s.dmg || 0) + (pm.dmg || 0),
      cdMul: Math.max(0.25, 1 - Math.min(0.75, (s.haste || 0) + (pm.haste || 0))),
      area: 1 + (s.area || 0) + (pm.area || 0),
      amount: (s.amount || 0) + (pm.amount || 0),
      move: BASE_MOVE * (s.move || 1) * (1 + (pm.move || 0)),
      maxHp: this.hpF * (1 + (pm.hpMul || 0)),
      regen: (s.regen || 0) + (pm.regen || 0),
      armor: Math.min(0.75, (s.armor || 0) + (pm.armor || 0)),
      magnet: BASE_MAGNET * (1 + (s.magnet || 0) + (pm.magnet || 0)),
      crit: (s.crit || 0) + (pm.crit || 0),
      critDmg: (s.critDmg || 1.5) + (pm.critDmg || 0),
      xpMul: 1 + (s.xpMul || 0) + (pm.xpMul || 0),
      luck: (s.luck || 0) + (pm.luck || 0),
      dur: 1 + (s.duration || 0) + (pm.duration || 0),
      projSpeed: 1 + (s.projSpeed || 0) + (pm.projSpeed || 0),
      dashCharges: Math.max(1, s.dashCharges || 1),
      dashCd: 2.2 * (1 - (s.dashCd || 0)),
      lifesteal: s.lifesteal || 0,
      elemDmg: s.elemDmg || 0,
      bossDmg: s.bossDmg || 0,
      superCrit: s.superCrit || 0,
      godCrit: s.godCrit || 0,
      ultCharge: 1 + (s.ultCharge || 0),
      diamondMul: 1 + (s.diamondMul || 0),
      summonDmg: 1 + (s.summonDmg || 0),
      summons: s.summons || 0,
      freeze: s.freezeChance || 0,
      chain: s.chain || 0,
      pierce: s.pierce || 0,
      elem: s.element,
    };
    p.maxHp = this.st.maxHp;
    if (!init && p.maxHp > prevMax) p.hp += p.maxHp - prevMax;
    for (const w of this.weapons) this.refreshWeapon(w);
  }

  setView(w, h) { this.view.w = w; this.view.h = h; }
  get viewR() { return Math.hypot(this.view.w, this.view.h) / 2; }
  setInput(x, y) { this.input.x = x; this.input.y = y; }
  emit(type, data) { this.events.push(Object.assign({}, data, { type })); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  schedule(delay, fn) { this.sched.push({ t: this.t + delay, fn }); }

  // ------------------------------------------------------------
  // 武器・パッシブ
  // ------------------------------------------------------------
  hasWeapon(id) { return this.weapons.some((w) => w.id === id || (EVOLUTIONS[w.id] && EVOLUTIONS[w.id].from === id)); }
  addWeapon(id, silent) {
    let w = this.weapons.find((x) => x.id === id);
    if (w) { w.lv++; this.refreshWeapon(w); }
    else {
      w = { id, beh: id, lv: 1, cdT: 0.3, evolved: false, st: {}, orbs: [], hit: new Map() };
      this.weapons.push(w);
      this.refreshWeapon(w);
    }
    if (!silent) this.emit('skill', { id, lv: w.lv });
    return w;
  }
  refreshWeapon(w) {
    w.p = weaponParams(w.id, w.lv);
    const def = WEAPONS[w.beh] || WEAPONS[EVOLUTIONS[w.id] && EVOLUTIONS[w.id].from];
    w.elem = def.elem || this.st.elem;
    w.color = w.evolved ? EVOLUTIONS[w.id].color : (def.elem ? def.color : (ELEMENTS[this.st.elem] ? ELEMENTS[this.st.elem].color : def.color));
  }
  evolveWeapon(from, to) {
    const w = this.weapons.find((x) => x.id === from);
    if (!w) return;
    w.id = to; w.beh = EVOLUTIONS[to].from; w.evolved = true; w.cdT = 0.1; w.orbs = []; w.hit = new Map();
    this.refreshWeapon(w);
    this.evolutions++;
    this.emit('evolution', { from, to });
  }
  addPassive(id) {
    this.passives[id] = (this.passives[id] || 0) + 1;
    const m = PASSIVES[id].mods;
    for (const k in m) this.pmods[k] = (this.pmods[k] || 0) + m[k];
    this.recalc();
    this.emit('skill', { id, lv: this.passives[id] });
  }

  // ------------------------------------------------------------
  // メインループ
  // ------------------------------------------------------------
  update(dtReal) {
    if (this.over) return;
    if (this.paused || this.awaitingChoice || this.chestOpen) return;
    this.realT += dtReal;
    if (this.slowT > 0) { this.slowT -= dtReal; this.timeScale = this.slowT > 0 ? this.slowScale : 1; }
    const dt = Math.min(0.05, dtReal * this.timeScale);
    this.step(dt, dtReal);
  }

  step(dt, dtReal) {
    this.t += dt;
    const p = this.player;
    // 予約処理
    if (this.sched.length) {
      for (let i = this.sched.length - 1; i >= 0; i--) {
        if (this.sched[i].t <= this.t) { const s = this.sched[i]; this.sched.splice(i, 1); s.fn(); }
      }
    }
    if (this.phase === 'dying') {
      p.deadT += dtReal;
      this.updateParticles(dt);
      if (p.deadT > 1.6) this.finish(false);
      return;
    }
    this.updatePlayer(dt);
    if (this.gw) updateGiantWorld(this, dt); // 巨大ボス：WARNING → 出現・床・状態異常・引き寄せ（強敵モンスターの床・状態異常も）
    if (this.ew) updateEliteWorld(this, dt); // 強敵モンスター：強敵出現の予告 → 出現・討伐の演出の時間
    if (this.phase === 'play') { this.updateSpawner(dt); this.checkObjective(); }
    if (this.timeStop > 0) {
      this.timeStop -= dt;
      if (this.timeStop <= 0) this.releaseTimeStop();
    }
    this.rebuildGrid();
    this.updateEnemies(dt);
    for (const w of this.weapons) this.updateWeapon(w, dt);
    this.updateProjs(dt);
    this.updateAllies(dt);
    updateUlts(this, dt);
    if (this.timeStop <= 0) { this.updateEnemyBullets(dt); this.updateTelegraphs(dt); }
    this.updateHazards(dt);
    this.updateZones(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateFx(dt);
    // レベルアップ待ち
    if (this.pendingLevels > 0 && !this.awaitingChoice && this.phase === 'play') {
      this.awaitingChoice = true;
      this.choices = rollChoices(this);
      this.emit('levelup', { level: this.level });
    }
    if (this.phase === 'clearing') {
      this.clearT += dtReal;
      if (this.clearT > (this.giantKilled ? 4.6 : this.eliteMonKilled ? 3.4 : 2.4)) this.finish(true); // 巨大ボス・強敵は討伐演出のぶん長く
    }
  }

  // ------------------------------------------------------------
  // プレイヤー
  // ------------------------------------------------------------
  updatePlayer(dt) {
    const p = this.player, st = this.st;
    let ix = this.input.x, iy = this.input.y;
    const il = Math.hypot(ix, iy);
    if (il > 1) { ix /= il; iy /= il; }
    p.moving = il > 0.1;
    if (p.moving) { p.dirX = ix / (il || 1); p.dirY = iy / (il || 1); if (Math.abs(ix) > 0.15) p.face = ix > 0 ? 1 : -1; p.moveT += dt; }
    for (const k in p.buffs) { p.buffs[k] -= dt; if (p.buffs[k] <= 0) delete p.buffs[k]; }
    if (p.dashT > 0) {
      p.dashT -= dt;
      const sp = 900;
      p.x += p.dashDirX * sp * dt; p.y += p.dashDirY * sp * dt;
      if (this.fxScale > 0 && this.rng() < 0.9) this.addPart(p.x, p.y - 14, 0, 0, 0.25, 10, this.charColor(), 'ghost');
    } else if (p.frozenT > 0) {
      // 凍結中（巨大ボスの攻撃。最大 0.6 秒・その間は無敵）は動けない
    } else if (p.moving) {
      const spd = st.move * Math.min(1, il) * (p.moveMul || 1);
      p.x += ix * spd * dt; p.y += iy * spd * dt;
    }
    // 闘技場
    if (this.arena) {
      const dx = p.x - this.arena.x, dy = p.y - this.arena.y, d = Math.hypot(dx, dy);
      const R = this.arena.r - p.r;
      if (d > R) { p.x = this.arena.x + dx / d * R; p.y = this.arena.y + dy / d * R; }
    }
    if (p.iframes > 0) p.iframes -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.atkAnim > 0) p.atkAnim -= dt;
    // 回避チャージ
    if (p.dashCharges < st.dashCharges) {
      p.dashCdT -= dt;
      if (p.dashCdT <= 0) { p.dashCharges++; p.dashCdT = p.dashCharges < st.dashCharges ? st.dashCd : 0; }
    }
    // 再生
    if (st.regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * st.regen * dt);
    // シールド
    if (this.special.shieldEvery && !p.shield) {
      p.shieldT += dt;
      if (p.shieldT >= this.special.shieldEvery) { p.shield = true; p.shieldT = 0; }
    }
    // 必殺ゲージ（時間）
    if (p.ult < 100) p.ult = Math.min(100, p.ult + dt * 1.1 * st.ultCharge);
    if (this.killHealT > 0) this.killHealT -= dt;
    this.lsBudget = Math.min(p.maxHp * 0.08, this.lsBudget + p.maxHp * 0.08 * dt);
  }

  requestDash() {
    const p = this.player;
    if (this.phase !== 'play' || p.dashCharges <= 0 || p.dashT > 0 || this.awaitingChoice || p.frozenT > 0) return false;
    let dx = this.input.x, dy = this.input.y;
    const l = Math.hypot(dx, dy);
    if (l < 0.1) { dx = p.dirX; dy = p.dirY; } else { dx /= l; dy /= l; }
    p.dashDirX = dx; p.dashDirY = dy;
    p.dashT = 0.17;
    p.iframes = Math.max(p.iframes, 0.38);
    if (p.dashCharges === this.st.dashCharges) p.dashCdT = this.st.dashCd;
    p.dashCharges--;
    this.dashes++;
    if (this.special.dashBuff) p.buffs.dashBuff = 3;
    if (this.special.dashCrit) p.buffs.dashCrit = 3;
    this.emit('sfx', { name: 'dash' });
    return true;
  }

  requestUlt() {
    const p = this.player;
    if (this.phase !== 'play' || p.ult < 100 || this.awaitingChoice) return false;
    p.ult = 0;
    this.ults++;
    startUlt(this, this.charDef.ult);
    this.emit('ult', { name: this.charDef.ult.name, ultType: this.charDef.ult.type });
    this.slowmo(0.35, 0.7);
    return true;
  }

  slowmo(scale, dur) { this.slowScale = scale; this.slowT = dur; this.timeScale = scale; }

  healPct(pct) {
    const p = this.player;
    const v = p.maxHp * pct;
    p.hp = Math.min(p.maxHp, p.hp + v);
    if (!this.headless) this.addText(p.x, p.y - 40, '+' + Math.round(pct * 100) + '%', '#7dff9a', 16, 0);
  }

  /** cap（0 より大きいとき）：1 発のダメージの上限（最大 HP に対する割合）。巨大ボスの攻撃だけが使う（既存の敵は従来どおり） */
  hurtPlayer(amount, srcX, srcY, cap = 0) {
    const p = this.player;
    if (this.phase !== 'play' || p.iframes > 0 || p.dashT > 0 || p.buffs.invuln || p.dead) return false;
    if (p.shield) {
      p.shield = false; p.shieldT = 0; p.iframes = 0.6;
      this.addFx({ type: 'ring', x: p.x, y: p.y - 10, r0: 10, r1: 60, life: 0.4, color: '#fff3b0' });
      this.emit('sfx', { name: 'select' });
      return false;
    }
    const K = 25 * this.atkMulF;
    let dmg = amount * (1 - this.st.armor) * (K / (K + this.defF));
    if (cap > 0) dmg = Math.min(dmg, p.maxHp * cap);
    p.hp -= dmg;
    p.iframes = 0.6; p.hurtT = 0.25;
    if (p.killStack) p.killStack *= 0.5;
    this.emit('hurt', { dmg });
    if (this.special.hurtNova) {
      this.damageArea(p.x, p.y, 110 * this.st.area, this.atkF * 2, { elem: this.st.elem, kb: 2.5, noText: false });
      this.addFx({ type: 'ring', x: p.x, y: p.y, r0: 20, r1: 110 * this.st.area, life: 0.35, color: '#ffffff' });
    }
    if (srcX !== undefined) {
      const dx = p.x - srcX, dy = p.y - srcY, d = Math.hypot(dx, dy) || 1;
      p.x += dx / d * 8; p.y += dy / d * 8;
    }
    if (p.hp <= 0) {
      if (this.special.revive && !p.reviveUsed) {
        p.reviveUsed = true;
        p.hp = p.maxHp * this.special.revive;
        p.iframes = 2.5;
        this.damageArea(p.x, p.y, 300, this.atkF * 6, { elem: 'light', kb: 4 });
        this.addFx({ type: 'pillar', x: p.x, y: p.y, r: 80, life: 1.0, color: '#fff3b0' });
        this.emit('revive', {});
        return true;
      }
      p.hp = 0; p.dead = true;
      this.phase = 'dying';
      this.emit('dead', {});
      this.slowmo(0.3, 1.2);
    }
    return true;
  }

  charColor() { return (ELEMENTS[this.st.elem] || ELEMENTS.light).color; }

  // ------------------------------------------------------------
  // 敵の出現
  // ------------------------------------------------------------
  currentWave() {
    const waves = this.stage.waves;
    let w = waves[0];
    for (const x of waves) if (this.t >= x.t) w = x;
    return w;
  }

  updateSpawner(dt) {
    const w = this.currentWave();
    let rate = w.rate * (1 + this.t / 300);
    if (this.boss) rate *= this.boss.giant ? 0.22 : this.boss.eliteMon ? 0.3 : 0.35;
    if (this.gw && this.gw.introT > 0) rate = 0; // 巨大ボスの WARNING・登場演出の間は出さない
    if (this.ew && this.ew.introT > 0) rate = 0; // 強敵出現の予告・登場演出の間も出さない
    if (this.objective.type === 'kills' || this.objective.type === 'elites') rate *= 1.1;
    this.spawnAcc += rate * dt;
    const cap = Math.min(this.maxEnemies, w.cap * (this.gim.has('swarm') ? 1.4 : 1) + 40);
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.enemies.length >= cap) { this.spawnAcc = 0; break; }
      const type = this.pickWeighted(w.pool);
      const pos = this.spawnPos();
      this.spawnEnemy(type, pos.x, pos.y, { hpMul: this.gim.has('swarm') ? 0.75 : 1 });
    }
    // イベント
    while (this.evIdx < this.events_.length && this.t >= this.events_[this.evIdx].t) {
      this.runEvent(this.events_[this.evIdx]);
      this.evIdx++;
    }
    // 強敵討伐ステージ：イベントが尽きたら定期出現
    if (this.objective.type === 'elites' && this.evIdx >= this.events_.length) {
      this.extraEliteT += dt;
      if (this.extraEliteT > 18) { this.extraEliteT = 0; this.runEvent({ type: 'elite', enemy: this.pickWeighted(w.pool) }); }
    }
    // ボス
    const obj = this.objective;
    if (obj.type === 'boss' && !this.bossWarned && isGiant(obj.boss) && this.t >= obj.at) {
      // 巨大ボス：WARNING（約 2.6 秒・タップで飛ばせる）→ 出現 → 登場演出。雑魚・敵弾は消える
      this.bossWarned = true;
      for (const e of this.enemies) if (!e.dead && !e.boss) { e.dead = true; if (!this.headless) this.addFx({ type: 'puff', x: e.x, y: e.y, r: e.r * 1.4, life: 0.4, color: '#ffffff' }); }
      startGiantWarning(this, obj.boss);
    } else if (obj.type === 'boss' && !this.bossWarned && isEliteMonster(obj.boss) && this.t >= obj.at) {
      // 強敵モンスター：強敵出現の予告（約 1.8 秒・タップで飛ばせる）→ 出現 → 登場演出。周りの雑魚・敵弾は消える
      this.bossWarned = true;
      for (const e of this.enemies) if (!e.dead && !e.boss) { e.dead = true; if (!this.headless) this.addFx({ type: 'puff', x: e.x, y: e.y, r: e.r * 1.4, life: 0.4, color: '#ffffff' }); }
      startEliteWarning(this, obj.boss);
    } else if (obj.type === 'boss' && !this.bossWarned && !isGiant(obj.boss) && !isEliteMonster(obj.boss) && this.t >= obj.at - 3) {
      this.bossWarned = true;
      this.emit('bossWarning', { boss: obj.boss });
      this.schedule(3, () => this.spawnBoss(obj.boss));
    }
    // 隠しボス（ランダム出現）
    if (this.mimicAt > 0 && this.t >= this.mimicAt && !this.mimic && !this.boss && !this.stage.giant) {
      this.mimicAt = -1;
      this.emit('bossWarning', { boss: 'mimic', hidden: true });
      this.schedule(2.5, () => { this.mimic = this.spawnBoss('mimic', true); });
    }
    // 毒沼
    if (this.gim.has('poison')) {
      this.hazardT -= dt;
      if (this.hazardT <= 0) { this.hazardT = 7; this.spawnHazard(false); }
    }
  }

  pickWeighted(pool) {
    let total = 0;
    for (const k in pool) total += pool[k];
    let r = this.rng() * total;
    for (const k in pool) { r -= pool[k]; if (r < 0) return k; }
    return Object.keys(pool)[0];
  }

  spawnPos(dist) {
    const p = this.player;
    let ang = this.rng() * Math.PI * 2;
    if (p.moving && this.rng() < 0.45) ang = Math.atan2(p.dirY, p.dirX) + (this.rng() - 0.5) * 1.6;
    const d = dist || this.viewR + 40 + this.rng() * 60;
    let x = p.x + Math.cos(ang) * d, y = p.y + Math.sin(ang) * d;
    if (this.arena) {
      const a = this.arena;
      const dx = x - a.x, dy = y - a.y, dd = Math.hypot(dx, dy);
      if (dd > a.r - 30) { x = a.x + dx / dd * (a.r - 30); y = a.y + dy / dd * (a.r - 30); }
    }
    return { x, y };
  }

  runEvent(ev) {
    const p = this.player;
    if (ev.type === 'ring') {
      const R = this.viewR * 0.8;
      for (let i = 0; i < ev.n; i++) {
        const a = (i / ev.n) * Math.PI * 2;
        this.spawnEnemy(ev.enemy, p.x + Math.cos(a) * R, p.y + Math.sin(a) * R);
      }
      this.emit('banner', { text: '包囲網！', color: '#ff8a8a' });
    } else if (ev.type === 'swarm') {
      const a = this.rng() * Math.PI * 2;
      const cx = p.x + Math.cos(a) * (this.viewR + 60), cy = p.y + Math.sin(a) * (this.viewR + 60);
      for (let i = 0; i < ev.n; i++) this.spawnEnemy(ev.enemy, cx + (this.rng() - 0.5) * 160, cy + (this.rng() - 0.5) * 160);
      this.emit('banner', { text: '大群が迫る！', color: '#ffb36b' });
    } else if (ev.type === 'elite') {
      const pos = this.spawnPos(this.viewR * 0.7);
      this.spawnEnemy(ev.enemy, pos.x, pos.y, { elite: true });
      this.emit('banner', { text: '強敵出現：' + ENEMIES[ev.enemy].name, color: '#ffcf3f' });
    } else if (ev.type === 'treasure') {
      const pos = this.spawnPos(260);
      this.spawnEnemy('goldgob', pos.x, pos.y);
      this.emit('banner', { text: '宝ゴブリン出現！逃がすな！', color: '#ffe14d' });
    }
  }

  spawnHazard(initial) {
    const p = this.player;
    const a = this.rng() * Math.PI * 2;
    const d = initial ? 140 + this.rng() * 500 : 160 + this.rng() * 260;
    this.hazards.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 50 + this.rng() * 45, t: 0, life: initial ? 40 : 26, tick: 0 });
  }

  spawnEnemy(type, x, y, opts = {}) {
    const d = ENEMIES[type];
    if (!d) return null;
    if (this.enemies.length >= this.maxEnemies + 60 && !opts.elite && !opts.force) return null;
    // 分裂・召喚（force）でも絶対上限は超えない（端末負荷の保護）
    if (this.enemies.length >= this.maxEnemies + 100 && !opts.elite) return null;
    const e = this.enemyPool.pop() || {};
    const elite = !!opts.elite;
    const tHp = 1 + this.t / 150, tAtk = 1 + this.t / 400;
    e.id = ++this.eid; e.type = type; e.def = d; e.x = x; e.y = y;
    e.r = d.r * (elite ? 1.5 : 1) * (opts.scale || 1);
    e.maxHp = e.hp = d.hp * this.hpMulF * tHp * (elite ? 10 : 1) * (opts.hpMul || 1);
    e.atk = d.atk * this.atkMulF * tAtk * (elite ? 1.5 : 1);
    e.speed = d.speed * (elite ? 1.05 : 1) * (0.92 + this.rng() * 0.16);
    e.xp = d.xp * (elite ? 10 : 1);
    e.elem = d.elem; e.elite = elite; e.boss = false; e.bossDef = null;
    e.kbRes = elite ? Math.max(0.6, d.kbRes) : d.kbRes;
    e.kvx = 0; e.kvy = 0; e.face = x < this.player.x ? 1 : -1;
    e.t = 0; e.state = 'walk'; e.stateT = 0; e.shootT = (d.shoot ? d.shoot.cd * (0.4 + this.rng() * 0.6) : 0);
    e.phase = this.rng() * 10; e.hitFlash = 0;
    e.burnT = 0; e.burnDps = 0; e.slowT = 0; e.slowF = 1; e.frozenT = 0; e.stunT = 0; e.markT = 0; e.curseT = 0; e.curseDps = 0; e.shockT = 0;
    e.dead = false; e.tsDmg = 0; e.aimX = 0; e.aimY = 0; e.life = d.life || 0; e.fuse = 0; e.invuln = 0; e.alpha = 1; e.jump = 0;
    this.enemies.push(e);
    return e;
  }

  spawnBoss(id, hidden) {
    const p = this.player;
    if (isEliteMonster(id)) {
      // 強敵モンスター：予告で決めた位置（画面の中・プレイヤーの上側）に出現。闘技場はプレイヤーと出現位置の間を中心に
      const w = this.ew;
      const x = w ? w.sx : p.x, y = w ? w.sy : p.y - 200;
      const e = this.spawnEnemy('slime', x, y, { force: true });
      createEliteEntity(this, e, id);
      this.boss = e; this.bossSpawned = true;
      this.arena = { x: (p.x + x) / 2, y: (p.y + y) / 2, r: 560 };
      this.emit('bossSpawn', { boss: id, eliteMon: true });
      this.emit('eliteSpawn', { boss: id });
      this.emit('shake', { amt: 8 });
      return e;
    }
    if (isGiant(id)) {
      // 巨大ボス：プレイヤーの上（画面の中）に出現。闘技場はプレイヤーの位置を中心に
      const e = this.spawnEnemy('slime', p.x, p.y - 290, { force: true });
      createGiantEntity(this, e, id);
      this.boss = e; this.bossSpawned = true;
      this.arena = { x: p.x, y: p.y - 60, r: 640 };
      this.emit('bossSpawn', { boss: id, giant: true });
      this.emit('giantSpawn', { boss: id });
      this.emit('shake', { amt: 20 });
      return e;
    }
    const a = this.rng() * Math.PI * 2;
    const def = BOSSES[id];
    const e = this.spawnEnemy('slime', p.x + Math.cos(a) * 320, p.y + Math.sin(a) * 320, { force: true });
    createBossEntity(this, e, id, def);
    if (!hidden) {
      this.boss = e;
      this.bossSpawned = true;
      this.arena = { x: p.x, y: p.y, r: 620 };
    }
    this.emit('bossSpawn', { boss: id, hidden: !!hidden });
    this.emit('shake', { amt: 14 });
    return e;
  }

  // ------------------------------------------------------------
  // 敵の更新
  // ------------------------------------------------------------
  rebuildGrid() {
    this.grid.clear();
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) if (!es[i].dead) this.grid.insert(es[i]);
  }

  updateEnemies(dt) {
    const es = this.enemies, p = this.player;
    const vr = this.viewR;
    const frozen = this.timeStop > 0;
    const sepOdd = (Math.floor(this.t * 60) & 1);
    for (let i = es.length - 1; i >= 0; i--) {
      const e = es[i];
      if (e.dead) { es[i] = es[es.length - 1]; es.pop(); this.enemyPool.push(e); continue; }
      e.t += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      // 状態異常
      if (e.burnT > 0) { e.burnT -= dt; this.applyDot(e, e.burnDps * dt); }
      if (e.curseT > 0) { e.curseT -= dt; this.applyDot(e, e.curseDps * dt); }
      if (e.markT > 0) e.markT -= dt;
      if (e.shockT > 0) e.shockT -= dt;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowF = 1; }
      if (e.dead) continue;
      if (frozen) continue;
      if (e.giant) updateGiant(this, e, dt);
      else if (e.eliteMon) updateElite(this, e, dt);
      else if (e.boss) updateBoss(this, e, dt);
      else updateEnemy(this, e, dt);
      // ノックバック
      if (e.kvx || e.kvy) {
        e.x += e.kvx * dt; e.y += e.kvy * dt;
        const f = Math.pow(0.0015, dt);
        e.kvx *= f; e.kvy *= f;
        if (Math.abs(e.kvx) < 2 && Math.abs(e.kvy) < 2) { e.kvx = 0; e.kvy = 0; }
      }
      // 重なり防止（半分ずつ交互に処理）
      if (!e.boss && ((i & 1) === sepOdd)) {
        const near = this.grid.query(e.x, e.y, e.r * 2, this._q);
        let c = 0;
        for (let j = 0; j < near.length && c < 6; j++) {
          const o = near[j];
          if (o === e || o.dead) continue;
          const dx = e.x - o.x, dy = e.y - o.y;
          const rr = (e.r + o.r) * 0.85;
          const d2 = dx * dx + dy * dy;
          if (d2 < rr * rr && d2 > 0.01) {
            const d = Math.sqrt(d2), push = (rr - d) * 0.5;
            e.x += dx / d * push; e.y += dy / d * push;
            c++;
          }
        }
      }
      // 遠すぎる敵は前方へ再配置
      const dx = e.x - p.x, dy = e.y - p.y;
      const d2 = dx * dx + dy * dy;
      if (!e.boss && !e.def.treasure && d2 > vr * vr * 2.6) {
        const pos = this.spawnPos();
        e.x = pos.x; e.y = pos.y;
      }
      // 接触ダメージ
      const rr = e.r + p.r - 4;
      if (d2 < rr * rr && e.atk > 0 && !e.jump && e.alpha > 0.5 && !e.noTouch) this.hurtPlayer(e.touchAtk || e.atk, e.x, e.y, e.hitCap || (e.giant ? GIANT_HIT_CAP : 0));
    }
  }

  applyDot(e, v) {
    if (v <= 0 || e.dead) return;
    if (e.invuln > 0) return;
    if (this.timeStop > 0) { e.tsDmg += v; return; }
    e.hp -= v;
    if (e.hp <= 0) this.killEnemy(e);
  }

  // ------------------------------------------------------------
  // ダメージ処理
  // ------------------------------------------------------------
  /**
   * @param {object} e 敵
   * @param {number} base 基礎ダメージ（戦闘スケール）
   * @param {object} o {elem, crit(追加会心率), forceCrit, kb, kx, ky, freeze, stun, burn, curse, mark, summon, noText}
   */
  hit(e, base, o = {}) {
    if (e.dead || e.invuln > 0) return 0;
    const st = this.st, p = this.player;
    let m = st.dmgMul * (0.92 + this.rng() * 0.16);
    const elem = o.elem || st.elem;
    m *= elementMul(elem, e.elem);
    if (elem === st.elem) m *= 1 + st.elemDmg;
    if (e.markT > 0) m *= 1.15;
    if (e.curseT > 0) m *= 1.15;
    if (e.boss) m *= 1 + st.bossDmg;
    if (e.dmgTakenMul) m *= e.dmgTakenMul; // 巨大ボスのブレイク・弱点露出
    if (o.summon) m *= st.summonDmg;
    const sp = this.special;
    if (sp.lowHpDmg) m *= 1 + sp.lowHpDmg * (1 - p.hp / p.maxHp);
    if (sp.fullHpDmg && p.hp >= p.maxHp * 0.9) m *= 1 + sp.fullHpDmg;
    if (sp.moveDmg && p.moving) m *= 1 + sp.moveDmg;
    if (sp.frozenDmg && e.frozenT > 0) m *= 1 + sp.frozenDmg;
    if (sp.shockDmg && e.shockT > 0) m *= 1 + sp.shockDmg;
    if (p.killStack) m *= 1 + p.killStack;
    if (p.buffs.dashBuff) m *= 1 + (sp.dashBuff || 0);
    if (p.buffs.berserk) m *= 1.5;
    // 会心判定
    let rate = st.crit + (o.crit || 0) + (p.buffs.dashCrit ? (sp.dashCrit || 0) : 0);
    let tier = 0;
    if (o.forceCrit || this.rng() < Math.min(1, rate)) {
      tier = 1;
      const over = Math.max(0, rate - 1);
      const luck = st.luck;
      if (this.rng() < 0.05 + over * 0.5 + st.superCrit + luck * 0.05) {
        tier = 2;
        if (this.rng() < 0.1 + st.superCrit * 0.5 + luck * 0.05) {
          tier = 3;
          if (this.rng() < 0.1 + st.godCrit + luck * 0.05) tier = 4;
        }
      }
    }
    if (tier) m *= st.critDmg * CRIT_TIER_MUL[tier];
    const dmg = base * m;
    if (this.timeStop > 0) e.tsDmg += dmg;
    else e.hp -= dmg;
    e.hitFlash = 0.08;
    if (e.giant) giantOnHit(this, e, dmg);
    else if (e.eliteMon) eliteOnHit(this, e, dmg);
    if (dmg > this.maxHit) this.maxHit = dmg;
    if (tier === 4) { this.godCrits++; this.emit('godcrit', {}); this.slowmo(0.2, 0.25); }
    else if (tier === 3) this.emit('shake', { amt: 5 });
    // 吸血
    if (st.lifesteal > 0 && this.lsBudget > 0 && p.hp < p.maxHp) {
      const h = Math.min(this.lsBudget, dmg * st.lifesteal * this.dmgToHp * 0.1);
      p.hp = Math.min(p.maxHp, p.hp + h); this.lsBudget -= h;
    }
    if (sp.critBolt && tier && this.rng() < sp.critBolt) this.schedule(0.05, () => this.strikeBolt(e.x, e.y, this.atkF * 1.5, 0));
    // 状態異常
    this.applyStatus(e, elem, o, dmg);
    // ノックバック
    if (o.kb && !e.boss) {
      let kb = o.kb * (1 - e.kbRes) * (elem === 'wind' ? 1.6 : 1);
      if (kb > 0) {
        let kx = o.kx, ky = o.ky;
        if (kx === undefined) { kx = e.x - p.x; ky = e.y - p.y; }
        const l = Math.hypot(kx, ky) || 1;
        e.kvx += kx / l * 160 * kb; e.kvy += ky / l * 160 * kb;
      }
    }
    if (!o.noText && !this.headless) this.dmgText(e, dmg, tier);
    if (o.sfx !== false && !this.headless) this.emit('sfx', { name: tier >= 2 ? 'supercrit' : tier === 1 ? 'crit' : 'hit' });
    if (e.hp <= 0 && this.timeStop <= 0) this.killEnemy(e);
    return dmg;
  }

  applyStatus(e, elem, o, dmg) {
    const r = this.rng();
    if (elem === 'fire' && (o.burn || r < 0.25)) { e.burnT = 3; e.burnDps = Math.max(e.burnDps * 0.5, dmg * 0.12); }
    if (elem === 'ice') { e.slowT = 1.5; e.slowF = 0.55; }
    const fz = (o.freeze || 0) + (elem === 'ice' ? this.st.freeze : 0);
    if (fz > 0 && !e.boss && this.rng() < fz) e.frozenT = 1.1;
    if (elem === 'thunder' && r < 0.12 && !e.boss) { e.stunT = 0.4; e.shockT = 2; }
    if (o.stun && !e.boss) e.stunT = Math.max(e.stunT, o.stun);
    if (elem === 'light' && (o.mark || r < 0.2)) e.markT = 4;
    if (elem === 'dark' && (o.curse || r < 0.2)) { e.curseT = 4; e.curseDps = Math.max(e.curseDps * 0.5, dmg * 0.04); }
    if (o.slow) { e.slowT = Math.max(e.slowT, 0.6); e.slowF = Math.min(e.slowF, o.slow); }
  }

  /** 範囲ダメージ */
  damageArea(x, y, r, base, o = {}) {
    const near = this.grid.query(x, y, r + 40, this._q).slice();
    let n = 0;
    for (const e of near) {
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y, rr = r + e.r;
      if (dx * dx + dy * dy > rr * rr) continue;
      if (o.kb) { o.kx = dx; o.ky = dy; }
      this.hit(e, base, o);
      n++;
    }
    // ボスは grid にも入っているが念のため
    return n;
  }

  /** 線分（幅 w）上の敵 */
  damageLine(x, y, ang, len, w, base, o = {}) {
    const cx = x + Math.cos(ang) * len / 2, cy = y + Math.sin(ang) * len / 2;
    const near = this.grid.query(cx, cy, len / 2 + w + 40, this._q).slice();
    const ca = Math.cos(ang), sa = Math.sin(ang);
    let n = 0;
    for (const e of near) {
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y;
      const along = dx * ca + dy * sa;
      const perp = Math.abs(-dx * sa + dy * ca);
      if (along < -e.r || along > len + e.r || perp > w / 2 + e.r) continue;
      this.hit(e, base, Object.assign({ kx: ca, ky: sa }, o));
      n++;
    }
    return n;
  }

  strikeBolt(x, y, base, chain, o = {}) {
    this.addFx({ type: 'bolt', x, y, life: 0.25, color: '#fff7a0', w: o.big ? 2 : 1 });
    this.damageArea(x, y, 34 * this.st.area * (o.big ? 1.6 : 1), base, { elem: 'thunder', sfx: false });
    this.emit('sfx', { name: 'thunder' });
    let px = x, py = y, hitSet = new Set();
    for (let c = 0; c < chain; c++) {
      let best = null, bd = 160 * 160;
      for (const e of this.enemies) {
        if (e.dead || hitSet.has(e.id)) continue;
        const d2 = (e.x - px) ** 2 + (e.y - py) ** 2;
        if (d2 < bd && d2 > 25) { bd = d2; best = e; }
      }
      if (!best) break;
      hitSet.add(best.id);
      this.addFx({ type: 'chain', x: px, y: py, x2: best.x, y2: best.y, life: 0.2, color: '#fff7a0' });
      this.hit(best, base * 0.7, { elem: 'thunder', sfx: false });
      px = best.x; py = best.y;
    }
  }

  explosion(x, y, r, base, color, elem) {
    this.addFx({ type: 'explosion', x, y, r, life: 0.45, color: color || '#ffb36b' });
    this.damageArea(x, y, r, base, { elem, kb: 1.2, sfx: false });
    this.emit('sfx', { name: 'explode' });
    if (r > 60) this.emit('shake', { amt: 4 });
  }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const p = this.player, st = this.st;
    if (e.boss) { this.onBossDeath(e); return; }
    this.kills++;
    this.enemyKills[e.type] = (this.enemyKills[e.type] || 0) + 1;
    // 経験値
    this.dropPickup('xp', e.x, e.y, e.xp);
    const luckM = 1 + st.luck;
    if (this.rng() < 0.06 * luckM) this.dropPickup('gold', e.x + 6, e.y, 1 + Math.floor(this.rng() * 3));
    if (e.elite) {
      this.eliteKills++;
      this.dropPickup('chest', e.x, e.y, 1);
      const dia = Math.round((10 + this.rng() * 20) * st.diamondMul);
      this.dropPickup('diamond', e.x - 10, e.y + 6, dia);
      this.dropPickup('gold', e.x + 10, e.y + 6, 20);
      this.emit('shake', { amt: 6 });
      this.addFx({ type: 'explosion', x: e.x, y: e.y, r: 70, life: 0.5, color: '#ffcf3f' });
    } else if (e.def.treasure) {
      this.goldgobKills++;
      this.dropPickup('gold', e.x, e.y, 60);
      this.dropPickup('diamond', e.x + 12, e.y, Math.round((5 + this.rng() * 10) * st.diamondMul));
      this.dropPickup('chest', e.x - 12, e.y, 1);
      this.emit('banner', { text: '宝ゴブリン撃破！', color: '#ffe14d' });
    } else {
      if (this.rng() < 0.0025 * luckM) this.dropPickup('diamond', e.x, e.y, Math.max(1, Math.round(st.diamondMul)));
      const r = this.rng();
      if (r < 0.006) this.dropPickup('heal', e.x, e.y, 1);
      else if (r < 0.0075) this.dropPickup('magnet', e.x, e.y, 1);
      else if (r < 0.0085) this.dropPickup('bomb', e.x, e.y, 1);
    }
    // 必殺ゲージ
    p.ult = Math.min(100, p.ult + (e.elite ? 8 : 0.7) * st.ultCharge);
    // 特殊効果
    const sp = this.special;
    if (sp.killHeal && this.killHealT <= 0) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * sp.killHeal); this.killHealT = 0.5; }
    if (sp.killStack) p.killStack = Math.min(sp.killStackMax || 0.5, (p.killStack || 0) + sp.killStack);
    if (sp.explodeOnKill && this.rng() < sp.explodeOnKill) this.schedule(0.05, () => this.explosion(e.x, e.y, 60 * st.area, this.atkF * 1.2, st.elem === 'dark' ? '#b06bff' : '#ff9a4a', st.elem));
    if (sp.raiseSkeleton && this.rng() < sp.raiseSkeleton) this.addAlly('skeleton', e.x, e.y, { life: 15 });
    // 分裂
    if (e.def.split) {
      for (let i = 0; i < (e.def.splitN || 2); i++) this.spawnEnemy(e.def.split, e.x + (this.rng() - 0.5) * 30, e.y + (this.rng() - 0.5) * 30, { force: true });
    }
    if (!this.headless) {
      const c = e.def.c1 || '#fff';
      const n = Math.max(2, Math.round((e.elite ? 16 : 5) * this.fxScale));
      for (let i = 0; i < n; i++) {
        const a = this.rng() * Math.PI * 2, s = 40 + this.rng() * 120;
        this.addPart(e.x, e.y, Math.cos(a) * s, Math.sin(a) * s, 0.35 + this.rng() * 0.3, 3 + this.rng() * 3, c, 'spark');
      }
      this.addFx({ type: 'puff', x: e.x, y: e.y, r: e.r * 1.4, life: 0.3, color: c });
      this.emit('sfx', { name: 'kill' });
    }
    this.emit('kill', {});
  }

  onBossDeath(e) {
    if (e.giant) { this.onGiantDeath(e); return; }
    if (e.eliteMon) { this.onEliteDeath(e); return; }
    const hidden = e.bossDef.hidden;
    this.addFx({ type: 'bossDeath', x: e.x, y: e.y, r: e.r, life: 2.0, color: e.bossDef.c2 });
    this.emit('bossDefeat', { boss: e.bossId, hidden });
    this.emit('shake', { amt: 22 });
    this.slowmo(0.25, 1.4);
    this.kills++;
    // 戦利品
    const st = this.st;
    for (let i = 0; i < 12; i++) this.dropPickup('xp', e.x + (this.rng() - 0.5) * 120, e.y + (this.rng() - 0.5) * 120, 10);
    this.dropPickup('chest', e.x, e.y, 2);
    this.dropPickup('gold', e.x + 20, e.y, 80);
    this.dropPickup('diamond', e.x - 20, e.y, Math.round((hidden ? 100 : 20 + this.rng() * 20) * st.diamondMul));
    this.player.ult = Math.min(100, this.player.ult + 30);
    // 弾・予兆を消す
    this.ebullets.length = 0;
    this.telegraphs.length = 0;
    if (hidden) {
      this.hiddenKilled = e.bossId;
      this.mimic = null;
      if (this.boss === e) { this.boss = null; this.arena = null; }
      for (let i = 0; i < 10; i++) this.dropPickup('gold', e.x + (this.rng() - 0.5) * 160, e.y + (this.rng() - 0.5) * 160, 25);
      if (this.objective.type === 'boss' && this.objective.boss === e.bossId) this.startClear();
    } else {
      this.bossKilled = e.bossId;
      this.boss = null;
      this.arena = null;
      if (this.objective.type === 'boss') this.startClear();
    }
  }

  /** 巨大ボスの撃破：攻撃・召喚をすべて止め、報酬（戦利品）は 1 回だけ。討伐演出のあとでクリア */
  onGiantDeath(e) {
    if (this.giantKilled) return;
    giantOnDeath(this, e);
    this.giantKilled = e.bossId;
    this.giantUsed = Object.assign({}, e.g.used); // 使った攻撃の回数（シミュレーション・テスト用）
    this.bossKilled = null;
    this.emit('shake', { amt: 26 });
    this.slowmo(0.28, 1.6);
    this.kills++;
    const st = this.st;
    for (let i = 0; i < 16; i++) this.dropPickup('xp', e.x + (this.rng() - 0.5) * 160, e.y + (this.rng() - 0.5) * 160, 12);
    this.dropPickup('chest', e.x, e.y, 3);
    this.dropPickup('gold', e.x + 26, e.y, 160);
    this.dropPickup('diamond', e.x - 26, e.y, Math.round((30 + this.rng() * 20) * st.diamondMul));
    this.player.ult = Math.min(100, this.player.ult + 30);
    this.player.iframes = Math.max(this.player.iframes, 3);
    this.boss = null; this.arena = null;
    if (this.gw) this.gw.floors.length = 0;
    if (this.objective.type === 'boss') this.startClear();
  }

  /** 強敵モンスターの撃破：攻撃・召喚をすべて止め、戦利品は 1 回だけ（属性色の報酬演出）。討伐演出のあとでクリア */
  onEliteDeath(e) {
    if (this.eliteMonKilled) return;
    eliteOnDeath(this, e);
    this.eliteMonKilled = e.bossId;
    this.eliteMonUsed = Object.assign({}, e.em.used); // 使った攻撃の回数（シミュレーション・テスト用）
    this.emit('shake', { amt: 14 });
    this.slowmo(0.3, 1.2);
    this.kills++; this.eliteKills++;
    const st = this.st;
    for (let i = 0; i < 10; i++) this.dropPickup('xp', e.x + (this.rng() - 0.5) * 120, e.y + (this.rng() - 0.5) * 120, 10);
    this.dropPickup('chest', e.x, e.y, 2);
    this.dropPickup('gold', e.x + 22, e.y, 100);
    this.dropPickup('diamond', e.x - 22, e.y, Math.round((15 + this.rng() * 10) * st.diamondMul));
    this.player.ult = Math.min(100, this.player.ult + 25);
    this.player.iframes = Math.max(this.player.iframes, 2.5);
    this.boss = null; this.arena = null;
    if (this.objective.type === 'boss') this.startClear();
  }

  // ------------------------------------------------------------
  // 目標
  // ------------------------------------------------------------
  objectiveProgress() {
    const o = this.objective;
    if (o.type === 'survive') return { cur: Math.min(this.t, o.time), max: o.time };
    if (o.type === 'kills') return { cur: Math.min(this.kills, o.count), max: o.count };
    if (o.type === 'elites') return { cur: Math.min(this.eliteKills, o.count), max: o.count };
    return { cur: this.bossKilled || this.hiddenKilled || this.giantKilled || this.eliteMonKilled ? 1 : 0, max: 1 };
  }
  checkObjective() {
    const o = this.objective;
    if (o.type === 'survive' && this.t >= o.time) this.startClear();
    else if (o.type === 'kills' && this.kills >= o.count) this.startClear();
    else if (o.type === 'elites' && this.eliteKills >= o.count) this.startClear();
  }
  startClear() {
    if (this.phase !== 'play') return;
    this.phase = 'clearing';
    this.clearT = 0;
    this.player.iframes = 99;
    this.emit('clear', {});
    this.slowmo(0.4, 1.2);
    for (const pk of this.pickups) pk.mag = true;
    // 残りの敵を消し飛ばす演出
    for (const e of this.enemies) {
      if (e.dead || e.boss) continue;
      e.dead = true;
      this.addFx({ type: 'puff', x: e.x, y: e.y, r: e.r * 1.5, life: 0.5, color: '#ffffff' });
    }
    this.ebullets.length = 0; this.telegraphs.length = 0;
    if (this.gw) { this.gw.floors.length = 0; this.gw.timers.length = 0; }
  }
  finish(cleared) {
    if (this.over) return;
    // 取り残しの回収
    for (const pk of this.pickups) this.collect(pk);
    this.pickups.length = 0;
    this.over = true;
    this.phase = 'over';
    this.result = this.summary(cleared);
    this.emit('over', { cleared });
  }
  /** 手動撤退 */
  retreat() { if (!this.over) { this.phase = 'over'; this.over = true; this.result = this.summary(false); this.result.retreated = true; this.emit('over', { cleared: false }); } }

  summary(cleared) {
    return {
      battleId: this.battleId, stageId: this.stage.id, cleared: !!cleared, time: this.t, kills: this.kills,
      eliteKills: this.eliteKills, goldgobKills: this.goldgobKills, bossKilled: this.bossKilled, hiddenKilled: this.hiddenKilled, giantKilled: this.giantKilled || null, eliteMonKilled: this.eliteMonKilled || null,
      goldCollected: this.goldCollected, diamondsCollected: this.diamondsCollected, goldMul: this.base.goldMul || 0,
      maxHit: new BigNum(this.maxHit, this.Sd).toJSON(), level: this.level, evolutions: this.evolutions, godCrits: this.godCrits,
      ults: this.ults, dashes: this.dashes, enemyKills: this.enemyKills,
      weapons: this.weapons.map((w) => ({ id: w.id, lv: w.lv, evolved: w.evolved })), passives: Object.assign({}, this.passives),
    };
  }

  // ------------------------------------------------------------
  // 武器
  // ------------------------------------------------------------
  updateWeapon(w, dt) {
    const beh = BEHAVIORS[w.beh];
    if (!beh) return;
    if (beh.update) beh.update(this, w, dt);
    if (beh.fire && this.phase === 'play') {
      let cdm = this.st.cdMul;
      const p = this.player;
      if (p.buffs.berserk) cdm *= 0.5;
      if (this.special.lowHpHaste) cdm /= 1 + this.special.lowHpHaste * (1 - p.hp / p.maxHp);
      w.cdT -= dt;
      if (w.cdT <= 0) {
        w.cdT += Math.max(0.05, w.p.cd * cdm);
        if (w.cdT < 0) w.cdT = 0.05;
        beh.fire(this, w);
        p.atkAnim = 0.15;
      }
    }
  }

  nearestEnemy(x, y, maxR = 99999, exclude) {
    let best = null, bd = maxR * maxR;
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead || e.alpha < 0.5 || (exclude && exclude.has(e.id))) continue;
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bd) { bd = d2; best = e; }
    }
    return best;
  }
  randomEnemyInView(margin = 0) {
    const p = this.player, hw = this.view.w / 2 + margin, hh = this.view.h / 2 + margin;
    const cands = [];
    for (const e of this.enemies) if (!e.dead && Math.abs(e.x - p.x) < hw && Math.abs(e.y - p.y) < hh) cands.push(e);
    if (!cands.length) return null;
    return cands[Math.floor(this.rng() * cands.length)];
  }

  // ------------------------------------------------------------
  // 弾（プレイヤー側）
  // ------------------------------------------------------------
  addProj(o) {
    const pr = this.projPool.pop() || {};
    for (const k in pr) delete pr[k];
    Object.assign(pr, { t: 0, hitSet: null, dead: false }, o);
    if (pr.pierce === undefined) pr.pierce = 1;
    this.projs.push(pr);
    return pr;
  }

  updateProjs(dt) {
    const ps = this.projs, p = this.player;
    for (let i = ps.length - 1; i >= 0; i--) {
      const pr = ps[i];
      pr.t += dt;
      if (pr.dead || pr.t >= pr.life) {
        if (pr.onEnd && !pr.dead) pr.onEnd(this, pr);
        ps[i] = ps[ps.length - 1]; ps.pop(); this.projPool.push(pr); continue;
      }
      const k = pr.kind;
      if (k === 'falling') {
        if (!pr.fired && pr.t >= pr.delay) { pr.fired = true; pr.onLand(this, pr); pr.dead = true; }
        continue;
      }
      if (k === 'wave') {
        const r = pr.r0 + (pr.r1 - pr.r0) * Math.min(1, pr.t / pr.dur);
        pr.r = r;
        const near = this.grid.query(pr.x, pr.y, r + 30, this._q);
        if (!pr.hitSet) pr.hitSet = new Set();
        for (let j = 0; j < near.length; j++) {
          const e = near[j];
          if (e.dead || pr.hitSet.has(e.id)) continue;
          const d = Math.hypot(e.x - pr.x, e.y - pr.y);
          if (d < r + e.r) { pr.hitSet.add(e.id); this.hit(e, pr.dmg, { elem: pr.elem, kb: pr.kb, stun: pr.stun, kx: e.x - pr.x, ky: e.y - pr.y }); }
        }
        continue;
      }
      // 移動
      if (k === 'axe') {
        pr.vy += 900 * dt;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.rot = (pr.rot || 0) + dt * 12;
      } else if (k === 'spiral') {
        pr.ang += pr.angV * dt; pr.rad += pr.radV * dt;
        pr.x = p.x + Math.cos(pr.ang) * pr.rad; pr.y = p.y + Math.sin(pr.ang) * pr.rad; pr.rot = (pr.rot || 0) + dt * 10;
      } else if (k === 'boomerang') {
        if (pr.t < pr.outT) { pr.x += pr.vx * dt; pr.y += pr.vy * dt; }
        else {
          const dx = p.x - pr.x, dy = p.y - pr.y, d = Math.hypot(dx, dy) || 1;
          const sp = pr.speed * 1.3;
          pr.x += dx / d * sp * dt; pr.y += dy / d * sp * dt;
          if (d < 20) { pr.dead = true; continue; }
        }
        pr.rot = (pr.rot || 0) + dt * 14;
      } else if (k === 'gorb') {
        // 重力球
        if (pr.target && (pr.target.dead)) pr.target = null;
        if (!pr.target && pr.t % 0.5 < dt) pr.target = this.nearestEnemy(pr.x, pr.y, 400);
        if (pr.target) {
          const dx = pr.target.x - pr.x, dy = pr.target.y - pr.y, d = Math.hypot(dx, dy) || 1;
          pr.x += dx / d * pr.speed * dt; pr.y += dy / d * pr.speed * dt;
        }
        const near = this.grid.query(pr.x, pr.y, pr.pull, this._q);
        for (let j = 0; j < near.length; j++) {
          const e = near[j];
          if (e.dead || e.boss) continue;
          const dx = pr.x - e.x, dy = pr.y - e.y, d = Math.hypot(dx, dy);
          if (d < pr.pull && d > 4) { const f = (1 - e.kbRes * 0.7) * 160 * dt; e.x += dx / d * f; e.y += dy / d * f; }
        }
        pr.tick -= dt;
        if (pr.tick <= 0) { pr.tick = 0.25; this.damageArea(pr.x, pr.y, pr.r, pr.dmg, { elem: pr.elem, sfx: false, noText: this.rng() < 0.5 }); }
        continue;
      } else {
        if (pr.homing && (!pr.target || pr.target.dead)) {
          if (pr.t > 0.05 && Math.floor(pr.t * 10) !== Math.floor((pr.t - dt) * 10)) pr.target = this.nearestEnemy(pr.x, pr.y, 500);
        }
        if (pr.homing && pr.target && !pr.target.dead) {
          const want = Math.atan2(pr.target.y - pr.y, pr.target.x - pr.x);
          let cur = Math.atan2(pr.vy, pr.vx);
          let dA = want - cur;
          while (dA > Math.PI) dA -= Math.PI * 2;
          while (dA < -Math.PI) dA += Math.PI * 2;
          cur += Math.max(-pr.homing * dt, Math.min(pr.homing * dt, dA));
          const sp = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(cur) * sp; pr.vy = Math.sin(cur) * sp;
        }
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        if (pr.trail && !this.headless && this.fxScale > 0.3 && this.rng() < 0.5 * this.fxScale) this.addPart(pr.x, pr.y, 0, 0, 0.25, pr.r * 0.8, pr.color, 'glow');
      }
      // 衝突
      const near = this.grid.query(pr.x, pr.y, pr.r + 40, this._q);
      for (let j = 0; j < near.length; j++) {
        const e = near[j];
        if (e.dead) continue;
        const rr = pr.r + e.r;
        const dx = e.x - pr.x, dy = e.y - pr.y;
        if (dx * dx + dy * dy > rr * rr) continue;
        if (pr.hitCd) {
          // 一定間隔で同じ敵に再ヒット可能
          if (!pr.hitMap) pr.hitMap = new Map();
          const nt = pr.hitMap.get(e.id) || 0;
          if (this.t < nt) continue;
          pr.hitMap.set(e.id, this.t + pr.hitCd);
        } else {
          if (!pr.hitSet) pr.hitSet = new Set();
          if (pr.hitSet.has(e.id)) continue;
          pr.hitSet.add(e.id);
        }
        this.hit(e, pr.dmg, { elem: pr.elem, kb: pr.kb || 0.4, kx: pr.vx, ky: pr.vy, freeze: pr.freeze, crit: pr.crit, curse: pr.curse, summon: pr.summon });
        if (pr.onHit) pr.onHit(this, pr, e);
        pr.pierce--;
        if (pr.pierce <= 0) { pr.dead = true; break; }
      }
    }
  }

  // ------------------------------------------------------------
  // 召喚体
  // ------------------------------------------------------------
  addAlly(kind, x, y, o = {}) {
    if (kind === 'skeleton' && this.allies.filter((a) => a.kind === 'skeleton').length >= (this.special.raiseSkeleton > 0.06 ? 14 : 8)) return null;
    const a = Object.assign({ kind, x, y, vx: 0, vy: 0, r: 10, t: 0, life: 0, atkT: 0, target: null, speed: 210, dmg: this.atkF * 0.8, cd: 0.6, aoe: 0 }, o);
    this.allies.push(a);
    return a;
  }
  updateAllies(dt) {
    const p = this.player;
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.t += dt;
      if (a.life && a.t > a.life) { this.addFx({ type: 'puff', x: a.x, y: a.y, r: 16, life: 0.3, color: '#cccccc' }); this.allies.splice(i, 1); continue; }
      if (a.weapon && !this.weapons.includes(a.weapon)) { this.allies.splice(i, 1); continue; }
      if (!a.target || a.target.dead) {
        a.retarget = (a.retarget || 0) - dt;
        if (a.retarget <= 0) { a.target = this.nearestEnemy(a.x, a.y, 380); a.retarget = 0.3; }
      }
      let tx, ty;
      if (a.target) { tx = a.target.x; ty = a.target.y; }
      else { const ang = a.t * 2 + i; tx = p.x + Math.cos(ang) * 50; ty = p.y + Math.sin(ang) * 50 - 10; }
      const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1;
      const sp = a.speed * (a.target ? 1 : 0.8);
      if (d > 4) { a.x += dx / d * Math.min(d, sp * dt); a.y += dy / d * Math.min(d, sp * dt); }
      a.face = dx > 0 ? 1 : -1;
      // プレイヤーから離れすぎたら戻る
      if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 > 450 * 450) { a.x = p.x; a.y = p.y; a.target = null; }
      a.atkT -= dt;
      if (a.target && a.atkT <= 0 && d < a.r + a.target.r + 6) {
        a.atkT = a.cd;
        if (a.aoe) this.damageArea(a.x, a.y, a.aoe, a.dmg, { elem: a.elem, summon: true, sfx: false });
        else this.hit(a.target, a.dmg, { elem: a.elem, summon: true, kb: 0.5, sfx: false });
        a.bump = 0.15;
      }
      if (a.bump > 0) a.bump -= dt;
    }
  }

  // ------------------------------------------------------------
  // 敵弾・予兆・危険地帯
  // ------------------------------------------------------------
  addEBullet(x, y, vx, vy, dmg, o = {}) {
    const b = this.ebPool.pop() || {};
    b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.dmg = dmg; b.r = o.r || 7; b.life = o.life || 5; b.t = 0;
    b.color = o.color || '#ff5a7a'; b.kind = o.kind || 'orb'; b.accel = o.accel || 0; b.curve = o.curve || 0;
    b.path = null; b.onEnd = null; b.status = null; b.owner = 0; b.cap = o.cap || 0;
    this.ebullets.push(b);
    return b;
  }
  updateEnemyBullets(dt) {
    const p = this.player, eb = this.ebullets;
    for (let i = eb.length - 1; i >= 0; i--) {
      const b = eb[i];
      b.t += dt;
      if (b.t > b.life) {
        if (b.onEnd) b.onEnd(this, b);
        b.path = null; b.onEnd = null; b.status = null; b.owner = 0;
        eb[i] = eb[eb.length - 1]; eb.pop(); this.ebPool.push(b); continue;
      }
      if (b.path) { // 巨大ボスの弾：予兆と同じ軌道（点の列）の上を進む
        const q = pathPos(b.path, b.t);
        b.vx = (q[0] - b.x) / Math.max(dt, 1e-3); b.vy = (q[1] - b.y) / Math.max(dt, 1e-3);
        b.x = q[0]; b.y = q[1];
        const rr = b.r + p.r - 5, dx = b.x - p.x, dy = b.y - p.y;
        if (dx * dx + dy * dy < rr * rr && this.hurtPlayer(b.dmg, b.x, b.y, b.cap || GIANT_HIT_CAP)) {
          if (b.status) applyGiantStatus(this, b.status);
          b.onEnd = null; b.t = b.life + 1;
        }
        continue;
      }
      if (b.curve) { const c = Math.cos(b.curve * dt), s = Math.sin(b.curve * dt); const vx = b.vx * c - b.vy * s; b.vy = b.vx * s + b.vy * c; b.vx = vx; }
      if (b.accel) { b.vx *= 1 + b.accel * dt; b.vy *= 1 + b.accel * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      const rr = b.r + p.r - 5;
      const dx = b.x - p.x, dy = b.y - p.y;
      if (dx * dx + dy * dy < rr * rr) {
        if (this.hurtPlayer(b.dmg, b.x, b.y)) { b.t = b.life + 1; }
      }
    }
  }
  /**
   * 攻撃予兆。shape: circle(r) / rect(ang,len,w) / ring(r1,r2) / cone(ang,r,half) / cross(ang,len,w：中心から 4 本の腕) / path(pts,w：弾の軌道。判定は弾そのもの)
   *   warn の間はダメージなし。warn の終わりに判定（dmg>0 のとき）。active>0 なら、その秒数のあいだ範囲が残り、入ると 1 回だけ当たる。
   *   delay：その秒数たってから表示・時間を数え始める（順番に着弾する爆撃）。onHit：当たったとき（状態異常）
   *   group：同じ group の予兆は、まとめて 1 回しか当たらない（薙ぎ払い）。cap：1 発の上限（最大 HP の割合。無ければ巨大ボスは GIANT_HIT_CAP）
   */
  addTelegraph(o) {
    const t = Object.assign({ t: 0, warn: 1, color: '#ff3b3b', dmg: 0, hit: true, active: 0 }, o);
    if (t.delay) { t.t = -t.delay; t.delay = 0; }
    this.telegraphs.push(t);
    return t;
  }
  inTelegraph(tg, x, y, r) {
    const dx = x - tg.x, dy = y - tg.y;
    if (tg.shape === 'circle') return dx * dx + dy * dy < (tg.r + r) ** 2;
    if (tg.shape === 'ring') { const d = Math.hypot(dx, dy); return d > tg.r1 - r && d < tg.r2 + r; }
    if (tg.shape === 'rect') {
      const ca = Math.cos(tg.ang), sa = Math.sin(tg.ang);
      const along = dx * ca + dy * sa, perp = Math.abs(-dx * sa + dy * ca);
      return along > -r && along < tg.len + r && perp < tg.w / 2 + r;
    }
    if (tg.shape === 'cross') { // 十字：中心を通る 2 本の帯（腕の長さ len・幅 w）
      const ca = Math.cos(tg.ang), sa = Math.sin(tg.ang);
      const u = Math.abs(dx * ca + dy * sa), v = Math.abs(-dx * sa + dy * ca), L = tg.len + r, H = tg.w / 2 + r;
      return (u < L && v < H) || (v < L && u < H);
    }
    if (tg.shape === 'cone') {
      const d = Math.hypot(dx, dy);
      if (d > tg.r + r) return false;
      let a = Math.atan2(dy, dx) - tg.ang;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return Math.abs(a) < tg.half;
    }
    if (tg.shape === 'path') { // 弾の軌道：折れ線からの距離
      const P = tg.pts, lim = tg.w / 2 + r;
      for (let i = 1; i < P.length; i++) {
        const ax = P[i - 1][0], ay = P[i - 1][1], bx = P[i][0] - ax, by = P[i][1] - ay;
        const l2 = bx * bx + by * by || 1;
        const k = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / l2));
        const qx = ax + bx * k - x, qy = ay + by * k - y;
        if (qx * qx + qy * qy < lim * lim) return true;
      }
      return false;
    }
    return false;
  }
  updateTelegraphs(dt) {
    const p = this.player;
    for (const tg of this.telegraphs.slice()) {
      tg.t += dt;
      if (tg.t < 0) continue; // 順番待ち（delay）
      const fol = tg.follow === true ? 0.6 : tg.follow || 0;
      if (fol && tg.t < tg.warn * fol) { tg.x = p.x; tg.y = p.y; }
      if (tg.t >= tg.warn && !tg.fired) {
        tg.fired = true;
        if (tg.hit && tg.dmg > 0 && !(tg.group && this.hitGroups.has(tg.group)) && this.inTelegraph(tg, p.x, p.y, p.r - 4) && this.hurtPlayer(tg.dmg, tg.x, tg.y, tg.cap || (tg.giant ? GIANT_HIT_CAP : 0))) { this.tgHit(tg); }
        if (tg.onFire) tg.onFire(this, tg);
        if (!this.headless) this.telegraphBurst(tg);
      }
      if (tg.fired && !tg.didHit && tg.active > 0 && tg.t < tg.warn + tg.active && tg.hit && tg.dmg > 0) {
        // 持続（active）：範囲が残っている間に入ると 1 回だけ当たる
        if (!(tg.group && this.hitGroups.has(tg.group)) && this.inTelegraph(tg, p.x, p.y, p.r - 4) && this.hurtPlayer(tg.dmg, tg.x, tg.y, tg.cap || (tg.giant ? GIANT_HIT_CAP : 0))) { this.tgHit(tg); }
      }
      if (tg.fired && tg.t >= tg.warn + (tg.active || 0)) {
        const k = this.telegraphs.indexOf(tg);
        if (k >= 0) this.telegraphs.splice(k, 1);
      }
    }
  }
  /** 予兆が当たった：まとまり（group）を記録し、状態異常を付ける */
  tgHit(tg) {
    tg.didHit = true;
    if (tg.group) { if (this.hitGroups.size > 200) this.hitGroups.clear(); this.hitGroups.add(tg.group); }
    if (tg.onHit) tg.onHit(this, tg);
  }
  telegraphBurst(tg) {
    const c = tg.burstColor || tg.color, art = tg.art; // art：見た目だけに使うエフェクト画像名（判定には無関係）
    if (tg.shape === 'circle') this.addFx({ type: 'explosion', x: tg.x, y: tg.y, r: tg.r, life: 0.35, color: c, art });
    else if (tg.shape === 'ring') this.addFx({ type: 'ring', x: tg.x, y: tg.y, r0: tg.r1, r1: tg.r2, life: art ? 0.6 : 0.35, color: c, art });
    else if (tg.shape === 'rect') this.addFx({ type: 'beam', x: tg.x, y: tg.y, ang: tg.ang, len: tg.len, w: tg.w, life: art ? 0.55 : 0.3, color: c, art });
    else if (tg.shape === 'cone') this.addFx({ type: 'cone', x: tg.x, y: tg.y, ang: tg.ang, r: tg.r, half: tg.half, life: art ? 0.5 : 0.35, color: c, art });
    else if (tg.shape === 'cross') { // 4 本の腕を中心から外へ（見た目の画像は 1 本目にだけ）
      for (let k = 0; k < 4; k++) this.addFx({ type: 'beam', x: tg.x, y: tg.y, ang: tg.ang + k * Math.PI / 2, len: tg.len, w: tg.w, life: art ? 0.55 : 0.32, color: c, art: k === 0 ? art : undefined });
    }
    if (tg.dmg > 0) this.emit('sfx', { name: tg.sfx || 'explode' });
  }
  updateHazards(dt) {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.t += dt;
      if (h.t > h.life) { this.hazards.splice(i, 1); continue; }
      const d2 = (p.x - h.x) ** 2 + (p.y - h.y) ** 2;
      if (d2 < h.r * h.r && h.t > 1) {
        h.tick -= dt;
        if (h.tick <= 0) {
          h.tick = 0.5;
          if (p.iframes <= 0 && p.dashT <= 0 && this.phase === 'play' && !p.buffs.invuln) {
            const K = 25 * this.atkMulF;
            p.hp -= 4 * this.atkMulF * (1 - this.st.armor) * (K / (K + this.defF));
            p.hurtT = 0.15;
            if (!this.headless) this.addText(p.x, p.y - 30, '毒', '#c06bff', 13, 0);
            if (p.hp <= 0) { p.hp = 1; this.hurtPlayer(9999); }
          }
        }
      }
    }
  }
  /** プレイヤー側の設置型ダメージ床 */
  addZone(o) { this.zones.push(Object.assign({ t: 0, tick: 0 }, o)); }
  updateZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t += dt;
      if (z.t > z.life) { this.zones.splice(i, 1); continue; }
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = z.rate;
        this.damageArea(z.x, z.y, z.r, z.dmg, { elem: z.elem, sfx: false, noText: this.rng() < 0.6, burn: z.burn, slow: z.slow });
      }
    }
  }

  // ------------------------------------------------------------
  // ドロップ品
  // ------------------------------------------------------------
  dropPickup(type, x, y, value) {
    if (type === 'xp' && this.pickups.length > 380) {
      // 遠い経験値を統合
      let best = null, bd = 0;
      for (const pk of this.pickups) {
        if (pk.type !== 'xp') continue;
        const d = (pk.x - this.player.x) ** 2 + (pk.y - this.player.y) ** 2;
        if (d > bd) { bd = d; best = pk; }
      }
      if (best) { best.value += value; return best; }
    }
    const pk = this.pickPool.pop() || {};
    pk.type = type; pk.x = x; pk.y = y; pk.value = value; pk.mag = false; pk.t = 0;
    pk.vx = (this.rng() - 0.5) * 60; pk.vy = -60 - this.rng() * 60; pk.z = 0;
    this.pickups.push(pk);
    return pk;
  }
  updatePickups(dt) {
    const p = this.player, mr = this.st.magnet;
    const mr2 = mr * mr;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.t += dt;
      if (pk.t < 0.35) { pk.x += pk.vx * dt; pk.z = Math.sin(pk.t / 0.35 * Math.PI) * 14; continue; }
      pk.z = 0;
      const dx = p.x - pk.x, dy = p.y - pk.y;
      const d2 = dx * dx + dy * dy;
      if (!pk.mag && (d2 < mr2 || (pk.type === 'chest' && d2 < 40 * 40))) pk.mag = true;
      if (pk.mag) {
        const d = Math.sqrt(d2) || 1;
        const sp = 260 + pk.t * 200 + (this.phase === 'clearing' ? 900 : 0);
        pk.x += dx / d * Math.min(d, sp * dt); pk.y += dy / d * Math.min(d, sp * dt);
        if (d < p.r + 10) {
          this.collect(pk);
          this.pickups[i] = this.pickups[this.pickups.length - 1]; this.pickups.pop(); this.pickPool.push(pk);
        }
      }
    }
  }
  collect(pk) {
    const p = this.player;
    switch (pk.type) {
      case 'xp': this.gainXp(pk.value); break;
      case 'gold': this.goldCollected += pk.value; this.emit('sfx', { name: 'coin' }); break;
      case 'diamond': this.diamondsCollected += pk.value; this.emit('sfx', { name: 'diamond' }); if (!this.headless) this.addText(p.x, p.y - 44, '💎+' + pk.value, '#7af0ff', 16, 0); break;
      case 'heal': this.healPct(0.3); this.emit('sfx', { name: 'heal' }); break;
      case 'magnet': for (const o of this.pickups) if (o.type === 'xp' || o.type === 'gold') o.mag = true; this.emit('sfx', { name: 'select' }); this.emit('magnet', {}); break;
      case 'bomb':
        this.addFx({ type: 'flash', life: 0.4, color: '#fff7a0' });
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.abs(e.x - p.x) < this.view.w / 2 + 40 && Math.abs(e.y - p.y) < this.view.h / 2 + 40) this.hit(e, this.atkF * (e.boss ? 5 : 40), { elem: 'thunder', sfx: false, noText: !e.boss });
        }
        this.emit('sfx', { name: 'thunder' }); this.emit('shake', { amt: 10 });
        break;
      case 'chest':
        if (this.phase !== 'play') { this.goldCollected += 30; break; }
        this.chestOpen = openChest(this, pk.value > 1);
        this.emit('chest', { content: this.chestOpen });
        break;
      default: break;
    }
  }
  closeChest() { this.chestOpen = null; }

  gainXp(v) {
    this.xp += v * this.st.xpMul;
    this.emit('gem', {});
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = XP_NEED(this.level);
      this.pendingLevels++;
      if (this.special.levelHeal) this.healPct(this.special.levelHeal);
    }
  }

  // ---- レベルアップ選択 API（UI から呼ぶ） ----
  choose(i) {
    if (!this.awaitingChoice || !this.choices) return false;
    const c = this.choices[i];
    if (!c) return false;
    applyChoice(this, c);
    this.pendingLevels--;
    this.awaitingChoice = false;
    this.choices = null;
    this.player.iframes = Math.max(this.player.iframes, 0.5);
    return true;
  }
  reroll() {
    if (!this.awaitingChoice || this.rerolls <= 0) return false;
    this.rerolls--;
    this.choices = rollChoices(this);
    return true;
  }
  skipChoice() {
    if (!this.awaitingChoice) return false;
    this.pendingLevels--;
    this.awaitingChoice = false;
    this.choices = null;
    this.healPct(0.1);
    this.goldCollected += 10;
    return true;
  }

  // ------------------------------------------------------------
  // 時間停止（必殺技）
  // ------------------------------------------------------------
  releaseTimeStop() {
    this.timeStop = 0;
    for (const e of this.enemies) {
      if (e.dead || !e.tsDmg) continue;
      const v = e.tsDmg * (this.tsMul || 1.5);
      e.tsDmg = 0;
      e.hp -= v;
      if (!this.headless) this.dmgText(e, v, 2);
      if (v > this.maxHit) this.maxHit = v;
      if (e.hp <= 0) this.killEnemy(e);
    }
    this.emit('timeResume', {});
    this.emit('shake', { amt: 12 });
  }

  // ------------------------------------------------------------
  // 視覚効果（ヘッドレスでは生成しない）
  // ------------------------------------------------------------
  addFx(f) {
    if (this.headless) return;
    f.t = 0;
    this.fx.push(f);
    if (this.fx.length > 220) this.fx.splice(0, this.fx.length - 220);
  }
  updateFx(dt) {
    const fx = this.fx;
    for (let i = fx.length - 1; i >= 0; i--) {
      fx[i].t += dt;
      if (fx[i].t >= fx[i].life) { fx[i] = fx[fx.length - 1]; fx.pop(); }
    }
  }
  addPart(x, y, vx, vy, life, size, color, kind) {
    if (this.headless) return;
    if (this.parts.length > 500 * this.fxScale + 60) return;
    const q = this.partPool.pop() || {};
    q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.life = life; q.t = 0; q.size = size; q.color = color; q.kind = kind || 'spark';
    this.parts.push(q);
  }
  updateParticles(dt) {
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const q = ps[i];
      q.t += dt;
      if (q.t >= q.life) { ps[i] = ps[ps.length - 1]; ps.pop(); this.partPool.push(q); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vx *= 0.92; q.vy *= 0.92;
    }
    const ts = this.texts;
    for (let i = ts.length - 1; i >= 0; i--) {
      const q = ts[i];
      q.t += dt;
      if (q.t >= q.life) { ts[i] = ts[ts.length - 1]; ts.pop(); this.textPool.push(q); continue; }
      q.y += q.vy * dt; q.vy *= 0.9;
    }
  }
  addText(x, y, text, color, size, tier) {
    if (this.headless) return;
    if (this.texts.length > (this.maxTexts || 70)) {
      if (tier < 2) return;
      this.texts.shift();
    }
    const q = this.textPool.pop() || {};
    q.x = x + (this.rng() - 0.5) * 14; q.y = y; q.vy = -70 - tier * 15; q.t = 0; q.life = 0.7 + tier * 0.15;
    q.text = text; q.color = color; q.size = size; q.tier = tier; q.val = null;
    this.texts.push(q);
  }
  dmgText(e, dmg, tier) {
    if (!this.showDmg) return;
    if (tier === 0 && this.texts.length > (this.maxTexts || 70) * 0.6 && this.rng() < 0.7) return;
    const colors = ['#ffffff', '#ffe14d', '#ff9a3d', '#ff3b5c', '#ffffff'];
    const sizes = [13, 17, 21, 26, 32];
    this.addText(e.x, e.y - e.r - 6, null, colors[tier], sizes[tier], tier);
    const q = this.texts[this.texts.length - 1];
    if (q && q.text === null) q.val = dmg;
  }
}
