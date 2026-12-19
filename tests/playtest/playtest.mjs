// =============================================================
// プレイテスト：初心者の流れで全画面を操作し、スクリーンショットと数値を記録する
//   node tests/playtest/playtest.mjs before   → docs/playtest/before/
//   node tests/playtest/playtest.mjs after    → docs/playtest/after/
// 戦闘の移動はゲーム内に読み込んだボット（tests/sim/bot.mjs）が担当し、
// レベルアップ・宝箱・各ボタンは画面をタップして操作する。
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, serve, wait, newPage, go, st, clearToasts, tap, touchDrag, ROOT } from '../lib/harness.mjs';

const label = process.argv[2] || 'after';
const OUT = path.join(ROOT, 'docs/playtest', label);
fs.mkdirSync(OUT, { recursive: true });
const SPEED = Number(process.env.SPEED || 3);
const metrics = { label, date: new Date().toISOString(), notes: [] };
const log = (s) => { console.log(s); metrics.notes.push(s); };

const srv = await serve();
const browser = await chromium.launch();
const { ctx, page } = await newPage(browser, srv.base, devices['iPhone 13']);
const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 80 }); };

/** 戦闘をボットで進める（レベルアップ・宝箱は画面タップで処理） */
async function playBattle(prefix, opts = {}) {
  await page.waitForFunction(() => window.__battle && window.__battle.b, null, { timeout: 8000 });
  await wait(300);
  const tut = await page.$('.tutorial .btn.gold');
  if (tut) { await shot(prefix + '-tutorial'); await tap(page, tut); await wait(300); }
  await st(page, async (o) => {
    const bot = await import('/tests/sim/bot.mjs');
    const c = window.__battle;
    c.readInput = () => { if (!o.naive) bot.botInput(c.b); else { const t = c.b.t; c.b.setInput(Math.cos(t * 0.5), Math.sin(t * 0.7)); } return { x: c.b.input.x, y: c.b.input.y }; };
    window.__gameSpeed = o.speed;
    window.__pt = { firstLv: -1, minHp: 1, samples: [] };
    window.__ptTimer = setInterval(() => {
      const b = c.b; if (!b) return;
      if (b.level > 1 && window.__pt.firstLv < 0) window.__pt.firstLv = b.t;
      window.__pt.minHp = Math.min(window.__pt.minHp, b.player.hp / b.player.maxHp);
      window.__pt.samples.push([Math.round(b.t), b.level, b.kills, b.enemies.length]);
    }, 1000);
  }, { speed: opts.speed || SPEED, naive: !!opts.naive });
  const shots = new Set();
  const t0 = Date.now();
  for (;;) {
    if (await st(page, () => window.__app.curName === 'result')) break;
    if (Date.now() - t0 > (opts.maxMs || 240000)) { log(`${prefix}: 時間切れで撤退`); await st(page, () => window.__battle.b.retreat()); await wait(1500); break; }
    const lu = await page.$('.levelup .lu-card');
    if (lu) { if (!shots.has('lu')) { shots.add('lu'); await wait(350); await shot(prefix + '-levelup'); } await tap(page, lu); }
    const ch = await page.$('.chest .btn');
    if (ch) { if (!shots.has('chest')) { shots.add('chest'); await wait(900); await shot(prefix + '-chest'); } await tap(page, ch); }
    const info = await st(page, () => { const b = window.__battle && window.__battle.b; return b ? { t: b.t, boss: !!b.boss, bossHp: b.boss ? b.boss.hp / b.boss.maxHp : 1, warn: !!document.querySelector('.boss-warn'), lv: b.level, ult: b.player.ult } : null; });
    if (!info) { await wait(200); continue; }
    if (info.t > 8 && !shots.has('early')) { shots.add('early'); await shot(prefix + '-battle-early'); }
    if (info.t > 60 && !shots.has('mid')) { shots.add('mid'); await shot(prefix + '-battle-mid'); }
    if (info.warn && !shots.has('warn')) { shots.add('warn'); await shot(prefix + '-boss-warning'); }
    if (info.boss && !shots.has('boss') && info.bossHp < 0.98) { shots.add('boss'); await shot(prefix + '-boss'); }
    if (info.boss && !shots.has('phase') && info.bossHp < 0.45) { shots.add('phase'); await shot(prefix + '-boss-phase2'); }
    if (opts.ultShot && info.ult >= 100 && !shots.has('ult')) {
      shots.add('ult'); await st(page, () => { window.__gameSpeed = 1; });
      await tap(page, '.hud-ult'); await wait(450); await shot(prefix + '-ult'); await wait(900); await shot(prefix + '-ult-fx');
      await st(page, (s) => { window.__gameSpeed = s; }, opts.speed || SPEED);
    }
    await wait(250);
  }
  const pt = await st(page, () => { clearInterval(window.__ptTimer); window.__gameSpeed = 0; return window.__pt; });
  await wait(1200);
  await clearToasts(page);
  await shot(prefix + '-result');
  const res = await st(page, () => document.querySelector('#screen').innerText.split('\n').slice(0, 3).join(' '));
  return { pt, res };
}

// ---------- 1. タイトル・ホーム ----------
await wait(1800); await shot('01-title');
await page.mouse.click(195, 380);
await page.waitForFunction(() => window.__app.curName === 'home');
await wait(700); await shot('02-login-bonus');
const claim = await page.$('.modal-buttons .btn.gold'); if (claim) await tap(page, claim);
await wait(400); await clearToasts(page); await shot('03-home');

// ---------- 2. キャラ・ステージ選択 ----------
await go(page, 'chars'); await wait(400); await clearToasts(page); await shot('04-chars');
await page.click('.ccard'); await wait(400); await shot('05-char-detail');
await go(page, 'stages'); await wait(500); await shot('06-stages');
await page.click('.wnode.current'); await wait(400); await shot('07-stage-detail');

// ---------- 3. ステージ1（初心者：ボット操作・早送り） ----------
await page.click('.modal-buttons .btn.gold');
const s1 = await playBattle('10-stage1', { ultShot: true });
log(`ステージ1: ${s1.res} / 最初のレベルアップ ${s1.pt.firstLv.toFixed(1)}秒 / 最低HP ${(s1.pt.minHp * 100).toFixed(0)}% / 推移[秒,Lv,撃破,敵数] ${JSON.stringify(s1.pt.samples.filter((_, i) => i % 6 === 0))}`);
metrics.stage1 = s1;

// ---------- 4. 育成なしでステージ2・3 ----------
for (const n of [2, 3]) {
  await go(page, 'battle', { stageId: n });
  const r = await playBattle('1' + n + '-stage' + n, {});
  log(`ステージ${n}（育成なし）: ${r.res} / 最低HP ${(r.pt.minHp * 100).toFixed(0)}% / 最終Lv ${r.pt.samples.length ? r.pt.samples[r.pt.samples.length - 1][1] : '-'}`);
  metrics['stage' + n] = r;
  await page.evaluate(() => document.querySelectorAll('.modal-buttons .btn').forEach((b) => b.click()));
}

// ---------- 5. 育成（キャラ強化・装備） ----------
await go(page, 'chars', { focus: await st(page, () => window.__app.state.selectedChar) }); await wait(400);
const lvBtn = await page.$$('.lv-btns:first-of-type .btn');
log(`キャラ強化ボタン数: ${lvBtn.length}`);
if (lvBtn.length) { await tap(page, lvBtn[lvBtn.length - 1]); await wait(400); }
await clearToasts(page); await shot('20-char-levelup');
await go(page, 'equip'); await wait(400); await clearToasts(page); await shot('21-equip');
const ic = await page.$('.inv-grid .icard'); if (ic) { await tap(page, ic); await wait(400); await shot('22-item-detail'); await page.evaluate(() => document.querySelectorAll('.modal .btn').forEach((b) => { if (b.innerText.includes('強化 +1')) b.click(); })); await wait(300); await shot('23-item-enhanced'); await page.evaluate(() => { const x = document.querySelector('.modal-x'); if (x) x.click(); }); }
await wait(300);
const auto = await page.$('.eq-top .btn.gold'); if (auto) { await tap(page, auto); await wait(400); }
await clearToasts(page); await shot('24-equip-auto');

// ---------- 6. ボス戦（ステージ5） ----------
await st(page, () => { const s = window.__app.state; s.progress.maxStage = Math.max(4, s.progress.maxStage); s.characters[s.selectedChar].lv = Math.max(22, s.characters[s.selectedChar].lv); });
await go(page, 'battle', { stageId: 5 });
const s5 = await playBattle('30-stage5', { speed: 3 });
log(`ステージ5ボス戦（Lv22）: ${s5.res} / 最低HP ${(s5.pt.minHp * 100).toFixed(0)}%`);
metrics.stage5 = s5;
await wait(1000);
const unlock = await page.$('.modal'); if (unlock) { await shot('31-unlock'); await page.evaluate(() => document.querySelectorAll('.modal-buttons .btn').forEach((b) => b.click())); }

// ---------- 7. ガチャ ----------
await st(page, () => { const s = window.__app.state; s.currencies.diamond = Math.max(s.currencies.diamond, 6600); s.settings.autoSkipGacha = false; });
await go(page, 'gacha'); await wait(500); await clearToasts(page); await shot('40-gacha');
await tap(page, '.btn.pull.single');
await wait(1100); await shot('41-gacha-circle');
await wait(1300); await shot('42-gacha-reveal');
for (let i = 0; i < 8; i++) { if (await page.$('.gfx-list')) break; await page.mouse.click(195, 600); await wait(700); if (i === 1) await shot('43-gacha-card'); }
await shot('44-gacha-result');
await page.evaluate(() => { const b = [...document.querySelectorAll('.gfx button')].find((x) => x.innerText.includes('閉じる')); if (b) b.click(); });
await st(page, () => { window.__app.state.progress.maxStage = Math.max(10, window.__app.state.progress.maxStage); window.__app.state.pendingUnlocks = []; window.__app.refresh(); });
await wait(400);
await tap(page, '.btn.pull.ten');
await wait(1500); await shot('45-gacha10-circle');
await wait(1500); await shot('46-gacha10-cards');
for (let i = 0; i < 16; i++) { if (await page.$('.gfx-list')) break; await page.mouse.click(195, 600); await wait(600); if (i === 3) await shot('47-gacha10-flip'); }
await shot('48-gacha10-result');
await page.evaluate(() => { const b = [...document.querySelectorAll('.gfx button')].find((x) => x.innerText.includes('閉じる')); if (b) b.click(); });

// ---------- 8. キャラ選択（ガチャで得たキャラに切替） ----------
await go(page, 'chars'); await wait(400); await clearToasts(page); await shot('50-chars-after-gacha');
const best = await st(page, () => { const ids = Object.keys(window.__app.state.characters); return ids[ids.length - 1]; });
await go(page, 'chars', { focus: best }); await wait(400);
const sel = await page.$('.cd-sticky .btn'); if (sel) await tap(page, sel);
await wait(300); await clearToasts(page); await shot('51-char-selected');
log(`キャラ切替: ${best} → 選択中 ${await st(page, () => window.__app.state.selectedChar)}`);

// ---------- 9. その他の画面 ----------
for (const [n, scr] of [['60-missions', 'missions'], ['61-codex', 'codex'], ['62-shop', 'shop'], ['63-settings', 'settings']]) { await go(page, scr); await wait(400); await clearToasts(page); await shot(n); }
await go(page, 'home'); await wait(400); await clearToasts(page); await shot('64-home-later');

// ---------- 10. セーブ・ロード ----------
const before = await st(page, () => ({ dia: window.__app.state.currencies.diamond, max: window.__app.state.progress.maxStage, chars: Object.keys(window.__app.state.characters).length }));
await page.reload(); await page.waitForFunction(() => window.__app && window.__app.curName === 'title');
const after = await st(page, () => ({ dia: window.__app.state.currencies.diamond, max: window.__app.state.progress.maxStage, chars: Object.keys(window.__app.state.characters).length }));
log(`セーブ・ロード: ${JSON.stringify(before)} → ${JSON.stringify(after)} ${JSON.stringify(before) === JSON.stringify(after) ? '一致' : '不一致'}`);

metrics.errors = page.errors;
log(`JSエラー: ${page.errors.length}件 ${page.errors.slice(0, 5).join(' | ')}`);
fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify(metrics, null, 1));
await browser.close();
srv.close();
