// =============================================================
// ミナ（n_mina・魔術師）の正式アニメーションのプレイテスト（iPhone 13 の画面サイズ・Chromium）
//   node tests/playtest/mina-motion.mjs                     … 60fps・30fps で全動作と魔法の同期を確認し、結果を JSON で出力
//   node tests/playtest/mina-motion.mjs --capture           … さらに動作ごとの GIF 用のコマを撮る（→ tools/make-motion-gif.py mina-motion）
//   node tests/playtest/mina-motion.mjs --capture --before  … 比較用：正式アニメを切った以前の表示で撮る
//
// 確認する動作：待機・左右/上下/斜め移動・歩行・通常攻撃（魔弾）・走りながらの発射・連続攻撃（魔弾 3 発）・
//   詠唱（サブ武器の雷撃）・回避・ダッシュ・必殺技（ちいさな流星）・被弾・切り替え・勝利・死亡、
//   リオ ⇄ ミナの切り替え（それぞれのシート・再生設定で表示されるか）
// 同期の確認：実際の戦闘で、主武器が撃った更新・サブ武器が撃った更新・必殺技で杖を掲げた更新に、どのコマが出ていたかを記録する。
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, serve, newPage, go, st, wait, ROOT } from '../lib/harness.mjs';

const CAPTURE = process.argv.includes('--capture');
const BEFORE = process.argv.includes('--before');
const OUT = path.join(ROOT, 'docs/playtest/mina-motion');
const RAW = path.join(ROOT, 'tests/e2e/out/mina-motion', BEFORE ? '_frames_before' : '_frames');
if (CAPTURE) fs.mkdirSync(RAW, { recursive: true });

const srv = await serve();
const browser = await chromium.launch();
const report = { runs: [] };

/** 戦闘を始める（ステージ 1）。敵の出現を止め、スティック入力をテストから与えられるようにし、同期の記録を仕込む */
async function startBattle(page, fps, charId = 'n_mina') {
  await st(page, ([fps, charId]) => {
    const s = window.__app.state;
    // テスト用の新しいセーブ（ブラウザごとに初期状態）にキャラを加える。本物のセーブは触らない
    if (!s.characters[charId]) { s.characters[charId] = { lv: 1, lb: 0, shards: 0, obtainedAt: Date.now(), isNew: false }; s.codex.chars[charId] = true; }
    s.selectedChar = charId; s.tutorial.battleHint = true; s.settings.fps = fps;
  }, [fps, charId]);
  await go(page, 'home'); await wait(300);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.renderer);
  await wait(900);
  await st(page, () => {
    const C = window.__battle, b = C.b;
    window.__inp = { x: 0, y: 0 };
    C.readInput = () => window.__inp;
    b.updateSpawner = () => {};
    for (const e of b.enemies) e.dead = true;
    b.enemies.length = 0;
    b.player.iframes = 0;
    // 同期の記録：主武器・サブ武器が撃った（クールダウンが戻った）更新と、杖を掲げた合図の更新で、表示したコマ
    const A = C.renderer.animator;
    if (!A.__hooked) {
      A.__hooked = true;
      const orig = A.update.bind(A);
      const prev = new WeakMap(); // 前回の描画での残りクールダウン（エンジンは描画の前に進む）
      A.update = (bb, rdt, res) => {
        const u0 = A.sig.ultPeak, c0 = A.sig.castPeak;
        const o = orig(bb, rdt, res);
        const L = A.__log || (A.__log = []);
        bb.weapons.forEach((w, i) => {
          const pc = prev.has(w) ? prev.get(w) : w.cdT;
          prev.set(w, w.cdT);
          if (w.cdT > pc + 0.02) L.push({ k: i === 0 ? 'main' : 'sub', beh: w.beh, s: o.sheet, f: o.frame, moving: !!bb.player.moving, t: bb.t });
        });
        if (A.sig.castPeak !== c0) L.push({ k: 'castPeak', s: o.sheet, f: o.frame, t: bb.t });
        if (A.sig.ultPeak !== u0) L.push({ k: 'ultPeak', s: o.sheet, f: o.frame, t: bb.t, ultT: bb.ultFx[0] ? bb.ultFx[0].t : null });
        if (L.length > 400) L.splice(0, L.length - 400);
        return o;
      };
    }
    A.__log = [];
  });
  await wait(300);
}
const input = (page, x, y) => st(page, ([x, y]) => { window.__inp = { x, y }; }, [x, y]);
const resetStats = (page) => st(page, () => { const A = window.__battle.renderer.animator; A.stats.frames = {}; A.__log = []; });
const readStats = (page) => st(page, () => {
  const R = window.__battle.renderer, A = R.animator, b = window.__battle.b;
  const f = {};
  for (const [k, v] of Object.entries(A.stats.frames)) f[k] = [...v].sort((a, c) => a - c);
  return { frames: f, anim: A.out.anim, sheet: A.out.sheet, face: A.out.face, frame: A.out.frame, pface: b.player.face, profile: A.profile, log: (A.__log || []).slice() };
});
/** 主武器を止める／戻す（待機・歩行の撮影だけ。敵がいなくても魔弾は撃つ仕様なので、呼吸のコマを見やすくする） */
const holdFire = (page, on) => st(page, (on) => { const w = window.__battle.b.weapons[0]; w.cdT = on ? 999 : 0.4; }, on);
const placeEnemies = (page, list) => st(page, (list) => {
  const b = window.__battle.b, p = b.player;
  for (const [dx, dy] of list) {
    const e = b.spawnEnemy('slime', p.x + dx, p.y + dy);
    if (e) { e.hp = e.maxHp = 1e9; e.speed = 0; e.atk = 0; e.kbRes = 1; }
  }
}, list);
const clearEnemies = (page) => st(page, () => { const b = window.__battle.b; for (const e of b.enemies) e.dead = true; b.enemies.length = 0; });
const dash = (page) => st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); });
const hurt = (page) => st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; p.hp = p.maxHp; b.hurtPlayer(5, p.x + 20, p.y); });

/** GIF 用：ゲームを遅くして主人公の周りを連続で撮る（撮影の間隔はゲーム時間で記録）。wide で範囲を広げる */
async function capture(page, name, ms, speed = 0.12, wide = 1) {
  if (!CAPTURE) return;
  const dir = path.join(RAW, name);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  await st(page, (s) => { window.__gameSpeed = s; }, speed);
  const vp = page.viewportSize();
  const times = [];
  const t0 = Date.now();
  let i = 0, lastT = -1;
  while (Date.now() - t0 < ms) {
    const info = await st(page, () => {
      const C = window.__battle, R = C.renderer, p = C.b.player;
      const s = R.worldToScreen(p.x, p.y);
      return { x: s.x, y: s.y, t: C.b.t, z: R.zoom };
    });
    if (info.t === lastT) { await wait(8); continue; }
    lastT = info.t;
    const w = 150 * info.z * 1.25 * wide, h = 170 * info.z * 1.25 * wide;
    const clip = { x: Math.max(0, info.x - w / 2), y: Math.max(0, info.y - h * (wide > 1 ? 0.62 : 0.78)), width: w, height: h };
    clip.width = Math.min(clip.width, vp.width - clip.x); clip.height = Math.min(clip.height, vp.height - clip.y);
    await page.screenshot({ path: path.join(dir, String(i).padStart(3, '0') + '.png'), clip });
    times.push(info.t);
    i++;
  }
  await st(page, () => { window.__gameSpeed = 1; });
  fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify(times));
}
/** 主人公のまわりの静止画（リオ ⇄ ミナの切り替え確認用） */
async function heroShot(page, file) {
  const info = await st(page, () => { const C = window.__battle, R = C.renderer, p = C.b.player; const s = R.worldToScreen(p.x, p.y); return { x: s.x, y: s.y, z: R.zoom }; });
  const w = 120 * info.z, h = 130 * info.z;
  await page.screenshot({ path: file, clip: { x: info.x - w / 2, y: info.y - h * 0.8, width: w, height: h } });
}

async function run(fps) {
  const { ctx, page } = await newPage(browser, srv.base, devices['iPhone 13'], { deviceScaleFactor: 2 });
  const R = { fps, scenes: {}, errors: [] };
  const scene = async (name, fn) => {
    await resetStats(page);
    const extra = await fn();
    const s = await readStats(page);
    R.scenes[name] = Object.assign(s, extra || {});
  };
  if (BEFORE) await st(page, () => { window.__noFormalAnim = true; });
  await startBattle(page, fps);
  const sheets = await st(page, async () => {
    const A = await import('/js/render/assets.js');
    const out = {};
    for (const a of A.ANIMS) { const n = A.charAnimFrames('n_mina', a); if (n) out[a] = n; }
    return { sheets: out, info: A.charAnimInfo('n_mina'), profile: window.__battle.renderer.animator.profile };
  });
  R.sheets = sheets.sheets; R.info = sheets.info; R.profile = sheets.profile;

  // 1. 待機（主武器を止めて呼吸だけ）
  await holdFire(page, true);
  await scene('idle', async () => { await input(page, 0, 0); await wait(1600); await capture(page, '01-idle', 5000, 0.3); });
  // 2. 移動（左右・上下・斜め）。走りながら魔弾を撃つ
  await holdFire(page, false);
  await scene('run-right', async () => { await input(page, 1, 0); await wait(1300); const a = await readStats(page); await capture(page, '02-run-right', 4500); return { flipRight: a.face }; });
  await scene('run-left', async () => { await input(page, -1, 0); await wait(1300); const a = await readStats(page); await capture(page, '03-run-left', 4500); return { flipLeft: a.face }; });
  await scene('run-up', async () => { await input(page, 0, -1); await wait(900); });
  await scene('run-down', async () => { await input(page, 0, 1); await wait(900); });
  await scene('run-diagonal', async () => { await input(page, 0.71, -0.71); await wait(900); await input(page, -0.71, 0.71); await wait(900); await capture(page, '04-run-diagonal', 4500); });
  // 歩行：スティックを浅く倒す
  await holdFire(page, true);
  await scene('walk', async () => { await input(page, 0.4, 0); await wait(1600); await capture(page, '05-walk', 6000, 0.25); });
  await input(page, 0, 0); await wait(400);
  await holdFire(page, false);
  // 3. 通常攻撃（魔弾 Lv1・立ち止まって前方の敵へ）
  await placeEnemies(page, [[-170, 0], [-180, 40]]);
  await scene('attack', async () => { await wait(3200); await capture(page, '06-attack', 9000); });
  // 走りながら撃つ（足を止めない）
  await scene('attack-moving', async () => {
    await input(page, 0.3, 1); await wait(2400); await input(page, 0, -1); await wait(2400);
    if (CAPTURE) { await input(page, 1, 0.2); await wait(300); await capture(page, '07-attack-moving', 6000); }
    await input(page, 0, 0);
  });
  // 4. 連続攻撃：魔弾を Lv4（3 発）に
  await clearEnemies(page);
  await st(page, () => { const b = window.__battle.b; for (let i = 0; i < 3; i++) b.addWeapon('bolt', true); });
  await placeEnemies(page, [[-170, 0], [-160, 50], [170, 20]]);
  await wait(300);
  await scene('combo', async () => { await wait(3200); await capture(page, '08-combo', 9000); return { amount: await st(page, () => window.__battle.b.weapons[0].p.amount) }; });
  // 5. 詠唱：魔法のサブ武器（雷撃）を持たせて立ち止まる
  await st(page, () => { window.__battle.b.addWeapon('lightning', true); });
  await scene('cast', async () => { await wait(9000); await capture(page, '09-cast', 12000); });
  await clearEnemies(page);
  // 6. 回避（立ち止まって）・7. ダッシュ（移動しながら）
  await wait(500);
  await scene('dodge', async () => {
    for (let i = 0; i < 3; i++) { await input(page, 0, 0); await wait(600); await dash(page); await wait(700); }
    if (CAPTURE) { await input(page, 0, 0); await wait(400); const p = capture(page, '10-dodge', 5000); await wait(400); await dash(page); await p; }
  });
  await scene('dash', async () => {
    for (let i = 0; i < 3; i++) { await input(page, i % 2 ? -1 : 1, 0); await wait(500); await dash(page); await wait(600); }
    for (let i = 0; i < 2; i++) { await input(page, i % 2 ? -1 : 1, 0); await wait(400); await dash(page); await wait(70); await input(page, 0, 0); await wait(700); }
    if (CAPTURE) { await input(page, 1, 0); await wait(400); const p = capture(page, '11-dash', 5000); await wait(400); await dash(page); await p; }
    await input(page, 0, 0);
  });
  // 8. 必殺技「ちいさな流星」：杖を掲げるコマと流星の演出・着弾の時刻
  await placeEnemies(page, [[-140, 0], [140, 30], [0, -160], [60, 150]]);
  const ultOnce = async () => {
    await st(page, () => {
      const C = window.__battle, b = C.b, R = C.renderer;
      window.__ultLog = { t0: b.t, firstLand: null, showerAtStart: false, showerAtPeak: null };
      b.player.ult = 100; b.requestUlt();
      window.__ultLog.showerAtStart = R.fxImgs.some((f) => f.name === 'meteor_shower');
      // 最初の隕石の着弾（エンジンの落下物が消える＝着弾）と、流星群の演出が出た時刻を見張る
      const watch = () => {
        const L = window.__ultLog;
        if (!window.__battle || window.__battle.b !== b) return;
        const falling = b.projs.filter((q) => q.kind === 'falling' && q.sprite === 'meteor');
        if (L.firstLand === null && falling.some((q) => q.fired || q.dead)) L.firstLand = b.t - L.t0;
        if (L.showerAtPeak === null && R.fxImgs.some((f) => f.name === 'meteor_shower')) L.showerAtPeak = b.t - L.t0;
        if (b.t - L.t0 < 3) requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
  };
  await scene('ult', async () => {
    await ultOnce();
    await wait(3600);
    const ul = await st(page, () => window.__ultLog);
    if (CAPTURE) {
      await wait(600);
      const p = capture(page, '12-ult', 14000, 0.2, 1.9);
      await wait(200);
      await st(page, () => { const b = window.__battle.b; b.player.ult = 100; b.requestUlt(); });
      await p;
    }
    return { ultLog: ul };
  });
  await clearEnemies(page);
  // 9. 被弾
  await scene('hurt', async () => {
    for (let i = 0; i < 3; i++) { await hurt(page); await wait(800); }
    if (CAPTURE) { const p = capture(page, '13-hurt', 4000); await wait(400); await hurt(page); await p; }
  });
  // 10. 動作の切り替え（走る → 回避 → 走る → 止まる（攻撃）→ 被弾）
  await placeEnemies(page, [[-150, 0]]);
  await scene('switch', async () => {
    const anchors = [];
    const sample = async () => anchors.push(await st(page, () => { const C = window.__battle, A = C.renderer.animator.out, p = C.b.player; return { anim: A.anim, x: p.x, y: p.y }; }));
    const seq = async () => {
      await input(page, 1, 0); await wait(500); await sample();
      await dash(page); await wait(120); await sample(); await wait(400);
      await input(page, -1, 0.3); await wait(500); await sample();
      await input(page, 0, 0); await wait(1400); await sample();
      await hurt(page); await wait(100); await sample(); await wait(500);
    };
    await seq();
    if (CAPTURE) { const p = capture(page, '14-switch', 5200, 0.5); await seq(); await p; }
    return { samples: anchors };
  });
  await clearEnemies(page);
  // 11. ステージクリア → 勝利
  await scene('victory', async () => {
    await input(page, 0, 0);
    if (CAPTURE) { const p = capture(page, '15-victory', 6000, 0.35); await wait(300); await st(page, () => window.__battle.b.startClear()); await p; }
    else { await st(page, () => window.__battle.b.startClear()); await wait(2000); }
    await wait(1400);
  });
  // 12. 死亡（新しい戦闘で）
  await startBattle(page, fps);
  await scene('death', async () => {
    const kill = () => st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; p.hp = 1; b.special.revive = 0; p.reviveUsed = true; b.hurtPlayer(1e9, p.x + 10, p.y); });
    if (CAPTURE) { const p = capture(page, '16-death', 6000, 0.3); await wait(400); await kill(); await p; }
    else await kill();
    await wait(2200);
  });

  // 13. リオ ⇄ ミナの切り替え：それぞれのシート・再生設定で描かれ、リオの斬撃の同期も変わらない
  if (!BEFORE) {
    const sw = [];
    for (const id of ['n_lio', 'n_mina', 'n_lio']) {
      await startBattle(page, fps, id);
      await placeEnemies(page, [[-70, 0], [-160, 20]]);
      await resetStats(page);
      await wait(2600);
      const s = await st(page, () => {
        const C = window.__battle, R = C.renderer, A = R.animator;
        const fr = {};
        for (const [k, v] of Object.entries(A.stats.frames)) fr[k] = [...v].sort((a, c) => a - c);
        return { char: C.b.charDef.id, profile: A.profile, formal: R.formalNow, frames: fr, mains: (A.__log || []).filter((q) => q.k === 'main' && !q.moving).map((q) => q.s + ':' + q.f) };
      });
      const shot = path.join(ROOT, 'tests/e2e/out/mina-motion', `switch-${sw.length}-${id}-${fps}.png`);
      fs.mkdirSync(path.dirname(shot), { recursive: true });
      await heroShot(page, shot);
      s.shot = path.relative(ROOT, shot);
      sw.push(s);
    }
    R.charSwitch = sw;
  }

  // 性能（敵 120 体・必殺技「ちいさな流星」・魔弾 Lv4）
  await startBattle(page, fps);
  const perf = await st(page, async () => {
    const C = window.__battle, b = C.b, p = b.player;
    for (let i = 0; i < 3; i++) b.addWeapon('bolt', true);
    for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2, r = 120 + (i % 5) * 40; b.spawnEnemy(['slime', 'bat', 'goblin'][i % 3], p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
    window.__inp = { x: 0.7, y: 0.3 };
    await new Promise((r) => setTimeout(r, 1500));
    p.ult = 100; b.requestUlt(); p.iframes = 99;
    const ms = [];
    for (let i = 0; i < 90; i++) { await new Promise((r) => requestAnimationFrame(r)); ms.push(C.frameMs); }
    await new Promise((r) => setTimeout(r, 1500));
    const A = await import('/js/render/assets.js');
    const info = A.charAnimInfo('n_mina');
    let sheetBytes = 0, frameBytes = 0, frames = 0;
    for (const a of A.ANIMS) {
      const k = A.charAnimFrames('n_mina', a);
      if (!k) continue;
      const e = A.assetEntry('banim', 'n_mina_' + a); sheetBytes += e.w * e.h * 4;
      for (let f = 0; f < k; f++) { const sp = A.animFrameSprite('banim', 'n_mina_' + a, f, 78 / info.bh, C.renderer.s); if (sp) { frameBytes += sp.c.width * sp.c.height * 4; frames++; } }
    }
    return { frameMs: Math.max(...ms), avgMs: ms.reduce((a, v) => a + v, 0) / ms.length, fps: C.fps, enemies: b.enemies.length, sheetMB: sheetBytes / 1048576, framesMB: frameBytes * 2 / 1048576, frames, scale: C.renderer.s };
  });
  R.perf = perf;
  R.requests = await st(page, () => performance.getEntriesByType('resource').filter((e) => /battle\/animations\//.test(e.name)).map((e) => e.name.split('/').pop()));
  R.errors = page.errors.slice();
  await ctx.close();
  return R;
}

report.runs.push(await run(60));
if (!BEFORE) report.runs.push(await run(30));
await browser.close();
srv.close();

// ---- 結果 ----
const lines = [];
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-');
for (const R of report.runs) {
  lines.push(`■ ${R.fps}fps（iPhone 13・Chromium） profile=${R.profile} sheets=${JSON.stringify(R.sheets)}`);
  let shown = 0;
  const all = {};
  for (const [name, s] of Object.entries(R.scenes)) {
    for (const [sheet, fr] of Object.entries(s.frames)) { all[sheet] = all[sheet] || new Set(); fr.forEach((f) => all[sheet].add(f)); }
    lines.push(`  ${name.padEnd(14)} ${Object.entries(s.frames).map(([k, v]) => k + '[' + v.join(',') + ']').join(' ')}${s.flipRight !== undefined ? ' face=' + s.flipRight : ''}${s.flipLeft !== undefined ? ' face=' + s.flipLeft : ''}`);
  }
  for (const [sheet, n] of Object.entries(R.sheets)) {
    const got = all[sheet] ? all[sheet].size : 0; shown += got;
    lines.push(`  ・${sheet.padEnd(8)} ${got} / ${n} コマ${got < n ? '  ← 未表示 ' + [...Array(n).keys()].filter((i) => !(all[sheet] && all[sheet].has(i))).join(',') : ''}`);
  }
  lines.push(`  表示されたコマ合計：${shown} / ${Object.values(R.sheets).reduce((a, v) => a + v, 0)}`);
  // 同期
  const sc = R.scenes;
  const mainStand = (name, want) => { const L = (sc[name] ? sc[name].log : []).filter((q) => q.k === 'main' && !q.moving); return `${L.filter((q) => want.includes(q.s + ':' + q.f)).length}/${L.length}`; };
  lines.push(`  同期：立ち止まって撃った瞬間に振り上げ（attack:3） ${mainStand('attack', ['attack:3'])}／連続攻撃の 1 発目（combo:2） ${mainStand('combo', ['combo:2'])}`);
  const mv = (sc['attack-moving'] ? sc['attack-moving'].log : []).filter((q) => q.k === 'main' && q.moving);
  lines.push(`  走りながら撃った ${mv.length} 回：走りのまま ${mv.filter((q) => q.s === 'run' || q.s === 'walk').length} 回`);
  const casts = (sc.cast ? sc.cast.log : []);
  const sub = casts.filter((q) => q.k === 'sub'), subCast = sub.filter((q) => q.s === 'cast');
  lines.push(`  詠唱：雷撃 ${sub.length} 回のうち詠唱中 ${subCast.length} 回、そのうち杖を掲げるコマ（cast:3） ${subCast.filter((q) => q.f === 3).length} 回`);
  const ul = sc.ult && sc.ult.ultLog, up = sc.ult ? sc.ult.log.find((q) => q.k === 'ultPeak') : null;
  if (ul) lines.push(`  必殺技：杖を掲げる ${up ? up.s + ':' + up.f + '（' + (up.ultT !== null ? up.ultT.toFixed(2) : '?') + ' 秒）' : 'なし'}・流星群の演出 ${ul.showerAtPeak !== null ? ul.showerAtPeak.toFixed(2) + ' 秒' : 'なし'}（発動時 ${ul.showerAtStart ? 'あり' : 'なし'}）・最初の隕石の着弾 ${ul.firstLand !== null ? ul.firstLand.toFixed(2) + ' 秒' : '?'}`);
  if (R.charSwitch) lines.push('  リオ ⇄ ミナ：' + R.charSwitch.map((s) => `${s.char}(${s.profile}, ${Object.keys(s.frames).join('/')}, 発射時 ${[...new Set(s.mains)].join(',')})`).join(' → '));
  lines.push(`  性能：処理 最大 ${R.perf.frameMs.toFixed(2)}ms・平均 ${R.perf.avgMs.toFixed(2)}ms/フレーム（敵 ${R.perf.enemies} 体＋流星＋魔弾 3 発）、${Math.round(R.perf.fps)}fps`);
  lines.push(`  読み込んだシート：${R.requests.length} 件（${[...new Set(R.requests.map((r) => r.split('_')[0] + '_' + r.split('_')[1]))].join(', ')}）／メモリ目安：シート展開 ${R.perf.sheetMB.toFixed(1)}MB＋拡縮済み ${R.perf.framesMB.toFixed(1)}MB（${R.perf.frames} コマ・倍率 ${R.perf.scale.toFixed(2)}）`);
  lines.push(`  JS エラー：${R.errors.length}${R.errors.length ? '\n    ' + R.errors.slice(0, 5).join('\n    ') : ''}`);
  if (sc.switch) lines.push('  切り替え：' + sc.switch.samples.map((s) => s.anim).join(' → '));
  void pct;
}
console.log(lines.join('\n'));
fs.mkdirSync(OUT, { recursive: true });
if (!BEFORE) {
  for (const R of report.runs) for (const s of Object.values(R.scenes)) if (s.log && s.log.length > 60) s.log = s.log.slice(0, 60);
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(report, null, 1));
}
const bad = report.runs.some((R) => R.errors.length);
process.exit(bad ? 1 : 0);
