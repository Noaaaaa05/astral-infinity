# 戦闘フィールドの地面・装飾

- ファイル名：`{テーマ}_{部品}.webp（例：forest_ground.webp、forest_tree_2.webp）`
- 仕様：256×256の継ぎ目なし。テーマ：forest gold cave ruins inferno tundra sky heaven cosmos
- 形式：WebP（推奨）・PNG・JPEG。同じ ID に .webp と .png があれば .webp を使います。

画像を置いたら、リポジトリのルートで `node tools/build-asset-manifest.mjs` を実行してください。
無い画像は手続き描画で表示されます。詳しくは `docs/ASSET_REQUESTS.md` を参照。
