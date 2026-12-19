// =============================================================
// 巨大ボス 16 体（神域討伐）のプレイテスト（iPhone 13 の画面サイズ・Chromium）
//   node tests/playtest/giant-motion.mjs                  … 60fps で全 16 体を確認し、結果を JSON で出力
//   node tests/playtest/giant-motion.mjs --fps 30         … 30fps で同じ確認
//   node tests/playtest/giant-motion.mjs --only fire_dragon,hydra … 指定したボスだけ
//   node tests/playtest/giant-motion.mjs --shots          … 場面ごとの画面写真（WARNING・登場・予兆・第二形態・怒り・討伐）
//
// 確認すること（ボスごと。ゲームの戦闘・報酬は変えず、テスト側で時間を進める・攻撃を順に出させる・HP を減らすだけ）：
//   ・その動作のシート（manifest の ganim/{ボス}_{動作}）がすべて読み込まれ、どの動作も全コマが表示されるか
//   ・WARNING → 出現 → 登場演出（スキップ可）が出て、登場の間は攻撃してこないか
//   ・4 種の専用攻撃：予兆が出て、予兆が満ちた瞬間（判定）に攻撃の動作の「当たるコマ」が来ているか
//   ・第二形態（HP 50%）・怒り（HP 20%）が 1 回ずつ起き、切り替えの間はボスの予兆・弾が消えて主人公が無敵か
//   ・討伐：死亡 → 消滅の動作、討伐成功の表示、そのあと攻撃・召喚が出ないか。報酬が 1 回だけか（同じ戦闘の 2 回目は重複扱い）
//   ・ほかのボスのシートを手放しているか（メモリ）・JS エラーが無いか
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, serve, newPage, go, st, wait, ROOT } from '../lib/harness.mjs';
import { GIANT_BOSSES, GIANT_IDS, GIANT_STAGES } from '../../js/data/giantBosses.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const FPS = Number(arg('--fps') || 60);
const SHOTS = process.argv.includes('--shots');
const ONLY = arg('--only') ? arg('--only').split(',') : null;
const IDS = GIANT_IDS.filter((id) => !ONLY || ONLY.includes(id));
const OUT = path.join(ROOT, 'docs/playtest/giant-motion');
const SHOT_DIR = path.join(ROOT, 'tests/e2e/out/giant-motion', String(FPS));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const sheetsOf = (id) => Object.keys(MANIFEST).filter((k) => k.startsWith('ganim/' + id + '_')).map((k) => k.slice(6 + id.length + 1));

const srv = await serve();
const browser = await chromium.launch();
fs.mkdirSync(OUT, { recursive: true });
if (SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });

async function shot(page, name) {
  if (!SHOTS) return;
  await page.screenshot({ path: path.join(SHOT_DIR, name + '.png') });
}
/** 条件が満たされるまで待つ（ゲーム内の時間で進む） */
async function until(page, fn, ms = 8000, arg) {
  try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 50 }); return true; } catch (e) { return false; }
}

async function runBoss(page, id) {
  const stage = GIANT_STAGES.find((s) => s.giantBoss === id);
  const R = { id, name: GIANT_BOSSES[id].name, ok: true, problems: [] };
  const bad = (m) => { R.ok = false; R.problems.push(m); };
  await st(page, (fps) => {
    const s = window.__app.state; s.tutorial.battleHint = true; s.settings.fps = fps; s.settings.quality = 'high';
    s.progress.maxStage = Math.max(s.progress.maxStage || 0, 20);
  }, FPS);
  await go(page, 'home'); await wait(200);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: stage.id });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.renderer);
  await wait(400);
  // ---- 準備：主人公は無敵・武器は止める。記録の仕掛け ----
  await st(page, async (id) => {
    const C = window.__battle, b = C.b, Rr = C.renderer;
    const GR = await import('/js/render/giantRender.js');
    const AS = await import('/js/render/assets.js');
    window.__G = await import('/js/battle/giantAI.js');
    window.__inp = { x: 0, y: 0 };
    C.readInput = () => window.__inp;
    for (const e of b.enemies) e.dead = true;
    window.__hold = () => { for (const w of b.weapons) { w.cdT = 1e9; w.tickT = 1e9; } for (const pr of b.projs) pr.dead = true; };
    window.__hold();
    b.player.buffs.invuln = 1e9;
    const M = window.__M = { ev: {}, fires: [], frames: {}, frameMs: [], afterDeath: { tel: 0, bul: 0, sum: 0 }, transHit: 0 };
    const em = b.emit.bind(b);
    b.emit = (type, o) => { M.ev[type] = (M.ev[type] || 0) + 1; return em(type, o); };
    // 予兆が判定を出した瞬間（engine の updateTelegraphs の中）：そのときのボスの動作とコマ
    const ut = b.updateTelegraphs.bind(b);
    b.updateTelegraphs = (dt) => {
      const before = b.telegraphs.filter((t) => t.giant && !t.fired);
      ut(dt);
      const e = b.enemies.find((x) => x.giant && !x.dead);
      for (const t of before) {
        if (!t.fired || !e || !e.g || !e.g.act) continue;
        const a = e.g.act, ga = e.ga;
        if (Math.abs(a.t - a.hitT) > 0.05 || t.__rec) continue; // 動作の判定の瞬間（主の予兆）だけ
        t.__rec = true;
        const act = GR.resolveGiantAct(id, ga.act);
        const ent = AS.assetEntry('ganim', id + '_' + act);
        const n = ent ? ent.frames : 1;
        const f = GR.giantFrameIndex(n, ent && ent.ms, ga, b.t);
        M.fires.push({ atk: a.a.id, motion: a.a.motion, act, n, f, hitF: Math.floor(GR.HIT_FRAC * n), dt: +(b.t - ga.start - ga.hit).toFixed(3), hitDmg: t.dmg > 0 });
      }
    };
    // 描画ごと：表示したコマ（動作ごと）・処理時間・討伐後の攻撃
    const rr = Rr.render.bind(Rr);
    Rr.render = (bb, dt) => {
      if (bb.awaitingChoice && C.pickChoice) C.pickChoice(0);
      if (bb.chestOpen && bb.closeChest) { bb.closeChest(); const m = C.ui && C.ui.hud.querySelector('.bmodal.chest'); if (m) m.remove(); }
      window.__hold();
      const e = bb.enemies.find((x) => x.giant && !x.dead);
      if (e && e.ga) {
        const act = GR.resolveGiantAct(id, e.ga.act);
        const ent = AS.assetEntry('ganim', id + '_' + act);
        if (ent && AS.assetLoaded('ganim', id + '_' + act)) {
          const f = GR.giantFrameIndex(ent.frames, ent.ms, e.ga, bb.t);
          (M.frames[act] || (M.frames[act] = new Set())).add(f);
        }
        if (e.g && e.g.state === 'trans' && e.g.transT < 100 && (bb.telegraphs.some((t) => t.t >= 0 && t.owner === e.id) || bb.ebullets.some((x) => x.owner === e.id) || !(bb.player.iframes > 0))) { M.transHit++; if (!M.transEx) M.transEx = { tel: bb.telegraphs.map((t) => [t.shape, t.owner, t.giant, +t.t.toFixed(2), t.warn]), bul: bb.ebullets.map((x) => [x.kind, x.owner, x.t]) }; } // 本物の形態変化の間だけ（テストで AI を止めている間は除く）
      }
      const c = bb.giantCorpse;
      if (c) {
        const dEnt = AS.assetEntry('ganim', id + '_' + (GR.resolveGiantAct(id, 'death') || 'idle'));
        const dDur = dEnt.frames * dEnt.ms / 1000;
        const act = c.t < dDur ? GR.resolveGiantAct(id, 'death') : (AS.assetEntry('ganim', id + '_despawn') ? 'despawn' : null);
        if (act) {
          const ent = AS.assetEntry('ganim', id + '_' + act);
          const ga = act === 'despawn' ? { act, start: dDur, dur: Math.min(1.2, ent.frames * ent.ms / 1000), hit: 0, loop: false } : { act, start: 0, dur: dDur, hit: 0, loop: false };
          (M.frames['#' + act] || (M.frames['#' + act] = new Set())).add(GR.giantFrameIndex(ent.frames, ent.ms, ga, c.t));
        }
        M.afterDeath.tel = Math.max(M.afterDeath.tel, bb.telegraphs.length);
        M.afterDeath.bul = Math.max(M.afterDeath.bul, bb.ebullets.length);
        M.afterDeath.sum = Math.max(M.afterDeath.sum, bb.enemies.filter((x) => !x.dead && x.summonOf).length);
      }
      const t0 = performance.now();
      const out = rr(bb, dt);
      M.frameMs.push(performance.now() - t0);
      return out;
    };
    b.t = b.objective.at - 0.3; // 前哨戦を飛ばす（WARNING の直前へ）
  }, id);
  // ---- WARNING ----
  if (!(await until(page, () => document.querySelector('.giant-warn')))) bad('WARNING が出ない');
  await wait(900);
  await shot(page, id + '_1warn');
  const heldOther = await st(page, async (id) => {
    const AS = await import('/js/render/assets.js');
    return { held: AS.heldAssetCount('ganim'), own: Object.keys((await (await fetch('/assets/manifest.json')).json()).entries).filter((k) => k.startsWith('ganim/' + id + '_')).length };
  }, id);
  R.sheetsHeld = heldOther;
  if (heldOther.held > heldOther.own) bad('ほかのボスのシートを保持している（' + heldOther.held + ' > ' + heldOther.own + '）');
  // ---- 出現・登場演出 ----
  if (!(await until(page, () => window.__battle.b.enemies.some((e) => e.giant && !e.dead)))) { bad('ボスが出現しない'); return R; }
  await wait(500);
  await shot(page, id + '_2intro');
  const enter = await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant); return { state: e.g.state, tele: window.__battle.b.telegraphs.length }; });
  if (enter.state !== 'enter' && enter.state !== 'idle') bad('登場中の状態が ' + enter.state);
  if (enter.tele) bad('登場中に予兆が出た');
  if (!(await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant); return e && e.g.state !== 'enter'; }, 6000))) bad('登場演出が終わらない');
  // ---- シートの読み込み（その動作の全シート）----
  const loaded = await until(page, async (list) => {
    const AS = await import('/js/render/assets.js');
    return list.every((k) => AS.assetLoaded('ganim', k));
  }, 8000, sheetsOf(id).map((a) => id + '_' + a));
  if (!loaded) bad('読み込まれないシートがある');
  // ---- 専用攻撃を順に（第一形態 → 第二形態 → 怒り）----
  const atks = GIANT_BOSSES[id].attacks;
  const doAtk = async (a, label) => {
    await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); return e && !e.g.act && (e.g.state === 'idle' || e.g.state === 'move') && !e.g.queue.length; }, 8000);
    await st(page, (aid) => {
      const b = window.__battle.b, e = b.enemies.find((x) => x.giant && !x.dead);
      const a = e.g.def.attacks.find((x) => x.id === aid);
      // 相手との距離：近接の攻撃は近くで、遠距離は離れて（どちらも予兆の形は同じ）
      const near = a.shape === 'cone' || a.at === 'self' || (a.shape === 'line' && !a.dash);
      const ang = Math.atan2(b.player.y - e.y, b.player.x - e.x), d = near ? 140 : 300;
      b.player.x = e.x + Math.cos(ang) * d; b.player.y = e.y + Math.sin(ang) * d;
      e.g.want = null;
      window.__G.startAttack(b, e, a);
    }, a.id);
    await until(page, () => { const t = window.__battle.b.telegraphs.find((x) => x.giant && x.t > x.warn * 0.55 && x.t < x.warn); return !!t; }, 4000);
    await shot(page, id + '_3atk_' + label + '_' + a.id);
    await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); return !e || !e.g.act; }, 12000);
  };
  for (const a of atks.filter((x) => (x.phase || 1) === 1)) await doAtk(a, 'p1');
  // 第二形態
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); e.hp = e.maxHp * 0.49; });
  if (!(await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); return e && e.g.state === 'trans'; }, 6000))) bad('第二形態に移らない');
  await wait(450);
  await shot(page, id + '_4phase2');
  for (const a of atks) await doAtk(a, 'p2');
  // 怒り
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); e.hp = e.maxHp * 0.19; });
  if (!(await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); return e && e.g.enraged; }, 6000))) bad('怒り状態にならない');
  await wait(450);
  await shot(page, id + '_5enrage');
  for (const a of atks.filter((x) => x.ult)) await doAtk(a, 'enr');
  // 被弾・すべての動作のコマ：AI を止めて、各シートを 1 回ずつ最後まで再生する（表示とコマ数の確認）
  await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); return e && !e.g.act && !e.g.queue.length && e.g.state !== 'trans'; }, 8000);
  const acts = sheetsOf(id).filter((a) => a !== 'death' && a !== 'despawn');
  for (const act of acts) {
    await st(page, (act) => {
      const b = window.__battle.b, e = b.enemies.find((x) => x.giant && !x.dead);
      e.g.state = 'trans'; e.g.transT = 1e9; e.invuln = 1e9; // テスト用に AI を止める
      window.__G.setAnim(b, e, act, { dur: 0.9 });
    }, act);
    await wait(950 / ((await st(page, () => window.__gameSpeed || 1)) || 1));
  }
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); e.g.transT = 0.01; e.invuln = 0; });
  // ---- 討伐 ----
  await st(page, () => { const b = window.__battle.b, e = b.enemies.find((x) => x.giant && !x.dead); e.hp = 0; b.killEnemy(e); });
  await wait(700);
  await shot(page, id + '_6defeat');
  await until(page, () => window.__battle.b.over, 15000);
  await wait(300);
  const res = await st(page, async () => {
    const C = window.__battle, b = C.b, M = window.__M;
    const RW = await import('/js/systems/rewards.js');
    const sum = b.result;
    // 報酬は戦闘画面が 1 回だけ付与する（onOver）。同じ戦闘をもう一度付与しようとすると重複扱いになるか
    const again = RW.applyBattleResult(window.__app.state, sum);
    const frames = {};
    for (const k in M.frames) frames[k] = [...M.frames[k]].sort((x, y) => x - y);
    const fm = M.frameMs.slice().sort((x, y) => x - y);
    return {
      sum: { cleared: sum.cleared, giantKilled: sum.giantKilled, used: b.giantUsed },
      dupRejected: !!again.duplicate, ev: M.ev, fires: M.fires, frames, afterDeath: M.afterDeath, transHit: M.transHit, transEx: M.transEx,
      frameMs: { p50: +fm[Math.floor(fm.length * 0.5)].toFixed(2), p95: +fm[Math.floor(fm.length * 0.95)].toFixed(2), n: fm.length },
      codex: window.__app.state.codex.bosses[sum.giantKilled] || 0,
    };
  });
  Object.assign(R, res);
  await wait(1300); // リザルト画面への切り替え（戦闘終了から 0.9 秒後）を待ってから次へ
  if (!res.sum.cleared || res.sum.giantKilled !== id) bad('討伐でクリアにならない');
  if (!res.dupRejected) bad('報酬の重複付与が防がれない');
  if ((res.ev.giantPhase || 0) !== 1) bad('第二形態の演出が ' + (res.ev.giantPhase || 0) + ' 回');
  if ((res.ev.giantEnrage || 0) !== 1) bad('怒りの演出が ' + (res.ev.giantEnrage || 0) + ' 回');
  if ((res.ev.giantDefeat || 0) !== 1) bad('討伐の演出が ' + (res.ev.giantDefeat || 0) + ' 回');
  if (res.afterDeath.tel || res.afterDeath.bul || res.afterDeath.sum) bad('討伐後に攻撃・召喚が残る ' + JSON.stringify(res.afterDeath));
  if (res.transHit) bad('形態変化の間にボスの予兆・弾が残った、または主人公が無敵でない');
  // 予兆と動作：判定の瞬間に「当たるコマ」の前後 1 コマ以内か
  const usedAtk = new Set(res.fires.map((f) => f.atk));
  for (const a of atks) if (!usedAtk.has(a.id)) bad('攻撃の判定が記録されない：' + a.id);
  for (const f of res.fires) {
    if (Math.abs(f.dt) > 0.06) bad(f.atk + '：判定の時刻と動作のずれ ' + f.dt + '秒');
    if (Math.abs(f.f - f.hitF) > 1) bad(f.atk + '：判定の瞬間のコマ ' + f.f + '（当たるコマ ' + f.hitF + '）');
  }
  // 全コマ表示：各シートの全コマが 1 回は表示されたか
  for (const act of sheetsOf(id)) {
    const n = MANIFEST['ganim/' + id + '_' + act].frames;
    const seen = res.frames[act] || res.frames['#' + act] || [];
    if (seen.length < n) bad(act + '：表示したコマ ' + seen.length + ' / ' + n);
  }
  return R;
}

const results = [];
const { ctx, page } = await newPage(browser, srv.base, devices['iPhone 13']);
await st(page, () => { window.__gameSpeed = 1; });
for (const id of IDS) {
  const t0 = Date.now();
  let r;
  try { r = await runBoss(page, id); } catch (e) { r = { id, ok: false, problems: ['例外：' + e.message] }; }
  r.errors = page.errors.splice(0);
  if (r.errors.length) { r.ok = false; r.problems.push('JS エラー ' + r.errors.length + ' 件'); }
  r.sec = Math.round((Date.now() - t0) / 1000);
  results.push(r);
  console.log((r.ok ? 'OK  ' : 'NG  ') + id.padEnd(14) + ' ' + (r.sec + 's').padStart(4) + ' ' + (r.problems.join(' / ') || '') + (r.frameMs ? '  描画 p50 ' + r.frameMs.p50 + 'ms p95 ' + r.frameMs.p95 + 'ms' : ''));
}
await ctx.close();
await browser.close();
srv.close();
const file = path.join(OUT, 'result-' + FPS + 'fps.json');
let prev = [];
if (ONLY && fs.existsSync(file)) prev = JSON.parse(fs.readFileSync(file, 'utf8')).results.filter((r) => !IDS.includes(r.id));
const all = prev.concat(results).sort((a, c) => GIANT_IDS.indexOf(a.id) - GIANT_IDS.indexOf(c.id));
fs.writeFileSync(file, JSON.stringify({ fps: FPS, at: new Date().toISOString(), ok: all.every((r) => r.ok), results: all }, null, 1));
console.log((all.every((r) => r.ok) ? '全 ' : 'NG あり：') + all.filter((r) => r.ok).length + ' / ' + all.length + ' 体 → ' + path.relative(ROOT, file));
process.exit(all.every((r) => r.ok) ? 0 : 1);
