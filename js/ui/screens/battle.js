// =============================================================
// 戦闘画面：Canvas 描画 + DOM HUD + 入力（仮想スティック／キーボード）
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, toast, confirmBox } from '../dom.js';
import { audio } from '../../core/audio.js';
import { fmt, fmtScaled, fmtTime } from '../../core/format.js';
import { randomSeed } from '../../core/rng.js';
import { Battle } from '../../battle/engine.js';
import { BattleRenderer } from '../../render/renderer.js';
import { STAGE_BY_ID, OBJECTIVE_TEXT, GIMMICKS } from '../../data/stages.js';
import { CHAR_BY_ID } from '../../data/characters.js';
import { BOSSES } from '../../data/enemies.js';
import { WEAPONS, EVOLUTIONS, PASSIVES, describeLevel, skillName, WEAPON_MAX_LV } from '../../data/battleSkills.js';
import { isUnlocked } from '../../data/unlocks.js';
import { computeStats } from '../../systems/stats.js';
import { deployChar } from '../../systems/characters.js';
import { applyBattleResult } from '../../systems/rewards.js';
import { skillIconURL, icon } from '../../render/icons.js';
import { preloadAssets, releaseAssets, assetURL, assetCssUrl, ANIMS } from '../../render/assets.js';
import { MONSTER_MOTIONS, usedMonsterActs, MONSTER_ACTS } from '../../data/monsterMotions.js';
import { ENEMIES } from '../../data/enemies.js';
import { ultFxFor } from '../../render/fxArt.js';
import { fieldArtOf, fieldPropNames } from '../../data/worldArt.js';
import { charPortrait, equipIconSrc } from '../components.js';
import { EQUIP_BY_ID } from '../../data/equipment.js';
import { ELEMENTS } from '../../data/elements.js';

let ctx = null; // 実行中の戦闘コンテキスト

function skillInfo(id) {
  if (WEAPONS[id]) return { name: WEAPONS[id].name, icon: WEAPONS[id].icon, color: WEAPONS[id].color, desc: WEAPONS[id].desc, kind: 'weapon' };
  if (EVOLUTIONS[id]) return { name: EVOLUTIONS[id].name, icon: EVOLUTIONS[id].icon, color: EVOLUTIONS[id].color, desc: EVOLUTIONS[id].desc, kind: 'weapon', evolved: true };
  if (PASSIVES[id]) return { name: PASSIVES[id].name, icon: PASSIVES[id].icon, color: '#9fb0ff', desc: PASSIVES[id].desc, kind: 'passive' };
  return { name: id, icon: 'orb', color: '#fff', desc: '' };
}

function startBattle(app, params) {
  const st = app.state;
  const stage = STAGE_BY_ID[String(params.stageId)];
  const charId = deployChar(st); // 戦闘モーションの修正版待ちのキャラは出撃しない（js/data/charMotions.js）
  const charDef = CHAR_BY_ID[charId];
  const stats = computeStats(st, charId);
  const b = new Battle({
    stage, stats, charDef, seed: randomSeed(),
    evolutionUnlocked: isUnlocked(st, 'evolution'),
    effects: st.settings.effects,
    maxEnemies: st.settings.quality === 'low' ? 180 : 260,
  });
  // 装備中の武器の見た目（性能・判定には使わない）
  const wUid = st.equipment.equipped.weapon;
  const wItem = wUid ? st.equipment.items.find((i) => i.uid === wUid) : null;
  b.visualWeaponId = wItem ? wItem.baseId : null;
  preloadBattleAssets(stage, charId, charDef);
  st.battle.active = { battleId: b.battleId, stageId: stage.id, at: Date.now() };
  app.save(true);
  return b;
}

/**
 * このステージで使う画像素材（登録されているものだけ）を先に読み込んでおく。表示の途中で画像が現れるのを防ぐ。
 *   読み込むのはこのステージのキャラ・敵（分裂・召喚・宝ゴブリンを含む）・ボス・地面・配置物・よく使うエフェクトだけ。
 */
const BOSS_SUMMONS = { kingSlime: ['minislime'], wolfKing: ['wolf'], witch: ['thornbat'], treeKing: ['treant'], mimic: [] };
/** ボス戦で使うエフェクト（登場・撃破・ボス固有の攻撃） */
const BOSS_FX = { kingSlime: ['water_wave'], treeKing: ['vines'] };
const COMMON_FX = ['slash', 'sweep', 'giant_slash', 'combo_slash', 'dark_slash', 'vacuum_slash', 'thrust', 'hit', 'critical_hit', 'heavy_hit', 'enemy_defeat', 'item_drop',
  'level_up', 'shield', 'invincible_shield', 'fireball', 'light_ball', 'holy_burst', 'fire_burst', 'impact', 'dodge_afterimage', 'awaken_aura', 'xp_gain'];
const SKILL_FX = {
  bolt: ['fireball', 'fire_burst'], lightning: ['lightning', 'lightning_ball'], meteor: ['meteor', 'fire_burst'], frost: ['ice_spear', 'ice_burst'],
  gravity: ['black_hole', 'gravity_field'], skull: ['poison_ball', 'poison_mist'], starfall: ['light_ball', 'holy_burst', 'supernova'],
  firetrail: ['fire_burst'], orbit: ['light_ball'], quake: ['lightning_ball'], spear: ['thrust'],
};
function preloadBattleAssets(stage, charId, charDef) {
  const list = [['bchar', charId]];
  for (const a of ANIMS) list.push(['banim', charId + '_' + a]);
  const enemies = new Set();
  for (const w of stage.waves || []) for (const k in w.pool || {}) enemies.add(k);
  for (const e of stage.events || []) if (e.enemy) enemies.add(e.enemy);
  if ((stage.events || []).some((e) => e.type === 'treasure') || (stage.gimmicks || []).includes('treasure')) enemies.add('goldgob');
  const bosses = [];
  if (stage.objective && stage.objective.boss) bosses.push(stage.objective.boss);
  for (const e of stage.events || []) if (e.boss) bosses.push(e.boss);
  for (const id of bosses) {
    list.push(['bboss', id], ['iboss', id], ['prop', 'boss_circle']);
    for (const n of ['summon_circle', 'dimension_rift', 'boss_defeat'].concat(BOSS_FX[id] || [])) list.push(['fx', n]);
    for (const m of BOSS_SUMMONS[id] || []) enemies.add(m);
  }
  for (const k of [...enemies]) if (ENEMIES[k] && ENEMIES[k].split) enemies.add(ENEMIES[k].split);
  for (const k of enemies) list.push(['bmon', k]);
  // モンスターの正式アニメーション。先読みはその敵が使う動作だけ（使う場面の無い動作は読み込まない）。
  // このステージに出ない種類のシートは手放す（同じ種類の敵は同じ画像を共有する）
  const keepAnim = new Set();
  for (const k of enemies) {
    if (!MONSTER_MOTIONS[k]) continue;
    for (const a of usedMonsterActs(k)) list.push(['manim', k + '_' + a]);
    for (const a of MONSTER_ACTS) keepAnim.add(k + '_' + a);
  }
  releaseAssets('manim', keepAnim);
  const art = fieldArtOf(stage);
  list.push(['ground', art.world]);
  for (const n of fieldPropNames(art)) list.push(['prop', n]);
  for (const n of ['chest', 'rare_chest', 'mythic_chest', 'poison_pool']) list.push(['prop', n]);
  for (const n of COMMON_FX) list.push(['fx', n]);
  for (const n of SKILL_FX[charDef && charDef.weapon] || []) list.push(['fx', n]);
  if (charDef) for (const x of ultFxFor(charDef)) list.push(['fx', x[0]]); // 必殺技の演出
  return preloadAssets(list);
}

// ------------------------------------------------------------
function buildHud(app, b) {
  const st = app.state;
  const root = h('div.battle');
  const cv = h('canvas.battle-cv');
  const hud = h('div.hud');
  // 上部
  const hpFill = h('div.hud-hp-fill'), hpTxt = h('div.hud-hp-txt');
  const xpFill = h('div.hud-xp-fill'), lvTxt = h('div.hud-lv');
  const timeTxt = h('div.hud-time'), killTxt = h('div.hud-kill');
  const objTxt = h('div.hud-obj'), objFill = h('div.hud-obj-fill');
  const pauseBtn = h('button.hud-pause', { type: 'button', html: icon('pause'), 'aria-label': '一時停止' });
  const skills = h('div.hud-skills');
  // 装備中の武器（提供素材の武器画像。キャラの画像に武器が描かれているので、戦闘中は手元に重ねず HUD に表示）
  const wUid = st.equipment.equipped.weapon;
  const wItem = wUid ? st.equipment.items.find((i) => i.uid === wUid) : null;
  const wBase = wItem ? EQUIP_BY_ID[wItem.baseId] : null;
  const wSrc = wBase ? assetURL('bweapon', wBase.id) || equipIconSrc(wBase, 40) : null;
  const weaponSlot = wBase ? h('div.hud-weapon.rarb-' + wBase.rarity, { title: wBase.name }, [h('img', { src: wSrc, alt: wBase.name, draggable: 'false', class: assetURL('bweapon', wBase.id) ? 'px' : '' })]) : null;
  const bossBar = h('div.hud-boss', [h('div.hud-boss-name'), h('div.hud-boss-bar', [h('div.hud-boss-fill'), h('div.hud-boss-lag')])]);
  const top = h('div.hud-top', [
    h('div.hud-xp', [xpFill, lvTxt]),
    h('div.hud-row', [
      weaponSlot,
      h('div.hud-hp', [hpFill, hpTxt]),
      h('div.hud-stats', [timeTxt, killTxt]),
      pauseBtn,
    ]),
    h('div.hud-objwrap', [objTxt, h('div.hud-obj-bar', [objFill])]),
    skills,
    bossBar,
  ]);
  // 右下ボタン
  const dashBtn = h('button.hud-dash', { type: 'button', html: icon('dash') + '<span>回避</span><i class="dash-charges"></i><svg class="cd-ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/></svg>' });
  const ultBtn = h('button.hud-ult', { type: 'button', html: '<div class="ult-fill"></div><div class="ult-face"></div><span>必殺</span>' });
  ultBtn.querySelector('.ult-face').appendChild(charPortrait(b.charDef.id, 64));
  const btns = h('div.hud-btns', [ultBtn, dashBtn]);
  // スティック
  const stick = h('div.stick', [h('div.stick-base'), h('div.stick-knob')]);
  const banners = h('div.hud-banners');
  hud.append(top, btns, stick, banners);
  root.append(cv, hud);
  return { root, cv, hud, hpFill, hpTxt, xpFill, lvTxt, timeTxt, killTxt, objTxt, objFill, pauseBtn, skills, bossBar, dashBtn, ultBtn, stick, banners };
}

// ------------------------------------------------------------
// 入力
// ------------------------------------------------------------
function setupInput(app, c) {
  const st = app.state;
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, R: 58 };
  const knob = c.ui.stick.querySelector('.stick-knob');
  const base = c.ui.stick.querySelector('.stick-base');
  const fixed = st.settings.joystick === 'fixed';
  const placeFixed = () => {
    const rect = c.ui.root.getBoundingClientRect();
    stick.ox = 96; stick.oy = rect.height - 150;
    c.ui.stick.style.transform = 'translate(' + stick.ox + 'px,' + stick.oy + 'px)';
    knob.style.transform = 'translate(0px,0px)';
  };
  if (fixed) { c.ui.stick.classList.add('show', 'fixed'); placeFixed(); }
  const setKnob = (dx, dy) => { knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; };
  const hud = c.ui.hud;
  const down = (e) => {
    if (e.target.closest('button') || e.target.closest('.bmodal')) return;
    if (stick.id !== null) return;
    audio.unlock();
    stick.id = e.pointerId;
    if (fixed) {
      const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
      if (Math.hypot(dx, dy) > 140) { stick.id = null; return; }
    } else {
      stick.ox = e.clientX; stick.oy = e.clientY;
      c.ui.stick.style.transform = 'translate(' + stick.ox + 'px,' + stick.oy + 'px)';
      c.ui.stick.classList.add('show');
    }
    try { hud.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    move(e);
    e.preventDefault();
  };
  const move = (e) => {
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > stick.R) { dx = dx / d * stick.R; dy = dy / d * stick.R; }
    setKnob(dx, dy);
    const dead = 6;
    stick.x = d > dead ? dx / stick.R : 0; stick.y = d > dead ? dy / stick.R : 0;
    e.preventDefault();
  };
  const up = (e) => {
    if (e.pointerId !== stick.id) return;
    stick.id = null; stick.x = 0; stick.y = 0;
    setKnob(0, 0);
    if (!fixed) c.ui.stick.classList.remove('show');
  };
  hud.addEventListener('pointerdown', down);
  hud.addEventListener('pointermove', move);
  hud.addEventListener('pointerup', up);
  hud.addEventListener('pointercancel', up);
  base.style.width = base.style.height = stick.R * 2 + 'px';
  // キーボード
  const keys = new Set();
  const kd = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); e.preventDefault(); }
    if (k === ' ' || k === 'shift') { c.dash(); e.preventDefault(); }
    if (k === 'e' || k === 'q' || k === 'enter') { c.ult(); }
    if (k === 'escape' || k === 'p') c.pause();
    if (c.b.awaitingChoice && ['1', '2', '3'].includes(k)) c.pickChoice(+k - 1);
  };
  const ku = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  const onResize = () => { c.renderer.resize(); if (fixed) placeFixed(); };
  window.addEventListener('resize', onResize);
  c.cleanup.push(() => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('resize', onResize); });
  c.readInput = () => {
    let x = stick.x, y = stick.y;
    if (keys.size) {
      let kx = 0, ky = 0;
      if (keys.has('a') || keys.has('arrowleft')) kx -= 1;
      if (keys.has('d') || keys.has('arrowright')) kx += 1;
      if (keys.has('w') || keys.has('arrowup')) ky -= 1;
      if (keys.has('s') || keys.has('arrowdown')) ky += 1;
      if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
    }
    return { x, y };
  };
  c.releaseStick = () => { stick.id = null; stick.x = stick.y = 0; setKnob(0, 0); if (!fixed) c.ui.stick.classList.remove('show'); };
}

// ------------------------------------------------------------
// 戦闘コンテキスト
// ------------------------------------------------------------
class BattleCtx {
  constructor(app, params) {
    this.app = app;
    this.params = params;
    this.stage = STAGE_BY_ID[String(params.stageId)];
    this.b = startBattle(app, params);
    this.ui = buildHud(app, this.b);
    this.cleanup = [];
    this.running = false;
    this.last = 0;
    this.acc = 0;
    this.skillKey = '';
    this.bossLag = 1;
    this.fpsT = 0; this.fpsN = 0; this.fps = 60;
    this.overHandled = false;
    this.gemSfxT = 0;
  }

  mount(parent) {
    parent.appendChild(this.ui.root);
    this.renderer = new BattleRenderer(this.ui.cv, this.app.state.settings);
    setupInput(this.app, this);
    onTap(this.ui.pauseBtn, () => this.pause());
    this.ui.dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); this.dash(); });
    this.ui.ultBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); this.ult(); });
    this.updateSkills();
    // 開始演出（ワールドの背景イラストを一瞬見せてから戦場へ）
    const st = this.app.state;
    const sel = assetCssUrl('worldsel', fieldArtOf(this.stage).world);
    if (sel) {
      const cur = h('div.stage-curtain', { style: { '--wbg': sel } }, [
        h('div.stc-num', this.stage.hidden ? '隠しステージ' : 'STAGE ' + this.stage.num), h('div.stc-name', this.stage.name),
      ]);
      this.ui.hud.appendChild(cur);
      setTimeout(() => cur.remove(), 1500);
    }
    const intro = h('div.stage-intro', [
      h('div.sti-num', this.stage.hidden ? '隠しステージ' : 'STAGE ' + this.stage.num),
      h('div.sti-name', this.stage.name),
      h('div.sti-obj', OBJECTIVE_TEXT[this.stage.objective.type](this.stage.objective)),
      (this.stage.gimmicks || []).length ? h('div.sti-gim', this.stage.gimmicks.map((g) => GIMMICKS[g].name + '：' + GIMMICKS[g].desc).join(' / ')) : null,
    ]);
    this.ui.hud.appendChild(intro);
    setTimeout(() => intro.remove(), 2600);
    audio.playBgm(this.stage.gimmicks.includes('night') ? 'forestNight' : this.stage.bgm || 'forest');
    if (!st.tutorial.battleHint) this.showTutorial();
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.frame(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  showTutorial() {
    this.b.paused = true;
    const t = h('div.bmodal.tutorial', [
      h('div.tut-title', '操作方法'),
      h('div.tut-row', [h('b', '移動'), h('span', '画面のどこでもドラッグすると仮想スティックが出現。360°自由に移動できます。')]),
      h('div.tut-row', [h('b', '攻撃'), h('span', '武器は自動で攻撃します。敵の攻撃を避けることに集中しよう。')]),
      h('div.tut-row', [h('b', '回避'), h('span', '右下の「回避」で素早くダッシュ。ダッシュ中は無敵です。')]),
      h('div.tut-row', [h('b', '必殺'), h('span', 'ゲージが満タンになると必殺技が使えます。')]),
      h('div.tut-row', [h('b', '成長'), h('span', '敵が落とす経験値の宝石を集めてレベルアップ。3つの強化から1つを選ぼう。')]),
      h('div.tut-row', [h('b', '予兆'), h('span', '赤い範囲は攻撃の予兆。光り終わる前に外へ逃げよう。')]),
      h('div.tut-keys', 'PC：WASD/矢印キーで移動、Space で回避、E で必殺、Esc で一時停止'),
    ]);
    const ok = h('button.btn.gold', { type: 'button', html: '<span>はじめる</span>' });
    onTap(ok, () => { t.remove(); this.b.paused = false; this.app.state.tutorial.battleHint = true; this.app.save(); this.last = performance.now(); });
    t.appendChild(ok);
    this.ui.hud.appendChild(t);
  }

  frame(now) {
    const s = this.app.state.settings;
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.25) dt = 0.25;
    if (window.__gameSpeed) dt *= window.__gameSpeed; // テスト・プレイテスト用の早送り
    // FPS 制限（30fps 設定時は 2 フレームに 1 回）
    if (s.fps === 30) {
      this.acc += dt;
      if (this.acc < 1 / 31) return;
      dt = this.acc; this.acc = 0;
    }
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT >= 1) { this.fps = this.fpsN / this.fpsT; this.fpsT = 0; this.fpsN = 0; }
    const b = this.b;
    const t0 = performance.now();
    const inp = this.readInput();
    b.setInput(inp.x, inp.y);
    // 長いフレームは分割して更新（安定性）
    let rem = dt;
    while (rem > 0) { const d = Math.min(rem, 1 / 30); b.update(d); rem -= d; if (b.over) break; }
    this.handleEvents();
    this.renderer.render(b, dt);
    this.updateHud();
    // 1フレームあたりの処理時間（指数移動平均・一時停止メニューとテストで表示）
    this.frameMs = this.frameMs === undefined ? performance.now() - t0 : this.frameMs * 0.95 + (performance.now() - t0) * 0.05;
  }

  handleEvents() {
    const b = this.b, R = this.renderer;
    const evs = b.drainEvents();
    for (const e of evs) {
      R.onEvent(e, b);
      switch (e.type) {
        case 'sfx': audio.sfx(e.name); break;
        case 'shake': R.shake = Math.max(R.shake, e.amt); break;
        case 'banner': this.banner(e.text, e.color); break;
        case 'gem': if (performance.now() - this.gemSfxT > 60) { this.gemSfxT = performance.now(); audio.sfx('gem'); } break;
        case 'hurt': audio.sfx('hurt'); this.ui.root.classList.remove('hurt'); void this.ui.root.offsetWidth; this.ui.root.classList.add('hurt'); if (navigator.vibrate && this.app.state.settings.shake) try { navigator.vibrate(18); } catch (_) { /* */ } break;
        case 'levelup': audio.sfx('levelup'); this.showLevelUp(); break;
        case 'chest': audio.sfx('chest'); this.showChest(e.content); break;
        case 'evolution': audio.sfx('evolve'); this.banner('武器進化！ ' + skillName(e.to), '#ffd65a', true); this.updateSkills(true); break;
        case 'skill': this.updateSkills(); break;
        case 'ult': audio.sfx('ult'); R.onUlt(); this.cutIn(e.name); break;
        case 'timeStop': audio.sfx('timestop'); break;
        case 'godcrit': audio.sfx('godcrit'); break;
        case 'bossWarning': this.bossWarning(e.boss, e.hidden); break;
        case 'bossSpawn': if (!e.hidden) audio.playBgm('boss'); break;
        case 'bossPhase': if (e.msg) this.banner(e.msg, '#ff6b8a', true); audio.sfx('warning'); break;
        case 'bossDefeat': audio.sfx('bossDown'); this.banner((e.hidden ? '隠しボス ' : '') + (BOSSES[e.boss] ? BOSSES[e.boss].name : '') + ' 撃破！', '#ffd65a', true); break;
        case 'revive': this.banner('不屈の加護で復活！', '#fff3b0', true); audio.sfx('heal'); break;
        case 'clear': audio.sfx('clear'); this.bigText('STAGE CLEAR', 'clear'); break;
        case 'dead': audio.sfx('fail'); this.bigText('DEFEATED', 'fail'); break;
        case 'over': this.onOver(); break;
        default: break;
      }
    }
  }

  updateHud() {
    const b = this.b, u = this.ui, p = b.player;
    const hpR = Math.max(0, p.hp / p.maxHp);
    u.hpFill.style.transform = 'scaleX(' + hpR + ')';
    u.hpFill.classList.toggle('low', hpR < 0.3);
    u.hpTxt.textContent = fmtScaled(Math.max(0, p.hp), b.Sh) + ' / ' + fmtScaled(p.maxHp, b.Sh);
    u.xpFill.style.transform = 'scaleX(' + Math.min(1, b.xp / b.xpNext) + ')';
    u.lvTxt.textContent = 'Lv ' + b.level;
    u.timeTxt.textContent = fmtTime(b.t);
    u.killTxt.innerHTML = icon('sword') + fmt(b.kills);
    const o = b.objectiveProgress();
    const obj = b.objective;
    let txt = OBJECTIVE_TEXT[obj.type](obj);
    if (obj.type === 'survive') txt = '生存 ' + fmtTime(Math.max(0, obj.time - b.t)) + ' 残り';
    else if (obj.type === 'kills') txt = '撃破 ' + o.cur + ' / ' + o.max;
    else if (obj.type === 'elites') txt = '強敵撃破 ' + o.cur + ' / ' + o.max;
    else if (obj.type === 'boss') txt = b.bossSpawned || b.boss ? 'ボスを撃破せよ' : 'ボス出現まで ' + fmtTime(Math.max(0, obj.at - b.t));
    u.objTxt.textContent = txt;
    const objR = obj.type === 'boss' ? (b.boss ? 1 - b.boss.hp / b.boss.maxHp : Math.min(1, b.t / obj.at)) : o.cur / o.max;
    u.objFill.style.transform = 'scaleX(' + Math.min(1, objR) + ')';
    // ボス
    const boss = b.boss && !b.boss.dead ? b.boss : (b.mimic && !b.mimic.dead ? b.mimic : null);
    if (boss) {
      if (!u.bossBar.classList.contains('show')) {
        u.bossBar.classList.add('show');
        const def = boss.bossDef;
        u.bossBar.querySelector('.hud-boss-name').innerHTML = '<small>' + def.title + '</small>' + def.name + (def.hidden ? ' <em>HIDDEN</em>' : '');
        u.bossBar.style.setProperty('--bc', def.c2);
        this.bossLag = 1;
      }
      const r = Math.max(0, boss.hp / boss.maxHp);
      this.bossLag = Math.max(r, this.bossLag - 0.004);
      u.bossBar.querySelector('.hud-boss-fill').style.transform = 'scaleX(' + r + ')';
      u.bossBar.querySelector('.hud-boss-lag').style.transform = 'scaleX(' + this.bossLag + ')';
      // 形態の区切り
    } else if (u.bossBar.classList.contains('show')) u.bossBar.classList.remove('show');
    // ボタン
    const ready = p.ult >= 100 && b.phase === 'play';
    u.ultBtn.classList.toggle('ready', ready);
    u.ultBtn.querySelector('.ult-fill').style.transform = 'scaleY(' + p.ult / 100 + ')';
    const ch = p.dashCharges, max = b.st.dashCharges;
    u.dashBtn.classList.toggle('empty', ch <= 0);
    u.dashBtn.querySelector('.dash-charges').textContent = max > 1 ? String(ch) : '';
    const ring = u.dashBtn.querySelector('.cd-ring circle');
    const cdR = ch >= max ? 0 : Math.max(0, p.dashCdT / b.st.dashCd);
    ring.style.strokeDashoffset = String(113 * (1 - cdR));
    ring.style.opacity = cdR > 0 ? '1' : '0';
  }

  updateSkills(flash) {
    const b = this.b;
    const key = b.weapons.map((w) => w.id + w.lv).join(',') + '|' + Object.entries(b.passives).map((x) => x.join(':')).join(',');
    if (key === this.skillKey && !flash) return;
    this.skillKey = key;
    const u = this.ui.skills;
    u.innerHTML = '';
    const row1 = h('div.sk-row'), row2 = h('div.sk-row.p');
    for (const w of b.weapons) {
      const inf = skillInfo(w.id);
      row1.appendChild(h('div.sk' + (w.evolved ? '.evo' : ''), [h('img', { src: skillIconURL(inf.icon, inf.color, 48, w.evolved), alt: '' }), h('i', w.evolved ? '★' : w.lv >= WEAPON_MAX_LV ? 'MAX' : String(w.lv))]));
    }
    for (const id in b.passives) {
      const inf = skillInfo(id);
      row2.appendChild(h('div.sk', [h('img', { src: skillIconURL(inf.icon, inf.color, 48), alt: '' }), h('i', String(b.passives[id]))]));
    }
    u.append(row1, row2);
  }

  banner(text, color = '#fff', big = false) {
    const el = h('div.hud-banner' + (big ? '.big' : ''), { text });
    el.style.setProperty('--c', color);
    this.ui.banners.appendChild(el);
    while (this.ui.banners.children.length > 3) this.ui.banners.firstChild.remove();
    setTimeout(() => el.remove(), big ? 2600 : 2000);
  }
  bigText(text, cls) {
    const el = h('div.hud-bigtext.' + cls, { text });
    this.ui.hud.appendChild(el);
  }
  cutIn(name) {
    const d = this.b.charDef;
    const col = (ELEMENTS[d.element] || ELEMENTS.light).color;
    const el = h('div.cutin', [h('div.cutin-band'), h('div.cutin-por', [charPortrait(d.id, 180, { asset: 'cutin' })]), h('div.cutin-name', name), h('div.cutin-sub', d.name)]);
    el.style.setProperty('--c', col);
    this.ui.hud.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }
  bossWarning(bossId, hidden) {
    audio.sfx('warning');
    setTimeout(() => audio.sfx('warning'), 700);
    const def = BOSSES[bossId];
    const art = assetURL('iboss', bossId);
    const el = h('div.boss-warn' + (hidden ? '.hidden' : ''), [
      h('div.bw-stripe.t'),
      art ? h('div.bw-art', [h('img', { src: art, alt: '', decoding: 'async' })]) : null,
      h('div.bw-text', 'WARNING'),
      h('div.bw-name', def ? (hidden ? '隠しボス出現：' : '') + def.title + ' ' + def.name : ''),
      h('div.bw-stripe.b'),
    ]);
    this.ui.hud.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  dash() { if (this.b.requestDash()) { this.ui.dashBtn.classList.add('press'); setTimeout(() => this.ui.dashBtn.classList.remove('press'), 120); } }
  ult() { if (this.b.player.ult >= 100) this.b.requestUlt(); else if (this.b.phase === 'play') { this.ui.ultBtn.classList.add('deny'); setTimeout(() => this.ui.ultBtn.classList.remove('deny'), 300); } }

  // ---- レベルアップ ----
  showLevelUp() {
    const b = this.b;
    this.releaseStick();
    if (this.lvModal) this.lvModal.remove();
    const wrap = h('div.bmodal.levelup');
    this.lvModal = wrap;
    const render = () => {
      wrap.innerHTML = '';
      wrap.appendChild(h('div.lu-title', [h('b', 'LEVEL UP!'), h('span', 'Lv ' + (b.level - b.pendingLevels + 1))]));
      const list = h('div.lu-list');
      (b.choices || []).forEach((c, i) => {
        let name, desc, lvTxt, ic, col, evo = false, isNew = !!c.isNew;
        if (c.type === 'heal') { name = '回復の泉'; desc = 'HPを30%回復'; lvTxt = ''; ic = 'p_regen'; col = '#5aff8a'; }
        else if (c.type === 'gold') { name = '金貨袋'; desc = 'ゴールド +30'; lvTxt = ''; ic = 'p_luck'; col = '#ffcf3f'; }
        else {
          const inf = skillInfo(c.id);
          name = inf.name; ic = inf.icon; col = inf.color;
          if (c.type === 'weapon') {
            desc = c.lv === 1 ? inf.desc : describeLevel(WEAPONS[c.id].levels[c.lv - 2]);
            lvTxt = c.lv === 1 ? '新武器' : 'Lv ' + (c.lv - 1) + ' → ' + c.lv + (c.lv === WEAPON_MAX_LV ? ' MAX' : '');
          } else {
            desc = inf.desc;
            lvTxt = c.lv === 1 ? '新パッシブ' : 'Lv ' + (c.lv - 1) + ' → ' + c.lv;
          }
        }
        const card = h('button.lu-card' + (c.type === 'passive' ? '.passive' : '') + (c.evo ? '.evo' : ''), { type: 'button' }, [
          h('img.lu-ico', { src: skillIconURL(ic, col, 64, evo), alt: '' }),
          h('div.lu-txt', [
            h('div.lu-name', [name, isNew ? h('span.new-tag.inline', 'NEW') : null]),
            h('div.lu-lv', lvTxt),
            h('div.lu-desc', desc),
            c.evo ? h('div.lu-evo', '進化の鍵 → ' + c.evo) : null,
          ]),
          h('div.lu-key', String(i + 1)),
        ]);
        card.style.setProperty('--c', col);
        card.style.animationDelay = (i * 0.07) + 's';
        onTap(card, () => this.pickChoice(i), 'select');
        list.appendChild(card);
      });
      wrap.appendChild(list);
      const bar = h('div.lu-bar');
      const rr = h('button.btn.small', { type: 'button', html: '<span>引き直し（残り' + b.rerolls + '）</span>' });
      if (b.rerolls <= 0) rr.disabled = true;
      onTap(rr, () => { if (b.reroll()) render(); });
      const sk = h('button.btn.small.ghost', { type: 'button', html: '<span>スキップ（HP10%回復）</span>' });
      onTap(sk, () => { b.skipChoice(); this.closeLevelUp(); });
      bar.append(rr, sk);
      wrap.appendChild(bar);
    };
    render();
    this.ui.hud.appendChild(wrap);
  }
  pickChoice(i) {
    if (!this.b.awaitingChoice) return;
    if (this.b.choose(i)) this.closeLevelUp();
  }
  closeLevelUp() {
    if (this.lvModal) { this.lvModal.remove(); this.lvModal = null; }
    this.last = performance.now();
  }

  // ---- 宝箱 ----
  showChest(content) {
    this.releaseStick();
    const wrap = h('div.bmodal.chest');
    const chest = h('div.chest-anim', [h('div.chest-rays'), h('div.chest-box', [h('div.chest-lid'), h('div.chest-body')])]);
    wrap.appendChild(h('div.chest-title', content.type === 'evolution' ? '進化の宝箱！' : '宝箱'));
    wrap.appendChild(chest);
    const res = h('div.chest-res');
    if (content.type === 'evolution') {
      const ev = EVOLUTIONS[content.to];
      const from = skillInfo(content.from);
      res.append(
        h('div.chest-evo', [
          h('img', { src: skillIconURL(from.icon, from.color, 56), alt: '' }),
          h('span.arrow', '➜'),
          h('img.big', { src: skillIconURL(ev.icon, ev.color, 80, true), alt: '' }),
        ]),
        h('div.chest-evo-name', ev.name),
        h('div.chest-evo-desc', ev.desc),
      );
      wrap.classList.add('evo');
    } else {
      for (const it of content.items) {
        const inf = skillInfo(it.id || '');
        res.appendChild(h('div.chest-item', [h('img', { src: skillIconURL(inf.icon, inf.color, 40), alt: '' }), h('span', inf.name + (it.lv ? ' Lv' + it.lv : ''))]));
      }
    }
    res.appendChild(h('div.chest-gold', 'ゴールド +' + content.gold));
    wrap.appendChild(res);
    const ok = h('button.btn.gold', { type: 'button', html: '<span>OK</span>' });
    onTap(ok, () => { wrap.remove(); this.b.closeChest(); this.last = performance.now(); this.updateSkills(true); });
    wrap.appendChild(ok);
    setTimeout(() => wrap.classList.add('open'), 450);
    this.ui.hud.appendChild(wrap);
  }

  // ---- 一時停止 ----
  pause() {
    const b = this.b;
    if (b.over || b.paused || b.awaitingChoice || b.chestOpen || this.ui.hud.querySelector('.bmodal')) return;
    b.paused = true;
    this.releaseStick();
    audio.sfx('select');
    const st = this.app.state;
    const wrap = h('div.bmodal.pause');
    const close = () => { wrap.remove(); b.paused = false; this.last = performance.now(); };
    const sk = h('div.pause-skills');
    for (const w of b.weapons) { const inf = skillInfo(w.id); sk.appendChild(h('div.ps-row', [h('img', { src: skillIconURL(inf.icon, inf.color, 32, w.evolved), alt: '' }), h('span', inf.name), h('b', w.evolved ? '進化' : 'Lv' + w.lv)])); }
    for (const id in b.passives) { const inf = skillInfo(id); sk.appendChild(h('div.ps-row', [h('img', { src: skillIconURL(inf.icon, inf.color, 32), alt: '' }), h('span', inf.name), h('b', 'Lv' + b.passives[id])])); }
    const toggle = (label, key, on, off) => {
      const bt = h('button.btn.small.ghost', { type: 'button', html: '<span>' + label + '：' + (st.settings[key] ? on : off) + '</span>' });
      onTap(bt, () => { st.settings[key] = !st.settings[key]; this.app.applySettings(); this.app.save(); bt.querySelector('span').textContent = label + '：' + (st.settings[key] ? on : off); });
      return bt;
    };
    const vol = h('button.btn.small.ghost', { type: 'button', html: '<span>サウンド：' + (st.settings.bgm + st.settings.se > 0 ? 'ON' : 'OFF') + '</span>' });
    onTap(vol, () => {
      if (st.settings.bgm + st.settings.se > 0) { st.settings._bgm = st.settings.bgm; st.settings._se = st.settings.se; st.settings.bgm = 0; st.settings.se = 0; }
      else { st.settings.bgm = st.settings._bgm || 0.55; st.settings.se = st.settings._se || 0.8; }
      this.app.applySettings(); this.app.save();
      vol.querySelector('span').textContent = 'サウンド：' + (st.settings.bgm + st.settings.se > 0 ? 'ON' : 'OFF');
    });
    const resume = h('button.btn.gold', { type: 'button', html: '<span>再開</span>' });
    onTap(resume, close);
    const retreat = h('button.btn.danger', { type: 'button', html: '<span>撤退する</span>' });
    onTap(retreat, async () => {
      const ok = await confirmBox('撤退しますか？<br><small>ここまでに集めたゴールドの一部と素材は持ち帰れますが、クリア扱いにはなりません。</small>', '撤退', '戻る', true);
      if (ok) { wrap.remove(); b.retreat(); }
    });
    wrap.append(
      h('div.pause-title', '一時停止'),
      h('div.pause-info', [h('div', this.stage.hidden ? '隠しステージ' : 'ステージ ' + this.stage.num + '：' + this.stage.name), h('div', '経過 ' + fmtTime(b.t) + ' / 撃破 ' + b.kills + ' / Lv' + b.level), h('div.fps', 'FPS ' + Math.round(this.fps) + ' / 処理 ' + (this.frameMs || 0).toFixed(1) + 'ms / 敵 ' + b.enemies.length)]),
      sk,
      h('div.pause-toggles', [vol, toggle('ダメージ表示', 'dmgNumbers', 'ON', 'OFF'), toggle('画面揺れ', 'shake', 'ON', 'OFF')]),
      h('div.pause-btns', [retreat, resume]),
    );
    this.ui.hud.appendChild(wrap);
  }
  onHide() { if (!this.b.over && !this.b.awaitingChoice && !this.b.chestOpen) this.pause(); }

  // ---- 終了 ----
  onOver() {
    if (this.overHandled) return;
    this.overHandled = true;
    const app = this.app;
    const sum = this.b.result;
    const res = applyBattleResult(app.state, sum);
    app.save(true);
    setTimeout(() => {
      if (app.curName === 'battle') app.go('result', { res, sum, stageId: this.stage.id });
    }, sum.cleared ? 900 : 600);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    for (const f of this.cleanup) f();
    // 途中離脱（画面遷移）時は撤退扱いで報酬処理
    if (!this.b.over) { this.b.retreat(); }
    if (!this.overHandled && this.b.result) { this.overHandled = true; applyBattleResult(this.app.state, this.b.result); this.app.save(true); }
  }
}

registerScreen('battle', {
  chrome: false,
  render(app, params) {
    if (ctx) ctx.destroy();
    const wrap = h('div.battle-wrap');
    ctx = new BattleCtx(app, params);
    window.__battle = ctx; // テスト用フック
    // DOM に追加された後でサイズを測る
    requestAnimationFrame(() => { if (ctx) { ctx.mount(wrap); } });
    return wrap;
  },
  onLeave() { if (ctx) { ctx.destroy(); ctx = null; } },
  onHide() { if (ctx) ctx.onHide(); },
});

export function currentBattle() { return ctx; }
