// =============================================================
// 画像素材マニフェスト生成（依存ライブラリなし）
//   node tools/build-asset-manifest.mjs          … assets/manifest.json を更新
//   node tools/build-asset-manifest.mjs --check  … 更新せず検証のみ（問題があれば終了コード 1）
//
// 1) 提供素材：assets/_source/manifest.json（素材パックの一覧）を tools/asset-mapping.mjs の
//    対応表でゲーム内 ID に変換して登録する（ファイルは tools/process-assets.py で整えたもの）。
// 2) 追加素材：下の DIRECT_DIRS のフォルダに「ゲーム内 ID と同じファイル名」で置いた画像を登録する
//    （正式アニメーション・カットイン・UI 素材など、今後追加される素材の差し込み口）。
// 3) 差し替え：assets/overrides/{カテゴリ}/{ID}.webp|png を置くと 1) より優先される。
// 同じキーで .webp と .png があれば .webp を優先する。
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CHAR_SLOTS, MONSTER_MAP, BOSS_MAP, BOSS_UNASSIGNED, WEAPON_TYPE_MAP, ARMOR_TYPE_MAP, RARITY_SUFFIX, WORLD_SLOTS, PACK_CATEGORIES,
  ANIM_CHAR_META,
} from './asset-mapping.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');
const CHECK = process.argv.includes('--check');

const { ANIMS } = await import('../js/render/assets.js');
const { CHARACTERS } = await import('../js/data/characters.js');
const { EQUIP_BASES } = await import('../js/data/equipment.js');
const { ENEMIES, BOSSES } = await import('../js/data/enemies.js');
const { WORLDS } = await import('../js/data/stages.js');
const { MONSTER_MOTIONS, MONSTER_TIERS, MONSTER_ACTS, monsterIdOfSrc } = await import('../js/data/monsterMotions.js');
const { GIANT_BOSSES } = await import('../js/data/giantBosses.js');
const { ELITE_MONSTERS, ELITE_BY_ART } = await import('../js/data/eliteMonsters.js');

// ---- 有効な ID ----
const charIds = new Set(CHARACTERS.map((c) => c.id));
const equipIds = new Set(EQUIP_BASES.map((e) => e.id));
const weaponIds = new Set(EQUIP_BASES.filter((e) => e.slot === 'weapon').map((e) => e.id));
const worldIds = new Set(WORLDS.map((w) => String(w.id)));
const isAnim = (ok) => (id) => { const m = id.match(/^(.+)_([a-z]+)$/); return !!m && ok(m[1]) && ANIMS.includes(m[2]); };
const anyName = (id) => /^[a-z0-9_]+$/.test(id);

/** 追加素材のフォルダ（assets/ からの相対パス → カテゴリ, ID の検証, 横並びコマか） */
const DIRECT_DIRS = {
  'battle/animations': { cat: 'banim', ok: isAnim((c) => charIds.has(c)), strip: true },
  'battle/effect_sheets': { cat: 'fxsheet', ok: anyName, strip: true },
  'illustrations/cutins': { cat: 'cutin', ok: (id) => charIds.has(id) },
  'ui/backgrounds': { cat: 'bg', ok: anyName },
  'ui/gacha': { cat: 'gacha', ok: anyName },
  'ui/items': { cat: 'item', ok: anyName },
  'ui/icons': { cat: 'uiicon', ok: anyName },
  'ui/title': { cat: 'title', ok: anyName },
};
/** 差し替え（overrides）でゲーム内 ID を検証するカテゴリ */
const ID_CHECK = {
  bchar: (id) => charIds.has(id), portrait: (id) => charIds.has(id), chibi: (id) => charIds.has(id), card: (id) => charIds.has(id),
  bmon: (id) => !!ENEMIES[id], imon: (id) => !!ENEMIES[id], bboss: (id) => !!BOSSES[id], iboss: (id) => !!BOSSES[id],
  bweapon: (id) => weaponIds.has(id), iequip: (id) => equipIds.has(id), ground: (id) => worldIds.has(id), worldsel: (id) => worldIds.has(id),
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
const errors = [];
const future = {}; // 将来用（ゲームにまだ存在しない敵・ボス・汎用素材）の件数

function fileEntry(rel) {
  const full = path.join(ASSETS, rel);
  if (!fs.existsSync(full)) { errors.push('ファイルがありません：assets/' + rel); return null; }
  const size = imageSize(full);
  if (!size) { errors.push('画像として読めません：assets/' + rel); return null; }
  return { f: rel, w: size.w, h: size.h };
}

// ---- 1) 提供素材 ----
const PACK_FILE = path.join(ASSETS, '_source', 'manifest.json');
const PROC_FILE = path.join(ASSETS, '_source', 'processing.json');
const pack = fs.existsSync(PACK_FILE) ? JSON.parse(fs.readFileSync(PACK_FILE, 'utf8')) : { assets: [] };
const proc = fs.existsSync(PROC_FILE) ? JSON.parse(fs.readFileSync(PROC_FILE, 'utf8')).items || {} : {};
const byPath = new Map(); // 'battle/monsters/gold_slime' → entry
const mapped = new Set();

function resolveId(kind, a) {
  const n = a.provisional_name;
  if (kind === 'char') return CHAR_SLOTS[a.slot - 1] || null;
  if (kind === 'monster') return MONSTER_MAP[n] || null;
  if (kind === 'world') { const i = WORLD_SLOTS.indexOf(n); return i >= 0 ? String(i + 1) : null; }
  if (kind === 'equip') {
    const m = n.match(/^([a-z]+)_([a-z]+)$/);
    if (!m) return null;
    const r = RARITY_SUFFIX.indexOf(m[2]);
    if (r < 0) return null;
    if (WEAPON_TYPE_MAP[m[1]]) return 'w_' + WEAPON_TYPE_MAP[m[1]] + '_' + r;
    if (ARMOR_TYPE_MAP[m[1]]) return 'a_' + ARMOR_TYPE_MAP[m[1]] + '_' + r;
    return null;
  }
  return n;
}
for (const a of pack.assets || []) {
  const spec = PACK_CATEGORIES[a.category];
  if (!spec) { warnings.push('未対応のカテゴリ：' + a.category + '/' + a.provisional_name); continue; }
  const rel = a.path.replace(/^assets\//, '');
  const e = fileEntry(rel);
  if (!e) continue;
  if (spec.px) e.px = 1;
  const pr = proc[a.asset_key];
  if (a.category === 'worlds/ground' && pr && typeof pr.dim === 'number') e.dim = pr.dim;
  e.src = a.category + '/' + a.provisional_name;
  byPath.set(e.src, e);
  const id = resolveId(spec.map, a);
  if (!id) { warnings.push('ゲーム内 ID に対応しません：' + e.src); continue; }
  if (spec.map === 'char' && !charIds.has(id)) { errors.push('不明なキャラ ID：' + id); continue; }
  if (spec.map === 'monster' && !ENEMIES[id]) { errors.push('不明な敵 ID：' + id); continue; }
  if (spec.map === 'equip' && !equipIds.has(id)) { errors.push('不明な装備 ID：' + id); continue; }
  if (spec.map === 'world' && !worldIds.has(id)) { errors.push('不明なワールド ID：' + id); continue; }
  if (!spec.map) future[spec.cat] = (future[spec.cat] || 0) + 1;
  const key = spec.cat + '/' + id;
  if (entries[key]) errors.push('ID が重複しています：' + key);
  entries[key] = e;
  mapped.add(e.src);
}
// 既存ボス（同じ画像を別キーでも参照する）
for (const [bossId, m] of Object.entries(BOSS_MAP)) {
  if (!BOSSES[bossId]) { errors.push('不明なボス ID：' + bossId); continue; }
  for (const [kind, src] of [['bboss', m.battle], ['iboss', m.illust]]) {
    const e = byPath.get(src);
    if (!e) { errors.push('ボス素材がありません：' + src); continue; }
    entries[kind + '/' + bossId] = { ...e };
  }
}

// ---- 2) 追加素材 ----
function scanDir(dir, cat, ok, strip, isOverride) {
  const full = path.join(ASSETS, dir);
  if (!fs.existsSync(full)) return;
  for (const name of fs.readdirSync(full).sort()) {
    const ext = path.extname(name).toLowerCase();
    if (!EXT_RANK[ext] || name.startsWith('_') || name.startsWith('.')) continue;
    const id = path.basename(name, path.extname(name));
    if (!ok(id)) { warnings.push(`不明な ID：assets/${dir}/${name}（このファイルはゲームで使われません）`); continue; }
    const e = fileEntry(dir + '/' + name);
    if (!e) continue;
    const key = cat + '/' + id;
    const prev = entries[key];
    if (prev && prev.direct && EXT_RANK[path.extname(prev.f)] >= EXT_RANK[ext]) continue;
    if (strip && e.w >= e.h * 1.5) e.frames = Math.max(1, Math.round(e.w / e.h));
    if (prev && prev.px) e.px = 1;
    if (prev && prev.dim !== undefined) e.dim = prev.dim;
    e.direct = 1;
    if (isOverride) e.override = 1;
    entries[key] = e;
  }
}
for (const [dir, d] of Object.entries(DIRECT_DIRS)) scanDir(dir, d.cat, d.ok, d.strip, false);
const OV = path.join(ASSETS, 'overrides');
if (fs.existsSync(OV)) {
  for (const cat of fs.readdirSync(OV).sort()) {
    if (!fs.statSync(path.join(OV, cat)).isDirectory()) continue;
    scanDir('overrides/' + cat, cat, ID_CHECK[cat] || anyName, cat === 'banim' || cat === 'manim' || cat === 'fxsheet', true);
  }
}
for (const e of Object.values(entries)) delete e.direct;
// 修正版待ち（js/data/charMotions.js で pending）のキャラの戦闘モーションは、素材が置かれていても載せない
const pendingAnim = new Set();
for (const k of Object.keys(entries)) {
  const m = k.match(/^banim\/(.+)_([a-z]+)$/);
  if (m && ANIM_CHAR_META[m[1]] && ANIM_CHAR_META[m[1]].pending) { pendingAnim.add(m[1]); delete entries[k]; }
}
for (const id of pendingAnim) warnings.push(`修正版待ちのため戦闘モーションを読み込みません：${id}（js/data/charMotions.js で status: 'ready' にすると使われます）`);

// ---- 2b) 正式アニメーションの補足（コマ数・コマの大きさ・足元の基準点・向き・身長） ----
//   {ID}.motion.json（提供の素材管理 JSON）でコマ数と画像の大きさが一致するかを検証する。
//   ドット絵なので拡大時は補間しない（px）。
function applyMotionMeta(dir, cat) {
  const full = path.join(ASSETS, dir);
  if (!fs.existsSync(full)) return;
  for (const name of fs.readdirSync(full).sort()) {
    if (!name.endsWith('.motion.json')) continue;
    let meta;
    try { meta = JSON.parse(fs.readFileSync(path.join(full, name), 'utf8')); } catch (err) { errors.push('JSON として読めません：assets/' + dir + '/' + name); continue; }
    const id = meta.character_id || name.replace(/\.motion\.json$/, '');
    if (cat === 'banim' && ANIM_CHAR_META[id] && ANIM_CHAR_META[id].pending) continue;
    let total = 0;
    for (const [act, m] of Object.entries(meta.actions || {})) {
      const key = cat + '/' + id + '_' + act;
      const e = entries[key];
      if (!e) { warnings.push('動作の画像がありません：' + key + '（' + name + ' に記載）'); continue; }
      const n = m.frame_count | 0, fw = m.frame_width | 0, fh = m.frame_height | 0;
      if (!n || e.w !== n * fw || e.h !== fh) { errors.push(`コマ数・大きさが合いません：${key}（画像 ${e.w}×${e.h}、JSON ${n}コマ×${fw}×${fh}）`); continue; }
      e.frames = n; e.fw = fw; e.fh = fh;
      if (Array.isArray(m.anchor_px)) { e.ax = m.anchor_px[0]; e.ay = m.anchor_px[1]; }
      if (m.preview_frame_ms) e.ms = m.preview_frame_ms;
      e.loop = m.loop ? 1 : 0;
      total += n;
    }
    if (meta.frame_total && total !== meta.frame_total) warnings.push(`${name}：コマの合計 ${total} が frame_total ${meta.frame_total} と異なります`);
    const cm = ANIM_CHAR_META[id] || {};
    const facing = meta.facing || cm.facing;
    const bodyPx = meta.body_px || cm.bodyPx;
    for (const act of Object.keys(meta.actions || {})) {
      const e = entries[cat + '/' + id + '_' + act];
      if (!e || !e.fw) continue;
      // 動作ごとの向き（JSON の faces → charMotions.js の faces → キャラ共通の向き）
      const f = (meta.faces && meta.faces[act]) || (cm.faces && cm.faces[act]) || facing;
      if (f === 'left') e.face = -1;
      if (bodyPx) e.bh = bodyPx;
    }
  }
}
applyMotionMeta('battle/animations', 'banim');
// ---- 2c) モンスターの正式アニメーション ----
//   素材は提供の仮 ID のファイル名のまま（{素材ID}_{動作}.webp と {素材ID}.motion.json）。
//   js/data/monsterMotions.js の表で仮 ID → ゲーム内の敵 ID を引き、manim/{敵ID}_{動作} として登録する。
//   表に無い素材は「未登録」として読み込まない（同じ敵を重複して追加しない）。
const monsterSeen = new Set();
for (const tier of Object.values(MONSTER_TIERS)) {
  const full = path.join(ASSETS, tier.dir);
  if (!fs.existsSync(full)) continue;
  for (const name of fs.readdirSync(full).sort()) {
    if (!name.endsWith('.motion.json')) continue;
    let meta;
    try { meta = JSON.parse(fs.readFileSync(path.join(full, name), 'utf8')); } catch (err) { errors.push('JSON として読めません：assets/' + tier.dir + '/' + name); continue; }
    const src = meta.monster_id || name.replace(/\.motion\.json$/, '');
    const id = monsterIdOfSrc(src);
    if (!id && tier.dir === MONSTER_TIERS.elite.dir && ELITE_BY_ART[src]) continue; // 強敵モンスター（下の 2e で eanim として登録する）
    if (!id && GIANT_BOSSES[src]) continue; // 巨大ボス（下の 2d で ganim として登録する）
    if (!id) { warnings.push(`未登録のモンスター素材：assets/${tier.dir}/${name}（js/data/monsterMotions.js に追加すると使われます）`); continue; }
    if (!ENEMIES[id] && !BOSSES[id]) { errors.push('不明な敵 ID：' + id + '（' + src + '）'); continue; }
    if (monsterSeen.has(id)) { errors.push('同じ敵に 2 つの素材が割り当てられています：' + id); continue; }
    monsterSeen.add(id);
    const mm = MONSTER_MOTIONS[id];
    let total = 0;
    for (const act of MONSTER_ACTS) {
      const m = (meta.actions || {})[act];
      if (!m) { warnings.push(`動作がありません：${src} の ${act}（${id}）`); continue; }
      const rel = tier.dir + '/' + path.basename(m.path || (src + '_' + act + '.webp'));
      const e = fileEntry(rel);
      if (!e) continue;
      const n = m.frame_count | 0, fw = m.frame_width | 0, fh = m.frame_height | 0;
      if (!n || e.w !== n * fw || e.h !== fh) { errors.push(`コマ数・大きさが合いません：${rel}（画像 ${e.w}×${e.h}、JSON ${n}コマ×${fw}×${fh}）`); continue; }
      e.frames = n; e.fw = fw; e.fh = fh;
      if (Array.isArray(m.anchor_px)) { e.ax = m.anchor_px[0]; e.ay = m.anchor_px[1]; }
      if (m.preview_frame_ms) e.ms = m.preview_frame_ms;
      e.loop = m.loop ? 1 : 0;
      if (mm.facing === 'left') e.face = -1;
      e.bh = mm.bodyPx;
      e.src = src;
      entries['manim/' + id + '_' + act] = e;
      total += n;
    }
    if (meta.frame_total && total !== meta.frame_total) warnings.push(`${name}：コマの合計 ${total} が frame_total ${meta.frame_total} と異なります`);
  }
}
for (const [id, m] of Object.entries(MONSTER_MOTIONS)) {
  if (!monsterSeen.has(id) && fs.existsSync(path.join(ASSETS, MONSTER_TIERS[m.tier].dir))) warnings.push('モンスターの素材が見つかりません：' + id + '（' + m.src + '）');
}
for (const [k, e] of Object.entries(entries)) if (k.startsWith('banim/') || k.startsWith('manim/')) e.px = 1;

// ---- 2d) 巨大ボスの戦闘モーション（神域討伐。js/data/giantBosses.js） ----
//   assets/battle/boss_animations/{ボスID}.motion.json に書かれた動作をすべて ganim/{ボスID}_{動作} として登録する
//   （動作の種類・コマ数はボスごとに違う。JSON の値をそのまま使い、コード側でコマ数を決めない）。
//   fit … 動作ごとの大きさ・足元の補正 [dx, dy, 倍率]（tools/clean-boss-sheets.py fit が測った値）。絵画調なので px（最近傍）にしない
const giantSeen = new Set();
{
  const dir = MONSTER_TIERS.giant.dir;
  const full = path.join(ASSETS, dir);
  if (fs.existsSync(full)) {
    for (const name of fs.readdirSync(full).sort()) {
      if (!name.endsWith('.motion.json')) continue;
      let meta;
      try { meta = JSON.parse(fs.readFileSync(path.join(full, name), 'utf8')); } catch (err) { errors.push('JSON として読めません：assets/' + dir + '/' + name); continue; }
      const id = meta.boss_id || name.replace(/\.motion\.json$/, '');
      if (!GIANT_BOSSES[id]) { warnings.push('未登録の巨大ボス素材：assets/' + dir + '/' + name + '（js/data/giantBosses.js に追加すると使われます）'); continue; }
      giantSeen.add(id);
      let total = 0;
      for (const [act, m] of Object.entries(meta.actions || {})) {
        const rel = dir + '/' + path.basename(m.path || (id + '_' + act + '.webp'));
        const e = fileEntry(rel);
        if (!e) continue;
        const n = m.frame_count | 0, fw = m.frame_width | 0, fh = m.frame_height | 0;
        if (!n || e.w !== n * fw || e.h !== fh) { errors.push(`コマ数・大きさが合いません：${rel}（画像 ${e.w}×${e.h}、JSON ${n}コマ×${fw}×${fh}）`); continue; }
        e.frames = n; e.fw = fw; e.fh = fh;
        if (Array.isArray(m.anchor_px)) { e.ax = m.anchor_px[0]; e.ay = m.anchor_px[1]; }
        if (m.preview_frame_ms) e.ms = m.preview_frame_ms;
        e.loop = m.loop ? 1 : 0;
        if (Array.isArray(m.fit)) e.fit = m.fit;
        if (meta.fit_ref && meta.fit_ref.body_h) e.bh = meta.fit_ref.body_h;
        if (meta.source_facing === 'right') e.face = 1;
        e.src = id;
        entries['ganim/' + id + '_' + act] = e;
        total += n;
      }
      if (meta.frame_total && total !== meta.frame_total) warnings.push(`${name}：コマの合計 ${total} が frame_total ${meta.frame_total} と異なります`);
    }
  }
  for (const id of Object.keys(GIANT_BOSSES)) if (!giantSeen.has(id) && fs.existsSync(full)) warnings.push('巨大ボスの素材が見つかりません：' + id);
}

// ---- 2e) 強敵モンスターの戦闘モーション（強敵討伐。js/data/eliteMonsters.js） ----
//   assets/battle/elite_animations/{素材ID}.motion.json に書かれた動作をすべて eanim/{素材ID}_{動作} として登録する
//   （動作の種類・コマ数は強敵ごとに違う。JSON の値をそのまま使い、コード側でコマ数を決めない）。
//   face … 素材の向き（データの face：left＝-1・right＝1・front＝なし＝反転しない）。bh … 待機 1 コマ目の体の高さ（データの body）
const eliteSeen = new Set();
{
  const dir = MONSTER_TIERS.elite.dir;
  const full = path.join(ASSETS, dir);
  if (fs.existsSync(full)) {
    for (const name of fs.readdirSync(full).sort()) {
      if (!name.endsWith('.motion.json')) continue;
      let meta;
      try { meta = JSON.parse(fs.readFileSync(path.join(full, name), 'utf8')); } catch (err) { errors.push('JSON として読めません：assets/' + dir + '/' + name); continue; }
      const art = meta.asset_id || meta.monster_id || name.replace(/\.motion\.json$/, '');
      const gid = ELITE_BY_ART[art];
      if (!gid) { warnings.push('未登録の強敵素材：assets/' + dir + '/' + name + '（js/data/eliteMonsters.js に追加すると使われます）'); continue; }
      const def = ELITE_MONSTERS[gid];
      eliteSeen.add(art);
      let total = 0;
      for (const [act, m] of Object.entries(meta.actions || {})) {
        const rel = dir + '/' + path.basename(m.path || (art + '_' + act + '.webp'));
        const e = fileEntry(rel);
        if (!e) { errors.push('強敵の素材がありません：' + rel); continue; }
        const n = m.frame_count | 0, fw = m.frame_width | 0, fh = m.frame_height | 0;
        if (!n || e.w !== n * fw || e.h !== fh) { errors.push(`コマ数・大きさが合いません：${rel}（画像 ${e.w}×${e.h}、JSON ${n}コマ×${fw}×${fh}）`); continue; }
        e.frames = n; e.fw = fw; e.fh = fh;
        if (Array.isArray(m.anchor_px)) { e.ax = m.anchor_px[0]; e.ay = m.anchor_px[1]; }
        if (m.preview_frame_ms) e.ms = m.preview_frame_ms;
        e.loop = m.loop ? 1 : 0;
        if (def.face === 'left') e.face = -1; else if (def.face === 'right') e.face = 1;
        e.bh = def.body;
        e.src = art;
        entries['eanim/' + art + '_' + act] = e;
        total += n;
      }
      if (meta.frame_total && total !== meta.frame_total) warnings.push(`${name}：コマの合計 ${total} が frame_total ${meta.frame_total} と異なります`);
    }
  }
  for (const d of Object.values(ELITE_MONSTERS)) if (!eliteSeen.has(d.art) && fs.existsSync(full)) warnings.push('強敵モンスターの素材が見つかりません：' + d.art);
}

// ---- 書き出し ----
const sorted = Object.fromEntries(Object.keys(entries).sort().map((k) => [k, entries[k]]));
const manifest = { version: 2, note: 'tools/build-asset-manifest.mjs が自動生成。手で編集しないでください。', entries: sorted };
const text = JSON.stringify(manifest) .replace(/\},"/g, '},\n"') + '\n';
const out = path.join(ASSETS, 'manifest.json');
const old = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';

// ---- レポート ----
const count = (cat) => Object.keys(sorted).filter((k) => k.startsWith(cat + '/')).length;
const rows = [
  ['戦闘キャラ（ドット絵）', 'bchar', charIds.size], ['キャラ立ち絵', 'portrait', charIds.size], ['キャラSD参考', 'chibi', charIds.size], ['キャラカード', 'card', charIds.size],
  ['戦闘モンスター', 'bmon', Object.keys(ENEMIES).length], ['モンスター絵', 'imon', Object.keys(ENEMIES).length],
  ['戦闘ボス', 'bboss', Object.keys(BOSSES).length], ['ボス絵', 'iboss', Object.keys(BOSSES).length],
  ['戦闘武器', 'bweapon', weaponIds.size], ['装備イラスト', 'iequip', equipIds.size],
  ['地面', 'ground', WORLDS.length - 1], ['ワールド選択背景', 'worldsel', WORLDS.length - 1],
  ['フィールド配置物', 'prop', null], ['エフェクト', 'fx', null],
  ['将来用エリート（戦闘/絵）', 'belite', null], ['将来用エリート絵', 'ielite', null], ['将来用巨大ボス', 'bgiant', null], ['将来用巨大ボス絵', 'igiant', null],
  ['将来用隠しボス', 'bhidden', null], ['将来用隠しボス絵', 'ihidden', null],
  ['正式アニメーション', 'banim', charIds.size * ANIMS.length], ['敵アニメーション', 'manim', Object.keys(MONSTER_MOTIONS).length * MONSTER_ACTS.length], ['巨大ボスアニメ', 'ganim', null], ['強敵アニメ', 'eanim', null], ['カットイン', 'cutin', charIds.size],
];
console.log('画像素材の登録状況（提供素材 ' + (pack.assets || []).length + ' 点）');
for (const [label, cat, total] of rows) console.log(`  ${label.padEnd(14, '　')} ${String(count(cat)).padStart(4)}${total ? ' / ' + total : ''}`);
for (const [id, why] of Object.entries(BOSS_UNASSIGNED)) console.log('  ・ボス ' + id + ' は素材未割り当て：' + why);
for (const w of warnings) console.log('  ⚠ ' + w);
for (const w of errors) console.log('  ✖ ' + w);

if (CHECK) {
  if (text !== old) console.log('manifest.json が最新ではありません（node tools/build-asset-manifest.mjs を実行してください）');
  process.exit(errors.length || warnings.some((w) => w.startsWith('不明')) || text !== old ? 1 : 0);
}
if (errors.length) { console.log('エラーがあるため manifest.json を更新しません'); process.exit(1); }
if (text !== old) { fs.writeFileSync(out, text); console.log('assets/manifest.json を更新しました（' + Object.keys(sorted).length + '件）'); }
else console.log('assets/manifest.json は最新です');
