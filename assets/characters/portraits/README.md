# キャラ全身イラスト

- ファイル名：`{キャラID}.webp（例：n_lio.webp）`
- 仕様：1024×1536・背景透過。ガチャ・詳細・ホームで使用
- 形式：WebP（推奨）・PNG・JPEG。同じ ID に .webp と .png があれば .webp を使います。

画像を置いたら、リポジトリのルートで `node tools/build-asset-manifest.mjs` を実行してください。
無い画像は手続き描画で表示されます。詳しくは `docs/ASSET_REQUESTS.md` を参照。
