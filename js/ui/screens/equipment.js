// =============================================================
// 装備画面：装備枠・所持一覧・詳細（強化/比較/ロック/お気に入り/分解）・一括分解・最適装備
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, modal, toast, confirmBox } from '../dom.js';
import { fmt } from '../../core/format.js';
import { audio } from '../../core/audio.js';
import { SLOTS, EQUIP_BY_ID, SETS } from '../../data/equipment.js';
import { RARITIES } from '../../data/rarity.js';
import { CHAR_BY_ID } from '../../data/characters.js';
import { phaseText } from '../../data/unlocks.js';
import { getGold } from '../../state/state.js';
import { computeStats, powerOf } from '../../systems/stats.js';
import { deployChar } from '../../systems/characters.js';
import {
  INVENTORY_CAP, itemTier, maxEnhance, enhanceCost, enhance, isEquipped, equip, unequip, toggleLock, toggleFav,
  dismantle, dismantleYield, canDismantle, bulkTargets, autoEquip, compareItem, sortItems,
} from '../../systems/equipment.js';
import { itemCard, itemDetail, devTag } from '../components.js';
import { curIcon, icon } from '../../render/icons.js';

let filter = 'all', sort = 'rarity';

function itemModal(app, uid) {
  const st = app.state;
  const it = st.equipment.items.find((i) => i.uid === uid);
  if (!it) return;
  if (it.isNew) { it.isNew = false; app.save(); }
  const base = EQUIP_BY_ID[it.baseId];
  const eq = isEquipped(st, uid);
  const cmp = compareItem(st, deployChar(st), uid);
  const body = h('div.imodal');
  const render = () => {
    body.innerHTML = '';
    const eqNow = isEquipped(st, uid);
    body.appendChild(itemDetail(it));
    if (!eqNow && cmp) {
      const diff = cmp.diff;
      const pos = diff.gt(0), neg = diff.lt(0);
      body.appendChild(h('div.cmp' + (pos ? '.up' : neg ? '.down' : ''), [
        h('span', '装備した場合の戦闘力'),
        h('b', fmt(cmp.cur) + ' → ' + fmt(cmp.next)),
        h('em', (pos ? '▲ +' : neg ? '▼ ' : '±') + fmt(diff.abs())),
      ]));
      const curUid = st.equipment.equipped[base.slot];
      const cur = curUid ? st.equipment.items.find((i) => i.uid === curUid) : null;
      if (cur) body.appendChild(h('div.cmp-cur', '現在の装備：' + EQUIP_BY_ID[cur.baseId].name + ' +' + cur.lv));
    }
    // 強化
    const maxLv = maxEnhance(it);
    const enh = h('div.enh');
    if (it.lv < maxLv) {
      const c = enhanceCost(it);
      enh.appendChild(h('div.enh-cost', { html: '強化 +' + it.lv + ' → +' + (it.lv + 1) + '　' + curIcon('gold') + fmt(c.gold) + '　' + curIcon('stone') + c.stone + '<small>（所持 ' + fmt(getGold(st)) + ' / ' + fmt(st.currencies.stone || 0) + '）</small>' }));
      const b1 = h('button.btn.gold', { type: 'button', html: '<span>強化 +1</span>' });
      const b5 = h('button.btn', { type: 'button', html: '<span>+5まで</span>' });
      const can = getGold(st).gte(c.gold) && (st.currencies.stone || 0) >= c.stone;
      if (!can) { b1.disabled = true; b5.disabled = true; }
      const go = (n) => {
        const r = enhance(st, uid, n);
        if (!r.ok) return toast(r.error, 'error');
        audio.sfx('evolve');
        let msg = '+' + r.lv + ' に強化しました';
        if (r.grown.length) msg += '<br>サブ能力が成長！';
        toast(msg, 'good');
        app.save(); app.updateHeader(); render();
      };
      onTap(b1, () => go(1));
      onTap(b5, () => go(5 - (it.lv % 5)));
      enh.appendChild(h('div.row-btns', [b1, b5]));
      enh.appendChild(h('div.panel-note', '+5 ごとにサブ能力のどれかが成長します。最大 +' + maxLv));
    } else enh.appendChild(h('div.enh-cost', '強化上限に達しています（+' + maxLv + '）'));
    body.appendChild(enh);
    // 操作
    const bEq = h('button.btn.big' + (eqNow ? '.ghost' : '.gold'), { type: 'button', html: '<span>' + (eqNow ? '外す' : '装備する') + '</span>' });
    onTap(bEq, () => {
      if (isEquipped(st, uid)) unequip(st, base.slot); else equip(st, uid);
      audio.sfx('select'); app.save(); m.close(); app.refresh();
    });
    const bLock = h('button.btn.small' + (it.locked ? '.active' : '.ghost'), { type: 'button', html: icon('lock') + '<span>' + (it.locked ? 'ロック中' : 'ロック') + '</span>' });
    onTap(bLock, () => { toggleLock(st, uid); app.save(); render(); });
    const bFav = h('button.btn.small' + (it.fav ? '.active' : '.ghost'), { type: 'button', html: icon('heart') + '<span>' + (it.fav ? 'お気に入り' : 'お気に入り') + '</span>' });
    onTap(bFav, () => { toggleFav(st, uid); app.save(); render(); });
    const y = dismantleYield(it);
    const bDis = h('button.btn.small.danger', { type: 'button', html: icon('trash') + '<span>分解</span>' });
    if (!canDismantle(st, it)) bDis.disabled = true;
    onTap(bDis, async () => {
      const ok = await confirmBox('「' + base.name + ' +' + it.lv + '」を分解しますか？<br>獲得：ゴールド ' + fmt(y.gold) + ' / 強化石 ' + y.stone + (y.awaken ? ' / 覚醒石 ' + y.awaken : ''), '分解する', 'やめる', true);
      if (!ok) return;
      dismantle(st, [uid]);
      audio.sfx('coin'); app.save(); m.close(); app.updateHeader(); app.refresh();
    });
    body.appendChild(h('div.imodal-btns', [bEq, h('div.row-btns', [bLock, bFav, bDis])]));
    if (!canDismantle(st, it)) body.appendChild(h('div.panel-note', '装備中・ロック中・お気に入りの装備は分解できません。'));
    body.appendChild(h('div.forge-note', [devTag('合成・錬成・能力再抽選・装備進化：' + phaseText('forge'))]));
  };
  const m = modal(body, { cls: 'item-modal' });
  render();
}

function bulkModal(app) {
  const st = app.state;
  let maxTier = 1;
  const body = h('div.bulk');
  const render = () => {
    body.innerHTML = '';
    const targets = bulkTargets(st, maxTier);
    let gold = 0, stone = 0, awaken = 0;
    for (const t of targets) { const y = dismantleYield(t); gold += y.gold; stone += y.stone; awaken += y.awaken; }
    body.appendChild(h('div.panel-note', '選んだレアリティ以下で、未装備・未ロック・お気に入りでない装備をまとめて分解します。'));
    body.appendChild(h('div.bulk-tiers', RARITIES.slice(0, 4).map((r) => {
      const b = h('button.chip' + (maxTier === r.tier ? '.active' : ''), { type: 'button', text: r.id + ' 以下' });
      onTap(b, () => { maxTier = r.tier; render(); });
      return b;
    })));
    body.appendChild(h('div.bulk-sum', [h('div', '対象：' + targets.length + ' 個'), h('div', { html: '獲得：' + curIcon('gold') + fmt(gold) + '　' + curIcon('stone') + stone + (awaken ? '　' + curIcon('awaken') + awaken : '') })]));
    const go = h('button.btn.danger.big', { type: 'button', html: '<span>一括分解する</span>' });
    if (!targets.length) go.disabled = true;
    onTap(go, async () => {
      if (!(await confirmBox(targets.length + ' 個の装備を分解します。よろしいですか？', '分解する', 'やめる', true))) return;
      const r = dismantle(st, targets.map((t) => t.uid));
      audio.sfx('coin');
      toast(r.count + ' 個を分解しました', 'good');
      app.save(); app.updateHeader(); m.close(); app.refresh();
    });
    body.appendChild(go);
  };
  const m = modal(body, { title: '一括分解', cls: 'bulk-modal' });
  render();
}

registerScreen('equip', {
  title: '装備',
  feature: 'equipment',
  bgm: 'home',
  render(app) {
    const st = app.state;
    const cid = deployChar(st);
    const s = computeStats(st, cid);
    const root = h('div.equip');
    // 装備枠
    const byUid = new Map(st.equipment.items.map((i) => [i.uid, i]));
    const slots = h('div.eq-slots');
    for (const sl of SLOTS) {
      const uid = st.equipment.equipped[sl.id];
      const it = uid ? byUid.get(uid) : null;
      const cell = h('button.eq-slot' + (it ? '' : '.empty'), { type: 'button' }, [
        it ? itemCard(it) : h('div.eq-empty', { html: icon('equip') }),
        h('div.eq-slot-name', sl.name),
      ]);
      onTap(cell, () => { if (it) itemModal(app, it.uid); else { filter = sl.id; app.refresh(); } });
      slots.appendChild(cell);
    }
    const d = CHAR_BY_ID[cid];
    root.appendChild(h('div.eq-top', [
      h('div.eq-char', [h('b', d.name), h('span', '戦闘力 ' + fmt(powerOf(s)))]),
      slots,
      s.activeSets.length ? h('div.eq-sets', s.activeSets.map((a) => h('span.tag', { style: { '--sc': SETS[a.id].color } }, SETS[a.id].name + a.pieces + '：' + a.desc))) : h('div.eq-sets.none', 'セット効果なし（同じセットを2部位/4部位で発動）'),
      h('div.row-btns', [
        (() => { const b = h('button.btn.gold', { type: 'button', html: icon('auto') + '<span>最適装備</span>' }); onTap(b, () => { const ch = autoEquip(st, cid); audio.sfx(ch ? 'select' : 'click'); toast(ch ? '戦闘力が最大になるよう装備しました' : 'すでに最適な装備です', ch ? 'good' : 'info'); app.save(); app.refresh(); }); return b; })(),
        (() => { const b = h('button.btn', { type: 'button', html: icon('trash') + '<span>一括分解</span>' }); onTap(b, () => bulkModal(app)); return b; })(),
      ]),
    ]));
    // 所持一覧
    const items = st.equipment.items.filter((i) => filter === 'all' || EQUIP_BY_ID[i.baseId].slot === filter);
    const bar = h('div.inv-bar', [
      h('div.inv-count', [h('b', st.equipment.items.length + ' / ' + INVENTORY_CAP), h('span', '所持')]),
      h('div.inv-filters', [['all', '全て']].concat(SLOTS.map((x) => [x.id, x.name])).map(([k, l]) => {
        const b = h('button.chip' + (filter === k ? '.active' : ''), { type: 'button', text: l });
        onTap(b, () => { filter = k; app.refresh(); });
        return b;
      })),
      h('div.inv-sort', [['rarity', 'レア度'], ['level', '強化値'], ['new', '新着']].map(([k, l]) => {
        const b = h('button.chip.small' + (sort === k ? '.active' : ''), { type: 'button', text: l });
        onTap(b, () => { sort = k; app.refresh(); });
        return b;
      })),
    ]);
    root.appendChild(bar);
    const grid = h('div.inv-grid');
    if (!items.length) grid.appendChild(h('div.empty-msg', st.equipment.items.length ? 'この部位の装備はありません。' : '装備はまだありません。ステージで入手するか、召喚で手に入れよう。'));
    for (const it of sortItems(items, sort)) {
      const c = itemCard(it, { equipped: isEquipped(st, it.uid) });
      onTap(c, () => itemModal(app, it.uid));
      grid.appendChild(c);
    }
    root.appendChild(grid);
    return root;
  },
});
