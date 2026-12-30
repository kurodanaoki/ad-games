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

// 星3つに必要な、届いた金貨の枚数。面ごとに一番よく届く順番の9割ほど。金貨の跳ね方で枚数が揺れる面は、運で星が減らないよう、一番少ないときに合わせる（tests/check.js で確かめる）
const PIN_STARS = [115, 110, 115, 145, 57, 115, 85, 130, 105, 65, 85, 215, 110, 64, 120, 215, 145, 75, 40, 85];

const CELL = 4; // 地図の1文字を 4×4 マスに広げる
const STEPS = 80; // 1秒に進める回数。画面の速さが違っても、流れる速さは同じになる。これより速いと、流れる所が見えない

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
    this.events = [];    // 起きたこと [種類, x, y]。描く側が、音と粒を出すのに使う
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

  note(kind, i) { if (this.events.length < 60) this.events.push([kind, i % this.w, Math.floor(i / this.w)]); }

  // 隣のマスとの反応。自分のマスが消えたら true
  react(i, v) {
    const c = this.cells;
    for (const n of [i + this.w, i - 1, i + 1, i - this.w]) {
      const o = c[n];
      if (v === LAVA) {
        if (o === WATER) { c[i] = c[n] = EMPTY; this.note('steam', i); return true; } // 水と溶岩は打ち消し合う
        if (o === GOLD) { c[n] = EMPTY; this.gold--; this.note('melt', n); }             // 金貨は溶ける
        if (o === MONSTER) { this.killMonster(); this.note('burn', n); }
        if (o === HERO) { this.finish('lava', i % this.w, Math.floor(i / this.w)); return true; }
      }
      if (v === GOLD) {
        if (o === HERO) { c[i] = EMPTY; this.gold--; this.collected++; this.lastGold = this.turn; this.note('coin', i); return true; }
        if (o === MONSTER) { c[i] = EMPTY; this.gold--; this.note('eat', i); return true; } // 敵が金貨を食べる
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
    const block = CELL * S, W = sim.w * S, H = sim.h * S;
    const canvas = document.createElement('canvas');
    const sharp = Math.min(2, Math.max(1, (devicePixelRatio || 1) * .75)); // 画面の細かさに合わせて、くっきり描く
    canvas.width = W * sharp;
    canvas.height = H * sharp;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '主人公の上に金貨や溶岩がピンで止められた部屋');
    stage.className = 'fit';
    stage.style.setProperty('--shape', sim.w / sim.h);
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    const img = { hero: spriteImage('hero'), hurt: spriteImage('hurt'), happy: spriteImage('happy'), enemy: spriteImage('enemy') };
    const three = PIN_STARS[level];
    const hints = [
      'ピンを押すと抜けます。金貨を主人公に届けます。',
      '溶岩が主人公に触れると失敗です。抜かなくてよいピンもあります。',
      '水と溶岩は打ち消し合います。金貨は溶岩に触れると溶けます。',
      '溶岩を逃がす場所があります。',
      '敵は金貨を食べます。溶岩で倒せます。',
      '敵が主人公の上に落ちると失敗です。',
      '倒す、消す、届けるの順番です。',
      '水は2つの部屋を通ります。'];
    const count = () => api.meter(['金貨', sim.collected, `/ ${sim.need}枚で勝ち`], [`${three}枚`], Math.min(1, sim.collected / three));
    if (hints[level]) api.status(hints[level]); else count();

    // 壁は動かないので、最初に1度だけ描いて使い回す
    const back = document.createElement('canvas');
    back.width = canvas.width; back.height = canvas.height;
    const b = back.getContext('2d');
    b.scale(sharp, sharp);
    // 奥の壁は、上が暗く下がたいまつで明るい
    const deep = b.createLinearGradient(0, 0, 0, H); deep.addColorStop(0, '#1f1a2e'); deep.addColorStop(1, '#43344f');
    b.fillStyle = deep; b.fillRect(0, 0, W, H);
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
        sim.pull(p); sound('pin'); api.moved(); btn.remove(); focusNear(stage, at);
        count();
        jolt(canvas, p.vertical ? 0 : 3, p.vertical ? -3 : 0, 160); // 抜いた向きへ、盤がわずかに引かれる
      };
      stage.append(btn);
    }

    // ピンは、いったん奥へ押し込まれてから、勢いよく抜ける
    function drawPin(p, dt) {
      if (p.out) p.slide += dt / .26;
      if (p.slide > 1) return;
      const t = p.slide, d = t < .25 ? -7 * t / .25 : -7 + 190 * ((t - .25) / .75) ** 2;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - t) * 3);
      let x1, y1, x2, y2, rx, ry;
      if (p.vertical) {
        x1 = x2 = rx = p.x1 * block + 20; y1 = p.y1 * block - 8 - d; y2 = (p.y2 + 1) * block - d; ry = y1 - 13;
      } else {
        y1 = y2 = ry = p.y1 * block + 10; x1 = p.x1 * block + d; x2 = (p.x2 + 1) * block + 6 + d; rx = x2 + 13;
      }
      ctx.lineCap = 'round';
      for (const [color, width, o] of [['#4a2904', 19, 0], ['#e79a10', 13, 0], ['#ffc93a', 8, -1], ['#fff0b0', 3, -3]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(x1 + (p.vertical ? o : 0), y1 + (p.vertical ? 0 : o)); ctx.lineTo(x2 + (p.vertical ? o : 0), y2 + (p.vertical ? 0 : o)); ctx.stroke();
        ctx.beginPath(); ctx.arc(rx, ry, 12, 0, 7); ctx.stroke();
      }
      ctx.restore();
    }

    // 金貨は、面の傾きを変えた3枚の絵を使い分ける。落ちる間に絵が入れ替わって、きらきら光る
    const coins = ['#ffd84a', '#ffc72b', '#ffe98c'].map((color, k) => {
      const c = document.createElement('canvas'); c.width = c.height = 14 * sharp;
      const g = c.getContext('2d'); g.scale(sharp, sharp);
      g.fillStyle = '#9a5f00'; g.beginPath(); g.arc(7, 7, 6.2, 0, 7); g.fill();
      g.fillStyle = color; g.beginPath(); g.arc(7, 6.6, 4.9, 0, 7); g.fill();
      g.strokeStyle = '#e09a10'; g.lineWidth = 1; g.beginPath(); g.arc(7, 6.6, 3, 0, 7); g.stroke();
      g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(5.2 + k, 4.6, 1.5, 0, 7); g.fill();
      return c;
    });
    let time = 0, squash = 0, chomp = 0, freeze = 0, lastCoin = 0, flash = 0;
    const bubbles = [];
    // 溶岩と水。マスのでこぼこが見えないよう、表面の高さは左右の列とならして描き、深さで色を変える
    const SHADE = { [WATER]: ['#5cc4ff', '#38a6f2', '#2488d8', '#1a6db8'], [LAVA]: ['#ff8a1f', '#f4511e', '#d8371a', '#a82410'] };
    const STEP = 18; // 色が1段濃くなる深さ
    function liquid(type) {
      const { cells, w, h } = sim, pools = [], drops = [], body = [];
      for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) {
        if (cells[y * w + x] !== type) continue;
        const top = y;
        while (cells[(y + 1) * w + x] === type) y++;
        if (y === top) drops.push(x, y); else pools.push({ x, top, end: y + 1, open: cells[(top - 1) * w + x] === EMPTY, y: top });
      }
      // 列は左から順に並んでいるので、近い列だけを見ればよい
      pools.forEach((p, i) => {
        let sum = p.top, n = 1;
        for (const step of [-1, 1]) for (let k = i + step, last = p; pools[k] && Math.abs(pools[k].x - p.x) <= 4; k += step) {
          const q = pools[k];
          if (Math.abs(q.x - last.x) !== 1 || Math.abs(q.top - last.top) > 3) continue;
          sum += q.top; n++; last = q;
        }
        p.y = Math.min(p.end - 1, sum / n);
      });
      for (const p of pools) p.open ||= p.y > p.top; // 天井に触れていた列も、ならして下がったら水面になる
      const wave = p => (p.open ? Math.sin(p.x * .6 + time * 3) * 1.8 : 0);
      if (type === LAVA) { ctx.fillStyle = '#ff7a1a2e'; ctx.beginPath(); for (const p of pools) if (p.open) ctx.rect(p.x * S - 3, p.y * S - 14, 16, 16); ctx.fill(); } // 照り返し
      SHADE[type].forEach((color, k) => {
        ctx.fillStyle = color; ctx.beginPath();
        for (const p of pools) { const y = p.y * S + (k ? k * STEP - 6 : 0) + wave(p), end = p.end * S; if (y < end) { ctx.rect(p.x * S - .5, y, S + 1, end - y + .5); if (k === 1) body.push(p); } }
        ctx.fill();
      });
      ctx.fillStyle = SHADE[type][0]; ctx.beginPath();
      for (let n = 0; n < drops.length; n += 2) { ctx.moveTo(drops[n] * S + 12, drops[n + 1] * S + 5); ctx.arc(drops[n] * S + 5, drops[n + 1] * S + 5, 7, 0, 7); }
      ctx.fill();
      ctx.fillStyle = type === WATER ? '#d5f2ff' : '#ffe066'; ctx.beginPath();
      for (const p of pools) if (p.open) ctx.rect(p.x * S - .5, p.y * S - 2 + wave(p), S + 1, 5);
      ctx.fill();
      if (type !== LAVA || !body.length) return;
      if (bubbles.length < 5 && Math.random() < .06) { const p = body[Math.floor(Math.random() * body.length)]; bubbles.push({ x: p.x * S + 5, y: (p.y + 1 + Math.random() * (p.end - p.y - 1)) * S + 6, t: 0 }); }
      for (let k = bubbles.length; k--;) {
        const q = bubbles[k]; q.t += 1 / 70;
        if (q.t > 1 || cells[Math.floor(q.y / S) * w + Math.floor(q.x / S)] !== LAVA) { bubbles.splice(k, 1); continue; }
        ctx.globalAlpha = Math.min(1, (1 - q.t) * 3); ctx.strokeStyle = '#ffc24a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y - q.t * 12, 2 + q.t * 4, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }

    // 起きたことを、音と粒にする
    function react() {
      if (!sim.events.length) return;
      const r = canvas.getBoundingClientRect(), k = r.width / W, seen = {};
      for (const [kind, x, y] of sim.events.splice(0)) {
        const X = r.x + (x * S + 5) * k, Y = r.y + (y * S + 5) * k, n = seen[kind] = (seen[kind] || 0) + 1;
        if (kind === 'coin') {
          squash = 1;
          if (time - lastCoin > .045) { lastCoin = time; sound('coin', 1 + sim.collected / three * .5); if (Math.random() < .6) burst(X, Y, { n: 2, colors: ['#fff6bf', '#ffe066'], kind: 'star', speed: 120, size: 9, life: .35, fall: 0 }); }
        } else if (n > 5) continue;
        else if (kind === 'steam') { if (n === 1) sound('hiss'); smoke(X, Y, 1, '#e9f3f7', { size: 13, life: .7, fall: -120 }); }
        else if (kind === 'melt') burst(X, Y, { n: 2, colors: ['#ffd24a', '#ff7a1a'], speed: 110, size: 4, life: .35 });
        else if (kind === 'eat') { chomp = 1; if (n === 1) sound('pop', .7); }
        else if (kind === 'burn') { sound('hit'); burst(X, Y, { n: 26, colors: ['#e0457f', '#ff96bb', '#ffb13b'], speed: 260, size: 8, life: .6, area: 16 }); smoke(X, Y, 7, '#7d6a78'); jolt(canvas, 4, 3); }
      }
      if (seen.coin) count();
    }

    // 絵を、足もとを基準に縦横へ伸び縮みさせて描く
    const stand = (image, x, y, wide, tall, up = 0) => ctx.drawImage(image, x + 40 - 40 * wide, y + 80 - 80 * tall - up, 80 * wide, 80 * tall);
    function draw(dt) {
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      ctx.drawImage(back, 0, 0, W, H);
      liquid(WATER); liquid(LAVA);
      for (let i = 0; i < sim.cells.length; i++) if (sim.cells[i] === GOLD) ctx.drawImage(coins[(i * 7 + (i >> 4)) % 3], i % sim.w * S - 2, Math.floor(i / sim.w) * S - 2, 14, 14);
      squash *= Math.exp(-dt * 9); chomp *= Math.exp(-dt * 8); flash *= Math.exp(-dt * 10);
      const past = sim.result ? (sim.turn - sim.endTurn) / STEPS : 0, still = calm() ? 0 : 1;
      if (sim.monster && sim.monster.alive) { const b = Math.sin(time * 3) * .02 * still + chomp * .12 * still; stand(img.enemy, sim.monster.x * S, sim.monster.y * S, 1 + b, 1 - b); }
      // 負けたら主人公を赤く点滅させ、勝ったら跳ねさせる
      const hurt = sim.spot && (!still || past * 8 % 2 < 1), won = sim.result === 'win';
      const wide = 1 + (squash * .1 + Math.sin(time * 2.4) * .012) * still;
      stand(hurt ? img.hurt : won ? img.happy : img.hero, sim.hero.x * S, sim.hero.y * S, wide, 2 - wide, won ? Math.abs(Math.sin(past * 8)) * 16 * still : 0);
      for (const p of sim.pins) drawPin(p, dt);
      if (flash > .05) { ctx.fillStyle = `rgba(255,70,40,${flash * .35})`; ctx.fillRect(0, 0, W, H); }
      if (!sim.spot) return;
      const grow = still ? Math.min(1, past / .15) : 1;
      for (const [color, width] of [['#8e160f', 9], ['#fff', 5]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.arc(sim.spot.x * S, sim.spot.y * S, 12 + 22 * grow, 0, 7); ctx.stroke();
      }
    }
    api.guide(() => [...stage.querySelectorAll('.pin')].slice(0, 1));

    const messages = {
      lava: '主人公が溶岩に触れました。', monster: '敵が主人公の上に落ちました。',
      wait: '金貨が届きませんでした。',
    };
    const stars = () => (sim.collected >= three ? 3 : sim.collected >= (sim.need + three) / 2 ? 2 : 1);
    let budget = 0;
    const stop = loop(dt => {
      time += dt;
      if (freeze > 0) freeze -= dt; // 負けた瞬間だけ、流れを止めて見せる
      else budget += dt * STEPS;
      while (budget >= 1) {
        const before = sim.result;
        sim.step(); budget--;
        if (!before && sim.result === 'win') api.keep(stars()); // 残りの金貨が届くのを待つ間に「戻る」を押しても、記録が残るように
        if (!before && sim.result && sim.result !== 'win') { if (sim.spot && !calm()) { freeze = .14; flash = 1; budget = 0; jolt(canvas, 7, 4, 280); } sound('bump'); }
      }
      react();
      draw(dt);
      if (finished || !sim.settled()) return;
      finished = true;
      if (sim.result !== 'win') { api.lose(sim.result === 'gold' ? `金貨が足りなくなりました。${sim.need}枚いります。` : messages[sim.result], { show: canvas }); return; }
      api.win(`金貨が${sim.collected}枚届きました。${stars() < 3 ? `${three}枚以上で星3つです。` : ''}`, stars());
    });
    return stop;
  },
});
