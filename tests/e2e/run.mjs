// =============================================================
// E2E テスト（Playwright / Chromium）
//   npm run e2e            … 全テスト
//   SHOTS=1 npm run e2e    … スクリーンショットを tests/e2e/out/ に保存
// 静的サーバーを内蔵しているので、事前にサーバーを起動する必要はない。
// =============================================================
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'tests/e2e/out');
const SHOTS = !!process.env.SHOTS;
const ONLY = process.env.ONLY || ''; // ONLY=神域 npm run e2e … 名前にその文字を含む区分だけ（「JavaScript エラー」は常に）
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });

// ---------- 静的サーバー ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end('not found'); return; }
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(f).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

// ---------- ミニテストランナー ----------
const results = [];
let current = '';
function check(cond, msg) {
  results.push({ ok: !!cond, name: current + ' › ' + msg });
  console.log((cond ? '  ✔ ' : '  ✖ ') + msg);
}
function info(msg) { console.log('  ℹ ' + msg); }
async function section(name, fn) {
  if (ONLY && !name.includes(ONLY) && name !== 'JavaScript エラー') return;
  current = name;
  console.log('\n■ ' + name);
  try { await fn(); } catch (e) { results.push({ ok: false, name: name + ' › 例外: ' + e.message }); console.log('  ✖ 例外: ' + e.stack); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(browser, base, device, opts = {}) {
  const ctx = await browser.newContext(Object.assign({}, device, { deviceScaleFactor: 1 }, opts));
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  await page.goto(base + '/index.html');
  await page.waitForFunction(() => window.__app && window.__app.curName === 'title', null, { timeout: 15000 });
  return { ctx, page };
}
/** タイトル → ホーム（ログボを受け取る） */
async function enterHome(page) {
  const vp = page.viewportSize();
  await page.mouse.click(vp.width / 2, vp.height * 0.45);
  await page.waitForFunction(() => window.__app.curName === 'home');
  await wait(500);
  const claim = await page.$('.modal-buttons .btn.gold');
  if (claim) { await claim.click(); await wait(300); }
  await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
}
const go = (page, name, params) => page.evaluate(([n, p]) => window.__app.go(n, p || {}), [name, params]);
const st = (page, fn) => page.evaluate(fn);
async function shot(page, name) { if (SHOTS) await page.screenshot({ path: path.join(OUT, name + '.png') }); }

/** 画面内に収まっているか（横スクロール・はみ出し） */
async function layoutProblems(page) {
  return page.evaluate(() => {
    const W = window.innerWidth, H = window.innerHeight, out = [];
    if (document.documentElement.scrollWidth > W + 1) out.push('document scrollWidth ' + document.documentElement.scrollWidth + ' > ' + W);
    for (const sel of ['#header', '#nav']) {
      const el = document.querySelector(sel);
      if (!el || getComputedStyle(el).display === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(sel + ' out of viewport');
    }
    // 画面内の要素が横にはみ出していないか（スクロール領域内は除く）
    const scr = document.querySelector('#screen');
    if (scr) for (const el of scr.querySelectorAll('button, .panel, .btn, h2, .tabs')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      let p = el.parentElement, inScroller = false;
      while (p && p !== scr) { const cs = getComputedStyle(p); if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') { inScroller = true; break; } p = p.parentElement; }
      if (!inScroller && (r.left < -2 || r.right > W + 2)) { out.push('overflow: ' + el.className + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']'); if (out.length > 6) break; }
    }
    // ホーム：キャラ情報と出撃ボタンが重ならない
    const plate = document.querySelector('.hero-plate'), sortie = document.querySelector('.home-sortie');
    if (plate && sortie && plate.getBoundingClientRect().bottom > sortie.getBoundingClientRect().top + 1) out.push('home: hero-plate overlaps sortie');
    return out;
  });
}

/** CDP でタッチ操作（ドラッグ） */
async function touchDrag(page, pts, stepMs = 30) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
  for (let i = 1; i < pts.length; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pts[i][0], y: pts[i][1] }] }); await wait(stepMs); }
  return async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach(); };
}
async function tap(page, sel) {
  const box = await (await page.$(sel)).boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await wait(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

// =============================================================
const srv = await serve();
const BASE = 'http://127.0.0.1:' + srv.address().port;
const browser = await chromium.launch();
const iphone = devices['iPhone 13'];
let allErrors = [];

await section('起動・タイトル・ホーム', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  check(await page.$('#boot') === null, '起動画面が消える');
  await wait(1500); await shot(page, '01-title');
  const d0 = await st(page, () => window.__app.state.currencies.diamond);
  await enterHome(page);
  const d1 = await st(page, () => window.__app.state.currencies.diamond);
  check(d1 > d0, `ログインボーナスでダイヤ増加 (${d0} → ${d1})`);
  check(await st(page, () => window.__app.state.login.pendingClaim) === false, 'ログボは受け取り済み');
  await shot(page, '02-home');
  check(await st(page, () => document.querySelector('.sortie-main') !== null), '出撃ボタンが表示される');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('レイアウト（各端末・全画面）', async () => {
  const targets = [
    ['iPhone SE', devices['iPhone SE']],
    ['iPhone 13', iphone],
    ['iPhone 14 Pro Max', devices['iPhone 14 Pro Max']],
    ['Pixel 7', devices['Pixel 7']],
    ['Galaxy S9+', devices['Galaxy S9+']],
    ['iPad Mini', devices['iPad Mini']],
    ['PC 1280x800', { viewport: { width: 1280, height: 800 } }],
  ];
  for (const [label, dev] of targets) {
    const { ctx, page } = await newPage(browser, BASE, dev);
    await enterHome(page);
    await st(page, () => { const s = window.__app.state; s.progress.maxStage = 12; s.progress.lastStage = 13; for (let i = 1; i <= 12; i++) s.progress.cleared[i] = { clears: 1, bestTime: 100 }; s.progress.seenFeatures = { equipment: 1, gachaWeapon: 1, gachaArmor: 1, gacha10: 1 }; s.pendingUnlocks = []; });
    const probs = [];
    for (const scr of ['home', 'stages', 'chars', 'equip', 'gacha', 'missions', 'shop', 'codex', 'settings']) {
      await go(page, scr); await wait(250);
      const p = await layoutProblems(page);
      if (p.length) probs.push(scr + ': ' + p.join(' / '));
    }
    check(probs.length === 0, `${label} (${dev.viewport.width}x${dev.viewport.height}) はみ出しなし` + (probs.length ? '\n      ' + probs.join('\n      ') : ''));
    await go(page, 'home'); await wait(200);
    await shot(page, '03-layout-' + label.replace(/\s+/g, '_'));
    allErrors = allErrors.concat(page.errors);
    await ctx.close();
  }
});

await section('戦闘：タッチ操作・回避・必殺・レベルアップ・一時停止', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await page.click('.sortie-main');
  await page.waitForSelector('.tutorial .btn.gold', { timeout: 8000 }).catch(() => {});
  const tut = await page.$('.tutorial .btn.gold');
  check(!!tut, '初回チュートリアルが表示される');
  await shot(page, '10-tutorial');
  if (tut) await tap(page, '.tutorial .btn.gold');
  await wait(400);
  check(await st(page, () => window.__battle.b.paused === false), 'チュートリアルを閉じると開始');
  // タッチでスティック操作：右へドラッグ
  await st(page, () => { window.__battle.b.player.iframes = 999; });
  const x0 = await st(page, () => window.__battle.b.player.x);
  const end = await touchDrag(page, [[120, 600], [150, 600], [190, 600], [200, 600]]);
  await wait(1200);
  check(await st(page, () => !!document.querySelector('.stick.show')), 'ドラッグ中は仮想スティックを表示');
  await shot(page, '11-battle-touch');
  await end();
  await wait(50);
  check(await st(page, () => !document.querySelector('.stick.show')), '指を離すとスティックが消える');
  const x1 = await st(page, () => window.__battle.b.player.x);
  check(x1 - x0 > 80, `タッチドラッグで右へ移動 (Δx=${Math.round(x1 - x0)})`);
  // 上方向
  const y0 = await st(page, () => window.__battle.b.player.y);
  const end2 = await touchDrag(page, [[200, 650], [200, 620], [200, 580]]);
  await wait(800); await end2();
  const y1 = await st(page, () => window.__battle.b.player.y);
  check(y0 - y1 > 60, `上へ移動 (Δy=${Math.round(y1 - y0)})`);
  // 指を離すと停止
  const xa = await st(page, () => window.__battle.b.player.x); await wait(400);
  const xb = await st(page, () => window.__battle.b.player.x);
  check(Math.abs(xb - xa) < 5, '指を離すと停止');
  // 回避
  const dash0 = await st(page, () => window.__battle.b.dashes);
  await tap(page, '.hud-dash'); await wait(200);
  check(await st(page, () => window.__battle.b.dashes) === dash0 + 1, '回避ボタンでダッシュ');
  // 必殺
  await st(page, () => { window.__battle.b.player.ult = 100; });
  await wait(100);
  await tap(page, '.hud-ult'); await wait(300);
  check(await st(page, () => window.__battle.b.ults) === 1, '必殺ボタンで必殺技発動');
  check(await st(page, () => !!document.querySelector('.cutin')), '必殺技カットイン演出');
  await shot(page, '12-ult');
  await wait(1500);
  // レベルアップ
  const lv0 = await st(page, () => window.__battle.b.level);
  await st(page, () => window.__battle.b.gainXp(window.__battle.b.xpNext / window.__battle.b.st.xpMul + 1));
  await page.waitForSelector('.levelup .lu-card', { timeout: 3000 });
  check((await page.$$('.levelup .lu-card')).length === 3, 'レベルアップで3択表示');
  await shot(page, '13-levelup');
  await tap(page, '.levelup .lu-card');
  await wait(400);
  check(await st(page, () => window.__battle.b.level) > lv0, 'レベルが上がる');
  check(await page.$('.levelup') === null, '選択で閉じる');
  // 一時停止
  await tap(page, '.hud-pause'); await wait(200);
  check(await st(page, () => window.__battle.b.paused), '一時停止');
  const t0 = await st(page, () => window.__battle.b.t); await wait(500);
  check(await st(page, () => window.__battle.b.t) === t0, '一時停止中は時間が進まない');
  await shot(page, '14-pause');
  await tap(page, '.pause .btn.gold'); await wait(300);
  check(!(await st(page, () => window.__battle.b.paused)), '再開');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('ステージクリア → 報酬 → 解放', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await st(page, () => { window.__app.state.tutorial.battleHint = true; window.__app.state.progress.maxStage = 2; window.__app.state.progress.cleared = { 1: { clears: 1 }, 2: { clears: 1 } }; });
  const d0 = await st(page, () => window.__app.state.currencies.diamond);
  await go(page, 'battle', { stageId: 3 });
  await page.waitForFunction(() => window.__battle && window.__battle.b);
  await wait(800);
  await st(page, () => { const b = window.__battle.b; b.player.iframes = 9999; window.__god = setInterval(() => { b.player.hp = b.player.maxHp; b.player.iframes = 9; }, 200); b.objective.count = 5; });
  for (let i = 0; i < 80; i++) {
    if (await st(page, () => window.__app.curName === 'result')) break;
    const lu = await page.$('.levelup .lu-card'); if (lu) await lu.click();
    const ch = await page.$('.chest .btn'); if (ch) await ch.click();
    await wait(300);
  }
  check(await st(page, () => window.__app.curName === 'result'), 'リザルト画面へ遷移');
  await wait(900);
  await shot(page, '20-result');
  const s = await st(page, () => ({ max: window.__app.state.progress.maxStage, dia: window.__app.state.currencies.diamond, pend: window.__app.state.pendingUnlocks, items: window.__app.state.equipment.items.length }));
  check(s.max === 3, 'ステージ3クリアで最大ステージ更新');
  check(s.dia >= d0 + 150, `初回クリア報酬ダイヤ (${d0} → ${s.dia})`);
  check(s.items >= 2, '装備ドロップ・初回プレゼント獲得');
  await page.waitForSelector('.unlock-pop, .modal', { timeout: 3000 }).catch(() => {});
  const txt = await st(page, () => (document.querySelector('#overlay') || {}).innerText || '');
  check(txt.includes('装備'), '装備システム解放の演出');
  await shot(page, '21-unlock');
  // リロードしても二重に受け取れない
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.curName === 'title');
  check(await st(page, () => window.__app.state.currencies.diamond) === s.dia, 'リロード後もダイヤ二重取得なし');
  check(await st(page, () => window.__app.state.battle.active) === null, '中断戦闘は残らない');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('敗北・撤退', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await st(page, () => { window.__app.state.tutorial.battleHint = true; });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b); await wait(600);
  await st(page, () => { const b = window.__battle.b; b.player.iframes = 0; b.player.hp = 1; b.hurtPlayer(9999, b.player.x + 1, b.player.y); });
  await page.waitForFunction(() => window.__app.curName === 'result', null, { timeout: 8000 }).catch(() => {});
  check(await st(page, () => window.__app.curName === 'result'), '敗北でリザルト');
  check(await st(page, () => document.querySelector('#screen').innerText.includes('DEFEATED')), '敗北表示');
  check(await st(page, () => window.__app.state.progress.maxStage) === 0, '敗北ではクリア扱いにならない');
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b && !window.__battle.b.over); await wait(600);
  await tap(page, '.hud-pause'); await wait(200);
  await page.click('.pause .btn.danger'); await wait(200);
  const ok = await page.$('.modal-buttons .btn.danger, .modal-buttons .btn.gold');
  if (ok) await ok.click();
  await page.waitForFunction(() => window.__app.curName === 'result', null, { timeout: 5000 }).catch(() => {});
  check(await st(page, () => document.querySelector('#screen').innerText.includes('RETREAT')), '撤退でリザルト');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('神域討伐（巨大ボス）：解放・一覧・詳細・WARNING・形態・討伐・報酬', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await st(page, () => { const S = window.__app.state; S.tutorial.battleHint = true; S.progress.maxStage = 4; for (let i = 1; i <= 4; i++) S.progress.cleared[i] = { clears: 1 }; });
  await go(page, 'stages'); await wait(400);
  check(await st(page, () => !!document.querySelector('.giant-stages .gs-lock') && !document.querySelector('.giant-stages .gs-card')), 'ステージ5クリア前は神域討伐が閉じている');
  await st(page, () => { const S = window.__app.state; S.progress.maxStage = 5; S.progress.cleared[5] = { clears: 1 }; });
  await go(page, 'home'); await wait(200); await go(page, 'stages'); await wait(500);
  const cards = await st(page, () => [...document.querySelectorAll('.giant-stages .gs-card')].map((c) => c.classList.contains('locked')));
  check(cards.length === 16 && !cards[0] && cards.slice(1).every(Boolean), `16 体が並び、1 体目だけ挑める (${cards.length} 体)`);
  const lp = await layoutProblems(page);
  check(lp.length === 0, 'ステージ選択（神域討伐あり）のはみ出しなし ' + lp.join(' / '));
  await st(page, () => document.querySelector('.giant-stages').scrollIntoView());
  await page.click('.giant-stages .gs-card:not(.locked)');
  await page.waitForSelector('.stage-modal', { timeout: 3000 }).catch(() => {});
  await wait(500);
  const mt = await st(page, () => (document.querySelector('#overlay') || {}).innerText || '');
  check(mt.includes('灼熱の魔龍') && mt.includes('第二形態') && mt.includes('初回討伐'), '詳細：名前・専用攻撃・形態・報酬');
  await shot(page, '25-giant-detail');
  const d0 = await st(page, () => window.__app.state.currencies.diamond);
  await page.click('.modal-buttons .btn.gold');
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.b.stage && window.__battle.b.stage.giant, null, { timeout: 8000 });
  check(true, '「討伐に向かう」で巨大ボスの戦闘が始まる');
  await wait(600);
  await st(page, () => { const b = window.__battle.b; window.__god = setInterval(() => { b.player.hp = b.player.maxHp; b.player.iframes = 9; }, 150); b.t = b.objective.at - 0.3; });
  await page.waitForSelector('.giant-warn', { timeout: 5000 }).catch(() => {});
  check(await st(page, () => (document.querySelector('.giant-warn') || {}).innerText || '').then((t) => t.includes('WARNING') && t.includes('灼熱の魔龍')), 'WARNING に名前・称号');
  await shot(page, '26-giant-warning');
  await tap(page, '.giant-warn'); // タップで飛ばす
  await page.waitForFunction(() => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); return e && e.g.state !== 'enter'; }, null, { timeout: 6000 }).catch(() => {});
  await wait(500);
  const hud = await st(page, () => { const G = document.querySelector('.hud-giant'); return { show: !!G && G.classList.contains('show'), name: G ? G.querySelector('.hg-name').textContent : '', phase: G ? G.querySelector('.hg-phase').textContent : '' }; });
  check(hud.show && hud.name === '灼熱の魔龍' && hud.phase === '第一形態', `ボスの HP バー・名前・形態 (${hud.name} ${hud.phase})`);
  check(await st(page, () => !document.querySelector('.giant-warn')), 'タップで WARNING が消える');
  // 第二形態 → 怒り
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); e.hp = e.maxHp * 0.49; });
  await page.waitForSelector('.giant-phase', { timeout: 6000 }).catch(() => {});
  check(await st(page, () => !!document.querySelector('.giant-phase')), '第二形態の帯');
  await wait(2200);
  check(await st(page, () => document.querySelector('.hud-giant .hg-phase').textContent === '第二形態'), 'HUD が第二形態');
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.giant && !x.dead); e.hp = e.maxHp * 0.19; });
  await page.waitForFunction(() => document.querySelector('.hud-giant.enr'), null, { timeout: 6000 }).catch(() => {});
  check(await st(page, () => !!document.querySelector('.hud-giant.enr')), 'HUD に怒り');
  await shot(page, '27-giant-enrage');
  // 討伐
  await wait(1500);
  await st(page, () => { const b = window.__battle.b, e = b.enemies.find((x) => x.giant && !x.dead); e.hp = 0; b.killEnemy(e); });
  await page.waitForSelector('.giant-defeat', { timeout: 4000 }).catch(() => {});
  check(await st(page, () => (document.querySelector('.giant-defeat') || {}).innerText || '').then((t) => t.includes('討伐成功')), '討伐成功の演出');
  check(await st(page, () => window.__battle.b.telegraphs.length === 0 && window.__battle.b.ebullets.length === 0), '討伐後に予兆・弾が残らない');
  await wait(700);
  const tSkip = Date.now();
  await tap(page, '.giant-defeat'); // タップで討伐演出を飛ばす
  await page.waitForFunction(() => window.__app.curName === 'result', null, { timeout: 15000 }).catch(() => {});
  check(Date.now() - tSkip < 3000, `タップで討伐演出を飛ばせる（${Date.now() - tSkip}ms でリザルト）`);
  check(await st(page, () => window.__app.curName === 'result'), 'リザルト画面へ');
  await wait(2000); // レアドロップは 0.9 秒遅れて出る
  await shot(page, '28-giant-result');
  const r = await st(page, () => ({ txt: document.querySelector('#screen').innerText, max: window.__app.state.progress.maxStage, dia: window.__app.state.currencies.diamond, kills: window.__app.state.codex.bosses.fire_dragon || 0, g1: !!window.__app.state.progress.cleared.g1 }));
  check(r.txt.includes('討伐成功') && r.txt.includes('巨大ボス初討伐'), 'リザルト：討伐成功・初討伐');
  check(r.dia >= d0 + 500, `初討伐のダイヤ (${d0} → ${r.dia})`);
  check(r.max === 5, '通常ステージの進行（最大ステージ）は変わらない');
  check(r.kills === 1 && r.g1, '図鑑の討伐数 1・神域討伐 1 をクリア済み');
  check(r.txt.includes('次の巨大ボスへ'), '次の巨大ボスへ進める');
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.curName === 'title');
  check(await st(page, () => window.__app.state.currencies.diamond) === r.dia, 'リロード後もダイヤ二重取得なし');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('強敵討伐（強敵モンスター）：解放・一覧・詳細・予告・形態・討伐・報酬', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await st(page, () => { const S = window.__app.state; S.tutorial.battleHint = true; S.progress.maxStage = 2; for (let i = 1; i <= 2; i++) S.progress.cleared[i] = { clears: 1 }; });
  await go(page, 'stages'); await wait(400);
  check(await st(page, () => !!document.querySelector('.elite-stages .gs-lock') && !document.querySelector('.elite-stages .gs-card')), 'ステージ3クリア前は強敵討伐が閉じている');
  await st(page, () => { const S = window.__app.state; S.progress.maxStage = 3; S.progress.cleared[3] = { clears: 1 }; });
  await go(page, 'home'); await wait(200); await go(page, 'stages'); await wait(500);
  const cards = await st(page, () => [...document.querySelectorAll('.elite-stages .gs-card')].map((c) => c.classList.contains('locked')));
  check(cards.length === 16 && !cards[0] && cards.slice(1).every(Boolean), `16 体が並び、1 体目だけ挑める (${cards.length} 体)`);
  check(await st(page, () => !!document.querySelector('.giant-stages .gs-lock')), '神域討伐（巨大ボス）は別の区分のまま（ステージ5まで閉じている）');
  const lp = await layoutProblems(page);
  check(lp.length === 0, 'ステージ選択（強敵討伐あり）のはみ出しなし ' + lp.join(' / '));
  await st(page, () => document.querySelector('.elite-stages').scrollIntoView());
  await shot(page, '28b-elite-list');
  await page.click('.elite-stages .gs-card:not(.locked)');
  await page.waitForSelector('.stage-modal', { timeout: 3000 }).catch(() => {});
  await wait(500);
  const mt = await st(page, () => (document.querySelector('#overlay') || {}).innerText || '');
  check(mt.includes('闇騎士') && mt.includes('闇斬り') && mt.includes('十字魔剣') && mt.includes('第二形態') && mt.includes('初回討伐'), '詳細：名前・専用攻撃 3 種・形態・報酬');
  await shot(page, '28c-elite-detail');
  const d0 = await st(page, () => window.__app.state.currencies.diamond);
  await page.click('.modal-buttons .btn.gold');
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.b.stage && window.__battle.b.stage.eliteMon, null, { timeout: 8000 });
  check(true, '「討伐に向かう」で強敵の戦闘が始まる');
  await wait(600);
  await st(page, () => { const b = window.__battle.b; window.__god = setInterval(() => { b.player.hp = b.player.maxHp; b.player.iframes = 9; }, 150); b.t = b.objective.at - 0.3; });
  await page.waitForSelector('.elite-warn', { timeout: 5000 }).catch(() => {});
  check(await st(page, () => (document.querySelector('.elite-warn') || {}).innerText || '').then((t) => t.includes('強敵出現') && t.includes('闇騎士') && t.includes('亡国の黒き剣聖')), '強敵出現の予告に名前・称号');
  await shot(page, '28d-elite-warning');
  await tap(page, '.elite-warn'); // タップで飛ばす
  await page.waitForFunction(() => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); return e && e.em.state !== 'enter'; }, null, { timeout: 6000 }).catch(() => {});
  await wait(500);
  const hud = await st(page, () => { const G = document.querySelector('.hud-elite'); return { show: !!G && G.classList.contains('show'), name: G ? G.querySelector('.hg-name').textContent : '', phase: G ? G.querySelector('.hg-phase').textContent : '', giant: document.querySelector('.hud-giant:not(.hud-elite)').classList.contains('show') }; });
  check(hud.show && hud.name === '闇騎士' && hud.phase === '第一形態' && !hud.giant, `強敵専用の HP ゲージ・名前・形態 (${hud.name} ${hud.phase})`);
  check(await st(page, () => !document.querySelector('.elite-warn')), 'タップで予告が消える');
  // 第二形態 → 怒り
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); e.hp = e.maxHp * 0.49; });
  await page.waitForSelector('.giant-phase', { timeout: 6000 }).catch(() => {});
  check(await st(page, () => (document.querySelector('.giant-phase') || {}).innerText || '').then((t) => t.includes('第二形態') && t.includes('魔剣解放')), '第二形態の帯（形態名）');
  await wait(2000);
  check(await st(page, () => document.querySelector('.hud-elite .hg-phase').textContent === '第二形態'), 'HUD が第二形態');
  await st(page, () => { const e = window.__battle.b.enemies.find((x) => x.eliteMon && !x.dead); e.hp = e.maxHp * 0.19; });
  await page.waitForFunction(() => document.querySelector('.hud-elite.enr'), null, { timeout: 6000 }).catch(() => {});
  check(await st(page, () => !!document.querySelector('.hud-elite.enr')), 'HUD に怒り');
  await shot(page, '28e-elite-enrage');
  // 討伐
  await wait(1500);
  await st(page, () => { const b = window.__battle.b, e = b.enemies.find((x) => x.eliteMon && !x.dead); e.hp = 0; b.killEnemy(e); });
  await page.waitForSelector('.elite-defeat', { timeout: 4000 }).catch(() => {});
  check(await st(page, () => (document.querySelector('.elite-defeat') || {}).innerText || '').then((t) => t.includes('強敵討伐')), '強敵討伐の演出');
  check(await st(page, () => window.__battle.b.telegraphs.length === 0 && window.__battle.b.ebullets.length === 0), '討伐後に予兆・弾が残らない');
  await wait(600);
  const tSkip = Date.now();
  await tap(page, '.elite-defeat');
  await page.waitForFunction(() => window.__app.curName === 'result', null, { timeout: 15000 }).catch(() => {});
  check(Date.now() - tSkip < 3000, `タップで討伐演出を飛ばせる（${Date.now() - tSkip}ms でリザルト）`);
  await wait(2000);
  await shot(page, '28f-elite-result');
  const r = await st(page, () => ({ txt: document.querySelector('#screen').innerText, max: window.__app.state.progress.maxStage, dia: window.__app.state.currencies.diamond, kills: (window.__app.state.codex.elites || {}).em_dark_knight || 0, e1: !!window.__app.state.progress.cleared.e1 }));
  check(r.txt.includes('討伐成功') && r.txt.includes('強敵初討伐'), 'リザルト：討伐成功・強敵初討伐');
  check(r.dia >= d0 + 200, `初討伐のダイヤ (${d0} → ${r.dia})`);
  check(r.max === 3, '通常ステージの進行（最大ステージ）は変わらない');
  check(r.kills === 1 && r.e1, '図鑑の討伐数 1・強敵討伐 1 をクリア済み');
  check(r.txt.includes('次の強敵へ'), '次の強敵へ進める（2 体目：ステージ3クリア＋1 体目討伐で解放）');
  await go(page, 'codex'); await wait(300);
  await page.click('.tabs button:nth-child(4)').catch(() => {});
  await wait(300);
  check(await st(page, () => document.querySelector('#screen').innerText.includes('強敵モンスター（強敵討伐）')), '図鑑に強敵モンスターの区分');
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.curName === 'title');
  check(await st(page, () => window.__app.state.currencies.diamond) === r.dia, 'リロード後もダイヤ二重取得なし');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('ガチャ：ダイヤ消費・10連解放・演出', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await st(page, () => { window.__app.state.currencies.diamond = 10000; window.__app.state.settings.autoSkipGacha = false; });
  await go(page, 'gacha'); await wait(300);
  await shot(page, '30-gacha');
  // 単発
  await page.click('.btn.pull.single');
  await wait(300);
  check(await st(page, () => window.__app.state.currencies.diamond) === 9700, '単発で300消費（演出前に確定）');
  check(await st(page, () => JSON.parse(localStorage.getItem('astral_infinity_save')).data.includes('"diamond":9700')), '演出前にセーブ済み');
  await wait(1200); await shot(page, '31-gacha-charge');
  await page.click('.gfx-skip'); await wait(400);
  await page.waitForSelector('.gfx-result, .gfx-list', { timeout: 5000 }).catch(() => {});
  check(!!(await page.$('.gfx-list')), 'スキップで結果一覧');
  await page.evaluate(() => { const b = [...document.querySelectorAll('.gfx button')].find((x) => x.innerText.includes('閉じる')); if (b) b.click(); });
  await wait(400);
  // 10連（ロック中）
  await page.click('.btn.pull.ten'); await wait(300);
  check(await st(page, () => window.__app.state.currencies.diamond) === 9700, '10連はステージ10前はロック（消費なし）');
  // 10連解放
  await st(page, () => { window.__app.state.progress.maxStage = 10; window.__app.state.pendingUnlocks = []; window.__app.refresh(); });
  await wait(300);
  await page.click('.btn.pull.ten'); await wait(300);
  check(await st(page, () => window.__app.state.currencies.diamond) === 6700, '10連で3000消費');
  await wait(2600);
  await shot(page, '32-gacha10');
  await page.click('.gfx-skip'); await wait(500);
  check((await page.$$('.gfx-row')).length === 10, '10件の結果');
  await shot(page, '33-gacha10-result');
  const hist = await st(page, () => window.__app.state.gacha.history.length);
  check(hist === 2, '履歴に記録');
  // ダイヤ不足
  await page.evaluate(() => { const b = [...document.querySelectorAll('.gfx button')].find((x) => x.innerText.includes('閉じる')); if (b) b.click(); });
  await wait(300);
  await st(page, () => { window.__app.state.currencies.diamond = 100; window.__app.refresh(); });
  await wait(200);
  await page.click('.btn.pull.single'); await wait(300);
  check(await st(page, () => window.__app.state.currencies.diamond) === 100, 'ダイヤ不足では消費されない');
  check(await st(page, () => (document.querySelector('#overlay') || {}).innerText.includes('不足')), 'ダイヤ不足の案内');
  await shot(page, '34-gacha-short');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('セーブ：永続化・破損復旧・書き出し/読み込み', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await st(page, () => { window.__app.state.currencies.diamond = 4242; window.__app.save(true); });
  await page.reload(); await page.waitForFunction(() => window.__app && window.__app.curName === 'title');
  check(await st(page, () => window.__app.state.currencies.diamond) === 4242, 'リロード後も保持');
  // 2回保存してバックアップを作り、本体を破損させる
  await st(page, () => { window.__app.save(true); window.__app.state.currencies.diamond = 5000; window.__app.save(true); });
  // 書き込み途中でアプリが落ちた想定（終了時の自動セーブが走らないようにメモリ上の状態を外す）
  await st(page, () => { window.__app.state = null; localStorage.setItem('astral_infinity_save', '{"broken'); });
  await page.reload(); await page.waitForFunction(() => window.__app && window.__app.curName === 'title');
  await wait(900);
  const dia = await st(page, () => window.__app.state.currencies.diamond);
  check(dia === 4242, `破損時にバックアップ（1つ前のセーブ）から復旧 (diamond=${dia})`);
  check(await st(page, () => document.body.innerText.includes('バックアップから復元')), '復旧の通知');
  // 書き出し → 初期化 → 読み込み
  const text = await st(page, () => import('./js/core/storage.js').then((m) => m.exportSave(window.__app.state)));
  check(text.startsWith('ASTRAL-INFINITY-SAVE:'), '書き出しテキスト');
  await st(page, () => { window.__app.state = null; localStorage.clear(); });
  await page.reload(); await page.waitForFunction(() => window.__app && window.__app.curName === 'title');
  check(await st(page, () => window.__app.state.currencies.diamond) === 3000, '初期化で新規データ');
  await enterHome(page);
  await go(page, 'settings'); await wait(300);
  await page.evaluate(() => { const b = [...document.querySelectorAll('#screen button')].find((x) => x.innerText.includes('読み込み')); b.click(); });
  await wait(300);
  await page.fill('.modal textarea', text);
  await page.evaluate(() => { const b = [...document.querySelectorAll('.modal button')].find((x) => /読み込/.test(x.innerText)); b.click(); });
  await wait(300);
  const conf = await page.$('.modal-buttons .btn.danger, .modal-buttons .btn.gold'); if (conf) await conf.click();
  await page.waitForFunction((d) => window.__app && window.__app.state && window.__app.state.currencies.diamond === d, dia, { timeout: 5000 }).catch(() => {});
  check(await st(page, () => window.__app.state.currencies.diamond) === dia, '読み込みで復元');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('パフォーマンス：大量の敵・長時間', async () => {
  const { ctx, page } = await newPage(browser, BASE, iphone);
  await enterHome(page);
  await st(page, () => { window.__app.state.tutorial.battleHint = true; window.__app.state.progress.maxStage = 19; });
  await go(page, 'battle', { stageId: 20 });
  await page.waitForFunction(() => window.__battle && window.__battle.b); await wait(500);
  await st(page, () => {
    const c = window.__battle, b = c.b;
    window.__god = setInterval(() => { b.player.iframes = 9; b.player.hp = b.player.maxHp; if (b.awaitingChoice) b.choose(0); if (b.chestOpen) { b.closeChest(); } document.querySelectorAll('.levelup, .chest').forEach((x) => x.remove()); }, 100);
    for (let i = 0; i < 6; i++) b.gainXp(2000);
    for (let i = 0; i < 300; i++) { const a = Math.random() * 6.28, d = 120 + Math.random() * 400; b.spawnEnemy(['slime', 'bat', 'goblin', 'skeleton', 'wisp'][i % 5] || 'slime', b.player.x + Math.cos(a) * d, b.player.y + Math.sin(a) * d, { force: true }); }
  });
  const mem0 = await st(page, () => (performance.memory ? performance.memory.usedJSHeapSize : 0));
  const end = await touchDrag(page, [[150, 600], [220, 600]]);
  await wait(6000);
  const m = await st(page, () => ({ fps: window.__battle.fps, ms: window.__battle.frameMs, enemies: window.__battle.b.enemies.length, parts: window.__battle.b.parts.length }));
  await shot(page, '40-many-enemies');
  info(`敵 ${m.enemies} 体 / パーティクル ${m.parts} / FPS ${m.fps.toFixed(1)} / 1フレーム処理 ${m.ms.toFixed(2)}ms（ヘッドレス Chromium・GPU なし）`);
  check(m.ms < 16, '大量の敵でも1フレームの処理が16ms未満');
  check(m.enemies <= 260 + 100, '敵数が絶対上限以内');
  // 長時間（実時間 25 秒 + 早送り）
  await wait(19000);
  await end();
  const mem1 = await st(page, () => (performance.memory ? performance.memory.usedJSHeapSize : 0));
  if (mem0) info(`JS ヒープ ${(mem0 / 1048576).toFixed(1)}MB → ${(mem1 / 1048576).toFixed(1)}MB`);
  check(!mem0 || mem1 < mem0 * 2 + 30 * 1048576, 'メモリが大きく増え続けない');
  const ms2 = await st(page, () => window.__battle.frameMs);
  check(ms2 < 16, `長時間後も処理時間を維持 (${ms2.toFixed(2)}ms)`);
  // 低画質設定
  await st(page, () => { window.__app.state.settings.quality = 'low'; window.__app.state.settings.effects = 0.5; window.__battle.renderer.applySettings(window.__app.state.settings); window.__battle.renderer.resize(); });
  await wait(3000);
  info(`低画質：1フレーム処理 ${(await st(page, () => window.__battle.frameMs)).toFixed(2)}ms`);
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('PC：キーボード操作', async () => {
  const { ctx, page } = await newPage(browser, BASE, { viewport: { width: 1280, height: 800 } });
  await enterHome(page);
  await st(page, () => { window.__app.state.tutorial.battleHint = true; });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b); await wait(600);
  await st(page, () => { window.__battle.b.player.iframes = 999; });
  const x0 = await st(page, () => window.__battle.b.player.x);
  await page.keyboard.down('d'); await wait(800); await page.keyboard.up('d');
  check((await st(page, () => window.__battle.b.player.x)) - x0 > 80, 'D キーで右移動');
  const y0 = await st(page, () => window.__battle.b.player.y);
  await page.keyboard.down('ArrowUp'); await wait(600); await page.keyboard.up('ArrowUp');
  check(y0 - (await st(page, () => window.__battle.b.player.y)) > 60, '矢印キーで上移動');
  await page.keyboard.press('Space'); await wait(100);
  check(await st(page, () => window.__battle.b.dashes) === 1, 'Space で回避');
  await page.keyboard.press('Escape'); await wait(100);
  check(await st(page, () => window.__battle.b.paused), 'Esc で一時停止');
  await shot(page, '50-pc');
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('画像素材：ID 対応・優先表示・遅延読み込み・フォールバック', async () => {
  // 実際の assets/manifest.json（提供素材 663 点を変換したもの）で、各画面が素材を使うか確かめる
  const ctx = await browser.newContext(Object.assign({}, iphone, { deviceScaleFactor: 1 }));
  const page = await ctx.newPage();
  page.errors = [];
  const imgReq = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  page.on('request', (r) => { if (/\/assets\/(battle|illustrations|worlds)\//.test(r.url())) imgReq.push(r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) page.errors.push('HTTP ' + r.status() + ' ' + r.url()); });
  await page.goto(BASE + '/index.html');
  await page.waitForFunction(() => window.__app && window.__app.curName === 'title', null, { timeout: 15000 });
  check(imgReq.length < 40, '起動時に素材を一括で読み込まない（タイトルまでの画像要求 ' + imgReq.length + ' 件）');
  await enterHome(page);
  const src = await st(page, () => { const i = document.querySelector('.home-hero .portrait'); return i ? i.getAttribute('src') : ''; });
  check(src.indexOf('assets/illustrations/portraits/') === 0, 'ホームの立ち絵に提供イラストを使う (' + src.slice(0, 44) + ')');
  check(await st(page, () => !!document.querySelector('.home-bg.has-art')), 'ホーム背景にワールド選択背景を使う');
  await go(page, 'stages'); await wait(400);
  check(await st(page, () => !!document.querySelector('.world-head.has-art')), 'ステージ選択にワールド選択背景を使う');
  await go(page, 'codex', { tab: 'enemies' }); await wait(300);
  const ce = await st(page, () => { const i = document.querySelector('.ce-art'); return i ? i.getAttribute('src') : ''; });
  check(ce.indexOf('assets/illustrations/monsters/') === 0, '図鑑のモンスターに提供イラストを使う');
  await st(page, () => { window.__app.state.tutorial.battleHint = true; });
  // 武器を 1 本装備して出撃（HUD の武器表示を確かめる）
  await page.evaluate(async () => {
    const Eq = await import('/js/systems/equipment.js');
    const s = window.__app.state;
    const it = Eq.createItem('w_sword_2');
    s.equipment.items.push(it);
    Eq.equip(s, it.uid);
  });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b); await wait(1800);
  const used = await page.evaluate(async () => {
    const A = await import('/js/render/assets.js');
    const R = window.__battle.renderer;
    const info = A.charAnimInfo('n_lio');
    const fr = A.animFrameSprite('banim', 'n_lio_run', 3, 78 / info.bh, R.s);
    const st = R.animator.stats.frames;
    return {
      hero: !!fr && R.formalNow === true, heroFace: info.face, shown: Object.keys(st).length,
      other: A.hasCharAnims('n_kuro'), mina: A.hasCharAnims('n_mina'), garo: A.hasCharAnims('n_garo'),
      slime: !!A.assetSpriteFit('bmon', 'slime', 42, 2), ground: !!A.assetImage('ground', 1),
      weapon: !!document.querySelector('.hud-weapon img'), unknown: A.assetSprite('bmon', '__none__', 30, 2),
    };
  });
  check(used.hero && used.heroFace === -1 && used.shown >= 1, '戦闘でリオは正式アニメーション（スプライトシート）で動く');
  check(used.other === true && used.mina === true && used.garo === true, '正式アニメーションはリオ・ミナ・完成済みのキャラ（クロなど）・修正版のキャラ（ガロなど）の全員にある');
  check(used.slime && used.ground, '戦闘でモンスターのドット絵と、ワールドの地面を使う');
  check(used.weapon, 'HUD に装備武器のドット絵を表示');
  check(used.unknown === null, '素材の無い ID は null（手続き描画に戻る）');
  // 通常モンスター 16 体の正式アニメーション：出てきた敵が共通のモンスターアニメーション管理で動く
  await page.waitForFunction(() => window.__battle.b.enemies.some((e) => !e.dead && e.ma && e.ma.T), null, { timeout: 8000 }).catch(() => {});
  const mon = await page.evaluate(async () => {
    const MM = await import('/js/data/monsterMotions.js');
    const C = window.__battle, b = C.b, R = C.renderer;
    const live = b.enemies.filter((e) => !e.dead && !e.boss);
    const anim = live.filter((e) => e.ma && e.ma.T);
    const files = [...new Set(performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.includes('/monster_animations/')).map((n) => n.split('/').pop()))];
    return { live: live.length, anim: anim.length, acts: [...new Set(anim.map((e) => e.ma.act))], ok: anim.every((e) => MM.MONSTER_ACTS.includes(e.ma.act) && e.ma.f >= 0 && e.ma.f < e.ma.n), types: R.mon.tab.size, files: files.length };
  });
  check(mon.anim >= 1 && mon.anim === mon.live && mon.ok && mon.types >= 1 && mon.files >= 1, `戦闘の敵は正式アニメーション（共通のモンスターアニメーション管理）で動く（${mon.anim}/${mon.live} 体、動作 ${mon.acts.join('・')}、シート ${mon.files} 枚）`);
  const battleReq = imgReq.filter((u) => /\/battle\/characters\//.test(u)).length;
  check(battleReq <= 2, '戦闘ではそのステージに必要なキャラ素材だけ読む（' + battleReq + ' 件）');
  const animReq = imgReq.filter((u) => /\/battle\/animations\//.test(u));
  check(animReq.length <= 12 && animReq.every((u) => /n_lio_/.test(u)), '正式アニメーションは出撃キャラ（リオ）のシートだけ読む（' + animReq.length + ' 件）');
  await shot(page, '60-assets');
  // ミナで出撃：魔術師の再生設定（mage）で動き、追加で読むのはミナのシートだけ
  const reqBefore = imgReq.length;
  await st(page, () => {
    const s = window.__app.state;
    if (!s.characters.n_mina) { s.characters.n_mina = { lv: 1, lb: 0, shards: 0, obtainedAt: Date.now(), isNew: false }; s.codex.chars.n_mina = true; }
    s.selectedChar = 'n_mina';
  });
  await go(page, 'home'); await wait(300);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.b.charDef.id === 'n_mina'); await wait(1800);
  const mina = await page.evaluate(() => { const R = window.__battle.renderer; return { formal: R.formalNow, profile: R.animator.profile }; });
  const minaReq = imgReq.slice(reqBefore).filter((u) => /\/battle\/animations\//.test(u));
  check(mina.formal && mina.profile === 'mage', 'ミナは魔術師の再生設定の正式アニメーションで動く');
  check(minaReq.length >= 1 && minaReq.length <= 12 && minaReq.every((u) => /n_mina_/.test(u)), 'ミナで出撃すると、ミナのシートだけ追加で読む（' + minaReq.length + ' 件）');
  // 完成済みのキャラ（フェイ・射撃）で出撃：汎用の再生設定で動き、追加で読むのはフェイのシートだけ
  const reqFei = imgReq.length;
  await st(page, () => {
    const s = window.__app.state;
    if (!s.characters.r_fei) { s.characters.r_fei = { lv: 1, lb: 0, shards: 0, obtainedAt: Date.now(), isNew: false }; s.codex.chars.r_fei = true; }
    s.selectedChar = 'r_fei';
  });
  await go(page, 'home'); await wait(300);
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'battle', { stageId: 1 });
  await page.waitForFunction(() => window.__battle && window.__battle.b && window.__battle.b.charDef.id === 'r_fei'); await wait(1800);
  const fei = await page.evaluate(() => { const R = window.__battle.renderer; return { formal: R.formalNow, profile: R.animator.profile, shown: Object.keys(R.animator.stats.frames).length }; });
  const feiReq = imgReq.slice(reqFei).filter((u) => /\/battle\/animations\//.test(u));
  check(fei.formal && fei.profile === 'ranged' && fei.shown >= 1, 'フェイは射撃の再生設定（ranged）の正式アニメーションで動く');
  check(feiReq.length >= 1 && feiReq.length <= 12 && feiReq.every((u) => /r_fei_/.test(u)), 'フェイで出撃すると、フェイのシートだけ追加で読む（' + feiReq.length + ' 件）');
  // 修正版のキャラ（ガロ）：「調整中」の表示は無く、詳細から出撃キャラに設定でき、本人の姿（正式アニメーション）で出撃する
  await st(page, () => {
    const s = window.__app.state;
    for (const id of ['n_garo', 'ex_voidzero', 'mr_zenova']) if (!s.characters[id]) { s.characters[id] = { lv: 1, lb: 0, shards: 0, obtainedAt: Date.now(), isNew: false }; s.codex.chars[id] = true; }
  });
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
  await go(page, 'chars'); await wait(300);
  const pendCards = await st(page, () => document.querySelectorAll('.ccard .ccard-pend').length);
  check(pendCards === 0, '一覧に「調整中」のキャラは無い（' + pendCards + '）');
  await go(page, 'chars', { focus: 'n_garo' }); await wait(300);
  const gd = await st(page, () => { const b = document.querySelector('.cd-sticky button'); return { dis: !!(b && b.disabled), txt: b ? b.textContent : '', note: !!document.querySelector('.cd-pending') }; });
  check(!gd.dis && !/調整中/.test(gd.txt) && !gd.note, 'ガロの詳細：出撃ボタンが押せる（「戦闘モーション調整中」の表示は無い）');
  const selRes = await page.evaluate(async () => { const C = await import('/js/systems/characters.js'); const s = window.__app.state; const r = C.selectChar(s, 'n_garo'); return { r, sel: s.selectedChar }; });
  check(selRes.r === true && selRes.sel === 'n_garo', 'ガロを出撃キャラに設定できる');
  await go(page, 'home'); await wait(300);
  const held = await st(page, () => !!document.querySelector('.home-held'));
  check(!held, 'ホームに「調整中のため、リオで出撃します」は出ない');
  for (const [id, prof, name] of [['n_garo', 'melee', 'ガロ'], ['ex_voidzero', 'ranged', 'ヴォイド・ゼロ'], ['mr_zenova', 'support', 'ゼノヴァ']]) {
    await page.evaluate((cid) => { window.__app.state.selectedChar = cid; }, id);
    await go(page, 'home'); await wait(300);
    await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); });
    const req0 = imgReq.length;
    await go(page, 'battle', { stageId: 1 });
    await page.waitForFunction((cid) => window.__battle && window.__battle.b && window.__battle.b.charDef.id === cid, id); await wait(1800);
    const gb = await page.evaluate(() => { const R = window.__battle.renderer; return { id: window.__battle.b.charDef.id, formal: R.formalNow, profile: R.animator.profile, shown: Object.keys(R.animator.stats.frames).length }; });
    const req = imgReq.slice(req0).filter((u) => /\/battle\/animations\//.test(u));
    check(gb.id === id && gb.formal && gb.profile === prof && gb.shown >= 1, name + 'は本人の姿で出撃し、正式アニメーション（' + prof + '）で動く');
    check(req.length >= 1 && req.length <= 12 && req.every((u) => new RegExp(id + '_').test(u)), name + 'で出撃すると、' + name + 'のシートだけ追加で読む（' + req.length + ' 件）');
  }
  await st(page, () => { window.__battle = null; document.querySelectorAll('.modal, .bmodal').forEach((m) => m.remove()); window.__app.state.selectedChar = 'n_lio'; });
  await go(page, 'home'); await wait(300);
  // 設定で「使わない」にすると手続き描画へ戻る
  await st(page, () => { window.__app.state.settings.useAssets = false; window.__app.applySettings(); });
  await go(page, 'home'); await wait(300);
  const src2 = await st(page, () => { const i = document.querySelector('.home-hero .portrait'); return i ? i.getAttribute('src') : ''; });
  check(src2.startsWith('data:image'), '設定で素材を切ると手続き描画に戻る');
  await st(page, () => { window.__app.state.settings.useAssets = true; window.__app.applySettings(); });
  allErrors = allErrors.concat(page.errors);
  await ctx.close();
});

await section('JavaScript エラー', async () => {
  check(allErrors.length === 0, 'コンソールエラー・未処理例外なし' + (allErrors.length ? '\n      ' + allErrors.slice(0, 10).join('\n      ') : ''));
});

await browser.close();
srv.close();
const fail = results.filter((r) => !r.ok);
console.log(`\n結果: ${results.length - fail.length} / ${results.length} 成功`);
if (fail.length) { console.log('失敗:\n' + fail.map((f) => '  - ' + f.name).join('\n')); process.exit(1); }
