// =============================================================
// 画像素材マニフェスト生成（依存ライブラリなし）
//   node tools/build-asset-manifest.mjs          … assets/manifest.json を更新
//   node tools/build-asset-manifest.mjs --check  … 更新せず検証のみ（不明な ID があれば終了コード 1）
//
// assets/ 以下の決められたフォルダに「ゲーム内 ID と同じファイル名」で画像を置くと、
// このスクリプトが一覧（マニフェスト）を作り、ゲームが自動で読み込む。
// 同じ ID の .webp と .png があれば .webp を優先する。
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');
const CHECK = process.argv.includes('--check');

const { ASSET_DIRS, ANIMS } = await import('../js/render/assets.js');
const { CHARACTERS } = await import('../js/data/characters.js');
const { EQUIP_BASES } = await import('../js/data/equipment.js');
const { ENEMIES, BOSSES } = await import('../js/data/enemies.js');
const { BANNERS } = await import('../js/systems/gacha.js');
const { THEMES, THEME_PARTS } = await import('../js/data/themes.js');

// ---- 有効な ID ----
const charIds = new Set(CHARACTERS.map((c) => c.id));
const weaponIds = new Set(EQUIP_BASES.filter((e) => e.slot === 'weapon').map((e) => e.id));
const equipIds = new Set(EQUIP_BASES.filter((e) => e.slot !== 'weapon').map((e) => e.id));
const VALID = {
  portrait: (id) => charIds.has(id),
  icon: (id) => charIds.has(id),
  sprite: (id) => charIds.has(id),
  cutin: (id) => charIds.has(id),
  anim: (id) => { const m = id.match(/^(.+)_([a-z]+)$/); return !!m && charIds.has(m[1]) && ANIMS.includes(m[2]); },
  weapon: (id) => weaponIds.has(id),
  equip: (id) => equipIds.has(id),
  monster: (id) => !!ENEMIES[id],
  boss: (id) => !!BOSSES[id],
  tile: (id) => { const m = id.match(/^([a-z]+)_(.+)$/); return !!m && !!THEMES[m[1]] && THEME_PARTS.some((p) => m[2] === p || m[2].startsWith(p + '_')); },
  bg: () => true, effect: () => true, uiicon: () => true,
  gacha: (id) => id === 'bg' || BANNERS.some((b) => id === 'banner_' + b.id),
};

// ---- 画像サイズの読み取り（PNG / JPEG / WebP） ----
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const fmt = b.toString('ascii', 12, 16);
    if (fmt === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (fmt === 'VP8L') { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
    if (fmt === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  }
  return null;
}

const EXT_RANK = { '.webp': 3, '.png': 2, '.jpg': 1, '.jpeg': 1 };
const entries = {};
const warnings = [];
for (const [dir, cat] of Object.entries(ASSET_DIRS)) {
  const full = path.join(ASSETS, dir);
  if (!fs.existsSync(full)) continue;
  for (const name of fs.readdirSync(full).sort()) {
    const ext = path.extname(name).toLowerCase();
    if (!EXT_RANK[ext] || name.startsWith('_') || name.startsWith('.')) continue;
    const id = path.basename(name, path.extname(name));
    const key = cat + '/' + id;
    if (!VALID[cat](id)) { warnings.push(`不明な ID：${dir}/${name}（このファイルはゲームで使われません）`); continue; }
    const size = imageSize(path.join(full, name));
    if (!size) { warnings.push(`画像として読めません：${dir}/${name}`); continue; }
    const prev = entries[key];
    if (prev && EXT_RANK[path.extname(prev.f)] >= EXT_RANK[ext]) continue;
    const e = { f: dir + '/' + name, w: size.w, h: size.h };
    // 横並びアニメーション：正方形コマ数
    if (cat === 'anim') e.frames = Math.max(1, Math.round(size.w / size.h));
    // 戦闘スプライト・モンスター・ボス：横幅が高さの 2 倍以上なら正方形コマの横並びとみなす
    else if ((cat === 'sprite' || cat === 'monster' || cat === 'boss') && size.w >= size.h * 2) e.frames = Math.round(size.w / size.h);
    entries[key] = e;
  }
}

const sorted = Object.fromEntries(Object.keys(entries).sort().map((k) => [k, entries[k]]));
const manifest = { version: 1, note: 'tools/build-asset-manifest.mjs が自動生成。手で編集しないでください。', entries: sorted };
const text = JSON.stringify(manifest, null, 1) + '\n';
const out = path.join(ASSETS, 'manifest.json');
const old = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';

// ---- レポート ----
const count = (cat) => Object.keys(sorted).filter((k) => k.startsWith(cat + '/')).length;
const rows = [
  ['キャラ全身イラスト', 'portrait', charIds.size], ['キャラアイコン', 'icon', charIds.size], ['キャラ戦闘スプライト', 'sprite', charIds.size],
  ['キャラアニメーション', 'anim', charIds.size * ANIMS.length], ['必殺技カットイン', 'cutin', charIds.size],
  ['武器アイコン', 'weapon', weaponIds.size], ['防具・装飾アイコン', 'equip', equipIds.size],
  ['モンスター', 'monster', Object.keys(ENEMIES).length], ['ボス', 'boss', Object.keys(BOSSES).length],
  ['ガチャ', 'gacha', BANNERS.length + 1], ['背景', 'bg', null], ['地面・装飾', 'tile', null], ['エフェクト', 'effect', null], ['UIアイコン', 'uiicon', null],
];
console.log('画像素材の登録状況');
for (const [label, cat, total] of rows) console.log(`  ${label.padEnd(12, '　')} ${String(count(cat)).padStart(4)}${total ? ' / ' + total : ''}`);
for (const w of warnings) console.log('  ⚠ ' + w);

if (CHECK) {
  if (text !== old) console.log('manifest.json が最新ではありません（node tools/build-asset-manifest.mjs を実行してください）');
  process.exit(warnings.some((w) => w.startsWith('不明')) || text !== old ? 1 : 0);
}
if (text !== old) { fs.writeFileSync(out, text); console.log('assets/manifest.json を更新しました（' + Object.keys(sorted).length + '件）'); }
else console.log('assets/manifest.json は最新です');
