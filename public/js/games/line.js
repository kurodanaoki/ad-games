// 色つなぎ: 同じ印どうしを線でつなぎ、全部のマスをうめる
// w,h: 広さ / lines: 線の数 / seed: 並びを決める種
const LINE_LEVELS = [
  [4, 4, 3], [5, 5, 4], [5, 5, 4], [5, 5, 5], [6, 6, 5], [6, 6, 5], [6, 6, 6], [6, 7, 6], [6, 7, 6], [6, 7, 7],
  [7, 7, 6], [7, 7, 7], [7, 8, 7], [7, 8, 7], [7, 8, 8], [8, 8, 7], [8, 8, 8], [8, 9, 8], [8, 9, 8], [8, 10, 8],
].map(([w, h, lines], i) => ({ w, h, lines, seed: 700 + i * 17 }));

const near = (a, b, w) => Math.abs(a % w - b % w) + Math.abs(Math.floor(a / w) - Math.floor(b / w)) === 1;

// 必ず解ける並びの作り方: 先に「全部のマスを1回ずつ通る1本の道」を作り、それを切り分けて線にする。
// 道は、端のマスから隣のマスへつなぎ直すことを何百回も繰り返して、くねくねにする
function makeLineLevel(level) {
  const { w, h, lines, seed } = typeof level === 'object' ? level : LINE_LEVELS[level];
  const random = makeRandom(seed), int = n => Math.floor(random() * n);
  let road = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) road.push(y * w + (y % 2 ? w - 1 - x : x));
  const around = c => [c % w ? c - 1 : -1, c % w < w - 1 ? c + 1 : -1, c - w, c + w].filter(n => n >= 0 && n < w * h);
  const shuffle = times => { for (let i = 0; i < times; i++) {
    if (int(2)) road.reverse();
    const next = around(road.at(-1)).filter(n => n !== road.at(-2)), at = road.indexOf(next[int(next.length)]);
    road = [...road.slice(0, at + 1), ...road.slice(at + 1).reverse()];
  } };
  // 切る場所を選ぶ。どの線も3マス以上にし、両端が隣り合う（すぐつながってしまう）線は避ける
  let best = null;
  for (let tries = 0; tries < 300; tries++) {
    shuffle(tries ? 30 : w * h * 12);
    const size = Array(lines).fill(3);
    for (let rest = w * h - lines * 3; rest > 0; rest--) size[int(lines)]++;
    let at = 0;
    const answer = size.map(n => road.slice(at, at += n));
    const easy = answer.filter(a => near(a[0], a.at(-1), w)).length;
    if (!best || easy < best.easy) best = { easy, answer };
    if (!easy) break;
  }
  return { w, h, answer: best.answer };
}
// 線がすべて両端をつなぎ、マスが全部うまったか
const lineDone = (paths, answer, cells) => paths.every((p, c) => p.length > 1 && [answer[c][0], answer[c].at(-1)].every(e => p[0] === e || p.at(-1) === e)) && paths.flat().length === cells;

GAMES.push({
  id: 'line', name: '色つなぎ', about: '同じ印をつなぎ、マスを全部うめる',
  levels: LINE_LEVELS.length,
  daily: seed => ({ w: 7, h: 8, lines: 7, seed }),
  art: `<rect width="200" height="200" fill="#1d3b5c"/><g fill="#28507a">${Array.from({ length: 16 }, (_, i) => `<rect x="${i % 4 * 50 + 3}" y="${Math.floor(i / 4) * 50 + 3}" width="44" height="44" rx="9"/>`).join('')}</g>
    <g fill="none" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"><path d="M25 25h100v50" stroke="${INKS[0]}"/><path d="M25 75h50v50h100V25" stroke="${INKS[2]}"/><path d="M25 125v50h150" stroke="${INKS[1]}"/></g>
    ${[[25, 25, 0], [125, 75, 0], [25, 75, 2], [175, 25, 2], [25, 125, 1], [175, 175, 1]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="18" fill="${INKS[c]}" stroke="#fff" stroke-width="4"/>`).join('')}`,

  start(stage, level, api) {
    const { w, h, answer } = makeLineLevel(level), cells = w * h;
    const ends = new Map(answer.flatMap((a, c) => [[a[0], c], [a.at(-1), c]]));   // 印のあるマス → 色の番号
    let paths = answer.map(() => []), held = null, over = false, timer = 0, hints = 0, strokes = 0, cursor = 0, keys = false;
    const history = [];
    stage.className = 'line';
    stage.innerHTML = `<div class="board" tabindex="0" role="application" aria-label="色つなぎの盤。矢印キーで動き、スペースキーで線を持つ、放す"><svg viewBox="0 0 ${w * 50} ${h * 50}" aria-hidden="true"></svg></div><p class="hide" aria-live="polite"></p><div class="tools"><button type="button" class="tool">${ICON.undo}<small>1手戻す</small></button></div>`;
    const [board, say, tools] = stage.children, svg = board.firstChild, undo = tools.firstChild;
    const spot = c => `${c % w * 50 + 25} ${Math.floor(c / w) * 50 + 25}`;
    const owner = cell => paths.findIndex(p => p.includes(cell));
    const joined = c => paths[c].length > 1 && ends.get(paths[c].at(-1)) === c;

    function render() {
      const used = paths.flat().length, done = paths.filter((_, c) => joined(c)).length;
      svg.innerHTML = Array.from({ length: cells }, (_, i) => { const o = owner(i); return `<rect x="${i % w * 50 + 2}" y="${Math.floor(i / w) * 50 + 2}" width="46" height="46" rx="9" fill="#28507a"/>${o < 0 ? '' : `<rect x="${i % w * 50 + 2}" y="${Math.floor(i / w) * 50 + 2}" width="46" height="46" rx="9" fill="${INKS[o]}" opacity=".3"/>`}`; }).join('') +
        paths.map((p, c) => p.length > 1 ? `<path d="M${p.map(spot).join('L')}" fill="none" stroke="${INKS[c]}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>` : '').join('') +
        [...ends].map(([i, c]) => `<g transform="translate(${spot(i)})"><circle r="${held === c ? 20 : 18}" fill="${INKS[c]}" stroke="#fff" stroke-width="${joined(c) ? 4 : 2}"/><text y="6" text-anchor="middle" font-size="17" fill="#000a">${MARKS[c]}</text></g>`).join('') +
        (keys ? `<rect x="${cursor % w * 50 + 2}" y="${Math.floor(cursor / w) * 50 + 2}" width="46" height="46" rx="9" fill="none" stroke="#fff" stroke-width="4"/>` : '');
      undo.disabled = !history.length || over;
      api.status(!history.length ? '同じ印どうしを指でなぞってつなぎ、マスを全部うめます。線は交わりません。' : done === paths.length && used < cells ? `全部つながりました。あと${cells - used}マス、遠回りしてうめましょう。` : `つながった線 ${done} / ${paths.length}　うまったマス ${Math.round(used / cells * 100)}%`);
    }
    // 線を持つ。印から始めれば引き直し、途中から始めれば続きになる
    function grab(cell) {
      const c = ends.has(cell) ? ends.get(cell) : owner(cell);
      if (over || c < 0) return;
      history.push(paths.map(p => [...p]));
      held = c;
      paths[c] = ends.has(cell) && paths[c][0] !== cell && !joined(c) ? [cell] : paths[c].includes(cell) && !ends.has(cell) ? paths[c].slice(0, paths[c].indexOf(cell) + 1) : [cell];
      sound('tap'); render();
    }
    // 持っている線を隣のマスへのばす。進めなければ false
    function extend(cell) {
      const p = paths[held], back = p.indexOf(cell);
      if (back >= 0) { paths[held] = p.slice(0, back + 1); return true; }         // 来た道を戻る
      if (joined(held) || !near(p.at(-1), cell, w)) return false;
      if (ends.has(cell) && ends.get(cell) !== held) return false;                 // ほかの色の印は通れない
      const other = owner(cell);
      if (other >= 0) paths[other] = paths[other].slice(0, paths[other].indexOf(cell)); // 横切られた線は、そこで切れる
      p.push(cell);
      if (joined(held)) sound('good');
      return true;
    }
    function release() {
      if (held === null) return;
      const c = held; held = null;
      if (paths[c].length === 1) paths[c] = [];
      if (JSON.stringify(history.at(-1)) === JSON.stringify(paths)) history.pop(); else strokes++;
      if (lineDone(paths, answer, cells)) {
        over = true;
        const goal = answer.length + 3;
        timer = setTimeout(() => api.win(`${strokes}回でうめました。ヒントなしで${goal}回以内なら星3つです。`, Math.max(1, (strokes <= goal ? 3 : 2) - hints)), 450);
      }
      render();
    }
    // 指が速く動いてマスを飛ばしても、途中のマスを1つずつたどる
    function cellAt(e) {
      const r = svg.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * w), y = Math.floor((e.clientY - r.top) / r.height * h);
      return [Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y))];
    }
    board.onpointerdown = e => { if (!e.isPrimary) return; keys = false; board.setPointerCapture(e.pointerId); const [x, y] = cellAt(e); grab(y * w + x); };
    board.onpointermove = e => {
      if (held === null || !e.isPrimary) return;
      const [x, y] = cellAt(e);
      let moved = false;
      for (let guard = 0; guard < w + h; guard++) {
        const at = paths[held].at(-1), dx = x - at % w, dy = y - Math.floor(at / w);
        if (!dx && !dy) break;
        const side = at + Math.sign(dx), tall = at + Math.sign(dy) * w;
        const first = Math.abs(dx) >= Math.abs(dy) ? side : tall, second = first === side ? tall : side;
        if (!extend(first) && (second === at || !extend(second))) break;
        moved = true;
      }
      if (moved) render();
    };
    board.onpointerup = board.onpointercancel = release;
    board.onkeydown = e => {
      const step = { ArrowLeft: cursor % w ? -1 : 0, ArrowRight: cursor % w < w - 1 ? 1 : 0, ArrowUp: cursor >= w ? -w : 0, ArrowDown: cursor < cells - w ? w : 0 }[e.key];
      if (step === undefined && e.key !== ' ') return;
      e.preventDefault(); keys = true;
      if (e.key === ' ') held === null ? grab(cursor) : release();
      else if (step && (held === null || extend(cursor + step))) cursor += step;
      say.textContent = `${Math.floor(cursor / w) + 1}行${cursor % w + 1}列${ends.has(cursor) ? `、${MARKS[ends.get(cursor)]}の印` : ''}${held !== null ? '、線を持っています' : ''}`;
      render();
    };
    undo.onclick = () => { if (over || !history.length) return; paths = history.pop(); held = null; render(); };
    // ヒント: 答えと違う線を1本、正しく引く。邪魔になる線は消す
    api.onHint(() => {
      if (over) return;
      const same = c => { const p = paths[c].join(), a = answer[c]; return p === a.join() || p === [...a].reverse().join(); };
      const c = answer.findIndex((_, i) => !same(i));
      if (c < 0) return;
      history.push(paths.map(p => [...p]));
      paths = paths.map((p, i) => (i !== c && p.some(x => answer[c].includes(x)) ? [] : p));
      paths[c] = [...answer[c]];
      hints++; held = c; sound('good');
      release();
    });
    render();
    return () => clearTimeout(timer);
  },
});
