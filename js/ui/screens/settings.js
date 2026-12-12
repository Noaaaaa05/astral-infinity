// =============================================================
// 設定：画質・FPS・演出・サウンド・表記・操作・セーブ管理
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, modal, toast, confirmBox } from '../dom.js';
import { audio } from '../../core/audio.js';
import { exportSave, importSave, clearSave, saveState } from '../../core/storage.js';
import { migrate, createDefaultState } from '../../state/state.js';
import { fmt } from '../../core/format.js';
import { BigNum } from '../../core/bignum.js';
import { clearSpriteCache } from '../../render/sprites.js';
import { assetCount } from '../../render/assets.js';

export const GAME_VERSION = '0.1.0 (第1段階)';

function seg(app, label, key, opts, desc) {
  const st = app.state;
  const row = h('div.set-row', [h('div.set-label', [h('b', label), desc ? h('small', desc) : null])]);
  const g = h('div.seg');
  for (const [v, l] of opts) {
    const b = h('button.seg-btn' + (st.settings[key] === v ? '.active' : ''), { type: 'button', text: l });
    onTap(b, () => {
      st.settings[key] = v;
      app.applySettings(); app.save();
      if (key === 'quality') clearSpriteCache();
      if (key === 'useAssets') clearSpriteCache();
      app.refresh();
    });
    g.appendChild(b);
  }
  row.appendChild(g);
  return row;
}
function slider(app, label, key) {
  const st = app.state;
  const val = h('span.sl-val', Math.round(st.settings[key] * 100) + '%');
  const inp = h('input.slider', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(st.settings[key] * 100)) });
  inp.addEventListener('input', () => {
    st.settings[key] = +inp.value / 100;
    val.textContent = inp.value + '%';
    app.applySettings();
  });
  inp.addEventListener('change', () => { app.save(); if (key === 'se') audio.sfx('coin'); });
  return h('div.set-row', [h('div.set-label', [h('b', label)]), h('div.sl-wrap', [inp, val])]);
}

function exportModal(app) {
  const code = exportSave(app.state);
  const ta = h('textarea.save-code', { readonly: true, rows: '6' });
  ta.value = code;
  const copy = h('button.btn.gold', { type: 'button', html: '<span>コピー</span>' });
  onTap(copy, async () => {
    try { await navigator.clipboard.writeText(code); toast('コピーしました', 'good'); }
    catch (e) { ta.focus(); ta.select(); try { document.execCommand('copy'); toast('コピーしました', 'good'); } catch (_) { toast('長押しして手動でコピーしてください', 'warn'); } }
  });
  const dl = h('button.btn', { type: 'button', html: '<span>ファイルに保存</span>' });
  onTap(dl, () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'astral-infinity-save-' + new Date().toISOString().slice(0, 10) + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  modal([h('p.panel-note', 'この文字列を保存しておくと、別の端末やブラウザでデータを復元できます。'), ta, h('div.row-btns', [copy, dl])], { title: 'セーブデータの書き出し' });
}

function importModal(app) {
  const ta = h('textarea.save-code', { rows: '6', placeholder: 'ASTRAL-INFINITY-SAVE:... を貼り付け' });
  const file = h('input', { type: 'file', accept: '.txt,text/plain', style: { display: 'none' } });
  file.addEventListener('change', () => { const f = file.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { ta.value = String(r.result || ''); }; r.readAsText(f); });
  const pick = h('button.btn.ghost', { type: 'button', html: '<span>ファイルから読込</span>' });
  onTap(pick, () => file.click());
  const m = modal([h('p.panel-note', '書き出したセーブデータを貼り付けてください。現在のデータは上書きされます。'), ta, file, pick], {
    title: 'セーブデータの読み込み',
    buttons: [{ label: 'キャンセル', cls: 'ghost' }, { label: '読み込む', cls: 'danger', fn: () => {
      const r = importSave(ta.value, migrate);
      if (!r.ok) { toast(r.error, 'error', 3500); return false; }
      confirmBox('このデータで上書きしますか？<br><small>最高到達：ステージ' + (r.state.progress.maxStage || 0) + ' / ダイヤ ' + fmt(r.state.currencies.diamond) + '</small>', '上書きする', 'やめる', true).then((ok) => {
        if (!ok) return;
        saveState(r.state);
        app.state = r.state;
        app.applySettings();
        toast('読み込みました', 'good');
        app.go('home');
      });
      return true;
    } }],
  });
  return m;
}

registerScreen('settings', {
  title: '設定',
  back: 'home',
  bgm: 'home',
  navGroup: 'home',
  render(app) {
    const st = app.state;
    const root = h('div.settings');
    root.appendChild(h('div.sec-title', 'グラフィック'));
    root.appendChild(h('div.panel', [
      seg(app, '画質', 'quality', [['low', '低'], ['medium', '中'], ['high', '高'], ['max', '最高']], '低：解像度を下げて軽量化'),
      seg(app, 'フレームレート', 'fps', [[30, '30'], [60, '60']], 'バッテリー節約なら30'),
      seg(app, 'エフェクト量', 'effects', [[0, '少'], [1, '標準']]),
      seg(app, 'ダメージ数値', 'dmgNumbers', [[true, '表示'], [false, '非表示']]),
      seg(app, '画面の揺れ', 'shake', [[true, 'ON'], [false, 'OFF']]),
      seg(app, '揺れの強さ', 'shakeLevel', [[1, '標準'], [0.5, '弱']], '巨大ボスの攻撃・登場などの揺れを弱めます'),
      seg(app, '低負荷モード', 'lowLoad', [[false, 'OFF'], [true, 'ON']], '解像度・粒子・残像・カメラ演出を抑えて動作を軽くします（巨大ボス戦向け）'),
      seg(app, 'フラッシュ軽減', 'flashReduce', [[false, 'OFF'], [true, 'ON']], '強い光の点滅を抑えます'),
      seg(app, '画像素材', 'useAssets', [[true, '使う'], [false, '使わない']],
        assetCount() ? '登録済みの画像素材：' + assetCount() + '点（無いものは手続き描画）' : '画像素材は未登録です（すべて手続き描画で表示）'),
    ]));
    root.appendChild(h('div.sec-title', 'サウンド'));
    root.appendChild(h('div.panel', [slider(app, 'BGM', 'bgm'), slider(app, '効果音', 'se')]));
    root.appendChild(h('div.sec-title', '操作・表示'));
    root.appendChild(h('div.panel', [
      seg(app, 'スティック', 'joystick', [['float', 'フローティング'], ['fixed', '固定']], 'フローティング：触れた場所に出現'),
      seg(app, '数値表記', 'notation', [['jp', '万・億・兆'], ['sci', '指数 (1e8)']], '例：' + fmt(BigNum.fromNumber(123456789012))),
    ]));
    root.appendChild(h('div.sec-title', 'セーブデータ'));
    const ex = h('button.btn', { type: 'button', html: '<span>書き出し</span>' }); onTap(ex, () => exportModal(app));
    const im = h('button.btn', { type: 'button', html: '<span>読み込み</span>' }); onTap(im, () => importModal(app));
    const sv = h('button.btn', { type: 'button', html: '<span>今すぐセーブ</span>' }); onTap(sv, () => { app.save(true); toast(app.lastSaveOk ? 'セーブしました' : 'セーブに失敗しました', app.lastSaveOk ? 'good' : 'error'); });
    const rs = h('button.btn.danger', { type: 'button', html: '<span>データを初期化</span>' });
    onTap(rs, async () => {
      if (!(await confirmBox('すべてのデータを削除して最初から始めますか？<br><b>この操作は取り消せません。</b>', '削除する', 'やめる', true))) return;
      if (!(await confirmBox('本当に削除しますか？（書き出しでバックアップを取ることをおすすめします）', '完全に削除', 'やめる', true))) return;
      clearSave();
      app.state = createDefaultState();
      saveState(app.state);
      toast('データを初期化しました', 'good');
      setTimeout(() => location.reload(), 600);
    });
    root.appendChild(h('div.panel', [
      h('div.panel-note', '進行は自動でセーブされます（端末内の localStorage）。破損時は自動でバックアップから復元します。'),
      h('div.row-btns', [ex, im]),
      h('div.row-btns', [sv, rs]),
      h('div.panel-note', '最終セーブ：' + new Date(st.lastSaveAt || Date.now()).toLocaleString('ja-JP')),
    ]));
    root.appendChild(h('div.sec-title', 'このゲームについて'));
    root.appendChild(h('div.panel.about', [
      h('div', 'ASTRAL INFINITY ― 神域の覚醒 ―'),
      h('div', 'バージョン ' + GAME_VERSION),
      h('div.panel-note', '課金・広告はありません。グラフィック・サウンドはすべてプログラムで生成しています。'),
    ]));
    return root;
  },
});
