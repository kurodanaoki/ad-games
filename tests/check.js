// 全ての面がクリアできるかを確かめる。実行: node tests/check.js
// 1本だけ調べるとき: node tests/check.js pin（tower / run / water / park / tile / line / daily も同じ）
// ピン抜きの1面だけ: node tests/check.js pin 8
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8');
const code = ['scenes.js', 'common.js', 'games/pin.js', 'games/tower.js', 'games/run.js', 'games/water.js', 'games/park.js', 'games/tile.js', 'games/line.js'].map(read).join('\n');
const G = vm.runInThisContext(`(()=>{${code};return {PIN_LEVELS,PIN_STARS,PinSim,makeRandom,makeTowerLevel,allOutcomes,makeRunLevel,applyGate,makeWaterLevel,pour,waterDone,TOWER_SETTINGS,WATER_LEVELS,PARK_SETTINGS,PARK_LIVES,makeParkLevel,lookAhead,carCells,solveWater,LINE_LEVELS,makeLineLevel,lineDone,near,TILE_SETTINGS,TRAY,makeTileLevel,isFree,solveTile,GAMES}})()`);
let failed = 0;
const only = process.argv[2];
const want = name => !only || only === name;
const report = (name, ok, info) => { if (!ok) failed++; console.log(ok ? 'OK' : 'NG', name, info); };

// 難しさの目安。from 面までは100%近く、最後の面で last% になるよう、まっすぐ下げる
const goalRate = (l, from, last) => l < from ? 100 : 95 - (95 - last) * (l - from) / (19 - from);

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
// 結果の札が出るまで流したときに、届いた金貨の枚数。負けたら0
function pinGold(map, order, seed) {
  const s = new G.PinSim(map, G.makeRandom(seed));
  for (const k of order) {
    s.pull(s.pins[k]);
    for (let i = 0; i < 1200 && !s.result; i++) s.step();
    if (s.result) break;
  }
  if (s.result !== 'win') return 0;
  while (!s.settled()) s.step();
  return s.collected;
}
if (want('pin')) G.PIN_LEVELS.forEach((map, l) => {
  if (process.argv[3] && Number(process.argv[3]) !== l + 1) return;
  if (map.split('\n').some(r => r.length !== 12)) report(`pin ${l + 1}`, false, '横幅が12でない');
  const n = new G.PinSim(map).pins.length;
  const all = orders([...Array(n).keys()]);
  const wins = all.filter(o => playPins(map, o, 1) === 'win');
  const sure = wins.filter(o => [2, 3, 4, 5, 6].every(s => playPins(map, o, s) === 'win'));
  // 星3つは、乱数を20通り変えても必ず取れる順番がある枚数にする（4通りでは、3割は運で届かない面を見逃した）
  const three = G.PIN_STARS[l], star = sure.find(o => Array.from({ length: 20 }, (_, i) => i + 1).every(s => pinGold(map, o, s) >= three));
  const ok = sure.length > 0 && (l === 0 || wins.length < all.length) && star && three >= new G.PinSim(map).need;
  report(`pin ${l + 1}`, ok, `勝てる順番 ${wins.length}/${all.length} (安定 ${sure.length}) 例 ${sure[0]} 星3つ(${three}枚)の順番 ${star}`);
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
  const rnd = G.makeRandom(9), side = () => (rnd() < .5 ? 0 : 1);
  const enter = (c, r, s) => r.gates ? G.applyGate(c, r.gates[s]) : Math.max(0, c - r.enemies[s]);
  // pick(段) で左右を選ぶ人が、2000回遊んで勝つ割合（%）
  const rate = pick => { let wins = 0; for (let k = 0; k < 2000; k++) if (d.rows.reduce((c, r) => enter(c, r, pick(r)), d.start) > d.boss) wins++; return wins / 20; };
  // 考えずに、青いゲートと少ない方の敵を選ぶだけの人。両方青なら、どちらかをでたらめに選ぶ
  const blue = rate(r => { const [a, b] = r.gates ? r.gates.map(g => (/[+×]/.test(g) ? 1 : 0)) : r.enemies.map(n => -n); return a === b ? side() : a > b ? 0 : 1; });
  const most = d.rows.reduce((c, r) => Math.max(enter(c, r, 0), enter(c, r, 1)), d.start), goal = goalRate(l, 5, 20);
  report(`run ${l + 1}`, most === d.best && d.best > d.boss && Math.abs(blue - goal) < 6, `最善${d.best} ボス${d.boss} でたらめ操作の勝率${rate(side).toFixed(1)}% 青を選ぶだけの人の勝率${blue.toFixed(1)}%（目安${goal.toFixed(0)}%）`);
}

// 色水: 解き方を実際に見つけ、その手順をなぞって確かめる。星3つの目安の手数でも解けること
if (want('water')) G.WATER_LEVELS.forEach((set, l) => {
  const first = G.makeWaterLevel(l);
  const moves = G.solveWater(first, 1.5, 150000) || G.solveWater(first, 3, 150000);
  const end = moves && moves.reduce((t, [a, b]) => t && G.pour(t, a, b), first);
  report(`water ${l + 1}`, !!end && G.waterDone(end) && !G.waterDone(first) && moves.length <= set.par, `${set.colors}色 ${moves && moves.length}手で解ける（目安${set.par}手）${set.secret ? ' ?あり' : ''}`);
});

// 3つそろえ: 作ったときの順番で取り、手元が7枚にならずに全部消えること。何も考えずに取ると失敗しやすいこと
// goal を渡すと、よく考えて取る人の勝率がその目安に近いことと、途中の盤からヒントで取り切れることも確かめる
function checkTile(name, set, goal) {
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
  let more = '', fair = true;
  if (goal) {
    // 手元の枚数と、いま取れる枚数を見て選ぶ人
    const think = G.makeRandom(77), count = (list, k) => list.filter(x => (x.kind ?? x) === k).length;
    const careful = (free, tray) => free.map(t => { const have = count(tray, t.kind), see = count(free, t.kind);
      return [(have === 2 ? 100 : 0) + (have + see >= 3 ? 50 : 0) + have * 10 + see + think() * 2, t]; }).reduce((a, b) => (b[0] > a[0] ? b : a))[1];
    let wins = 0;
    for (let i = 0; i < 200; i++) if (run(careful)) wins++;
    // その人が途中まで進めた盤で、ヒントの順番を探す。見つかった順番は、必ず取り切れること
    let found = 0, right = true;
    for (let i = 0; i < 10; i++) {
      let left = [...tiles], tray = [];
      const take = t => { left = left.filter(x => x !== t); tray.push(t); if (count(tray, t.kind) === 3) tray = tray.filter(x => x.kind !== t.kind); };
      while (left.length > tiles.length * (0.4 + i * 0.05) && tray.length < 4) take(careful(left.filter(t => G.isFree(t, left)), tray));
      const way = G.solveTile(left, [], tray, 1000);
      if (!way) continue;
      found++;
      for (const t of way) { if (!G.isFree(t, left) || !left.includes(t)) right = false; take(t); if (tray.length >= G.TRAY) right = false; }
      if (left.length || tray.length) right = false;
    }
    fair = Math.abs(wins / 2 - goal) <= 8 && right && found >= 7;
    more = ` 考える人の勝率${wins / 2}%（目安${goal.toFixed(0)}%） 途中からのヒント${found}/10`;
  }
  const apart = tiles.every((a, i) => tiles.every((b, j) => i === j || a.z !== b.z || Math.abs(a.x - b.x) >= 2 || Math.abs(a.y - b.y) >= 2));
  const inside = tiles.every(t => t.x >= 0 && t.y >= 0 && t.x <= 12 && t.y <= 14);
  report(name, ok && fair && apart && inside && tiles.length === set.triples * 3 && (lucky < 190 || set.open === 2), `${tiles.length}枚 最初に取れる${tiles.filter(t => G.isFree(t, tiles)).length}枚 でたらめ操作の勝率${lucky / 2}%${more}`);
}
if (want('tile')) G.TILE_SETTINGS.forEach((set, l) => checkTile(`tile ${l + 1}`, set, goalRate(l, 6, 40)));

// 色つなぎ: 答えの線が隣どうしのマスだけを通り、全部のマスをちょうど1回ずつうめること
function checkLine(name, set) {
  const { w, h, answer } = G.makeLineLevel(set), cells = answer.flat();
  const ok = answer.length === set.lines && new Set(cells).size === w * h && cells.length === w * h && answer.every(a => a.length >= 3 && a.every((c, i) => !i || G.near(a[i - 1], c, w))) && G.lineDone(answer, answer, w * h) && !G.lineDone(answer.map((a, i) => (i ? a : a.slice(1))), answer, w * h);
  const easy = answer.filter(a => G.near(a[0], a.at(-1), w)).length;
  report(name, ok && easy <= 1, `色つなぎ ${w}×${h} 線${answer.length}本 すぐつながる線${easy}本`);
}
if (want('line')) G.LINE_LEVELS.forEach((set, l) => checkLine(`line ${l + 1}`, set));

// 今日の1面: 今日から90日分と、曜日で難しさを変え始める日から90日分が、どれも解けること。
// 曜日ごとの大きさが決めた範囲にあり、月曜から土曜へ向けて難しくなること
if (want('daily')) {
  const main = read('main.js'), HARD = JSON.parse(main.match(/DAY_HARD = (\[[^\]]+\])/)[1]), WEEK_DAY = Date.parse(main.match(/WEEK_DAY = '([^']+)'/)[1]) / 86400000;
  const now = Math.floor(Date.now() / 86400000), days = new Set([now, WEEK_DAY].flatMap(from => Array.from({ length: 90 }, (_, i) => from + i)));
  const size = {}; // ゲームごとの、難しさ0〜5の大きさ（枚数、台数、色の数、マスの数）
  report('曜日の難しさ', HARD.length === 7 && HARD.slice(1).every((h, i) => h === i), `日月火水木金土 ${HARD}`);
  for (const d of [...days].sort((a, b) => a - b)) {
    const id = ['tile', 'park', 'water', 'line'][d % 4], hard = d >= WEEK_DAY ? HARD[(d + 4) % 7] : undefined, set = G.GAMES.find(g => g.id === id).daily(d * 101, hard);
    const name = `daily ${d}${hard === undefined ? '' : ` 難しさ${hard}`}`;
    let big;
    if (id === 'tile') { checkTile(name, set); big = set.triples * 3; }
    if (id === 'line') { checkLine(name, set); big = set.w * set.h; }
    if (id === 'water') { report(name, set.par > 0, `色水 ${set.colors}色 ${set.par}手`); big = set.colors; }
    if (id === 'park') { const { w, h, cars } = G.makeParkLevel(set); big = cars.length; let left = cars; for (let go; (go = left.filter(c => !G.lookAhead(c, left, w, h).hit)).length;) left = left.filter(c => !go.includes(c)); report(name, !left.length && (hard !== undefined || big >= 14), `駐車場 ${big}台`); }
    if (hard !== undefined) ((size[id] ||= [])[hard] ||= []).push(big);
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  for (const [id, by] of Object.entries(size)) { const m = by.map(mean); report(`曜日 ${id}`, m.length === 6 && m.every((v, i) => !i || v >= m[i - 1]) && m[5] > m[0], `難しさ0〜5の大きさ ${m.map(v => v.toFixed(1)).join(' ')}`); }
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
