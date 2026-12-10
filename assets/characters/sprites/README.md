# 戦闘スプライト

- ファイル名：`{キャラID}.webp`
- 仕様：高さ256前後・背景透過・足元を下端中央・右向き。横幅が高さの2倍以上なら正方形コマの横並びとして扱う
- 形式：WebP（推奨）・PNG・JPEG。同じ ID に .webp と .png があれば .webp を使います。

画像を置いたら、リポジトリのルートで `node tools/build-asset-manifest.mjs` を実行してください。
無い画像は手続き描画で表示されます。詳しくは `docs/ASSET_REQUESTS.md` を参照。
