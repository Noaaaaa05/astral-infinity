// =============================================================
// キャラクター画面：一覧・詳細・レベルアップ・限界突破・出撃キャラ選択
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, toast, confirmBox } from '../dom.js';
import { fmt, fmtPct } from '../../core/format.js';
import { audio } from '../../core/audio.js';
import { CHARACTERS, CHAR_BY_ID, CLASSES } from '../../data/characters.js';
import { tierOf, RARITY_BY_ID } from '../../data/rarity.js';
import { WEAPONS } from '../../data/battleSkills.js';
import { WEAPON_TYPES } from '../../data/equipment.js';
import { ULT_INFO } from '../../battle/ultimates.js';
import { getGold } from '../../state/state.js';
import { computeStats, powerOf, charLevelCap, levelUpCost, levelUpCostN, MAX_LB, collectionBonus } from '../../systems/stats.js';
import { levelUp, maxAffordableLevels, limitBreak, lbStoneCost, selectChar } from '../../systems/characters.js';
import { isDeployable } from '../../data/charMotions.js';
import { charCard, charPortrait, rarityBadge, elemBadge, devTag } from '../components.js';
import { curIcon, icon, skillIconURL } from '../../render/icons.js';
import { strongAgainst } from '../../data/elements.js';
import { ELEMENTS } from '../../data/elements.js';
import { phaseText } from '../../data/unlocks.js';

let sortMode = 'rarity';

function listView(app) {
  const st = app.state;
  const owned = Object.keys(st.characters).filter((id) => CHAR_BY_ID[id]);
  const root = h('div.chars');
  const sorted = CHARACTERS.slice().sort((a, b) => {
    const oa = st.characters[a.id] ? 1 : 0, ob = st.characters[b.id] ? 1 : 0;
    if (oa !== ob) return ob - oa;
    if (sortMode === 'level' && oa) return st.characters[b.id].lv - st.characters[a.id].lv || tierOf(b.rarity) - tierOf(a.rarity);
    if (sortMode === 'power' && oa) return powerOf(computeStats(st, b.id)).cmp(powerOf(computeStats(st, a.id)));
    return tierOf(b.rarity) - tierOf(a.rarity);
  });
  const sortBar = h('div.sortbar', [
    h('div.owned-count', [h('b', owned.length + ' / ' + CHARACTERS.length), h('span', '所持'), h('span.coll', '図鑑ボーナス 全能力 +' + fmtPct(collectionBonus(st)))]),
    h('div.sort-btns', [['rarity', 'レア度'], ['level', 'Lv'], ['power', '戦闘力']].map(([k, l]) => {
      const b = h('button.chip' + (sortMode === k ? '.active' : ''), { type: 'button', text: l });
      onTap(b, () => { sortMode = k; app.refresh(); });
      return b;
    })),
  ]);
  root.appendChild(sortBar);
  const grid = h('div.ccard-grid');
  for (const d of sorted) {
    const card = charCard(d.id, st.characters[d.id], { selected: st.selectedChar === d.id && isDeployable(d.id), pending: !isDeployable(d.id) });
    onTap(card, () => {
      if (!st.characters[d.id]) { toast('未所持：「' + d.name + '」<br>召喚、または召喚の証との交換で入手できます。', 'info'); return; }
      app.go('chars', { focus: d.id });
    });
    grid.appendChild(card);
  }
  root.appendChild(grid);
  return root;
}

function statRow(label, val, diff) { return h('div.st-row', [h('span', label), h('b', val), diff ? h('em', diff) : null]); }

function detailView(app, id) {
  const st = app.state;
  const d = CHAR_BY_ID[id];
  const ent = st.characters[id];
  const s = computeStats(st, id);
  const cap = charLevelCap(ent.lb);
  const pw = powerOf(s);
  const rar = RARITY_BY_ID[d.rarity];
  const root = h('div.cdetail.rarb-' + d.rarity);
  root.style.setProperty('--rc', rar.color);
  const ownedIds = CHARACTERS.filter((c) => st.characters[c.id]).map((c) => c.id);
  const idx = ownedIds.indexOf(id);
  const nav = (dir) => { const n = ownedIds[(idx + dir + ownedIds.length) % ownedIds.length]; app.go('chars', { focus: n }); };
  const prev = h('button.cd-nav.l', { type: 'button', html: icon('back') });
  const next = h('button.cd-nav.r', { type: 'button', html: icon('back') });
  onTap(prev, () => nav(-1)); onTap(next, () => nav(1));
  if (ent.isNew) { ent.isNew = false; app.save(); }
  root.appendChild(h('div.cd-hero', [
    h('div.cd-aura'),
    charPortrait(id, 240),
    prev, next,
    h('div.cd-rar', [rarityBadge(d.rarity), elemBadge(d.element), h('span.tag', CLASSES[d.cls].name)]),
  ]));
  root.appendChild(h('div.cd-name', [h('small', d.title), h('b.rart-' + d.rarity, d.name), h('span.cd-lb', { html: '★'.repeat(ent.lb) + '<i>' + '☆'.repeat(MAX_LB - ent.lb) + '</i>' })]));
  root.appendChild(h('div.cd-power', [h('span', '戦闘力'), h('b', fmt(pw))]));
  // ステータス
  root.appendChild(h('div.panel.cd-stats', [
    statRow('Lv', ent.lv + ' / ' + cap),
    statRow('攻撃力', fmt(s.atk)), statRow('HP', fmt(s.hp)), statRow('防御力', fmt(s.def)),
    statRow('会心率', fmtPct(s.crit)), statRow('会心ダメージ', fmtPct(s.critDmg)),
    statRow('移動速度', fmtPct(s.move, 0)),
    statRow('得意武器', WEAPON_TYPES[d.favored] ? WEAPON_TYPES[d.favored].name + '（装備で攻撃+25%）' : '-'),
    statRow('属性相性', ELEMENTS[d.element].name + ' は ' + (ELEMENTS[strongAgainst(d.element)] ? ELEMENTS[strongAgainst(d.element)].name : '-') + ' に強い'),
  ]));
  // 育成
  const gold = getGold(st);
  const c1 = levelUpCost(ent.lv);
  const nMax = maxAffordableLevels(st, id);
  const lvBtn = (n, label) => {
    const cost = n === 'max' ? levelUpCostN(ent.lv, Math.max(1, nMax)) : levelUpCostN(ent.lv, Math.min(n, cap - ent.lv));
    const b = h('button.btn.lv-btn', { type: 'button', html: '<span>' + label + '</span><small>' + curIcon('gold') + fmt(cost) + '</small>' });
    const cnt = n === 'max' ? nMax : n;
    if (ent.lv >= cap || cnt <= 0 || !gold.gte(cost)) b.disabled = true;
    onTap(b, () => {
      const r = levelUp(st, id, n === 'max' ? nMax : n);
      if (!r.ok) return toast(r.error, 'error');
      audio.sfx('levelup');
      toast(d.name + ' が Lv' + r.lv + ' になった！', 'good');
      app.save(); app.updateHeader(); app.refresh();
    });
    return b;
  };
  const growth = h('div.panel.cd-grow', [
    h('div.panel-title', 'レベルアップ'),
    ent.lv >= cap ? h('div.cd-cap', ent.lb >= MAX_LB ? 'レベル最大です。' + phaseText('awaken') + 'の「覚醒」でさらに強化予定。' : 'レベル上限です。限界突破で上限 +10。') : null,
    h('div.lv-btns', [lvBtn(1, '+1'), lvBtn(10, '+10'), lvBtn('max', '最大 (+' + nMax + ')')]),
  ]);
  // 限界突破
  const lbCost = lbStoneCost(id);
  const lbShard = h('button.btn.gold', { type: 'button', html: '<span>欠片で突破</span><small>欠片 ' + (ent.shards || 0) + ' / 1</small>' });
  if (ent.lb >= MAX_LB || !(ent.shards > 0)) lbShard.disabled = true;
  onTap(lbShard, () => doLB(false));
  const lbStone = h('button.btn', { type: 'button', html: '<span>覚醒石で突破</span><small>' + curIcon('awaken') + (st.currencies.awaken || 0) + ' / ' + lbCost + '</small>' });
  if (ent.lb >= MAX_LB || (st.currencies.awaken || 0) < lbCost) lbStone.disabled = true;
  onTap(lbStone, async () => { if (await confirmBox('覚醒石を ' + lbCost + ' 個使って限界突破しますか？', '突破する')) doLB(true); });
  function doLB(stones) {
    const r = limitBreak(st, id, stones);
    if (!r.ok) return toast(r.error, 'error');
    audio.sfx('evolve');
    toast('限界突破！ ★' + r.lb + '（Lv上限 ' + charLevelCap(r.lb) + '）', 'good');
    app.save(); app.updateHeader(); app.refresh();
  }
  growth.appendChild(h('div.panel-title', '限界突破 ' + ent.lb + ' / ' + MAX_LB));
  growth.appendChild(h('div.panel-note', '突破ごとに全能力 +15%、Lv上限 +10、図鑑ボーナス上昇。重複召喚で「欠片」を入手。'));
  growth.appendChild(h('div.lv-btns', [lbShard, lbStone]));
  root.appendChild(growth);
  // スキル
  const w = WEAPONS[d.weapon];
  root.appendChild(h('div.panel.cd-skills', [
    h('div.panel-title', '固有スキル'),
    h('div.sk-line', [h('img', { src: skillIconURL(w.icon, w.color, 44), alt: '' }), h('div', [h('b', '初期武器：' + w.name), h('span', w.desc)])]),
    h('div.sk-line', [h('div.sk-badge', 'P'), h('div', [h('b', 'パッシブ：' + d.passive.name), h('span', d.passive.desc)])]),
    h('div.sk-line', [h('div.sk-badge.ult', '必'), h('div', [h('b', '必殺技：' + d.ult.name), h('span', d.ult.desc + '（' + (ULT_INFO[d.ult.type] || '') + '）')])]),
    d.awaken ? h('div.sk-line.dim', [h('div.sk-badge', '覚'), h('div', [h('b', '覚醒：' + d.awaken.name), h('span', d.awaken.desc), devTag(phaseText('awaken'))])]) : null,
  ]));
  if (d.lore) root.appendChild(h('div.panel.cd-lore', [h('div.panel-title', 'ストーリー'), h('p', d.lore)]));
  // 出撃
  // 戦闘モーションの修正版待ちのキャラは出撃キャラにできない（育成・図鑑はそのまま。js/data/charMotions.js）
  const pending = !isDeployable(id);
  const sel = st.selectedChar === id && !pending;
  const selBtn = h('button.btn.big' + (sel || pending ? '.ghost' : '.gold'), { type: 'button', html: '<span>' + (pending ? '戦闘モーション調整中（出撃できません）' : sel ? '出撃キャラに設定中' : '出撃キャラにする') + '</span>' });
  if (sel || pending) selBtn.disabled = true;
  if (pending) root.appendChild(h('div.panel.cd-pending', [h('div.panel-title', '戦闘モーション調整中'), h('div.panel-note', 'このキャラの戦闘モーションは修正版を準備中です。完成するまで出撃キャラには設定できません（育成・限界突破・図鑑はこれまでどおり使えます）。')]));
  onTap(selBtn, () => { selectChar(st, id); audio.sfx('select'); toast(d.name + ' を出撃キャラに設定しました', 'good'); app.save(); app.refresh(); });
  root.appendChild(h('div.cd-sticky', [selBtn]));
  return root;
}

registerScreen('chars', {
  title: 'キャラクター',
  bgm: 'home',
  render(app, params) {
    const def = this;
    if (params.focus && app.state.characters[params.focus]) {
      def.back = 'chars';
      def.title = 'キャラ詳細';
      return detailView(app, params.focus);
    }
    def.back = null;
    def.title = 'キャラクター';
    return listView(app);
  },
});
