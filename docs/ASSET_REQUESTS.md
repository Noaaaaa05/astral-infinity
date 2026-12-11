# ASTRAL INFINITY 画像素材の発注リスト

> このファイルは `node tools/gen-asset-requests.mjs` で自動生成されています（手で編集しないでください）。

## 0. はじめに（正直なお知らせ）

- この開発環境には**画像生成 AI が利用できません**。画像生成 AI や有料素材・有料 API は使っていません（許可なく使わない方針です）。
- 提供された素材パック 663 点を導入済みです（使用状況は `docs/ASSET_STATUS.md`、フォルダ構成は `assets/README.md`）。
- この一覧は**今後追加・差し替えする素材**向けです。下記のフォルダに ID 名で置くと、ゲームが自動で優先して使います（無いものは今の素材・手続き描画のまま）。
- 画像を置いたら `node tools/build-asset-manifest.mjs` を実行してください（`assets/manifest.json` が更新されます）。設定画面の「画像素材」で使う／使わないを切り替えられます。

## 1. 共通の仕様（置き場所）

| 種類 | フォルダ / ファイル名 | 推奨サイズ | 形式・注意 |
|---|---|---|---|
| キャラの戦闘アニメーション | `assets/battle/animations/{キャラID}_{動作}.webp` | 正方形コマを横に並べる | 動作：`idle`・`walk`・`run`・`dash`・`dodge`・`attack`・`combo`・`cast`・`summon`・`ult`・`hurt`・`death`・`victory`・`awaken`。無い動作は近い動作か静止画＋仮アニメで代用。素材管理 JSON `{キャラID}.motion.json`（コマ数・コマの大きさ・足元の基準点 anchor_px）を同じフォルダに置く。向き（左右・動作ごと）と身長は `js/data/charMotions.js`。**リオ・ミナと完成済みの 21 体（計 23 体）は導入済み**。修正版を待っているのはガロ・ジーク・リン・グラキエス・セラフィナ・アビス・ゼノヴァ・ヴォイド・ゼロの 8 体（差し替え手順は `assets/README.md`） |
| モンスター・ボスのアニメーション | `assets/battle/monster_animations/{敵ID またはボスID}_{動作}.webp` | 正方形コマを横に並べる | 背景透過・右向き |
| 必殺技カットイン | `assets/illustrations/cutins/{キャラID}.webp` | 1536×768（横長） | 上半身のアップ。無ければ立ち絵で代用 |
| エフェクトのコマアニメ | `assets/battle/effect_sheets/{エフェクト名}.webp` | 正方形コマを横に並べる | エフェクト名は `assets/manifest.json` の `fx/` と同じ |
| 既存素材の差し替え | `assets/overrides/{カテゴリ}/{ID}.webp` | 元の素材と同程度 | カテゴリ：`bchar`（戦闘キャラ）・`portrait`（立ち絵）・`bmon`/`imon`（モンスター）・`bboss`/`iboss`（ボス）・`bweapon`（戦闘の武器）・`iequip`（装備イラスト）・`ground`/`worldsel`（ワールド番号） |
| 画面背景 | `assets/ui/backgrounds/{画面名}.webp` | 1170×2532（縦長） | `title`・`home`・`gacha`・`chars`・`equip`・`stages` など |
| ガチャバナー | `assets/ui/gacha/banner_{バナーID}.webp` | 1200×600 | バナー画像（文字は入れない） |
| 通貨・素材アイコン、UI、タイトルロゴ | `assets/ui/items/`・`assets/ui/icons/`・`assets/ui/title/` | ― | 背景透過 |

**共通スタイル（日本語）**：高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過

**Common style (English)**: high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background

**ネガティブ（入れないもの）**：text, watermark, logo, signature, cropped feet, extra fingers, blurry, background scenery, frame

レアリティの格の上げ方：N 素朴 → R 職業がはっきり → SR 固有のモチーフ → SSR 豪華・強いオーラ → UR 伝説・浮遊する装飾 → LR 体の構造が違う（翼・角・腕） → MR 浮遊する異形・複数の武器 → GR 宇宙規模・巨大な光輪と神域 → EX 唯一の概念的存在（単なる虹色・赤色にしない）

## 2. キャラクター（31人）

各キャラにつき：全身イラスト（portraits）・アイコン（icons）・戦闘スプライト（sprites）または動作別アニメーション（animations）・カットイン（cutins）。
戦闘用は「2〜3 頭身のちびキャラ」で、全身イラストと同じデザインにしてください。

### N リオ（見習い剣士）　`n_lio`

- 職業：剣士　属性：風
- ファイル：`characters/portraits/n_lio.webp`・`characters/icons/n_lio.webp`・`characters/sprites/n_lio.webp`・`characters/animations/n_lio_idle.webp` など・`characters/cutins/n_lio.webp`
- デザイン：逆立った髪と長いマフラーの少年
- 指示文（日本語）：「見習い剣士のリオ。逆立った髪と長いマフラーの少年。風属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "apprentice swordsman boy, spiky brown hair, very long green scarf trailing behind, simple green tunic and leather belt, bandage on cheek, plain steel sword, energetic forward-leaning stance, wind element theme, simple, humble outfit, earthy colors, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, apprentice swordsman boy, spiky brown hair, very long green scarf trailing behind, simple green tunic and leather belt, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### N ミナ（見習い魔術師）　`n_mina`

- 職業：魔術師　属性：炎
- ファイル：`characters/portraits/n_mina.webp`・`characters/icons/n_mina.webp`・`characters/sprites/n_mina.webp`・`characters/animations/n_mina_idle.webp` など・`characters/cutins/n_mina.webp`
- デザイン：とても大きな折れた三角帽子・ツインテール・縞の靴下
- 指示文（日本語）：「見習い魔術師のミナ。とても大きな折れた三角帽子・ツインテール・縞の靴下。炎属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "apprentice witch girl, enormous bent pointed witch hat with a patch, buckle and a small flame at the tip, orange twin tails, striped stockings, purple dress, gnarled wooden staff with sprouting leaves, small fang, fire element theme, simple, humble outfit, earthy colors, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, apprentice witch girl, enormous bent pointed witch hat with a patch, buckle and a small flame at the tip, orange twin tails, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### N クロ（野良猫の盗賊）　`n_kuro`

- 職業：暗殺者　属性：闇
- ファイル：`characters/portraits/n_kuro.webp`・`characters/icons/n_kuro.webp`・`characters/sprites/n_kuro.webp`・`characters/animations/n_kuro_idle.webp` など・`characters/cutins/n_kuro.webp`
- デザイン：猫耳フード・尻尾・低い構えの二刀短剣
- 指示文（日本語）：「野良猫の盗賊のクロ。猫耳フード・尻尾・低い構えの二刀短剣。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "stray-cat thief girl, black hood with cat ears, cat tail with a ribbon, short tattered cape, whisker marks, low crouching stance, a dagger in each hand, darkness element theme, simple, humble outfit, earthy colors, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, stray-cat thief girl, black hood with cat ears, cat tail with a ribbon, short tattered cape, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### N テトラ（村の弓手）　`n_tetra`

- 職業：弓使い　属性：風
- ファイル：`characters/portraits/n_tetra.webp`・`characters/icons/n_tetra.webp`・`characters/sprites/n_tetra.webp`・`characters/animations/n_tetra_idle.webp` など・`characters/cutins/n_tetra.webp`
- デザイン：そばかす・高いポニーテール・矢筒・革の小手
- 指示文（日本語）：「村の弓手のテトラ。そばかす・高いポニーテール・矢筒・革の小手。風属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "village archer girl, freckles, high blonde ponytail with a feather, leather bracer, quiver of arrows on the back, simple wooden longbow drawn, wind element theme, simple, humble outfit, earthy colors, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, village archer girl, freckles, high blonde ponytail with a feather, leather bracer, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### N ガロ（鉱山の戦士）　`n_garo`

- 職業：狂戦士　属性：炎
- ファイル：`characters/portraits/n_garo.webp`・`characters/icons/n_garo.webp`・`characters/sprites/n_garo.webp`・`characters/animations/n_garo_idle.webp` など・`characters/cutins/n_garo.webp`
- デザイン：小さな頭・樽の胸・極太の腕・短い脚・坑夫の兜とランプ・髭
- 指示文（日本語）：「鉱山の戦士のガロ。小さな頭・樽の胸・極太の腕・短い脚・坑夫の兜とランプ・髭。炎属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "stocky dwarf-like mine warrior, tiny head on a barrel chest, extremely thick bare arms, short legs, miner helmet with lamp, big beard, huge axe held with both hands, fire element theme, simple, humble outfit, earthy colors, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, stocky dwarf-like mine warrior, tiny head on a barrel chest, extremely thick bare arms, short legs, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### N ポム（見習い召喚士）　`n_pomu`

- 職業：召喚師　属性：光
- ファイル：`characters/portraits/n_pomu.webp`・`characters/icons/n_pomu.webp`・`characters/sprites/n_pomu.webp`・`characters/animations/n_pomu_idle.webp` など・`characters/cutins/n_pomu.webp`
- デザイン：とても小さな体・大きな頭・ぶかぶかのスモック・精霊の友達
- 指示文（日本語）：「見習い召喚士のポム。とても小さな体・大きな頭・ぶかぶかのスモック・精霊の友達。光属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "tiny apprentice summoner child, very large head, pink hair with a sprout, oversized white smock with pink trim, mitten hands, hugging a big blue star book, small white spirit friend floating beside, holy light element theme, simple, humble outfit, earthy colors, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, tiny apprentice summoner child, very large head, pink hair with a sprout, oversized white smock with pink trim, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### R セイラ（聖堂騎士）　`r_seira`

- 職業：聖騎士　属性：光
- ファイル：`characters/portraits/r_seira.webp`・`characters/icons/r_seira.webp`・`characters/sprites/r_seira.webp`・`characters/animations/r_seira_idle.webp` など・`characters/cutins/r_seira.webp`
- デザイン：全身の板金鎧・三つ編み・大きな塔盾・騎槍
- 指示文（日本語）：「聖堂騎士のセイラ。全身の板金鎧・三つ編み・大きな塔盾・騎槍。光属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "cathedral paladin woman, full silver plate armor, blonde braid, gold circlet, blue cape, large tower shield with a cross emblem, knight lance with a pennant, holy light element theme, clear class identity, modest decorations, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, cathedral paladin woman, full silver plate armor, blonde braid, gold circlet, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### R ダンテ（炎の傭兵）　`r_dante`

- 職業：剣士　属性：炎
- ファイル：`characters/portraits/r_dante.webp`・`characters/icons/r_dante.webp`・`characters/sprites/r_dante.webp`・`characters/animations/r_dante_idle.webp` など・`characters/cutins/r_dante.webp`
- デザイン：荒れた赤髪・顔の傷・長いコート・肩に担いだ大剣
- 指示文（日本語）：「炎の傭兵のダンテ。荒れた赤髪・顔の傷・長いコート・肩に担いだ大剣。炎属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "fire mercenary man, wild red hair, scar across the face, open long dark coat with crossed belts, massive cleaver greatsword carried on the shoulder, fire element theme, clear class identity, modest decorations, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, fire mercenary man, wild red hair, scar across the face, open long dark coat with crossed belts, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### R ユキ（氷の姫君）　`r_yuki`

- 職業：魔術師　属性：氷
- ファイル：`characters/portraits/r_yuki.webp`・`characters/icons/r_yuki.webp`・`characters/sprites/r_yuki.webp`・`characters/animations/r_yuki_idle.webp` など・`characters/cutins/r_yuki.webp`
- デザイン：姫カット・氷のティアラ・大きく広がる釣鐘のドレス・雪の結晶の杖
- 指示文（日本語）：「氷の姫君のユキ。姫カット・氷のティアラ・大きく広がる釣鐘のドレス・雪の結晶の杖。氷属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "ice princess, straight hime-cut silver hair, ice tiara, wide double bell-shaped white and pale-blue gown with translucent train, staff topped with a giant snowflake, ice element theme, clear class identity, modest decorations, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, ice princess, straight hime-cut silver hair, ice tiara, wide double bell-shaped white and pale-blue gown with translucent train, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### R ジーク（墓守）　`r_zeke`

- 職業：死霊術師　属性：闇
- ファイル：`characters/portraits/r_zeke.webp`・`characters/icons/r_zeke.webp`・`characters/sprites/r_zeke.webp`・`characters/animations/r_zeke_idle.webp` など・`characters/cutins/r_zeke.webp`
- デザイン：痩せた長身・前傾・深いフード・ランタンの大鎌・鬼火
- 指示文（日本語）：「墓守のジーク。痩せた長身・前傾・深いフード・ランタンの大鎌・鬼火。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "gaunt graveyard keeper necromancer, very tall and thin, hunched forward, deep black hood hiding the face except glowing green eyes, scythe with a hanging lantern, green will-o-wisps, darkness element theme, clear class identity, modest decorations, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, gaunt graveyard keeper necromancer, very tall and thin, hunched forward, deep black hood hiding the face except glowing green eyes, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### R フェイ（疾風の刺客）　`r_fei`

- 職業：暗殺者　属性：風
- ファイル：`characters/portraits/r_fei.webp`・`characters/icons/r_fei.webp`・`characters/sprites/r_fei.webp`・`characters/animations/r_fei_idle.webp` など・`characters/cutins/r_fei.webp`
- デザイン：長身で脚が長い・口元の覆面・額当て・膝まである高い結い髪・長いマフラー
- 指示文（日本語）：「疾風の刺客のフェイ。長身で脚が長い・口元の覆面・額当て・膝まである高い結い髪・長いマフラー。風属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "wind assassin, tall with very long legs, cloth mask over the mouth, metal forehead plate with headband tails, knee-length high ponytail, two long scarves streaming, curved dagger, low stance, wind element theme, clear class identity, modest decorations, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, wind assassin, tall with very long legs, cloth mask over the mouth, metal forehead plate with headband tails, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### R ボルグ（雷槌の闘士）　`r_bolg`

- 職業：狂戦士　属性：雷
- ファイル：`characters/portraits/r_bolg.webp`・`characters/icons/r_bolg.webp`・`characters/sprites/r_bolg.webp`・`characters/animations/r_bolg_idle.webp` など・`characters/cutins/r_bolg.webp`
- デザイン：巨体・小さな頭・モヒカン・側頭の角・裸の上半身に雷の刺青
- 指示文（日本語）：「雷槌の闘士のボルグ。巨体・小さな頭・モヒカン・側頭の角・裸の上半身に雷の刺青。雷属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "thunder hammer brawler, huge muscular body with tiny head, lightning-bolt mohawk, small horns on the sides of the head, bare upper body with lightning tattoos, chain, drum arc on the back, giant war hammer, thunder element theme, clear class identity, modest decorations, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, thunder hammer brawler, huge muscular body with tiny head, lightning-bolt mohawk, small horns on the sides of the head, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SR アリア（星詠みの巫女）　`sr_aria`

- 職業：魔術師　属性：光
- ファイル：`characters/portraits/sr_aria.webp`・`characters/icons/sr_aria.webp`・`characters/sprites/sr_aria.webp`・`characters/animations/sr_aria_idle.webp` など・`characters/cutins/sr_aria.webp`
- デザイン：羽衣・長い髪の星飾り・袴・周回する小さな星
- 指示文（日本語）：「星詠みの巫女のアリア。羽衣・長い髪の星飾り・袴・周回する小さな星。光属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "star-reading shrine maiden, long silver hair with star ornaments, celestial hagoromo ribbon looping around her, halo, white top and navy hakama with stars, open constellation book, small orbiting stars, holy light element theme, distinctive outfit with unique motifs, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, star-reading shrine maiden, long silver hair with star ornaments, celestial hagoromo ribbon looping around her, halo, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SR ゲイル（翠竜騎士）　`sr_gale`

- 職業：竜騎士　属性：風
- ファイル：`characters/portraits/sr_gale.webp`・`characters/icons/sr_gale.webp`・`characters/sprites/sr_gale.webp`・`characters/animations/sr_gale_idle.webp` など・`characters/cutins/sr_gale.webp`
- デザイン：竜の頭を象った兜・鱗の鎧・肩の後ろを飛ぶ小さな飛竜
- 指示文（日本語）：「翠竜騎士のゲイル。竜の頭を象った兜・鱗の鎧・肩の後ろを飛ぶ小さな飛竜。風属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "emerald dragon knight, helmet shaped like a dragon head with snout visor and fins, green scale armor, small wyvern companion flying behind the shoulder, winged lance, wind element theme, distinctive outfit with unique motifs, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, emerald dragon knight, helmet shaped like a dragon head with snout visor and fins, green scale armor, small wyvern companion flying behind the shoulder, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SR ノクス（魔剣の継承者）　`sr_nox`

- 職業：魔剣士　属性：闇
- ファイル：`characters/portraits/sr_nox.webp`・`characters/icons/sr_nox.webp`・`characters/sprites/sr_nox.webp`・`characters/animations/sr_nox_idle.webp` など・`characters/cutins/sr_nox.webp`
- デザイン：片目を隠す前髪・魔に侵された右腕・鎖の巻かれたコート
- 指示文（日本語）：「魔剣の継承者のノクス。片目を隠す前髪・魔に侵された右腕・鎖の巻かれたコート。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "heir of the demon sword, dark purple hair covering one eye, right arm corrupted by void with purple claws and chains, chained black coat, black demon sword sealed with chains and paper talismans, an eye on the hilt, darkness element theme, distinctive outfit with unique motifs, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, heir of the demon sword, dark purple hair covering one eye, right arm corrupted by void with purple claws and chains, chained black coat, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SR リン（時詠みの術師）　`sr_rin`

- 職業：時空術師　属性：雷
- ファイル：`characters/portraits/sr_rin.webp`・`characters/icons/sr_rin.webp`・`characters/sprites/sr_rin.webp`・`characters/animations/sr_rin_idle.webp` など・`characters/cutins/sr_rin.webp`
- デザイン：小柄・白いおかっぱ・背負った巨大な時計の輪・砂時計の髪留め
- 指示文（日本語）：「時詠みの術師のリン。小柄・白いおかっぱ・背負った巨大な時計の輪・砂時計の髪留め。雷属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "small time-reading mage girl, white bob cut, lightning-shaped ahoge, hourglass hair clip, huge golden clock ring carried on the back, conductor pose holding a golden clock circle, thunder element theme, distinctive outfit with unique motifs, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, small time-reading mage girl, white bob cut, lightning-shaped ahoge, hourglass hair clip, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SR メル（花の召喚師）　`sr_mel`

- 職業：召喚師　属性：風
- ファイル：`characters/portraits/sr_mel.webp`・`characters/icons/sr_mel.webp`・`characters/sprites/sr_mel.webp`・`characters/animations/sr_mel_idle.webp` など・`characters/cutins/sr_mel.webp`
- デザイン：花を挿したお団子髪・花びらのスカート・足元を歩く芽の精霊
- 指示文（日本語）：「花の召喚師のメル。花を挿したお団子髪・花びらのスカート・足元を歩く芽の精霊。風属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "flower summoner girl, green hair in two buns decorated with flowers, petal skirt, flower-topped staff, cheerful pose, small walking sprout spirit at her feet, wind element theme, distinctive outfit with unique motifs, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, flower summoner girl, green hair in two buns decorated with flowers, petal skirt, flower-topped staff, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SR カイト（業火の拳士）　`sr_kaito`

- 職業：狂戦士　属性：炎
- ファイル：`characters/portraits/sr_kaito.webp`・`characters/icons/sr_kaito.webp`・`characters/sprites/sr_kaito.webp`・`characters/animations/sr_kaito_idle.webp` など・`characters/cutins/sr_kaito.webp`
- デザイン：炎の形の髪・長い鉢巻・はだけた道着・両拳の籠手
- 指示文（日本語）：「業火の拳士のカイト。炎の形の髪・長い鉢巻・はだけた道着・両拳の籠手。炎属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "hellfire martial artist, hair shaped like flames, long red headband tails, open karate gi showing chest, red gauntlets on both fists with flames, boxing stance, fire element theme, distinctive outfit with unique motifs, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, hellfire martial artist, hair shaped like flames, long red headband tails, open karate gi showing chest, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SSR ルシア（光翼の聖女）　`ssr_lucia`

- 職業：神格者　属性：光
- ファイル：`characters/portraits/ssr_lucia.webp`・`characters/icons/ssr_lucia.webp`・`characters/sprites/ssr_lucia.webp`・`characters/animations/ssr_lucia_idle.webp` など・`characters/cutins/ssr_lucia.webp`
- デザイン：白い大翼・光輪・ヴェール・宙に浮く長いドレス
- 指示文（日本語）：「光翼の聖女のルシア。白い大翼・光輪・ヴェール・宙に浮く長いドレス。光属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "saint of light wings, two large white feathered wings, halo, white veil, long floating white dress, hovering above the ground, ornate holy staff with a radiant crystal, holy light element theme, luxurious ornate design, strong aura, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, saint of light wings, two large white feathered wings, halo, white veil, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SSR ヴァルド（黒鉄の狂王）　`ssr_vald`

- 職業：狂戦士　属性：闇
- ファイル：`characters/portraits/ssr_vald.webp`・`characters/icons/ssr_vald.webp`・`characters/sprites/ssr_vald.webp`・`characters/animations/ssr_vald_idle.webp` など・`characters/cutins/ssr_vald.webp`
- デザイン：巨体の全身甲冑・棘の兜に王冠・裂けたマント・毛皮の肩掛け
- 指示文（日本語）：「黒鉄の狂王のヴァルド。巨体の全身甲冑・棘の兜に王冠・裂けたマント・毛皮の肩掛け。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "black iron mad king, huge full plate armor, spiked helmet with T-shaped visor and red glowing eyes, iron crown, spiked pauldron, fur mantle, torn red cape, giant crimson battle axe, darkness element theme, luxurious ornate design, strong aura, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, black iron mad king, huge full plate armor, spiked helmet with T-shaped visor and red glowing eyes, iron crown, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SSR シルフィ（風奏の弓姫）　`ssr_sylph`

- 職業：弓使い　属性：風
- ファイル：`characters/portraits/ssr_sylph.webp`・`characters/icons/ssr_sylph.webp`・`characters/sprites/ssr_sylph.webp`・`characters/animations/ssr_sylph_idle.webp` など・`characters/cutins/ssr_sylph.webp`
- デザイン：長い耳・葉の冠・風に舞う長い髪・葉を重ねたドレス・風の翼
- 指示文（日本語）：「風奏の弓姫のシルフィ。長い耳・葉の冠・風に舞う長い髪・葉を重ねたドレス・風の翼。風属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "wind-song elf archer princess, long pointed ears, leaf circlet, very long mint-green hair flowing in the wind, dress of layered leaves, translucent leaf-shaped wind wings, elegant white longbow, wind element theme, luxurious ornate design, strong aura, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, wind-song elf archer princess, long pointed ears, leaf circlet, very long mint-green hair flowing in the wind, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SSR イグニス（紅蓮の魔導師）　`ssr_ignis`

- 職業：魔術師　属性：炎
- ファイル：`characters/portraits/ssr_ignis.webp`・`characters/icons/ssr_ignis.webp`・`characters/sprites/ssr_ignis.webp`・`characters/animations/ssr_ignis_idle.webp` など・`characters/cutins/ssr_ignis.webp`
- デザイン：羊のように巻いた角・毛先が炎になる長髪・燃える裾のローブ
- 指示文（日本語）：「紅蓮の魔導師のイグニス。羊のように巻いた角・毛先が炎になる長髪・燃える裾のローブ。炎属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "crimson sorceress, curled ram horns, long red hair whose tips turn into flames, dark red robe with a burning hem, orbiting fireballs, chained grimoire with a padlock, fire element theme, luxurious ornate design, strong aura, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, crimson sorceress, curled ram horns, long red hair whose tips turn into flames, dark red robe with a burning hem, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### SSR グラキエス（氷竜騎士）　`ssr_glacies`

- 職業：竜騎士　属性：氷
- ファイル：`characters/portraits/ssr_glacies.webp`・`characters/icons/ssr_glacies.webp`・`characters/sprites/ssr_glacies.webp`・`characters/animations/ssr_glacies_idle.webp` など・`characters/cutins/ssr_glacies.webp`
- デザイン：氷の角の兜・氷晶の翼のマント・霜の鎧・凍てつく槍
- 指示文（日本語）：「氷竜騎士のグラキエス。氷の角の兜・氷晶の翼のマント・霜の鎧・凍てつく槍。氷属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "ice dragon knight, helmet with ice crystal horns, crystal wing-shaped cape, frost armor, long frozen spear with a purple crystal tip, ice element theme, luxurious ornate design, strong aura, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, ice dragon knight, helmet with ice crystal horns, crystal wing-shaped cape, frost armor, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### UR クロノア（時空の魔女）　`ur_chronoa`

- 職業：時空術師　属性：闇
- ファイル：`characters/portraits/ur_chronoa.webp`・`characters/icons/ur_chronoa.webp`・`characters/sprites/ur_chronoa.webp`・`characters/animations/ur_chronoa_idle.webp` など・`characters/cutins/ur_chronoa.webp`
- デザイン：時計を抱いた巨大な三角帽子・縦ロール・宙に浮く歯車
- 指示文（日本語）：「時空の魔女のクロノア。時計を抱いた巨大な三角帽子・縦ロール・宙に浮く歯車。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "witch of space-time, giant pointed hat with a clock face and an hourglass at the tip, drill-curl twin tails, floating brass gears, roman-numeral arc behind her, long black and gold dress, hovering, darkness element theme, legendary, floating ornaments, dramatic, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, witch of space-time, giant pointed hat with a clock face and an hourglass at the tip, drill-curl twin tails, floating brass gears, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### UR ライゼル（雷帝）　`ur_raizel`

- 職業：神格者　属性：雷
- ファイル：`characters/portraits/ur_raizel.webp`・`characters/icons/ur_raizel.webp`・`characters/sprites/ur_raizel.webp`・`characters/animations/ur_raizel_idle.webp` など・`characters/cutins/ur_raizel.webp`
- デザイン：雲に乗り、背に雷太鼓の大輪・稲妻の冠・逆立つ長い髪
- 指示文（日本語）：「雷帝のライゼル。雲に乗り、背に雷太鼓の大輪・稲妻の冠・逆立つ長い髪。雷属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "thunder emperor, standing on a cloud, a ring of eight taiko drums with tomoe marks behind him, lightning crown, long spiky golden hair, regal navy robe, golden trident spear, thunder element theme, legendary, floating ornaments, dramatic, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, thunder emperor, standing on a cloud, a ring of eight taiko drums with tomoe marks behind him, lightning crown, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### UR ノワール（冥界の死霊王）　`ur_noir`

- 職業：死霊術師　属性：闇
- ファイル：`characters/portraits/ur_noir.webp`・`characters/icons/ur_noir.webp`・`characters/sprites/ur_noir.webp`・`characters/animations/ur_noir_idle.webp` など・`characters/cutins/ur_noir.webp`
- デザイン：骨の冠・顔の半分を覆う骨の仮面・骸骨の手・浮遊する裂けた法衣・鬼火の髑髏
- 指示文（日本語）：「冥界の死霊王のノワール。骨の冠・顔の半分を覆う骨の仮面・骸骨の手・浮遊する裂けた法衣・鬼火の髑髏。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "lich king of the underworld, no legs, bone crown, skull jaw mask over half the face, exposed rib cage, skeletal hands, tattered black robe dissolving into mist, orbiting ghost skulls with green fire, huge scythe, darkness element theme, legendary, floating ornaments, dramatic, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, lich king of the underworld, no legs, bone crown, skull jaw mask over half the face, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### LR セラフィナ（熾天使）　`lr_seraphina`

- 職業：神格者　属性：光
- ファイル：`characters/portraits/lr_seraphina.webp`・`characters/icons/lr_seraphina.webp`・`characters/sprites/lr_seraphina.webp`・`characters/animations/lr_seraphina_idle.webp` など・`characters/cutins/lr_seraphina.webp`
- デザイン：太陽を宿す六枚の翼・回転する二重の光輪・光の帯に変わる長い衣
- 指示文（日本語）：「熾天使のセラフィナ。太陽を宿す六枚の翼・回転する二重の光輪・光の帯に変わる長い衣。光属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "seraph, six large feathered wings each holding a small sun, rotating double golden halo, long dress turning into ribbons of light, hovering, radiant holy longsword, holy light element theme, mythic being with a different body structure (wings/horns/extra limbs), full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, seraph, six large feathered wings each holding a small sun, rotating double golden halo, long dress turning into ribbons of light, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### LR アビス（深淵の魔剣士）　`lr_abyss`

- 職業：魔剣士　属性：闇
- ファイル：`characters/portraits/lr_abyss.webp`・`characters/icons/lr_abyss.webp`・`characters/sprites/lr_abyss.webp`・`characters/animations/lr_abyss_idle.webp` など・`characters/cutins/lr_abyss.webp`
- デザイン：巨大な角・悪魔の翼・尾・背中から生える第三の腕と影の刃
- 指示文（日本語）：「深淵の魔剣士のアビス。巨大な角・悪魔の翼・尾・背中から生える第三の腕と影の刃。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "abyssal demon swordsman, huge curved horns, large bat-like demon wings, demon tail, a third arm growing from the back holding a shadow blade, dark armor with red lines, jagged crimson demon sword, darkness element theme, mythic being with a different body structure (wings/horns/extra limbs), full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, abyssal demon swordsman, huge curved horns, large bat-like demon wings, demon tail, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### MR ゼノヴァ（星界の覇王）　`mr_zenova`

- 職業：原初神　属性：光
- ファイル：`characters/portraits/mr_zenova.webp`・`characters/icons/mr_zenova.webp`・`characters/sprites/mr_zenova.webp`・`characters/animations/mr_zenova_idle.webp` など・`characters/cutins/mr_zenova.webp`
- デザイン：星空を内に抱く体・星座の翼・星の冠・浮かぶ三つの魔法陣（複数の武器）・星雲の下半身
- 指示文（日本語）：「星界の覇王のゼノヴァ。星空を内に抱く体・星座の翼・星の冠・浮かぶ三つの魔法陣（複数の武器）・星雲の下半身。光属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "overlord of the star realm, non-human cosmic being, body made of a dark starfield with constellations, glowing cyan eyes and a third-eye star, constellation wings, floating star crown, lower body becomes a nebula, three floating magic circles as weapons, holy light element theme, otherworldly floating body, multiple weapons, special wings, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, overlord of the star realm, non-human cosmic being, body made of a dark starfield with constellations, glowing cyan eyes and a third-eye star, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### GR アルカディア（創世神）　`gr_arcadia`

- 職業：創世神　属性：光
- ファイル：`characters/portraits/gr_arcadia.webp`・`characters/icons/gr_arcadia.webp`・`characters/sprites/gr_arcadia.webp`・`characters/animations/gr_arcadia_idle.webp` など・`characters/cutins/gr_arcadia.webp`
- デザイン：巨大な神紋の光輪・光の刃の六枚翼・床に広がる神域・どこまでも伸びる髪と衣
- 指示文（日本語）：「創世神のアルカディア。巨大な神紋の光輪・光の刃の六枚翼・床に広がる神域・どこまでも伸びる髪と衣。光属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "creator goddess, gigantic halo of divine glyphs behind her, six wings made of light blades, a divine domain circle spreading on the floor with a pillar of light, extremely long flowing hair and robes, closed eyes, gem on the forehead, glyph ribbons, holy light element theme, cosmic-scale divine being, gigantic halo and divine domain, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, creator goddess, gigantic halo of divine glyphs behind her, six wings made of light blades, a divine domain circle spreading on the floor with a pillar of light, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

### EX ヴォイド・ゼロ（終焉の虚神）　`ex_voidzero`

- 職業：原初神　属性：闇
- ファイル：`characters/portraits/ex_voidzero.webp`・`characters/icons/ex_voidzero.webp`・`characters/sprites/ex_voidzero.webp`・`characters/animations/ex_voidzero_idle.webp` など・`characters/cutins/ex_voidzero.webp`
- デザイン：人の形をなぞる骨白の殻片と、その隙間の虚無
- 指示文（日本語）：「終焉の虚神のヴォイド・ゼロ。人の形をなぞる骨白の殻片と、その隙間の虚無。闇属性の雰囲気。全身、正面やや斜め、立ちポーズ。高品質なアニメ調のゲームイラスト、くっきりした線、セル塗り＋柔らかい陰影、高級感のある黒・紺・金・紫の配色、背景透過」
- Prompt (EN): "god of the end, not human: a hollow outline of a body made of bone-white shell fragments with pure void between them, single red eye, broken black halo pieces, crimson void sigils, unsettling asymmetric silhouette, darkness element theme, unique conceptual entity, unsettling and singular, not just rainbow or red, full body, three-quarter view, standing pose, high-quality anime-style game illustration, clean line art, cel shading with soft gradients, premium dark fantasy palette (black, navy, gold, purple accents), transparent background"
- 戦闘用 (EN): "chibi game sprite, 2.5 heads tall, god of the end, not human: a hollow outline of a body made of bone-white shell fragments with pure void between them, single red eye, broken black halo pieces, facing right, feet at bottom center, transparent background, clean outline, readable at small size"

## 3. 武器（81種）

武器種ごとに 9 段階（N〜EX）。**白黒にしても形で見分けられる**ことを最優先にしてください（色違いで済ませない）。

| ID | 名前 | レア | 形のデザイン | 指示文 |
|---|---|---|---|---|
| `w_sword_0` | 錆びた剣 | N | 刃こぼれ・錆 | 剣「錆びた剣」のアイコン（N・素朴）。刃こぼれ・錆。斜め配置、背景透過 / "N rarity fantasy sword game icon, unique silhouette, diagonal, transparent background" |
| `w_sword_1` | 鋼のロングソード | R | 樋・下向きの鍔・八角の柄頭 | 剣「鋼のロングソード」のアイコン（R・実用的）。樋・下向きの鍔・八角の柄頭。斜め配置、背景透過 / "R rarity fantasy sword game icon, unique silhouette, diagonal, transparent background" |
| `w_sword_2` | 騎士団の長剣 | SR | 幅広の刃・盾の紋章・房飾り | 剣「騎士団の長剣」のアイコン（SR・装飾付き）。幅広の刃・盾の紋章・房飾り。斜め配置、背景透過 / "SR rarity fantasy sword game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_sword_3` | 星鋼剣ステラ | SSR | 星形の透かし・星の鍔 | 剣「星鋼剣ステラ」のアイコン（SSR・豪華）。星形の透かし・星の鍔。斜め配置、背景透過 / "SSR rarity fantasy sword game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_sword_4` | 煌焔剣フランベル | UR | 波打つ刃・炎の鍔・溶けた亀裂 | 剣「煌焔剣フランベル」のアイコン（UR・伝説級）。波打つ刃・炎の鍔・溶けた亀裂。斜め配置、背景透過 / "UR rarity fantasy sword game icon, fire theme, unique silhouette, diagonal, transparent background" |
| `w_sword_5` | 天魔剣ディアボロス | LR | 棘の刃・目玉の鍔・蝙蝠翼 | 剣「天魔剣ディアボロス」のアイコン（LR・神話級）。棘の刃・目玉の鍔・蝙蝠翼。斜め配置、背景透過 / "LR rarity fantasy sword game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_sword_6` | 星界剣オリオンブレード | MR | 分離して浮遊する刃・三つ星 | 剣「星界剣オリオンブレード」のアイコン（MR・異界の存在感）。分離して浮遊する刃・三つ星。斜め配置、背景透過 / "MR rarity fantasy sword game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_sword_7` | 創世剣ジェネシス | GR | 翼の鍔・光輪・光の芯 | 剣「創世剣ジェネシス」のアイコン（GR・神域の輝き）。翼の鍔・光輪・光の芯。斜め配置、背景透過 / "GR rarity fantasy sword game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_sword_8` | 終焉剣ラグナ・ゼロ | EX | 次元の裂け目の刃・欠けた破片 | 剣「終焉剣ラグナ・ゼロ」のアイコン（EX・唯一無二の異質さ）。次元の裂け目の刃・欠けた破片。斜め配置、背景透過 / "EX rarity fantasy sword game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_greatsword_0` | 木こりの大剣 | N | 四角い先端の鉈 | 大剣「木こりの大剣」のアイコン（N・素朴）。四角い先端の鉈。斜め配置、背景透過 / "N rarity fantasy greatsword game icon, unique silhouette, diagonal, transparent background" |
| `w_greatsword_1` | 鉄塊の大剣 | R | 極厚の鉄板・鋲 | 大剣「鉄塊の大剣」のアイコン（R・実用的）。極厚の鉄板・鋲。斜め配置、背景透過 / "R rarity fantasy greatsword game icon, unique silhouette, diagonal, transparent background" |
| `w_greatsword_2` | 戦士の両手剣 | SR | ツヴァイヘンダー（返し付き） | 大剣「戦士の両手剣」のアイコン（SR・装飾付き）。ツヴァイヘンダー（返し付き）。斜め配置、背景透過 / "SR rarity fantasy greatsword game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_greatsword_3` | 巨人殺しの大剣 | SSR | 鋸状の背・刻み | 大剣「巨人殺しの大剣」のアイコン（SSR・豪華）。鋸状の背・刻み。斜め配置、背景透過 / "SSR rarity fantasy greatsword game icon, wind theme, unique silhouette, diagonal, transparent background" |
| `w_greatsword_4` | 紅蓮大剣ヴォルカニカ | UR | 黒曜石と溶岩の亀裂 | 大剣「紅蓮大剣ヴォルカニカ」のアイコン（UR・伝説級）。黒曜石と溶岩の亀裂。斜め配置、背景透過 / "UR rarity fantasy greatsword game icon, fire theme, unique silhouette, diagonal, transparent background" |
| `w_greatsword_5` | 覇王剣カイザーエッジ | LR | 王冠の鍔・紋章・金象嵌・赤布 | 大剣「覇王剣カイザーエッジ」のアイコン（LR・神話級）。王冠の鍔・紋章・金象嵌・赤布。斜め配置、背景透過 / "LR rarity fantasy greatsword game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_greatsword_6` | 星砕きの大剣 | MR | 星核を宿した隕鉄・周回する岩片 | 大剣「星砕きの大剣」のアイコン（MR・異界の存在感）。星核を宿した隕鉄・周回する岩片。斜め配置、背景透過 / "MR rarity fantasy greatsword game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_greatsword_7` | 原初大剣アルケー | GR | 多面結晶のモノリス・浮遊ルーン環 | 大剣「原初大剣アルケー」のアイコン（GR・神域の輝き）。多面結晶のモノリス・浮遊ルーン環。斜め配置、背景透過 / "GR rarity fantasy greatsword game icon, ice theme, unique silhouette, diagonal, transparent background" |
| `w_greatsword_8` | 虚無大剣ニヒル | EX | 中身の無い刃枠・内側に星空 | 大剣「虚無大剣ニヒル」のアイコン（EX・唯一無二の異質さ）。中身の無い刃枠・内側に星空。斜め配置、背景透過 / "EX rarity fantasy greatsword game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_dagger_0` | 果物ナイフ | N | 片刃・木の柄と鋲 | 短剣「果物ナイフ」のアイコン（N・素朴）。片刃・木の柄と鋲。斜め配置、背景透過 / "N rarity fantasy dagger game icon, unique silhouette, diagonal, transparent background" |
| `w_dagger_1` | 鋼の短剣 | R | 両刃・十字鍔 | 短剣「鋼の短剣」のアイコン（R・実用的）。両刃・十字鍔。斜め配置、背景透過 / "R rarity fantasy dagger game icon, unique silhouette, diagonal, transparent background" |
| `w_dagger_2` | 暗殺者の刃 | SR | カランビット（指輪付きの鉤爪刃） | 短剣「暗殺者の刃」のアイコン（SR・装飾付き）。カランビット（指輪付きの鉤爪刃）。斜め配置、背景透過 / "SR rarity fantasy dagger game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_dagger_3` | 月影の短剣 | SSR | 三日月の刃 | 短剣「月影の短剣」のアイコン（SSR・豪華）。三日月の刃。斜め配置、背景透過 / "SSR rarity fantasy dagger game icon, ice theme, unique silhouette, diagonal, transparent background" |
| `w_dagger_4` | 雷閃短刀イカヅチ | UR | 稲妻形の刃・苦無の輪 | 短剣「雷閃短刀イカヅチ」のアイコン（UR・伝説級）。稲妻形の刃・苦無の輪。斜め配置、背景透過 / "UR rarity fantasy dagger game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_dagger_5` | 死神の双刃 | LR | 交差する2本の刃と鎖 | 短剣「死神の双刃」のアイコン（LR・神話級）。交差する2本の刃と鎖。斜め配置、背景透過 / "LR rarity fantasy dagger game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_dagger_6` | 星喰らいの短剣 | MR | 三本の爪刃・黒い星核 | 短剣「星喰らいの短剣」のアイコン（MR・異界の存在感）。三本の爪刃・黒い星核。斜め配置、背景透過 / "MR rarity fantasy dagger game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_dagger_7` | 創世の針 | GR | 極細の長針・光輪の柄 | 短剣「創世の針」のアイコン（GR・神域の輝き）。極細の長針・光輪の柄。斜め配置、背景透過 / "GR rarity fantasy dagger game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_dagger_8` | 終焉刃ゼロ・エッジ | EX | ずれた2枚の破片・浮く柄 | 短剣「終焉刃ゼロ・エッジ」のアイコン（EX・唯一無二の異質さ）。ずれた2枚の破片・浮く柄。斜め配置、背景透過 / "EX rarity fantasy dagger game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_spear_0` | 木の槍 | N | 削った穂先と紐 | 槍「木の槍」のアイコン（N・素朴）。削った穂先と紐。斜め配置、背景透過 / "N rarity fantasy spear game icon, unique silhouette, diagonal, transparent background" |
| `w_spear_1` | 鋼の槍 | R | 木葉形の穂 | 槍「鋼の槍」のアイコン（R・実用的）。木葉形の穂。斜め配置、背景透過 / "R rarity fantasy spear game icon, unique silhouette, diagonal, transparent background" |
| `w_spear_2` | 竜騎兵の槍 | SR | 円錐のランスと円盤の鍔 | 槍「竜騎兵の槍」のアイコン（SR・装飾付き）。円錐のランスと円盤の鍔。斜め配置、背景透過 / "SR rarity fantasy spear game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_spear_3` | 疾風槍ゲイル | SSR | 翼の穂先と羽根 | 槍「疾風槍ゲイル」のアイコン（SSR・豪華）。翼の穂先と羽根。斜め配置、背景透過 / "SSR rarity fantasy spear game icon, wind theme, unique silhouette, diagonal, transparent background" |
| `w_spear_4` | 雷霆槍ケラウノス | UR | 稲妻の三叉 | 槍「雷霆槍ケラウノス」のアイコン（UR・伝説級）。稲妻の三叉。斜め配置、背景透過 / "UR rarity fantasy spear game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_spear_5` | 竜王槍ドラグーン | LR | 竜頭が咥える穂・鱗の柄 | 槍「竜王槍ドラグーン」のアイコン（LR・神話級）。竜頭が咥える穂・鱗の柄。斜め配置、背景透過 / "LR rarity fantasy spear game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_spear_6` | 天穿の神槍 | MR | 螺旋のドリル穂先 | 槍「天穿の神槍」のアイコン（MR・異界の存在感）。螺旋のドリル穂先。斜め配置、背景透過 / "MR rarity fantasy spear game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_spear_7` | 創世槍アクシス | GR | 十字の四枚刃・浮遊する光環 | 槍「創世槍アクシス」のアイコン（GR・神域の輝き）。十字の四枚刃・浮遊する光環。斜め配置、背景透過 / "GR rarity fantasy spear game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_spear_8` | 終焉槍ヴォイドランス | EX | 虚無の触手と複数の刃・鎖 | 槍「終焉槍ヴォイドランス」のアイコン（EX・唯一無二の異質さ）。虚無の触手と複数の刃・鎖。斜め配置、背景透過 / "EX rarity fantasy spear game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_bow_0` | 狩人の弓 | N | 素朴な丸木弓 | 弓「狩人の弓」のアイコン（N・素朴）。素朴な丸木弓。斜め配置、背景透過 / "N rarity fantasy bow game icon, unique silhouette, diagonal, transparent background" |
| `w_bow_1` | 鋼の弓 | R | 角ばった鋼の反り弓 | 弓「鋼の弓」のアイコン（R・実用的）。角ばった鋼の反り弓。斜め配置、背景透過 / "R rarity fantasy bow game icon, unique silhouette, diagonal, transparent background" |
| `w_bow_2` | 森の長弓 | SR | 長い弓身に蔓と葉 | 弓「森の長弓」のアイコン（SR・装飾付き）。長い弓身に蔓と葉。斜め配置、背景透過 / "SR rarity fantasy bow game icon, wind theme, unique silhouette, diagonal, transparent background" |
| `w_bow_3` | 風詠みの弓 | SSR | 羽根の弓身 | 弓「風詠みの弓」のアイコン（SSR・豪華）。羽根の弓身。斜め配置、背景透過 / "SSR rarity fantasy bow game icon, wind theme, unique silhouette, diagonal, transparent background" |
| `w_bow_4` | 天翔弓アルテミア | UR | 鳥翼の反り弓・三日月の飾り | 弓「天翔弓アルテミア」のアイコン（UR・伝説級）。鳥翼の反り弓・三日月の飾り。斜め配置、背景透過 / "UR rarity fantasy bow game icon, wind theme, unique silhouette, diagonal, transparent background" |
| `w_bow_5` | 月神弓セレーネ | LR | 弓全体が三日月・月の円盤 | 弓「月神弓セレーネ」のアイコン（LR・神話級）。弓全体が三日月・月の円盤。斜め配置、背景透過 / "LR rarity fantasy bow game icon, ice theme, unique silhouette, diagonal, transparent background" |
| `w_bow_6` | 星界弓アストラ | MR | 光の線と星で描かれた弓 | 弓「星界弓アストラ」のアイコン（MR・異界の存在感）。光の線と星で描かれた弓。斜め配置、背景透過 / "MR rarity fantasy bow game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_bow_7` | 創世弓オーロラ | GR | オーロラの帯・光輪・小翼 | 弓「創世弓オーロラ」のアイコン（GR・神域の輝き）。オーロラの帯・光輪・小翼。斜め配置、背景透過 / "GR rarity fantasy bow game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_bow_8` | 終焉弓エンドレイン | EX | 四枚の弓腕（X字）・虚無の目・鎖 | 弓「終焉弓エンドレイン」のアイコン（EX・唯一無二の異質さ）。四枚の弓腕（X字）・虚無の目・鎖。斜め配置、背景透過 / "EX rarity fantasy bow game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_staff_0` | 木の杖 | N | 節くれた枝と若葉 | 杖「木の杖」のアイコン（N・素朴）。節くれた枝と若葉。斜め配置、背景透過 / "N rarity fantasy staff game icon, unique silhouette, diagonal, transparent background" |
| `w_staff_1` | 魔術師の杖 | R | 三本爪で宝玉を掴む | 杖「魔術師の杖」のアイコン（R・実用的）。三本爪で宝玉を掴む。斜め配置、背景透過 / "R rarity fantasy staff game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_staff_2` | 賢者の杖 | SR | 鉤状の頭と遊環 | 杖「賢者の杖」のアイコン（SR・装飾付き）。鉤状の頭と遊環。斜め配置、背景透過 / "SR rarity fantasy staff game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_staff_3` | 星屑の杖 | SSR | 星形の頭と星屑の環 | 杖「星屑の杖」のアイコン（SSR・豪華）。星形の頭と星屑の環。斜め配置、背景透過 / "SSR rarity fantasy staff game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_staff_4` | 紅蓮杖フレイヤ | UR | 炎の形の結晶と金属の渦 | 杖「紅蓮杖フレイヤ」のアイコン（UR・伝説級）。炎の形の結晶と金属の渦。斜め配置、背景透過 / "UR rarity fantasy staff game icon, fire theme, unique silhouette, diagonal, transparent background" |
| `w_staff_5` | 天魔杖ルシフェル | LR | 白と黒の片翼・闇の宝玉 | 杖「天魔杖ルシフェル」のアイコン（LR・神話級）。白と黒の片翼・闇の宝玉。斜め配置、背景透過 / "LR rarity fantasy staff game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_staff_6` | 星界杖コスモス | MR | 惑星が周回する天球儀 | 杖「星界杖コスモス」のアイコン（MR・異界の存在感）。惑星が周回する天球儀。斜め配置、背景透過 / "MR rarity fantasy staff game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_staff_7` | 創世杖アルファ | GR | 巨大な光輪と浮遊結晶 | 杖「創世杖アルファ」のアイコン（GR・神域の輝き）。巨大な光輪と浮遊結晶。斜め配置、背景透過 / "GR rarity fantasy staff game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_staff_8` | 終焉杖オメガ | EX | Ω の頭にブラックホールと降着円盤・砕けた柄 | 杖「終焉杖オメガ」のアイコン（EX・唯一無二の異質さ）。Ω の頭にブラックホールと降着円盤・砕けた柄。斜め配置、背景透過 / "EX rarity fantasy staff game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_tome_0` | 古い手帳 | N | くたびれた小冊子と留め紐 | 魔導書「古い手帳」のアイコン（N・素朴）。くたびれた小冊子と留め紐。斜め配置、背景透過 / "N rarity fantasy tome game icon, unique silhouette, diagonal, transparent background" |
| `w_tome_1` | 入門魔導書 | R | 金属の角と五芒星 | 魔導書「入門魔導書」のアイコン（R・実用的）。金属の角と五芒星。斜め配置、背景透過 / "R rarity fantasy tome game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_tome_2` | 賢者の魔導書 | SR | 分厚い装丁と浮遊する頁 | 魔導書「賢者の魔導書」のアイコン（SR・装飾付き）。分厚い装丁と浮遊する頁。斜め配置、背景透過 / "SR rarity fantasy tome game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_tome_3` | 星詠みの書 | SSR | 開いた星図 | 魔導書「星詠みの書」のアイコン（SSR・豪華）。開いた星図。斜め配置、背景透過 / "SSR rarity fantasy tome game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_tome_4` | 禁呪書グリモワール | UR | 鎖で封印・表紙の目 | 魔導書「禁呪書グリモワール」のアイコン（UR・伝説級）。鎖で封印・表紙の目。斜め配置、背景透過 / "UR rarity fantasy tome game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_tome_5` | 天啓の聖典 | LR | 開いた頁から光・表紙に翼 | 魔導書「天啓の聖典」のアイコン（LR・神話級）。開いた頁から光・表紙に翼。斜め配置、背景透過 / "LR rarity fantasy tome game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_tome_6` | 星界の写本 | MR | 本の周囲を頁が環状に浮遊 | 魔導書「星界の写本」のアイコン（MR・異界の存在感）。本の周囲を頁が環状に浮遊。斜め配置、背景透過 / "MR rarity fantasy tome game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_tome_7` | 創世記 | GR | 頁の中に渦巻く銀河 | 魔導書「創世記」のアイコン（GR・神域の輝き）。頁の中に渦巻く銀河。斜め配置、背景透過 / "GR rarity fantasy tome game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_tome_8` | 終焉の黙示録 | EX | 無数の目・破れた頁・棘 | 魔導書「終焉の黙示録」のアイコン（EX・唯一無二の異質さ）。無数の目・破れた頁・棘。斜め配置、背景透過 / "EX rarity fantasy tome game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_scythe_0` | 草刈り鎌 | N | 小さな手鎌 | 鎌「草刈り鎌」のアイコン（N・素朴）。小さな手鎌。斜め配置、背景透過 / "N rarity fantasy scythe game icon, unique silhouette, diagonal, transparent background" |
| `w_scythe_1` | 鋼の鎌 | R | 標準の戦鎌 | 鎌「鋼の鎌」のアイコン（R・実用的）。標準の戦鎌。斜め配置、背景透過 / "R rarity fantasy scythe game icon, unique silhouette, diagonal, transparent background" |
| `w_scythe_2` | 墓守の大鎌 | SR | 吊り下げたランタン | 鎌「墓守の大鎌」のアイコン（SR・装飾付き）。吊り下げたランタン。斜め配置、背景透過 / "SR rarity fantasy scythe game icon, thunder theme, unique silhouette, diagonal, transparent background" |
| `w_scythe_3` | 月蝕の大鎌 | SSR | 三日月の刃と黒い月 | 鎌「月蝕の大鎌」のアイコン（SSR・豪華）。三日月の刃と黒い月。斜め配置、背景透過 / "SSR rarity fantasy scythe game icon, ice theme, unique silhouette, diagonal, transparent background" |
| `w_scythe_4` | 冥府鎌タナトス | UR | 骨の柄と髑髏の継ぎ目 | 鎌「冥府鎌タナトス」のアイコン（UR・伝説級）。骨の柄と髑髏の継ぎ目。斜め配置、背景透過 / "UR rarity fantasy scythe game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_scythe_5` | 魂狩りの大鎌 | LR | 両刃・魂の鬼火 | 鎌「魂狩りの大鎌」のアイコン（LR・神話級）。両刃・魂の鬼火。斜め配置、背景透過 / "LR rarity fantasy scythe game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_scythe_6` | 星喰いの大鎌 | MR | 結晶の刃と虚ろな星核 | 鎌「星喰いの大鎌」のアイコン（MR・異界の存在感）。結晶の刃と虚ろな星核。斜め配置、背景透過 / "MR rarity fantasy scythe game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_scythe_7` | 創世鎌エデン | GR | 蔦が絡む白い刃と花 | 鎌「創世鎌エデン」のアイコン（GR・神域の輝き）。蔦が絡む白い刃と花。斜め配置、背景透過 / "GR rarity fantasy scythe game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_scythe_8` | 終焉鎌ネクロ・ゼロ | EX | 柄の欠片を三枚の三日月刃が周回 | 鎌「終焉鎌ネクロ・ゼロ」のアイコン（EX・唯一無二の異質さ）。柄の欠片を三枚の三日月刃が周回。斜め配置、背景透過 / "EX rarity fantasy scythe game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_circle_0` | 落書きの魔法陣 | N | 歪んだチョーク線 | 魔法陣「落書きの魔法陣」のアイコン（N・素朴）。歪んだチョーク線。斜め配置、背景透過 / "N rarity fantasy circle game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_circle_1` | 基礎魔法陣 | R | 円と三角 | 魔法陣「基礎魔法陣」のアイコン（R・実用的）。円と三角。斜め配置、背景透過 / "R rarity fantasy circle game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_circle_2` | 五芒魔法陣 | SR | 五芒星と文字の輪 | 魔法陣「五芒魔法陣」のアイコン（SR・装飾付き）。五芒星と文字の輪。斜め配置、背景透過 / "SR rarity fantasy circle game icon, darkness theme, unique silhouette, diagonal, transparent background" |
| `w_circle_3` | 星辰魔法陣 | SSR | 星座の点と線 | 魔法陣「星辰魔法陣」のアイコン（SSR・豪華）。星座の点と線。斜め配置、背景透過 / "SSR rarity fantasy circle game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_circle_4` | 天球魔法陣 | UR | 立体的な天球儀 | 魔法陣「天球魔法陣」のアイコン（UR・伝説級）。立体的な天球儀。斜め配置、背景透過 / "UR rarity fantasy circle game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_circle_5` | 神聖魔法陣セフィラ | LR | 生命の樹（10の球と経路） | 魔法陣「神聖魔法陣セフィラ」のアイコン（LR・神話級）。生命の樹（10の球と経路）。斜め配置、背景透過 / "LR rarity fantasy circle game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_circle_6` | 星界魔法陣コスモグラフ | MR | 多重の輪と惑星（チャクラム状） | 魔法陣「星界魔法陣コスモグラフ」のアイコン（MR・異界の存在感）。多重の輪と惑星（チャクラム状）。斜め配置、背景透過 / "MR rarity fantasy circle game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_circle_7` | 創世魔法陣アルケミア | GR | 六芒星と重層の幾何・浮遊結晶 | 魔法陣「創世魔法陣アルケミア」のアイコン（GR・神域の輝き）。六芒星と重層の幾何・浮遊結晶。斜め配置、背景透過 / "GR rarity fantasy circle game icon, holy light theme, unique silhouette, diagonal, transparent background" |
| `w_circle_8` | 終焉魔法陣ゼロ・サークル | EX | 砕けた円環と虚無の中心 | 魔法陣「終焉魔法陣ゼロ・サークル」のアイコン（EX・唯一無二の異質さ）。砕けた円環と虚無の中心。斜め配置、背景透過 / "EX rarity fantasy circle game icon, darkness theme, unique silhouette, diagonal, transparent background" |

## 4. 防具・装飾（45種）

| ID | 部位 | 名前 | レア | 形のデザイン |
|---|---|---|---|---|
| `a_head_0` | 頭 | 布の頭巾 | N | 布の頭巾 |
| `a_head_1` | 頭 | 革の兜 | R | 耳当て付き |
| `a_head_2` | 頭 | 騎士の兜 | SR | 面頬のスリット・羽飾り |
| `a_head_3` | 頭 | 星詠みの冠 | SSR | 細い額冠と大きな星 |
| `a_head_4` | 頭 | 焔竜の兜 | UR | 竜の角と炎のたてがみ |
| `a_head_5` | 頭 | 覇王の冠 | LR | アーチ付きの大冠・宝石・十字 |
| `a_head_6` | 頭 | 星界の宝冠 | MR | 宙に浮く宝石と軌道のティアラ |
| `a_head_7` | 頭 | 創世の神冠 | GR | 光輪と翼の冠 |
| `a_head_8` | 頭 | 終焉の冠 | EX | 砕けて浮遊する黒い棘冠 |
| `a_body_0` | 胴 | 布の服 | N | 素朴なチュニックと紐 |
| `a_body_1` | 胴 | 革の鎧 | R | ベストと交差ベルト |
| `a_body_2` | 胴 | 騎士の鎧 | SR | 胸当てと大きな肩当て |
| `a_body_3` | 胴 | 聖銀の鎧 | SSR | 十字の紋章と白いマント |
| `a_body_4` | 胴 | 竜鱗の鎧 | UR | 鱗と背の棘 |
| `a_body_5` | 胴 | 天魔の鎧 | LR | 白と黒の半身・片翼ずつ |
| `a_body_6` | 胴 | 星界の神衣 | MR | 星をまとう長衣 |
| `a_body_7` | 胴 | 創世の羽衣 | GR | 宙をたゆたう天衣と羽 |
| `a_body_8` | 胴 | 終焉の黒衣 | EX | 裂けた裾と赤い呪紋 |
| `a_hands_0` | 腕 | 布の手袋 | N | 縫い目と折り返しの袖口 |
| `a_hands_1` | 腕 | 革の小手 | R | 二本の締め革 |
| `a_hands_2` | 腕 | 騎士の籠手 | SR | 板金と指の関節 |
| `a_hands_3` | 腕 | 疾風の籠手 | SSR | 風切り羽と流線 |
| `a_hands_4` | 腕 | 雷神の籠手 | UR | 握り拳から立ち上る稲妻・前腕の銅コイル |
| `a_hands_5` | 腕 | 覇王の籠手 | LR | 金の装甲と鉤爪 |
| `a_hands_6` | 腕 | 星界の籠手 | MR | 浮遊する二重の環 |
| `a_hands_7` | 腕 | 創世の御手 | GR | 光で形作られた手と光輪 |
| `a_hands_8` | 腕 | 終焉の手甲 | EX | 悪魔の鉤爪 |
| `a_feet_0` | 足 | 布の靴 | N | 低い布靴と紐 |
| `a_feet_1` | 足 | 革のブーツ | R | 折り返しの履き口と金具のベルト |
| `a_feet_2` | 足 | 騎士の脚甲 | SR | 膝当てと板金 |
| `a_feet_3` | 足 | 疾風のブーツ | SSR | 踵の羽と風の流線 |
| `a_feet_4` | 足 | 天馬の靴 | UR | 大きな白い翼 |
| `a_feet_5` | 足 | 覇王の脚甲 | LR | 金の装甲と爪先 |
| `a_feet_6` | 足 | 星界の靴 | MR | 星屑の尾を引く |
| `a_feet_7` | 足 | 創世の翼靴 | GR | 宙に浮く脚甲・前後二対の翼・足元の光輪 |
| `a_feet_8` | 足 | 終焉の足音 | EX | 虚無の足跡を残す黒い靴 |
| `a_acc_0` | 装飾 | 銅の指輪 | N | 飾りのない銅の輪 |
| `a_acc_1` | 装飾 | 銀の指輪 | R | 小さな青い宝石の台座 |
| `a_acc_2` | 装飾 | 魔石の首飾り | SR | 魔石の首飾り |
| `a_acc_3` | 装飾 | 星の護符 | SSR | 星の護符 |
| `a_acc_4` | 装飾 | 竜の宝珠 | UR | 竜の爪が掴む宝珠 |
| `a_acc_5` | 装飾 | 熾天の指輪 | LR | 六枚の小翼 |
| `a_acc_6` | 装飾 | 星界の宝玉 | MR | 銀河を閉じ込めた球 |
| `a_acc_7` | 装飾 | 創世の聖印 | GR | 六芒の聖紋 |
| `a_acc_8` | 装飾 | 終焉の欠片 | EX | 終焉の欠片 |

指示文の例：「防具「星詠みの冠」のアイコン（SSR・豪華）。細い額冠と大きな星。背景透過」 / "SSR fantasy circlet game icon, thin diadem with a large star, transparent background"

## 5. モンスター（16種）・ボス（5体）

| ID | 名前 | 特徴（ゲーム内説明） | 指示文 (EN) |
|---|---|---|---|
| `monsters/slime` | 森スライム | ぷるぷる跳ねながら近づいてくる。森で最もありふれた魔物。 | "cute but menacing fantasy monster, slime, wind theme, colors #5fd86f and #2a8f3d, facing right, game sprite, transparent background" |
| `monsters/bat` | 夜コウモリ | 不規則に飛び回る。群れで襲いかかる。 | "cute but menacing fantasy monster, bat, darkness theme, colors #6b4a8f and #2a1a3f, facing right, game sprite, transparent background" |
| `monsters/goblin` | 森ゴブリン | 棍棒を振り回す小鬼。数が多いと厄介。 | "cute but menacing fantasy monster, goblin, wind theme, colors #7ab04a and #4a3a1a, facing right, game sprite, transparent background" |
| `monsters/mushroom` | 毒キノコ | 近づくと胞子を周囲にばら撒く。 | "cute but menacing fantasy monster, mushroom, darkness theme, colors #d84a8a and #f4e8d0, facing right, game sprite, transparent background" |
| `monsters/boar` | 突進イノシシ | 狙いを定めると一直線に突進する。予兆の線を見て避けよう。 | "cute but menacing fantasy monster, boar, wind theme, colors #8a5a3a and #e8e0d0, facing right, game sprite, transparent background" |
| `monsters/archer` | 骸骨弓兵 | 距離を取って矢を射る。近づけば脆い。 | "cute but menacing fantasy monster, archer, darkness theme, colors #e8e4d8 and #5a4a3a, facing right, game sprite, transparent background" |
| `monsters/wisp` | 鬼火 | プレイヤーの周囲を漂い、火の玉を放つ。 | "cute but menacing fantasy monster, wisp, fire theme, colors #7ad8ff and #2a6bff, facing right, game sprite, transparent background" |
| `monsters/treant` | 小樹人 | 動きは遅いが非常に硬い。押し返されない。 | "cute but menacing fantasy monster, treant, wind theme, colors #6b4a2a and #4aa84a, facing right, game sprite, transparent background" |
| `monsters/bomber` | 爆弾虫 | 接近すると点滅し、自爆する。周囲の敵も巻き込む。 | "cute but menacing fantasy monster, bomber, fire theme, colors #3a2a2a and #ff6b3d, facing right, game sprite, transparent background" |
| `monsters/caster` | ゴブリン呪術師 | 瞬間移動し、足元に呪いの魔法陣を出現させる。 | "cute but menacing fantasy monster, caster, darkness theme, colors #5a8a3a and #6b2a8f, facing right, game sprite, transparent background" |
| `monsters/jelly` | 分裂ゼリー | 倒すと小さなゼリーに分裂する。 | "cute but menacing fantasy monster, jelly, ice theme, colors #7ab8ff and #2a5aa8, facing right, game sprite, transparent background" |
| `monsters/slimelet` | 小ゼリー | 分裂ゼリーから生まれた欠片。 | "cute but menacing fantasy monster, slimelet, ice theme, colors #9fd0ff and #3a7ad8, facing right, game sprite, transparent background" |
| `monsters/wolf` | 蒼牙の狼 | 狼王に従う俊敏な狼。 | "cute but menacing fantasy monster, wolf, ice theme, colors #7a8ab8 and #dde8ff, facing right, game sprite, transparent background" |
| `monsters/goldgob` | 宝ゴブリン | 財宝を抱えて逃げ回る。倒せばゴールドとダイヤを落とす。 | "cute but menacing fantasy monster, goldgob, holy light theme, colors #ffcf3f and #8a5a1a, facing right, game sprite, transparent background" |
| `monsters/minislime` | ジェリー兵 | キングジェリーが生み出す分身。 | "cute but menacing fantasy monster, minislime, wind theme, colors #ffd86f and #c08a2a, facing right, game sprite, transparent background" |
| `monsters/thornbat` | 茨コウモリ | 魔女の使い魔。 | "cute but menacing fantasy monster, thornbat, darkness theme, colors #8f2a4a and #2a0a1a, facing right, game sprite, transparent background" |
| `bosses/kingSlime` | キングジェリー（泉の暴君） | 泉に棲む巨大なゼリーの王。跳躍して押し潰してくる。影の位置をよく見よう。 | "huge imposing fantasy boss, kingSlime, wind theme, colors #ffd34f and #c08a2a, dramatic silhouette, facing right, game sprite, transparent background" |
| `bosses/wolfKing` | ガルヴォルグ（蒼牙の狼王） | 丘を統べる狼の王。一直線の突進と氷の息で獲物を追い詰める。 | "huge imposing fantasy boss, wolfKing, ice theme, colors #5a7ab8 and #e0f0ff, dramatic silhouette, facing right, game sprite, transparent background" |
| `bosses/witch` | メルティア（茨の魔女） | 館に棲む茨の魔女。弾幕と茨の罠で侵入者を絡め取る。 | "huge imposing fantasy boss, witch, darkness theme, colors #4a1a5a and #ff5a9a, dramatic silhouette, facing right, game sprite, transparent background" |
| `bosses/treeKing` | オルドヴァイン（千年樹王） | 森の最奥に座す千年を生きた樹の王。根と胞子で森そのものを武器にする。 | "huge imposing fantasy boss, treeKing, wind theme, colors #5a3a1a and #3aa84a, dramatic silhouette, facing right, game sprite, transparent background" |
| `bosses/mimic` | グリードミミック（強欲の宝箱） | 宝箱に化けた強欲の魔物。まれにどこかのステージに現れる。倒すと大量のダイヤを吐き出す。 | "huge imposing fantasy boss, mimic, holy light theme, colors #c08a2a and #ffcf3f, dramatic silhouette, facing right, game sprite, transparent background" |

## 6. 背景・地面・ガチャ

- ステージのテーマ：`forest`（森林）・`gold`（黄金の森）・`cave`（洞窟）・`ruins`（遺跡）・`inferno`（魔界）・`tundra`（雪原）・`sky`（浮遊島）・`heaven`（天界）・`cosmos`（宇宙）
- 地面タイル：`tiles/{テーマ}_ground.webp` など。上から見下ろした、継ぎ目のない 256×256。キャラ・敵・予兆の赤い円が見やすいよう、**彩度と明るさを抑えめ**に。
- ガチャバナー：`gacha/banner_char.webp`（英雄召喚）・`gacha/banner_weapon.webp`（神器召喚）・`gacha/banner_armor.webp`（聖装召喚）・`gacha/banner_relic.webp`（神遺物召喚）・`gacha/banner_element.webp`（属性召喚）・`gacha/banner_special.webp`（神域召喚）
- 画面背景：`backgrounds/title.webp`・`backgrounds/home.webp`・`backgrounds/gacha.webp` など（画面名と同じ）。上に UI が重なるため、中央をやや暗めに。

## 7. 置いた後の確認

1. `node tools/build-asset-manifest.mjs` を実行（不明な ID のファイルは警告が出ます）。
2. `npm run serve` などでゲームを開き、設定 → 画像素材「使う」で表示を確認。
3. `node tools/preview-art.mjs heroes out.png` で手続き描画との比較画像を作れます。
