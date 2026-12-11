// =============================================================
// 任務画面：デイリー / ウィークリー / 実績 / 称号
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, toast } from '../dom.js';
import { fmt } from '../../core/format.js';
import { audio } from '../../core/audio.js';
import { TITLES } from '../../data/missions.js';
import { missionList, claimMission, achievementList, claimAchievement, claimAll, claimableCount } from '../../systems/missions.js';
import { rewardChips, progressBar } from '../components.js';
import { icon } from '../../render/icons.js';

let tab = 'daily';
let achFilter = 'open';

function rewardToast(r) {
  if (!r) return;
  const parts = [];
  if (r.diamond) parts.push('ダイヤ +' + fmt(r.diamond));
  if (r.gold) parts.push('ゴールド +' + fmt(r.gold));
  if (r.stone) parts.push('強化石 +' + r.stone);
  if (r.awaken) parts.push('覚醒石 +' + r.awaken);
  toast(parts.join(' / ') || '受け取りました', 'good');
}

function row(app, title, cur, max, reward, done, claimed, onClaim, extra) {
  const b = h('button.btn.small' + (done && !claimed ? '.gold' : '.ghost'), { type: 'button', html: '<span>' + (claimed ? '受取済' : done ? '受け取る' : '未達成') + '</span>' });
  if (!done || claimed) b.disabled = true;
  onTap(b, () => { const r = onClaim(); if (r) { audio.sfx('diamond'); rewardToast(r); app.save(); app.updateHeader(); app.refresh(); } });
  return h('div.mrow' + (claimed ? '.claimed' : done ? '.done' : ''), [
    h('div.mrow-txt', [h('b', title), extra || null, h('div.mrow-prog', [progressBar(cur, max), h('span', fmt(Math.min(cur, max)) + ' / ' + fmt(max))])]),
    h('div.mrow-right', [rewardChips(reward), b]),
  ]);
}

registerScreen('missions', {
  title: '任務',
  bgm: 'home',
  render(app) {
    const st = app.state;
    const root = h('div.missions');
    const tabs = h('div.tabs', [['daily', 'デイリー'], ['weekly', 'ウィークリー'], ['ach', '実績'], ['titles', '称号']].map(([k, l]) => {
      let n = 0;
      if (k === 'daily' || k === 'weekly') n = missionList(st, k).filter((x) => x.done && !x.claimed).length;
      if (k === 'ach') n = achievementList(st).filter((x) => x.done && !x.claimed).length;
      const t = h('button.tab' + (tab === k ? '.active' : ''), { type: 'button' }, [l, n ? h('i.badge', String(n)) : null]);
      onTap(t, () => { tab = k; app.refresh(); });
      return t;
    }));
    root.appendChild(tabs);
    const cnt = claimableCount(st) - (st.login.pendingClaim ? 1 : 0);
    if (cnt > 0 && tab !== 'titles') {
      const all = h('button.btn.gold.claim-all', { type: 'button', html: '<span>まとめて受け取る（' + cnt + '）</span>' });
      onTap(all, () => { const r = claimAll(st); audio.sfx('diamond'); rewardToast(r); app.save(); app.updateHeader(); app.refresh(); });
      root.appendChild(all);
    }
    const list = h('div.mlist', { dataset: { scroll: 'mlist' } });
    if (tab === 'daily' || tab === 'weekly') {
      list.appendChild(h('div.panel-note', tab === 'daily' ? '毎日0時にリセット。全達成で1日 300 ダイヤ。' : '毎週月曜0時にリセット。全達成で1週 1,500 ダイヤ。'));
      for (const m of missionList(st, tab)) list.appendChild(row(app, m.def.name, m.progress, m.def.target, m.def.reward, m.done, m.claimed, () => claimMission(st, tab, m.def.id)));
    } else if (tab === 'ach') {
      const all = achievementList(st);
      const done = all.filter((a) => a.claimed).length;
      list.appendChild(h('div.ach-head', [h('span', '達成 ' + done + ' / ' + all.length), h('div.chips', [['open', '進行中'], ['all', 'すべて'], ['claimed', '受取済']].map(([k, l]) => {
        const c = h('button.chip.small' + (achFilter === k ? '.active' : ''), { type: 'button', text: l });
        onTap(c, () => { achFilter = k; app.refresh(); });
        return c;
      }))]));
      // 進行中：各グループで未受取の最初の段階 + 受取可能なもの
      let shown = all;
      if (achFilter === 'open') {
        const seen = new Set();
        shown = all.filter((a) => {
          if (a.claimed) return false;
          if (a.done) return true;
          if (seen.has(a.def.stat)) return false;
          seen.add(a.def.stat); return true;
        });
      } else if (achFilter === 'claimed') shown = all.filter((a) => a.claimed);
      shown.sort((a, b) => (b.done && !b.claimed) - (a.done && !a.claimed));
      for (const a of shown) list.appendChild(row(app, a.def.name, a.value, a.def.target, a.def.reward, a.done, a.claimed, () => claimAchievement(st, a.def.id), h('div.mrow-desc', [a.def.desc, a.def.title ? h('span.title-tag', '称号「' + a.def.title + '」') : null])));
    } else {
      list.appendChild(h('div.panel-note', '実績を達成すると称号が手に入ります。ホーム画面に表示されます。'));
      for (const t of TITLES) {
        const owned = st.titles.owned.includes(t.name);
        const eq = st.titles.equipped === t.name;
        const b = h('button.btn.small' + (eq ? '.active' : owned ? '.gold' : '.ghost'), { type: 'button', html: '<span>' + (eq ? '装備中' : owned ? '装備する' : '未獲得') + '</span>' });
        if (!owned || eq) b.disabled = true;
        onTap(b, () => { st.titles.equipped = t.name; app.save(); app.refresh(); });
        list.appendChild(h('div.mrow.title-row' + (owned ? '' : '.locked'), [h('div.mrow-txt', [h('b', owned ? '〈' + t.name + '〉' : '〈？？？〉'), h('div.mrow-desc', owned ? '獲得済み' : '条件は実績一覧で確認できます')]), b]));
      }
    }
    root.appendChild(list);
    return root;
  },
});
void icon;
