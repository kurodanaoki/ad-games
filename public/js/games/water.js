// 色水ソート: 同じ色を1本の試験管にまとめる
// colors: 色の数 / seed: 並びを決める種 / par: 星3つの目安の手数 / secret: 下の段の色を隠す
const WATER_LEVELS = [
  { colors: 2, seed: 3, par: 6 }, { colors: 3, seed: 5, par: 10 }, { colors: 4, seed: 9, par: 15 }, { colors: 5, seed: 14, par: 16 },
  { colors: 5, seed: 21, par: 13 }, { colors: 6, seed: 27, par: 20 }, { colors: 7, seed: 33, par: 24 }, { colors: 8, seed: 41, par: 27 },
  { colors: 4, seed: 101, par: 15 }, { colors: 4, seed: 104, par: 15 }, { colors: 5, seed: 111, par: 19 },
  { colors: 5, seed: 112, par: 22, secret: true }, { colors: 6, seed: 117, par: 22 }, { colors: 6, seed: 123, par: 21 },
  { colors: 6, seed: 126, par: 28, secret: true }, { colors: 6, seed: 128, par: 22 }, { colors: 7, seed: 133, par: 24 },
  { colors: 7, seed: 136, par: 32, secret: true }, { colors: 7, seed: 143, par: 26 }, { colors: 7, seed: 145, par: 28 },
  { colors: 7, seed: 150, par: 31, secret: true }, { colors: 8, seed: 152, par: 30 }, { colors: 8, seed: 157, par: 30 },
  { colors: 8, seed: 162, par: 34, secret: true }, { colors: 8, seed: 164, par: 31 }, { colors: 8, seed: 169, par: 29 },
  { colors: 8, seed: 173, par: 33, secret: true }, { colors: 8, seed: 177, par: 29 }, { colors: 8, seed: 183, par: 31 },
  { colors: 8, seed: 187, par: 34, secret: true },
];
const FULL = 4; // 試験管1本に入る段数
const INKS = ['#ff5a4f', '#4aa8ff', '#ffd02e', '#4cc96a', '#c78bf5', '#ff9ccb', '#ff9838', '#9fb0bd'];
const MARKS = ['●', '▲', '■', '★', '◆', '♥', '✚', '◎']; // 色だけに頼らず見分けるための印

function makeWaterLevel(level) {
  const { colors, seed } = typeof level === 'object' ? level : WATER_LEVELS[level];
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

// 解き方を探す。「あと最低何回くっつける必要があるか」が少ない状態から順に調べる（A*探索）
// weight が1なら最短の手数、大きいほど早く見つかる代わりに遠回りになる。見つからなければ null
function solveWater(start, weight = 1, limit = 60000) {
  const blocks = tubes => tubes.reduce((n, t) => n + t.filter((c, i) => i === 0 || c !== t[i - 1]).length, 0);
  const colors = new Set(start.flat()).size;
  const key = tubes => tubes.map(t => t.join('')).sort().join('|'); // 並び順だけが違う状態は同じとみなす
  const buckets = [];
  const add = node => { const f = Math.round((node.g + weight * (blocks(node.tubes) - colors)) * 2); (buckets[f] = buckets[f] || []).push(node); };
  const best = new Map([[key(start), 0]]);
  add({ tubes: start, g: 0, move: null, prev: null });
  for (let f = 0, seen = 0; f < buckets.length; f++) {
    while (buckets[f] && buckets[f].length) {
      const node = buckets[f].pop();
      if (best.get(key(node.tubes)) < node.g) continue;
      if (waterDone(node.tubes)) { const moves = []; for (let n = node; n.move; n = n.prev) moves.unshift(n.move); return moves; }
      if (++seen > limit) return null;
      const t = node.tubes;
      let emptyUsed = false;
      for (let b = 0; b < t.length; b++) {
        if (!t[b].length) { if (emptyUsed) continue; emptyUsed = true; } // 空の試験管はどれも同じ
        for (let a = 0; a < t.length; a++) {
          if (!t[b].length && t[a].every(c => c === t[a][0])) continue;  // そろっている分を空へ移しても意味がない
          const next = pour(t, a, b);
          if (!next) continue;
          const k = key(next), g = node.g + 1;
          if (best.has(k) && best.get(k) <= g) continue;
          best.set(k, g);
          add({ tubes: next, g, move: [a, b], prev: node });
          if (buckets.findIndex(x => x && x.length) < f) f = buckets.findIndex(x => x && x.length);
        }
      }
    }
  }
  return null;
}

GAMES.push({
  id: 'water', name: '色水ソート', about: '同じ色を1本にまとめる',
  levels: WATER_LEVELS.length,
  // 日替わり: 解けると確かめられるまで、種を1つずつずらす
  daily(seed) {
    for (let s = seed; ; s++) {
      const moves = solveWater(makeWaterLevel({ colors: 7, seed: s }), 2, 20000);
      if (moves) return { colors: 7, seed: s, par: moves.length };
    }
  },
  art: `<rect width="200" height="200" fill="#d9f3ec"/><path d="M0 166h200v34H0z" fill="#8a5a3c"/><path d="M0 166h200v8H0z" fill="#b27a53"/>` +
    [[22, [0, 1, 2, 1]], [80, [3, 3, 0]], [138, [2, 1, 3, 0]]].map(([x, t]) =>
      `<clipPath id="t${x}"><path d="M${x} 30h40v114a20 20 0 0 1-40 0z"/></clipPath><path d="M${x} 30h40v114a20 20 0 0 1-40 0z" fill="#fff"/><g clip-path="url(#t${x})">` +
      t.map((c, i) => `<path d="M${x} ${134 - i * 30}h40v30h-40z" fill="${INKS[c]}"/>`).join('') +
      `<path d="M${x + 6} 30h6v140h-6z" fill="#ffffff80"/></g><path d="M${x} 30v114a20 20 0 0 0 40 0V30M${x - 5} 30h50" fill="none" stroke="#1d2140" stroke-width="5" stroke-linecap="round"/>`).join(''),

  start(stage, level, api) {
    let tubes = makeWaterLevel(level);
    let picked = null, over = false, timer = 0, hinted = 0;
    const set = typeof level === 'object' ? level : WATER_LEVELS[level];
    // 「?」の面では、一番上に出てくるまで色が分からない。下から何段が隠れているかを試験管ごとに持つ
    const hidden = tubes.map(t => (set.secret ? t.length : 0));
    function reveal() {
      tubes.forEach((t, i) => { let top = t.length - 1; while (top > 0 && t[top - 1] === t[top] && top > hidden[i]) top--; hidden[i] = Math.min(hidden[i], Math.max(0, top)); });
    }
    let glow = [];
    const history = []; // 1手ごとの状態を積み、「1手戻す」で取り出す
    stage.className = 'water';
    stage.innerHTML = '<div class="tubes"></div><div class="tools"><button type="button" class="tool" id="undo">1手戻す</button></div>';
    const box = stage.firstChild, undo = stage.querySelector('#undo');
    box.style.gridTemplateColumns = `repeat(${tubes.length > 5 ? Math.ceil(tubes.length / 2) : tubes.length},minmax(0,1fr))`;
    const tell = () => api.status(history.length ? `${history.length}手目。${set.par}手以内なら星3つです。` : set.secret ? '「?」の色は、一番上に来ると分かります。' : '試験管を選び、注ぎ先を押します。上の色が同じか、空の試験管に注げます。');
    tell();

    function render() {
      reveal();
      box.innerHTML = tubes.map((t, i) => {
        const name = t.length ? '上から ' + [...t].reverse().map((c, k) => t.length - 1 - k < hidden[i] ? '不明' : MARKS[c]).join(' ') : '空';
        return `<button type="button" class="tube ${picked === i ? 'up' : ''} ${glow.includes(i) ? 'hint' : ''}" data-i="${i}" aria-pressed="${picked === i}" aria-label="試験管${i + 1} ${name}">` +
          t.map((c, k) => k < hidden[i] ? '<i class="secret">?</i>' : `<i style="background:${INKS[c]}">${MARKS[c]}</i>`).join('') + '</button>';
      }).join('');
      undo.disabled = !history.length || over;
    }

    box.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || over) return;
      const i = Number(btn.dataset.i);
      glow = [];
      if (picked === null) {
        if (tubes[i].length) { picked = i; sound('tap'); }
      } else {
        const next = pour(tubes, picked, i);
        if (next) { history.push(tubes); tubes = next; picked = null; sound('pour'); tell(); }
        else picked = picked === i || !tubes[i].length ? null : i; // 注げないときは選び直しとみなす
      }
      if (waterDone(tubes)) { over = true; timer = setTimeout(() => api.win(`${history.length}手でそろいました。星3つの目安は${set.par}手です。`, Math.max(1, (history.length <= set.par ? 3 : history.length <= set.par * 1.4 ? 2 : 1) - (hinted ? 1 : 0))), 350); }
      render();
      box.children[i].focus({ preventScroll: true });
    };
    undo.onclick = () => { tubes = history.pop(); picked = null; glow = []; tell(); render(); };
    api.onHint(() => {
      if (over) return;
      const moves = solveWater(tubes, 3, 15000);
      picked = null;
      if (moves) { hinted++; glow = moves[0]; api.status(`試験管${moves[0][0] + 1}から、試験管${moves[0][1] + 1}へ注ぎます。`); }
      else api.status(history.length ? 'ここからは解けないかもしれません。「1手戻す」で戻ってみましょう。' : 'ヒントが見つかりませんでした。');
      render();
    });
    render();
    return () => clearTimeout(timer);
  },
});
