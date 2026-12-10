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

const srv = await serve(ROOT);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('pageerror:', e.message));
await page.goto(srv.base + '/tests/lib/blank.html');
const dataURL = await page.evaluate(async (kind) => {
  const { CHARACTERS } = await import('/js/data/characters.js');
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
    const anims = [['idle', 0], ['idle', 2], ['walk', 0], ['walk', 1], ['walk', 3], ['attack', 0], ['attack', 1], ['attack', 2], ['dash', 0], ['hurt', 0], ['death', 0]];
    void HERO_ANIMS;
    const cw = 92, ch = 104;
    const { c, g } = sheet(anims.length + 1, CHARACTERS.length, cw, ch);
    CHARACTERS.forEach((d, r) => {
      label(g, d.rarity + ' ' + d.cls, 4, r * ch + 16); label(g, d.name, 4, r * ch + 30);
      anims.forEach(([a, f], i) => {
        g.save(); g.translate((i + 1) * cw + cw / 2, r * ch + ch - 10); g.scale(1.35, 1.35); drawHero(g, d, a, f); g.restore();
      });
    });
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
}, kind);
fs.writeFileSync(out, Buffer.from(dataURL.split(',')[1], 'base64'));
console.log('wrote', out);
await browser.close();
srv.close();
