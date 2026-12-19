// =============================================================
// 共通 UI 部品：レアリティ表示・キャラカード・装備カード・報酬表示 など
// =============================================================
import { h } from './dom.js';
import { fmt, fmtPct } from '../core/format.js';
import { RARITY_BY_ID, tierOf } from '../data/rarity.js';
import { ELEMENTS } from '../data/elements.js';
import { CHAR_BY_ID, CLASSES } from '../data/characters.js';
import { EQUIP_BY_ID, SLOT_BY_ID, SUBSTATS, UNIQUES, SETS, STAT_LABEL, MAIN_STAT, mainStatValue, WEAPON_TYPES } from '../data/equipment.js';
import { heroArtURL } from '../render/charArt.js';
import { equipArtURL } from '../render/equipArt.js';
import { assetURL } from '../render/assets.js';
import { enemyIconURL } from '../render/sprites.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { curIcon, CUR_NAME, icon } from '../render/icons.js';
import { itemTier, maxEnhance } from '../systems/equipment.js';

export function rarityBadge(rid, cls = '') {
  const r = RARITY_BY_ID[rid];
  return h('span.rar.rar-' + rid + (cls ? '.' + cls : ''), { text: rid, title: r ? r.name : rid });
}
export function elemBadge(eid) {
  const e = ELEMENTS[eid];
  if (!e) return h('span.elem.elem-none', '無');
  return h('span.elem.elem-' + eid, { text: e.name, style: { '--ec': e.color } });
}

const DPR = () => Math.min(2, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));

/**
 * キャラクターの肖像 <img>
 *   mode: full（全身イラスト）/ card（膝上）/ bust（胸から上）。未指定ならサイズで決める。
 *   提供素材の立ち絵（portrait/{キャラID}）があればそれを使い、bust では上半身を切り出す。
 *   opts.asset で別の素材（cutin・chibi など）を優先できる。無ければ手続き描画。
 */
export function charPortrait(id, size = 96, opts = {}) {
  const d = CHAR_BY_ID[id];
  const mode = opts.mode || (size <= 72 ? 'bust' : size <= 150 ? 'card' : 'full');
  let src = null, cls = 'img.portrait.pm-' + mode;
  if (opts.asset) src = assetURL(opts.asset, id);
  if (!src) { src = assetURL('portrait', id); if (src && mode === 'bust') cls += '.asset-crop'; }
  if (src) cls += '.asset' + (opts.silhouette ? '.silhouette' : '');
  else src = heroArtURL(d, Math.min(640, Math.round(size * DPR())), mode, opts);
  return h(cls, { src, alt: d.name, draggable: 'false', width: size, height: size, decoding: 'async', loading: opts.eager ? 'eager' : 'lazy' });
}

/** 装備アイコンの画像 URL（提供素材の装備イラスト iequip/{装備ID} があれば素材、無ければ手続き描画） */
export function equipIconSrc(base, size = 72, stage = 0) {
  return assetURL('iequip', base.id) || equipArtURL(base, Math.min(320, Math.round(size * DPR())), stage);
}
/** モンスター・ボスの絵の URL（提供素材 imon/{敵ID}・iboss/{ボスID}、無ければ手続き描画） */
export function enemyArtSrc(id, boss = false, size = 64) {
  return assetURL(boss ? 'iboss' : 'imon', id) || enemyIconURL(boss ? BOSSES[id] : ENEMIES[id], size, boss);
}
/** 強化段階（見た目の発光）：最大強化の半分で 1、最大で 2 */
export function enhanceStage(item) {
  const m = maxEnhance(item);
  return item.lv >= m ? 2 : item.lv >= m / 2 ? 1 : 0;
}

/** キャラカード（一覧用） */
export function charCard(id, entry, opts = {}) {
  const d = CHAR_BY_ID[id];
  const owned = !!entry;
  const c = h('div.ccard.rarb-' + d.rarity + (owned ? '' : '.unowned') + (opts.selected ? '.selected' : ''), [
    h('div.ccard-bg'),
    charPortrait(id, 112, { silhouette: !owned && !opts.reveal }),
    rarityBadge(d.rarity, 'ccard-rar'),
    h('div.ccard-elem', [elemBadge(d.element)]),
    owned ? h('div.ccard-lv', 'Lv' + entry.lv) : null,
    owned && entry.lb ? h('div.ccard-lb', { html: '★'.repeat(entry.lb) }) : null,
    owned && entry.shards ? h('div.ccard-shard', '欠片' + entry.shards) : null,
    owned && entry.isNew ? h('div.new-tag', 'NEW') : null,
    opts.selected ? h('div.ccard-sel', '出撃中') : null,
    opts.pending ? h('div.ccard-pend', '調整中') : null, // 戦闘モーションの修正版待ち（出撃不可）
    h('div.ccard-name', owned || opts.reveal ? d.name : '？？？'),
  ]);
  return c;
}

/** 装備アイコンカード */
export function itemCard(item, opts = {}) {
  const base = EQUIP_BY_ID[item.baseId];
  const stage = enhanceStage(item);
  const c = h('div.icard.rarb-' + base.rarity + (opts.selected ? '.selected' : '') + (opts.dim ? '.dim' : '') + (stage ? '.enh' + stage : ''), [
    h('img', { src: equipIconSrc(base, 72, stage), alt: base.name, draggable: 'false' }),
    rarityBadge(base.rarity, 'icard-rar'),
    item.lv ? h('div.icard-lv', '+' + item.lv) : null,
    item.locked ? h('div.icard-lock', { html: icon('lock') }) : null,
    item.fav ? h('div.icard-fav', { html: icon('heart') }) : null,
    opts.equipped ? h('div.icard-eq', 'E') : null,
    item.isNew ? h('div.new-tag', 'NEW') : null,
  ]);
  return c;
}
export function baseIcon(baseId, size = 72) {
  const base = EQUIP_BY_ID[baseId];
  return h('img', { src: equipIconSrc(base, size), alt: base.name, draggable: 'false' });
}

export function statValueText(stat, v) {
  if (stat === 'amount' || stat === 'dashCharges' || stat === 'summons' || stat === 'chain' || stat === 'pierce') return '+' + Math.round(v);
  if (stat === 'regen' || stat === 'lifesteal') return '+' + fmtPct(v, 2);
  return '+' + fmtPct(v, 1);
}

/** 装備の詳細（ステータス一覧） */
export function itemDetail(item) {
  const base = EQUIP_BY_ID[item.baseId];
  const t = itemTier(item);
  const ms = MAIN_STAT[base.slot];
  const rows = [];
  rows.push(h('div.idet-main', [h('span', STAT_LABEL[ms.stat]), h('b', statValueText(ms.stat, mainStatValue(base.slot, t, item.lv)))]));
  if (base.slot === 'weapon') {
    const wt = WEAPON_TYPES[base.wtype];
    rows.push(h('div.idet-line.perk', [h('span', wt.name + 'の特性'), h('b', wt.perkDesc || '')]));
  }
  if (base.elem) rows.push(h('div.idet-line', [h('span', '属性'), elemBadge(base.elem)]));
  for (const s of item.subs) rows.push(h('div.idet-line', [h('span', SUBSTATS[s.stat].name), h('b', statValueText(s.stat, s.val))]));
  if (item.unique) {
    const u = UNIQUES[item.unique];
    rows.push(h('div.idet-unique', [h('b', '固有：' + u.name), h('span', u.desc)]));
  }
  if (item.set) {
    const s = SETS[item.set];
    rows.push(h('div.idet-set', { style: { '--sc': s.color } }, [h('b', '【' + s.name + '】セット'), h('span', '2部位：' + s.b2.desc), h('span', '4部位：' + s.b4.desc)]));
  }
  return h('div.idet', [
    h('div.idet-head', [
      h('div.idet-ico', [itemCard(item)]),
      h('div.idet-title', [
        h('div.idet-name.rart-' + base.rarity, base.name),
        h('div.idet-sub', [rarityBadge(base.rarity), h('span', SLOT_BY_ID[base.slot].name), h('span', '強化 +' + item.lv + ' / ' + maxEnhance(item))]),
      ]),
    ]),
    h('div.idet-rows', rows),
  ]);
}

/** 報酬のチップ列 */
export function rewardChips(r) {
  const out = [];
  for (const k of ['diamond', 'gold', 'stone', 'awaken', 'summonPt']) {
    if (!r || !r[k]) continue;
    out.push(h('span.rchip', { html: curIcon(k) + '<b>' + fmt(r[k]) + '</b>', title: CUR_NAME[k] }));
  }
  return h('span.rchips', out);
}

export function progressBar(cur, max, cls = '') {
  const pct = max > 0 ? Math.max(0, Math.min(1, cur / max)) * 100 : 0;
  return h('div.pbar' + (cls ? '.' + cls : ''), [h('div.pbar-fill', { style: { width: pct + '%' } })]);
}

/** 開発中ラベル */
export function devTag(text) { return h('span.dev-tag', { html: icon('lock') + text }); }

export function className(d) { return CLASSES[d.cls] ? CLASSES[d.cls].name : ''; }
