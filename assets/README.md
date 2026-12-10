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

## 素材を作り直すとき

```
python3 -I tools/process-assets.py <素材パックを展開したフォルダ> [--only カテゴリ]
node tools/build-asset-manifest.mjs          # --check で検査のみ
```

`icon.svg`・`icon-180.png`・`icon-512.png` はアプリのアイコンです（素材システムとは無関係）。
