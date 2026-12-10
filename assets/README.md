# 画像素材フォルダ

ゲーム内 ID と同じファイル名で画像を置くと、ゲームがその画像を優先して使います。
置いていないものは、これまで通りコードで描く手続き描画で表示されます（1 枚ずつ差し替え可能）。

1. 下のフォルダに `{ID}.webp`（または .png）を置く
2. `node tools/build-asset-manifest.mjs` を実行（`assets/manifest.json` を更新。ID の間違いは警告）
3. ゲームの 設定 → 画像素材「使う」で確認

| フォルダ | 内容 |
|---|---|
| characters/portraits | キャラ全身イラスト |
| characters/icons | キャラアイコン |
| characters/sprites | 戦闘スプライト |
| characters/animations | 戦闘アニメーション（{キャラID}_{動作}） |
| characters/cutins | 必殺技カットイン |
| weapons | 武器アイコン |
| equipment | 防具・装飾アイコン |
| monsters | モンスター |
| bosses | ボス |
| backgrounds | 画面背景 |
| tiles | 戦闘フィールドの地面 |
| gacha | ガチャバナー |

ID の一覧・推奨サイズ・画像生成用の指示文は `docs/ASSET_REQUESTS.md`（`node tools/gen-asset-requests.mjs` で再生成）にあります。
`icon.svg`・`icon-180.png`・`icon-512.png` はアプリのアイコンです（素材システムとは無関係）。
