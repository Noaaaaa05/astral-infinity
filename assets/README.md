# 画像素材フォルダ

提供された素材パック（663 点）を `tools/process-assets.py` で整えたものと、今後追加する素材の差し込み口です。
ゲームは `assets/manifest.json` を見て、ゲーム内 ID に対応する素材を必要になったときだけ読み込みます。
素材が無いもの・読み込み前のもの・設定で「画像素材：使わない」にしたときは、コードで描く手続き描画で表示します。

## 提供素材（素材パックの番号付きファイル名のまま）

| フォルダ | 使う場所 | manifest のカテゴリ |
|---|---|---|
| battle/characters | 戦闘のキャラ（31） | `bchar/{キャラID}` |
| battle/monsters | 戦闘のモンスター（16） | `bmon/{敵ID}`、ボス `bboss/kingSlime` |
| battle/elites・hidden_bosses | ボス（`bboss/wolfKing`・`treeKing`）と将来用 | `belite`・`bhidden/{仮名}` |
| battle/giant_bosses | 神域討伐（巨大ボス 16 体）のステージ一覧の絵 | `bgiant/{boss_id}` |
| battle/weapons | 戦闘・HUD の武器（81） | `bweapon/{武器ID}` |
| battle/props | 戦闘フィールドの地形・宝箱・毒沼（80） | `prop/{仮名}` |
| battle/effects | 攻撃・魔法・必殺技・ガチャの演出（100） | `fx/{仮名}` |
| worlds/ground | 戦闘の地面（20、戦闘専用） | `ground/{ワールド番号}` |
| worlds/selection | ステージ選択・ステージ開始・ホームの背景（20） | `worldsel/{ワールド番号}` |
| illustrations/portraits | ホーム・キャラ一覧/詳細・ガチャ・必殺技カットイン（31） | `portrait/{キャラID}` |
| illustrations/equipment | 装備一覧・詳細・強化・ガチャ（126） | `iequip/{装備ID}` |
| illustrations/monsters・elites | 図鑑・ボス警告・ステージ詳細 | `imon/{敵ID}`・`iboss/{ボスID}` |
| illustrations/bosses | 巨大ボスの詳細・図鑑・登場の名前カード（16） | `igiant/{boss_id}` |
| illustrations/cards・chibi_reference・hidden_bosses | 未使用（理由は docs/ASSET_STATUS.md） | `card`・`chibi`・`ihidden` |

仮名とゲーム ID の対応表は `tools/asset-mapping.mjs`。ゲームの ID・データは変更していません。
`_source/` は素材パックの manifest・一覧・処理記録（`processing.json`）です。

## 今後の素材の差し込み口（フォルダを作って置くだけ）

ファイル名はゲーム内 ID。置いたら `node tools/build-asset-manifest.mjs` を実行して `manifest.json` を更新します。

| フォルダ | 内容 | ファイル名 |
|---|---|---|
| battle/animations | キャラの正式アニメ（横並びのコマ画像） | `{キャラID}_{動作}.webp`（動作：idle walk run dash dodge attack combo cast summon ult hurt death victory awaken） |
| battle/monster_animations | 通常モンスターの正式アニメ（16 体導入済み） | 提供時の名前のまま `{素材ID}_{動作}.webp` ＋ `{素材ID}.motion.json`（下記「モンスターの正式アニメーション」） |
| battle/boss_animations | 巨大ボスの正式アニメ（16 体導入済み） | 提供時の名前のまま `{boss_id}_{動作}.webp` ＋ `{boss_id}.motion.json`（下記「巨大ボスの正式アニメーション」） |
| battle/elite_animations | 強敵モンスターの正式アニメ（16 体導入済み） | 提供時の名前のまま `{asset_id}_{動作}.webp` ＋ `{asset_id}.motion.json`（下記「強敵モンスターの正式アニメーション」） |
| battle/hidden_boss_animations | 隠しボスの正式アニメ（今後） | 通常モンスターと同じ |
| battle/effect_sheets | エフェクトのコマアニメ | `{エフェクト名}.webp` |
| illustrations/cutins | 必殺技カットイン | `{キャラID}.webp` |
| ui/backgrounds | 画面背景 | `{画面名}.webp`（home・gacha など） |
| ui/gacha | ガチャバナー | `banner_{バナーID}.webp` |
| ui/items・ui/icons・ui/title | 通貨・素材アイコン、UI、タイトルロゴ | 任意の名前 |
| overrides/{カテゴリ} | 既存素材の差し替え（最優先） | `{ID}.webp`（例：`overrides/bchar/n_lio.webp`） |

横幅が高さの 1.5 倍以上の画像は「横並びのコマ」とみなし、正方形のコマ数を自動で数えます。
正式アニメがある動作はそれを使い、無い動作は静止画に仮アニメ（`js/render/motion.js`）を付けて表示します。

### キャラの正式アニメーション（31 体すべて導入済み）

導入済み：リオ `n_lio`・ミナ `n_mina`（専用の再生設定）、提供 ZIP A/B（`assets/_source/motion/pack_29/`）の完成済み 21 体、
修正版 ZIP（`assets/_source/motion/repair8/`：説明書 `README_ja.md` と一覧 `motion_index.csv`）の 8 体
（ガロ `n_garo`・ジーク `r_zeke`・リン `sr_rin`・グラキエス `ssr_glacies`・セラフィナ `lr_seraphina`・アビス `lr_abyss`・ゼノヴァ `mr_zenova`・ヴォイド・ゼロ `ex_voidzero`）。
修正版待ち（`pending`）は 0 体。仕組みは残してあり、今後 `pending` にしたキャラは出撃キャラにできず、選ばれていればリオで出撃する。

1. `battle/animations/{キャラID}_{動作}.webp` に、同じ大きさの正方形コマを横一列に並べたシートを置く（128×128 のコマ。コマ数は動作ごとに違ってよい。例：クロの連続攻撃は 9 コマ）。
2. 同じフォルダに素材管理 JSON `{キャラID}.motion.json` を置く（提供形式のまま）。`actions.{動作}` の `frame_count`・`frame_width`・`frame_height`・`anchor_px`（足元の基準点）・`preview_frame_ms` を読み、画像の大きさと一致するか検査します。
3. キャラごとの定義を **`js/data/charMotions.js`** に書く（`tools/asset-mapping.mjs` の `ANIM_CHAR_META` はここから作る。JSON に `facing`・`body_px` があればそちらを優先）。
   - `status`：`ready`＝戦闘で使う／`pending`＝修正版待ち（素材があっても読み込まず、出撃キャラにできない。育成・図鑑・ガチャ・セーブはそのまま）
   - `facing`：素材の向き。`left`＝左向きに描かれた素材（右へ進むときに反転）
   - `faces`：動作ごとに向きが違うとき、その動作だけの向き（例：テトラは走りが左向き、弓を射る動作が右向き → `faces: { attack: 'right', combo: 'right', ult: 'right' }`）
   - `bodyPx`：待機 1 コマ目の頭頂（武器・帽子を含む）〜足元の基準点の高さ（px）。戦闘用 1 枚絵と同じ大きさで表示するための基準
   - `ultPeak`（任意）：必殺技の「放つ」コマ（0 始まり）。あれば溜めを短く通し、このコマに入った瞬間に必殺技の提供エフェクトを出す（修正版の 8 体に設定）
4. `node tools/build-asset-manifest.mjs` を実行（`--check` で検査だけ）。動作ごとの向きはマニフェストの `face`（左向き＝-1）になり、描画は「進む向き・狙う向き × 素材の向き」で反転を決めます。

#### 修正版の素材への差し替え

1. 修正版 ZIP を展開し、`assets/battle/animations/{キャラID}_{動作}.webp` と `{キャラID}.motion.json` をこのフォルダへ上書きコピー（他のキャラのファイルは触らない）。
2. 全動作のコマを見て、動作ごとの向き（右向き／左向き）と待機 1 コマ目の身長を確かめる。
3. `js/data/charMotions.js` の該当キャラを `status: 'ready'` にし、`facing`・`faces`・`bodyPx`（必要なら `ultPeak`）を書く。
4. `node tools/build-asset-manifest.mjs` → `npm test`（`tests/unit/charMotions.test.mjs` の `DONE21`／`REPAIRED` の一覧も更新）→ `node tests/playtest/all-motion.mjs --only {キャラID} --shots` で全コマの表示・向き・攻撃の同期・必殺技を確認。
5. コマ数は動作ごとに JSON の `frame_count`（実際のコマ数）で再生する（固定ではない。例：ガロの被弾 3 コマ、セラフィナ・アビスの必殺技 10 コマ）。足りない動作があっても動く（近い動作で代用：`ANIM_FALLBACK`）が、12 動作そろえるのが目安。
   既に導入したキャラの素材を差し替える場合も同じ手順（向き・身長が変わらなければ 1・4 だけ）。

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

リオ・ミナ以外の 29 体（汎用の再生設定）。待機・移動・回避・ダッシュ・被弾・死亡・勝利はリオと同じ。シートのコマ数がリオ・ミナと同じ動作（6・8・12 コマ）はそのコマ配分と攻撃のコマを使い、違う動作（クロの連続攻撃 9 コマなど）は素材の `preview_frame_ms` で等分して攻撃のコマは中央。

| 再生設定 | キャラ（初期武器） | 攻撃・連続攻撃 | 詠唱 |
|---|---|---|---|
| `melee`（近接） | ダンテ（斬撃）・ボルグ（地割れ）・ゲイル（槍）・ノクス・アビス（魔剣）・ヴァルド・ガロ（斧） | リオと同じ：残りクールダウンから予備動作を始め、振り抜きのコマ（4 コマ目）を斬撃の瞬間に。攻撃が 2 本以上になると連続攻撃（斬撃 Lv4「背後にも斬撃」・斧と魔剣 Lv2・槍 Lv4「背後にも突き」・雷鳴衝 Lv8「二重衝撃波」、進化） | 魔法のサブ武器を撃つ少し前から始め、4 コマ目で魔法が出る |
| `ranged`（射撃・魔法） | クロ・フェイ（短剣）・テトラ・シルフィ（弓）・ユキ・グラキエス（氷）・アリア・セラフィナ（星）・イグニス（隕石）・クロノア・ヴォイド・ゼロ（重力）・ライゼル・リン（雷）・ノワール・ジーク（怨霊） | ミナと同じ：放つコマ（4 コマ目）を発射の瞬間に。3 発以上で連続攻撃（3・5・6 コマ目を 1 発ずつ。短剣 Lv2・星落 Lv4・弓／氷槍／雷撃／隕石／怨霊 Lv5・重力球 Lv8、進化）。移動中は走りのまま撃つ | 同上 |
| `support`（常駐型） | セイラ・ルシア・アルカディア（聖域）・カイト（炎の轍） | 発動の瞬間に攻撃のコマ（4 コマ目）が来るように、立ち止まっているときだけ 1.6 秒に 1 回。武器 Lv5 以上・進化で連続攻撃 | 同上 |
| `support`（小精霊） | ポム・メル | 本人は撃たないので、精霊が敵を攻撃したときに「指示する」動作（1.6 秒に 1 回、強化で連続攻撃）。射撃・近接のサブ武器を取ったら、攻撃の動作はその発射に合わせる | 精霊が増えた（呼び出した）とき、魔法のサブ武器を撃つとき |
| `support`（守護星環） | ゼノヴァ | 撃つ瞬間が無い（星が周りを回る）ので、星が敵に当たったときに「星を操る」動作（立ち止まっているとき 1.6 秒に 1 回、Lv5 以上・進化で連続攻撃）。射撃・近接のサブ武器を取ったら、攻撃の動作はその発射に合わせる | 星環が現れる少し前から始め、手を掲げるコマ（4 コマ目）が星の現れる瞬間に重なる（Lv7 の常時展開・進化の後は現れる瞬間が無いので出さない）。魔法のサブ武器を撃つとき |

通常攻撃か連続攻撃かは**武器そのものの攻撃数（武器のレベルで増えた分）**で決める。パッシブ・装備で増えた弾数は数えない（シルフィは最初から 3 本射るが、弓が育つまでは通常攻撃の動作）。連続攻撃の突き出しのコマは、武器ごとの発射間隔（矢 0.06 秒・短剣 0.035 秒・氷槍 0.05 秒・怨霊 0.1 秒・雷撃 0.05 秒）に合わせる。

必殺技は溜め → 発動 → 構え直しを 1 回（素材の 1 コマの時間を少しゆっくり、必殺技の継続時間を超えない）。
修正版の 8 体は「放つ」コマ（`ultPeak`：ガロ・ジーク・リン・ゼノヴァ・ヴォイド・ゼロ 9 コマ目、グラキエス 10 コマ目、セラフィナ 7 コマ目、アビス 8 コマ目）まで溜めを 1 コマ 0.055 秒で通し、そのコマに入った瞬間に必殺技の提供エフェクト（`js/render/fxArt.js` の `ultFxFor`）を出す（発動から 0.33〜0.5 秒）。どのコマも 30fps の 1 フレームより長く、必ず表示される。必殺技の動作中は本体をエフェクトの手前に描く（ヴォイド・ゼロ・ゼノヴァのブラックホールは本体より大きく、奥に描くと必殺技の動作が隠れるため。動作が終わると今までどおりの順）。完成済み 21 体は今までどおり発動と同時に出し、描く順も変えない。立ち止まって撃った後は狙った向きのまま待つ（撃つたびに振り返らない）。

シートが無い・読み込めない動作は `ANIM_FALLBACK`（`js/render/assets.js`）の近い動作 → 戦闘用 1 枚絵＋仮アニメの順に代わります。

### モンスターの正式アニメーション（通常モンスター 16 体導入済み）

提供 ZIP `astral_normal16`（説明書・一覧は `assets/_source/motion/normal16/`）の 16 体 × 12 動作（idle move run attack special cast hurt death spawn despawn unique_a unique_b）、計 1,059 コマ。
素材の仮 ID は既存の敵（`js/data/enemies.js` の 16 体）に 1 対 1 で紐付けた（敵の追加・能力の変更はしていない）。

| 素材の仮 ID | 敵 ID（ゲーム内の名前） | 素材の仮 ID | 敵 ID（ゲーム内の名前） |
|---|---|---|---|
| n_green_slime | slime（森スライム） | n_magma_beetle | bomber（爆弾虫） |
| n_devil_bat | bat（夜コウモリ） | n_goblin_mage | caster（ゴブリン呪術師） |
| n_goblin_clubber | goblin（森ゴブリン） | n_thunder_jelly | jelly（分裂ゼリー） |
| n_poison_mushroom | mushroom（毒キノコ） | n_ice_slime | slimelet（小ゼリー） |
| n_wild_boar | boar（突進イノシシ） | n_frost_wolf | wolf（蒼牙の狼） |
| n_skeleton_archer | archer（骸骨弓兵） | n_treasure_goblin | goldgob（宝ゴブリン） |
| n_ghost | wisp（鬼火） | n_golden_slime | minislime（ジェリー兵） |
| n_treant | treant（小樹人） | n_demon_bat | thornbat（茨コウモリ） |

追加のしかた（強敵・隠しボスも同じ。仕組みは共通。巨大ボスは別の仕組み＝下記）：

1. `MONSTER_TIERS`（`js/data/monsterMotions.js`）の段階のフォルダ（`battle/monster_animations`・`elite_animations`・`boss_animations`・`hidden_boss_animations`）に、提供されたシート `{素材ID}_{動作}.webp`（128×128 のコマを横一列）と `{素材ID}.motion.json` を名前を変えずに置く。
2. `js/data/monsterMotions.js` の `MONSTER_MOTIONS` に、**既存の敵 ID**（`ENEMIES` のキー。ボスなら `BOSSES` のキー）で 1 件書く：
   - `src`（素材 ID）・`tier`・`facing`（素材の向き：right / left / front。front は右向き扱い）・`bodyPx`（待機 1 コマ目の長い辺の px。戦闘の大きさ表 `ENEMY_VIS` の大きさに合わせる基準）・`fly`（浮く敵）
   - 場面と動作の割り当て：`strike`（体当たりの当たるコマ）・`shot`（弾・魔法陣を放つコマ）・`eliteStrike`／`eliteShot`（強敵版）・`aim`／`dash`／`rest`（突進）・`fuse`（自爆）・`teleport`・`flee`／`escape`（逃走）・`afterShot`・`fidget`（待機中の仕草）・`taunt`（プレイヤーが倒れたとき）。`at` は 0 始まりのコマ番号
   - 素材にある動作でも、**その敵の AI に発動する場面が無い動作は割り当てない**（新しい行動は作らない）。理由を `note` に書く
3. `node tools/build-asset-manifest.mjs` を実行。マニフェストに `manim/{敵ID}_{動作}` が登録される（JSON の `frame_count`・`anchor_px`・`preview_frame_ms`・`loop` を読み、画像の幅と照合。登録の無い素材・存在しない敵 ID・重複は警告／エラー）。
4. `npm test`（`tests/unit/monsterMotions.test.mjs`）→ `node tests/playtest/monster-motion.mjs --only {敵ID} --shots` → `python3 tools/make-monster-sheet.py`。

再生のしかた（`js/render/monsterAnimator.js`。描画側だけの状態 `e.ma` を持ち、エンジンの値は読むだけ。攻撃力・速度・クールダウン・AI は変えない）：

| 場面（エンジンの状態） | 動作 |
|---|---|
| 出現（画面内に現れた直後） | spawn を 1 回 |
| 止まっている／動いている（実際に動いた速さ） | idle（しばらく止まっていると fidget の仕草）／move（速さに合わせて再生速度 0.55〜1.5 倍）。run は突進と逃走だけ（ノックバックで押されたときは move のまま） |
| 体当たり（接触ダメージ） | 触れる直前に予備動作を始め、接触ダメージが入った瞬間に当たるコマ（`strike.at`）。強敵は `eliteStrike` |
| 弾・魔法陣（`shootT`・`cast`） | 発射までの残り時間から予備動作を始め、弾が出た瞬間に放つコマ（`shot.at`） |
| 突進（aim → dash → rest） | 溜め（予兆の線のあいだ）→ run を速く → 休み |
| 自爆（fuse） | 点滅のあいだ `fuse` の動作（溜めたまま）→ 爆発で死亡 |
| 瞬間移動（呪術師） | 元の位置は spawn の逆再生で薄くなって消え、移った先で spawn |
| 逃走（宝ゴブリン） | run（走っていく向き）。時間切れで逃げたときは spawn の逆再生で消える（報酬なし） |
| 被弾（hitFlash） | hurt（0.8 秒に 1 回まで。攻撃中は割り込まない） |
| HP 0 | death → despawn を 1 回ずつ再生して消える（敵はエンジンから取り除かれ、残るのは描画だけ。起き上がらない） |
| プレイヤーが倒れた | 生きている敵が 1 回だけ `taunt` |

軽くするため：シートは種類ごとに 1 組（同じ種類の敵で共有）、コマの切り出し・拡縮はキャッシュ（毎フレーム作らない）、画面外の敵は描かず 4 フレームに 1 回だけ進める、待機の開始コマを敵ごとにずらす、そのステージに出る敵の、使う動作のシートだけを先読み（`usedMonsterActs`）し、他のステージのシートは解放（`releaseAssets`）。

### 巨大ボスの正式アニメーション（16 体導入済み）

提供 ZIP `astral_giant16`（PART 1〜4。説明書・一覧・攻撃の設計は `assets/_source/motion/giant16/`）の 16 体、240 シート・2,243 コマ（192×192、基準点 [96,172]）。
動作の数・名前はボスごとに違う（13〜17 動作。一覧は `docs/ASSET_STATUS.md`）。

- 登録：`node tools/build-asset-manifest.mjs` が `boss_animations/*.motion.json` を読み、マニフェストに `ganim/{boss_id}_{動作}` を登録する（`frames`・`fw`/`fh`・基準点・コマの時間・ループ・`fit`（大きさ・足元の補正）・`bh`（立ち姿の本体の高さ）・`face`（右向きの素材だけ 1））。コマ数は JSON の `frame_count` で、プログラムには書かない。
- 使う場所：`js/render/giantRender.js`（元のシートから直接切り出して描く。拡縮済みの画像は作らない）。攻撃の動作は `js/data/giantBosses.js` の各攻撃の `motion`、無い動作は `GIANT_ACT_FALLBACK` の順に代わりの動作。
- 攻撃との同期：予兆の時間（予兆の始まり → 判定）に動作の 0〜55% を再生し、**判定の瞬間に 55% のコマ（`HIT_FRAC`）**、残りは攻撃後の硬直のあいだに再生する（予兆の長さが変わってもずれない）。
- 先読み：そのステージの巨大ボスのシートだけを読み、ほかの巨大ボスのシートは解放（`releaseAssets('ganim', …)`）。
- 素材の調整：`tools/clean-boss-sheets.py`（枠線・切れ端・端の切れ目・白フチ・堕天使の切り直し・大きさの補正・WebP 化。手順はファイルの先頭）。
- 確認：`npm test`（`tests/unit/giant.test.mjs`）→ `node tests/playtest/giant-motion.mjs --only {boss_id} --shots` → `python3 tools/make-giant-sheet.py`（`docs/playtest/giant-motion/`）。

### 強敵モンスターの正式アニメーション（16 体導入済み）

提供 ZIP `astral_elite16_implementation`（説明書・一覧・攻撃の設計・元の切り出し枠は `assets/_source/motion/elite16/`）の 16 体、197 シート・1,388 コマ（160×160、基準点 [80,148]）。
動作の数・名前は強敵ごとに違う（12〜15 動作。一覧は `docs/ASSET_STATUS.md`）。ゲーム ID は `em_{素材ID}`（`js/data/eliteMonsters.js`。既存の敵・ボス・巨大ボスの表とは別）。

- 登録：`node tools/build-asset-manifest.mjs` が `elite_animations/*.motion.json` を読み、マニフェストに `eanim/{素材ID}_{動作}` を登録する（`frames`・`fw`/`fh`・基準点・コマの時間・ループ・`bh`（体の高さ）・`face`（左向きの素材は -1・右向きは 1・正面向きは無し＝反転しない））。コマ数は JSON の `frame_count` で、プログラムには書かない。戦闘用の 1 枚絵 `belite/{素材ID}` は予告・図鑑・読み込み失敗時の代わりに使う。
- 使う場所：`js/render/eliteRender.js`（元のシートから直接切り出して滑らかに描く）。攻撃の動作は各攻撃の `motion`、素材に無い動作は `ELITE_ACT_FALLBACK` の順に代わりの動作（例：combo → special → attack、teleport → cast → despawn）。
- 攻撃との同期：予兆の時間（予兆の始まり → 判定）に動作の前半を再生し、**判定の瞬間に「当たるコマ」**（攻撃ごとの `hitF`、省略時は 55%）、残りは攻撃後の硬直のあいだに再生する。2 段目・連射などの追加の判定は、前の判定の直後から動作をもう一度再生して、その判定に当たるコマを合わせる。
- 先読み：そのステージの強敵のシートと、その強敵が使うエフェクト・弾・召喚する敵の素材だけを読み、ほかの強敵のシートは解放（`releaseAssets('eanim', …)`）。巨大ボスのシートも持たない。
- 素材の調整：`tools/clean-elite-sheets.py`（足元の灰色の線・体のすき間の白背景・白フチ。手順はファイルの先頭）。
- 確認：`npm test`（`tests/unit/elite.test.mjs`）→ `node tests/playtest/elite-motion.mjs --only em_{素材ID} --shots` → `python3 tools/make-elite-sheet.py`（`docs/playtest/elite-motion/`）。

## 素材を作り直すとき

```
python3 -I tools/process-assets.py <素材パックを展開したフォルダ> [--only カテゴリ]
node tools/build-asset-manifest.mjs          # --check で検査のみ
```

`icon.svg`・`icon-180.png`・`icon-512.png` はアプリのアイコンです（素材システムとは無関係）。
