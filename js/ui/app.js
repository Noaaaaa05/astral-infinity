// =============================================================
// アプリ本体：状態保持・セーブ・画面遷移・共通ヘッダー/ナビ・機能解放演出
// =============================================================
import { saveState } from '../core/storage.js';
import { audio } from '../core/audio.js';
import { setNotation, fmt } from '../core/format.js';
import { getGold } from '../state/state.js';
import { FEATURE_BY_ID, isUnlocked, isImplemented, unlockConditionText, phaseText } from '../data/unlocks.js';
import { claimableCount } from '../systems/missions.js';
import { h, clear, onTap, modal, toast, closeAllModals } from './dom.js';
import { icon, curIcon, CUR_NAME } from '../render/icons.js';
import { setAssetsEnabled, assetsEnabled, assetURL } from '../render/assets.js';

export const screens = {};
export function registerScreen(name, def) { screens[name] = def; }

const NAV = [
  { id: 'home', label: 'ホーム', icon: 'home' },
  { id: 'chars', label: 'キャラ', icon: 'chara' },
  { id: 'equip', label: '装備', icon: 'equip', feature: 'equipment' },
  { id: 'gacha', label: '召喚', icon: 'gacha' },
  { id: 'missions', label: '任務', icon: 'mission' },
];

class App {
  constructor() {
    this.state = null;
    this.cur = null; this.curName = ''; this.params = null;
    this.saveTimer = 0;
    this.lastSaveOk = true;
  }

  init(state, root) {
    this.state = state;
    this.root = root;
    this.screenEl = document.getElementById('screen');
    this.headerEl = document.getElementById('header');
    this.navEl = document.getElementById('nav');
    this.applySettings();
    // 自動セーブ
    setInterval(() => this.save(), 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.save(true); audio.suspend(); if (this.cur && this.cur.onHide) this.cur.onHide(); }
      else { audio.resume(); }
    });
    window.addEventListener('pagehide', () => this.save(true));
    // プレイ時間
    setInterval(() => { if (!document.hidden) this.state.playTime = (this.state.playTime || 0) + 5; }, 5000);
  }

  applySettings() {
    const s = this.state.settings;
    setNotation(s.notation);
    audio.setVolumes(s.bgm, s.se);
    document.documentElement.classList.toggle('reduce-flash', !!s.flashReduce);
    document.documentElement.classList.toggle('low-fx', s.effects === 0);
    if (assetsEnabled() !== (s.useAssets !== false)) setAssetsEnabled(s.useAssets !== false);
  }

  /** セーブ（force=false の場合は 1.5 秒デバウンス） */
  save(force = false) {
    if (!this.state) return;
    if (!force) {
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.save(true), 1500);
      return;
    }
    clearTimeout(this.saveTimer);
    const r = saveState(this.state);
    if (!r.ok && this.lastSaveOk) toast('セーブに失敗しました：' + r.error + '<br>ストレージの空き容量やプライベートブラウズ設定を確認してください。', 'error', 5000);
    this.lastSaveOk = r.ok;
  }

  go(name, params = {}, opts = {}) {
    const def = screens[name];
    if (!def) { console.error('unknown screen', name); return; }
    if (def.feature && !isUnlocked(this.state, def.feature)) { this.lockedFeature(def.feature); return; }
    if (this.cur && this.cur.onLeave) this.cur.onLeave(this);
    closeAllModals();
    this.prevName = this.curName;
    this.cur = def; this.curName = name; this.params = params;
    document.body.dataset.screen = name;
    this.render(opts.keepScroll);
    if (def.bgm) audio.playBgm(typeof def.bgm === 'function' ? def.bgm(this, params) : def.bgm);
    if (def.onEnter) def.onEnter(this, params);
  }

  /** 現在の画面を再描画（スクロール位置を保持） */
  refresh() { this.render(true); }

  render(keepScroll) {
    const def = this.cur;
    const scrollers = keepScroll ? Array.from(this.screenEl.querySelectorAll('[data-scroll]')).map((e) => [e.dataset.scroll, e.scrollTop]) : [];
    const mainScroll = keepScroll ? this.screenEl.scrollTop : 0;
    clear(this.screenEl);
    this.screenEl.className = 'screen screen-' + this.curName;
    // 画面ごとの背景画像（assets/backgrounds/{画面名}）。無ければ CSS の背景のまま
    const bg = assetURL('bg', this.curName);
    this.screenEl.style.backgroundImage = bg ? 'linear-gradient(rgba(6,6,18,.35), rgba(6,6,18,.6)), url("' + bg + '")' : '';
    this.screenEl.classList.toggle('has-bg', !!bg);
    const el = def.render(this, this.params || {});
    if (el) this.screenEl.appendChild(el);
    this.screenEl.scrollTop = mainScroll;
    for (const [k, v] of scrollers) { const e = this.screenEl.querySelector('[data-scroll="' + k + '"]'); if (e) e.scrollTop = v; }
    const showChrome = def.chrome !== false;
    this.headerEl.style.display = showChrome ? '' : 'none';
    this.navEl.style.display = showChrome && def.nav !== false ? '' : 'none';
    document.body.classList.toggle('chrome-hidden', !showChrome);
    document.body.classList.toggle('nav-hidden', !(showChrome && def.nav !== false));
    if (showChrome) { this.renderHeader(def); this.renderNav(); }
  }

  renderHeader(def) {
    const st = this.state;
    clear(this.headerEl);
    const left = h('div.hdr-left');
    if (def.back) {
      const b = h('button.hdr-back', { type: 'button', html: icon('back') + '<span>' + (def.title || '') + '</span>' });
      onTap(b, () => this.go(typeof def.back === 'string' ? def.back : 'home'), 'back');
      left.appendChild(b);
    } else {
      left.appendChild(h('div.hdr-logo', { html: '<b>ASTRAL</b><i>INFINITY</i>' }));
    }
    const cur = h('div.hdr-cur');
    const chip = (k, val, plusTo) => {
      const c = h('div.cur-chip.cur-' + k, { html: curIcon(k) + '<span>' + val + '</span>', title: CUR_NAME[k] });
      if (plusTo) { c.classList.add('has-plus'); c.appendChild(h('i.plus', '+')); onTap(c, () => this.go(plusTo)); }
      return c;
    };
    cur.appendChild(chip('diamond', fmt(st.currencies.diamond), 'shop'));
    cur.appendChild(chip('gold', fmt(getGold(st))));
    cur.appendChild(chip('stone', fmt(st.currencies.stone || 0)));
    this.headerEl.appendChild(left);
    this.headerEl.appendChild(cur);
  }

  renderNav() {
    clear(this.navEl);
    const st = this.state;
    for (const n of NAV) {
      const locked = n.feature && !isUnlocked(st, n.feature);
      const b = h('button.nav-btn' + (this.curName === n.id || (screens[this.curName] && screens[this.curName].navGroup === n.id) ? '.active' : '') + (locked ? '.locked' : ''), { type: 'button', html: icon(locked ? 'lock' : n.icon) + '<span>' + n.label + '</span>' });
      if (n.id === 'missions') { const c = claimableCount(st); if (c) b.appendChild(h('i.badge', String(c))); }
      if (n.id === 'gacha' && st.currencies.diamond >= 300) b.appendChild(h('i.dot'));
      onTap(b, () => {
        if (locked) return this.lockedFeature(n.feature);
        if (this.curName !== n.id) this.go(n.id);
      });
      this.navEl.appendChild(b);
    }
  }

  /** 未解放機能をタップした時の案内 */
  lockedFeature(id) {
    const f = FEATURE_BY_ID[id];
    if (!f) return;
    if (!isImplemented(id)) toast('<b>' + f.name + '</b><br>' + phaseText(id), 'warn', 2600);
    else toast('<b>' + icon('lock') + f.name + '</b>：' + unlockConditionText(id), 'warn', 2600);
  }

  /** 機能解放演出（保留中のものを順に表示） */
  async showPendingUnlocks() {
    const st = this.state;
    while (st.pendingUnlocks && st.pendingUnlocks.length) {
      const id = st.pendingUnlocks[0];
      const f = FEATURE_BY_ID[id];
      st.pendingUnlocks.shift();
      st.progress.seenFeatures[id] = true;
      this.save();
      if (!f) continue;
      const impl = isImplemented(id);
      audio.sfx(impl ? 'unlock' : 'select');
      const body = h('div.unlock-pop' + (impl ? '' : '.dev'), [
        h('div.unlock-rays'),
        h('div.unlock-icon', { html: icon(impl ? 'star' : 'lock') }),
        h('div.unlock-label', impl ? '新機能解放！' : '解放条件を達成'),
        h('div.unlock-name', f.name),
        h('div.unlock-desc', f.desc),
        impl ? null : h('div.unlock-dev', { html: icon('info') + 'この機能は' + phaseText(id) + 'です。実装後すぐに利用できます。' }),
      ]);
      const m = modal(body, { cls: 'unlock-modal', buttons: [{ label: impl ? 'やったね！' : 'OK', cls: 'gold' }] });
      await m.done;
    }
  }

  /** 通貨表示の更新だけを行う（軽量） */
  updateHeader() { if (this.cur && this.cur.chrome !== false) { this.renderHeader(this.cur); this.renderNav(); } }
}

export const app = new App();
