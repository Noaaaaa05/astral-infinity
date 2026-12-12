// =============================================================
// リザルト画面
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, countUp } from '../dom.js';
import { fmt, fmtTime } from '../../core/format.js';
import { BigNum } from '../../core/bignum.js';
import { STAGE_BY_ID, MAX_IMPLEMENTED_STAGE } from '../../data/stages.js';
import { BOSSES } from '../../data/enemies.js';
import { GIANT_BOSSES, GIANT_STAGES, giantStageUnlocked } from '../../data/giantBosses.js';
import { ELITE_MONSTERS, ELITE_STAGES, eliteStageUnlocked } from '../../data/eliteMonsters.js';
import { EQUIP_BY_ID } from '../../data/equipment.js';
import { skillName } from '../../data/battleSkills.js';
import { isUnlocked } from '../../data/unlocks.js';
import { curIcon } from '../../render/icons.js';
import { itemCard } from '../components.js';

registerScreen('result', {
  chrome: false,
  bgm: 'result',
  render(app, { res, sum, stageId }) {
    const stage = STAGE_BY_ID[String(stageId)];
    const cleared = sum && sum.cleared;
    const retreated = sum && sum.retreated;
    const root = h('div.result' + (cleared ? '.win' : '.lose'));
    root.appendChild(h('div.res-bg'));
    root.appendChild(h('div.res-head', [
      h('div.res-stage', stage.hidden ? '隠しステージ：' + stage.name : stage.giant ? '神域討伐 ' + stage.giantNo + '：' + stage.name : stage.eliteMon ? '強敵討伐 ' + stage.eliteNo + '：' + stage.name : 'ステージ ' + stage.num + '：' + stage.name),
      h('div.res-title', cleared ? (stage.giant || stage.eliteMon ? '討伐成功' : 'STAGE CLEAR') : retreated ? 'RETREAT' : 'DEFEATED'),
      res && res.giant ? h('div.res-first.giant', res.giant.first ? '巨大ボス初討伐！' : '巨大ボス討伐') : null,
      res && res.eliteMon ? h('div.res-first.giant.elite', res.eliteMon.first ? '強敵初討伐！' : '強敵討伐') : null,
      res && res.firstClear ? h('div.res-first', '初回クリア！') : null,
    ]));
    if (!res || !res.ok) {
      root.appendChild(h('div.res-panel', res && res.duplicate ? 'この戦闘の報酬はすでに受け取っています。' : '報酬の処理に失敗しました。'));
    } else {
      const stats = h('div.res-stats', [
        stat('時間', fmtTime(sum.time)), stat('撃破数', fmt(sum.kills)), stat('到達Lv', String(sum.level)),
        stat('最大ダメージ', fmt(BigNum.from(sum.maxHit))), stat('強敵撃破', String(sum.eliteKills)),
        sum.evolutions ? stat('武器進化', String(sum.evolutions)) : null,
        sum.bossKilled ? stat('ボス撃破', BOSSES[sum.bossKilled] ? BOSSES[sum.bossKilled].name : '') : null,
        sum.hiddenKilled ? stat('隠しボス', BOSSES[sum.hiddenKilled].name) : null,
        sum.giantKilled && GIANT_BOSSES[sum.giantKilled] ? stat('巨大ボス', GIANT_BOSSES[sum.giantKilled].name) : null,
        sum.eliteMonKilled && ELITE_MONSTERS[sum.eliteMonKilled] ? stat('強敵討伐', ELITE_MONSTERS[sum.eliteMonKilled].name) : null,
      ]);
      root.appendChild(stats);
      // 報酬
      const rw = h('div.res-rewards');
      rw.appendChild(h('div.res-sub', '獲得報酬'));
      const line = (k, v, label) => {
        const val = h('b', '0');
        const el = h('div.res-rline', [h('span.ico', { html: curIcon(k) }), h('span', label), val]);
        const num = typeof v === 'number' ? v : BigNum.from(v).toNumber();
        if (Number.isFinite(num) && num < 1e15) countUp(val, num, (x) => '+' + fmt(Math.floor(x)), 800);
        else val.textContent = '+' + fmt(v);
        return el;
      };
      rw.appendChild(line('gold', res.gold, 'ゴールド'));
      for (const l of res.lines) rw.appendChild(line('diamond', l.diamond, l.label));
      if (res.stone) rw.appendChild(line('stone', res.stone, '強化石'));
      if (res.awaken) rw.appendChild(line('awaken', res.awaken, '覚醒石'));
      if (res.rare && res.rare.length) { // 巨大ボス初討伐のレアドロップ
        rw.appendChild(h('div.res-sub.rare', 'レアドロップ！'));
        rw.appendChild(h('div.res-items.rare', res.rare.map((it) => { const c = itemCard(it); c.classList.add('pop', 'rare-drop'); c.style.animationDelay = '0.9s'; return c; })));
      }
      if (res.items.length) {
        rw.appendChild(h('div.res-sub', '装備ドロップ'));
        rw.appendChild(h('div.res-items', res.items.map((it, i) => { const c = itemCard(it); c.style.animationDelay = (0.3 + i * 0.12) + 's'; c.classList.add('pop'); return c; })));
        if (res.converted) rw.appendChild(h('div.res-note', '所持上限のため ' + res.converted.count + ' 個を自動分解しました（ゴールド+' + fmt(res.converted.gold) + '、強化石+' + res.converted.stone + '）'));
      }
      if (res.newHidden.length) rw.appendChild(h('div.res-hidden', '隠しステージ「' + STAGE_BY_ID[res.newHidden[0]].name + '」を発見した！'));
      root.appendChild(rw);
      // ビルド
      if (sum.weapons && sum.weapons.length) {
        root.appendChild(h('div.res-build', [h('div.res-sub', '今回のビルド'), h('div.res-build-list', sum.weapons.map((w) => h('span.tag' + (w.evolved ? '.gold' : ''), skillName(w.id) + (w.evolved ? '' : ' Lv' + w.lv))))]));
      }
      if (!cleared) {
        const tips = h('div.res-tips', [h('div.res-sub', '強くなるヒント')]);
        tips.appendChild(h('div', '・キャラ画面でゴールドを使ってレベルアップしよう'));
        if (isUnlocked(app.state, 'equipment')) tips.appendChild(h('div', '・装備を強化・最適装備しよう'));
        tips.appendChild(h('div', '・召喚で新しい仲間を手に入れよう（属性相性も大切）'));
        tips.appendChild(h('div', '・前のステージを周回してゴールドと強化石を集めよう'));
        root.appendChild(tips);
      }
    }
    // ボタン
    const bar = h('div.res-btns');
    // 次へ：通常ステージは次の番号、神域討伐は次の巨大ボス（解放済みのときだけ）
    let next = null;
    if (stage.giant) { const g = GIANT_STAGES[stage.giantNo]; next = cleared && g && giantStageUnlocked(app.state, g) ? g : null; }
    else if (stage.eliteMon) { const g = ELITE_STAGES[stage.eliteNo]; next = cleared && g && eliteStageUnlocked(app.state, g) ? g : null; }
    else next = !stage.hidden && cleared && stage.num < MAX_IMPLEMENTED_STAGE ? STAGE_BY_ID[String(stage.num + 1)] : null;
    if (next) bar.appendChild(btnEl(stage.giant ? '次の巨大ボスへ' : stage.eliteMon ? '次の強敵へ' : '次のステージへ', 'gold', () => app.go('battle', { stageId: next.id })));
    bar.appendChild(btnEl('もう一度', cleared ? '' : 'gold', () => app.go('battle', { stageId: stage.id })));
    if (!cleared) bar.appendChild(btnEl('キャラ強化へ', '', () => app.go('chars')));
    bar.appendChild(btnEl('ステージ選択', 'ghost', () => app.go('stages')));
    bar.appendChild(btnEl('ホーム', 'ghost', () => app.go('home')));
    root.appendChild(bar);
    setTimeout(() => { if (app.curName === 'result') app.showPendingUnlocks(); }, 900);
    return root;
  },
});

function stat(label, val) { return h('div.res-stat', [h('span', label), h('b', val)]); }
function btnEl(label, cls, fn) {
  const b = h('button.btn' + (cls ? '.' + cls : ''), { type: 'button', html: '<span>' + label + '</span>' });
  onTap(b, fn);
  return b;
}
