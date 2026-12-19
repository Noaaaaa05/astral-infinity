// =============================================================
// 手続き描画の一覧画像（コンタクトシート）を作る開発用ツール
//   node tools/preview-art.mjs chars   out.png   … 全キャラ × アニメーション
//   node tools/preview-art.mjs heroes  out.png   … 全キャラの全身イラスト
//   node tools/preview-art.mjs equip   out.png   … 全装備アイコン
//   node tools/preview-art.mjs enemies out.png   … モンスター・ボス
//   node tools/preview-art.mjs ground  out.png   … 各テーマの地面
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { chromium, serve, ROOT } from '../tests/lib/harness.mjs';

const kind = process.argv[2] || 'chars';
const out = path.resolve(process.argv[3] || 'preview-' + kind + '.png');
const only = (process.argv[4] || '').split(',').filter(Boolean); // キャラIDで絞り込み

const srv = await serve(ROOT);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('pageerror:', e.message));
await page.goto(srv.base + '/tests/lib/blank.html');
const dataURL = await page.evaluate(async ([kind, only]) => {
  const { CHARACTERS: ALL } = await import('/js/data/characters.js');
  const CHARACTERS = only.length ? ALL.filter((d) => only.includes(d.id)) : ALL;
  const TAU = Math.PI * 2;
  const sheet = (cols, rows, cw, ch, bg = '#1a1830') => {
    const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch;
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.lineJoin = 'round'; g.lineCap = 'round';
    return { c, g };
  };
  const label = (g, t, x, y) => { g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(t, x, y); };
  if (kind === 'chars') {
    const { drawHero, HERO_ANIMS } = await import('/js/render/charArt.js');
    const { heroBox } = await import('/js/render/charArt.js');
    const anims = [['idle', 0], ['idle', 2], ['walk', 1], ['walk', 4], ['attack', 0], ['attack', 1], ['attack', 2], ['combo', 1], ['cast', 1], ['dash', 0], ['hurt', 0], ['ult', 1], ['victory', 0]];
    void HERO_ANIMS;
    const cw = 120, ch = 150;
    const { c, g } = sheet(anims.length + 1, CHARACTERS.length, cw, ch);
    CHARACTERS.forEach((d, r) => {
      label(g, d.rarity + ' ' + d.cls, 4, r * ch + 16); label(g, d.name, 4, r * ch + 30);
      anims.forEach(([a, f], i) => {
        g.save(); g.translate((i + 1) * cw + cw / 2, r * ch + ch - 10); g.scale(0.95, 0.95);
        if (i === 0) { const b = heroBox(d); g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.strokeRect(-b.ax, -b.ay, b.w, b.h); }
        drawHero(g, d, a, f); g.restore();
      });
    });
    return c.toDataURL();
  }
  if (kind === 'zoom') { // 戦闘用（待機・攻撃）を大きく＋立ち絵
    const { drawHero, heroArtURL } = await import('/js/render/charArt.js');
    const cw = 230, ch = 300, cols = 4;
    const { c, g } = sheet(cols, CHARACTERS.length, cw, ch);
    for (let r = 0; r < CHARACTERS.length; r++) {
      const d = CHARACTERS[r];
      const cells = [['idle', 0], ['attack', 1], ['walk', 1]];
      cells.forEach(([a, f], i) => { g.save(); g.translate(i * cw + cw / 2, r * ch + ch - 30); g.scale(2.3, 2.3); drawHero(g, d, a, f); g.restore(); });
      const img = new Image(); img.src = heroArtURL(d, ch - 10, 'full'); await img.decode();
      g.drawImage(img, 3 * cw + (cw - (ch - 10)) / 2, r * ch + 5);
      label(g, d.rarity + ' ' + d.name, 6, r * ch + 16);
    }
    return c.toDataURL();
  }
  if (kind === 'faces') { // 顔の確認（バスト・カード・小アイコン）
    const { heroArtURL } = await import('/js/render/charArt.js');
    const cols = 6, S = 200;
    const { c, g } = sheet(cols, Math.ceil(CHARACTERS.length / 2), S, S);
    for (let i = 0; i < CHARACTERS.length; i++) {
      const d = CHARACTERS[i], x0 = (i % 2) * 3 * S, y0 = Math.floor(i / 2) * S;
      for (const [k, mode, sz] of [[0, 'bust', S], [1, 'card', S], [2, 'bust', 48]]) {
        const img = new Image(); img.src = heroArtURL(d, sz, mode); await img.decode();
        g.drawImage(img, x0 + k * S + (S - sz) / 2, y0 + (S - sz) / 2);
      }
      label(g, d.rarity + ' ' + d.name, x0 + 4, y0 + 14);
    }
    return c.toDataURL();
  }
  if (kind === 'chars-old') { // 旧デザイン（比較用）
    const { drawChibi } = await import('/js/render/sprites.js');
    const S = 120, cols = 8, rows = Math.ceil(CHARACTERS.length / cols);
    const { c, g } = sheet(cols, rows, S, S);
    CHARACTERS.forEach((d, i) => {
      const x = (i % cols) * S, y = Math.floor(i / cols) * S;
      g.save(); g.translate(x + S / 2, y + S - 12); g.scale(1.7, 1.7); drawChibi(g, d.look, { frame: 0 }); g.restore();
      label(g, d.rarity + ' ' + d.name, x + 4, y + 13);
    });
    return c.toDataURL();
  }
  if (kind === 'equip-old') {
    const { EQUIP_BASES } = await import('/js/data/equipment.js');
    const { RARITY_BY_ID } = await import('/js/data/rarity.js');
    const { equipIconURL } = await import('/js/render/sprites.js');
    const S = 72, cols = 9, rows = Math.ceil(EQUIP_BASES.length / cols);
    const { c, g } = sheet(cols, rows, S, S);
    for (let i = 0; i < EQUIP_BASES.length; i++) {
      const b = EQUIP_BASES[i];
      const img = new Image(); img.src = equipIconURL(b, RARITY_BY_ID[b.rarity].color, S);
      await img.decode();
      g.drawImage(img, (i % cols) * S, Math.floor(i / cols) * S);
    }
    return c.toDataURL();
  }
  if (kind === 'lineup') { // 全員を同じ縮尺で並べた戦闘用の姿と、その影絵（体格・シルエットの比較）
    const { drawHero } = await import('/js/render/charArt.js');
    const cols = 11, cw = 112, ch = 170, sc = 1.25, rowsN = Math.ceil(CHARACTERS.length / cols);
    const { c, g } = sheet(cols, rowsN * 2, cw, ch);
    const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch;
    const tg = tmp.getContext('2d');
    CHARACTERS.forEach((d, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * 2 * ch;
      for (const sil of [false, true]) {
        tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, cw, ch);
        tg.lineJoin = 'round'; tg.lineCap = 'round';
        tg.translate(cw / 2, ch - 14); tg.scale(sc, sc);
        drawHero(tg, d, 'idle', 0, { mode: 'chibi' });
        if (sil) { tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#e8e4f8'; tg.fillRect(0, 0, cw, ch); tg.globalCompositeOperation = 'source-over'; }
        g.drawImage(tmp, x, y + (sil ? ch : 0));
      }
      g.strokeStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.moveTo(x, y + ch - 14); g.lineTo(x + cw, y + ch - 14); g.stroke();
      label(g, d.rarity + ' ' + d.name, x + 3, y + 12);
    });
    return c.toDataURL();
  }
  if (kind === 'heroes') {
    const { heroArtURL } = await import('/js/render/charArt.js');
    const S = 200, cols = 8, rows = Math.ceil(CHARACTERS.length / cols) * 2;
    const { c, g } = sheet(cols, rows, S, S);
    for (let i = 0; i < CHARACTERS.length; i++) {
      const d = CHARACTERS[i];
      for (const [k, mode] of [[0, 'full'], [1, 'card']]) {
        const img = new Image(); img.src = heroArtURL(d, S, mode);
        await img.decode();
        const x = (i % cols) * S, y = (Math.floor(i / cols) * 2 + k) * S;
        g.drawImage(img, x, y);
        if (k === 0) label(g, d.rarity + ' ' + d.name, x + 4, y + 14);
      }
    }
    return c.toDataURL();
  }
  if (kind === 'equip') {
    const { EQUIP_BASES } = await import('/js/data/equipment.js');
    const { equipArtURL } = await import('/js/render/equipArt.js');
    const S = 72, cols = 9, rows = Math.ceil(EQUIP_BASES.length / cols);
    const { c, g } = sheet(cols, rows, S, S);
    for (let i = 0; i < EQUIP_BASES.length; i++) {
      const img = new Image(); img.src = equipArtURL(EQUIP_BASES[i], S);
      await img.decode();
      g.drawImage(img, (i % cols) * S, Math.floor(i / cols) * S);
    }
    return c.toDataURL();
  }
  if (kind === 'enemies') {
    const { ENEMIES, BOSSES } = await import('/js/data/enemies.js');
    const { enemySprite, bossSprite, setSpriteScale } = await import('/js/render/sprites.js');
    setSpriteScale(2);
    const list = Object.entries(ENEMIES).map(([k, d]) => [k, d, false]).concat(Object.entries(BOSSES).map(([k, d]) => [k, d, true]));
    const cw = 150, ch = 150, cols = 4;
    const { c, g } = sheet(cols * 2, Math.ceil(list.length / 2), cw / 2 * 2, ch, '#2e5a31');
    list.forEach(([k, d, boss], i) => {
      for (let f = 0; f < 2; f++) {
        const r = boss ? 40 : d.r * 1.6;
        const sp = boss ? bossSprite(d.sprite, r, f * 2, false, d.c1, d.c2) : enemySprite(k, d.sprite, d.r * 1.6, f * 2, false, d.c1, d.c2);
        const x = ((i % 4) * 2 + f) * cw / 2 * 2 / 2 + cw / 2, y = Math.floor(i / 4) * ch + ch / 2 + 10;
        void x;
        const cx = (i % 4) * cw * 2 / 2 * 2 / 2 + f * 75 + 37 + (i % 4) * 0;
        void cx;
        const X = (i % 4) * 300 + f * 150 + 75;
        g.drawImage(sp.c, X - sp.ax * (boss ? 1 : 1.4), y - sp.ay * (boss ? 1 : 1.4), sp.w * (boss ? 1 : 1.4), sp.h * (boss ? 1 : 1.4));
      }
      label(g, d.name, (i % 4) * 300 + 6, Math.floor(i / 4) * ch + 14);
    });
    return c.toDataURL();
  }
  if (kind === 'ground') {
    const { Ground } = await import('/js/render/background.js');
    const { THEMES } = await import('/js/data/themes.js');
    const ids = Object.keys(THEMES);
    const W = 640, H = 480;
    const { c, g } = sheet(3, Math.ceil(ids.length / 3), W, H);
    ids.forEach((id, i) => {
      const gr = new Ground(); gr.setScale(1); gr.setTheme(id);
      const x = (i % 3) * W, y = Math.floor(i / 3) * H;
      g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip();
      g.translate(x + W / 2, y + H / 2);
      const camX = 700, camY = 200;
      g.translate(-camX, -camY);
      gr.draw(g, camX, camY, W, H);
      g.restore();
      label(g, id, x + 8, y + 18);
    });
    void TAU;
    return c.toDataURL();
  }
  return null;
}, [kind, only]);
fs.writeFileSync(out, Buffer.from(dataURL.split(',')[1], 'base64'));
console.log('wrote', out);
await browser.close();
srv.close();
