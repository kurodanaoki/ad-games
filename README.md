# あの広告のゲーム

**公開中**：https://kurodanaoki.github.io/ad-games/

広告でよく見る遊び方のミニゲームを7本まとめたWebアプリです。全160面と、毎日変わる「今日の1面」、過去の面を遊べるカレンダー、トロフィーがあります。広告なし。一度開けば、電波がなくても遊べます。絵と面はすべてオリジナルです。

## 動かし方

`public/index.html` をブラウザで開くだけです。インストールは要りません。クリア記録はそのブラウザの localStorage に残ります。

## ファイルの役割

- `public/` 公開されるファイル
  - `index.html` 画面の骨組み
  - `css/style.css` 見た目
  - `js/scenes.js` 背景、面を選ぶ地図、アイコンの絵（すべてSVG）
  - `js/common.js` 共通部品（乱数、キャラクターの絵、毎フレームの繰り返し、効果音）
  - `js/main.js` 画面の切り替え、面の選択、記録の保存
  - `js/games/*.js` ゲーム本体。1ファイルに1本
  - `contact.js` 問い合わせ先のURL
  - `_headers` Cloudflareが付ける安全設定
- `wrangler.jsonc` Cloudflareへの公開設定
- `tools/set-url.mjs` 公開URLを紹介用の情報に書き込む道具
- `tests/check.js` 全ての面がクリアできるかの検証（`node tests/check.js`、Node.jsが必要）

## 全体の仕組み

各ゲームは `GAMES.push({ id, name, about, levels, art, start })` で自分を一覧に登録します。`main.js` は一覧を見てホーム画面を作り、選ばれたゲームの `start(stage, level, api)` を呼びます。ゲーム側は `api.status`（案内の文）、`api.win`（星の数も渡す）、`api.lose`、`api.onHint`（ヒントの登録）だけで外とやり取りし、`start` は「止めるための関数」を返します。この約束を守れば、`main.js` を変えずにゲームを増やせます。

## ゲームの増やし方

1. `public/js/games/` に新しいファイルを作り、`GAMES.push` で登録する。
2. `public/index.html` の `main.js` より前に `<script>` を1行足す。

ピン抜きの面は `public/js/games/pin.js` の `PIN_LEVELS` に文字で地図を描けば増やせます。変えたら `node tests/check.js pin` で、クリアできるか確かめてください。

駐車場の面は `public/js/games/park.js` の `PARK_SETTINGS` で、広さ、車の数、並びの種を決めます。「最後に出る車」から逆の順に置くので、必ず解ける並びになります。変えたら `node tests/check.js park` で、難しさの目安（でたらめに押したときの勝率）を見てください。

## 面の作り方

乱数の種から自動で作り、解けることをプログラムで確かめています。

- **駐車場**：「最後に出る車」から逆の順に置くので、必ず全部出せる
- **3つそろえ**：先に「取っていく順番」を決め、その順なら手元が6枚を超えないように絵を割り当てる
- **色つなぎ**：先に全部のマスを1回ずつ通る1本の道を作り、切り分けて線にするので、必ず解ける
- **色水ソート**：A*探索という方法で実際に解き、その手数から星3つの目安を決める。ヒントも同じ探索で出す
- **今日の1面**：日付を種にするので、サーバーがなくても全員に同じ面が出る。遊べなかった日は後から挑戦でき、うめると連続記録もつながる（毎日できないと続ける気がなくなるのを防ぐため）

テストには1分ほどかかるものがあります。`node tests/check.js tile` のように、1本ずつ調べられます。

## 公開

CloudflareとこのリポジトリをつなぐとGitHubに送るたびに公開されます。最初の公開後に `node tools/set-url.mjs https://公開URL` を実行し、もう一度送ってください。LINEで送ったときに画像が出るようになります。

## 自動で行うこと

GitHubの `main` に送るたびに、`.github/workflows/publish.yml` がテストを実行し、合格したときだけ `public/` をGitHub Pagesに公開します。`_headers` の設定はCloudflare専用なので、GitHub Pagesでは `index.html` の中の安全設定（CSP）が働きます。
