// =============================================================
// ステージ選択（ワールドマップ）
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, modal, toast } from '../dom.js';
import { fmt, fmtTime } from '../../core/format.js';
import { WORLDS, STAGES, HIDDEN_STAGES, STAGE_BY_ID, OBJECTIVE_TEXT, GIMMICKS, recommendedPower } from '../../data/stages.js';
import { ENEMIES, BOSSES } from '../../data/enemies.js';
import { FEATURE_BY_ID, phaseText } from '../../data/unlocks.js';
import { REWARD, repeatDiamonds } from '../../systems/rewards.js';
import { charPower } from '../../systems/stats.js';
import { deployChar } from '../../systems/characters.js';
import { assetURL, assetCssUrl } from '../../render/assets.js';
import { icon, curIcon } from '../../render/icons.js';
import { devTag, enemyArtSrc, elemBadge } from '../components.js';
import { fieldArtOf } from '../../data/worldArt.js';
import { GIANT_BOSSES, GIANT_STAGES, giantStageUnlocked, giantModeOpen, PHASE2_AT, ENRAGE_AT } from '../../data/giantBosses.js';
import { ELEMENTS } from '../../data/elements.js';
import { ELITE_MONSTERS, ELITE_STAGES, eliteStageUnlocked, eliteModeOpen, ELITE_PHASE2_AT, ELITE_ENRAGE_AT } from '../../data/eliteMonsters.js';

/** ワールド選択用の背景（提供素材 worldsel/{ワールドID}）を CSS 変数で渡す */
function worldBg(worldId) { const u = assetCssUrl('worldsel', worldId); return u ? { '--wbg': u } : {}; }

function stageOpen(st, s) {
  if (s.hidden) return !!st.progress.hiddenUnlocked[s.id];
  return s.num <= (st.progress.maxStage || 0) + 1;
}

// マップ上のノード座標（蛇行する道）
function nodePos(i, W) {
  const row = Math.floor(i / 4), col = i % 4;
  const c = row % 2 === 0 ? col : 3 - col;
  const x = W * (0.14 + c * 0.24) + Math.sin(i * 1.7) * 8;
  const y = 70 + i * 74 + Math.cos(i * 1.3) * 10;
  return { x, y };
}

function stageDetail(app, s) {
  const st = app.state;
  const rec = st.progress.cleared[String(s.id)];
  const pw = charPower(st, deployChar(st));
  const rp = recommendedPower(s.hidden ? 10 : s.num);
  const enemies = new Set();
  for (const w of s.waves) for (const k in w.pool) enemies.add(k);
  for (const e of s.events || []) if (e.enemy) enemies.add(e.enemy);
  const bossId = s.boss;
  const ratio = pw.div(rp).toNumber();
  const danger = ratio >= 1.15 ? ['余裕', 'ok'] : ratio >= 0.85 ? ['適正', 'mid'] : ratio >= 0.6 ? ['苦戦', 'hard'] : ['危険', 'danger'];
  const body = h('div.sd', [
    h('div.sd-head' + (assetURL('worldsel', fieldArtOf(s).world) ? '.has-art' : ''), { style: worldBg(fieldArtOf(s).world) }, [
      h('div.sd-num', s.hidden ? '隠しステージ' : 'STAGE ' + s.num),
      h('div.sd-name', s.name),
      h('div.sd-desc', s.desc || ''),
    ]),
    h('div.sd-obj', [h('span', '目的'), h('b', OBJECTIVE_TEXT[s.objective.type](s.objective))]),
    (s.gimmicks || []).length ? h('div.sd-gims', s.gimmicks.map((g) => h('div.sd-gim', [h('b', GIMMICKS[g].name), h('span', GIMMICKS[g].desc)]))) : null,
    h('div.sd-power', [
      h('div', [h('span', '推奨戦闘力'), h('b', fmt(rp))]),
      h('div', [h('span', 'あなたの戦闘力'), h('b', fmt(pw))]),
      h('div.sd-danger.' + danger[1], danger[0]),
    ]),
    h('div.sd-sub', '出現する敵'),
    h('div.sd-enemies', Array.from(enemies).filter((k) => ENEMIES[k]).map((k) => h('div.sd-enemy', { title: ENEMIES[k].name }, [h('img', { src: enemyArtSrc(k, false, 44), alt: '', loading: 'lazy' }), h('span', ENEMIES[k].name)]))),
    bossId ? h('div.sd-boss', [h('img', { src: enemyArtSrc(bossId, true, 64), alt: '' }), h('div', [h('small', 'BOSS ' + BOSSES[bossId].title), h('b', BOSSES[bossId].name), h('span', BOSSES[bossId].desc)])]) : null,
    h('div.sd-sub', '報酬'),
    h('div.sd-rewards', [
      h('div', { html: '初回クリア：' + curIcon('diamond') + '<b>' + (rec ? '受取済み' : (s.hidden ? REWARD.hiddenFirstClear : REWARD.firstClear)) + '</b>' }),
      h('div', { html: 'クリア報酬：' + curIcon('diamond') + '<b>' + repeatDiamonds(s.hidden ? 10 : s.num) + '</b> ＋ゴールド・強化石' }),
      bossId && !BOSSES[bossId].hidden ? h('div', { html: 'ボス初討伐：' + curIcon('diamond') + '<b>' + (st.codex.bosses[bossId] ? '受取済み' : REWARD.bossFirstKill) + '</b>' }) : null,
      bossId && BOSSES[bossId].hidden ? h('div', { html: '隠しボス討伐：' + curIcon('diamond') + '<b>' + (st.codex.bosses[bossId] ? REWARD.hiddenBossRepeat : REWARD.hiddenBossFirst) + '</b>' }) : null,
      (st.progress.maxStage || 0) >= 3 || s.num >= 3 ? h('div', '装備ドロップあり（強敵・ボス撃破で増加）') : h('div', '装備ドロップ：ステージ3クリア後に解放'),
    ]),
    rec ? h('div.sd-rec', 'クリア回数 ' + rec.clears + ' / ベスト ' + fmtTime(rec.bestTime || 0)) : null,
  ]);
  const m = modal(body, {
    cls: 'stage-modal',
    buttons: [{ label: '出撃する', cls: 'gold big', sfx: 'select', fn: () => { app.go('battle', { stageId: s.id }); } }],
  });
  return m;
}

/** 神域討伐（巨大ボス）の詳細：立ち絵・属性・専用攻撃・形態・報酬 */
function giantDetail(app, s) {
  const st = app.state;
  const d = GIANT_BOSSES[s.giantBoss];
  const kills = st.codex.bosses[s.giantBoss] || 0;
  const pw = charPower(st, deployChar(st));
  const rp = recommendedPower(s.num);
  const ratio = pw.div(rp).toNumber();
  const danger = ratio >= 1.15 ? ['余裕', 'ok'] : ratio >= 0.85 ? ['適正', 'mid'] : ratio >= 0.6 ? ['苦戦', 'hard'] : ['危険', 'danger'];
  const art = assetURL('igiant', s.giantBoss) || assetURL('bgiant', s.giantBoss);
  const body = h('div.sd.giant-sd', [
    h('div.sd-head.has-art', { style: worldBg(fieldArtOf(s).world) }, [
      h('div.sd-num', '神域討伐 ' + s.giantNo),
      h('div.sd-name', d.name),
      h('div.sd-desc', d.title),
    ]),
    art ? h('div.gsd-art', { style: { '--gc': d.c2 } }, [h('img', { src: art, alt: '', decoding: 'async' })]) : null,
    h('div.gsd-elem', [elemBadge(d.elem), h('span', (ELEMENTS[d.elem] || {}).name + '属性の巨大ボス。' + s.desc)]),
    h('div.sd-obj', [h('span', '目的'), h('b', '約' + s.objective.at + '秒の前哨戦のあと出現する' + d.name + 'を討伐')]),
    h('div.sd-power', [
      h('div', [h('span', '推奨戦闘力'), h('b', fmt(rp))]),
      h('div', [h('span', 'あなたの戦闘力'), h('b', fmt(pw))]),
      h('div.sd-danger.' + danger[1], danger[0]),
    ]),
    h('div.sd-sub', '専用攻撃'),
    h('div.gsd-atks', d.attacks.map((a) => h('div.gsd-atk' + (a.ult ? '.ult' : ''), [h('b', a.name), h('span', a.ult ? '必殺技（第二形態から）' : (a.phase || 1) >= 2 ? '第二形態から' : '')]))),
    h('div.gsd-phase', [
      h('div', [h('b', '第二形態'), h('span', 'HP' + Math.round(PHASE2_AT * 100) + '%以下：' + d.phase2.name + '（' + d.phase2.effect + '）')]),
      h('div', [h('b.enr', '怒り'), h('span', 'HP' + Math.round(ENRAGE_AT * 100) + '%以下：攻撃が速く・強くなる')]),
      h('div', [h('b.brk', 'ブレイク'), h('span', '短時間に大ダメージを与えるとよろめき、被ダメージが増える')]),
    ]),
    h('div.sd-sub', '報酬'),
    h('div.sd-rewards', [
      h('div', { html: '初回討伐：' + curIcon('diamond') + '<b>' + (kills ? '受取済み' : (REWARD.giantFirstKill + REWARD.firstClear)) + '</b>' + (kills ? '' : ' ＋覚醒石' + REWARD.giantAwakenFirst + '・レアドロップ確定') }),
      h('div', { html: '再討伐：' + curIcon('diamond') + '<b>' + (REWARD.giantRepeat + repeatDiamonds(s.num)) + '</b> ＋装備 2 個（レア以上）' }),
    ]),
    kills ? h('div.sd-rec', '討伐回数 ' + kills) : null,
  ]);
  return modal(body, {
    cls: 'stage-modal',
    buttons: [{ label: '討伐に向かう', cls: 'gold big', sfx: 'select', fn: () => { app.go('battle', { stageId: s.id }); } }],
  });
}
/** 神域討伐の一覧（ステージ 5 クリアで解放。1 体ずつ順に挑む） */
function giantSection(app) {
  const st = app.state;
  const open = giantModeOpen(st);
  const sec = h('div.giant-stages', [h('div.sec-title', '神域討伐 ― 巨大ボス')]);
  if (!open) { sec.appendChild(h('div.gs-lock', { html: icon('lock') + ' ステージ5をクリアすると、16 体の巨大ボスに挑めます' })); return sec; }
  const grid = h('div.gs-grid');
  for (const s of GIANT_STAGES) {
    const d = GIANT_BOSSES[s.giantBoss];
    const ok = giantStageUnlocked(st, s);
    const done = !!st.progress.cleared[s.id];
    const art = assetURL('bgiant', s.giantBoss) || assetURL('igiant', s.giantBoss);
    const card = h('button.gs-card' + (ok ? '' : '.locked') + (done ? '.cleared' : ''), { type: 'button', style: { '--gc': d.c2, '--ec': (ELEMENTS[d.elem] || {}).color } }, [
      h('div.gs-no', String(s.giantNo)),
      ok && art ? h('img.gs-art', { src: art, alt: '', loading: 'lazy', decoding: 'async' }) : h('div.gs-q', { html: icon('lock') }),
      h('div.gs-name', ok ? d.name : '？？？'),
      h('div.gs-elem', ok ? (ELEMENTS[d.elem] || {}).name : ''),
      done ? h('div.wn-star', { html: icon('star') }) : null,
    ]);
    onTap(card, () => {
      if (!ok) {
        const prev = s.giantNo > 1 ? GIANT_STAGES[s.giantNo - 2] : null;
        const need = (st.progress.maxStage || 0) < s.unlockStage ? 'ステージ' + s.unlockStage + 'をクリア' : prev ? GIANT_BOSSES[prev.giantBoss].name + 'を討伐' : '';
        toast(need + 'すると挑戦できます。', 'warn');
        return;
      }
      giantDetail(app, s);
    });
    grid.appendChild(card);
  }
  sec.appendChild(grid);
  return sec;
}

/** 強敵の戦い方（タイプ）の説明 */
const ELITE_ARCH = {
  melee: '近接型：間合いを詰めて斬りかかる', fast: '高速型：素早く距離を詰め、連続で仕掛ける', heavy: '重量型：動きは遅いが一撃と範囲が大きい',
  magic: '魔法型：距離を取って広範囲の術を放つ', summoner: '召喚型：距離を取り、配下を呼び出す', flying: '飛行型：空から急降下して襲いかかる',
  charger: '突進型：一直線に突っ込んでくる', guard: '防御型：守りを固めて反撃する', ranged: '遠距離型：間合いを保って撃ち、隙を見て詰めては離れる',
};
/** 強敵討伐（強敵モンスター）の詳細：姿・属性・タイプ・専用攻撃 3 種・形態・報酬 */
function eliteDetail(app, s) {
  const st = app.state;
  const d = ELITE_MONSTERS[s.eliteBoss];
  const kills = (st.codex.elites && st.codex.elites[s.eliteBoss]) || 0;
  const pw = charPower(st, deployChar(st));
  const rp = recommendedPower(s.num);
  const ratio = pw.div(rp).toNumber();
  const danger = ratio >= 1.15 ? ['余裕', 'ok'] : ratio >= 0.85 ? ['適正', 'mid'] : ratio >= 0.6 ? ['苦戦', 'hard'] : ['危険', 'danger'];
  const art = assetURL('belite', d.art);
  const body = h('div.sd.giant-sd.elite-sd', [
    h('div.sd-head.has-art', { style: worldBg(fieldArtOf(s).world) }, [
      h('div.sd-num', '強敵討伐 ' + s.eliteNo),
      h('div.sd-name', d.name),
      h('div.sd-desc', d.title),
    ]),
    art ? h('div.gsd-art.esd-art', { style: { '--gc': d.aura } }, [h('img', { src: art, alt: '', decoding: 'async' })]) : null,
    h('div.gsd-elem', [elemBadge(d.elem), h('span', (ELEMENTS[d.elem] || {}).name + '属性の強敵。' + s.desc)]),
    h('div.esd-arch', ELITE_ARCH[d.arch] || ''),
    h('div.sd-obj', [h('span', '目的'), h('b', '約' + s.objective.at + '秒の前哨戦のあと出現する' + d.name + 'を討伐')]),
    h('div.sd-power', [
      h('div', [h('span', '推奨戦闘力'), h('b', fmt(rp))]),
      h('div', [h('span', 'あなたの戦闘力'), h('b', fmt(pw))]),
      h('div.sd-danger.' + danger[1], danger[0]),
    ]),
    h('div.sd-sub', '専用攻撃'),
    h('div.gsd-atks', d.attacks.map((a) => h('div.gsd-atk' + (a.ult ? '.ult' : ''), [h('b', a.name), h('span', a.prof + (a.ult ? '・大技' : '') + (a.p2 ? '・第二形態で強化' : ''))]))),
    h('div.gsd-phase', [
      h('div', [h('b', '第二形態'), h('span', 'HP' + Math.round(ELITE_PHASE2_AT * 100) + '%以下：' + d.phase2.name + '（' + d.phase2.effect + '）')]),
      h('div', [h('b.enr', '怒り'), h('span', 'HP' + Math.round(ELITE_ENRAGE_AT * 100) + '%以下：攻撃の間隔が短く、少し強くなる（予兆の長さは変わらない）')]),
      h('div', [h('b.brk', 'よろめき'), h('span', '短時間に大ダメージを与えると崩れ、被ダメージが増える')]),
    ]),
    h('div.sd-sub', '報酬'),
    h('div.sd-rewards', [
      h('div', { html: '初回討伐：' + curIcon('diamond') + '<b>' + (kills ? '受取済み' : (REWARD.eliteFirstKill + REWARD.firstClear)) + '</b>' + (kills ? '' : ' ＋覚醒石' + REWARD.eliteAwakenFirst + '・レア以上の装備確定') }),
      h('div', { html: '再討伐：' + curIcon('diamond') + '<b>' + (REWARD.eliteRepeat + repeatDiamonds(s.num)) + '</b> ＋覚醒石' + REWARD.eliteAwakenRepeat + '・装備（50%）' }),
    ]),
    kills ? h('div.sd-rec', '討伐回数 ' + kills) : null,
  ]);
  return modal(body, {
    cls: 'stage-modal',
    buttons: [{ label: '討伐に向かう', cls: 'gold big', sfx: 'select', fn: () => { app.go('battle', { stageId: s.id }); } }],
  });
}
/** 強敵討伐の一覧（ステージ 3 クリアで解放。1 体ずつ順に挑む） */
function eliteSection(app) {
  const st = app.state;
  const open = eliteModeOpen(st);
  const sec = h('div.elite-stages', [h('div.sec-title', '強敵討伐 ― 強敵モンスター')]);
  if (!open) { sec.appendChild(h('div.gs-lock', { html: icon('lock') + ' ステージ3をクリアすると、16 体の強敵モンスターに挑めます' })); return sec; }
  const grid = h('div.gs-grid');
  for (const s of ELITE_STAGES) {
    const d = ELITE_MONSTERS[s.eliteBoss];
    const ok = eliteStageUnlocked(st, s);
    const done = !!st.progress.cleared[s.id];
    const art = assetURL('belite', d.art);
    const card = h('button.gs-card.es-card' + (ok ? '' : '.locked') + (done ? '.cleared' : ''), { type: 'button', style: { '--gc': d.aura, '--ec': (ELEMENTS[d.elem] || {}).color } }, [
      h('div.gs-no', String(s.eliteNo)),
      ok && art ? h('img.gs-art', { src: art, alt: '', loading: 'lazy', decoding: 'async' }) : h('div.gs-q', { html: icon('lock') }),
      h('div.gs-name', ok ? d.name : '？？？'),
      h('div.gs-elem', ok ? (ELEMENTS[d.elem] || {}).name : ''),
      done ? h('div.wn-star', { html: icon('star') }) : null,
    ]);
    onTap(card, () => {
      if (!ok) {
        const prev = s.eliteNo > 1 ? ELITE_STAGES[s.eliteNo - 2] : null;
        const need = (st.progress.maxStage || 0) < s.unlockStage ? 'ステージ' + s.unlockStage + 'をクリア' : prev ? ELITE_MONSTERS[prev.eliteBoss].name + 'を討伐' : '';
        toast(need + 'すると挑戦できます。', 'warn');
        return;
      }
      eliteDetail(app, s);
    });
    grid.appendChild(card);
  }
  sec.appendChild(grid);
  return sec;
}

registerScreen('stages', {
  title: 'ステージ選択',
  back: 'home',
  bgm: 'home',
  navGroup: 'home',
  render(app) {
    const st = app.state;
    const root = h('div.stages');
    const W = Math.min(window.innerWidth, 560) - 24;
    // ワールド見出し
    const w1 = WORLDS[0];
    root.appendChild(h('div.world-head' + (assetURL('worldsel', 1) ? '.has-art' : ''), { style: Object.assign({ '--wc': w1.color }, worldBg(1)) }, [
      h('div.wh-num', 'WORLD 1'),
      h('div.wh-name', w1.name),
      h('div.wh-desc', w1.desc),
      h('div.wh-diff', [h('span.diff.active', 'ノーマル'), h('span.diff.locked', { html: icon('lock') + 'ハード ' + '<small>' + phaseText('hardMode') + '</small>' })]),
    ]));
    // マップ
    const map = h('div.wmap', { style: { height: (70 + STAGES.length * 74 + 40) + 'px' } });
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'wmap-path');
    svg.setAttribute('width', W); svg.setAttribute('height', 70 + STAGES.length * 74 + 40);
    let dAll = '', dDone = '';
    const maxSt = st.progress.maxStage || 0;
    STAGES.forEach((s, i) => {
      const p = nodePos(i, W);
      dAll += (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      if (i < maxSt + 1) dDone += (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
    });
    const pa = document.createElementNS(svgNS, 'path'); pa.setAttribute('d', dAll); pa.setAttribute('class', 'p-all'); svg.appendChild(pa);
    const pd = document.createElementNS(svgNS, 'path'); pd.setAttribute('d', dDone); pd.setAttribute('class', 'p-done'); svg.appendChild(pd);
    map.appendChild(svg);
    let curNode = null;
    STAGES.forEach((s, i) => {
      const p = nodePos(i, W);
      const open = stageOpen(st, s);
      const rec = st.progress.cleared[String(s.id)];
      const isBoss = s.objective.type === 'boss';
      const isCur = s.num === maxSt + 1;
      const node = h('button.wnode' + (open ? '' : '.locked') + (rec ? '.cleared' : '') + (isBoss ? '.boss' : '') + (isCur ? '.current' : ''), {
        type: 'button', style: { left: p.x + 'px', top: p.y + 'px' },
      }, [
        h('div.wn-circle', isBoss && open ? [h('img', { src: enemyArtSrc(s.boss, true, 48), alt: '', loading: 'lazy' })] : [h('span', String(s.num))]),
        h('div.wn-label', open ? s.name : '???'),
        rec ? h('div.wn-star', { html: icon('star') }) : null,
        (s.gimmicks || []).length && open ? h('div.wn-gim', s.gimmicks.map((g) => GIMMICKS[g].name).join('・')) : null,
      ]);
      if (isCur) curNode = node;
      onTap(node, () => {
        if (!open) { toast('ステージ' + (s.num - 1) + 'をクリアすると挑戦できます。', 'warn'); return; }
        stageDetail(app, s);
      });
      map.appendChild(node);
    });
    root.appendChild(map);
    // 隠しステージ
    const hid = h('div.hidden-stages', [h('div.sec-title', '隠しステージ')]);
    for (const s of HIDDEN_STAGES) {
      const open = stageOpen(st, s);
      const rec = st.progress.cleared[String(s.id)];
      const card = h('button.hs-card' + (open ? '' : '.locked'), { type: 'button' }, [
        h('div.hs-ico', open ? [h('img', { src: enemyArtSrc(s.boss, true, 56), alt: '', loading: 'lazy' })] : [h('span', '?')]),
        h('div.hs-txt', [h('b', open ? s.name : '？？？'), h('span', open ? s.desc : '発見条件：' + s.unlockHint)]),
        rec ? h('div.wn-star', { html: icon('star') }) : null,
      ]);
      onTap(card, () => { if (!open) toast('まだ発見されていません。<br>' + s.unlockHint, 'warn', 3000); else stageDetail(app, s); });
      hid.appendChild(card);
    }
    root.appendChild(hid);
    // 強敵討伐（強敵モンスター）・神域討伐（巨大ボス）
    root.appendChild(eliteSection(app));
    root.appendChild(giantSection(app));
    // 未実装ワールド
    const worlds = h('div.worlds-locked', [h('div.sec-title', 'ワールド一覧')]);
    for (const w of WORLDS.slice(1)) {
      const thumb = w.id <= 20 ? assetURL('worldsel', w.id) : null;
      worlds.appendChild(h('div.wl-row' + (thumb ? '.has-art' : ''), { style: { '--wc': w.color } }, [
        thumb ? h('img.wl-art', { src: thumb, alt: '', loading: 'lazy', decoding: 'async' }) : null,
        h('div.wl-n', w.id <= 20 ? 'W' + w.id : '∞'),
        h('div.wl-txt', [h('b', w.name), h('span', w.id <= 20 ? 'ステージ ' + w.from + '〜' + w.to : 'ステージ401〜（無限）')]),
        devTag(w.id <= 20 ? '第2段階以降で実装予定' : phaseText('infinite')),
      ]));
    }
    root.appendChild(worlds);
    // 現在地へスクロール
    if (curNode) setTimeout(() => { const sc = app.screenEl; const top = curNode.offsetTop + map.offsetTop - sc.clientHeight / 2; sc.scrollTop = Math.max(0, top); }, 30);
    return root;
  },
});
