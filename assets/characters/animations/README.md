# 戦闘アニメーション

- ファイル名：`{キャラID}_{動作}.webp（例：n_lio_attack.webp）`
- 仕様：正方形コマ（256×256）を横に並べた1枚。動作：idle walk run dash dodge attack combo cast summon ult hurt death victory awaken
- 形式：WebP（推奨）・PNG・JPEG。同じ ID に .webp と .png があれば .webp を使います。

画像を置いたら、リポジトリのルートで `node tools/build-asset-manifest.mjs` を実行してください。
無い画像は手続き描画で表示されます。詳しくは `docs/ASSET_REQUESTS.md` を参照。
