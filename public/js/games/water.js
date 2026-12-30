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
const INKS = ['#f4524d', '#3e8ef7', '#ffd23f', '#3fc66b', '#a566ee', '#ff8cc6', '#ff9433', '#a9bccb'];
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
  // hard は曜日で決まる難しさ（0〜5）。無いときは、前からある日の面なので7色のまま
  daily(seed, hard) {
    const colors = hard === undefined ? 7 : [5, 5, 6, 7, 7, 8][hard];
    for (let s = seed; ; s++) {
      const moves = solveWater(makeWaterLevel({ colors, seed: s }), 2, 20000);
      if (moves) return { colors, seed: s, par: moves.length };
    }
  },
  art: `<rect width="200" height="200" fill="#262a5f"/><circle cx="164" cy="36" r="20" fill="#fff3cc"/><path d="M0 170l50-50 40 34 50-56 60 60v42H0z" fill="#1d1f4d"/>` +
    [[24, [0, 1, 2, 1]], [80, [3, 3, 0]], [136, [2, 4, 3, 4]]].map(([x, t]) =>
      `<clipPath id="t${x}"><path d="M${x} 44h40v112a20 20 0 0 1-40 0z"/></clipPath><path d="M${x} 44h40v112a20 20 0 0 1-40 0z" fill="#fff" opacity=".14"/><g clip-path="url(#t${x})">` +
      t.map((c, i) => `<path d="M${x} ${146 - i * 28}h40v31h-40z" fill="${INKS[c]}"/>`).join('') +
      `<path d="M${x + 6} 50h6v112h-6z" fill="#ffffff70"/></g><path d="M${x} 44v112a20 20 0 0 0 40 0V44M${x - 4} 44h48" fill="none" stroke="#e9efff" stroke-width="4.5" stroke-linecap="round"/>`).join(''),

  start(stage, level, api) {
    let tubes = makeWaterLevel(level);
    let picked = null, over = false, hinted = false;
    const set = typeof level === 'object' ? level : WATER_LEVELS[level];
    // 「?」の面では、一番上に出てくるまで色が分からない。下から何段が隠れているかを試験管ごとに持つ
    const hidden = tubes.map(t => (set.secret ? t.length : 0));
    function reveal() {
      tubes.forEach((t, i) => { let top = t.length - 1; while (top > 0 && t[top - 1] === t[top] && top > hidden[i]) top--; hidden[i] = Math.min(hidden[i], Math.max(0, top)); });
    }
    let glow = [];
    const history = []; // 1手ごとの状態を積み、「1手戻す」で取り出す
    stage.className = 'water';
    // 押す所は本物のボタン、水とガラスは上に重ねた1枚のcanvasに描く。傾けても水面が水平のままになる
    stage.innerHTML = '<div class="tubes"></div><canvas aria-hidden="true"></canvas>';
    const [box, canvas] = stage.children, ctx = canvas.getContext('2d');
    const undo = api.tool('undo', '1手戻す', () => {
      if (!history.length || over) return;
      tubes = history.pop(); picked = null; glow = [];
      jobs.length = 0; sound('lift', .8); tell(); render(); settle();
    });
    box.style.gridTemplateColumns = `repeat(${tubes.length > 5 ? Math.ceil(tubes.length / 2) : tubes.length},minmax(0,1fr))`;
    box.innerHTML = tubes.map((_, i) => `<button type="button" class="tube" data-i="${i}"></button>`).join('');
    const full = t => t.length === FULL && t.every(c => c === t[0]);
    const tell = () => api.meter(['', history.length, '手'], [`${set.par}手まで`], tubes.filter(full).length / set.colors);
    if (set.secret && level < 13) api.status('「?」の色は、一番上に来ると分かります。');
    else if (level === 0) api.status('試験管を押し、注ぐ先を押します。上の色が同じなら注げます。');
    else tell();

    function render() {
      reveal();
      tubes.forEach((t, i) => {
        const btn = box.children[i], name = t.length ? '上から ' + [...t].reverse().map((c, k) => t.length - 1 - k < hidden[i] ? '不明' : MARKS[c]).join(' ') : '空';
        btn.className = 'tube' + (glow.includes(i) ? ' hint' : '');
        btn.setAttribute('aria-pressed', picked === i); btn.setAttribute('aria-label', `試験管${i + 1} ${name}`);
      });
      undo.disabled = !history.length || over;
      wake();
    }

    // ---------- 描く ----------
    // 1本ごとの、いま見えている姿。rows は下からの [色, 量（1で1段ぶん）, 隠れているか]
    const glass = tubes.map(() => ({ rows: [], lift: 0, wave: 0, cork: 0, hop: 0 }));
    const jobs = []; // 注いでいる途中の動き
    let spots = [], sharp = 1, time = 0, stopLoop = null;
    const shown = (t, i) => t.map((c, k) => [c, 1, k < hidden[i]]);
    // 見た目を、今の答えにそろえる。注いでいる途中の試験管はそのまま
    function settle() {
      glass.forEach((g, i) => { if (!jobs.some(j => j.a === i || j.b === i)) { g.rows = shown(tubes[i], i); g.cork = full(tubes[i]) ? 1 : 0; } });
    }
    const PAD = 96, SIDE = 14; // 傾けた試験管がはみ出す分、上と左右に余白を取る
    function measure() {
      const r = stage.getBoundingClientRect(), W = r.width + SIDE * 2, H = r.height + PAD + 20;
      sharp = Math.min(2, devicePixelRatio || 1);
      canvas.style.cssText = `left:${-SIDE}px;top:${-PAD}px;width:${W}px;height:${H}px`;
      canvas.width = W * sharp; canvas.height = H * sharp;
      spots = [...box.children].map(b => { const q = b.getBoundingClientRect(); return { x: q.x - r.x + SIDE + q.width / 2, y: q.y - r.y + PAD, w: q.width, h: q.height }; });
      draw();
    }
    // 残りの高さ h の水が、ちょうど口からこぼれ始める傾き
    const tiltFor = (p, h) => Math.atan2(p.h - h, p.w / 2);
    const unit = p => p.h * .213; // 1段の高さ

    // 試験管を1本描く。(px, py) は口の角の位置、dir は傾ける向き、turn は傾き
    function drawTube(g, p, px, py, dir, turn) {
      const w = p.w, h = p.h, r = w / 2, u = unit(p);
      ctx.save();
      ctx.translate(px, py); ctx.rotate(turn * dir); ctx.translate(-dir * r, 0);
      const shape = () => { ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(-r, h - r); ctx.arc(0, h - r, r, Math.PI, 0, true); ctx.lineTo(r, 0); };
      shape(); ctx.fillStyle = '#ffffff1f'; ctx.fill();
      ctx.save(); shape(); ctx.clip();
      // 水面は、傾けても水平。試験管から見ると、逆に傾いた線になる。上の段から塗り、下の段で塗り重ねる
      const ax = Math.cos(turn), ay = -Math.sin(turn) * dir, big = h * 2;
      let sum = 0;
      const tops = g.rows.map(([c, n, secret]) => ({ c, n, secret, low: sum, top: sum += n * u }));
      for (let k = tops.length; k--;) {
        const { c, top, secret, n } = tops[k];
        if (n <= .01) continue;
        const cy = h - top, last = k === tops.length - 1;
        ctx.beginPath();
        for (let s = 0; s <= 10; s++) { // 一番上の水面だけ波打たせる
          const d = (s / 10 - .5) * 2 * (turn > .3 ? big : r + 2), y = last ? Math.sin(time * 16 + s * .9) * g.wave * 3.2 : 0;
          ctx.lineTo(d * ax, cy + d * ay + y);
        }
        ctx.lineTo(big * ax - ay * big, cy + big * ay + ax * big); ctx.lineTo(-big * ax - ay * big, cy - big * ay + ax * big);
        ctx.closePath(); ctx.fillStyle = secret ? '#6b7292' : INKS[c]; ctx.fill();
        if (last && turn < .3) { ctx.strokeStyle = '#ffffff70'; ctx.lineWidth = 4; ctx.beginPath(); for (let s = 0; s <= 10; s++) { const d = (s / 5 - 1) * (r + 2); ctx.lineTo(d, cy + 2 + Math.sin(time * 16 + s * .9) * g.wave * 3.2); } ctx.stroke(); }
      }
      ctx.restore();
      // 色が見分けにくい人のための印。傾けている間は消す
      ctx.globalAlpha = Math.max(0, 1 - turn * 3); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const { c, n, secret, low } of tops) if (n > .7) { ctx.font = `900 ${secret ? u * .52 : u * .36}px "M PLUS Rounded 1c",sans-serif`; ctx.fillStyle = secret ? '#fff' : '#0009'; ctx.fillText(secret ? '?' : MARKS[c], 0, h - low - u * .5); }
      ctx.globalAlpha = 1;
      const on = picked !== null && glass[picked] === g;
      ctx.strokeStyle = on ? '#ffcf2e' : '#e9efff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; shape(); ctx.stroke();
      ctx.strokeStyle = '#ffffff6a'; ctx.lineWidth = Math.max(3, w * .11); ctx.beginPath(); ctx.moveTo(-r * .62, h * .1); ctx.lineTo(-r * .62, h * .8); ctx.stroke();
      ctx.strokeStyle = on ? '#ffcf2e' : '#e9efff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-r - 4, 0); ctx.lineTo(r + 4, 0); ctx.stroke();
      if (g.cork > 0) { // そろった印のふた
        const e = g.cork < 1 ? g.cork ** 2 : 1, y = -70 * (1 - e);
        ctx.globalAlpha = Math.min(1, g.cork * 3); ctx.fillStyle = '#8a5a33'; ctx.beginPath(); ctx.roundRect(-r * .74, y - 14, r * 1.48, 26, 6); ctx.fill();
        ctx.fillStyle = '#c98d55'; ctx.beginPath(); ctx.roundRect(-r * .74, y - 14, r * 1.48, 19, 6); ctx.fill(); ctx.fillStyle = '#e8b47e'; ctx.fillRect(-r * .6, y - 11, r * 1.2, 4); ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    const ease = t => (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
    function draw() {
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
      const moving = new Set(jobs.map(j => j.a));
      for (const j of jobs) if (j.stream) { // 注いでいる水の筋。受ける試験管の後ろに描く
        const p = spots[j.b], g = glass[j.b], top = p.y + p.h - g.rows.reduce((n, q) => n + q[1], 0) * unit(p);
        ctx.fillStyle = INKS[j.c]; ctx.beginPath(); ctx.roundRect(p.x - 3.5, j.from, 7, Math.max(0, Math.min(top, j.to) - j.from + 3), 3); ctx.fill();
      }
      glass.forEach((g, i) => { if (moving.has(i)) return; const p = spots[i]; drawTube(g, p, p.x + p.w / 2, p.y - g.lift - g.hop, 1, 0); });
      for (const j of jobs) drawTube(glass[j.a], spots[j.a], j.x, j.y, j.dir, j.turn);
    }

    // 注ぐ動きを1コマ進める。終わったら true
    function pourStep(j, dt) {
      const g = glass[j.a], to = glass[j.b], p = spots[j.a], q = spots[j.b];
      const GO = .15, POUR = .1 + .075 * j.n, BACK = .15;
      j.t += dt;
      const home = [p.x + j.dir * p.w / 2, p.y - 18], aim = [q.x, q.y - 12], u = unit(p);
      if (j.t < GO) {
        const e = ease(j.t / GO);
        j.x = home[0] + (aim[0] - home[0]) * e; j.y = home[1] + (aim[1] - home[1]) * e - Math.sin(e * Math.PI) * 14; j.turn = tiltFor(p, j.high * u) * e;
        return false;
      }
      const done = Math.min(1, (j.t - GO) / POUR);
      if (!j.stream && done < 1) { j.stream = true; sound('pour', 1 + (tubes[j.b].length - j.n) * .12); }
      g.rows.at(-1)[1] = Math.max(0, j.n * (1 - done)); to.rows.at(-1)[1] = j.n * done; to.wave = .9;
      [j.x, j.y] = aim; j.turn = tiltFor(p, (j.high - j.n * done) * u);
      j.from = aim[1] + 2; j.to = j.from + done * POUR * 1600;
      if (done < 1) return false;
      j.stream = false;
      const e = ease(Math.min(1, (j.t - GO - POUR) / BACK));
      j.x = aim[0] + (home[0] - aim[0]) * e; j.y = aim[1] + (home[1] + 18 - aim[1]) * e; j.turn *= 1 - e;
      return e >= 1;
    }
    function finishJob(j) {
      jobs.splice(jobs.indexOf(j), 1);
      glass[j.a].lift = 0; glass[j.a].wave = .7; glass[j.a].rows = shown(tubes[j.a], j.a);
      glass[j.b].rows = shown(tubes[j.b], j.b);
    }
    // 1本そろった: ふたが落ち、試験管が跳ねて光る
    function cap(i) {
      const g = glass[i], p = spots[i], r = canvas.getBoundingClientRect(), x = r.x + p.x, y = r.y + p.y;
      g.hop = 9; sound('cork'); sound('match', scale(tubes.filter(full).length));
      ring(x, y, '#fff', 44); burst(x, y, { n: 16, colors: [INKS[tubes[i][0]], '#fff', '#ffe27a'], kind: 'star', speed: 260, size: 12, life: .6, fall: 120 });
    }

    // 動いているものがある間だけ描き続ける
    function wake() {
      if (!spots.length) return;
      if (calm()) { jobs.length = 0; settle(); draw(); return; }
      if (stopLoop) return;
      stopLoop = loop(dt => {
        time += dt;
        let busy = jobs.length > 0;
        for (const j of [...jobs]) if (pourStep(j, dt)) finishJob(j);
        glass.forEach((g, i) => {
          const goal = picked === i ? 18 : 0;
          if (Math.abs(goal - g.lift) > .2) { g.lift += (goal - g.lift) * Math.min(1, dt * 22); busy = true; } else g.lift = goal;
          g.hop = g.hop > .2 ? g.hop * Math.exp(-dt * 9) : 0; g.wave = g.wave > .02 ? g.wave * Math.exp(-dt * 4) : 0;
          if (g.hop || g.wave) busy = true;
          if (full(tubes[i]) && !jobs.some(j => j.a === i || j.b === i) && g.cork < 1) { g.cork = Math.min(1, g.cork + dt / .2); busy = true; if (g.cork === 1) cap(i); }
        });
        draw();
        if (!busy) { stopLoop(); stopLoop = null; }
      });
    }

    box.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || over) return;
      const i = Number(btn.dataset.i);
      glow = [];
      if (picked === null) {
        if (tubes[i].length) { picked = i; glass[i].wave = 1; sound('lift', 1 + tubes[i].length * .06); }
      } else {
        const next = pour(tubes, picked, i), a = picked;
        if (next) {
          const n = tubes[a].length - next[a].length, c = tubes[a].at(-1);
          for (const j of [...jobs]) if ([j.a, j.b].some(k => k === a || k === i)) finishJob(j); // 同じ試験管がまだ動いていたら、先に終わらせる
          history.push(tubes); tubes = next; picked = null; tell(); api.moved();
          if (!calm() && spots.length) { // 開いた直後で、まだ場所を測っていなければ、動きは出さない
            // 見た目は、注ぐ前の姿から始める。続いた同じ色は、1つのかたまりとして流す
            const rows = shown(history.at(-1)[a], a);
            glass[a].rows = [...rows.slice(0, -n), [c, n, false]]; glass[i].rows = [...shown(history.at(-1)[i], i), [c, 0, false]];
            jobs.push({ a, b: i, c, n, high: rows.length, t: 0, x: 0, y: 0, turn: 0, stream: false, dir: Math.abs(spots[i].x - spots[a].x) > 4 ? Math.sign(spots[i].x - spots[a].x) : spots[i].x * 2 < canvas.width / sharp ? -1 : 1 });
          } else sound('pour');
        } else if (picked === i || !tubes[i].length) picked = null;
        else { picked = i; glass[i].wave = 1; sound('lift', 1 + tubes[i].length * .06); } // 注げないときは選び直しとみなす
      }
      if (waterDone(tubes)) {
        over = true;
        const stars = history.length <= set.par ? 3 : history.length <= set.par * 1.4 ? 2 : 1, less = hinted && stars > 1;
        api.win(`${history.length}手でそろいました。${stars === 3 ? '' : `${set.par}手までなら星3つです。`}`, stars - less, { after: calm() ? 350 : 1250, hinted: less });
      }
      render();
      btn.focus({ preventScroll: true });
    };
    api.onHint(() => {
      if (over) return;
      const moves = solveWater(tubes, 3, 15000);
      picked = null;
      if (moves) { hinted = true; glow = moves[0]; api.status(`試験管${moves[0][0] + 1}から、試験管${moves[0][1] + 1}へ注ぎます。`); api.point(glow.map(i => box.children[i])); }
      else api.status(history.length ? 'ここからは解けないかもしれません。「1手戻す」で戻れます。' : 'ヒントが見つかりませんでした。');
      render();
    });
    api.guide(() => { const moves = over ? null : solveWater(tubes, 3, 15000); return moves && (picked === null ? moves[0] : [moves.find(m => m[0] === picked)?.[1] ?? moves[0][1]]).map(i => box.children[i]); });
    render(); settle();
    const watch = new ResizeObserver(measure);
    watch.observe(stage);
    return () => { watch.disconnect(); if (stopLoop) stopLoop(); };
  },
});
