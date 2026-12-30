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
    let hinted = false, power = start, now = 0, busy = false;
    let here = 'start'; // 主人公がいる階
    const timers = [], history = [];
    const later = (work, ms) => timers.push(setTimeout(work, ms));
    let land = null; // 主人公が跳んでいる途中なら、着地したときにすること
    stage.className = 'tower';
    const town = document.createElement('div');
    town.className = 'town';
    town.style.setProperty('--n', Math.max(...towers.map(t => t.length))); // 一番高い塔が画面に収まるよう、CSSで1階の高さを決める
    stage.append(town);

    const label = f => f.op ? `<span class="op ${f.op[0] === '÷' ? 'bad' : ''}">${f.op}</span>`
      : SPRITES[f.boss ? 'boss' : 'enemy'] + `<span>${f.n}</span>`;
    // 強くなるほど、体も大きくなる
    const me = () => `<div class="hero" style="--grow:${Math.min(1.3, 1 + Math.log2(Math.max(1, power / start)) * .045)}">${SPRITES.hero}</div><span>${power}</span>`;

    function render() {
      town.innerHTML = `<div class="col"><div class="floor ${here === 'start' ? 'me' : 'empty'}">${here === 'start' ? me() : ''}</div></div>` +
        towers.map((floors, t) => `<div class="col ${t === now ? 'now' : t < now ? 'clear' : ''}">` + floors.map((f, i) => {
          if (here === f) return `<div class="floor me empty">${me()}</div>`;
          if (f.done) return '<div class="floor empty"></div>';
          const name = f.op || (f.boss ? 'ボス ' : '敵 ') + f.n;
          return `<button type="button" class="floor" data-t="${t}" data-i="${i}" aria-label="${name}" ${t === now ? '' : 'disabled'}>${label(f)}</button>`;
        }).join('') + '</div>').join('');
    }
    const count = () => api.meter(['強さ', power], [`最高の${best}`], (now + (towers[now] ? towers[now].filter(f => f.done).length / towers[now].length : 0)) / towers.length);
    const left = () => towers[now].filter(f => !f.done);
    // この状態から、最後のボスまで倒せるか
    const canWin = (p, floors, t) => towers.slice(t + 1).reduce((q, next) => (q ? Math.max(...allOutcomes(q, next)) : 0), Math.max(...allOutcomes(p, floors))) > 0;

    // 負け。勝てなかった階を赤く揺らして見せてから、結果を出す。戻るときは、まだ勝てる所まで戻す
    function fail(text, floors, ready = 900) {
      busy = true;
      later(() => { sound('bump'); jolt(town, 7, 0); floors.forEach(b => b.classList.add('lost')); }, ready - 900);
      let n = history.length;
      while (n > 0 && !canWin(history[n - 1].power, history[n - 1].left, history[n - 1].now)) n--;
      const steps = history.length - n + 1;
      later(() => api.lose(text, { show: floors[0], steps, back() {
        const h = history[Math.max(0, n - 1)]; history.length = Math.max(0, n - 1);
        power = h.power; now = h.now; here = h.here; busy = false;
        towers.forEach(t => t.forEach(f => { f.done = h.done.has(f); }));
        render(); count(); bump(town.querySelector('.hero'));
      } }), ready);
    }
    // 主人公が相手の階へ跳び、はね返される
    function bounce(btn) {
      const hero = town.querySelector('.me .hero'), a = hero.getBoundingClientRect(), b = btn.getBoundingClientRect();
      const x = b.x + b.width / 2 - a.x - a.width / 2, y = b.bottom - a.bottom;
      hero.animate([{ transform: 'none', easing: 'ease-out' }, { transform: `translate(${x * .5}px,${y * .5 - 40}px) scale(1.1)`, offset: .2, easing: 'ease-in' }, { transform: `translate(${x}px,${y}px)`, offset: .4 }, { transform: `translate(${x * .4}px,${y * .4 - 30}px) rotate(-200deg)`, offset: .7 }, { transform: 'rotate(-360deg)' }], { duration: 640 });
      later(() => {
        const [mx, my] = mid(btn);
        burst(mx, my, { n: 14, colors: ['#fff', '#ffd24a'], kind: 'star', speed: 260, size: 13, fall: 0 }); ring(mx, my, '#ff5043', 52, 9);
        bump(btn.querySelector('svg,span'), 1.35, 260);
      }, 250);
    }

    town.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || busy) return;
      if (land) land(); // 前の一跳びが終わる前に押したら、先に着地させる
      const f = towers[btn.dataset.t][btn.dataset.i], at = btn.getBoundingClientRect(), before = power;
      const next = enterFloor(power, f);
      history.push({ power, now, here, left: left(), done: new Set(towers.flat().filter(g => g.done)) });
      api.moved();
      if (next === 0) {
        const slow = !calm();
        if (slow) { bounce(btn); sound('jump'); }
        fail(f.op ? '強さが0になりました。' : `強さ${power}では、${f.boss ? 'ボス' : '敵'}の${f.n}に勝てません。`, [btn], slow ? 1150 : 900);
        return;
      }
      const hero = town.querySelector('.me .hero').getBoundingClientRect(), old = now;
      power = next; f.done = true; here = f;
      if (towers[now].every(g => g.done)) now++;
      render(); count();
      focusNear(town, at);

      // 判定はここまでで済んでいる。ここからは、跳ぶ → はじける → 数え上がる、を見せる
      const cell = town.querySelector('.me'), number = cell.querySelector('span'), up = power > before;
      const hit = () => {
        land = null;
        if (!cell.isConnected) return;
        cell.querySelector('.ghost')?.remove();
        const [x, y] = mid(cell);
        if (f.op) {
          sound(up ? 'good' : 'bad', up ? 1.2 : 1);
          if (up) burst(x, y, { n: 18, colors: ['#c5ff8f', '#fff', '#8fe04e'], kind: 'star', speed: 240, size: 12, fall: 0 }); else jolt(cell, 5, 0);
          ring(x, y, up ? '#c5ff8f' : '#ff8a80', 48);
        } else {
          sound('hit', f.boss ? .7 : 1);
          burst(x, y, { n: f.boss ? 44 : 20, colors: ['#e0457f', '#ff96bb', '#fff1c9'], speed: f.boss ? 420 : 280, size: f.boss ? 11 : 8, life: .6, area: 12 });
          smoke(x, y + 14, 5, '#fff');
          jolt(town, f.boss ? 9 : 3, f.boss ? 6 : 2);
        }
        say(f.op || `＋${f.n}`, x, y - 34, up ? '#ffe27a' : '#ffb3ab', f.boss ? 34 : 24);
        bump(cell.querySelector('.hero'), up ? 1.3 : .75, 260);
        number.style.visibility = '';
        countUp(number, before, power, 320); bump(number, up ? 1.45 : .7, 320);
        if (now > old && now < towers.length) later(() => { // 塔が1つ片づいた
          const done = town.children[old + 1]; sound('match', 1.2);
          burst(mid(done)[0], done.getBoundingClientRect().top, { n: 16, colors: ['#ffcf2e', '#fff'], kind: 'star', speed: 220, size: 12, fall: 0 });
        }, 200);
      };
      if (calm()) hit();
      else {
        number.textContent = before; number.style.visibility = 'hidden'; // 着地までは、倒す相手だけを見せる
        if (!f.op) cell.insertAdjacentHTML('beforeend', `<div class="ghost">${SPRITES[f.boss ? 'boss' : 'enemy']}</div>`);
        else cell.insertAdjacentHTML('beforeend', `<div class="ghost">${label(f)}</div>`);
        fly(cell.querySelector('.hero'), hero, { ms: 230, arc: 46, grow: .15 });
        sound('jump');
        const timer = setTimeout(hit, 190); timers.push(timer);
        land = () => { clearTimeout(timer); hit(); };
      }

      if (now === towers.length) {
        busy = true;
        later(() => { const h = town.querySelector('.hero'); if (h) h.innerHTML = SPRITES.happy; h?.classList.add('joy'); }, 350);
        const stars = power >= best ? 3 : power >= best * 0.985 ? 2 : 1, less = hinted && stars > 1;
        api.win(`強さ${power}で塔を制覇しました。最高は${best}です。`, stars - less, { after: 1000, hinted: less });
        return;
      }
      // 勝てる階が1つも残っていなければ、そこで終わりにする。黙っていると、いつまでも考え続けてしまう
      const rest = left();
      if (rest.every(g => enterFloor(power, g) === 0)) {
        const weak = Math.min(...rest.filter(g => g.n).map(g => g.n));
        fail(weak < Infinity ? `強さ${power}では、${rest[0].boss ? 'ボス' : '残りの一番弱い敵'}の${weak}に勝てません。` : 'この先へ進むと、強さが0になります。', [...town.querySelectorAll('button:not(:disabled)')], calm() ? 900 : 1500);
      }
    };

    // 残りの階のうち、最後に一番強くなれるもの
    function bestFloor() {
      const result = f => Math.max(...allOutcomes(enterFloor(power, f), left().filter(g => g !== f)));
      const f = left().reduce((a, b) => (result(b) > result(a) ? b : a));
      return result(f) ? town.querySelector(`[data-t="${now}"][data-i="${towers[now].indexOf(f)}"]`) : null;
    }
    api.onHint(() => {
      if (busy) return;
      const btn = bestFloor();
      if (!btn) { api.status('ここからは勝てません。「やり直す」を押してください。'); return; }
      hinted = true;
      btn.classList.add('hint'); api.point([btn]);
    });
    api.guide(() => (busy ? null : [bestFloor()].filter(Boolean)));
    if (level === 0) api.status('自分より小さい数字の敵を押すと、その数だけ強くなります。');
    else if (level === 1) api.status('×2は強さが2倍になります。いつ取るかが大事です。');
    else if (level === 3) api.status('÷2は強さが半分になります。塔を空にするには必ず通ります。');
    else count();
    render();
    return () => timers.forEach(clearTimeout);
  },
});
