// =============================================================
// 画像素材の発注リスト（docs/ASSET_REQUESTS.md）を生成する
//   node tools/gen-asset-requests.mjs
//
// ゲーム内 ID・ファイル名・推奨サイズと、画像生成 AI／イラストレーター向けの
// 指示文（日本語・英語）を一覧にする。デザインの説明は、手続き描画のコードに
// 書かれた各デザインの注記（charDesigns*.js・weaponArt.js・equipArt.js）から取り出すので、
// ゲーム内の見た目と発注内容がずれない。
// =============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { CHARACTERS, CLASSES } = await import('../js/data/characters.js');
const { EQUIP_BASES, WEAPON_TYPES, SLOT_BY_ID } = await import('../js/data/equipment.js');
const { ENEMIES, BOSSES } = await import('../js/data/enemies.js');
const { BANNERS } = await import('../js/systems/gacha.js');
const { THEMES } = await import('../js/data/themes.js');
const { ELEMENTS } = await import('../js/data/elements.js');
const { ANIMS } = await import('../js/render/assets.js');

// ---- 手続き描画のコードからデザイン注記を取り出す ----
const charNotes = {};
for (const f of ['charDesigns.js', 'charDesignsA.js', 'charDesignsB.js', 'charDesignsC.js']) {
  for (const m of read('js/render/' + f).matchAll(/^\/\/ (N|R|SR|SSR|UR|LR|MR|GR|EX) ([^：]+)：(.+)$/gm)) charNotes[m[2]] = m[3].trim();
}
function tableNotes(file, names) {
  const src = read(file), out = {};
  for (const name of names) {
    const start = src.indexOf('const ' + name + ' = [');
    if (start < 0) continue;
    const end = src.indexOf('\n];', start);
    // 配列の要素（行頭が「  (g) => {」）を順に数え、注記（// …）があれば取り出す
    out[name] = [...src.slice(start, end).matchAll(/^ {2}\(g[^)]*\) => \{(.*)$/gm)].map((m) => { const c = /\/\/ (.+)$/.exec(m[1]); return c ? c[1].trim() : ''; });
  }
  return out;
}
const W_TABLE = { sword: 'SWORD', greatsword: 'GREATSWORD', dagger: 'DAGGER', spear: 'SPEAR', bow: 'BOW', staff: 'STAFF', tome: 'TOME', scythe: 'SCYTHE', circle: 'CIRCLE' };
const A_TABLE = { head: 'HEAD', body: 'BODY', hands: 'HANDS', feet: 'FEET', acc: 'ACC' };
const wNotes = tableNotes('js/render/weaponArt.js', Object.values(W_TABLE));
const aNotes = tableNotes('js/render/equipArt.js', Object.values(A_TABLE));
const noteOf = (e) => {
  const m = /_(\d+)$/.exec(e.id);
  const list = e.slot === 'weapon' ? wNotes[W_TABLE[e.wtype]] : aNotes[A_TABLE[e.slot]];
  const n = list && m ? list[+m[1]] : '';
  return n ? (n.includes('：') ? n.replace(/^[^：]*：/, '') : n) : '';
};

// ---- キャラクターの英語の説明（日本語の注記と同じ内容） ----
const CHAR_EN = {
  n_lio: 'apprentice swordsman boy, spiky brown hair, very long green scarf trailing behind, simple green tunic and leather belt, bandage on cheek, plain steel sword, energetic forward-leaning stance',
  n_mina: 'apprentice witch girl, enormous bent pointed witch hat with a patch, buckle and a small flame at the tip, orange twin tails, striped stockings, purple dress, gnarled wooden staff with sprouting leaves, small fang',
  n_kuro: 'stray-cat thief girl, black hood with cat ears, cat tail with a ribbon, short tattered cape, whisker marks, low crouching stance, a dagger in each hand',
  n_tetra: 'village archer girl, freckles, high blonde ponytail with a feather, leather bracer, quiver of arrows on the back, simple wooden longbow drawn',
  n_garo: 'stocky dwarf-like mine warrior, tiny head on a barrel chest, extremely thick bare arms, short legs, miner helmet with lamp, big beard, huge axe held with both hands',
  n_pomu: 'tiny apprentice summoner child, very large head, pink hair with a sprout, oversized white smock with pink trim, mitten hands, hugging a big blue star book, small white spirit friend floating beside',
  r_seira: 'cathedral paladin woman, full silver plate armor, blonde braid, gold circlet, blue cape, large tower shield with a cross emblem, knight lance with a pennant',
  r_dante: 'fire mercenary man, wild red hair, scar across the face, open long dark coat with crossed belts, massive cleaver greatsword carried on the shoulder',
  r_yuki: 'ice princess, straight hime-cut silver hair, ice tiara, wide double bell-shaped white and pale-blue gown with translucent train, staff topped with a giant snowflake',
  r_zeke: 'gaunt graveyard keeper necromancer, very tall and thin, hunched forward, deep black hood hiding the face except glowing green eyes, scythe with a hanging lantern, green will-o-wisps',
  r_fei: 'wind assassin, tall with very long legs, cloth mask over the mouth, metal forehead plate with headband tails, knee-length high ponytail, two long scarves streaming, curved dagger, low stance',
  r_bolg: 'thunder hammer brawler, huge muscular body with tiny head, lightning-bolt mohawk, small horns on the sides of the head, bare upper body with lightning tattoos, chain, drum arc on the back, giant war hammer',
  sr_aria: 'star-reading shrine maiden, long silver hair with star ornaments, celestial hagoromo ribbon looping around her, halo, white top and navy hakama with stars, open constellation book, small orbiting stars',
  sr_gale: 'emerald dragon knight, helmet shaped like a dragon head with snout visor and fins, green scale armor, small wyvern companion flying behind the shoulder, winged lance',
  sr_nox: 'heir of the demon sword, dark purple hair covering one eye, right arm corrupted by void with purple claws and chains, chained black coat, black demon sword sealed with chains and paper talismans, an eye on the hilt',
  sr_rin: 'small time-reading mage girl, white bob cut, lightning-shaped ahoge, hourglass hair clip, huge golden clock ring carried on the back, conductor pose holding a golden clock circle',
  sr_mel: 'flower summoner girl, green hair in two buns decorated with flowers, petal skirt, flower-topped staff, cheerful pose, small walking sprout spirit at her feet',
  sr_kaito: 'hellfire martial artist, hair shaped like flames, long red headband tails, open karate gi showing chest, red gauntlets on both fists with flames, boxing stance',
  ssr_lucia: 'saint of light wings, two large white feathered wings, halo, white veil, long floating white dress, hovering above the ground, ornate holy staff with a radiant crystal',
  ssr_vald: 'black iron mad king, huge full plate armor, spiked helmet with T-shaped visor and red glowing eyes, iron crown, spiked pauldron, fur mantle, torn red cape, giant crimson battle axe',
  ssr_sylph: 'wind-song elf archer princess, long pointed ears, leaf circlet, very long mint-green hair flowing in the wind, dress of layered leaves, translucent leaf-shaped wind wings, elegant white longbow',
  ssr_ignis: 'crimson sorceress, curled ram horns, long red hair whose tips turn into flames, dark red robe with a burning hem, orbiting fireballs, chained grimoire with a padlock',
  ssr_glacies: 'ice dragon knight, helmet with ice crystal horns, crystal wing-shaped cape, frost armor, long frozen spear with a purple crystal tip',
  ur_chronoa: 'witch of space-time, giant pointed hat with a clock face and an hourglass at the tip, drill-curl twin tails, floating brass gears, roman-numeral arc behind her, long black and gold dress, hovering',
  ur_raizel: 'thunder emperor, standing on a cloud, a ring of eight taiko drums with tomoe marks behind him, lightning crown, long spiky golden hair, regal navy robe, golden trident spear',
  ur_noir: 'lich king of the underworld, no legs, bone crown, skull jaw mask over half the face, exposed rib cage, skeletal hands, tattered black robe dissolving into mist, orbiting ghost skulls with green fire, huge scythe',
  lr_seraphina: 'seraph, six large feathered wings each holding a small sun, rotating double golden halo, long dress turning into ribbons of light, hovering, radiant holy longsword',
  lr_abyss: 'abyssal demon swordsman, huge curved horns, large bat-like demon wings, demon tail, a third arm growing from the back holding a shadow blade, dark armor with red lines, jagged crimson demon sword',
  mr_zenova: 'overlord of the star realm, non-human cosmic being, body made of a dark starfield with constellations, glowing cyan eyes and a third-eye star, constellation wings, floating star crown, lower body becomes a nebula, three floating magic circles as weapons',
  gr_arcadia: 'creator goddess, gigantic halo of divine glyphs behind her, six wings made of light blades, a divine domain circle spreading on the floor with a pillar of light, extremely long flowing hair and robes, closed eyes, gem on the forehead, glyph ribbons',
  ex_voidzero: 'god of the end, not human: a hollow outline of a body made of bone-white shell fragments with pure void between them, single red eye, broken black halo pieces, crimson void sigils, unsettling asymmetric silhouette',
};
const RARITY_EN = {
  N: 'simple, humble outfit, earthy colors', R: 'clear class identity, modest decorations', SR: 'distinctive outfit with unique motifs',
  SSR: 'luxurious ornate design, strong aura', UR: 'legendary, floating ornaments, dramatic', LR: 'mythic being with a different body structure (wings/horns/extra limbs)',
  MR: 'otherworldly floating body, multiple weapons, special wings', GR: 'cosmic-scale divine being, gigantic halo and divine domain', EX: 'unique conceptual entity, unsettling and singular, not just rainbow or red',
};
const ELEM_EN = { fire: 'fire', ice: 'ice', thunder: 'thunder', wind: 'wind', light: 'holy light', dark: 'darkness' };
const STYLE_JP = '高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過';
const STYLE_EN = 'high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background';
const NEG = 'text, watermark, logo, signature, cropped feet, extra fingers, blurry, background scenery, frame';

const L = [];
const p = (s = '') => L.push(s);
p('# ASTRAL INFINITY 画像素材の発注リスト');
p();
p('> このファイルは `node tools/gen-asset-requests.mjs` で自動生成されています（手で編集しないでください）。');
p();
p('## 0. はじめに（正直なお知らせ）');
p();
p('- この開発環境には**画像生成 AI が利用できません**。そのため、現在ゲーム内のキャラクター・武器・防具・モンスター・背景は、すべて **コードで描く手続き描画（Canvas 2D）** です。');
p('- 画像生成 AI や有料素材・有料 API は使っていません（許可なく使わない方針です）。');
p('- 下記の ID とファイル名で画像を `assets/` に置くと、**ゲームがその画像を自動で優先して使い**、無いものは今まで通り手続き描画で表示します（1 枚ずつ差し替え可能）。');
p('- 画像を置いたら `node tools/build-asset-manifest.mjs` を実行してください（`assets/manifest.json` が更新され、ゲームが読み込みます）。設定画面の「画像素材」で使う／使わないを切り替えられます。');
p();
p('## 1. 共通の仕様');
p();
p('| 種類 | フォルダ / ファイル名 | 推奨サイズ | 形式・注意 |');
p('|---|---|---|---|');
p('| キャラ全身イラスト | `assets/characters/portraits/{キャラID}.webp` | 1024×1536（縦長） | 背景透過 PNG/WebP。全身・足元まで。ガチャ・詳細・ホームで使用 |');
p('| キャラアイコン | `assets/characters/icons/{キャラID}.webp` | 512×512 | 背景透過。胸から上。一覧・小さい表示で使用（無ければ全身から切り抜き） |');
p('| 戦闘スプライト | `assets/characters/sprites/{キャラID}.webp` | 高さ 256 前後 | 背景透過。**足元を画像の下端中央**に。右向き（左向きは自動反転） |');
p('| 戦闘アニメーション | `assets/characters/animations/{キャラID}_{動作}.webp` | 正方形コマ（256×256）を横に並べる | 動作：' + ANIMS.map((a) => '`' + a + '`').join('・') + '。無い動作は近い動作で代用 |');
p('| 必殺技カットイン | `assets/characters/cutins/{キャラID}.webp` | 1536×768（横長） | 上半身のアップ。顔は上 1/3 付近 |');
p('| 武器アイコン | `assets/weapons/{武器ID}.webp` | 512×512 | 背景透過。刃先を右上に向けた斜め配置 |');
p('| 防具・装飾アイコン | `assets/equipment/{防具ID}.webp` | 512×512 | 背景透過 |');
p('| モンスター | `assets/monsters/{敵ID}.webp` | 256〜512 の正方形（横並びでアニメーション可） | 背景透過。体の中心がやや下、右向き |');
p('| ボス | `assets/bosses/{ボスID}.webp` | 768×768（横並び可） | 背景透過。右向き |');
p('| 画面背景 | `assets/backgrounds/{画面名}.webp` | 1170×2532（縦長） | `title`・`home`・`gacha`・`characters`・`equipment`・`stages` など |');
p('| 地面タイル | `assets/tiles/{テーマ}_{部品}.webp` | 256×256（継ぎ目なし） | 部品：ground・grass・flower・tree・rock・water・ruin・deco（`_1`〜`_4` で変化） |');
p('| ガチャバナー | `assets/gacha/banner_{バナーID}.webp` | 1200×600 | バナー画像（文字は入れない） |');
p();
p('**共通スタイル（日本語）**：' + STYLE_JP);
p();
p('**Common style (English)**: ' + STYLE_EN);
p();
p('**ネガティブ（入れないもの）**：' + NEG);
p();
p('レアリティの格の上げ方：N 素朴 → R 職業がはっきり → SR 固有のモチーフ → SSR 豪華・強いオーラ → UR 伝説・浮遊する装飾 → LR 体の構造が違う（翼・角・腕） → MR 浮遊する異形・複数の武器 → GR 宇宙規模・巨大な光輪と神域 → EX 唯一の概念的存在（単なる虹色・赤色にしない）');
p();

// ---- キャラクター ----
p('## 2. キャラクター（' + CHARACTERS.length + '人）');
p();
p('各キャラにつき：全身イラスト（portraits）・アイコン（icons）・戦闘スプライト（sprites）または動作別アニメーション（animations）・カットイン（cutins）。');
p('戦闘用は「2〜3 頭身のちびキャラ」で、全身イラストと同じデザインにしてください。');
p();
for (const d of CHARACTERS) {
  const cls = CLASSES[d.cls] ? CLASSES[d.cls].name : d.cls;
  const el = ELEMENTS[d.element] ? ELEMENTS[d.element].name : d.element;
  // 注記の先頭は肩書きの繰り返しなので除き、末尾の句点も落とす
  let jp = (charNotes[d.name] || '').replace(/。$/, '');
  const head = jp.split('。')[0];
  if (head && (head.includes(d.title) || d.title.includes(head))) jp = jp.slice(head.length + 1);
  const en = CHAR_EN[d.id] || '';
  p('### ' + d.rarity + ' ' + d.name + '（' + d.title + '）　`' + d.id + '`');
  p();
  p('- 職業：' + cls + '　属性：' + el);
  p('- ファイル：`characters/portraits/' + d.id + '.webp`・`characters/icons/' + d.id + '.webp`・`characters/sprites/' + d.id + '.webp`・`characters/animations/' + d.id + '_idle.webp` など・`characters/cutins/' + d.id + '.webp`');
  p('- デザイン：' + jp);
  p('- 指示文（日本語）：「' + d.title + 'の' + d.name + '。' + jp + '。' + el + '属性の雰囲気。全身、正面やや斜め、立ちポーズ。' + STYLE_JP + '」');
  p('- Prompt (EN): "' + en + ', ' + ELEM_EN[d.element] + ' element theme, ' + RARITY_EN[d.rarity] + ', full body, three-quarter view, standing pose, ' + STYLE_EN + '"');
  p('- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, ' + en.split(',').slice(0, 4).join(',') + ', facing right, feet at bottom center, transparent background, clean outline, readable at small size"');
  p();
}

// ---- 武器・防具 ----
const tierWord = { N: '素朴', R: '実用的', SR: '装飾付き', SSR: '豪華', UR: '伝説級', LR: '神話級', MR: '異界の存在感', GR: '神域の輝き', EX: '唯一無二の異質さ' };
p('## 3. 武器（' + EQUIP_BASES.filter((e) => e.slot === 'weapon').length + '種）');
p();
p('武器種ごとに 9 段階（N〜EX）。**白黒にしても形で見分けられる**ことを最優先にしてください（色違いで済ませない）。');
p();
p('| ID | 名前 | レア | 形のデザイン | 指示文 |');
p('|---|---|---|---|---|');
for (const e of EQUIP_BASES.filter((x) => x.slot === 'weapon')) {
  const wt = WEAPON_TYPES[e.wtype] ? WEAPON_TYPES[e.wtype].name : e.wtype;
  const note = noteOf(e);
  p('| `' + e.id + '` | ' + e.name + ' | ' + e.rarity + ' | ' + note + ' | ' + wt + '「' + e.name + '」のアイコン（' + e.rarity + '・' + tierWord[e.rarity] + '）。' + note + '。斜め配置、背景透過 / "' + e.rarity + ' rarity fantasy ' + e.wtype + ' game icon, ' + (ELEM_EN[e.elem] ? ELEM_EN[e.elem] + ' theme, ' : '') + 'unique silhouette, diagonal, transparent background" |');
}
p();
p('## 4. 防具・装飾（' + EQUIP_BASES.filter((e) => e.slot !== 'weapon').length + '種）');
p();
p('| ID | 部位 | 名前 | レア | 形のデザイン |');
p('|---|---|---|---|---|');
for (const e of EQUIP_BASES.filter((x) => x.slot !== 'weapon')) {
  p('| `' + e.id + '` | ' + (SLOT_BY_ID[e.slot] ? SLOT_BY_ID[e.slot].name : e.slot) + ' | ' + e.name + ' | ' + e.rarity + ' | ' + noteOf(e) + ' |');
}
p();
p('指示文の例：「防具「星詠みの冠」のアイコン（SSR・' + tierWord.SSR + '）。細い額冠と大きな星。背景透過」 / "SSR fantasy circlet game icon, thin diadem with a large star, transparent background"');
p();

// ---- モンスター・ボス ----
p('## 5. モンスター（' + Object.keys(ENEMIES).length + '種）・ボス（' + Object.keys(BOSSES).length + '体）');
p();
p('| ID | 名前 | 特徴（ゲーム内説明） | 指示文 (EN) |');
p('|---|---|---|---|');
for (const [id, e] of Object.entries(ENEMIES)) {
  p('| `monsters/' + id + '` | ' + e.name + ' | ' + (e.desc || '') + ' | "cute but menacing fantasy monster, ' + id + ', ' + (ELEM_EN[e.elem] || '') + ' theme, colors ' + e.c1 + ' and ' + e.c2 + ', facing right, game sprite, transparent background" |');
}
for (const [id, e] of Object.entries(BOSSES)) {
  p('| `bosses/' + id + '` | ' + e.name + '（' + e.title + '） | ' + (e.desc || e.title) + ' | "huge imposing fantasy boss, ' + id + ', ' + (ELEM_EN[e.elem] || '') + ' theme, colors ' + e.c1 + ' and ' + e.c2 + ', dramatic silhouette, facing right, game sprite, transparent background" |');
}
p();

// ---- 背景・ガチャ ----
p('## 6. 背景・地面・ガチャ');
p();
p('- ステージのテーマ：' + Object.keys(THEMES).map((t) => '`' + t + '`（' + (THEMES[t].name || t) + '）').join('・'));
p('- 地面タイル：`tiles/{テーマ}_ground.webp` など。上から見下ろした、継ぎ目のない 256×256。キャラ・敵・予兆の赤い円が見やすいよう、**彩度と明るさを抑えめ**に。');
p('- ガチャバナー：' + BANNERS.map((b) => '`gacha/banner_' + b.id + '.webp`（' + b.name + '）').join('・'));
p('- 画面背景：`backgrounds/title.webp`・`backgrounds/home.webp`・`backgrounds/gacha.webp` など（画面名と同じ）。上に UI が重なるため、中央をやや暗めに。');
p();
p('## 7. 置いた後の確認');
p();
p('1. `node tools/build-asset-manifest.mjs` を実行（不明な ID のファイルは警告が出ます）。');
p('2. `npm run serve` などでゲームを開き、設定 → 画像素材「使う」で表示を確認。');
p('3. `node tools/preview-art.mjs heroes out.png` で手続き描画との比較画像を作れます。');

fs.writeFileSync(path.join(ROOT, 'docs/ASSET_REQUESTS.md'), L.join('\n') + '\n');
console.log('docs/ASSET_REQUESTS.md を生成しました（' + L.length + '行）');
