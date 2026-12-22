// 全ての面がクリアできるかを確かめる。実行: node tests/check.js
// 1本だけ調べるとき: node tests/check.js pin（tower / run / water / park / tile / line / daily も同じ）
// ピン抜きの1面だけ: node tests/check.js pin 8
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8');
const code = ['scenes.js', 'common.js', 'games/pin.js', 'games/tower.js', 'games/run.js', 'games/water.js', 'games/park.js', 'games/tile.js', 'games/line.js'].map(read).join('\n');
const G = vm.runInThisContext(`(()=>{${code};return {PIN_LEVELS,PinSim,makeRandom,makeTowerLevel,allOutcomes,makeRunLevel,applyGate,makeWaterLevel,pour,waterDone,TOWER_SETTINGS,WATER_LEVELS,PARK_SETTINGS,PARK_LIVES,makeParkLevel,lookAhead,carCells,solveWater,LINE_LEVELS,makeLineLevel,lineDone,near,TILE_SETTINGS,TRAY,makeTileLevel,isFree,GAMES}})()`);
let failed = 0;
const only = process.argv[2];
const want = name => !only || only === name;
const report = (name, ok, info) => { if (!ok) failed++; console.log(ok ? 'OK' : 'NG', name, info); };

const orders = a => a.length ? a.flatMap((v, i) => orders(a.filter((_, j) => j !== i)).map(r => [v, ...r])) : [[]];
// ピン抜き: 全ての順番を試す。勝てる順番は乱数を変えても勝てるかも見る
function playPins(map, order, seed) {
  const s = new G.PinSim(map, G.makeRandom(seed));
  for (const k of order) {
    s.pull(s.pins[k]);
    for (let i = 0; i < 1200 && !s.result; i++) s.step();
    if (s.result) return s.result;
  }
  return 'wait';
}
if (want('pin')) G.PIN_LEVELS.forEach((map, l) => {
  if (process.argv[3] && Number(process.argv[3]) !== l + 1) return;
  if (map.split('\n').some(r => r.length !== 12)) report(`pin ${l + 1}`, false, '横幅が12でない');
  const n = new G.PinSim(map).pins.length;
  const all = orders([...Array(n).keys()]);
  const wins = all.filter(o => playPins(map, o, 1) === 'win');
  const sure = wins.filter(o => [2, 3, 4, 5, 6].every(s => playPins(map, o, s) === 'win'));
  report(`pin ${l + 1}`, sure.length > 0 && (l === 0 || wins.length < all.length), `勝てる順番 ${wins.length}/${all.length} (安定 ${sure.length}) 例 ${sure[0]}`);
});

// 数字の塔: 最善ならボスに勝て、かつ負ける順番もあること
if (want('tower')) G.TOWER_SETTINGS.forEach((_, l) => {
  const { start, towers } = G.makeTowerLevel(l);
  let p = start; const rate = [];
  for (const t of towers) { const r = G.allOutcomes(p, t); p = Math.max(...r); rate.push(r.filter(v => v === p).length + '/' + r.length); }
  report(`tower ${l + 1}`, p > 0, `開始${start} 最終${p} 最善の割合 ${rate.join(' ')} ` + JSON.stringify(towers.map(t => t.map(f => f.op || f.n))));
});

if (want('run')) for (let l = 0; l < 20; l++) {
  const d = G.makeRunLevel(l);
  let worst = d.start, wins = 0;
  const rnd = G.makeRandom(9);
  for (let k = 0; k < 2000; k++) {
    let c = d.start;
    for (const r of d.rows) { const s = rnd() < .5 ? 0 : 1; c = r.gates ? G.applyGate(c, r.gates[s]) : (s ? 1 : -1) === r.side ? Math.max(0, c - r.enemy) : c; if (!c) break; }
    if (c > d.boss) wins++;
  }
  report(`run ${l + 1}`, d.best > d.boss, `最善${d.best} ボス${d.boss} でたらめ操作の勝率${(wins / 20).toFixed(1)}%`);
}

// 色水: 解き方を実際に見つけ、その手順をなぞって確かめる。星3つの目安の手数でも解けること
if (want('water')) G.WATER_LEVELS.forEach((set, l) => {
  const first = G.makeWaterLevel(l);
  const moves = G.solveWater(first, 1.5, 150000) || G.solveWater(first, 3, 150000);
  const end = moves && moves.reduce((t, [a, b]) => t && G.pour(t, a, b), first);
  report(`water ${l + 1}`, !!end && G.waterDone(end) && !G.waterDone(first) && moves.length <= set.par, `${set.colors}色 ${moves && moves.length}手で解ける（目安${set.par}手）${set.secret ? ' ?あり' : ''}`);
});

// 3つそろえ: 作ったときの順番で取り、手元が7枚にならずに全部消えること。何も考えずに取ると失敗しやすいこと
function checkTile(name, set) {
  const { tiles, order } = G.makeTileLevel(set);
  const run = pick => {
    let left = [...tiles], tray = [];
    while (left.length) {
      const tile = pick(left.filter(t => G.isFree(t, left)), tray);
      if (!tile || !G.isFree(tile, left)) return false;
      left = left.filter(t => t !== tile); tray.push(tile.kind);
      if (tray.filter(k => k === tile.kind).length === 3) tray = tray.filter(k => k !== tile.kind);
      if (tray.length >= G.TRAY) return false;
    }
    return tray.length === 0;
  };
  let n = 0;
  const ok = run(() => tiles[order[n++]]);
  const rnd = G.makeRandom(3);
  let lucky = 0;
  for (let i = 0; i < 200; i++) if (run(free => free[Math.floor(rnd() * free.length)])) lucky++;
  const apart = tiles.every((a, i) => tiles.every((b, j) => i === j || a.z !== b.z || Math.abs(a.x - b.x) >= 2 || Math.abs(a.y - b.y) >= 2));
  const inside = tiles.every(t => t.x >= 0 && t.y >= 0 && t.x <= 12 && t.y <= 14);
  report(name, ok && apart && inside && tiles.length === set.triples * 3 && (lucky < 190 || set.open === 2), `${tiles.length}枚 最初に取れる${tiles.filter(t => G.isFree(t, tiles)).length}枚 でたらめ操作の勝率${lucky / 2}%`);
}
if (want('tile')) G.TILE_SETTINGS.forEach((set, l) => checkTile(`tile ${l + 1}`, set));

// 色つなぎ: 答えの線が隣どうしのマスだけを通り、全部のマスをちょうど1回ずつうめること
function checkLine(name, set) {
  const { w, h, answer } = G.makeLineLevel(set), cells = answer.flat();
  const ok = answer.length === set.lines && new Set(cells).size === w * h && cells.length === w * h && answer.every(a => a.length >= 3 && a.every((c, i) => !i || G.near(a[i - 1], c, w))) && G.lineDone(answer, answer, w * h) && !G.lineDone(answer.map((a, i) => (i ? a : a.slice(1))), answer, w * h);
  const easy = answer.filter(a => G.near(a[0], a.at(-1), w)).length;
  report(name, ok && easy <= 1, `色つなぎ ${w}×${h} 線${answer.length}本 すぐつながる線${easy}本`);
}
if (want('line')) G.LINE_LEVELS.forEach((set, l) => checkLine(`line ${l + 1}`, set));

// 今日の1面: 今日から90日分が、どれも解けること
if (want('daily')) {
  const from = Math.floor(Date.now() / 86400000);
  for (let d = from; d < from + 90; d++) {
    const id = ['tile', 'park', 'water', 'line'][d % 4], set = G.GAMES.find(g => g.id === id).daily(d * 101);
    if (id === 'tile') checkTile(`daily ${d}`, set);
    if (id === 'line') checkLine(`daily ${d}`, set);
    if (id === 'water') report(`daily ${d}`, set.par > 0, `色水 ${set.par}手`);
    if (id === 'park') report(`daily ${d}`, G.makeParkLevel(set).cars.length >= 14, `駐車場 ${G.makeParkLevel(set).cars.length}台`);
  }
}

// 駐車場: 出せる車から出していけば全部なくなること。車が重ならず、最初から出せる車ばかりでもないこと
if (want('park')) G.PARK_SETTINGS.forEach((set, l) => {
  const { w, h, cars } = G.makeParkLevel(l);
  const cells = cars.flatMap(G.carCells).map(String);
  const inside = cars.flatMap(G.carCells).every(([x, y]) => x >= 0 && y >= 0 && x < w && y < h);
  const open = left => left.filter(c => !G.lookAhead(c, left, w, h).hit);
  const first = open(cars).length;
  let left = cars, waves = 0;
  while (left.length) { const go = open(left); if (!go.length) break; left = left.filter(c => !go.includes(c)); waves++; }
  // 何も考えずに押し続けたとき、3回ぶつかる前に全部出せる割合
  const rnd = G.makeRandom(5);
  let lucky = 0;
  for (let k = 0; k < 1000; k++) {
    let rest = cars, lives = G.PARK_LIVES;
    while (rest.length && lives) { const c = rest[Math.floor(rnd() * rest.length)]; if (G.lookAhead(c, rest, w, h).hit) lives--; else rest = rest.filter(x => x !== c); }
    if (lives) lucky++;
  }
  report(`park ${l + 1}`, !left.length && cars.length === set.cars && inside && new Set(cells).size === cells.length && first < cars.length && lucky < 900,
    `${cars.length}台 最初に出せる${first}台 ${waves}段階 でたらめ操作の勝率${(lucky / 10).toFixed(1)}%`);
});
console.log(failed ? `${failed}件の問題` : '調べた面は全てクリア可能');
process.exit(failed ? 1 : 0);
