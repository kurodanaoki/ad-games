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
  // hard は曜日で決まる難しさ（0〜5）。無いときは、前からある日の面なので7×8のまま
  daily: (seed, hard) => { const [w, h, lines] = [[5, 6, 5], [6, 6, 6], [6, 7, 6], [7, 7, 7], [7, 8, 7], [8, 8, 7]][hard] || [7, 8, 7]; return { w, h, lines, seed }; },
  art: `<rect width="200" height="200" fill="#1d3b5c"/><g fill="#28507a">${Array.from({ length: 16 }, (_, i) => `<rect x="${i % 4 * 50 + 3}" y="${Math.floor(i / 4) * 50 + 3}" width="44" height="44" rx="9"/>`).join('')}</g>
    <g fill="none" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"><path d="M25 25h100v50" stroke="${INKS[0]}"/><path d="M25 75h50v50h100V25" stroke="${INKS[2]}"/><path d="M25 125v50h150" stroke="${INKS[1]}"/></g>
    ${[[25, 25, 0], [125, 75, 0], [25, 75, 2], [175, 25, 2], [25, 125, 1], [175, 175, 1]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="18" fill="${INKS[c]}" stroke="#fff" stroke-width="4"/>`).join('')}`,

  start(stage, level, api) {
    const { w, h, answer } = makeLineLevel(level), cells = w * h, goal = answer.length + 3; // goal: 星3つになる、線を引いた回数
    const ends = new Map(answer.flatMap((a, c) => [[a[0], c], [a.at(-1), c]]));   // 印のあるマス → 色の番号
    let paths = answer.map(() => []), held = null, over = false, timer = 0, hints = 0, strokes = 0, cursor = 0, keys = false;
    const history = [];
    stage.className = 'line';
    stage.innerHTML = `<div class="board" tabindex="0" role="application" aria-label="色つなぎの盤。矢印キーで動き、スペースキーで線を持つ、放す"><svg viewBox="0 0 ${w * 50} ${h * 50}" aria-hidden="true"></svg></div><p class="hide" aria-live="polite"></p>`;
    stage.style.setProperty('--shape', w / h);
    const [board, say] = stage.children, svg = board.firstChild;
    const undo = api.tool('undo', '1手戻す', () => { if (over || !history.length) return; paths = history.pop(); held = null; sound('lift', .8); render(); });
    const px = c => [c % w * 50 + 25, Math.floor(c / w) * 50 + 25];
    const spot = c => px(c).join(' ');
    const owner = cell => paths.findIndex(p => p.includes(cell));
    const joined = c => paths[c].length > 1 && ends.get(paths[c].at(-1)) === c;

    // 絵の部品は最初に1度だけ作り、変わった所だけ書きかえる。指を動かしている間も軽い
    const square = (i, more) => `<rect x="${i % w * 50 + 2}" y="${Math.floor(i / w) * 50 + 2}" width="46" height="46" rx="9" ${more}/>`;
    const all = Array.from({ length: cells }, (_, i) => i);
    svg.innerHTML = all.map(i => square(i, 'fill="#28507a"')).join('') + `<g>${all.map(i => square(i, 'class="tint"')).join('')}</g><circle class="halo" r="34" hidden/>` +
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.map((_, c) => `<path stroke="${INKS[c]}" stroke-width="19"/>`).join('')}${paths.map(() => '<path class="shine" stroke="#fff" stroke-width="9" pathLength="1"/>').join('')}</g>` +
      [...ends].map(([i, c]) => `<g transform="translate(${spot(i)})"><g class="end" data-c="${c}"><circle r="18" fill="${INKS[c]}" stroke="#fff"/><text y="6" text-anchor="middle" font-size="17" fill="#000a">${MARKS[c]}</text></g></g>`).join('') + square(0, 'class="cursor" fill="none" stroke="#fff" stroke-width="4" hidden');
    const tints = [...svg.querySelectorAll('.tint')], halo = svg.querySelector('.halo'), strokesOf = [...svg.querySelectorAll('path')], marks = [...svg.querySelectorAll('.end')], frame = svg.querySelector('.cursor');
    const owned = Array(cells).fill(-1);
    let finger = null; // 指の位置（svgの中の座標）

    // 線の先は、マスの真ん中で止めず、指について行く。次のマスへ移る所も途切れない
    function points(c) {
      const p = paths[c].map(px);
      if (c !== held || !finger || joined(c) || !p.length) return p;
      const [x, y] = p.at(-1), dx = finger[0] - x, dy = finger[1] - y, wide = Math.abs(dx) >= Math.abs(dy);
      const go = Math.max(-24, Math.min(24, wide ? dx : dy)), at = paths[c].at(-1), next = at + (wide ? Math.sign(go) : Math.sign(go) * w);
      if (Math.abs(go) < 3 || !near(at, next, w) || next < 0 || next >= cells || (ends.has(next) && ends.get(next) !== c)) return p;
      const tip = wide ? [x + go, y] : [x, y + go];
      return paths[c].at(-2) === next ? [...p.slice(0, -1), tip] : paths[c].includes(next) ? p : [...p, tip];
    }
    function drawLine(c) { const p = points(c); strokesOf[c].setAttribute('d', p.length > 1 ? 'M' + p.map(q => q.join(' ')).join('L') : ''); }
    function render() {
      paths.forEach((_, c) => drawLine(c));
      const now = Array(cells).fill(-1);
      paths.forEach((p, c) => p.forEach(i => { now[i] = c; }));
      now.forEach((c, i) => { if (c !== owned[i]) { owned[i] = c; tints[i].style.opacity = c < 0 ? 0 : .34; if (c >= 0) tints[i].style.fill = INKS[c]; } });
      marks.forEach(m => { const c = Number(m.dataset.c); m.firstChild.setAttribute('stroke-width', joined(c) ? 4 : 2); m.classList.toggle('held', held === c); });
      frame.toggleAttribute('hidden', !keys); if (keys) { frame.setAttribute('x', cursor % w * 50 + 2); frame.setAttribute('y', Math.floor(cursor / w) * 50 + 2); }
      halo.toggleAttribute('hidden', held === null || !finger);
      if (held !== null && finger) { halo.setAttribute('cx', finger[0]); halo.setAttribute('cy', finger[1]); halo.style.fill = INKS[held]; }
      undo.disabled = !history.length || over;
      const used = cells - now.filter(c => c < 0).length, done = paths.filter((_, c) => joined(c)).length;
      if (done === paths.length && used < cells) api.status(`全部つながりました。あと${cells - used}マス、遠回りしてうめます。`);
      else if (history.length || level !== 0) api.meter(['マス', used, `/ ${cells}`], [`${goal}回まで`], used / cells);
      else api.status('同じ印を指でなぞってつなぎ、マスを全部うめます。');
    }
    // つながった線を、光が端から端まで走る
    function flash(c) {
      const [a, b] = [paths[c][0], paths[c].at(-1)], r = svg.getBoundingClientRect(), k = r.width / (w * 50), shine = strokesOf[answer.length + c];
      sound('match', scale(paths.filter((_, i) => joined(i)).length - 1));
      if (calm()) return;
      shine.setAttribute('d', 'M' + paths[c].map(spot).join('L')); shine.style.strokeDasharray = '.22 1.5';
      shine.animate([{ strokeDashoffset: .24, opacity: 1 }, { strokeDashoffset: -1.02, opacity: 1 }], { duration: 200 + paths[c].length * 22, easing: 'ease-in-out' }).onfinish = () => shine.setAttribute('d', '');
      marks.forEach(m => { if (Number(m.dataset.c) === c) bump(m, 1.35, 300); });
      for (const e of [a, b]) { const [x, y] = px(e); burst(r.x + x * k, r.y + y * k, { n: 9, colors: [INKS[c], '#fff'], kind: 'star', speed: 190, size: 10, life: .45, fall: 0 }); }
    }
    // 線を持つ。印から始めれば引き直し、途中から始めれば続きになる
    function grab(cell) {
      const c = ends.has(cell) ? ends.get(cell) : owner(cell);
      if (over || c < 0) return;
      history.push(paths.map(p => [...p]));
      held = c;
      paths[c] = ends.has(cell) && paths[c][0] !== cell && !joined(c) ? [cell] : paths[c].includes(cell) && !ends.has(cell) ? paths[c].slice(0, paths[c].indexOf(cell) + 1) : [cell];
      sound('lift', 1.1); render();
    }
    // 持っている線を隣のマスへのばす。進めなければ false
    function extend(cell) {
      const p = paths[held], back = p.indexOf(cell);
      if (back >= 0) { paths[held] = p.slice(0, back + 1); return true; }         // 来た道を戻る
      if (joined(held) || !near(p.at(-1), cell, w)) return false;
      if (ends.has(cell) && ends.get(cell) !== held) return false;                 // ほかの色の印は通れない
      const other = owner(cell);
      if (other >= 0) { paths[other] = paths[other].slice(0, paths[other].indexOf(cell)); sound('pop', .8); } // 横切られた線は、そこで切れる
      p.push(cell);
      if (joined(held)) flash(held); else sound('tick', scale(p.length - 2)); // 1マスごとに、音が上がっていく
      return true;
    }
    function release() {
      if (held === null) return;
      const c = held; held = null;
      finger = null;
      if (paths[c].length === 1) paths[c] = [];
      if (JSON.stringify(history.at(-1)) === JSON.stringify(paths)) history.pop(); else { strokes++; api.moved(); }
      if (lineDone(paths, answer, cells)) {
        over = true;
        // 全部うまった: 最後のマスから、波が広がる
        const [ex, ey] = px(paths[c].at(-1));
        if (!calm()) all.forEach(i => { const [x, y] = px(i); tints[i].animate([{ opacity: .34, scale: 1 }, { opacity: .95, scale: .86 }, { opacity: .34, scale: 1 }], { duration: 340, delay: 220 + Math.hypot(x - ex, y - ey) * 1.1 }); });
        timer = setTimeout(() => api.win(`${strokes}回でうめました。${strokes <= goal && !hints ? '' : `ヒントなしで${goal}回以内なら星3つです。`}`, Math.max(1, (strokes <= goal ? 3 : 2) - hints)), calm() ? 450 : 1050);
      }
      render();
    }
    // 指が速く動いてマスを飛ばしても、途中のマスを1つずつたどる
    function cellAt(e) {
      const r = svg.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * w), y = Math.floor((e.clientY - r.top) / r.height * h);
      finger = [(e.clientX - r.left) / r.width * w * 50, (e.clientY - r.top) / r.height * h * 50];
      return [Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y))];
    }
    board.onpointerdown = e => { if (!e.isPrimary) return; keys = false; board.setPointerCapture(e.pointerId); const [x, y] = cellAt(e); grab(y * w + x); };
    board.onpointermove = e => {
      if (held === null || !e.isPrimary) return;
      const [x, y] = cellAt(e);
      for (let guard = 0; guard < w + h; guard++) {
        const at = paths[held].at(-1), dx = x - at % w, dy = y - Math.floor(at / w);
        if (!dx && !dy) break;
        const side = at + Math.sign(dx), tall = at + Math.sign(dy) * w;
        const first = Math.abs(dx) >= Math.abs(dy) ? side : tall, second = first === side ? tall : side;
        if (!extend(first) && (second === at || !extend(second))) break;
      }
      render();
    };
    board.onpointerup = board.onpointercancel = release;
    board.onkeydown = e => {
      const step = { ArrowLeft: cursor % w ? -1 : 0, ArrowRight: cursor % w < w - 1 ? 1 : 0, ArrowUp: cursor >= w ? -w : 0, ArrowDown: cursor < cells - w ? w : 0 }[e.key];
      if (step === undefined && e.key !== ' ') return;
      e.preventDefault(); keys = true; finger = null;
      if (e.key === ' ') held === null ? grab(cursor) : release();
      else if (step && (held === null || extend(cursor + step))) cursor += step;
      say.textContent = `${Math.floor(cursor / w) + 1}行${cursor % w + 1}列${ends.has(cursor) ? `、${MARKS[ends.get(cursor)]}の印` : ''}${held !== null ? '、線を持っています' : ''}`;
      render();
    };
    // まだ答えと違う線の番号。無ければ -1
    const wrong = () => answer.findIndex((a, c) => { const p = paths[c].join(); return p !== a.join() && p !== [...a].reverse().join(); });
    // ヒント: 答えと違う線を1本、正しく引く。邪魔になる線は消す
    api.onHint(() => {
      if (over) return;
      const c = wrong();
      if (c < 0) return;
      history.push(paths.map(p => [...p]));
      paths = paths.map((p, i) => (i !== c && p.some(x => answer[c].includes(x)) ? [] : p));
      paths[c] = [...answer[c]];
      hints++; held = c; flash(c);
      release();
    });
    // 遊び方: まだの線を1本、印から印までなぞって見せる
    api.guide(() => { const c = over ? -1 : wrong(); return c < 0 ? null : answer[c].map(i => () => { const r = svg.getBoundingClientRect(), k = r.width / (w * 50), [x, y] = px(i); return [r.x + x * k, r.y + y * k]; }); }, { drag: true });
    render();
    return () => clearTimeout(timer);
  },
});
