// 全ての面がクリアできるかを確かめる。実行: node tests/check.js
// 1本だけ調べるとき: node tests/check.js pin（tower / run / water も同じ）
// ピン抜きの1面だけ: node tests/check.js pin 8
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
const code = ['common.js', 'games/pin.js', 'games/tower.js', 'games/run.js', 'games/water.js'].map(read).join('\n');
const G = vm.runInThisContext(`(()=>{${code};return {PIN_LEVELS,PinSim,makeRandom,makeTowerLevel,allOutcomes,makeRunLevel,applyGate,makeWaterLevel,pour,waterDone,TOWER_SETTINGS,WATER_LEVELS}})()`);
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

if (want('run')) for (let l = 0; l < 8; l++) {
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

// 色水: 深さ優先探索で解を探す
if (want('water')) G.WATER_LEVELS.forEach((_, l) => {
  const seen = new Set();
  const stack = [[G.makeWaterLevel(l), 0]];
  let found = -1;
  const already = G.waterDone(stack[0][0]);
  while (stack.length && seen.size < 300000) {
    const [t, d] = stack.pop();
    if (G.waterDone(t)) { found = d; break; }
    const key = t.map(a => a.join('')).sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    for (let a = 0; a < t.length; a++) for (let b = 0; b < t.length; b++) { const n = G.pour(t, a, b); if (n) stack.push([n, d + 1]); }
  }
  report(`water ${l + 1}`, found > 0 && !already, `解あり (${found}手の例)`);
});
console.log(failed ? `${failed}件の問題` : '調べた面は全てクリア可能');
process.exit(failed ? 1 : 0);
