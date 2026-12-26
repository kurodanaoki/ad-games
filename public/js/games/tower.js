// 数字の塔: 自分より小さい数字の敵を倒し、その数字を吸収して強くなる
const TOWER_SETTINGS = [
  // floors: 各塔の階数 / items: 塔ごとの ×2・÷2
  { seed: 11, floors: [2, 2], items: ['', ''] },
  { seed: 22, floors: [3, 3], items: ['', '×2'] },
  { seed: 33, floors: [3, 3], items: ['×2', '×2'] },
  { seed: 44, floors: [3, 4], items: ['÷2', '×2'] },
  { seed: 55, floors: [3, 3, 4], items: ['×2', '÷2', '×2'] },
  { seed: 66, floors: [4, 4, 4], items: ['×2', '×2÷2', '÷2'] },
  { seed: 77, floors: [4, 4, 4], items: ['÷2', '×2÷2', '×2'] },
  { seed: 88, floors: [4, 4, 4], items: ['×2÷2', '×2÷2', '×2÷2'] },
  { seed: 309, floors: [4,4,4], items: ['×3','÷2','×2÷2'] },
  { seed: 321, floors: [4,4,5], items: ['×2','×2÷2','÷2'] },
  { seed: 344, floors: [4,5,4], items: ['÷2','×3÷2','×2'] },
  { seed: 360, floors: [5,4,5], items: ['×2','÷3','×2÷2'] },
  { seed: 383, floors: [4,5,5], items: ['×2÷2','×3','÷2'] },
  { seed: 405, floors: [5,5,4], items: ['×2÷3','×2','×2÷2'] },
  { seed: 423, floors: [5,5,5], items: ['×2','×2÷2','÷2'] },
  { seed: 442, floors: [5,5,5], items: ['÷2','×3÷2','×2'] },
  { seed: 465, floors: [5,5,5], items: ['×2÷2','×2÷2','×3'] },
  { seed: 491, floors: [5,5,5], items: ['×3÷3','÷2','×2÷2'] },
  { seed: 511, floors: [5,5,5], items: ['×2÷2','×3÷2','×2÷3'] },
  { seed: 520, floors: [5,5,5], items: ['×2×2÷2','×2÷2','×3÷2'] },
];

// 1つの階に入った後の強さ。負けるなら 0
function enterFloor(power, floor) {
  if (floor.op) return floor.op[0] === '×' ? power * floor.op[1] : Math.floor(power / floor.op[1]);
  return power > floor.n ? power + floor.n : 0;
}

// 塔を全部片づける順番をすべて試し、最後の強さの一覧を返す（0は負け）
function allOutcomes(power, floors) {
  if (power === 0) return [0];
  if (floors.length === 0) return [power];
  const results = [];
  floors.forEach((f, i) => {
    results.push(...allOutcomes(enterFloor(power, f), floors.filter((_, j) => j !== i)));
  });
  return results;
}

function makeTowerLevel(level) {
  const set = TOWER_SETTINGS[level];
  const random = makeRandom(set.seed);
  const shuffle = a => a.map(v => [random(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const start = 6 + Math.floor(random() * 5);
  let power = start;
  const towers = set.floors.map((count, t) => {
    const ops = set.items[t].match(/[×÷]\d/g) || [];
    const order = shuffle([...ops, ...Array(count - ops.length).fill('enemy')]);
    let p = power;
    // 「この順なら必ず勝てる」道を1本決め、その道に合わせて敵の数字を作る
    const floors = order.map(kind => {
      const f = kind === 'enemy' ? { n: Math.max(1, Math.floor(p * (0.5 + random() * 0.45))) } : { op: kind };
      p = enterFloor(p, f);
      return f;
    });
    power = Math.max(...allOutcomes(power, floors)); // 次の塔は最善で来た強さを基準にする
    return shuffle(floors);
  });
  towers.push([{ n: Math.floor(power * 0.93), boss: true }]);
  return { start, towers };
}

GAMES.push({
  id: 'tower', name: '数字の塔', about: '自分より小さい敵を倒して強くなる',
  levels: TOWER_SETTINGS.length,
  art: `<rect width="200" height="200" fill="#5cc6f0"/><path d="M0 60q30-24 60 0t60-6 80 6v140H0z" fill="#9adff8"/><path d="M0 168h200v32H0z" fill="#58a63f"/><path d="M104 20h12v10h14V20h14v10h14V20h14v10h12V20h0v154h-80z" fill="#8f7f9c"/><path d="M112 40h64v58h-64zM112 106h64v62h-64z" fill="#f4e3bd"/><g transform="translate(121 38) scale(.78)">${SPRITES.enemy}</g><g transform="translate(121 106) scale(.78)">${SPRITES.enemy}</g><g transform="translate(18 108)">${SPRITES.hero}</g><g fill="#fff" font-family="M PLUS Rounded 1c,sans-serif" font-weight="900" font-size="17" text-anchor="middle"><rect x="122" y="80" width="44" height="20" rx="6" fill="#1d2140"/><text x="144" y="96">12</text><rect x="122" y="149" width="44" height="20" rx="6" fill="#1d2140"/><text x="144" y="165">7</text><rect x="26" y="86" width="44" height="22" rx="6" fill="#1668c9"/><text x="48" y="103">9</text></g>`,

  start(stage, level, api) {
    const { start, towers } = makeTowerLevel(level);
    // 一番うまく進んだときの最後の強さ。星の数を決めるのに使う
    const best = towers.reduce((p, t) => Math.max(...allOutcomes(p, t)), start);
    let hinted = false, power = start, now = 0, busy = false, timer = 0;
    let here = 'start'; // 主人公がいる階
    stage.className = 'tower';
    const town = document.createElement('div');
    town.className = 'town';
    town.style.setProperty('--n', Math.max(...towers.map(t => t.length))); // 一番高い塔が画面に収まるよう、CSSで1階の高さを決める
    stage.append(town);

    const label = f => f.op ? `<span class="op ${f.op[0] === '÷' ? 'bad' : ''}">${f.op}</span>`
      : SPRITES[f.boss ? 'boss' : 'enemy'] + `<span>${f.n}</span>`;
    const me = () => SPRITES.hero + `<span>${power}</span>`;

    function render() {
      town.innerHTML = `<div class="col"><div class="floor ${here === 'start' ? 'me' : 'empty'}">${here === 'start' ? me() : ''}</div></div>` +
        towers.map((floors, t) => `<div class="col ${t === now ? 'now' : ''}">` + floors.map((f, i) => {
          if (here === f) return `<div class="floor me empty hit">${me()}</div>`;
          if (f.done) return '<div class="floor empty"></div>';
          const name = f.op || (f.boss ? 'ボス ' : '敵 ') + f.n;
          return `<button type="button" class="floor" data-t="${t}" data-i="${i}" aria-label="${name}" ${t === now ? '' : 'disabled'}>${label(f)}</button>`;
        }).join('') + '</div>').join('');
    }

    // 負け。勝てなかった階を赤く揺らして見せてから、結果を出す
    function fail(text, floors) {
      busy = true;
      sound('bump');
      floors.forEach(b => b.classList.add('lost'));
      timer = setTimeout(() => api.lose(text), 900);
    }
    // 主人公が相手の階へ跳び、はね返される
    function bounce(btn) {
      const hero = town.querySelector('.me svg'), a = hero.getBoundingClientRect(), b = btn.getBoundingClientRect();
      if (calm()) return;
      hero.animate([{ transform: 'none' }, { transform: `translate(${b.x + b.width / 2 - a.x - a.width / 2}px,${b.bottom - a.bottom}px)`, offset: 0.4 }, { transform: 'none' }], { duration: 500, easing: 'ease-out' });
    }

    town.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || busy) return;
      const f = towers[btn.dataset.t][btn.dataset.i], at = btn.getBoundingClientRect();
      const next = enterFloor(power, f);
      if (next === 0) {
        bounce(btn);
        fail(f.op ? '強さが0になりました。' : `強さ${power}では、${f.boss ? 'ボス' : '敵'}の${f.n}に勝てません。`, [btn]);
        return;
      }
      sound(f.op ? (f.op[0] === '×' ? 'good' : 'bad') : 'hit');
      power = next; f.done = true; here = f;
      if (towers[now].every(g => g.done)) now++;
      render();
      focusNear(town, at);
      const left = (towers[now] || []).filter(g => !g.done);
      // 勝てる階が1つも残っていなければ、そこで終わりにする。黙っていると、いつまでも考え続けてしまう
      if (left.length && left.every(g => enterFloor(power, g) === 0)) {
        const weak = Math.min(...left.filter(g => g.n).map(g => g.n));
        fail(weak < Infinity ? `強さ${power}では、${left[0].boss ? 'ボス' : '残りの一番弱い敵'}の${weak}に勝てません。` : 'この先へ進むと、強さが0になります。', town.querySelectorAll('button:not(:disabled)'));
      }
      if (now === towers.length) { busy = true; timer = setTimeout(() => api.win(`強さ${power}で塔を制覇しました。最高は${best}です。`, Math.max(1, (power >= best ? 3 : power >= best * 0.985 ? 2 : 1) - (hinted ? 1 : 0))), 450); }
    };

    api.onHint(() => {
      if (busy) return;
      // 残りの階のうち、最後に一番強くなれるものを光らせる
      const left = towers[now].filter(f => !f.done);
      const result = f => Math.max(...allOutcomes(enterFloor(power, f), left.filter(g => g !== f)));
      const f = left.reduce((a, b) => (result(b) > result(a) ? b : a));
      if (result(f) === 0) { api.status('ここからは勝てません。「やり直す」を押しましょう。'); return; }
      hinted = true;
      town.querySelector(`[data-t="${now}"][data-i="${towers[now].indexOf(f)}"]`).classList.add('hint');
    });
    api.status(level === 0 ? '自分より小さい数字の敵を押すと、その数字だけ強くなります。塔を空にすると次へ進めます。'
      : level === 1 ? '×2は強さが2倍になります。いつ取るかが大事です。'
      : level === 3 ? '÷2は強さが半分になります。塔を空にするには必ず通ります。'
      : 'ボスより大きい数字になる順番を探しましょう。');
    render();
    return () => clearTimeout(timer);
  },
});
