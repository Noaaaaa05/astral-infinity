// =============================================================
// エントリーポイント
// =============================================================
import { loadState, saveState } from './core/storage.js';
import { audio } from './core/audio.js';
import { createDefaultState, migrate } from './state/state.js';
import { checkLogin, refreshPeriods } from './systems/missions.js';
import { refreshShop } from './systems/shop.js';
import { app } from './ui/app.js';
import { toast } from './ui/dom.js';
import { loadAssetManifest, setAssetsEnabled } from './render/assets.js';
import './ui/screens/title.js';
import './ui/screens/home.js';
import './ui/screens/stages.js';
import './ui/screens/battle.js';
import './ui/screens/result.js';
import './ui/screens/characters.js';
import './ui/screens/equipment.js';
import './ui/screens/gacha.js';
import './ui/screens/missions.js';
import './ui/screens/codex.js';
import './ui/screens/shop.js';
import './ui/screens/settings.js';

// ---- ブラウザのスクロール・ズーム・長押しメニューを抑止（iPhone Safari 対策） ----
function preventBrowserGestures() {
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('textarea')) e.preventDefault(); });
  // スクロール可能な要素以外での touchmove を無効化（ゴム引き・引っ張り更新の防止）
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) { e.preventDefault(); return; }
    let el = e.target;
    if (el.closest && el.closest('.battle')) { e.preventDefault(); return; }
    while (el && el !== document.body) {
      const s = getComputedStyle(el);
      if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight) return;
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && el.scrollWidth > el.clientWidth) return;
      el = el.parentElement;
    }
    e.preventDefault();
  }, { passive: false });
  // 実画面高さ（iOS のアドレスバー対策）
  const setVh = () => document.documentElement.style.setProperty('--vh', window.innerHeight * 0.01 + 'px');
  setVh();
  window.addEventListener('resize', setVh);
  window.addEventListener('orientationchange', () => setTimeout(setVh, 200));
}

// ---- エラーの可視化（開発・テスト用。ゲームは継続） ----
window.__errors = [];
window.addEventListener('error', (e) => { window.__errors.push(String(e.message)); console.error(e.error || e.message); });
window.addEventListener('unhandledrejection', (e) => { window.__errors.push(String(e.reason)); console.error(e.reason); });

function boot() {
  preventBrowserGestures();
  const loaded = loadState(migrate);
  let state = loaded.state;
  let notice = '';
  if (!state) {
    state = createDefaultState();
    if (loaded.corrupted) notice = 'セーブデータが破損していたため、新しいデータで開始します。';
  } else if (loaded.source === 'backup') {
    notice = 'セーブデータの破損を検出したため、<b>バックアップから復元</b>しました。';
  }
  setAssetsEnabled(state.settings.useAssets !== false);
  refreshPeriods(state);
  refreshShop(state);
  checkLogin(state);
  saveState(state);
  app.init(state, document.getElementById('app'));
  // 初回タップでオーディオ解放（iOS）
  const unlock = () => { audio.unlock(); };
  document.addEventListener('pointerdown', unlock, { once: false, passive: true });
  app.go('title', { notice });
  if (notice) setTimeout(() => toast(notice, 'warn', 5000), 600);
  window.__app = app; // テスト用フック
  document.getElementById('boot').remove();
}

// 画像素材の一覧（assets/manifest.json）を読み込んでから起動する。無い・遅い場合は手続き描画のみで起動。
function start() {
  try { boot(); }
  catch (e) {
    console.error(e);
    const b = document.getElementById('boot');
    if (b) b.innerHTML = '<p>起動に失敗しました。</p><pre>' + String(e && e.stack || e) + '</pre>';
  }
}
let started = false;
const startOnce = () => { if (!started) { started = true; start(); } };
loadAssetManifest().then(startOnce, startOnce);
setTimeout(startOnce, 1500);
