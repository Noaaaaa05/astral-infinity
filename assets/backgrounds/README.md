# 画面背景

- ファイル名：`{画面名}.webp（title・home・gacha・characters・equipment・stages など）`
- 仕様：1170×2532の縦長
- 形式：WebP（推奨）・PNG・JPEG。同じ ID に .webp と .png があれば .webp を使います。

画像を置いたら、リポジトリのルートで `node tools/build-asset-manifest.mjs` を実行してください。
無い画像は手続き描画で表示されます。詳しくは `docs/ASSET_REQUESTS.md` を参照。
