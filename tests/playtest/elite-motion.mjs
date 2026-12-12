// =============================================================
// 強敵モンスター 16 体（強敵討伐）のプレイテスト（iPhone 13 の画面サイズ・Chromium）
//   node tests/playtest/elite-motion.mjs                     … 60fps で全 16 体を確認し、結果を JSON で出力
//   node tests/playtest/elite-motion.mjs --fps 30            … 30fps で同じ確認
//   node tests/playtest/elite-motion.mjs --only em_lich,em_hydra … 指定した強敵だけ
//   node tests/playtest/elite-motion.mjs --shots             … 場面ごとの画面写真（予告・登場・予兆・第二形態・怒り・討伐）
//   node tests/playtest/elite-motion.mjs --low               … 軽量モード（予兆が描かれるか）
//
// 確認すること（強敵ごと。ゲームの戦闘・報酬は変えず、テスト側で時間を進める・攻撃を順に出させる・HP を減らすだけ）：
//   ・その強敵のシート（manifest の eanim/{素材ID}_{動作}）がすべて読み込まれ、どの動作も全コマが表示されるか
//   ・強敵出現の予告 → 出現 → 登場演出（スキップ可）が出て、登場の間は攻撃してこないか
//   ・3 種の専用攻撃（第一形態・第二形態・怒り）：予兆が出て、予兆が満ちた瞬間（判定）に攻撃の動作の「当たるコマ」が来ているか
//   ・第二形態（HP 50%）・怒り（HP 20%）が 1 回ずつ起き、切り替えの間は強敵の予兆・弾が消えて主人公が無敵か
//   ・討伐：死亡 → 消滅の動作、討伐成功の表示、そのあと攻撃・召喚・床が出ないか。報酬が 1 回だけか（同じ戦闘の 2 回目は重複扱い）
//   ・ほかの強敵のシートを手放しているか（メモリ）・JS エラーが無いか
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, serve, newPage, go, st, wait, ROOT } from '../lib/harness.mjs';
import { ELITE_MONSTERS, ELITE_IDS, ELITE_STAGES } from '../../js/data/eliteMonsters.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const FPS = Number(arg('--fps') || 60);
const SHOTS = process.argv.includes('--shots');
const LOW = process.argv.includes('--low');
const ONLY = arg('--only') ? arg('--only').split(',') : null;
const IDS = ELITE_IDS.filter((id) => !ONLY || ONLY.includes(id) || ONLY.includes(id.slice(3)));
const OUT = path.join(ROOT, 'docs/playtest/elite-motion');
const SHOT_DIR = path.join(ROOT, 'tests/e2e/out/elite-motion', String(FPS) + (LOW ? 'low' : ''));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const sheetsOf = (art) => Object.keys(MANIFEST).filter((k) => k.startsWith('eanim/' + art + '_')).map((k) => k.slice(6 + art.length + 1));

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
const BOSS = () => window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead);

async function runElite(page, id) {
  const def = ELITE_MONSTERS[id], art = def.art;
  const stage = ELITE_STAGES.find((s) => s.eliteBoss === id);
  const R = { id, name: def.name, ok: true, problems: [] };
  const bad = (m) => { R.ok = false; R.problems.push(m); };
  await st(page, ([fps, low]) => {
    const s = window.__app.state; s.tutorial.battleHint = true; s.settings.fps = fps; s.settings.quality = 'high'; s.settings.lowLoad = low;
    s.progress.maxStage = Math.max(s.progress.maxStage || 0, 20);
  }, [FPS, LOW]);
  await go(page, 'home'); await wait(200);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: stage.id });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.renderer);
  await wait(400);
  // ---- 準備：主人公は無敵・武器は止める。記録の仕掛け ----
  await st(page, async ([id, art]) => {
    const C = window.__battle, b = C.b, Rr = C.renderer;
    const ER = await import('/js/render/eliteRender.js');
    const GR = await import('/js/render/giantRender.js');
    const AS = await import('/js/render/assets.js');
    window.__E = await import('/js/battle/eliteAI.js');
    window.__inp = { x: 0, y: 0 };
    C.readInput = () => window.__inp;
    for (const e of b.enemies) e.dead = true;
    window.__hold = () => { for (const w of b.weapons) { w.cdT = 1e9; w.tickT = 1e9; } for (const pr of b.projs) pr.dead = true; };
    window.__hold();
    b.player.buffs.invuln = 1e9;
    const M = window.__M = { ev: {}, fires: [], frames: {}, frameMs: [], afterDeath: { tel: 0, bul: 0, sum: 0, floor: 0 }, transHit: 0, enterTel: 0, telDrawn: 0 };
    const em = b.emit.bind(b);
    b.emit = (type, o) => { M.ev[type] = (M.ev[type] || 0) + 1; return em(type, o); };
    const order = (act, f) => { const o = window.__def.order && window.__def.order[act]; return o ? o[Math.min(o.length - 1, f)] : f; };
    const count = (act, ent) => { const o = window.__def.order && window.__def.order[act]; return o ? o.length : ent.frames; };
    // 予兆が判定を出した瞬間（engine の updateTelegraphs の中）：そのときの強敵の動作とコマ
    const ut = b.updateTelegraphs.bind(b);
    b.updateTelegraphs = (dt) => {
      const before = b.telegraphs.filter((t) => t.elite && !t.fired);
      ut(dt);
      const e = b.enemies.find((x) => x.eliteMon && !x.dead);
      for (const t of before) {
        if (!t.fired || !e || !e.em || !e.em.act) continue;
        const a = e.em.act, ea = e.ea;
        if (Math.abs(a.t - a.hitT) > 0.05 || t.__rec) continue; // 動作の判定の瞬間（主の予兆）だけ
        t.__rec = true;
        const act = ER.resolveEliteAct(art, ea.act);
        const ent = AS.assetEntry('eanim', art + '_' + act);
        const n = ent ? count(act, ent) : 1;
        const f = ER.eliteFrameIndex(n, ent && ent.ms, ea, b.t);
        const HF = ea.hf > 0 ? ea.hf : GR.HIT_FRAC;
        M.fires.push({ atk: a.a.id, motion: a.a.motion, act, n, f, hitF: Math.min(n - 1, Math.floor(HF * n)), dt: +(b.t - ea.start - ea.hit).toFixed(3), shape: t.shape, warn: +t.warn.toFixed(2) });
      }
    };
    // 描画ごと：表示したコマ（動作ごと）・処理時間・討伐後の攻撃
    const dtg = Rr.drawTelegraphs.bind(Rr);
    Rr.drawTelegraphs = (g, bb) => { if (bb.telegraphs.some((t) => t.elite && t.t >= 0)) M.telDrawn++; return dtg(g, bb); };
    const rr = Rr.render.bind(Rr);
    Rr.render = (bb, dt) => {
      if (bb.awaitingChoice && C.pickChoice) C.pickChoice(0);
      if (bb.chestOpen && bb.closeChest) { bb.closeChest(); const m = C.ui && C.ui.hud.querySelector('.bmodal.chest'); if (m) m.remove(); }
      window.__hold();
      const e = bb.enemies.find((x) => x.eliteMon && !x.dead);
      if (e && e.ea) {
        const act = ER.resolveEliteAct(art, e.ea.act);
        const ent = AS.assetEntry('eanim', art + '_' + act);
        if (ent && AS.assetLoaded('eanim', art + '_' + act)) {
          const f = order(act, ER.eliteFrameIndex(count(act, ent), ent.ms, e.ea, bb.t));
          (M.frames[act] || (M.frames[act] = new Set())).add(f);
        }
        if (e.em.state === 'enter' && bb.telegraphs.some((t) => t.owner === e.id)) M.enterTel++;
        if (e.em.state === 'trans' && e.em.transT < 100 && (bb.telegraphs.some((t) => t.t >= 0 && t.owner === e.id) || bb.ebullets.some((x) => x.owner === e.id) || !(bb.player.iframes > 0))) M.transHit++; // 本物の形態変化の間だけ
      }
      const c = bb.eliteCorpse;
      if (c) {
        const dAct = ER.resolveEliteAct(art, 'death') || 'idle';
        const dEnt = AS.assetEntry('eanim', art + '_' + dAct);
        const dDur = Math.min(1.4, dEnt.frames * dEnt.ms / 1000);
        const xEnt = AS.assetEntry('eanim', art + '_despawn');
        const act = c.t < dDur || !xEnt ? dAct : 'despawn';
        const ent = AS.assetEntry('eanim', art + '_' + act);
        const ea = act === 'despawn' ? { act, start: dDur, dur: Math.min(1.0, ent.frames * ent.ms / 1000), hit: 0, loop: false } : { act, start: 0, dur: dDur, hit: 0, loop: false };
        if (c.t < dDur + 1.0) (M.frames['#' + act] || (M.frames['#' + act] = new Set())).add(order(act, ER.eliteFrameIndex(count(act, ent), ent.ms, ea, c.t)));
        M.afterDeath.tel = Math.max(M.afterDeath.tel, bb.telegraphs.length);
        M.afterDeath.bul = Math.max(M.afterDeath.bul, bb.ebullets.length);
        M.afterDeath.sum = Math.max(M.afterDeath.sum, bb.enemies.filter((x) => !x.dead && x.summonOf).length);
        M.afterDeath.floor = Math.max(M.afterDeath.floor, bb.gw ? bb.gw.floors.length : 0);
      }
      const t0 = performance.now();
      const out = rr(bb, dt);
      M.frameMs.push(performance.now() - t0);
      return out;
    };
    window.__def = (await import('/js/data/eliteMonsters.js')).ELITE_MONSTERS[id];
    b.t = b.objective.at - 0.3; // 前哨戦を飛ばす（予告の直前へ）
  }, [id, art]);
  // ---- 強敵出現の予告 ----
  if (!(await until(page, () => document.querySelector('.elite-warn')))) bad('強敵出現の予告が出ない');
  await wait(700);
  await shot(page, id + '_1warn');
  const held = await st(page, async (art) => {
    const AS = await import('/js/render/assets.js');
    return { held: AS.heldAssetCount('eanim'), own: Object.keys((await (await fetch('/assets/manifest.json')).json()).entries).filter((k) => k.startsWith('eanim/' + art + '_')).length, giant: AS.heldAssetCount('ganim') };
  }, art);
  R.sheetsHeld = held;
  if (held.held > held.own) bad('ほかの強敵のシートを保持している（' + held.held + ' > ' + held.own + '）');
  if (held.giant) bad('巨大ボスのシートを保持している（' + held.giant + '）');
  // ---- 出現・登場演出 ----
  if (!(await until(page, () => window.__battle.b.enemies.some((e) => e.eliteMon && !e.dead)))) { bad('強敵が出現しない'); return R; }
  await wait(450);
  await shot(page, id + '_2intro');
  const enter = await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon); return { state: e.em.state, tele: window.__battle.b.telegraphs.length, hud: !!document.querySelector('.hud-elite.show') }; });
  if (enter.state !== 'enter' && enter.state !== 'idle') bad('登場中の状態が ' + enter.state);
  if (enter.tele) bad('登場中に予兆が出た');
  if (!(await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon); return e && e.em.state !== 'enter'; }, 6000))) bad('登場演出が終わらない');
  if (!(await until(page, () => !!document.querySelector('.hud-elite.show'), 3000))) bad('強敵の HP ゲージが出ない');
  // ---- シートの読み込み（その強敵の全シート）----
  const loaded = await until(page, async (list) => {
    const AS = await import('/js/render/assets.js');
    return list.every((k) => AS.assetLoaded('eanim', k));
  }, 8000, sheetsOf(art).map((a) => art + '_' + a));
  if (!loaded) bad('読み込まれないシートがある');
  // ---- 専用攻撃を順に（第一形態 → 第二形態 → 怒り）----
  const atks = def.attacks;
  const doAtk = async (a, label) => {
    await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); return e && !e.em.act && (e.em.state === 'idle' || e.em.state === 'move'); }, 8000);
    await st(page, (aid) => {
      const b = window.__battle.b, e = b.enemies.find((x) => x.eliteMon && !x.dead);
      const a = e.em.def.attacks.find((x) => x.id === aid);
      // 相手との距離：近接の攻撃は近くで、遠距離は離れて（どちらも予兆の形は同じ）
      const near = a.kind === 'cone' || a.kind === 'arc' || a.at === 'self';
      const ang = Math.atan2(b.player.y - e.y, b.player.x - e.x), d = near ? 90 : 220;
      b.player.x = e.x + Math.cos(ang) * d; b.player.y = e.y + Math.sin(ang) * d;
      e.em.want = null; e.em.chain = null;
      window.__E.startAttack(b, e, a);
    }, a.id);
    await until(page, () => { const t = window.__battle.b.telegraphs.find((x) => x.elite && x.t > x.warn * 0.55 && x.t < x.warn); return !!t; }, 4000);
    await shot(page, id + '_3atk_' + label + '_' + a.id);
    await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); return !e || !e.em.act; }, 12000);
  };
  for (const a of atks) await doAtk(a, 'p1');
  // 第二形態
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); e.hp = e.maxHp * 0.49; });
  if (!(await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); return e && e.em.state === 'trans'; }, 6000))) bad('第二形態に移らない');
  await wait(450);
  await shot(page, id + '_4phase2');
  for (const a of atks) await doAtk(a, 'p2');
  // 怒り
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); e.hp = e.maxHp * 0.19; });
  if (!(await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); return e && e.em.enraged; }, 6000))) bad('怒り状態にならない');
  await wait(450);
  await shot(page, id + '_5enrage');
  for (const a of atks) await doAtk(a, 'enr');
  // すべての動作のコマ：AI を止めて、各シートを 1 回ずつ最後まで再生する（表示とコマ数の確認）
  await until(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); return e && !e.em.act && e.em.state !== 'trans'; }, 8000);
  const acts = sheetsOf(art).filter((a) => a !== 'death' && a !== 'despawn');
  for (const act of acts) {
    const dur = Math.max(0.9, MANIFEST['eanim/' + art + '_' + act].frames * 0.09);
    await st(page, ([act, dur]) => {
      const b = window.__battle.b, e = b.enemies.find((x) => x.eliteMon && !x.dead);
      e.em.state = 'trans'; e.em.transT = 1e9; e.invuln = 1e9; // テスト用に AI を止める
      window.__E.setAnim(b, e, act, { dur });
    }, [act, dur]);
    await wait(dur * 1000 + 80);
  }
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); e.em.transT = 0.01; e.invuln = 0; });
  // ---- 討伐 ----
  await st(page, () => { const b = window.__battle.b, e = b.enemies.find((x) => x.eliteMon && !x.dead); e.hp = 0; b.killEnemy(e); });
  await wait(600);
  await shot(page, id + '_6defeat');
  const defeatShown = await st(page, () => !!document.querySelector('.elite-defeat'));
  if (!defeatShown) bad('討伐成功の表示が出ない');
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
      sum: { cleared: sum.cleared, eliteMonKilled: sum.eliteMonKilled, used: b.eliteMonUsed },
      dupRejected: !!again.duplicate, ev: M.ev, fires: M.fires, frames, afterDeath: M.afterDeath, transHit: M.transHit, enterTel: M.enterTel, telDrawn: M.telDrawn,
      frameMs: { p50: +fm[Math.floor(fm.length * 0.5)].toFixed(2), p95: +fm[Math.floor(fm.length * 0.95)].toFixed(2), n: fm.length },
      codex: (window.__app.state.codex.elites || {})[sum.eliteMonKilled] || 0,
    };
  });
  Object.assign(R, res);
  await wait(1300); // リザルト画面への切り替え（戦闘終了から 0.9 秒後）を待ってから次へ
  R.resultTitle = await st(page, () => { const t = document.querySelector('.res-title'); return t ? t.textContent : null; });
  if (!res.sum.cleared || res.sum.eliteMonKilled !== id) bad('討伐でクリアにならない');
  if (!res.dupRejected) bad('報酬の重複付与が防がれない');
  if (res.codex < 1) bad('図鑑の討伐回数が増えない');
  if ((res.ev.elitePhase || 0) !== 1) bad('第二形態の演出が ' + (res.ev.elitePhase || 0) + ' 回');
  if ((res.ev.eliteEnrage || 0) !== 1) bad('怒りの演出が ' + (res.ev.eliteEnrage || 0) + ' 回');
  if ((res.ev.eliteDefeat || 0) !== 1) bad('討伐の演出が ' + (res.ev.eliteDefeat || 0) + ' 回');
  if ((res.ev.eliteWarning || 0) !== 1 || (res.ev.eliteSpawn || 0) !== 1) bad('予告・出現の回数 ' + res.ev.eliteWarning + '/' + res.ev.eliteSpawn);
  if (res.afterDeath.tel || res.afterDeath.bul || res.afterDeath.sum || res.afterDeath.floor) bad('討伐後に攻撃・召喚・床が残る ' + JSON.stringify(res.afterDeath));
  if (res.transHit) bad('形態変化の間に強敵の予兆・弾が残った、または主人公が無敵でない');
  if (res.enterTel) bad('登場中に予兆が出た');
  if (!res.telDrawn) bad('予兆が描かれない');
  if (R.resultTitle !== '討伐成功') bad('リザルトの見出しが ' + R.resultTitle);
  // 予兆と動作：判定の瞬間に「当たるコマ」の前後 1 コマ以内か
  const usedAtk = new Set(res.fires.map((f) => f.atk));
  for (const a of atks) if (!usedAtk.has(a.id)) bad('攻撃の判定が記録されない：' + a.id);
  for (const f of res.fires) {
    if (Math.abs(f.dt) > 0.06) bad(f.atk + '：判定の時刻と動作のずれ ' + f.dt + '秒');
    if (Math.abs(f.f - f.hitF) > 1) bad(f.atk + '：判定の瞬間のコマ ' + f.f + '（当たるコマ ' + f.hitF + '）');
  }
  // 全コマ表示：各シートの全コマが 1 回は表示されたか
  for (const act of sheetsOf(art)) {
    const n = MANIFEST['eanim/' + art + '_' + act].frames;
    const seen = new Set([...(res.frames[act] || []), ...(res.frames['#' + act] || [])]);
    if (seen.size < n) bad(act + '：表示したコマ ' + seen.size + ' / ' + n);
  }
  return R;
}

const results = [];
const { ctx, page } = await newPage(browser, srv.base, devices['iPhone 13']);
await st(page, () => { window.__gameSpeed = 1; });
for (const id of IDS) {
  const t0 = Date.now();
  let r;
  try { r = await runElite(page, id); } catch (e) { r = { id, ok: false, problems: ['例外：' + e.message] }; }
  r.errors = page.errors.splice(0);
  if (r.errors.length) { r.ok = false; r.problems.push('JS エラー ' + r.errors.length + ' 件：' + r.errors[0]); }
  r.sec = Math.round((Date.now() - t0) / 1000);
  results.push(r);
  console.log((r.ok ? 'OK  ' : 'NG  ') + id.padEnd(20) + ' ' + (r.sec + 's').padStart(4) + ' ' + (r.problems.join(' / ') || '') + (r.frameMs ? '  描画 p50 ' + r.frameMs.p50 + 'ms p95 ' + r.frameMs.p95 + 'ms' : ''));
}
await ctx.close();
await browser.close();
srv.close();
const file = path.join(OUT, 'result-' + FPS + 'fps' + (LOW ? '-low' : '') + '.json');
let prev = [];
if (ONLY && fs.existsSync(file)) prev = JSON.parse(fs.readFileSync(file, 'utf8')).results.filter((r) => !IDS.includes(r.id));
const all = prev.concat(results).sort((a, c) => ELITE_IDS.indexOf(a.id) - ELITE_IDS.indexOf(c.id));
fs.writeFileSync(file, JSON.stringify({ fps: FPS, low: LOW, at: new Date().toISOString(), ok: all.every((r) => r.ok), results: all }, null, 1));
console.log((all.every((r) => r.ok) ? '全 ' : 'NG あり：') + all.filter((r) => r.ok).length + ' / ' + all.length + ' 体 → ' + path.relative(ROOT, file));
process.exit(all.every((r) => r.ok) ? 0 : 1);
