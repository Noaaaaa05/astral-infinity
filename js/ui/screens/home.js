// =============================================================
// ホーム画面
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, modal, toast } from '../dom.js';
import { fmt } from '../../core/format.js';
import { audio } from '../../core/audio.js';
import { CHAR_BY_ID, CLASSES } from '../../data/characters.js';
import { STAGE_BY_ID, MAX_IMPLEMENTED_STAGE, worldOf } from '../../data/stages.js';
import { FEATURES, isUnlocked, isImplemented, isReached, unlockConditionText, phaseText } from '../../data/unlocks.js';
import { LOGIN_REWARDS } from '../../data/missions.js';
import { claimLogin } from '../../systems/missions.js';
import { charPower } from '../../systems/stats.js';
import { deployChar } from '../../systems/characters.js';
import { hasFreeItem } from '../../systems/shop.js';
import { charPortrait, rarityBadge, elemBadge, rewardChips } from '../components.js';
import { icon } from '../../render/icons.js';
import { assetCssUrl } from '../../render/assets.js';
import { fieldArtOf } from '../../data/worldArt.js';

function showLogin(app) {
  const st = app.state;
  const L = st.login;
  const day = L.cycleDay || 1;
  const grid = h('div.login-grid', LOGIN_REWARDS.map((r, i) => h('div.login-day' + (i + 1 < day ? '.got' : i + 1 === day ? '.today' : ''), [
    h('div.ld-n', (i + 1) + '日目'),
    rewardChips(r),
    i + 1 < day ? h('div.ld-stamp', '受取済') : null,
  ])));
  const m = modal([h('div.login-head', ['連続ログイン ', h('b', String(L.streak || 1)), ' 日目 / 累計 ', h('b', String(L.totalDays || 1)), ' 日']), grid], {
    title: 'ログインボーナス',
    cls: 'login-modal',
    buttons: [{ label: L.pendingClaim ? '受け取る' : '閉じる', cls: 'gold', fn: () => {
      if (!L.pendingClaim) return;
      const r = claimLogin(st);
      if (r) { audio.sfx('diamond'); toast('ログインボーナスを受け取りました！', 'good'); app.save(true); app.updateHeader(); app.refresh(); }
    } }],
  });
  return m.done;
}

function showRoadmap(app) {
  const st = app.state;
  const rows = FEATURES.map((f) => {
    const reached = isReached(st, f.id), impl = isImplemented(f.id);
    let status, cls;
    if (reached && impl) { status = '解放済み'; cls = 'ok'; }
    else if (!impl) { status = phaseText(f.id); cls = 'dev'; }
    else { status = unlockConditionText(f.id); cls = 'locked'; }
    return h('div.rm-row.' + cls, [
      h('div.rm-stage', f.stage ? 'ST ' + f.stage : '初期'),
      h('div.rm-txt', [h('b', f.name), h('span', f.desc)]),
      h('div.rm-status', { html: (cls === 'ok' ? '' : icon('lock')) + status }),
    ]);
  });
  modal([h('div.rm-note', '「開発中」の機能はまだ遊べません（ボタンも表示しません）。実装段階が進むと解放されます。'), h('div.rm-list', rows)], { title: '機能解放ロードマップ', cls: 'roadmap-modal' });
}

registerScreen('home', {
  bgm: 'home',
  render(app) {
    const st = app.state;
    const cid = deployChar(st); // 選択中のキャラが戦闘モーションの修正版待ちなら、代わりに出撃するキャラ
    const held = cid !== st.selectedChar && CHAR_BY_ID[st.selectedChar] ? CHAR_BY_ID[st.selectedChar] : null;
    const d = CHAR_BY_ID[cid];
    const ent = st.characters[cid];
    const power = charPower(st, cid);
    const maxSt = st.progress.maxStage || 0;
    const nextNum = Math.min(MAX_IMPLEMENTED_STAGE, Math.max(1, st.progress.lastStage || 1));
    const next = STAGE_BY_ID[String(nextNum)];
    const nextFeature = FEATURES.find((f) => f.stage > maxSt);

    const root = h('div.home');
    // 背景：次に挑むステージのワールド選択背景（提供素材）を薄く敷く。無ければ星空のみ
    const wbg = next ? assetCssUrl('worldsel', fieldArtOf(next).world) : '';
    root.appendChild(h('div.home-bg' + (wbg ? '.has-art' : ''), { style: wbg ? { '--wbg': wbg } : {} }, [h('div.nebula'), h('div.stars'), h('div.home-ring')]));
    // 称号・進行
    root.appendChild(h('div.home-top', [
      h('div.home-title', st.titles.equipped ? '〈' + st.titles.equipped + '〉' : '〈駆け出しの冒険者〉'),
      h('div.home-prog', [h('span', '最高到達'), h('b', maxSt ? 'ステージ ' + maxSt : '未クリア'), h('span.sep', '|'), h('span', worldOf(Math.max(1, maxSt)).name)]),
    ]));
    // キャラ
    const hero = h('div.home-hero.rarb-' + d.rarity, [
      h('div.hero-aura'),
      charPortrait(cid, 260),
      h('div.hero-plate', [
        h('div.hero-name', [rarityBadge(d.rarity), h('b', d.name), elemBadge(d.element)]),
        h('div.hero-sub', d.title + ' / ' + CLASSES[d.cls].name + ' / Lv' + ent.lv + (ent.lb ? ' ★' + ent.lb : '')),
        h('div.hero-power', [h('span', '戦闘力'), h('b', fmt(power))]),
      ]),
    ]);
    onTap(hero, () => app.go('chars', { focus: cid }));
    root.appendChild(hero);
    if (held) root.appendChild(h('div.home-held', held.name + ' は戦闘モーションの調整中のため、' + d.name + ' で出撃します'));
    // サイドボタン
    const side = (ic, label, fn, badge) => {
      const b = h('button.side-btn', { type: 'button', html: icon(ic) + '<span>' + label + '</span>' });
      if (badge) b.appendChild(h('i.dot'));
      onTap(b, fn);
      return b;
    };
    root.appendChild(h('div.home-side.left', [
      side('gift', 'ログボ', () => showLogin(app), st.login.pendingClaim),
      side('shop', 'ショップ', () => app.go('shop'), hasFreeItem(st)),
      side('codex', '図鑑', () => app.go('codex')),
    ]));
    root.appendChild(h('div.home-side.right', [
      side('map', '解放', () => showRoadmap(app)),
      side('trophy', '記録', () => app.go('codex', { tab: 'records' })),
      side('settings', '設定', () => app.go('settings')),
    ]));
    // 出撃
    const sortie = h('div.home-sortie', [
      h('button.btn.sortie-main', { type: 'button', html: '<span class="sm-label">出撃</span><span class="sm-stage">' + (next ? 'ステージ ' + next.num + '「' + next.name + '」' : '') + '</span>' }),
      h('button.btn.sortie-map', { type: 'button', html: icon('map') + '<span>ステージ選択</span>' }),
    ]);
    onTap(sortie.querySelector('.sortie-main'), () => app.go('battle', { stageId: next.id }), 'select');
    onTap(sortie.querySelector('.sortie-map'), () => app.go('stages'));
    root.appendChild(sortie);
    if (nextFeature) {
      const impl = isImplemented(nextFeature.id);
      root.appendChild(h('div.home-next', { html: icon('lock') + '次の解放：<b>' + nextFeature.name + '</b>（ステージ' + nextFeature.stage + 'クリア）' + (impl ? '' : ' <em>開発中</em>') }));
    }
    return root;
  },
  async onEnter(app) {
    await app.showPendingUnlocks();
    if (app.state.login.pendingClaim && !app._loginShown) { app._loginShown = true; await showLogin(app); }
  },
});
