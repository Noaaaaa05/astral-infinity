// =============================================================
// 通常モンスター 16 体の戦闘モーション（正式アニメーション）のプレイテスト（iPhone 13 の画面サイズ・Chromium）
//   node tests/playtest/monster-motion.mjs                 … 60fps で全 16 体・全 192 動作を確認し、結果を JSON で出力
//   node tests/playtest/monster-motion.mjs --fps 30        … 30fps で同じ確認
//   node tests/playtest/monster-motion.mjs --only slime,bat … 指定した敵だけ（前回の結果の該当分を差し替える）
//   node tests/playtest/monster-motion.mjs --shots         … 動作ごとに敵のまわりを撮る（→ tools/make-monster-sheet.py）
//   node tests/playtest/monster-motion.mjs --load          … 大量出現（260 体）の負荷だけを測る（正式アニメーションあり／1 枚絵）
//
// 確認すること（敵ごと。ゲームの戦闘・AI・報酬は一切変えず、テスト側で敵を置く・止める・倒すだけ）：
//   ・12 動作のシートがすべて読み込まれ、どの動作も全コマが順番に表示されるか（コマの時間は JSON の preview_frame_ms）
//   ・プレイヤーの右にいるとき・左にいるときに、画面上の向きがプレイヤーの方を向くか（逃げる敵は走っていく向き）
//   ・体当たり：接触ダメージが入った瞬間に「当たるコマ」が出ているか（通常＝attack、エリート＝special など）
//   ・射撃：弾が出た瞬間（shootT・cast が戻った瞬間）に「放つコマ」が出ているか、その前に予備動作が出ていたか
//   ・突進（溜め・突進・休み）・自爆（点滅）・瞬間移動（消える・現れる）・逃走（逃げられたとき）が敵の状態と合っているか
//   ・被弾：被弾モーションが出て、続けて当たっても間隔を空けるか
//   ・撃破：死亡 → 消滅が 1 回だけ（敵 1 体に消滅演出 1 つ）順番に再生され、立ち上がらないか。経験値・ゴールド・宝箱などの報酬が出るか
//   ・出現：画面内で生まれた敵（イベント・分裂）が出現モーションから始まるか
//   ・プレイヤーが倒れたとき、勝ち誇る動作（taunt）が出るか
//   ・JS エラーが無いか
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, serve, newPage, go, st, wait, ROOT } from '../lib/harness.mjs';
import { MONSTER_MOTIONS, MONSTER_ACTS, usedMonsterActs } from '../../js/data/monsterMotions.js';
import { ENEMIES } from '../../js/data/enemies.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const FPS = Number(arg('--fps') || 60);
const SHOTS = process.argv.includes('--shots');
const LOAD = process.argv.includes('--load');
const ONLY = arg('--only') ? arg('--only').split(',') : null;
const IDS = Object.keys(MONSTER_MOTIONS).filter((id) => !ONLY || ONLY.includes(id));
const OUT = path.join(ROOT, 'docs/playtest/monster-motion');
const SHOT_DIR = path.join(ROOT, 'tests/e2e/out/monster-motion', String(FPS));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const info = (id, a) => { const e = MANIFEST['manim/' + id + '_' + a]; return e ? { n: e.frames, ms: e.ms } : null; };

const srv = await serve();
const browser = await chromium.launch();

/** 戦闘を始める（ステージ 1）。敵の出現・ステージクリアを止め、主人公の武器を止め、表示を記録する */
async function startBattle(page, fps) {
  await st(page, (fps) => { const s = window.__app.state; s.tutorial.battleHint = true; s.settings.fps = fps; s.settings.quality = 'high'; }, fps);
  await go(page, 'home'); await wait(250);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.renderer);
  await wait(600);
  await st(page, async () => {
    const C = window.__battle, b = C.b, R = C.renderer;
    const MA = await import('/js/render/monsterAnimator.js');
    window.__inp = { x: 0, y: 0 };
    C.readInput = () => window.__inp;
    b.updateSpawner = () => {};
    b.checkObjective = () => {};
    for (const e of b.enemies) e.dead = true;
    window.__hold = () => { for (const w of b.weapons) { w.cdT = 1e9; w.tickT = 1e9; } for (const pr of b.projs) pr.dead = true; };
    window.__hold();
    b.player.buffs.invuln = 1e9;
    // 倒す：エンジンの更新の中（敵の更新のあと）で倒す。ゲームと同じく、倒れた敵を描画が 1 回見てから取り除かれる
    window.__killQ = [];
    const ue = b.updateEnemies.bind(b);
    b.updateEnemies = (dt) => {
      ue(dt);
      while (window.__killQ.length) { const id = window.__killQ.shift(); const e = b.enemies.find((k) => k.id === id && !k.dead); if (e) { e.hp = 0; b.killEnemy(e); } }
    };
    // ---- 記録 ----
    const M = window.__M = { rf: 0, track: new Map(), shots: [], strikes: [], corpses: new Map(), adds: {}, tp: new Map(), hurtPrev: 0, hurtNow: false, bul: 0, tel: 0 };
    const rr = R.render.bind(R);
    R.render = (bb, dt) => {
      // 倒した敵の経験値でレベルアップしたら、選択画面を自動で閉じる（一時停止したままにしない。報酬の確認は落ちた経験値で行う）
      if (bb.awaitingChoice && C.pickChoice) C.pickChoice(0);
      if (bb.chestOpen && bb.closeChest) { bb.closeChest(); const m = C.ui && C.ui.hud.querySelector('.bmodal.chest'); if (m) m.remove(); }
      M.rf++;
      const h = bb.player.hurtT || 0;
      M.hurtNow = h > M.hurtPrev + 0.01; M.hurtPrev = h;
      M.newBul = bb.ebullets.length - M.bul; M.bul = bb.ebullets.length;
      M.newTel = bb.telegraphs.length - M.tel; M.tel = bb.telegraphs.length;
      return rr(bb, dt);
    };
    const ms = R.monsterSprite.bind(R);
    R.monsterSprite = (e, vis) => {
      const sp = ms(e, vis);
      const m = e.ma, L = M.track.get(e.id);
      if (L && m) {
        const p = b.player;
        const real = !!sp && m.sa === m.act;
        const sheetFace = m.spec.facing === 'left' ? -1 : 1;
        const drawn = sheetFace * (R.mon.flipOf(e, m) ? -1 : 1);
        L.push({ rf: M.rf, act: m.act, f: m.f, pr: m.prio, real, drawn, toP: Math.sign(p.x - e.x), vx: Math.round(m.vx), st: e.state, x: Math.round(e.x), y: Math.round(e.y), t: +b.t.toFixed(3) });
        if (L.length > 3000) L.splice(0, 1000);
        // 弾・魔法陣が出た瞬間（エンジンの値が戻った瞬間）に表示しているコマ
        const T = M.tp.get(e.id) || { st: e.shootT, cs: e.cast || 0 };
        if (e.shootT > T.st + 0.2) M.shots.push({ id: e.id, type: e.type, elite: e.elite, kind: 'shoot', act: m.act, f: m.f, prev: L.length > 1 ? [L[L.length - 2].act, L[L.length - 2].f] : null, newBul: M.newBul, rf: M.rf });
        if ((e.cast || 0) > T.cs + 0.2) M.shots.push({ id: e.id, type: e.type, elite: e.elite, kind: 'cast', act: m.act, f: m.f, prev: L.length > 1 ? [L[L.length - 2].act, L[L.length - 2].f] : null, newTel: M.newTel, rf: M.rf });
        T.st = e.shootT; T.cs = e.cast || 0; M.tp.set(e.id, T);
        // 接触ダメージが入った瞬間（触れている敵）に表示しているコマ
        if (M.hurtNow) {
          const gap = Math.hypot(e.x - p.x, e.y - p.y) - (e.r + p.r);
          if (gap < 3) M.strikes.push({ id: e.id, type: e.type, elite: e.elite, act: m.act, f: m.f, gap: +gap.toFixed(1), striker: R.mon.hitBy === e, rf: M.rf });
        }
      }
      return sp;
    };
    const ac = R.addCorpse.bind(R);
    R.addCorpse = (e, bb) => {
      const n0 = R.corpses.length, seen = e.corpseOf === e.id;
      ac(e, bb);
      if (!seen && M.track.has(e.id)) M.adds[e.id] = (M.adds[e.id] || 0) + (R.corpses.length > n0 ? 1 : 0);
      if (R.corpses.length > n0) R.corpses[R.corpses.length - 1].__id = e.id;
    };
    const av = R.addVanish.bind(R);
    R.addVanish = (v) => { const n0 = R.corpses.length; av(v); if (R.corpses.length > n0) R.corpses[R.corpses.length - 1].__id = v.e.id; };
    const cf = { act: null, f: 0, k: 0, alpha: 1 };
    const dc = R.drawMonsterCorpse.bind(R);
    R.drawMonsterCorpse = (g, c) => {
      if (c.__id !== undefined && M.track.has(c.__id)) {
        const F = MA.corpseFrame(c.mon.acts, c.kind, c.t, cf);
        const L = M.corpses.get(c.__id) || [];
        if (F) L.push({ rf: M.rf, kind: c.kind, act: F.act, f: F.f, x: Math.round(c.x), y: Math.round(c.y) });
        M.corpses.set(c.__id, L);
      }
      return dc(g, c);
    };
  });
  await wait(200);
}

/** 敵を 1 体置いて記録を始める。opt：elite / dx,dy（プレイヤーからの位置）/ still（動かない・攻撃しない）/ keepAtk */
const spawn = (page, type, opt = {}) => st(page, ([type, opt]) => {
  const b = window.__battle.b, p = b.player, M = window.__M;
  const e = b.spawnEnemy(type, p.x + (opt.dx ?? 120), p.y + (opt.dy ?? 0), { elite: !!opt.elite, force: true });
  if (!e) return null;
  if (opt.still) { e.speed = 0; e.atk = 0; e.shootT = 1e9; e.stateT = 1e9; e.kbRes = 1; }
  if (opt.tough) { e.hp = e.maxHp = 1e12; if (e.life > 0) e.life = 1e9; } // 宝ゴブリンが時間切れで逃げないように（逃走の確認では短くする）
  M.track.set(e.id, []);
  return e.id;
}, [type, opt]);
const killAll = (page) => st(page, () => { const b = window.__battle.b; for (const e of b.enemies) if (!e.dead) { e.dead = true; } });
const enemy = (page, id, fn, a) => st(page, ([id, src, a]) => { const e = window.__battle.b.enemies.find((x) => x.id === id && !x.dead); if (!e) return null; return (new Function('e', 'b', 'R', 'a', src))(e, window.__battle.b, window.__battle.renderer, a); }, [id, fn, a]);
const track = (page, id) => st(page, (id) => window.__M.track.get(id) || [], id);
const corpses = (page, id) => st(page, (id) => ({ frames: window.__M.corpses.get(id) || [], adds: window.__M.adds[id] || 0 }), id);
const speed = (page, v) => st(page, (v) => { window.__gameSpeed = v; }, v);

/** 敵のまわりの静止画（足元から上へ、敵の大きさの 1.6 倍） */
async function monShot(page, id, file, corpse = false) {
  if (!SHOTS) return;
  const g = await st(page, async ([id, corpse]) => {
    const C = window.__battle, R = C.renderer, b = C.b;
    const Mo = await import('/js/render/motion.js');
    let x, y, size;
    if (corpse) { const c = R.corpses.find((k) => k.__id === id); if (!c) return null; x = c.x; y = c.y + (c.fall || 0) * 0.5; size = c.size; }
    else { const e = b.enemies.find((k) => k.id === id); if (!e) return null; const vis = Mo.enemyVis(e); x = e.x; size = vis.size; y = e.y + e.r * vis.foot; }
    const s = R.worldToScreen(x, y);
    return { x: s.x, y: s.y, z: R.zoom, size };
  }, [id, corpse]);
  if (!g) return;
  const vp = page.viewportSize();
  const w = Math.max(90, g.size * g.z * 1.6), h = w;
  const clip = { x: Math.max(0, g.x - w / 2), y: Math.max(0, g.y - h * 0.82), width: w, height: h };
  clip.width = Math.min(clip.width, vp.width - clip.x); clip.height = Math.min(clip.height, vp.height - clip.y);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, clip });
}
/** 条件に合うまでゲームを遅くして待ち、合ったら止めて撮る */
async function shotWhen(page, id, file, cond, ms = 3000, corpse = false) {
  if (!SHOTS) return null;
  await speed(page, 0.2);
  const t0 = Date.now();
  let hit = null;
  while (Date.now() - t0 < ms) {
    hit = await st(page, ([id, src, corpse]) => {
      const M = window.__M;
      const L = corpse ? M.corpses.get(id) : M.track.get(id);
      const last = L && L.length ? L[L.length - 1] : null;
      return last && (new Function('r', 'return (' + src + ')(r)'))(last) ? last : null;
    }, [id, cond.toString(), corpse]);
    if (hit) break;
    await wait(8);
  }
  await speed(page, 0);
  await wait(80);
  await monShot(page, id, file, corpse);
  await speed(page, 1);
  return hit;
}

/** 記録から、ある動作で表示されたコマの並び（同じコマの連続はまとめる）。prio を渡すとその優先度で再生した分だけ */
function framesOf(L, act, from = 0, prio = null) {
  const out = [];
  for (const r of L) { if (r.rf < from || r.act !== act || (prio !== null && r.pr !== prio)) continue; if (!out.length || out[out.length - 1] !== r.f) out.push(r.f); }
  return out;
}
/** 倒す（エンジンの更新の中で）。倒れるまで待つ */
async function kill(page, id) {
  await st(page, (id) => { window.__killQ.push(id); }, id);
  for (let i = 0; i < 40; i++) { const dead = await st(page, (id) => !window.__battle.b.enemies.some((k) => k.id === id && !k.dead), id); if (dead) return; await wait(25); }
}
const fullRun = (seq, n) => { for (let i = 0; i < n; i++) if (!seq.includes(i)) return false; for (let i = 1; i < seq.length; i++) if (seq[i] < seq[i - 1]) return false; return true; };

async function runMonster(page, id) {
  const S = MONSTER_MOTIONS[id], def = ENEMIES[id];
  const R = { id, name: def.name, src: S.src, ai: def.ai, facing: S.facing, used: usedMonsterActs(id), acts: {}, facingCheck: {}, sync: {}, checks: {} };
  const dir = path.join(SHOT_DIR, id);
  await killAll(page); await wait(150);
  // ---- 読み込み ----
  R.loaded = await st(page, async ([id, acts]) => {
    const A = await import('/js/render/assets.js');
    const t0 = performance.now();
    for (;;) {
      const ok = acts.filter((a) => A.assetImage('manim', id + '_' + a));
      if (ok.length === acts.length || performance.now() - t0 > 8000) return ok.length;
      await new Promise((r) => setTimeout(r, 50));
    }
  }, [id, MONSTER_ACTS]);
  // ---- 全動作の全コマ（止めた敵に 1 回ずつ再生させる）----
  const eid = await spawn(page, id, { still: true, tough: true, dx: 110, dy: -30 });
  await wait(900); // 出現モーションが終わるまで
  for (const act of MONSTER_ACTS) {
    if (act === 'death' || act === 'despawn') continue;
    const I = info(id, act);
    const rf0 = await st(page, () => window.__M.rf);
    await enemy(page, eid, 'R.mon.play(e.ma, a, 9); return true;', act);
    if (SHOTS) {
      const mid = Math.floor(I.n / 2);
      await shotWhen(page, eid, path.join(dir, act + '.png'), new Function('r', `return r.act === '${act}' && r.f === ${mid}`));
    }
    await wait(I.n * I.ms * (SHOTS ? 1.4 : 1.2) + 250);
    const L = await track(page, eid);
    const seq = framesOf(L, act, rf0, 9);
    const recs = L.filter((r) => r.rf >= rf0 && r.act === act && r.pr === 9);
    R.acts[act] = { n: I.n, ms: I.ms, seq, all: fullRun(seq, I.n), real: recs.every((r) => r.real), ms_total: recs.length ? +(recs[recs.length - 1].t - recs[0].t).toFixed(3) : 0 };
  }
  // ---- 向き（右・左。止めた敵を左右に置き直して待機させる）----
  for (const side of [1, -1]) {
    await enemy(page, eid, 'e.x = b.player.x + a * 120; e.y = b.player.y - 20; e.ma.px = e.x; e.ma.py = e.y; R.mon.play(e.ma, "move", 9, { loop: true }); return true;', side);
    await wait(350);
    if (SHOTS) await shotWhen(page, eid, path.join(dir, 'move-' + (side > 0 ? 'right' : 'left') + '.png'), () => true, 200);
    const L = await track(page, eid);
    const last = L.slice(-6);
    // 逃げる敵（宝ゴブリン）は走っていく向きを向く。止めても左右にふらつく（エンジンの逃走は横揺れ 40/秒）ので、動いている向きと比べる
    const want = (r) => (def.ai === 'flee' && Math.abs(r.vx) > 8 ? Math.sign(r.vx) : -side);
    R.facingCheck[side > 0 ? 'enemyRight' : 'enemyLeft'] = { expect: def.ai === 'flee' ? 'move' : -side, drawn: [...new Set(last.map((r) => r.drawn))], ok: last.length > 0 && last.every((r) => r.drawn === want(r)) };
  }
  await enemy(page, eid, 'e.ma.prio = 0; e.ma.loop = false; return true;');
  // ---- 被弾（続けて当たっても間隔を空ける）----
  {
    const rf0 = await st(page, () => window.__M.rf);
    await enemy(page, eid, 'b.hit(e, 1e-6, { noText: true }); return true;');
    await wait(120);
    await enemy(page, eid, 'b.hit(e, 1e-6, { noText: true }); return true;');
    await wait(700);
    const L = await track(page, eid);
    const seq = framesOf(L, 'hurt', rf0);
    let starts = 0;
    for (let i = 0; i < seq.length; i++) if (seq[i] === 0 && (i === 0 || seq[i - 1] !== 0)) starts++;
    R.checks.hurt = { seq, starts, ok: seq.length > 0 && seq[0] === 0 && starts === 1 && fullRun(seq, info(id, 'hurt').n) };
  }
  // ---- 撃破：死亡 → 消滅が 1 回だけ。報酬 ----
  {
    const before = await st(page, (id) => { const b = window.__battle.b; return { kills: b.kills, mine: b.enemyKills[id] || 0, xp: b.pickups.filter((k) => k.type === 'xp').length }; }, id);
    const exp = await enemy(page, eid, 'return { xp: e.xp };');
    await kill(page, eid);
    if (SHOTS) {
      await shotWhen(page, eid, path.join(dir, 'death.png'), new Function('r', `return r.act === 'death' && r.f === ${Math.floor(info(id, 'death').n / 2)}`), 3000, true);
      await shotWhen(page, eid, path.join(dir, 'despawn.png'), new Function('r', 'return r.act === "despawn" && r.f === 1'), 3000, true);
    }
    const D = info(id, 'death'), V = info(id, 'despawn');
    await wait((D.n * D.ms + V.n * V.ms) * (SHOTS ? 1.3 : 1) + 400);
    const after = await st(page, (id) => { const b = window.__battle.b; return { kills: b.kills, mine: b.enemyKills[id] || 0, xpVals: b.pickups.filter((k) => k.type === 'xp').map((k) => k.value) }; }, id);
    const c = await corpses(page, eid);
    const dseq = framesOf(c.frames, 'death'), vseq = framesOf(c.frames, 'despawn');
    const order = c.frames.map((r) => r.act);
    const back = order.indexOf('despawn') >= 0 && order.slice(order.indexOf('despawn')).includes('death');
    const still = await st(page, (id) => window.__battle.renderer.corpses.some((k) => k.__id === id), eid);
    R.checks.death = { death: dseq, despawn: vseq, corpses: c.adds, deathAll: fullRun(dseq, D.n), despawnAll: fullRun(vseq, V.n), noRise: !back, removed: !still, ok: c.adds === 1 && fullRun(dseq, D.n) && fullRun(vseq, V.n) && !back && !still };
    // 倒した数はその種類の撃破数で数える（分裂ゼリーの子が巻き添えで倒れても数がずれないように）
    R.checks.reward = { kills: after.mine - before.mine, killsAll: after.kills - before.kills, xpDropped: after.xpVals.includes(exp ? exp.xp : -1), ok: after.mine - before.mine === 1 && after.kills > before.kills && after.xpVals.includes(exp ? exp.xp : -1) };
    // 死亡・消滅の全コマ（R.acts にも載せる）
    R.acts.death = { n: D.n, ms: D.ms, seq: dseq, all: fullRun(dseq, D.n), real: true };
    R.acts.despawn = { n: V.n, ms: V.ms, seq: vseq, all: fullRun(vseq, V.n), real: true };
  }
  // ---- 出現（画面内で生まれた敵）----
  {
    const sid = await spawn(page, id, { still: true, tough: true, dx: -100, dy: 40 });
    await wait(info(id, 'spawn').n * info(id, 'spawn').ms + 300);
    const L = await track(page, sid);
    const first = L.length ? L[0].act : null;
    const seq = framesOf(L, 'spawn');
    R.checks.spawn = { first, seq, ok: first === 'spawn' && fullRun(seq, info(id, 'spawn').n) };
    await enemy(page, sid, 'e.dead = true; return true;');
  }
  await killAll(page); await wait(200);
  // ---- 動きと攻撃の同期（敵の AI のまま）----
  if (S.strike) {
    for (const elite of [false, true]) {
      const sk = elite && S.eliteStrike ? S.eliteStrike : S.strike;
      await st(page, () => { const p = window.__battle.b.player; p.buffs.invuln = 0; p.iframes = 0; p.shield = false; p.maxHp = p.hp = 1e12; window.__M.strikes.length = 0; });
      const sid = await spawn(page, id, { elite, tough: true, dx: 90, dy: 10 });
      await enemy(page, sid, 'e.shootT = 1e9; e.stateT = 1e9; return true;'); // 撃つ・突進する・自爆する敵は体当たりだけを見る
      const t0 = Date.now();
      let hits = [];
      while (Date.now() - t0 < 9000) {
        await wait(250);
        hits = await st(page, (sid) => window.__M.strikes.filter((s) => s.id === sid), sid);
        if (hits.length >= 3) break;
        // 寄ってこない敵（周回・距離を取る）にはプレイヤーから近づく
        await st(page, (sid) => { const b = window.__battle.b, e = b.enemies.find((k) => k.id === sid); if (e) { const p = b.player, d = Math.hypot(e.x - p.x, e.y - p.y) || 1; window.__inp = d > 30 ? { x: (e.x - p.x) / d, y: (e.y - p.y) / d } : { x: 0, y: 0 }; } }, sid);
        // それでも触れない（周回する鬼火など）ときは、敵をプレイヤーに触れる位置へ置く（当たるかどうかはエンジンが決める）
        if (!hits.length && Date.now() - t0 > 4500) await st(page, (sid) => { const b = window.__battle.b, e = b.enemies.find((k) => k.id === sid); if (e) { const p = b.player, d = Math.hypot(e.x - p.x, e.y - p.y) || 1, k = (e.r + p.r - 6) / d; e.x = p.x + (e.x - p.x) * k; e.y = p.y + (e.y - p.y) * k; } }, sid);
      }
      await st(page, () => { window.__inp = { x: 0, y: 0 }; const p = window.__battle.b.player; p.buffs.invuln = 1e9; });
      const L = await track(page, sid);
      const strikers = hits.filter((h) => h.striker);
      const okHits = strikers.filter((h) => h.act === sk.act && h.f === sk.at);
      // 当たる前に予備動作（at より前のコマ）が出ていたか
      const wind = L.some((r) => r.act === sk.act && r.f < sk.at);
      if (SHOTS) {
        const sid2 = sid;
        await shotWhen(page, sid2, path.join(dir, (elite ? 'elite-' : '') + 'strike.png'), new Function('r', `return r.act === '${sk.act}' && r.f === ${sk.at}`), 4000);
      }
      R.sync[elite ? 'eliteStrike' : 'strike'] = { act: sk.act, at: sk.at, hits: strikers.length, matched: okHits.length, windup: wind, samples: strikers.slice(0, 4).map((h) => h.act + ':' + h.f), ok: strikers.length > 0 && okHits.length === strikers.length };
      await enemy(page, sid, 'e.dead = true; return true;');
      await killAll(page); await wait(150);
    }
  }
  if (S.shot) {
    for (const elite of [false, true]) {
      const sp = elite && S.eliteShot ? S.eliteShot : S.shot;
      await st(page, () => { window.__M.shots.length = 0; });
      const dist = def.ai === 'ranged' ? 230 : def.ai === 'spore' ? 150 : 200;
      const sid = await spawn(page, id, { elite, tough: true, dx: dist * 0.8, dy: -dist * 0.5 });
      await enemy(page, sid, 'e.atk = 0; return true;');
      const t0 = Date.now();
      let shots = [];
      while (Date.now() - t0 < 12000) { await wait(300); shots = await st(page, (sid) => window.__M.shots.filter((s) => s.id === sid), sid); if (shots.length >= 3) break; }
      const L = await track(page, sid);
      const ok = shots.filter((s) => s.act === sp.act && s.f === sp.at);
      const wound = shots.filter((s) => s.prev && s.prev[0] === sp.act && s.prev[1] === sp.at - 1);
      // 瞬間移動（呪術師）：位置が大きく飛んだあとに出現モーション、元の位置に消える演出
      let tele = null;
      if (S.teleport) {
        let jumps = 0, spawnAfter = 0;
        for (let i = 1; i < L.length; i++) {
          if (Math.hypot(L[i].x - L[i - 1].x, L[i].y - L[i - 1].y) > 60) { jumps++; if (L[i].act === 'spawn') spawnAfter++; }
        }
        const van = await st(page, (sid) => (window.__M.corpses.get(sid) || []).filter((r) => r.kind === 'vanish').length, sid);
        tele = { jumps, spawnAfter, vanishFrames: van, ok: jumps === spawnAfter && (jumps === 0 || van > 0) };
      }
      if (SHOTS) await shotWhen(page, sid, path.join(dir, (elite ? 'elite-' : '') + 'shot.png'), new Function('r', `return r.act === '${sp.act}' && r.f === ${sp.at}`), 6000);
      R.sync[elite ? 'eliteShot' : 'shot'] = {
        act: sp.act, at: sp.at, shots: shots.length, matched: ok.length, windupBefore: wound.length, bullets: shots.map((s) => s.newBul ?? s.newTel), samples: shots.slice(0, 4).map((s) => s.act + ':' + s.f), teleport: tele,
        ok: shots.length > 0 && ok.length === shots.length && (!tele || tele.ok),
      };
      await enemy(page, sid, 'e.dead = true; return true;');
      await killAll(page); await wait(150);
    }
  }
  if (def.ai === 'charger') {
    for (const elite of [false, true]) {
      const sid = await spawn(page, id, { elite, tough: true, dx: 200, dy: 0 });
      await enemy(page, sid, 'e.atk = 0; return true;');
      await wait(6500);
      const L = await track(page, sid);
      const by = (st) => L.filter((r) => r.st === st);
      const pct = (arr, act) => (arr.length ? arr.filter((r) => r.act === act).length / arr.length : 0);
      // 出現の途中に溜めへ入ったときは、出現を終えてから溜めの動作（残り時間に合わせて）。出現のコマは数えない
      const aim = by('aim').filter((r) => r.act !== 'spawn'), dash = by('dash'), rest = by('rest');
      R.sync[elite ? 'eliteCharge' : 'charge'] = {
        aim: { n: aim.length, act: S.aim, pct: +pct(aim, S.aim).toFixed(2), frames: framesOf(aim, S.aim) }, dash: { n: dash.length, pct: +pct(dash, 'run').toFixed(2) }, rest: { n: rest.length, act: S.rest, pct: +pct(rest, S.rest).toFixed(2) },
        ok: aim.length > 0 && pct(aim, S.aim) >= 0.9 && pct(dash, 'run') >= 0.9 && pct(rest, S.rest) >= 0.8,
      };
      if (SHOTS && !elite) await shotWhen(page, sid, path.join(dir, 'charge-aim.png'), (r) => r.st === 'aim' && r.f >= 3, 6000);
      if (SHOTS && !elite) await shotWhen(page, sid, path.join(dir, 'charge-dash.png'), (r) => r.st === 'dash', 6000);
      await enemy(page, sid, 'e.dead = true; return true;');
      await killAll(page); await wait(150);
    }
  }
  if (def.ai === 'bomber') {
    for (const elite of [false, true]) {
      const sp = elite && S.eliteFuse ? S.eliteFuse : S.fuse;
      const sid = await spawn(page, id, { elite, dx: 110, dy: 0 });
      if (SHOTS && !elite) await shotWhen(page, sid, path.join(dir, 'fuse.png'), (r) => r.st === 'fuse' && r.f >= 3, 5000);
      await wait(3500);
      const L = await track(page, sid);
      const fuse = L.filter((r) => r.st === 'fuse');
      const c = await corpses(page, sid);
      R.sync[elite ? 'eliteFuse' : 'fuse'] = {
        act: sp.act, n: fuse.length, pct: fuse.length ? +(fuse.filter((r) => r.act === sp.act).length / fuse.length).toFixed(2) : 0, frames: framesOf(fuse, sp.act), corpse: c.adds, deathFrames: framesOf(c.frames, 'death'),
        ok: fuse.length > 0 && fuse.filter((r) => r.act === sp.act).length / fuse.length >= 0.9 && framesOf(fuse, sp.act).includes(sp.at) && c.adds === 1,
      };
      await killAll(page); await wait(150);
    }
  }
  if (def.ai === 'flee') {
    // 逃走：走っていく向き。逃げられたとき：出現の逆再生で消える（報酬なし）
    const sid = await spawn(page, id, { dx: 60, dy: 30 });
    await wait(1400);
    const L = await track(page, sid);
    const moving = L.filter((r) => r.act === 'run' && Math.abs(r.vx) > 20);
    const faceOk = moving.filter((r) => r.drawn === Math.sign(r.vx)).length;
    const before = await st(page, () => window.__battle.b.pickups.length);
    await enemy(page, sid, 'e.life = 0.05; return true;');
    if (SHOTS) await shotWhen(page, sid, path.join(dir, 'escape.png'), (r) => r.kind === 'vanish' && r.f === 2, 3000, true);
    await wait(900);
    const after = await st(page, () => window.__battle.b.pickups.length);
    const c = await corpses(page, sid);
    const van = c.frames.filter((r) => r.kind === 'vanish').map((r) => r.f);
    R.sync.flee = { runPct: L.length ? +(L.filter((r) => r.act === 'run').length / L.length).toFixed(2) : 0, faceSamples: moving.length, faceOk, escapeFrames: [...new Set(van)], noReward: after === before, ok: moving.length > 0 && faceOk === moving.length && van.length > 0 && van[0] >= van[van.length - 1] && after === before };
    // 倒したとき：ゴールド 60・ダイヤ・宝箱
    const sid2 = await spawn(page, id, { dx: 80, dy: -40 });
    const pre = await st(page, () => window.__battle.b.pickups.length);
    await kill(page, sid2);
    const drops = await st(page, (pre) => window.__battle.b.pickups.slice(pre).map((k) => k.type + ':' + k.value), pre);
    R.checks.treasure = { drops, ok: drops.includes('gold:60') && drops.some((d) => d.startsWith('diamond:')) && drops.includes('chest:1') };
    await wait(1500);
    await killAll(page); await wait(150);
  }
  if (def.split) {
    const sid = await spawn(page, id, { still: true, dx: 90, dy: 0 });
    await wait(700);
    const ids0 = await st(page, () => window.__battle.b.enemies.map((e) => e.id));
    await st(page, ([sid, ids0]) => {
      // 分裂した小ゼリーを、生まれたフレームから記録する
      const b = window.__battle.b, M = window.__M;
      const sp = b.spawnEnemy.bind(b);
      b.spawnEnemy = (...a) => { const e = sp(...a); if (e) M.track.set(e.id, []); return e; };
      window.__unspawn = () => { b.spawnEnemy = sp; };
    }, [sid, ids0]);
    await kill(page, sid);
    await st(page, () => window.__unspawn());
    const kids = await st(page, ([ids0]) => { const M = window.__M, b = window.__battle.b; const k = b.enemies.filter((e) => !ids0.includes(e.id) && !e.dead); for (const e of k) M.track.set(e.id, []); return k.map((e) => e.id); }, [ids0]);
    await wait(900);
    const firsts = [];
    for (const k of kids) { const L = await track(page, k); firsts.push(L.length ? L[0].act : null); }
    R.sync.split = { children: kids.length, firstActs: firsts, ok: kids.length === (def.splitN || 2) && firsts.every((a) => a === 'spawn') };
    await killAll(page); await wait(150);
  }
  // ---- 合否 ----
  const playOk = MONSTER_ACTS.every((a) => R.acts[a] && R.acts[a].all && R.acts[a].real);
  const faceOk = R.facingCheck.enemyRight.ok && R.facingCheck.enemyLeft.ok;
  R.ok = R.loaded === 12 && playOk && faceOk && Object.values(R.checks).every((c) => c.ok) && Object.values(R.sync).every((c) => c.ok);
  return R;
}

/** プレイヤーが倒れたときの勝ち誇る動作（全種類をまとめて） */
async function runTaunt(page, ids) {
  await killAll(page); await wait(200);
  const tids = {};
  let i = 0;
  for (const id of ids) {
    const a = (i / ids.length) * Math.PI * 2; i++;
    tids[id] = await spawn(page, id, { still: true, tough: true, dx: Math.cos(a) * 150, dy: Math.sin(a) * 220 });
  }
  await wait(900);
  const rf0 = await st(page, () => window.__M.rf);
  await st(page, () => { const b = window.__battle.b, p = b.player; p.buffs.invuln = 0; p.iframes = 0; p.shield = false; p.hp = 1; p.reviveUsed = true; b.hurtPlayer(1e15, p.x, p.y); });
  await wait(1300);
  const res = {};
  for (const id of ids) {
    const want = MONSTER_MOTIONS[id].taunt;
    const L = await track(page, tids[id]);
    const acts = [...new Set(L.filter((r) => r.rf >= rf0).map((r) => r.act))];
    res[id] = { want, acts, ok: !want || acts.includes(want) };
  }
  return res;
}

/** 大量出現の負荷：260 体（16 種）を画面の内外に置き、主人公の武器で倒し続ける。正式アニメーションあり／なし（1 枚絵） */
async function loadTest(fps) {
  const out = {};
  for (const mode of ['motion', 'static']) {
    const { ctx, page } = await newPage(browser, srv.base, devices['iPhone 13'], { deviceScaleFactor: 2 });
    await startBattle(page, fps);
    await st(page, ([mode, ids]) => {
      const C = window.__battle, b = C.b, R = C.renderer, p = b.player;
      if (mode === 'static') R.mon.table = () => null;
      for (const w of b.weapons) { w.cdT = 0.2; w.tickT = 0.2; }
      b.maxEnemies = 400;
      // 倒されたら同じ数だけ補充（常に 260 体前後）
      const keep = () => { let n = b.enemies.filter((e) => !e.dead).length; let k = 0; while (n < 260) { const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 420; const e = b.spawnEnemy(ids[k++ % ids.length], p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 1.4, { force: true }); if (!e) break; n++; } };
      b.updateSpawner = keep;
      keep();
      window.__inp = { x: 0, y: 0 };
      C.readInput = () => ({ x: Math.cos(b.t * 0.7), y: Math.sin(b.t * 0.7) });
    }, [mode, Object.keys(MONSTER_MOTIONS)]);
    await wait(2500);
    await st(page, () => { const C = window.__battle; C.frameMs = undefined; window.__fr = []; const R = C.renderer; const r0 = R.render.bind(R); R.render = (b, dt) => { const t = performance.now(); const o = r0(b, dt); window.__fr.push(performance.now() - t); return o; }; });
    const k0 = await st(page, () => window.__battle.b.kills);
    await wait(6000);
    const r = await st(page, () => {
      const C = window.__battle, b = C.b, R = C.renderer, F = window.__fr.slice().sort((a, c) => a - c);
      const q = (x) => +F[Math.min(F.length - 1, Math.floor(F.length * x))].toFixed(2);
      return { enemies: b.enemies.filter((e) => !e.dead).length, fps: +C.fps.toFixed(1), frameMs: +C.frameMs.toFixed(2), renderMs: { p50: q(0.5), p95: q(0.95), max: q(0.999) }, corpses: R.corpses.length, frames: F.length };
    });
    r.kills = (await st(page, () => window.__battle.b.kills)) - k0;
    r.errors = page.errors.slice();
    out[mode] = r;
    await ctx.close();
  }
  return out;
}

// =============================================================
const result = { fps: FPS, device: 'iPhone 13 (390×844, deviceScaleFactor 2, 画質「高」)', monsters: {}, taunt: null, load: null, errors: [] };
if (LOAD) {
  result.load = await loadTest(FPS);
  console.log(JSON.stringify(result.load, null, 1));
} else {
  const { page } = await newPage(browser, srv.base, devices['iPhone 13'], { deviceScaleFactor: 2 });
  await startBattle(page, FPS);
  for (const id of IDS) {
    const t0 = Date.now();
    const R = await runMonster(page, id);
    result.monsters[id] = R;
    const bad = [];
    for (const [a, v] of Object.entries(R.acts)) if (!v.all || !v.real) bad.push(a);
    for (const [k, v] of Object.entries(R.checks)) if (!v.ok) bad.push(k);
    for (const [k, v] of Object.entries(R.sync)) if (!v.ok) bad.push(k);
    if (!R.facingCheck.enemyRight.ok || !R.facingCheck.enemyLeft.ok) bad.push('facing');
    console.log(`${R.ok ? 'OK ' : 'NG '} ${id.padEnd(10)} ${((Date.now() - t0) / 1000).toFixed(0)}s ${bad.join(' ')}`);
    await st(page, () => window.__hold());
  }
  result.taunt = await runTaunt(page, IDS);
  console.log('taunt', Object.entries(result.taunt).filter(([, v]) => !v.ok).map(([k]) => k).join(' ') || 'OK');
  result.errors = page.errors.slice();
  if (!ONLY) result.load = await loadTest(FPS);
}
console.log('errors', result.errors.length, result.errors.slice(0, 5));
fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, `result-${FPS}${LOAD ? '-load' : ''}.json`);
if (ONLY && fs.existsSync(file)) {
  const old = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(old.monsters, result.monsters);
  old.errors = result.errors;
  fs.writeFileSync(file, JSON.stringify(old, null, 1));
} else fs.writeFileSync(file, JSON.stringify(result, null, 1));
await browser.close();
srv.close();
