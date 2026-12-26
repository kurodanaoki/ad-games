// ピン抜き: ピンを抜く順番を考え、金貨を主人公に届ける
// 画面を小さなマスに分け、1マスずつ「下が空いていれば落ちる」を繰り返して液体を表す
const EMPTY = 0, WALL = 1, WATER = 2, LAVA = 3, GOLD = 4, HERO = 5, MONSTER = 6, PIN = 10;

// 地図の文字: # 壁 / G 金貨 / L 溶岩 / W 水 / H 主人公 / M 敵
// a〜f は横向きのピン、1〜4 は縦向きのピン（同じ文字が1本）
const PIN_LEVELS = [
`############
####GGGG####
####GGGG####
####aaaa####
####....####
####....####
####....####
####.HH.####
####.HH.####
############`,
`############
#LLLL##GGGG#
#LLLL##GGGG#
#aaaa##bbbb#
#....##....#
#....##....#
#..........#
#....HH....#
#....HH....#
############`,
`############
######GGGG##
######GGGG##
#WWWW#aaaa##
#WWWW#....##
#WWWW#....##
#WWWW1LLLL##
#WWWW1LLLL##
######bbbb##
######....##
######....##
######.HH.##
######.HH.##
############`,
`############
####GGGGG###
####GGGGG###
####aaaaa###
####.....###
####.....###
#####LLLL###
#...1LLLL###
#...1LLLL###
#...#bbbb###
#...#....###
#...#....###
#...#.HH.###
#...#.HH.###
############`,
`############
#GG#WW#L####
#GG#WW#L####
#GG#WW#L####
#aa#bb#c####
#..#..#.####
#..#..#.####
#.......####
#....MM.1HH#
#....MM.1HH#
############`,
`############
####GGGG####
####GGGG####
####aaaa####
####....#WW#
####....#WW#
####....#WW#
#LL1.MM.2WW#
#LL1.MM.2WW#
####bbbb####
####....####
####....####
####.HH.####
####.HH.####
############`,
`############
#GGG#LL#####
#GGG#LL##WW#
#aaa#bb##WW#
#...#..##WW#
#...#..##WW#
#......##WW#
##..MM..1WW#
##..MM..1WW#
##cccccc####
##......####
##......####
##..HH..####
##..HH..####
############`,
`############
#GGG#LLL#WW#
#GGG#LLL#WW#
#GGG#LLL#WW#
#aaa#bbb#WW#
#...#...#WW#
#...#...#cc#
#...#...#..#
#.......#..#
#....MM.1..#
#....MM.1..#
#ddddddd####
#.......####
#..HH...####
#..HH...####
############`,
`############
#WW#GGGG#LL#
#WW#GGGG#LL#
#aa#bbbb#cc#
#..#....#..#
#..#....#..#
#..........#
#..........#
#..........#
#dddddddddd#
#..........#
#...HH.....#
#...HH.....#
############`,
`############
#LLL#GGG#WW#
#LLL#GGG#WW#
#aaa#bbb#cc#
#...#...#..#
#..........#
#.......1HH#
#.......1HH#
############`,
`############
#LLL#GGG#GG#
#LLL#GGG#GG#
#aaa#bbb#cc#
#...#...#..#
#..........#
#.......MM.#
#.......MM.#
#dddddddddd#
#..........#
#.....HH...#
#.....HH...#
############`,
`############
#WWWW#GGGGG#
#WWWW#GGGGG#
#WWWW#GGGGG#
#aaaa#bbbbb#
#....#.....#
#..........#
#.......1LL#
#.......1LL#
#ccccccc####
#.......####
#.......####
#...HH..####
#...HH..####
############`,
`############
##GGGG#LLLL#
##GGGG#LLLL#
##aaaa#bbbb#
##....#....#
##.........#
##WW1......#
##WW1......#
#####cccccc#
#####......#
#####...HH.#
#####...HH.#
############`,
`############
#GG#WWWW#GG#
#GG#WWWW#GG#
#aa#bbbb#cc#
#..#....#..#
#..........#
#.......MM.#
#.......MM.#
#dddddddddd#
#..........#
#.....HH...#
#.....HH...#
############`,
`############
#GGG#GG#LLL#
#GGG#GG#LLL#
#GGG#GG#LLL#
#aaa#bb#ccc#
#...#..#...#
#...#..#...#
#..........#
#LL1....MM.#
#LL1....MM.#
####ddddddd#
####.......#
####..HH...#
####..HH...#
############`,
`############
#GGG#GG#GGG#
#GGG#GG#GGG#
#GGG#GG#GGG#
#aaa#bb#ccc#
#...#..#...#
#...#..#...#
#..........#
#WW1....MM.#
#WW1....MM.#
####ddddddd#
####.......#
####.HH....#
####.HH....#
############`,
`############
#WWWW#GGGGG#
#WWWW#GGGGG#
#aaaa#bbbbb#
#....#.....#
#..........#
#.MM....1LL#
#.MM....1LL#
#ccccccc####
#.......####
#.......####
#....HH.####
#....HH.####
############`,
`############
#LL#GGG#WWW#
#LL#GGG#WWW#
#aa#bbb#ccc#
#..#...#...#
#..#...#...#
#..........#
#...MM.....#
#...MM.....#
#dddddddddd#
#..........#
#..HH......#
#..HH......#
############`,
`############
#GG#WWWW#LL#
#GG#WWWW#LL#
#aa#bbbb#cc#
#..#....#..#
#..........#
#WW1....MM.#
#WW1....MM.#
####ddddddd#
####.......#
####.....HH#
####.....HH#
############`,
`############
#LLL#WWW#GG#
#LLL#WWW#GG#
#LLL#WWW#GG#
#aaa#bbb#cc#
#...#...#..#
#...#...#..#
#..........#
#...MM..1WW#
#...MM..1WW#
#ddddddd####
#.......####
#....HH.####
#....HH.####
############`];

// 星3つに必要な、届いた金貨の枚数。面ごとに一番よく届く順番の9割ほど（tests/check.js で届くことを確かめる）
const PIN_STARS = [115, 110, 115, 145, 65, 115, 85, 130, 105, 65, 85, 215, 110, 64, 120, 215, 145, 75, 48, 85];

const CELL = 4; // 地図の1文字を 4×4 マスに広げる
const STEPS = 150; // 1秒に進める回数。画面の速さが違っても、流れる速さは同じになる

class PinSim {
  constructor(map, random = Math.random) {
    this.random = random;
    this.rows = map.split('\n');
    this.w = 12 * CELL;
    this.h = this.rows.length * CELL;
    this.cells = new Uint8Array(this.w * this.h);
    this.moved = new Uint32Array(this.w * this.h); // 同じ回に2度動かさないための印
    this.turn = 0;
    this.leftHole = new Int16Array(this.w);
    this.slope = new Int8Array(this.w);
    this.pins = [];
    this.monster = null;
    this.hero = null;
    this.gold = 0;       // まだ残っている金貨
    this.collected = 0;  // 主人公に届いた金貨
    this.lastGold = 0;   // 最後に金貨が届いた回
    this.pulled = 0;     // 最後にピンを抜いた回
    this.result = null;  // null / 'win' / 'lava' / 'monster' / 'gold' / 'wait'
    this.endTurn = 0;    // 勝ち負けが決まった回
    this.spot = null;    // 主人公に溶岩や敵が触れた場所
    this.build();
    this.need = Math.floor(this.gold * 0.5);
  }

  build() {
    const material = { '#': WALL, W: WATER, L: LAVA, G: GOLD, H: HERO, M: MONSTER };
    this.rows.forEach((line, by) => [...line].forEach((ch, bx) => {
      let pin = null;
      if (/[a-f1-4]/.test(ch)) {
        pin = this.pins.find(p => p.key === ch);
        if (!pin) {
          pin = { key: ch, vertical: /\d/.test(ch), x1: bx, y1: by, x2: bx, y2: by, out: false };
          this.pins.push(pin);
        }
        pin.x2 = bx; pin.y2 = by;
      }
      if (ch === 'H' && !this.hero) this.hero = { x: bx * CELL, y: by * CELL };
      if (ch === 'M' && !this.monster) this.monster = { x: bx * CELL, y: by * CELL, size: CELL * 2, alive: true };
      for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
        let v = material[ch] || EMPTY;
        // ピンは細いので、ブロックの一部のマスだけを埋める
        if (pin && (pin.vertical ? x === 1 || x === 2 : y < 2)) v = PIN + this.pins.indexOf(pin);
        this.cells[(by * CELL + y) * this.w + bx * CELL + x] = v;
        if (v === GOLD) this.gold++;
      }
    }));
  }

  pull(pin) {
    const id = PIN + this.pins.indexOf(pin);
    pin.out = true;
    this.pulled = this.turn;
    this.cells.forEach((v, i) => { if (v === id) this.cells[i] = EMPTY; });
  }

  // 勝ち負けは最初の1回で決める。決まった後も流れは止めず、結末を最後まで見せる
  finish(result, x = 0, y = 0) {
    if (this.result) return;
    this.result = result; this.endTurn = this.turn;
    if (x) this.spot = { x, y };
  }

  // 結果の札を出してよいか。負けは0.9秒後、勝ちは金貨がほぼ届き終わってから（0.9〜1.8秒後）
  settled() {
    if (!this.result) return false;
    const wait = (this.turn - this.endTurn) / STEPS, still = (this.turn - this.lastGold) / STEPS;
    return this.result === 'win' ? wait > 1.8 || (wait > 0.9 && still > 0.2) : wait > 0.9;
  }

  killMonster() {
    this.monster.alive = false;
    this.cells.forEach((v, i) => { if (v === MONSTER) this.cells[i] = EMPTY; });
  }

  // 隣のマスとの反応。自分のマスが消えたら true
  react(i, v) {
    const c = this.cells;
    for (const n of [i + this.w, i - 1, i + 1, i - this.w]) {
      const o = c[n];
      if (v === LAVA) {
        if (o === WATER) { c[i] = c[n] = EMPTY; return true; }     // 水と溶岩は打ち消し合う
        if (o === GOLD) { c[n] = EMPTY; this.gold--; }             // 金貨は溶ける
        if (o === MONSTER) { this.killMonster(); }
        if (o === HERO) { this.finish('lava', i % this.w, Math.floor(i / this.w)); return true; }
      }
      if (v === GOLD) {
        if (o === HERO) { c[i] = EMPTY; this.gold--; this.collected++; this.lastGold = this.turn; return true; }
        if (o === MONSTER) { c[i] = EMPTY; this.gold--; return true; } // 敵が金貨を食べる
      }
    }
    return false;
  }

  tryMove(from, to, v) {
    const o = this.cells[to];
    // 金貨は水より重いので、水とは場所を入れ替えて沈む
    if (o !== EMPTY && !(v === GOLD && o === WATER)) return false;
    this.cells[to] = v;
    this.cells[from] = o;
    this.moved[to] = this.turn;
    return true;
  }

  // 1段分について、左右どちらに行けば早く落ちられるかをまとめて調べる（なければ 0）
  // これがないと、平らな床で液体がいつまでもさまよう
  findSlopes(y) {
    const { cells, w, slope } = this;
    const start = y * w;
    let hole = -1; // 左側で一番近い穴の位置
    for (let x = 0; x < w; x++) {
      const v = cells[start + x];
      if (v === WALL || v >= PIN) hole = -1;
      else if (cells[start + w + x] === EMPTY) hole = x;
      this.leftHole[x] = hole;
    }
    hole = -1;
    for (let x = w - 1; x >= 0; x--) {
      const v = cells[start + x];
      if (v === WALL || v >= PIN) hole = -1;
      else if (cells[start + w + x] === EMPTY) hole = x;
      const left = this.leftHole[x];
      if (left < 0 && hole < 0) slope[x] = 0;
      else if (left < 0) slope[x] = 1;
      else if (hole < 0) slope[x] = -1;
      else slope[x] = x - left < hole - x ? -1 : 1;
    }
  }

  dropMonster() {
    const m = this.monster, c = this.cells, w = this.w;
    if (!m || !m.alive) return;
    const under = [];
    for (let x = 0; x < m.size; x++) under.push((m.y + m.size) * w + m.x + x);
    if (under.some(i => c[i] === HERO)) { this.finish('monster', m.x + m.size / 2, m.y + m.size); return; }
    if (under.some(i => c[i] === WALL || c[i] >= PIN)) return;
    under.forEach((i, x) => {           // 1段下げ、下にあった液体は上へ逃がす
      c[m.y * w + m.x + x] = c[i];
      c[i] = MONSTER;
    });
    m.y++;
  }

  step() {
    this.turn++;
    this.dropMonster();
    const leftFirst = this.random() < 0.5;
    // 下の段から順に動かす。上からだと1回で底まで落ちてしまう
    for (let y = this.h - 2; y > 0; y--) {
      this.findSlopes(y);
      for (let k = 1; k < this.w - 1; k++) {
        const i = y * this.w + (leftFirst ? k : this.w - 1 - k);
        const v = this.cells[i];
        if (v < WATER || v > GOLD || this.moved[i] === this.turn) continue;
        if (this.react(i, v)) continue;
        if (this.tryMove(i, i + this.w, v)) continue; // まず真下へ
        const side = this.slope[i % this.w] || (this.random() < 0.5 ? -1 : 1);
        this.tryMove(i, i + this.w + side, v) ||
          this.tryMove(i, i + this.w - side, v) || this.tryMove(i, i + side, v);
      }
    }
    if (this.collected >= this.need) this.finish('win');
    else if (this.collected + this.gold < this.need) this.finish('gold');
    else if (this.pins.every(p => p.out) && this.turn - this.pulled > 8 * STEPS) this.finish('wait');
  }
}

GAMES.push({
  id: 'pin', name: 'ピン抜き', about: '抜く順番を考えて、金貨を届ける',
  levels: PIN_LEVELS.length,
  art: `<rect width="200" height="200" fill="#8a809c"/><g stroke="#5d5470" stroke-width="3"><path d="M0 34h200M0 68h200M0 102h200M0 136h200M0 170h200M24 0v34M44 34v34M20 68v34M44 102v34M24 136v34M44 170v30M172 0v34M152 34v34M178 68v34M156 102v34M176 136v34M154 170v30"/></g><path d="M58 0h84v200H58z" fill="#2a2138"/><path d="M58 16h84v46H58z" fill="#ff6a1f"/><path d="M58 22q14-12 28 0t28 0 28 0v10H58z" fill="#ffc23d"/><g fill="#ffd02e" stroke="#b97a00" stroke-width="2"><circle cx="70" cy="104" r="9"/><circle cx="89" cy="105" r="9"/><circle cx="108" cy="104" r="9"/><circle cx="128" cy="105" r="9"/><circle cx="79" cy="90" r="9"/><circle cx="99" cy="90" r="9"/><circle cx="119" cy="89" r="9"/></g><g fill="none" stroke="#5b3305" stroke-width="12"><path d="M50 66h106M50 117h106"/><circle cx="169" cy="66" r="11"/><circle cx="169" cy="117" r="11"/></g><g fill="none" stroke="#f2ab16" stroke-width="7"><path d="M50 66h106M50 117h106"/><circle cx="169" cy="66" r="11"/><circle cx="169" cy="117" r="11"/></g><g transform="translate(70 138)">${SPRITES.hero}</g>`,

  start(stage, level, api) {
    const sim = new PinSim(PIN_LEVELS[level]);
    const S = 10; // 1マスを何ピクセルで描くか
    const block = CELL * S;
    const canvas = document.createElement('canvas');
    canvas.width = sim.w * S;
    canvas.height = sim.h * S;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '主人公の上に金貨や溶岩がピンで止められた部屋');
    stage.className = 'fit';
    stage.style.setProperty('--shape', sim.w / sim.h);
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    const img = { hero: spriteImage('hero'), hurt: spriteImage('hurt'), enemy: spriteImage('enemy') };
    const hints = [
      'ピンを押すと抜けます。金貨を主人公に届けましょう。',
      '溶岩が主人公に触れると失敗です。抜かなくてよいピンもあります。',
      '水と溶岩は打ち消し合います。金貨は溶岩に触れると溶けます。',
      '溶岩を逃がす場所を探しましょう。',
      '敵は金貨を食べます。溶岩で倒せます。',
      '敵が主人公の上に落ちると失敗です。',
      '倒す、消す、届ける。順番が大事です。',
      '水は二つの部屋を通ります。'];
    api.status(hints[level] || '先に全部のピンを見て、金貨の通り道から考えましょう。');

    // 壁は動かないので、最初に1度だけ描いて使い回す
    const back = document.createElement('canvas');
    back.width = canvas.width; back.height = canvas.height;
    const b = back.getContext('2d');
    // 奥の壁は、上が暗く下がたいまつで明るい
    const deep = b.createLinearGradient(0, 0, 0, back.height); deep.addColorStop(0, '#1f1a2e'); deep.addColorStop(1, '#43344f');
    b.fillStyle = deep; b.fillRect(0, 0, back.width, back.height);
    const wall = (x, y) => (sim.rows[y] || '')[x] === '#';
    sim.rows.forEach((line, y) => [...line].forEach((ch, x) => {
      if (ch !== '#') return;
      const X = x * block, Y = y * block;
      b.fillStyle = '#4d4560'; b.fillRect(X, Y, block, block); // 目地
      // 石を1段ごとに半分ずらして積む。色を少しずつ変えると、手で積んだように見える
      for (let half = 0; half < 2; half++) {
        const oy = Y + half * 20, shift = (y * 2 + half) % 2 ? 20 : 0;
        for (let sx = X - shift; sx < X + block; sx += 40) {
          const l = Math.max(X, sx), r = Math.min(X + block, sx + 38), tone = ((sx / 20 + oy / 20 * 3) % 4 + 4) % 4;
          b.fillStyle = ['#8d84a0', '#958ca8', '#857c98', '#8a809c'][Math.floor(tone)]; b.fillRect(l, oy, r - l, 18);
          b.fillStyle = '#ffffff2e'; b.fillRect(l, oy, r - l, 3); b.fillStyle = '#00000026'; b.fillRect(l, oy + 15, r - l, 3);
        }
      }
      b.fillStyle = '#211a2f'; // 部屋に面した縁
      if (y > 0 && !wall(x, y - 1)) { b.fillStyle = '#c8bfd8'; b.fillRect(X, Y, block, 5); b.fillStyle = '#211a2f'; }
      if (!wall(x + 1, y) && x < 11) b.fillRect(X + block - 4, Y, 4, block);
      if (!wall(x - 1, y) && x > 0) b.fillRect(X, Y, 4, block);
      if (y < sim.rows.length - 1 && !wall(x, y + 1)) b.fillRect(X, Y + block - 5, block, 5);
    }));

    let finished = false;

    // ピンの上に本物のボタンを重ねる。押しやすく、キーボードでも遊べる
    for (const p of sim.pins) {
      // 取っ手は、縦ピンなら上、横ピンなら右の壁に出す
      const x = p.x1, y = p.vertical ? p.y1 - 1 : p.y1;
      const w = p.x2 - p.x1 + (p.vertical ? 1 : 2), h = p.y2 - p.y1 + (p.vertical ? 2 : 1);
      p.slide = 0;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'pin'; btn.dataset.pin = p.key;
      btn.setAttribute('aria-label', (p.vertical ? '縦' : '横') + 'のピン ' + p.key);
      const pad = 0.2; // 指で押しやすいよう少し広げる
      btn.style.left = (x - pad) / 12 * 100 + '%';
      btn.style.top = (y - pad) / sim.rows.length * 100 + '%';
      btn.style.width = (w + pad * 2) / 12 * 100 + '%';
      btn.style.height = (h + pad * 2) / sim.rows.length * 100 + '%';
      btn.onclick = () => {
        if (sim.result) return;
        const at = btn.getBoundingClientRect();
        sim.pull(p); sound('pin'); btn.remove(); focusNear(stage, at);
      };
      stage.append(btn);
    }

    function drawPin(p, dt) {
      if (p.out) p.slide += dt * 5;
      if (p.slide > 1) return;
      ctx.save();
      ctx.globalAlpha = 1 - p.slide;
      const d = p.slide * 120;
      let x1, y1, x2, y2, rx, ry;
      if (p.vertical) {
        x1 = x2 = rx = p.x1 * block + 20; y1 = p.y1 * block - 8 - d; y2 = (p.y2 + 1) * block - d; ry = y1 - 13;
      } else {
        y1 = y2 = ry = p.y1 * block + 10; x1 = p.x1 * block + d; x2 = (p.x2 + 1) * block + 6 + d; rx = x2 + 13;
      }
      ctx.lineCap = 'round';
      for (const [color, width] of [['#5b3305', 18], ['#f2ab16', 12], ['#ffe89a', 3]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.beginPath(); ctx.arc(rx, ry, 12, 0, 7); ctx.stroke();
      }
      ctx.restore();
    }

    const colors = { [WATER]: '#36a9f0', [LAVA]: '#f4511e', [GOLD]: '#ffcf2e' };
    function draw(dt) {
      ctx.drawImage(back, 0, 0);
      for (const type of [WATER, LAVA, GOLD]) {
        ctx.fillStyle = colors[type];
        ctx.beginPath();
        for (let i = 0; i < sim.cells.length; i++) {
          if (sim.cells[i] !== type) continue;
          const x = i % sim.w * S + 5, y = Math.floor(i / sim.w) * S + 5;
          const r = type === GOLD ? 5 : 7; // 液体は少し大きく描いて隙間をなくす
          ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7);
        }
        ctx.fill();
        if (type !== GOLD) { // 液体の表面だけ明るく塗る
          ctx.fillStyle = type === WATER ? '#b6e8ff' : '#ffd24a'; ctx.beginPath();
          for (let i = sim.w; i < sim.cells.length; i++) if (sim.cells[i] === type && sim.cells[i - sim.w] === EMPTY) ctx.rect(i % sim.w * S - 1, Math.floor(i / sim.w) * S - 2, S + 2, 5);
          ctx.fill();
        }
        if (type === GOLD) { ctx.strokeStyle = '#a86d00'; ctx.lineWidth = 1.5; ctx.stroke(); }
      }
      // 負けたら主人公を赤く点滅させ、触れた場所に輪を出す
      const past = sim.result && sim.result !== 'win' ? (sim.turn - sim.endTurn) / STEPS : 0;
      const hurt = sim.spot && (calm() || past * 8 % 2 < 1);
      ctx.drawImage(hurt ? img.hurt : img.hero, sim.hero.x * S, sim.hero.y * S, 80, 80);
      if (sim.monster && sim.monster.alive) ctx.drawImage(img.enemy, sim.monster.x * S, sim.monster.y * S, 80, 80);
      for (const p of sim.pins) drawPin(p, dt);
      if (!sim.spot) return;
      const grow = calm() ? 1 : Math.min(1, past / 0.15);
      for (const [color, width] of [['#8e160f', 9], ['#fff', 5]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.arc(sim.spot.x * S, sim.spot.y * S, 12 + 22 * grow, 0, 7); ctx.stroke();
      }
    }

    const messages = {
      lava: '主人公が溶岩に触れました。', monster: '敵が主人公の上に落ちました。',
      gold: '金貨が足りなくなりました。', wait: '金貨が届きませんでした。',
    };
    let budget = 0;
    const stop = loop(dt => {
      budget += dt * STEPS;
      while (budget >= 1) { sim.step(); budget--; }
      draw(dt);
      if (finished || !sim.settled()) return;
      finished = true;
      if (sim.result !== 'win') { api.lose(messages[sim.result]); return; }
      const got = sim.collected, three = PIN_STARS[level], stars = got >= three ? 3 : got >= (sim.need + three) / 2 ? 2 : 1;
      api.win(`金貨が${got}枚届きました。${stars < 3 ? `${three}枚以上で星3つです。` : ''}`, stars);
    });
    return stop;
  },
});
