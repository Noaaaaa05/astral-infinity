// =============================================================
// ガチャ演出
//   1) 魔法陣チャージ（最高レアリティに応じて色が変化・昇格演出）
//   2) 閃光
//   3) 単発：カード1枚＋高レアはキャラ紹介 / 10連：カードを順にめくる → 一覧
//   いつでも「スキップ」で結果一覧へ。結果はすでにセーブ済み（演出は表示のみ）。
// =============================================================
import { h, onTap } from './dom.js';
import { audio } from '../core/audio.js';
import { RARITY_BY_ID, tierOf } from '../data/rarity.js';
import { CHAR_BY_ID, CLASSES } from '../data/characters.js';
import { EQUIP_BY_ID, SLOT_BY_ID } from '../data/equipment.js';
import { ELEMENTS } from '../data/elements.js';
import { charPortrait, baseIcon, rarityBadge, elemBadge } from './components.js';
import { rgba } from '../core/util.js';
import { assetImage, assetsEnabled } from '../render/assets.js';

const TAU = Math.PI * 2;

/** 演出の段階色：tier（N=0 … EX=8）→ [主色, 副色, 名前]。9 段階すべて見た目を変える */
const STAGES = [
  ['#aab4c3', '#eef2f8', 'plain'],   // N（色はレアリティ枠の色に合わせる）
  ['#4fb6ff', '#d0ecff', 'blue'],    // R
  ['#b47cff', '#e8d8ff', 'purple'],  // SR
  ['#ffcf3f', '#fff3b0', 'gold'],    // SSR
  ['rainbow', '#ffffff', 'rainbow'], // UR
  ['#ff3d6e', '#ffa0b8', 'legend'],  // LR：紅＋光の柱
  ['#3df5ff', '#5a1fd1', 'mythic'],  // MR：氷青と紫
  ['#ffffff', '#ffd65a', 'genesis'], // GR：白金
  ['#ff1f3d', '#12000a', 'void'],    // EX：深紅と漆黒、画面反転
];
function stageColor(t) { return STAGES[Math.max(0, Math.min(8, t))]; }
/** 段階ごとの昇格バナー */
const BANNER = ['', '', '', '昇格！', '虹の輝き', '伝説の光', '神話降臨', '神域確定', '次元超越'];
/** 段階ごとの閃光で重ねる提供エフェクト画像：[名前, 大きさ（魔法陣半径比）, 遅れ秒, 回転速度] */
const BURST_FX = [
  [],
  [],
  [['crystal_burst', 1.5, 0, 0]],
  [['holy_burst', 1.9, 0, 0]],
  [['holy_burst', 2.0, 0, 0], ['primordial_magic', 1.5, 0.1, 0.6]],
  [['light_pillar', 2.4, 0, 0], ['heavenly_light', 1.6, 0.15, 0], ['holy_burst', 2.2, 0.05, 0]],
  [['abyss_burst', 2.2, 0, 0], ['transcend_awaken', 2.0, 0.15, 0]],
  [['supernova', 2.6, 0, 0.4], ['infinite_domain', 2.4, 0.12, 0], ['divine_domain', 1.8, 0.3, 0]],
  [['black_hole', 2.4, 0, 1.2], ['dimension_rift', 2.0, 0.1, -0.8], ['galaxy_burst', 2.8, 0.25, 0.5], ['cosmic_collapse', 1.4, 0.4, 0.3]],
];
const GACHA_FX = ['summon_circle'].concat(...BURST_FX.map((l) => l.map((x) => x[0])));

export function playGacha(results, opts = {}) {
  return new Promise((resolve) => {
    const maxT = Math.max(...results.map((r) => tierOf(r.rarity)));
    const reduce = !!opts.flashReduce;
    const root = h('div.gfx');
    const cv = h('canvas.gfx-cv');
    const layer = h('div.gfx-layer');
    const skip = h('button.gfx-skip', { type: 'button', text: 'スキップ ▶▶' });
    const hint = h('div.gfx-hint', 'タップで進む');
    root.append(cv, layer, skip, hint);
    document.body.appendChild(root);
    const g = cv.getContext('2d');
    let W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { W = root.clientWidth; H = root.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    resize();
    window.addEventListener('resize', resize);

    // 昇格演出：表示上の色は低い段階から始め、途中で最終色へ昇格させる
    const finalStage = Math.max(0, Math.min(8, maxT));
    const promote = finalStage >= 3 && Math.random() < 0.55;
    let shown = promote ? (finalStage >= 7 ? 5 : finalStage >= 6 ? 4 : finalStage >= 4 ? 3 : 2) : finalStage;
    // 提供エフェクト画像（素材を使う設定のときだけ。読み込み前は手続き描画だけで進む）
    const useArt = assetsEnabled();
    const fxImg = (name) => (useArt ? assetImage('fx', name) : null);
    GACHA_FX.forEach(fxImg);
    const imgFx = [];
    function burstFx(stage, cx, cy, R) {
      for (const [name, size, delay, spin] of BURST_FX[stage] || []) {
        imgFx.push({ name, x: cx, y: cy, size: R * size, life: 1.5 + stage * 0.08, t: -delay, spin, grow: 0.35 });
      }
    }
    function drawImgFx(dt) {
      if (!imgFx.length) return;
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = imgFx.length - 1; i >= 0; i--) {
        const f = imgFx[i];
        f.t += dt;
        if (f.t >= f.life) { imgFx.splice(i, 1); continue; }
        const img = f.t > 0 ? fxImg(f.name) : null;
        if (!img) continue;
        const k = f.t / f.life;
        const w = f.size * (0.7 + f.grow * Math.sqrt(k)), hh = w * img.naturalHeight / img.naturalWidth;
        g.globalAlpha = Math.min(1, k * 8) * (1 - k * k) * (reduce ? 0.5 : 0.95);
        g.save(); g.translate(f.x, f.y); g.rotate(f.spin * f.t);
        g.drawImage(img, -w / 2, -hh / 2, w, hh);
        g.restore();
      }
      g.restore();
    }
    let phase = 'charge', t = 0, last = performance.now(), raf = 0, finished = false;
    const parts = [];
    let flash = 0, invert = 0;
    let promoted = !promote;

    audio.sfx('gachaCharge');
    function addPart(x, y, vx, vy, life, size, color) { parts.push({ x, y, vx, vy, life, t: 0, size, color }); }

    function colorAt(k) {
      const [c] = stageColor(shown);
      if (c === 'rainbow') return 'hsl(' + ((k * 360 + t * 240) % 360) + ',100%,65%)';
      return c;
    }

    function drawCircle(cx, cy, R, rot, alpha) {
      g.save(); g.translate(cx, cy); g.globalAlpha = alpha;
      const col = colorAt(0);
      g.shadowColor = col === 'rainbow' ? '#fff' : col; g.shadowBlur = 18;
      g.strokeStyle = colorAt(0); g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 0, R * 0.86, 0, TAU); g.stroke();
      g.rotate(rot);
      // 六芒星
      g.strokeStyle = colorAt(0.3); g.lineWidth = 2;
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        for (let i = 0; i <= 3; i++) { const a = k * Math.PI / 3 + i * TAU / 3 - Math.PI / 2; g.lineTo(Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84); }
        g.stroke();
      }
      // ルーン
      g.rotate(-rot * 2.2);
      g.fillStyle = colorAt(0.6);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        g.save(); g.rotate(a); g.translate(0, -R * 0.93);
        g.fillRect(-2, -5, 4, 10 * (0.5 + ((i * 7) % 5) / 8));
        g.restore();
      }
      g.lineWidth = 1.2; g.strokeStyle = colorAt(0.8);
      g.beginPath(); g.arc(0, 0, R * 0.45, 0, TAU); g.stroke();
      g.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.moveTo(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45); g.lineTo(Math.cos(a + 0.4) * R * 0.84, Math.sin(a + 0.4) * R * 0.84); }
      g.stroke();
      g.restore();
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 背景
      const [c1, c2, name] = stageColor(shown);
      const bg = g.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, Math.max(W, H) * 0.8);
      if (name === 'crimson') { bg.addColorStop(0, '#3a0010'); bg.addColorStop(1, '#000000'); }
      else if (name === 'genesis') { bg.addColorStop(0, '#5a4a20'); bg.addColorStop(1, '#05040a'); }
      else if (name === 'void') { bg.addColorStop(0, '#000000'); bg.addColorStop(0.35, '#2a0008'); bg.addColorStop(1, '#000000'); }
      else if (name === 'legend') { bg.addColorStop(0, '#3a0a24'); bg.addColorStop(1, '#06030a'); }
      else if (name === 'mythic') { bg.addColorStop(0, '#062a44'); bg.addColorStop(0.6, '#120632'); bg.addColorStop(1, '#020208'); }
      else if (name === 'plain') { bg.addColorStop(0, '#16182a'); bg.addColorStop(1, '#040408'); }
      else { bg.addColorStop(0, '#1a1440'); bg.addColorStop(1, '#03020a'); }
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // 星
      g.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 60; i++) {
        const x = (i * 97.3 + t * (6 + (i % 5))) % W, y = (i * 53.7) % H;
        const tw = 0.5 + 0.5 * Math.sin(t * 3 + i);
        g.globalAlpha = tw * 0.7; g.fillRect(x, y, 1.6, 1.6);
      }
      g.globalAlpha = 1;
      const cx = W / 2, cy = H * 0.45, R = Math.min(W, H) * 0.34;

      // 足元の召喚陣（提供画像・斜め視点の絵なので回さずに明滅させる）
      const sc = fxImg('summon_circle');
      if (sc) {
        const k = phase === 'charge' ? Math.min(1, t / 2.2) : 1;
        const w = R * (1.5 + 0.5 * k), hh = w * sc.naturalHeight / sc.naturalWidth;
        g.save(); g.globalCompositeOperation = 'lighter';
        g.globalAlpha = (phase === 'charge' ? Math.min(1, t * 2) * (0.55 + 0.3 * k + 0.1 * Math.sin(t * 9)) : 0.25);
        g.drawImage(sc, cx - w / 2, cy + R * 0.98 - hh * 0.62, w, hh);
        g.restore();
      }
      if (phase === 'charge') {
        const k = Math.min(1, t / 2.2);
        drawCircle(cx, cy, R * (0.6 + 0.4 * k), t * (1 + k * 4), Math.min(1, t * 2));
        // 収束する粒子
        if (Math.random() < 0.9) {
          const a = Math.random() * TAU, d = R * (1.3 + Math.random() * 0.6);
          addPart(cx + Math.cos(a) * d, cy + Math.sin(a) * d, -Math.cos(a) * d * 1.6, -Math.sin(a) * d * 1.6, 0.6, 2 + Math.random() * 3, colorAt(Math.random()));
        }
        // 昇格
        if (!promoted && t > 1.25) {
          promoted = true; shown = finalStage; flash = reduce ? 0.3 : 1;
          audio.sfx('gachaBurst', finalStage);
          for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, v = 200 + Math.random() * 500; addPart(cx, cy, Math.cos(a) * v, Math.sin(a) * v, 0.9, 3, colorAt(Math.random())); }
          banner(BANNER[finalStage] || '昇格！', stageColor(finalStage)[0], finalStage);
        }
        // 中心の光
        const glowR = R * 0.3 * (0.6 + k * 0.8 + Math.sin(t * 12) * 0.05);
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, glowR);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.5, rgba(c1 === 'rainbow' ? '#ffffff' : c1, 0.5)); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, glowR, 0, TAU); g.fill();
        if (t > 2.2) {
          phase = 'burst'; t = 0; flash = reduce ? 0.35 : finalStage === 8 ? 0 : finalStage <= 1 ? 0.6 : 1;
          if (finalStage === 8 && !reduce) invert = 1;
          burstFx(finalStage, cx, cy, R);
          if (!promote && finalStage >= 5) banner(BANNER[finalStage], stageColor(finalStage)[0], finalStage);
          audio.sfx('gachaBurst', maxT); if (maxT >= 4 && !reduce) shake(); startReveal();
        }
      } else {
        // 結果表示中：ゆっくり回る魔法陣
        drawCircle(cx, cy, R * 1.25, t * 0.3, 0.18);
        if (maxT >= 3 && Math.random() < 0.3) addPart(Math.random() * W, H + 10, (Math.random() - 0.5) * 20, -60 - Math.random() * 80, 3, 2, colorAt(Math.random()));
      }
      // 粒子
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.t += dt; if (p.t >= p.life) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = 1 - p.t / p.life; g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.size, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      drawImgFx(dt);
      if (flash > 0) { g.fillStyle = 'rgba(255,255,255,' + flash + ')'; g.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 2.2); }
      if (invert > 0) { // EX：画面の色が一瞬反転する
        g.save(); g.globalCompositeOperation = 'difference'; g.globalAlpha = Math.min(1, invert * 1.4);
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.restore();
        invert = Math.max(0, invert - dt * 1.6);
      }
      if (!finished) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    function banner(text, col, stage) {
      const b = h('div.gfx-banner.st' + (stage || 0), { text });
      b.style.setProperty('--bc', col === 'rainbow' ? '#ffffff' : col);
      if (col === 'rainbow') b.classList.add('rainbow');
      layer.appendChild(b);
      setTimeout(() => b.remove(), 1400);
    }
    function shake() { root.classList.add('shake'); setTimeout(() => root.classList.remove('shake'), 500); }

    // ---- 結果表示 ----
    let revealIdx = 0;
    let mode = '';
    function cardFor(r, big) {
      const t = tierOf(r.rarity);
      const rar = RARITY_BY_ID[r.rarity];
      const isChar = r.kind === 'char';
      const name = isChar ? CHAR_BY_ID[r.id].name : EQUIP_BY_ID[r.id].name;
      const card = h('div.gcard.rarb-' + r.rarity + '.t' + t + (big ? '.big' : '') + (t >= 4 ? '.hi' : '') + (t >= 6 ? '.ultra' : ''), [
        h('div.gcard-inner', [
          h('div.gcard-back', [h('div.gcard-back-sigil')]),
          h('div.gcard-front', [
            h('div.gcard-shine'),
            isChar ? charPortrait(r.id, big ? 220 : 120) : baseIcon(r.id, big ? 160 : 84),
            rarityBadge(r.rarity, 'gcard-rar'),
            h('div.gcard-name.rart-' + r.rarity, name),
            r.isNew ? h('div.new-tag', 'NEW') : null,
            !r.isNew && r.dupe === 'shard' ? h('div.gcard-dupe', '欠片+1') : null,
            !r.isNew && r.dupe === 'awaken' ? h('div.gcard-dupe', '覚醒石+' + r.awaken) : null,
            r.reason === 'pity' ? h('div.gcard-reason', '天井') : r.reason === 'guarantee' ? h('div.gcard-reason', '確定枠') : null,
          ]),
        ]),
      ]);
      card.style.setProperty('--rc', rar.color);
      card.style.setProperty('--rg', rar.glow);
      return card;
    }

    /** めくったカードの背後に、そのレアリティのエフェクト画像を出す（SSR 以上） */
    function cardBurst(card, t) {
      if (t < 3 || !useArt) return;
      const rc = card.getBoundingClientRect(), rr = root.getBoundingClientRect();
      burstFx(t, rc.left - rr.left + rc.width / 2, rc.top - rr.top + rc.height / 2, rc.width * 0.62);
    }

    function startReveal() {
      hint.classList.add('show');
      if (results.length === 1) { mode = 'single'; showSingle(); }
      else { mode = 'multi'; showMulti(); }
    }

    function showSingle() {
      const r = results[0];
      layer.innerHTML = '';
      const card = cardFor(r, true);
      layer.appendChild(h('div.gfx-single', [card]));
      requestAnimationFrame(() => setTimeout(() => {
        card.classList.add('flip'); audio.sfx('cardFlip');
        if (tierOf(r.rarity) >= 3) setTimeout(() => { audio.sfx('gachaBurst', tierOf(r.rarity)); cardBurst(card, tierOf(r.rarity)); }, 250);
      }, 200));
      if (r.kind === 'char' && tierOf(r.rarity) >= 3 && r.isNew) setTimeout(() => { if (!finished && mode === 'single') showIntro(r); }, 1300);
      else mode = 'singleDone';
    }

    function showIntro(r) {
      const d = CHAR_BY_ID[r.id];
      mode = 'intro';
      const rar = RARITY_BY_ID[d.rarity];
      const intro = h('div.gfx-intro', [
        h('div.gfx-intro-bg'),
        h('div.gfx-intro-por', [charPortrait(r.id, 300)]),
        h('div.gfx-intro-txt', [
          h('div.gfx-intro-title', d.title),
          h('div.gfx-intro-name.rart-' + d.rarity, d.name),
          h('div.gfx-intro-tags', [rarityBadge(d.rarity), elemBadge(d.element), h('span.tag', CLASSES[d.cls].name)]),
          h('div.gfx-intro-lore', d.lore || ''),
          h('div.gfx-intro-ult', '必殺技：' + d.ult.name),
        ]),
      ]);
      intro.style.setProperty('--rc', rar.color);
      layer.appendChild(intro);
      audio.sfx('evolve');
      setTimeout(() => { if (mode === 'intro') mode = 'singleDone'; }, 600);
    }

    function showMulti() {
      layer.innerHTML = '';
      const grid = h('div.gfx-grid');
      const cards = results.map((r) => cardFor(r, false));
      cards.forEach((c, i) => { c.style.animationDelay = (i * 0.05) + 's'; grid.appendChild(c); });
      layer.appendChild(grid);
      revealIdx = 0;
      const step = () => {
        if (finished || mode !== 'multi') return;
        if (revealIdx >= cards.length) { mode = 'multiDone'; return; }
        const r = results[revealIdx];
        const c = cards[revealIdx];
        const t = tierOf(r.rarity);
        c.classList.add('flip');
        cardBurst(c, t);
        audio.sfx(t >= 3 ? 'gachaBurst' : 'cardFlip', t);
        if (t >= 4 && !reduce) { flash = 0.6; shake(); }
        revealIdx++;
        setTimeout(step, t >= 4 ? 700 : t >= 3 ? 420 : 190);
      };
      setTimeout(step, 300);
    }

    function revealAllNow() {
      for (const c of layer.querySelectorAll('.gcard')) c.classList.add('flip');
      revealIdx = results.length;
    }

    function showList() {
      mode = 'list';
      hint.classList.remove('show');
      skip.style.display = 'none';
      layer.innerHTML = '';
      const sorted = results.map((r, i) => ({ r, i })).sort((a, b) => tierOf(b.r.rarity) - tierOf(a.r.rarity) || a.i - b.i);
      const list = h('div.gfx-list', sorted.map(({ r }) => {
        const isChar = r.kind === 'char';
        const name = isChar ? CHAR_BY_ID[r.id].name : EQUIP_BY_ID[r.id].name;
        const sub = isChar ? (CHAR_BY_ID[r.id].title) : SLOT_BY_ID[EQUIP_BY_ID[r.id].slot].name;
        return h('div.gfx-row.rarb-' + r.rarity, [
          h('div.gfx-row-ico', [isChar ? charPortrait(r.id, 56) : baseIcon(r.id, 48)]),
          h('div.gfx-row-txt', [h('div.gfx-row-name.rart-' + r.rarity, name), h('div.gfx-row-sub', sub)]),
          rarityBadge(r.rarity),
          r.isNew ? h('span.new-tag.inline', 'NEW') : r.dupe === 'shard' ? h('span.gfx-row-note', '欠片+1') : r.dupe === 'awaken' ? h('span.gfx-row-note', '覚醒石+' + r.awaken) : null,
        ]);
      }));
      const bar = h('div.gfx-actions');
      if (opts.again) {
        const a = h('button.btn.gold', { type: 'button', html: '<span>' + opts.again.label + '</span>' });
        onTap(a, () => { close(); opts.again.fn(); });
        bar.appendChild(a);
      }
      const ok = h('button.btn', { type: 'button', html: '<span>閉じる</span>' });
      onTap(ok, () => close(), 'back');
      bar.appendChild(ok);
      layer.appendChild(h('div.gfx-result', [h('div.gfx-result-title', '召喚結果'), list, bar]));
    }

    function close() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      root.classList.add('out');
      setTimeout(() => root.remove(), 250);
      resolve();
    }

    onTap(skip, (e) => { e.stopPropagation(); if (phase === 'charge') { phase = 'burst'; t = 0; startReveal(); } revealAllNow(); showList(); }, 'click');
    root.addEventListener('click', (e) => {
      if (e.target.closest('.gfx-result') || e.target === skip) return;
      if (phase === 'charge') { if (t > 0.6) t = Math.max(t, 2.15); return; }
      if (mode === 'single') { /* 待機 */ }
      else if (mode === 'intro') { /* 少し待つ */ }
      else if (mode === 'singleDone') showList();
      else if (mode === 'multi') { revealAllNow(); mode = 'multiDone'; }
      else if (mode === 'multiDone') showList();
    });
    if (opts.skipAll) { phase = 'burst'; startReveal(); revealAllNow(); showList(); }
  });
}
