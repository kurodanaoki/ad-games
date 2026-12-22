# あの広告のゲーム

広告でよく見る遊び方のミニゲームを4本まとめたWebアプリです。各8面、広告なし。絵と面はすべてオリジナルです。

## 動かし方

`index.html` をブラウザで開くだけです。インストールは要りません。クリア記録はそのブラウザの localStorage に残ります。

## ファイルの役割

- `index.html` 画面の骨組み
- `css/style.css` 見た目
- `js/common.js` 共通部品（乱数、キャラクターの絵、毎フレームの繰り返し）
- `js/main.js` 画面の切り替え、面の選択、記録の保存
- `js/games/*.js` ゲーム本体。1ファイルに1本
- `tests/check.js` 全ての面がクリアできるかの検証（`node tests/check.js`、Node.jsが必要）

## 全体の仕組み

各ゲームは `GAMES.push({ id, name, about, levels, art, start })` で自分を一覧に登録します。`main.js` は一覧を見てホーム画面を作り、選ばれたゲームの `start(stage, level, api)` を呼びます。ゲーム側は `api.status`、`api.win`、`api.lose` の3つだけで結果を伝え、`start` は「止めるための関数」を返します。この約束を守れば、`main.js` を変えずにゲームを増やせます。

## ゲームの増やし方

1. `js/games/` に新しいファイルを作り、`GAMES.push` で登録する。
2. `index.html` の `main.js` より前に `<script>` を1行足す。

ピン抜きの面は `js/games/pin.js` の `PIN_LEVELS` に文字で地図を描けば増やせます。変えたら `node tests/check.js pin` で、クリアできるか確かめてください。
