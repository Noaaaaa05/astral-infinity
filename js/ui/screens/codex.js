// =============================================================
// 図鑑・記録
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, modal } from '../dom.js';
import { fmt, fmtTime } from '../../core/format.js';
import { BigNum } from '../../core/bignum.js';
import { CHARACTERS, CHAR_BY_ID, CLASSES } from '../../data/characters.js';
import { EQUIP_BASES, SLOTS } from '../../data/equipment.js';
import { ENEMIES, BOSSES } from '../../data/enemies.js';
import { GIANT_BOSSES, GIANT_IDS } from '../../data/giantBosses.js';
import { ELITE_MONSTERS, ELITE_IDS } from '../../data/eliteMonsters.js';
import { STAGES } from '../../data/stages.js';
import { tierOf } from '../../data/rarity.js';
import { charCard, baseIcon, rarityBadge, elemBadge, enemyArtSrc } from '../components.js';
import { assetURL } from '../../render/assets.js';

let tab = 'chars';

registerScreen('codex', {
  title: '図鑑',
  back: 'home',
  bgm: 'home',
  navGroup: 'home',
  render(app, params) {
    if (params.tab) { tab = params.tab; params.tab = null; }
    const st = app.state;
    const root = h('div.codex');
    root.appendChild(h('div.tabs', [['chars', 'キャラ'], ['equip', '装備'], ['enemies', 'モンスター'], ['bosses', 'ボス'], ['records', '記録']].map(([k, l]) => {
      const t = h('button.tab' + (tab === k ? '.active' : ''), { type: 'button', text: l });
      onTap(t, () => { tab = k; app.refresh(); });
      return t;
    })));
    const body = h('div.codex-body');
    if (tab === 'chars') {
      const n = CHARACTERS.filter((c) => st.codex.chars[c.id] || st.characters[c.id]).length;
      body.appendChild(h('div.codex-count', '発見 ' + n + ' / ' + CHARACTERS.length));
      const grid = h('div.ccard-grid');
      for (const c of CHARACTERS.slice().sort((a, b) => tierOf(a.rarity) - tierOf(b.rarity))) {
        const seen = st.codex.chars[c.id] || st.characters[c.id];
        const card = charCard(c.id, st.characters[c.id], { reveal: !!seen });
        if (seen) onTap(card, () => modal(h('div.codex-char', [
          h('div.cc-head', [rarityBadge(c.rarity), elemBadge(c.element), h('span.tag', CLASSES[c.cls].name)]),
          h('div.cc-name', [h('small', c.title), h('b', c.name)]),
          h('p', c.lore || ''),
          h('div.cc-line', 'パッシブ：' + c.passive.name + ' — ' + c.passive.desc),
          h('div.cc-line', '必殺技：' + c.ult.name + ' — ' + c.ult.desc),
        ]), { title: 'キャラクター図鑑' }));
        grid.appendChild(card);
      }
      body.appendChild(grid);
    } else if (tab === 'equip') {
      const n = EQUIP_BASES.filter((e) => st.codex.equip[e.id]).length;
      body.appendChild(h('div.codex-count', '発見 ' + n + ' / ' + EQUIP_BASES.length));
      for (const sl of SLOTS) {
        body.appendChild(h('div.sec-title', sl.name));
        const g = h('div.codex-eq');
        for (const e of EQUIP_BASES.filter((x) => x.slot === sl.id)) {
          const seen = st.codex.equip[e.id];
          g.appendChild(h('div.ce' + (seen ? '' : '.unseen') + '.rarb-' + e.rarity, { title: seen ? e.name : '？？？' }, [baseIcon(e.id, 52), h('span', seen ? e.name : '？？？'), rarityBadge(e.rarity)]));
        }
        body.appendChild(g);
      }
    } else if (tab === 'enemies' || tab === 'bosses') {
      const src = tab === 'enemies' ? ENEMIES : BOSSES;
      const rec = tab === 'enemies' ? st.codex.enemies : st.codex.bosses;
      const ids = Object.keys(src).filter((k) => tab === 'bosses' || !['slimelet', 'minislime', 'thornbat'].includes(k) || rec[k]);
      body.appendChild(h('div.codex-count', '発見 ' + ids.filter((k) => rec[k]).length + ' / ' + ids.length));
      for (const k of ids) {
        const d = src[k];
        const seen = rec[k];
        body.appendChild(h('div.ce-row' + (seen ? '' : '.unseen'), [
          h('img.ce-art', { src: enemyArtSrc(k, tab === 'bosses', 64), alt: '', loading: 'lazy', style: seen ? {} : { filter: 'brightness(0)' } }),
          h('div.ce-txt', [
            h('b', seen ? (d.title ? d.title + ' ' : '') + d.name : '？？？'),
            h('span', seen ? d.desc : '未遭遇'),
            seen ? h('small', (tab === 'enemies' ? '撃破数 ' : '討伐回数 ') + fmt(rec[k])) : null,
            seen && d.elem ? elemBadge(d.elem) : null,
            d.hidden ? h('span.tag.red', '隠しボス') : null,
          ]),
        ]));
      }
      if (tab === 'bosses') { // 強敵討伐の強敵モンスター 16 体
        const er = st.codex.elites || {};
        body.appendChild(h('div.sec-title', '強敵モンスター（強敵討伐）'));
        body.appendChild(h('div.codex-count', '討伐 ' + ELITE_IDS.filter((k) => er[k]).length + ' / ' + ELITE_IDS.length));
        for (const k of ELITE_IDS) {
          const d = ELITE_MONSTERS[k];
          const seen = er[k];
          const art = assetURL('belite', d.art);
          body.appendChild(h('div.ce-row' + (seen ? '' : '.unseen'), [
            art ? h('img.ce-art', { src: art, alt: '', loading: 'lazy', style: seen ? {} : { filter: 'brightness(0)' } }) : h('div.ce-art'),
            h('div.ce-txt', [
              h('b', seen ? d.title + ' ' + d.name : '？？？'),
              h('span', seen ? d.intro + '。' + d.attacks.map((a) => a.name).join('・') : '未討伐'),
              seen ? h('small', '討伐回数 ' + fmt(seen)) : null,
              seen ? elemBadge(d.elem) : null,
              h('span.tag', '強敵'),
            ]),
          ]));
        }
      }
      if (tab === 'bosses') { // 神域討伐の巨大ボス 16 体
        body.appendChild(h('div.sec-title', '巨大ボス（神域討伐）'));
        body.appendChild(h('div.codex-count', '討伐 ' + GIANT_IDS.filter((k) => rec[k]).length + ' / ' + GIANT_IDS.length));
        for (const k of GIANT_IDS) {
          const d = GIANT_BOSSES[k];
          const seen = rec[k];
          const art = assetURL('igiant', k) || assetURL('bgiant', k);
          body.appendChild(h('div.ce-row' + (seen ? '' : '.unseen'), [
            art ? h('img.ce-art', { src: art, alt: '', loading: 'lazy', style: seen ? {} : { filter: 'brightness(0)' } }) : h('div.ce-art'),
            h('div.ce-txt', [
              h('b', seen ? d.title + ' ' + d.name : '？？？'),
              h('span', seen ? d.intro + '。' + d.attacks.map((a) => a.name).join('・') : '未討伐'),
              seen ? h('small', '討伐回数 ' + fmt(rec[k])) : null,
              seen ? elemBadge(d.elem) : null,
              h('span.tag.gold', '巨大ボス'),
            ]),
          ]));
        }
      }
    } else {
      const S = st.stats;
      const rows = [
        ['プレイ時間', fmtTime(st.playTime || 0)], ['出撃回数', fmt(S.totalBattles)], ['クリア回数', fmt(S.totalClears)],
        ['累計撃破数', fmt(S.totalKills)], ['強敵撃破', fmt(S.eliteKills)], ['ボス討伐', fmt(S.bossKills)], ['隠しボス討伐', fmt(S.hiddenKills)], ['巨大ボス討伐', fmt(S.giantKills || 0)], ['強敵モンスター討伐', fmt(S.eliteMonKills || 0)],
        ['最大ダメージ', fmt(BigNum.from(S.maxDamage))], ['戦闘中の最高Lv', String(S.maxBattleLevel || 0)], ['武器進化', fmt(S.evolutions)],
        ['神会心', fmt(S.godCrits)], ['召喚回数', fmt(S.gachaPulls)], ['限界突破', fmt(S.limitBreaks || 0)], ['最大強化値', '+' + (S.maxEnhance || 0)],
        ['回避回数', fmt(S.dashes)], ['必殺技', fmt(S.ultsUsed)], ['分解数', fmt(S.dismantled || 0)], ['ログイン日数', fmt(st.login.totalDays || 0)],
      ];
      body.appendChild(h('div.panel.records', rows.map(([l, v]) => h('div.st-row', [h('span', l), h('b', v)]))));
      body.appendChild(h('div.sec-title', 'ステージ記録'));
      body.appendChild(h('div.panel.records', STAGES.map((s) => {
        const r = st.progress.cleared[String(s.id)];
        return h('div.st-row', [h('span', s.num + '. ' + s.name), h('b', r ? 'ベスト ' + fmtTime(r.bestTime || 0) + ' / ' + r.clears + '回' : '—')]);
      })));
    }
    root.appendChild(body);
    return root;
  },
});
void CHAR_BY_ID;
