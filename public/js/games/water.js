// 色水ソート: 同じ色を1本の試験管にまとめる
const WATER_LEVELS = [
  { colors: 2, seed: 3 }, { colors: 3, seed: 5 }, { colors: 4, seed: 9 }, { colors: 5, seed: 14 },
  { colors: 5, seed: 21 }, { colors: 6, seed: 27 }, { colors: 7, seed: 33 }, { colors: 8, seed: 41 },
];
const FULL = 4; // 試験管1本に入る段数
const INKS = ['#ff5a4f', '#4aa8ff', '#ffd02e', '#4cc96a', '#c78bf5', '#ff9ccb', '#ff9838', '#9fb0bd'];
const MARKS = ['●', '▲', '■', '★', '◆', '♥', '✚', '◎']; // 色だけに頼らず見分けるための印

function makeWaterLevel(level) {
  const { colors, seed } = WATER_LEVELS[level];
  const random = makeRandom(seed);
  const all = [];
  for (let c = 0; c < colors; c++) for (let i = 0; i < FULL; i++) all.push(c);
  // 後ろから順にランダムな位置と入れ替える（フィッシャー–イェーツのシャッフル）
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const tubes = [];
  for (let i = 0; i < colors; i++) tubes.push(all.slice(i * FULL, i * FULL + FULL));
  tubes.push([], []); // 空の試験管を2本足す
  return tubes;
}

// 注いだ後の状態を返す。注げないなら null（配列の末尾が一番上の段）
function pour(tubes, from, to) {
  if (from === to || !tubes[from].length || tubes[to].length === FULL) return null;
  const color = tubes[from].at(-1);
  if (tubes[to].length && tubes[to].at(-1) !== color) return null;
  const next = tubes.map(t => [...t]);
  while (next[from].at(-1) === color && next[to].length < FULL) next[to].push(next[from].pop());
  return next;
}
const waterDone = tubes => tubes.every(t => !t.length || (t.length === FULL && t.every(c => c === t[0])));

GAMES.push({
  id: 'water', name: '色水ソート', about: '同じ色を1本にまとめる',
  levels: WATER_LEVELS.length,
  art: `<rect width="200" height="200" fill="#d9f3ec"/><path d="M0 166h200v34H0z" fill="#8a5a3c"/><path d="M0 166h200v8H0z" fill="#b27a53"/>` +
    [[22, [0, 1, 2, 1]], [80, [3, 3, 0]], [138, [2, 1, 3, 0]]].map(([x, t]) =>
      `<clipPath id="t${x}"><path d="M${x} 30h40v114a20 20 0 0 1-40 0z"/></clipPath><path d="M${x} 30h40v114a20 20 0 0 1-40 0z" fill="#fff"/><g clip-path="url(#t${x})">` +
      t.map((c, i) => `<path d="M${x} ${134 - i * 30}h40v30h-40z" fill="${INKS[c]}"/>`).join('') +
      `<path d="M${x + 6} 30h6v140h-6z" fill="#ffffff80"/></g><path d="M${x} 30v114a20 20 0 0 0 40 0V30M${x - 5} 30h50" fill="none" stroke="#1d2140" stroke-width="5" stroke-linecap="round"/>`).join(''),

  start(stage, level, api) {
    let tubes = makeWaterLevel(level);
    let picked = null, over = false, timer = 0;
    const history = []; // 1手ごとの状態を積み、「1手戻す」で取り出す
    stage.className = 'water';
    stage.innerHTML = '<div class="tubes"></div><button type="button" class="tool" id="undo">1手戻す</button>';
    const box = stage.firstChild, undo = stage.lastChild;
    box.style.gridTemplateColumns = `repeat(${tubes.length > 5 ? Math.ceil(tubes.length / 2) : tubes.length},minmax(0,1fr))`;
    api.status('試験管を選び、注ぎ先を押します。上の色が同じか、空の試験管に注げます。');

    function render() {
      box.innerHTML = tubes.map((t, i) => {
        const name = t.length ? '上から ' + [...t].reverse().map(c => MARKS[c]).join(' ') : '空';
        return `<button type="button" class="tube ${picked === i ? 'up' : ''}" data-i="${i}" aria-pressed="${picked === i}" aria-label="試験管${i + 1} ${name}">` +
          t.map(c => `<i style="background:${INKS[c]}">${MARKS[c]}</i>`).join('') + '</button>';
      }).join('');
      undo.disabled = !history.length || over;
    }

    box.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || over) return;
      const i = Number(btn.dataset.i);
      if (picked === null) {
        if (tubes[i].length) { picked = i; sound('tap'); }
      } else {
        const next = pour(tubes, picked, i);
        if (next) { history.push(tubes); tubes = next; picked = null; sound('pour'); }
        else picked = picked === i || !tubes[i].length ? null : i; // 注げないときは選び直しとみなす
      }
      if (waterDone(tubes)) { over = true; timer = setTimeout(() => api.win(`${history.length}手でそろいました。`), 350); }
      render();
      box.children[i].focus({ preventScroll: true });
    };
    undo.onclick = () => { tubes = history.pop(); picked = null; render(); };
    render();
    return () => clearTimeout(timer);
  },
});
