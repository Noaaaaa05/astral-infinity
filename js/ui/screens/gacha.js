// =============================================================
// 召喚（ガチャ）画面
//   ゲーム内通貨「ダイヤ」のみ使用。現実のお金での購入は存在しない。
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, modal, toast, confirmBox } from '../dom.js';
import { fmt } from '../../core/format.js';
import { audio } from '../../core/audio.js';
import { RARITIES, RARITY_BY_ID, guaranteedRates, tierOf } from '../../data/rarity.js';
import { CHARACTERS, CHAR_BY_ID } from '../../data/characters.js';
import { EQUIP_BASES, EQUIP_BY_ID } from '../../data/equipment.js';
import { isUnlocked, phaseText, FEATURE_BY_ID } from '../../data/unlocks.js';
import {
  BANNERS, BANNER_BY_ID, bannerStatus, canPull, pull, COST_SINGLE, COST_TEN, PITY_LIMIT, EXCHANGE_COST, exchangeCharacter,
} from '../../systems/gacha.js';
import { playGacha } from '../gachaFx.js';
import { charPortrait, baseIcon, rarityBadge, devTag } from '../components.js';
import { assetURL } from '../../render/assets.js';
import { curIcon, icon } from '../../render/icons.js';

let curBanner = 'char';

function noDiamondGuide(app, short) {
  const m = modal(h('div.nodia', [
    h('p', { html: 'ダイヤが <b>' + fmt(short) + '</b> 足りません。' }),
    h('p.note', 'ダイヤはゲームを遊ぶだけで手に入ります（課金要素はありません）。'),
    h('ul', [
      h('li', 'ステージ初回クリア：150 / ボス初討伐：300'),
      h('li', 'デイリーミッション：1日 300 / ウィークリー：1週 1,500'),
      h('li', 'ログインボーナス・ショップの無料ダイヤ（毎日）'),
      h('li', '実績の達成報酬・強敵や宝ゴブリンのドロップ'),
      h('li', '隠しボス討伐：500〜3,000'),
    ]),
  ]), {
    title: 'ダイヤ不足',
    buttons: [
      { label: '任務へ', cls: 'ghost', fn: () => { setTimeout(() => app.go('missions'), 0); } },
      { label: 'ショップへ', cls: 'ghost', fn: () => { setTimeout(() => app.go('shop'), 0); } },
      { label: 'ステージへ', cls: 'gold', fn: () => { setTimeout(() => app.go('stages'), 0); } },
    ],
  });
  return m;
}

async function doPull(app, bannerId, count) {
  const st = app.state;
  const chk = canPull(st, bannerId, count);
  if (!chk.ok) {
    if (chk.noDiamond) { audio.sfx('error'); noDiamondGuide(app, chk.short); return; }
    if (chk.full) { toast(chk.error, 'error', 3500); return; }
    toast(chk.error, 'error');
    return;
  }
  // 確定処理 → 即セーブ → 演出（演出中の中断でも結果は保持される）
  const r = pull(st, bannerId, count);
  if (!r.ok) { toast(r.error, 'error'); return; }
  app.save(true);
  app.updateHeader();
  const b = BANNER_BY_ID[bannerId];
  const againOk = canPull(st, bannerId, count).ok;
  await playGacha(r.results, {
    flashReduce: st.settings.flashReduce,
    skipAll: st.settings.autoSkipGacha,
    again: againOk ? { label: 'もう一度 ' + (count === 10 ? '10回' : '1回') + '召喚', fn: () => doPull(app, bannerId, count) } : null,
  });
  if (app.curName === 'gacha') { app.refresh(); app.updateHeader(); }
  audio.playBgm('gacha');
  void b;
}

function ratesModal(bannerId) {
  const b = BANNER_BY_ID[bannerId];
  const g10 = guaranteedRates(2), gp = guaranteedRates(4);
  const table = (rows, title) => h('div.rate-block', [h('div.panel-title', title), h('table.rates', [
    h('tr', [h('th', 'レアリティ'), h('th', '確率')]),
    ...rows.map((r) => h('tr', [h('td', [rarityBadge(r.id), ' ' + RARITY_BY_ID[r.id].name]), h('td', fmtRate(r.rate))])),
  ])]);
  const pool = h('div.rate-pool');
  for (const r of RARITIES) {
    const items = b.kind === 'char' ? CHARACTERS.filter((c) => c.rarity === r.id).map((c) => c.name) : EQUIP_BASES.filter((e) => e.rarity === r.id && b.slots.includes(e.slot)).map((e) => e.name);
    const each = items.length ? r.rate / items.length : 0;
    pool.appendChild(h('div.pool-row', [rarityBadge(r.id), h('span', items.join('、') || '（なし）'), items.length ? h('small', '各 ' + fmtRate(each)) : null]));
  }
  modal(h('div.rates-wrap', [
    h('div.rate-rules', [
      h('p', { html: '<b>通常排出率</b>は下表の通りです（合計100%）。' }),
      h('p', { html: '<b>10連の確定枠</b>：10連の10回目は、1〜9回目にSR以上が1つも出なかった場合のみ「SR以上確定テーブル」で抽選します。' }),
      h('p', { html: '<b>天井</b>：UR以上が出ないまま' + PITY_LIMIT + '回目に到達すると、その1回は「UR以上確定テーブル」で抽選します。UR以上が出た時点で天井カウントは0に戻ります。カウントはガチャの種類ごとに独立しています。' }),
      h('p', { html: '<b>重複</b>：キャラが重複した場合は限界突破用の「欠片」、限界突破MAX後は「覚醒石」に変換されます。' }),
      h('p', { html: '<b>召喚の証</b>：1回召喚するごとに1個獲得。交換所でSR以上のキャラと交換できます（最上位レアも必ず入手可能）。' }),
    ]),
    table(RARITIES.map((r) => ({ id: r.id, rate: r.rate })), '通常排出率'),
    table(g10, '10連確定枠（SR以上確定テーブル）'),
    table(gp, '天井（UR以上確定テーブル）'),
    h('div.panel-title', '排出対象'),
    pool,
  ]), { title: b.name + '：提供割合', cls: 'rates-modal' });
}
function fmtRate(v) { return (v >= 1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v.toFixed(4)).replace(/\.?0+$/, '') + '%'; }

function historyModal(app) {
  const hist = app.state.gacha.history;
  const list = h('div.hist-list');
  if (!hist.length) list.appendChild(h('div.empty-msg', 'まだ召喚していません。'));
  for (const e of hist.slice(0, 100)) {
    const d = new Date(e.t);
    list.appendChild(h('div.hist-row', [
      h('div.hist-head', [h('b', (BANNER_BY_ID[e.banner] || { name: e.banner }).name + ' ×' + e.n), h('span', d.toLocaleString('ja-JP'))]),
      h('div.hist-items', e.r.map(([k, id, rar, pity]) => h('span.hist-item.rart-' + rar, [rarityBadge(rar), ' ' + (k === 'c' ? (CHAR_BY_ID[id] || { name: id }).name : (EQUIP_BY_ID[id] || { name: id }).name), pity ? h('small', '確定') : null]))),
    ]));
  }
  modal(list, { title: '召喚履歴（直近100件）', cls: 'hist-modal' });
}

function exchangeModal(app) {
  const st = app.state;
  const body = h('div.exch');
  const render = () => {
    body.innerHTML = '';
    body.appendChild(h('div.exch-have', { html: '所持：' + curIcon('summonPt') + '<b>' + (st.currencies.summonPt || 0) + '</b> 召喚の証<br><small>召喚1回ごとに1個獲得。運に頼らず確実にキャラクターを入手できます。</small>' }));
    const list = h('div.exch-list');
    for (const c of CHARACTERS.filter((x) => EXCHANGE_COST[x.rarity]).sort((a, b) => tierOf(a.rarity) - tierOf(b.rarity))) {
      const cost = EXCHANGE_COST[c.rarity];
      const owned = !!st.characters[c.id];
      const row = h('div.exch-row.rarb-' + c.rarity, [
        charPortrait(c.id, 56),
        h('div.exch-txt', [h('div', [rarityBadge(c.rarity), ' ', h('b', c.name)]), h('small', owned ? '所持（交換すると欠片/覚醒石）' : c.title)]),
      ]);
      const b = h('button.btn.small' + ((st.currencies.summonPt || 0) >= cost ? '.gold' : ''), { type: 'button', html: curIcon('summonPt') + '<span>' + cost + '</span>' });
      if ((st.currencies.summonPt || 0) < cost) b.disabled = true;
      onTap(b, async () => {
        if (!(await confirmBox('召喚の証 ' + cost + ' 個で「' + c.name + '」と交換しますか？', '交換する'))) return;
        const r = exchangeCharacter(st, c.id);
        if (!r.ok) return toast(r.error, 'error');
        audio.sfx('evolve');
        toast(r.result.isNew ? c.name + ' が仲間になった！' : c.name + '：' + (r.result.dupe === 'shard' ? '欠片+1' : '覚醒石+' + r.result.awaken), 'good');
        app.save(true); render();
      });
      row.appendChild(b);
      list.appendChild(row);
    }
    body.appendChild(list);
  };
  render();
  modal(body, { title: '交換所', cls: 'exch-modal', onClose: () => app.refresh() });
}

function bannerArt(b) {
  const img = assetURL('gacha', 'banner_' + b.id); // 画像素材のバナー（assets/gacha/banner_{バナーID}）
  if (img) return h('div.ban-art.asset', [h('img', { src: img, alt: b.name, draggable: 'false' })]);
  if (b.kind === 'char') {
    const feat = ['ex_voidzero', 'gr_arcadia', 'mr_zenova', 'lr_seraphina', 'ur_chronoa'].filter((id) => CHAR_BY_ID[id]);
    return h('div.ban-art.char', feat.slice(0, 3).map((id, i) => h('div.ban-por.p' + i, [charPortrait(id, i === 0 ? 200 : 150)])));
  }
  if (b.kind === 'equip') {
    const ids = EQUIP_BASES.filter((e) => b.slots.includes(e.slot) && tierOf(e.rarity) >= 5).map((e) => e.id).slice(-3);
    return h('div.ban-art.equip', ids.map((id, i) => h('div.ban-eq.p' + i, [baseIcon(id, i === 1 ? 150 : 110)])));
  }
  return h('div.ban-art.locked', { html: icon('lock') });
}

registerScreen('gacha', {
  title: '召喚',
  bgm: 'gacha',
  render(app) {
    const st = app.state;
    const root = h('div.gacha');
    // バナー選択タブ
    const tabs = h('div.ban-tabs', BANNERS.map((b) => {
      const s = bannerStatus(st, b);
      const t = h('button.ban-tab' + (curBanner === b.id ? '.active' : '') + (s.usable ? '' : '.locked'), { type: 'button', style: { '--bc': b.color } }, [
        s.usable ? null : h('i', { html: icon('lock') }),
        h('span', b.sub.replace('ガチャ', '')),
      ]);
      onTap(t, () => { curBanner = b.id; app.refresh(); });
      return t;
    }));
    root.appendChild(tabs);
    const b = BANNER_BY_ID[curBanner];
    const s = bannerStatus(st, b);
    const hero = h('div.banner' + (s.usable ? '' : '.locked'), { style: { '--bc': b.color } }, [
      h('div.ban-bg'),
      bannerArt(b),
      h('div.ban-txt', [h('div.ban-sub', b.sub), h('div.ban-name', b.name), h('div.ban-desc', b.desc)]),
    ]);
    root.appendChild(hero);
    if (!s.usable) {
      // 未解放 or 開発中（引くボタンは出さない）
      const f = b.feature ? FEATURE_BY_ID[b.feature] : null;
      root.appendChild(h('div.panel.ban-lock', [
        h('div.panel-title', { html: icon('lock') + 'このガチャはまだ利用できません' }),
        s.implemented ? h('p', '解放条件：' + s.reason) : h('p', [devTag(b.phase ? '開発中（第' + b.phase + '段階で実装予定）' : phaseText(b.feature)), h('br'), '解放条件（予定）：' + (b.unlockText || (f ? 'ステージ' + f.stage + 'クリア' : ''))]),
      ]));
      return root;
    }
    // 天井
    const pity = st.gacha.pity[b.pityKey] || 0;
    root.appendChild(h('div.pity', [
      h('div.pity-txt', { html: 'UR以上確定まで あと <b>' + (PITY_LIMIT - pity) + '</b> 回 <small>（現在 ' + pity + ' / ' + PITY_LIMIT + '）</small>' }),
      h('div.pbar.pity-bar', [h('div.pbar-fill', { style: { width: (pity / PITY_LIMIT * 100) + '%' } })]),
    ]));
    // ボタン
    const ten = isUnlocked(st, 'gacha10');
    const b1 = h('button.btn.pull.single', { type: 'button', html: '<span>1回召喚</span><small>' + curIcon('diamond') + COST_SINGLE + '</small>' });
    onTap(b1, () => doPull(app, b.id, 1), 'select');
    const b10 = h('button.btn.pull.ten' + (ten ? '' : '.locked'), { type: 'button', html: (ten ? '' : icon('lock')) + '<span>10回召喚</span><small>' + (ten ? curIcon('diamond') + COST_TEN + '　SR以上1体確定' : 'ステージ10クリアで解放') + '</small>' });
    onTap(b10, () => { if (!ten) { toast('10連召喚はステージ10クリアで解放されます。', 'warn'); return; } doPull(app, b.id, 10); }, 'select');
    root.appendChild(h('div.pull-btns', [b1, b10]));
    root.appendChild(h('div.dia-have', { html: '所持ダイヤ ' + curIcon('diamond') + '<b>' + fmt(st.currencies.diamond) + '</b>　召喚の証 ' + curIcon('summonPt') + '<b>' + (st.currencies.summonPt || 0) + '</b>' }));
    // サブ
    const sub = (ic, label, fn) => { const x = h('button.btn.small.ghost', { type: 'button', html: icon(ic) + '<span>' + label + '</span>' }); onTap(x, fn); return x; };
    const skipBtn = h('button.btn.small' + (st.settings.autoSkipGacha ? '.active' : '.ghost'), { type: 'button', html: '<span>演出スキップ：' + (st.settings.autoSkipGacha ? 'ON' : 'OFF') + '</span>' });
    onTap(skipBtn, () => { st.settings.autoSkipGacha = !st.settings.autoSkipGacha; app.save(); app.refresh(); });
    root.appendChild(h('div.gacha-sub', [sub('info', '提供割合', () => ratesModal(b.id)), sub('history', '履歴', () => historyModal(app)), sub('gift', '交換所', () => exchangeModal(app)), skipBtn]));
    root.appendChild(h('div.gacha-note', '※ダイヤはゲーム内で獲得できる通貨です。現実のお金で購入する機能はありません。すべてのステージは最上位レアなしでクリアできるよう調整しています。'));
    return root;
  },
});
