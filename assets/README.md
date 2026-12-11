# 画像素材フォルダ

提供された素材パック（663 点）を `tools/process-assets.py` で整えたものと、今後追加する素材の差し込み口です。
ゲームは `assets/manifest.json` を見て、ゲーム内 ID に対応する素材を必要になったときだけ読み込みます。
素材が無いもの・読み込み前のもの・設定で「画像素材：使わない」にしたときは、コードで描く手続き描画で表示します。

## 提供素材（素材パックの番号付きファイル名のまま）

| フォルダ | 使う場所 | manifest のカテゴリ |
|---|---|---|
| battle/characters | 戦闘のキャラ（31） | `bchar/{キャラID}` |
| battle/monsters | 戦闘のモンスター（16） | `bmon/{敵ID}`、ボス `bboss/kingSlime` |
| battle/elites・giant_bosses・hidden_bosses | ボス（`bboss/wolfKing`・`treeKing`）と将来用 | `belite`・`bgiant`・`bhidden/{仮名}` |
| battle/weapons | 戦闘・HUD の武器（81） | `bweapon/{武器ID}` |
| battle/props | 戦闘フィールドの地形・宝箱・毒沼（80） | `prop/{仮名}` |
| battle/effects | 攻撃・魔法・必殺技・ガチャの演出（100） | `fx/{仮名}` |
| worlds/ground | 戦闘の地面（20、戦闘専用） | `ground/{ワールド番号}` |
| worlds/selection | ステージ選択・ステージ開始・ホームの背景（20） | `worldsel/{ワールド番号}` |
| illustrations/portraits | ホーム・キャラ一覧/詳細・ガチャ・必殺技カットイン（31） | `portrait/{キャラID}` |
| illustrations/equipment | 装備一覧・詳細・強化・ガチャ（126） | `iequip/{装備ID}` |
| illustrations/monsters・elites | 図鑑・ボス警告・ステージ詳細 | `imon/{敵ID}`・`iboss/{ボスID}` |
| illustrations/cards・chibi_reference・bosses・hidden_bosses | 未使用（理由は docs/ASSET_STATUS.md） | `card`・`chibi`・`igiant`・`ihidden` |

仮名とゲーム ID の対応表は `tools/asset-mapping.mjs`。ゲームの ID・データは変更していません。
`_source/` は素材パックの manifest・一覧・処理記録（`processing.json`）です。

## 今後の素材の差し込み口（フォルダを作って置くだけ）

ファイル名はゲーム内 ID。置いたら `node tools/build-asset-manifest.mjs` を実行して `manifest.json` を更新します。

| フォルダ | 内容 | ファイル名 |
|---|---|---|
| battle/animations | キャラの正式アニメ（横並びのコマ画像） | `{キャラID}_{動作}.webp`（動作：idle walk run dash dodge attack combo cast summon ult hurt death victory awaken） |
| battle/monster_animations | モンスター・ボスの正式アニメ | `{敵ID}_{動作}.webp`（walk など） |
| battle/effect_sheets | エフェクトのコマアニメ | `{エフェクト名}.webp` |
| illustrations/cutins | 必殺技カットイン | `{キャラID}.webp` |
| ui/backgrounds | 画面背景 | `{画面名}.webp`（home・gacha など） |
| ui/gacha | ガチャバナー | `banner_{バナーID}.webp` |
| ui/items・ui/icons・ui/title | 通貨・素材アイコン、UI、タイトルロゴ | 任意の名前 |
| overrides/{カテゴリ} | 既存素材の差し替え（最優先） | `{ID}.webp`（例：`overrides/bchar/n_lio.webp`） |

横幅が高さの 1.5 倍以上の画像は「横並びのコマ」とみなし、正方形のコマ数を自動で数えます。
正式アニメがある動作はそれを使い、無い動作は静止画に仮アニメ（`js/render/motion.js`）を付けて表示します。

### キャラの正式アニメーション（23 体導入済み・8 体は修正版待ち）

導入済み：リオ `n_lio`・ミナ `n_mina`（専用の再生設定）と、提供 ZIP A/B（`assets/_source/motion/pack_29/`）の完成済み 21 体。
修正版待ち（素材を置かず、出撃もできない）：ガロ `n_garo`・ジーク `r_zeke`・リン `sr_rin`・グラキエス `ssr_glacies`・セラフィナ `lr_seraphina`・アビス `lr_abyss`・ゼノヴァ `mr_zenova`・ヴォイド・ゼロ `ex_voidzero`。

1. `battle/animations/{キャラID}_{動作}.webp` に、同じ大きさの正方形コマを横一列に並べたシートを置く（128×128 のコマ。コマ数は動作ごとに違ってよい。例：クロの連続攻撃は 9 コマ）。
2. 同じフォルダに素材管理 JSON `{キャラID}.motion.json` を置く（提供形式のまま）。`actions.{動作}` の `frame_count`・`frame_width`・`frame_height`・`anchor_px`（足元の基準点）・`preview_frame_ms` を読み、画像の大きさと一致するか検査します。
3. キャラごとの定義を **`js/data/charMotions.js`** に書く（`tools/asset-mapping.mjs` の `ANIM_CHAR_META` はここから作る。JSON に `facing`・`body_px` があればそちらを優先）。
   - `status`：`ready`＝戦闘で使う／`pending`＝修正版待ち（素材があっても読み込まず、出撃キャラにできない。育成・図鑑・ガチャ・セーブはそのまま）
   - `facing`：素材の向き。`left`＝左向きに描かれた素材（右へ進むときに反転）
   - `faces`：動作ごとに向きが違うとき、その動作だけの向き（例：テトラは走りが左向き、弓を射る動作が右向き → `faces: { attack: 'right', combo: 'right', ult: 'right' }`）
   - `bodyPx`：待機 1 コマ目の頭頂（武器・帽子を含む）〜足元の基準点の高さ（px）。戦闘用 1 枚絵と同じ大きさで表示するための基準
4. `node tools/build-asset-manifest.mjs` を実行（`--check` で検査だけ）。動作ごとの向きはマニフェストの `face`（左向き＝-1）になり、描画は「進む向き・狙う向き × 素材の向き」で反転を決めます。

#### 修正版の素材への差し替え（修正予定の 8 体など）

1. 修正版 ZIP を展開し、`assets/battle/animations/{キャラID}_{動作}.webp` と `{キャラID}.motion.json` をこのフォルダへ上書きコピー（他のキャラのファイルは触らない）。
2. 全動作のコマを見て、動作ごとの向き（右向き／左向き）と待機 1 コマ目の身長を確かめる。
3. `js/data/charMotions.js` の該当キャラを `status: 'pending'` → `'ready'` にし、`facing`・`faces`・`bodyPx` を書く。
4. `node tools/build-asset-manifest.mjs` → `npm test`（`tests/unit/charMotions.test.mjs` の `DONE`／`PENDING` の一覧も更新）→ `node tests/playtest/all-motion.mjs --only {キャラID} --shots` で全コマの表示・向き・攻撃の同期を確認。
5. 足りない動作があっても動く（近い動作で代用：`ANIM_FALLBACK`）が、修正版では 12 動作そろえるのが目安。
   修正版が届くまでの間に、既に導入したキャラの素材を差し替える場合も同じ手順（向き・身長が変わらなければ 1・4 だけ）。

再生のしかた（`js/render/heroAnimator.js`。判定・攻撃速度は変えない）。キャラごとに再生設定を選ぶ（`motionProfileFor`）：リオ＝`sword`（`MOTION_SPEC`）、ミナ＝`mage`（`MAGE_SPEC`）、ほかのキャラは初期武器の種類から `melee`・`ranged`・`support`（下記）。

剣士（リオ）：

| 動作 | いつ | 再生 |
|---|---|---|
| idle | 立ち止まっているとき | 1 コマ 170ms でループ |
| walk / run | 移動中（スティックを浅く倒して遅いときは walk） | 進んだ距離でコマを進める（速度と足の運びが一致） |
| attack | 主武器（近接）の斬撃 | 残りクールダウンから予備動作を先に始め、振り抜きのコマ（4 コマ目）を斬撃の瞬間に合わせる |
| combo | 主武器の斬撃が 2 本以上（星刃斬 Lv4 の「背後にも斬撃」・進化） | 前方の斬撃＝3 コマ目、背後の斬撃＝6 コマ目 |
| cast | 魔法のサブ武器を撃った瞬間（立ち止まっていて、次の斬撃まで時間があるとき） | 6 コマを 1 回 |
| dodge / dash | 回避ボタン（立ち止まって押す＝dodge、移動しながら押す＝dash） | 1 回。移動を続けるときは立ち直りのコマを省いて走りへ |
| ult | 必殺技の発動 | 必殺技の継続時間に合わせて 12 コマ（連続斬りの部分は斬撃の回数に合わせて 2 回） |
| hurt | 被弾 | 4 コマを 1 回 |
| death / victory | 死亡・ステージクリア | 1 回再生して最後のコマで止める |

魔術師（ミナ）：攻撃以外（待機・移動・回避・ダッシュ・被弾・死亡・勝利）は剣士と同じ。

| 動作 | いつ | 再生 |
|---|---|---|
| attack | 主武器（魔弾）が 1〜2 発のとき（Lv1〜3） | 残りクールダウンから溜めを始め、杖を振り上げるコマ（4 コマ目）を発射の瞬間に合わせる。**移動中は攻撃の動作を始めず走りのまま撃つ**（足を止めて滑らない） |
| combo | 魔弾が 3 発以上（Lv4 以降）・進化（魔導嵐） | 杖を突き出すコマ（3・5・6 コマ目）を 1 発ずつの発射（0.07 秒おき、進化後はクールダウンごと）に合わせる |
| cast | 魔法のサブ武器（雷撃など）を撃つとき（立ち止まっているとき） | 撃つ少し前から始め、杖を掲げるコマ（4 コマ目）で魔法が出る |
| ult | ちいさな流星（2.2 秒） | 溜め → 杖を振り上げる → 掲げたまま（7〜10 コマ目を繰り返す）→ 構え直し。杖を掲げた瞬間に流星群・魔法陣の演出 |

演出（見た目のみ）：杖先の位置はコマの「杖の炎」から求める（`animHotspot`）。発射の瞬間に杖先に小さな炎、魔弾は杖先から飛び出すように描き（0.12 秒で本来の位置へ）、敵に当たると着弾の炎。

完成済みの 21 体（汎用の再生設定）。待機・移動・回避・ダッシュ・被弾・死亡・勝利はリオと同じ。シートのコマ数がリオ・ミナと同じ動作（6・8・12 コマ）はそのコマ配分と攻撃のコマを使い、違う動作（クロの連続攻撃 9 コマなど）は素材の `preview_frame_ms` で等分して攻撃のコマは中央。

| 再生設定 | キャラ（初期武器） | 攻撃・連続攻撃 | 詠唱 |
|---|---|---|---|
| `melee`（近接） | ダンテ（斬撃）・ボルグ（地割れ）・ゲイル（槍）・ノクス（魔剣）・ヴァルド（斧） | リオと同じ：残りクールダウンから予備動作を始め、振り抜きのコマ（4 コマ目）を斬撃の瞬間に。斬撃 2 本以上で連続攻撃 | 魔法のサブ武器を撃つ少し前から始め、4 コマ目で魔法が出る |
| `ranged`（射撃・魔法） | クロ・フェイ（短剣）・テトラ・シルフ（弓）・ユキ（氷）・アリア（星）・イグニス（隕石）・クロノア（重力）・ライゼル（雷）・ノワール（怨霊） | ミナと同じ：放つコマ（4 コマ目）を発射の瞬間に。3 発以上で連続攻撃（3・5・6 コマ目を 1 発ずつ）。移動中は走りのまま撃つ | 同上 |
| `support`（常駐型） | セイラ・ルシア・アルカディア（聖域）・カイト（炎の轍） | 発動の瞬間に攻撃のコマ（4 コマ目）が来るように、立ち止まっているときだけ 1.6 秒に 1 回。武器 Lv5 以上・進化で連続攻撃 | 同上 |
| `support`（小精霊） | ポム・メル | 本人は撃たないので、精霊が敵を攻撃したときに「指示する」動作（1.6 秒に 1 回、強化で連続攻撃）。射撃・近接のサブ武器を取ったら、攻撃の動作はその発射に合わせる | 精霊が増えた（呼び出した）とき、魔法のサブ武器を撃つとき |

必殺技は溜め → 発動 → 構え直しを 1 回（素材の 1 コマの時間を少しゆっくり、必殺技の継続時間を超えない）。立ち止まって撃った後は狙った向きのまま待つ（撃つたびに振り返らない）。

シートが無い・読み込めない動作は `ANIM_FALLBACK`（`js/render/assets.js`）の近い動作 → 戦闘用 1 枚絵＋仮アニメの順に代わります。

## 素材を作り直すとき

```
python3 -I tools/process-assets.py <素材パックを展開したフォルダ> [--only カテゴリ]
node tools/build-asset-manifest.mjs          # --check で検査のみ
```

`icon.svg`・`icon-180.png`・`icon-512.png` はアプリのアイコンです（素材システムとは無関係）。
