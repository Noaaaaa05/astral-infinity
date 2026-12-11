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

### キャラの正式アニメーション（リオ `n_lio`・ミナ `n_mina` 導入済み）

1. `battle/animations/{キャラID}_{動作}.webp` に、同じ大きさの正方形コマを横一列に並べたシートを置く（例：リオは 128×128 のコマ、12 動作・76 コマ）。
2. 同じフォルダに素材管理 JSON `{キャラID}.motion.json` を置く（提供形式のまま）。`actions.{動作}` の `frame_count`・`frame_width`・`frame_height`・`anchor_px`（足元の基準点）を読み、画像の大きさと一致するか検査します。
3. 素材の向きと身長を `tools/asset-mapping.mjs` の `ANIM_CHAR_META` に書く（JSON に `facing`・`body_px` があればそちらを優先）。
   - `facing`：`left`＝左向きに描かれた素材（右へ進むときに反転）。リオ・ミナは `left`
   - `bodyPx`：コマ内の身長（頭頂〜足元の基準点、px）。戦闘用 1 枚絵と同じ大きさで表示するための基準。リオ・ミナは 99（ミナは帽子の先まで）
4. `node tools/build-asset-manifest.mjs` を実行。

再生のしかた（`js/render/heroAnimator.js`。判定・攻撃速度は変えない）。職業で再生設定を選ぶ：剣士など＝`MOTION_SPEC`（リオ）、魔術師＝`MAGE_SPEC`（ミナ。`motionProfileFor`）。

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

シートが無い・読み込めない動作は `ANIM_FALLBACK`（`js/render/assets.js`）の近い動作 → 戦闘用 1 枚絵＋仮アニメの順に代わります。

## 素材を作り直すとき

```
python3 -I tools/process-assets.py <素材パックを展開したフォルダ> [--only カテゴリ]
node tools/build-asset-manifest.mjs          # --check で検査のみ
```

`icon.svg`・`icon-180.png`・`icon-512.png` はアプリのアイコンです（素材システムとは無関係）。
