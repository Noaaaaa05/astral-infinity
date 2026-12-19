// =============================================================
// リオ・ミナ以外の全キャラ（完成済み 21 人＋修正版 8 人＝29 人）の戦闘モーションのプレイテスト（iPhone 13 の画面サイズ・Chromium）
//   node tests/playtest/all-motion.mjs                    … 60fps で 29 人の全動作を確認し、結果を JSON で出力
//   node tests/playtest/all-motion.mjs --fps 30           … 30fps で同じ確認
//   node tests/playtest/all-motion.mjs --only n_kuro,r_fei … 指定したキャラだけ（前回の結果の該当キャラを差し替える）
//   node tests/playtest/all-motion.mjs --shots            … 動作ごとに主人公のまわりを撮る（→ tools/make-motion-sheet.py）
//
// 確認すること（キャラごと）：
//   ・12 動作（待機・歩行・走行・攻撃・連続攻撃・詠唱・回避・ダッシュ・必殺技・被弾・死亡・勝利）のシートの全コマが表示されるか
//   ・右へ走る／左へ走る／左の敵を攻撃するときに、画面上の向きが合っているか（シートごとの素材の向きを反転で吸収できているか）
//   ・立ち止まって主武器を撃った（斬った・発動した）更新に、攻撃のコマ（振り抜き・発射）が出ていたか
//   ・正式アニメーションが読み込めず 1 枚絵に戻った描画が無いか、JS エラーが無いか
//   ・必殺技の間、本体が正式アニメーションで描かれ続けるか（消えないか）。必殺技の提供エフェクトがどのコマで出たか
//     （「放つ」コマ ultPeak があるキャラはそのコマ、ほかは発動と同時）
//   ・守護星環（ゼノヴァ）：星環が現れた更新に詠唱の手を掲げるコマが出ていたか
//   ・修正版待ちのキャラがいれば、選んでも出撃はリオになり、そのシートは読み込まれないか（今は 0 人）
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, serve, newPage, go, st, wait, ROOT } from '../lib/harness.mjs';
import { CHAR_MOTIONS, PENDING_MOTION_IDS, ultPeakFrame } from '../../js/data/charMotions.js';
import { CHAR_BY_ID } from '../../js/data/characters.js';
import { motionProfileFor } from '../../js/render/heroAnimator.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const FPS = Number(arg('--fps') || 60);
const SHOTS = process.argv.includes('--shots');
const ONLY = arg('--only') ? arg('--only').split(',') : null;
const IDS = Object.keys(CHAR_MOTIONS).filter((id) => CHAR_MOTIONS[id].status === 'ready' && id !== 'n_lio' && id !== 'n_mina' && (!ONLY || ONLY.includes(id)));
const OUT = path.join(ROOT, 'docs/playtest/all-motion');
const SHOT_DIR = path.join(ROOT, 'tests/e2e/out/all-motion', String(FPS));

const srv = await serve();
const browser = await chromium.launch();

/** 戦闘を始める（ステージ 1）。敵の出現を止め、スティック入力をテストから与え、同期と描画の向きを記録する */
async function startBattle(page, fps, charId) {
  await st(page, ([fps, charId]) => {
    const s = window.__app.state;
    // テスト用の新しいセーブ（ブラウザごとに初期状態）にキャラを加える。本物のセーブは触らない
    if (!s.characters[charId]) { s.characters[charId] = { lv: 1, lb: 0, shards: 0, obtainedAt: Date.now(), isNew: false }; s.codex.chars[charId] = true; }
    s.selectedChar = charId; s.tutorial.battleHint = true; s.settings.fps = fps;
  }, [fps, charId]);
  await go(page, 'home'); await wait(250);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.renderer);
  await wait(700);
  await st(page, () => {
    const C = window.__battle, b = C.b, R = C.renderer;
    window.__inp = { x: 0, y: 0 };
    C.readInput = () => window.__inp;
    b.updateSpawner = () => {};
    for (const e of b.enemies) e.dead = true;
    b.enemies.length = 0;
    b.player.iframes = 0;
    const A = R.animator;
    if (!A.__hooked) {
      A.__hooked = true;
      const orig = A.update.bind(A);
      const prev = new WeakMap();
      A.update = (bb, rdt, res) => {
        const o = orig(bb, rdt, res);
        const L = A.__log || (A.__log = []);
        bb.weapons.forEach((w, i) => {
          // 撃つとクールダウンが戻る（聖域は発動の間隔 tickT が戻る）
          const v = w.beh === 'aura' ? (w.tickT || 0) : w.cdT;
          const pc = prev.has(w) ? prev.get(w) : v;
          prev.set(w, v);
          if (v > pc + 0.02) L.push({ k: i === 0 ? 'main' : 'sub', beh: w.beh, s: o.sheet, f: o.frame, moving: !!bb.player.moving, t: bb.t });
          // 守護星環：星環が現れた更新
          if (w.beh === 'orbit') { const was = prev.has(w.orbs) ? prev.get(w.orbs) : !!w.active; prev.set(w.orbs, !!w.active); if (w.active && !was) L.push({ k: 'orbit', beh: w.beh, s: o.sheet, f: o.frame, moving: !!bb.player.moving, t: bb.t }); }
        });
        if (L.length > 400) L.splice(0, L.length - 400);
        return o;
      };
      // 描画：正式アニメーションで描いたか、左右の反転
      const dp = R.drawPlayer.bind(R), da = R.drawPlayerArt.bind(R);
      R.drawPlayerArt = (g, bb, asset, anim, k, flip) => { R.__art = { formal: !!asset[2], flip, key: asset[1] }; return da(g, bb, asset, anim, k, flip); };
      // 描く順：drawEntities（本体はふつうここ）→ drawFx → 必殺技中は本体を手前に（renderer.heroOverFx）。1 フレームに本体は 1 回
      const de = R.drawEntities.bind(R), dfx = R.drawFx.bind(R);
      R.drawEntities = (...a) => { R.__fxDone = false; R.__pDrawn = 0; return de(...a); };
      R.drawFx = (...a) => { R.__fxDone = true; return dfx(...a); };
      R.drawPlayer = (g, bb) => {
        R.__art = null;
        R.__pDrawn = (R.__pDrawn || 0) + 1;
        if (R.__pDrawn > 1) R.__dupDraw = (R.__dupDraw || 0) + 1;
        const r = dp(g, bb);
        const S = R.__drawStat || (R.__drawStat = { formal: 0, other: 0 });
        if (R.formalNow) S.formal++; else S.other++;
        // 必殺技の間：本体を正式アニメーションで描いたか（描かなかった＝消えた）
        if (A.out.anim === 'ult') {
          const U = R.__ultDraw || (R.__ultDraw = { drawn: 0, missing: 0, top: 0, under: 0 });
          if (R.__art && R.__art.formal) U.drawn++; else U.missing++;
          if (R.__fxDone) U.top++; else U.under++; // エフェクトの手前／奥
        }
        return r;
      };
      // 必殺技の提供エフェクトを出した瞬間の表示（動作・コマ）
      const af = R.addFxImg.bind(R);
      R.addFxImg = (name, ...rest) => { (R.__fxLog || (R.__fxLog = [])).push({ name, anim: A.out.anim, f: A.out.frame, t: bb0().t }); if (R.__fxLog.length > 200) R.__fxLog.shift(); return af(name, ...rest); };
      const bb0 = () => window.__battle.b;
    }
    A.__log = [];
    R.__drawStat = { formal: 0, other: 0 };
    R.__ultDraw = { drawn: 0, missing: 0, top: 0, under: 0 }; R.__fxLog = []; R.__dupDraw = 0;
  });
  await wait(250);
}
const input = (page, x, y) => st(page, ([x, y]) => { window.__inp = { x, y }; }, [x, y]);
const resetStats = (page) => st(page, () => { const A = window.__battle.renderer.animator; A.stats.frames = {}; A.__log = []; });
/** 今の表示：動作・シート・コマ・向き（画面上の向き＝素材の向き × 反転） */
const now = (page) => st(page, async () => {
  const C = window.__battle, R = C.renderer, A = R.animator, id = C.b.charDef.id;
  const M = await import('/js/render/assets.js');
  const art = R.__art;
  const sf = M.charSheetFace(id, A.out.sheet);
  return { anim: A.out.anim, sheet: A.out.sheet, frame: A.out.frame, face: A.out.face, sheetFace: sf, flip: art ? art.flip : null, drawn: art ? sf * (art.flip ? -1 : 1) : null, formal: !!(art && art.formal) };
});
const readStats = (page) => st(page, () => {
  const R = window.__battle.renderer, A = R.animator;
  const f = {};
  for (const [k, v] of Object.entries(A.stats.frames)) f[k] = [...v].sort((a, c) => a - c);
  return { frames: f, log: (A.__log || []).slice() };
});
/** 主武器・サブ武器を止める／戻す（待機・歩行の確認だけ） */
const holdFire = (page, on) => st(page, (on) => { for (const w of window.__battle.b.weapons) { w.cdT = on ? 999 : 0.4; if (w.beh === 'aura') w.tickT = on ? 999 : 0.4; } }, on);
const placeEnemies = (page, list) => st(page, (list) => {
  const b = window.__battle.b, p = b.player;
  for (const [dx, dy] of list) {
    const e = b.spawnEnemy('slime', p.x + dx, p.y + dy);
    if (e) { e.hp = e.maxHp = 1e9; e.speed = 0; e.atk = 0; e.kbRes = 1; }
  }
}, list);
/** 撮影用：武器を止め、残っている弾・演出（ブラックホールなど）を消す。本体の動作を見やすくするためだけ（判定には使わない） */
const clearFx = (page) => st(page, () => { const b = window.__battle.b; for (const w of b.weapons) { w.cdT = 999; if (w.beh === 'aura') w.tickT = 999; } for (const pr of b.projs) pr.dead = true; for (const f of b.fx) f.t = f.life; });
const clearEnemies = (page) => st(page, () => { const b = window.__battle.b; for (const e of b.enemies) e.dead = true; b.enemies.length = 0; });
const dash = (page) => st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); });
const hurt = (page) => st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; p.buffs.invuln = 0; p.dashT = 0; p.hp = p.maxHp; b.hurtPlayer(5, p.x + 20, p.y); });

/** 主人公のまわりの静止画 */
async function heroShot(page, file) {
  if (!SHOTS) return;
  const info = await st(page, () => { const C = window.__battle, R = C.renderer, p = C.b.player; const s = R.worldToScreen(p.x, p.y); return { x: s.x, y: s.y, z: R.zoom }; });
  const vp = page.viewportSize();
  const w = 128 * info.z, h = 132 * info.z;
  const clip = { x: Math.max(0, info.x - w / 2), y: Math.max(0, info.y - h * 0.8), width: w, height: h };
  clip.width = Math.min(clip.width, vp.width - clip.x); clip.height = Math.min(clip.height, vp.height - clip.y);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, clip });
}
/** 条件に合うコマが出るまで待ってから撮る（ゲームを遅くして探す）。見つからなければ最後に撮る */
async function shotWhen(page, file, cond, ms = 2500) {
  if (!SHOTS) return null;
  await st(page, () => { window.__gameSpeed = 0.25; });
  const t0 = Date.now();
  let hit = null;
  while (Date.now() - t0 < ms) {
    const n = await now(page);
    if (cond(n)) { hit = n; break; }
    await wait(10);
  }
  await st(page, () => { window.__gameSpeed = 0; });
  await wait(60);
  await heroShot(page, file);
  await st(page, () => { window.__gameSpeed = 1; });
  return hit;
}

/** 攻撃のコマ（振り抜き・発射・発動）。シートのコマ数が再生設定と同じならその値、違えば中央 */
function hitFrames(profile, sheet, n) {
  if (profile === 'melee') return sheet === 'combo' ? (n === 8 ? [2, 5] : [Math.floor(n / 2)]) : [n === 6 ? 3 : Math.floor(n / 2)];
  if (profile === 'ranged') return sheet === 'combo' ? (n === 8 ? [2, 4, 5] : [Math.floor(n / 2)]) : [n === 6 ? 3 : Math.floor(n / 2)];
  return sheet === 'combo' ? [n === 8 ? 2 : Math.floor(n / 2)] : [n === 6 ? 3 : Math.floor(n / 2)];
}

async function runChar(page, id) {
  const def = CHAR_BY_ID[id];
  const profile = motionProfileFor(def);
  const R = { id, name: def.name, weapon: def.weapon, profile, scenes: {}, checks: {} };
  const dir = path.join(SHOT_DIR, id);
  const scene = async (name, fn) => {
    await resetStats(page);
    const extra = await fn();
    const s = await readStats(page);
    R.scenes[name] = Object.assign(s, extra || {});
  };
  await startBattle(page, FPS, id);
  const meta = await st(page, async (id) => {
    const A = await import('/js/render/assets.js');
    const out = {}, faces = {};
    for (const a of A.ANIMS) { const n = A.charAnimFrames(id, a); if (n) { out[a] = n; faces[a] = A.charSheetFace(id, a); } }
    return { sheets: out, faces, profile: window.__battle.renderer.animator.profile, char: window.__battle.b.charDef.id };
  }, id);
  R.sheets = meta.sheets; R.sheetFaces = meta.faces; R.liveProfile = meta.profile; R.deployed = meta.char;

  // 待機
  await holdFire(page, true); await clearFx(page); // 敵のいない待機：出始めの弾（重力球など）が本体に重なったままになるので消す
  await scene('idle', async () => { await input(page, 0, 0); await wait(1500); await shotWhen(page, path.join(dir, '01-idle.png'), () => true, 10); });
  // 走行（右・左）。画面上の向き
  await holdFire(page, false);
  await scene('run-right', async () => { await input(page, 1, 0); await wait(900); const n = await now(page); await shotWhen(page, path.join(dir, '02-run-right.png'), () => true, 10); return { drawn: n.drawn, anim: n.anim }; });
  await scene('run-left', async () => { await input(page, -1, 0); await wait(900); const n = await now(page); await shotWhen(page, path.join(dir, '03-run-left.png'), () => true, 10); return { drawn: n.drawn, anim: n.anim }; });
  await scene('run-updown', async () => { await input(page, 0, -1); await wait(600); await input(page, 0.71, 0.71); await wait(600); });
  // 歩行（スティックを浅く倒す）
  await holdFire(page, true);
  await scene('walk', async () => { await input(page, 0.4, 0); await wait(1300); const n = await now(page); await shotWhen(page, path.join(dir, '04-walk.png'), () => true, 10); return { drawn: n.drawn, anim: n.anim }; });
  await input(page, 0, 0); await wait(300);
  await holdFire(page, false);
  // 攻撃：左の敵（近接は間合いの中）。小精霊のキャラは精霊が攻撃したときの「指示」。守護星環は星が回る半径（88）の上
  const near = profile === 'melee' ? [[-55, 0], [-62, 26]] : def.weapon === 'orbit' ? [[-88, -10], [-62, -72]] : [[-150, 0], [-160, 40]];
  await placeEnemies(page, near);
  await scene('attack', async () => {
    await wait(3600);
    const n = await shotWhen(page, path.join(dir, '05-attack.png'), (q) => q.anim === 'attack' && hitFrames(profile, 'attack', R.sheets.attack).includes(q.frame));
    return { drawnAtk: n ? n.drawn : (await now(page)).drawn };
  });
  // 守護星環：強化（Lv7 で常時展開）の前に、立ち止まって星環が現れるのを待つ（消えている 3 秒＋出ている 3.2 秒）
  if (def.weapon === 'orbit') await scene('orbit', async () => { await input(page, 0, 0); await wait(7000); });
  // 連続攻撃：主武器を最大 Lv8 に（斬撃・弾が増える。雷鳴衝は Lv8 の二重衝撃波で。常駐型・小精霊は Lv5 以上で連続攻撃）
  await st(page, () => { const b = window.__battle.b, w = b.weapons[0]; for (let i = 0; i < 7; i++) b.addWeapon(w.beh, true); });
  await wait(300);
  await scene('combo', async () => {
    await wait(3600);
    await shotWhen(page, path.join(dir, '06-combo.png'), (q) => q.anim === 'combo' && hitFrames(profile, 'combo', R.sheets.combo).includes(q.frame));
    return { mainLv: await st(page, () => window.__battle.b.weapons[0].lv) };
  });
  // 詠唱：魔法のサブ武器（雷撃。主武器が雷撃なら隕石）を持たせて立ち止まる
  await st(page, (wid) => { window.__battle.b.addWeapon(wid, true); }, def.weapon === 'lightning' ? 'meteor' : 'lightning');
  await scene('cast', async () => { await wait(7000); await shotWhen(page, path.join(dir, '07-cast.png'), (q) => q.anim === 'cast' && q.frame >= 2, 4000); });
  await clearEnemies(page);
  await wait(400);
  // 回避（立ち止まって）・ダッシュ（移動しながら）
  await scene('dodge', async () => {
    for (let i = 0; i < 2; i++) { await input(page, 0, 0); await wait(600); await dash(page); await wait(700); }
    if (SHOTS) { await input(page, 0, 0); await wait(500); await dash(page); await shotWhen(page, path.join(dir, '08-dodge.png'), (q) => q.anim === 'dodge' && q.frame >= 2, 1500); }
  });
  await scene('dash', async () => {
    for (let i = 0; i < 2; i++) { await input(page, i % 2 ? -1 : 1, 0); await wait(500); await dash(page); await wait(600); }
    for (let i = 0; i < 2; i++) { await input(page, i % 2 ? -1 : 1, 0); await wait(400); await dash(page); await wait(70); await input(page, 0, 0); await wait(700); }
    if (SHOTS) { await input(page, 1, 0); await wait(500); await dash(page); await shotWhen(page, path.join(dir, '09-dash.png'), (q) => q.anim === 'dash' && q.frame >= 2, 1500); }
    await input(page, 0, 0);
  });
  // 必殺技
  await placeEnemies(page, [[-140, 0], [140, 30], [0, -150], [60, 140]]);
  await wait(300);
  await scene('ult', async () => {
    await st(page, () => { const R = window.__battle.renderer; R.__ultDraw = { drawn: 0, missing: 0, top: 0, under: 0 }; R.__fxLog = []; });
    await st(page, () => { const b = window.__battle.b; b.player.ult = 100; b.requestUlt(); });
    await wait(3000);
    // 必殺技の提供エフェクト（fxArt の ultFxFor）を出した瞬間の動作・コマ
    const ux = await st(page, async () => {
      const F = await import('/js/render/fxArt.js');
      const R = window.__battle.renderer, names = F.ultFxFor(window.__battle.b.charDef).map((x) => x[0]);
      return { names, at: (R.__fxLog || []).filter((q) => names.includes(q.name)).map((q) => q.anim + ':' + q.f), body: Object.assign({}, R.__ultDraw) };
    });
    if (SHOTS) {
      await st(page, () => { const b = window.__battle.b; b.player.ult = 100; b.requestUlt(); });
      const pk = ultPeakFrame(id);
      await shotWhen(page, path.join(dir, '10-ult.png'), (q) => q.anim === 'ult' && (pk !== null ? q.frame === pk + 1 : q.frame >= Math.floor(R.sheets.ult / 2)), 2500);
      await wait(2500);
    }
    return { ultFx: ux };
  });
  await clearEnemies(page);
  // 被弾（撮影の前に武器を止めて残った演出を消す）
  await clearFx(page); await wait(300);
  await scene('hurt', async () => {
    for (let i = 0; i < 2; i++) { await hurt(page); await wait(700); }
    if (SHOTS) { await hurt(page); await shotWhen(page, path.join(dir, '11-hurt.png'), (q) => q.anim === 'hurt' && q.frame >= 1, 800); await wait(500); }
  });
  // 勝利
  await scene('victory', async () => {
    await input(page, 0, 0);
    await st(page, () => window.__battle.b.startClear());
    await wait(2600);
    await shotWhen(page, path.join(dir, '12-victory.png'), () => true, 10);
  });
  // クリア後は 0.9 秒で結果画面へ移る。次の戦闘はその後に始める
  await page.waitForFunction(() => window.__app.curName === 'result', null, { timeout: 8000 });
  R.draw1 = await st(page, () => window.__battle.renderer.__drawStat);
  R.dupDraw = await st(page, () => window.__battle.renderer.__dupDraw || 0);
  // 死亡（新しい戦闘で）
  await startBattle(page, FPS, id);
  await clearFx(page); await wait(200);
  await scene('death', async () => {
    await st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; p.hp = 1; b.special.revive = 0; p.reviveUsed = true; b.hurtPlayer(1e9, p.x + 10, p.y); });
    // 倒れた最後のコマ（ゲームオーバーの暗転の前）を撮る
    await shotWhen(page, path.join(dir, '13-death.png'), (q) => q.anim === 'death' && q.frame === R.sheets.death - 1, 2000);
    await wait(2000);
  });
  R.draw2 = await st(page, () => window.__battle.renderer.__drawStat);
  R.dupDraw += await st(page, () => window.__battle.renderer.__dupDraw || 0);

  // ---- 判定 ----
  const all = {};
  for (const s of Object.values(R.scenes)) for (const [sheet, fr] of Object.entries(s.frames)) { all[sheet] = all[sheet] || new Set(); fr.forEach((f) => all[sheet].add(f)); }
  R.shown = {}; R.missing = {};
  for (const [sheet, n] of Object.entries(R.sheets)) {
    const got = all[sheet] ? all[sheet].size : 0;
    R.shown[sheet] = got + '/' + n;
    const miss = [...Array(n).keys()].filter((i) => !(all[sheet] && all[sheet].has(i)));
    if (miss.length) R.missing[sheet] = miss;
  }
  const sc = R.scenes;
  // 走りながら撃つ（近接は足を止めずに振る）こともあるので、走りのコマが出ていて、そのときの画面上の向きが進む向きか
  const moveAnim = (q) => ['run', 'attack', 'combo'].includes(q.anim) && q.frames.run && q.frames.run.length === R.sheets.run;
  R.checks.runRight = moveAnim(sc['run-right']) && sc['run-right'].drawn === 1;
  R.checks.runLeft = moveAnim(sc['run-left']) && sc['run-left'].drawn === -1;
  R.checks.walk = sc.walk.anim === 'walk' && sc.walk.drawn === 1;
  if (SHOTS) R.checks.attackFacesEnemy = sc.attack.drawnAtk === -1;
  // 立ち止まって撃った（斬った・発動した）更新のうち、攻撃のコマが出ていた割合
  const syncOf = (name) => {
    const L = (sc[name] ? sc[name].log : []).filter((q) => q.k === 'main' && !q.moving);
    const ok = L.filter((q) => (q.s === 'attack' || q.s === 'combo') && hitFrames(profile, q.s, R.sheets[q.s]).includes(q.f));
    const inAct = L.filter((q) => q.s === 'attack' || q.s === 'combo');
    return { fires: L.length, inAttack: inAct.length, onHit: ok.length };
  };
  R.sync = { attack: syncOf('attack'), combo: syncOf('combo') };
  const subs = (sc.cast ? sc.cast.log : []).filter((q) => q.k === 'sub');
  R.sync.cast = { subFires: subs.length, inCast: subs.filter((q) => q.s === 'cast').length };
  // 必殺技：本体が消えずに描かれていたか。提供エフェクトが「放つ」コマ（無ければ発動と同時）に出たか
  const U = sc.ult.ultFx, pk = ultPeakFrame(id);
  R.ult = { peak: pk, fxNames: U.names, fxAt: U.at, body: U.body };
  R.checks.ultBody = U.body.drawn > 0 && U.body.missing === 0;
  // 描く順：放つコマのあるキャラは必殺技の間ずっとエフェクトの手前。ほかは今までどおり（本体 → エフェクト）
  R.checks.ultOrder = pk !== null ? U.body.top > 0 && U.body.under === 0 : U.body.top === 0;
  R.checks.drawOnce = !R.dupDraw;
  if (pk !== null) R.checks.ultFxAtPeak = U.at.length >= U.names.length && U.at.every((x) => x === 'ult:' + pk);
  // 守護星環：星環が現れた更新（立ち止まっていて何もしていなければ、詠唱の手を掲げるコマ）
  const orb = Object.values(sc).flatMap((q) => (q.log || []).filter((x) => x.k === 'orbit'));
  if (orb.length) R.sync.orbit = { appear: orb.length, still: orb.filter((x) => !x.moving).length, onPeak: orb.filter((x) => x.s === 'cast' && x.f === 3).length, at: orb.map((x) => x.s + ':' + x.f + (x.moving ? '(移動中)' : '')) };
  if (def.weapon === 'orbit') {
    const o = ((sc.orbit && sc.orbit.log) || []).filter((x) => x.k === 'orbit' && !x.moving);
    R.checks.orbitCast = o.length >= 1 && o.every((x) => x.s === 'cast' && x.f === 3);
  }
  R.draw = { formal: R.draw1.formal + R.draw2.formal, other: R.draw1.other + R.draw2.other };
  for (const s of Object.values(R.scenes)) if (s.log && s.log.length > 40) s.log = s.log.slice(0, 40);
  return R;
}

const report = { fps: FPS, chars: [], pending: null, errors: [] };
const { ctx, page } = await newPage(browser, srv.base, devices['iPhone 13'], { deviceScaleFactor: 2 });
for (const id of IDS) {
  const t0 = Date.now();
  const e0 = page.errors.length;
  const R = await runChar(page, id);
  R.errors = page.errors.slice(e0);
  R.sec = Math.round((Date.now() - t0) / 1000);
  report.chars.push(R);
  const bad = Object.entries(R.checks).filter(([, v]) => !v).map(([k]) => k);
  console.log(`${id.padEnd(12)} ${R.profile.padEnd(7)} 未表示 ${JSON.stringify(R.missing)} ${bad.length ? '× ' + bad.join(',') : '向き・必殺技 OK'} 同期(攻撃のコマ/攻撃中/全発射) 攻撃 ${R.sync.attack.onHit}/${R.sync.attack.inAttack}/${R.sync.attack.fires} 連続 ${R.sync.combo.onHit}/${R.sync.combo.inAttack}/${R.sync.combo.fires} 詠唱 ${R.sync.cast.inCast}/${R.sync.cast.subFires}${R.sync.orbit ? ' 星環 ' + R.sync.orbit.at.join(',') : ''} 必殺技の演出 ${R.ult.fxAt.join(',')} 本体 ${R.ult.body.drawn}/${R.ult.body.drawn + R.ult.body.missing} 1枚絵 ${R.draw.other} エラー ${R.errors.length} (${R.sec}s)`);
}

// 修正版待ちのキャラを選んだ状態で出撃 → リオで出撃し、そのキャラのシートは読み込まない
if (!ONLY) {
  const pend = [];
  for (const id of PENDING_MOTION_IDS) {
    await startBattle(page, FPS, id);
    pend.push(await st(page, (id) => ({ selected: id, deployed: window.__battle.b.charDef.id, formal: window.__battle.renderer.formalNow, selectedKept: window.__app.state.selectedChar }), id));
  }
  const req = await st(page, () => performance.getEntriesByType('resource').filter((e) => /battle\/animations\//.test(e.name)).map((e) => e.name.split('/').pop()));
  report.pending = { runs: pend, loadedPendingSheets: req.filter((r) => PENDING_MOTION_IDS.some((p) => r.startsWith(p + '_'))) };
  console.log(`修正版待ち：${pend.length} 人` + (pend.length ? ' ' + pend.map((p) => `${p.selected}→${p.deployed}`).join(' ') : '') + `／読み込んだシート ${report.pending.loadedPendingSheets.length} 件`);
}
report.errors = page.errors.slice();
await ctx.close();
await browser.close();
srv.close();

fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, `result-${FPS}.json`);
if (ONLY && fs.existsSync(file)) {
  // 指定したキャラだけやり直したとき：前回の結果の該当キャラを差し替える
  const prev = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const R of report.chars) { const i = prev.chars.findIndex((c) => c.id === R.id); if (i >= 0) prev.chars[i] = R; else prev.chars.push(R); }
  prev.errors = prev.errors.concat(report.errors);
  report.chars = prev.chars; report.pending = prev.pending; report.errors = prev.errors;
}
fs.writeFileSync(file, JSON.stringify(report, null, 1));
const allShown = report.chars.reduce((a, R) => a + Object.values(R.shown).reduce((s, v) => s + Number(v.split('/')[0]), 0), 0);
const allN = report.chars.reduce((a, R) => a + Object.values(R.sheets).reduce((s, v) => s + v, 0), 0);
console.log(`■ ${FPS}fps：${report.chars.length} 人・表示されたコマ ${allShown} / ${allN}・JS エラー ${report.errors.length} → ${path.relative(ROOT, file)}`);
const bad = report.errors.length || report.chars.some((R) => Object.values(R.checks).some((v) => !v) || R.draw.other > 0)
  || (report.pending && (report.pending.runs.some((p) => p.deployed !== 'n_lio') || report.pending.loadedPendingSheets.length));
process.exit(bad ? 1 : 0);
