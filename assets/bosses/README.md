# ボス

- ファイル名：`{ボスID}.webp（例：kingSlime.webp）`
- 仕様：768×768・背景透過・右向き（横並び可）
- 形式：WebP（推奨）・PNG・JPEG。同じ ID に .webp と .png があれば .webp を使います。

画像を置いたら、リポジトリのルートで `node tools/build-asset-manifest.mjs` を実行してください。
無い画像は手続き描画で表示されます。詳しくは `docs/ASSET_REQUESTS.md` を参照。
