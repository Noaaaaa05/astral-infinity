// =============================================================
// リオ（n_lio）の正式アニメーションのプレイテスト（iPhone 13 の画面サイズ・Chromium）
//   node tests/playtest/lio-motion.mjs            … 60fps・30fps で全動作を確認し、結果を JSON で出力
//   node tests/playtest/lio-motion.mjs --capture  … さらに動作ごとの GIF 用のコマと動画を docs/playtest/lio-motion/ へ
//
// 確認する動作：待機・左右移動・上下/斜め移動・歩行（スティックを半分倒す）・通常攻撃・連続攻撃・
//   詠唱（サブ武器）・回避・ダッシュ・必殺技・被弾・勝利（ステージクリア）・死亡・動作の切り替え
// 各場面で「実際に表示されたコマ」（heroAnimator の記録）を数え、シートの全コマが出たかを調べる。
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, serve, newPage, go, st, wait, ROOT } from '../lib/harness.mjs';

const CAPTURE = process.argv.includes('--capture');
const BEFORE = process.argv.includes('--before'); // 比較用：正式アニメを切り、以前の「1 枚絵＋仮アニメ」で撮る
const OUT = path.join(ROOT, 'docs/playtest/lio-motion');
// 撮影した生のコマ（大きいのでリポジトリには入れない。tests/e2e/out は .gitignore 済み）。GIF は tools/make-motion-gif.py で作る
const RAW = path.join(ROOT, 'tests/e2e/out/lio-motion', BEFORE ? '_frames_before' : '_frames');
if (CAPTURE) { fs.mkdirSync(RAW, { recursive: true }); }

const srv = await serve();
const browser = await chromium.launch();
const report = { runs: [] };

/** 戦闘を始める（リオ・ステージ 1）。敵の出現を止め、スティック入力をテストから与えられるようにする */
async function startBattle(page, fps) {
  await st(page, (fps) => {
    const s = window.__app.state;
    s.selectedChar = 'n_lio'; s.tutorial.battleHint = true; s.settings.fps = fps;
  }, fps);
  await go(page, 'home'); await wait(300);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.renderer);
  await wait(900);
  await st(page, () => {
    const C = window.__battle, b = C.b;
    window.__inp = { x: 0, y: 0 };
    C.readInput = () => window.__inp;
    b.updateSpawner = () => {}; // 出現を止める（場面ごとに必要な敵だけ置く）
    for (const e of b.enemies) e.dead = true;
    b.enemies.length = 0;
    b.player.iframes = 0;
  });
  await wait(300);
}
const input = (page, x, y) => st(page, ([x, y]) => { window.__inp = { x, y }; }, [x, y]);
const resetStats = (page) => st(page, () => { window.__battle.renderer.animator.stats.frames = {}; });
const readStats = (page) => st(page, () => {
  const R = window.__battle.renderer, A = R.animator, b = window.__battle.b;
  const f = {};
  for (const [k, v] of Object.entries(A.stats.frames)) f[k] = [...v].sort((a, c) => a - c);
  return { frames: f, anim: A.out.anim, sheet: A.out.sheet, face: A.out.face, frame: A.out.frame, pface: b.player.face, fps: window.__battle.fps, frameMs: window.__battle.frameMs };
});
/** 敵を置く（足止め用：動かず攻撃もしない） */
const placeEnemies = (page, list) => st(page, (list) => {
  const b = window.__battle.b, p = b.player;
  for (const [dx, dy] of list) {
    const e = b.spawnEnemy('slime', p.x + dx, p.y + dy);
    if (e) { e.hp = e.maxHp = 1e9; e.speed = 0; e.atk = 0; e.kbRes = 1; }
  }
}, list);
const clearEnemies = (page) => st(page, () => { const b = window.__battle.b; for (const e of b.enemies) e.dead = true; b.enemies.length = 0; });

/** GIF 用：ゲームを遅くして主人公の周りを連続で撮る（撮影の間隔はゲーム時間で記録） */
async function capture(page, name, ms, speed = 0.12) {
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
      return { x: s.x, y: s.y, t: C.b.t, real: performance.now(), z: R.zoom };
    });
    if (info.t === lastT) { await wait(8); continue; } // まだ次の画面が描かれていない
    lastT = info.t;
    const w = 150 * info.z * 1.25, h = 170 * info.z * 1.25;
    const clip = { x: Math.max(0, info.x - w / 2), y: Math.max(0, info.y - h * 0.78), width: w, height: h };
    clip.width = Math.min(clip.width, vp.width - clip.x); clip.height = Math.min(clip.height, vp.height - clip.y);
    await page.screenshot({ path: path.join(dir, String(i).padStart(3, '0') + '.png'), clip });
    times.push(info.t);
    i++;
  }
  await st(page, () => { window.__gameSpeed = 1; });
  fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify(times));
}

async function run(fps, opts = {}) {
  const ctxOpts = { deviceScaleFactor: 2 };
  if (opts.video) ctxOpts.recordVideo = { dir: path.join(RAW, '_video'), size: { width: 390, height: 844 } };
  const { ctx, page } = await newPage(browser, srv.base, devices['iPhone 13'], ctxOpts);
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
    for (const a of A.ANIMS) { const n = A.charAnimFrames('n_lio', a); if (n) out[a] = n; }
    return { sheets: out, info: A.charAnimInfo('n_lio') };
  });
  R.sheets = sheets.sheets; R.info = sheets.info;

  // 1. 待機
  await scene('idle', async () => { await input(page, 0, 0); await wait(1600); await capture(page, '01-idle', 5000, 0.3); });
  // 2. 左右への移動（向きの反転）
  await scene('run-right', async () => { await input(page, 1, 0); await wait(1300); const a = await readStats(page); await capture(page, '02-run-right', 4500); return { flipRight: a.face }; });
  await scene('run-left', async () => { await input(page, -1, 0); await wait(1300); const a = await readStats(page); await capture(page, '03-run-left', 4500); return { flipLeft: a.face }; });
  // 3. 上下・斜め
  await scene('run-up', async () => { await input(page, 0, -1); await wait(900); });
  await scene('run-down', async () => { await input(page, 0, 1); await wait(900); });
  await scene('run-diagonal', async () => { await input(page, 0.71, -0.71); await wait(900); await input(page, -0.71, 0.71); await wait(900); await capture(page, '04-run-diagonal', 4500); });
  // 歩行：スティックを半分ほど倒す（移動速度が遅いと歩く）
  await scene('walk', async () => { await input(page, 0.4, 0); await wait(1600); await capture(page, '05-walk', 6000, 0.25); });
  await input(page, 0, 0); await wait(400);
  // 4. 通常攻撃（立ち止まって・前方の敵へ）
  await placeEnemies(page, [[-70, 0], [-80, 30]]);
  await scene('attack', async () => { await wait(3000); await capture(page, '06-attack', 9000); });
  // 移動しながらの攻撃
  await scene('attack-moving', async () => { await input(page, 0.2, 1); await wait(2600); await input(page, 0, -1); await wait(2400); await input(page, 0, 0); });
  // 5. 連続攻撃：星刃斬を Lv4 にすると背後にも斬撃（2 本）→ 連続攻撃の動作
  await clearEnemies(page);
  await st(page, () => { const b = window.__battle.b; for (let i = 0; i < 3; i++) b.addWeapon('slash', true); });
  await placeEnemies(page, [[-70, 0], [70, 10]]);
  await scene('combo', async () => { await wait(3200); await capture(page, '07-combo', 9000); });
  await clearEnemies(page);
  // 6. 回避（立ち止まって押す）と 7. ダッシュ（移動しながら押す）
  await wait(500);
  await scene('dodge', async () => {
    for (let i = 0; i < 3; i++) { await input(page, 0, 0); await wait(600); await st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); }); await wait(700); }
    if (CAPTURE) { await input(page, 0, 0); await wait(400); const p = capture(page, '08-dodge', 5000); await wait(400); await st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); }); await p; }
  });
  await scene('dash', async () => {
    for (let i = 0; i < 3; i++) { await input(page, i % 2 ? -1 : 1, 0); await wait(500); await st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); }); await wait(600); }
    // ダッシュの直後に指を離す（止まるときは立ち直りのコマまで出る）
    for (let i = 0; i < 2; i++) { await input(page, i % 2 ? -1 : 1, 0); await wait(400); await st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); }); await wait(70); await input(page, 0, 0); await wait(700); }
    if (CAPTURE) { await input(page, 1, 0); await wait(400); const p = capture(page, '09-dash', 5000); await wait(400); await st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); }); await p; }
    await input(page, 0, 0);
  });
  // 詠唱：魔法のサブ武器（魔弾）を持たせ、立ち止まる
  await placeEnemies(page, [[-200, -40]]);
  await st(page, () => { window.__battle.b.addWeapon('bolt', true); });
  await scene('cast', async () => { await wait(9000); });
  await clearEnemies(page);
  // 8. 必殺技
  await placeEnemies(page, [[-120, 0], [120, 30]]);
  await scene('ult', async () => {
    await st(page, () => { const b = window.__battle.b; b.player.ult = 100; b.requestUlt(); });
    await wait(2600);
    if (CAPTURE) {
      await wait(600);
      const p = capture(page, '10-ult', 12000, 0.2);
      await wait(200);
      await st(page, () => { const b = window.__battle.b; b.player.ult = 100; b.requestUlt(); });
      await p;
    }
  });
  await clearEnemies(page);
  // 9. 被弾
  await scene('hurt', async () => {
    for (let i = 0; i < 3; i++) { await st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; p.hp = p.maxHp; b.hurtPlayer(5, p.x + 20, p.y); }); await wait(800); }
    if (CAPTURE) { const p = capture(page, '11-hurt', 4000); await wait(400); await st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; b.hurtPlayer(5, p.x + 20, p.y); }); await p; }
  });
  // 12. 動作の切り替え（走る → 回避 → 走る → 止まる → 攻撃 → 被弾）で足元の位置と大きさが変わらないか
  await placeEnemies(page, [[-90, 0]]);
  await scene('switch', async () => {
    const anchors = [];
    const sample = async () => anchors.push(await st(page, () => { const C = window.__battle, A = C.renderer.animator.out, p = C.b.player; return { anim: A.anim, x: p.x, y: p.y }; }));
    const seq = async () => {
      await input(page, 1, 0); await wait(500); await sample();
      await st(page, () => { const b = window.__battle.b; b.player.dashCharges = 9; b.requestDash(); }); await wait(120); await sample(); await wait(400);
      await input(page, -1, 0.3); await wait(500); await sample();
      await input(page, 0, 0); await wait(1400); await sample();
      await st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; b.hurtPlayer(5, p.x + 20, p.y); }); await wait(100); await sample(); await wait(500);
    };
    await seq();
    if (CAPTURE) { const p = capture(page, '12-switch', 5200, 0.5); await seq(); await p; }
    return { samples: anchors };
  });
  await clearEnemies(page);
  // 11. ステージクリア → 勝利
  await scene('victory', async () => {
    await input(page, 0, 0);
    if (CAPTURE) { const p = capture(page, '13-victory', 6000, 0.35); await wait(300); await st(page, () => window.__battle.b.startClear()); await p; }
    else { await st(page, () => window.__battle.b.startClear()); await wait(2000); }
    await wait(1400);
    return { result: await st(page, () => !!document.querySelector('.result, .bmodal, .result-screen') || window.__app.curName) };
  });
  // 10. 死亡（新しい戦闘で）
  await startBattle(page, fps);
  await scene('death', async () => {
    const kill = () => st(page, () => { const b = window.__battle.b, p = b.player; p.iframes = 0; p.shield = false; p.hp = 1; b.special.revive = 0; p.reviveUsed = true; b.hurtPlayer(1e9, p.x + 10, p.y); });
    if (CAPTURE) { const p = capture(page, '14-death', 6000, 0.3); await wait(400); await kill(); await p; }
    else { await kill(); }
    await wait(2200);
  });
  // 性能（敵 120 体・必殺技中）
  await startBattle(page, fps);
  const perf = await st(page, async () => {
    const C = window.__battle, b = C.b, p = b.player;
    for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2, r = 120 + (i % 5) * 40; b.spawnEnemy(['slime', 'bat', 'goblin'][i % 3], p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
    window.__inp = { x: 0.7, y: 0.3 };
    await new Promise((r) => setTimeout(r, 1500));
    p.ult = 100; b.requestUlt(); p.iframes = 99;
    const ms = [];
    for (let i = 0; i < 40; i++) { await new Promise((r) => requestAnimationFrame(r)); ms.push(C.frameMs); }
    await new Promise((r) => setTimeout(r, 1500));
    // メモリの目安：シートの展開分＋全 76 コマを今の画面倍率で拡縮したキャンバス（縁取り版で約 2 倍）
    const A = await import('/js/render/assets.js');
    const info = A.charAnimInfo('n_lio');
    let sheetBytes = 0, frameBytes = 0, frames = 0;
    for (const a of A.ANIMS) {
      const k = A.charAnimFrames('n_lio', a);
      if (!k) continue;
      const e = A.assetEntry('banim', 'n_lio_' + a); sheetBytes += e.w * e.h * 4;
      for (let f = 0; f < k; f++) { const sp = A.animFrameSprite('banim', 'n_lio_' + a, f, 78 / info.bh, C.renderer.s); if (sp) { frameBytes += sp.c.width * sp.c.height * 4; frames++; } }
    }
    return { frameMs: Math.max(...ms), fps: C.fps, enemies: b.enemies.length, sheetMB: sheetBytes / 1048576, framesMB: frameBytes * 2 / 1048576, frames, scale: C.renderer.s };
  });
  R.perf = perf;
  R.requests = await st(page, () => performance.getEntriesByType('resource').filter((e) => /battle\/animations\//.test(e.name)).map((e) => e.name.split('/').pop()));
  R.errors = page.errors.slice();
  await ctx.close();
  return R;
}

report.runs.push(await run(60, { video: CAPTURE && !BEFORE }));
if (!BEFORE) report.runs.push(await run(30));
await browser.close();
srv.close();

// ---- 結果 ----
const lines = [];
for (const R of report.runs) {
  lines.push(`■ ${R.fps}fps（iPhone 13・Chromium） sheets=${JSON.stringify(R.sheets)}`);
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
  lines.push(`  性能：処理 ${R.perf.frameMs.toFixed(2)}ms/フレーム（最大・敵 ${R.perf.enemies} 体＋必殺技）、${Math.round(R.perf.fps)}fps`);
  lines.push(`  読み込んだシート：${R.requests.length} 件／メモリ目安：シート展開 ${R.perf.sheetMB.toFixed(1)}MB＋拡縮済み ${R.perf.framesMB.toFixed(1)}MB（${R.perf.frames} コマ・倍率 ${R.perf.scale.toFixed(2)}）`);
  lines.push(`  JS エラー：${R.errors.length}${R.errors.length ? '\n    ' + R.errors.slice(0, 5).join('\n    ') : ''}`);
  if (R.scenes.switch) lines.push('  切り替え：' + R.scenes.switch.samples.map((s) => s.anim).join(' → '));
}
console.log(lines.join('\n'));
fs.mkdirSync(OUT, { recursive: true });
if (!BEFORE) fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(report, null, 1));
const bad = report.runs.some((R) => R.errors.length);
process.exit(bad ? 1 : 0);
