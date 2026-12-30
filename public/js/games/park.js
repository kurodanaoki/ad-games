// 駐車場: 車を押すと矢印の向きに走り出す。前がふさがっていない車から順に全部出す
const PARK_SETTINGS = [
  // w,h: 駐車場の広さ / cars: 車の数 / seed: 並びを決める種
  { w: 5, h: 5, cars: 5, seed: 3 }, { w: 5, h: 6, cars: 7, seed: 8 }, { w: 6, h: 6, cars: 9, seed: 12 }, { w: 6, h: 7, cars: 11, seed: 25 },
  { w: 6, h: 8, cars: 13, seed: 31 }, { w: 7, h: 8, cars: 16, seed: 47 }, { w: 7, h: 9, cars: 18, seed: 52 }, { w: 8, h: 9, cars: 21, seed: 132 },
  { w: 7, h: 9, cars: 14, seed: 203 }, { w: 7, h: 9, cars: 14, seed: 208 }, { w: 7, h: 9, cars: 15, seed: 211 },
  { w: 7, h: 9, cars: 15, seed: 216 }, { w: 7, h: 9, cars: 16, seed: 224 }, { w: 7, h: 9, cars: 16, seed: 226 },
  { w: 8, h: 9, cars: 17, seed: 234 }, { w: 8, h: 9, cars: 17, seed: 239 }, { w: 8, h: 9, cars: 18, seed: 240 },
  { w: 8, h: 9, cars: 18, seed: 249 }, { w: 8, h: 9, cars: 19, seed: 254 }, { w: 8, h: 9, cars: 19, seed: 255 },
  { w: 8, h: 9, cars: 20, seed: 261 }, { w: 8, h: 10, cars: 20, seed: 265 }, { w: 8, h: 10, cars: 21, seed: 272 },
  { w: 8, h: 10, cars: 21, seed: 276 }, { w: 8, h: 10, cars: 22, seed: 281 }, { w: 8, h: 10, cars: 22, seed: 285 },
  { w: 8, h: 10, cars: 23, seed: 291 }, { w: 8, h: 10, cars: 23, seed: 295 }, { w: 8, h: 10, cars: 24, seed: 301 },
  { w: 8, h: 10, cars: 24, seed: 307 },
];
const PARK_LIVES = 3; // ぶつかってよい回数
const PARK_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 上、右、下、左

// 車が占めるマス。x,y は一番左上のマス
function carCells(car) {
  return Array.from({ length: car.len }, (_, i) => car.dir % 2 ? [car.x + i, car.y] : [car.x, car.y + i]);
}
// 前にいる一番近い車までの空きマス数と、その車。だれもいなければ hit は null
function lookAhead(car, cars, w, h) {
  const [dx, dy] = PARK_DIRS[car.dir];
  const cells = carCells(car);
  let [x, y] = car.dir === 1 || car.dir === 2 ? cells.at(-1) : cells[0]; // 車の先頭
  for (let free = 0; ; free++) {
    x += dx; y += dy;
    if (x < 0 || y < 0 || x >= w || y >= h) return { free, hit: null };
    const hit = cars.find(c => c !== car && carCells(c).some(([cx, cy]) => cx === x && cy === y));
    if (hit) return { free, hit };
  }
}

// 必ず解ける並びの作り方: 「最後に出る車」から順に置いていく。
// 新しい車は、その時点で外へ出られる場所にだけ置く。すると、置いた逆の順なら必ず全部出せる
function makeParkLevel(level) {
  const { w, h, cars: count, seed } = typeof level === 'object' ? level : PARK_SETTINGS[level];
  const random = makeRandom(seed);
  let best = [];
  for (let attempt = 0; attempt < 40 && best.length < count; attempt++) {
    const cars = [];
    const used = new Set(), at = ([x, y]) => y * w + x;
    while (cars.length < count) {
      // いま外へ出られる車が通るマスに、その車の印（2進数の1けた）を付けておく。
      // 置ける場所を全部くらべるので、毎回たどり直すと遅いスマホで1秒ほど待たせる
      const lane = new Int32Array(w * h);
      cars.forEach((c, i) => {
        const { free, hit } = lookAhead(c, cars, w, h), [dx, dy] = PARK_DIRS[c.dir], cells = carCells(c), [x, y] = c.dir === 1 || c.dir === 2 ? cells.at(-1) : cells[0];
        if (!hit) for (let k = 1; k <= free; k++) lane[at([x + dx * k, y + dy * k])] |= 1 << i;
      });
      const spots = [];
      for (let dir = 0; dir < 4; dir++) for (let len = 2; len <= 3; len++) for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
        const car = { x, y, dir, len };
        const cells = carCells(car);
        if (cells.some(c => c[0] >= w || c[1] >= h || used.has(at(c)))) continue;
        const [dx, dy] = PARK_DIRS[dir];
        let [px, py] = dir === 1 || dir === 2 ? cells.at(-1) : cells[0];
        do { px += dx; py += dy; } while (px >= 0 && py >= 0 && px < w && py < h && !used.has(at([px, py])));
        if (px >= 0 && py >= 0 && px < w && py < h) continue; // 前に車がいる
        // すでに置いた車の前をふさぐ場所ほど選ばれやすくする。ふさぐ車が多いほど、順番を考える面になる
        let blocks = 0;
        for (let bits = cells.reduce((b, c) => b | lane[at(c)], 0); bits; bits &= bits - 1) blocks++;
        spots.push([random() + blocks * 0.8, car]);
      }
      if (!spots.length) break;
      const next = spots.reduce((a, b) => (b[0] > a[0] ? b : a))[1];
      cars.push(next); carCells(next).forEach(c => used.add(at(c)));
    }
    if (cars.length > best.length) best = cars;
  }
  return { w, h, cars: best.map((c, i) => ({ ...c, id: i })) };
}

const PARK_COLORS = ['#ef4a45', '#3d8df0', '#ffc92e', '#3fb968', '#9b63e0', '#ff8d2e', '#eef1f6'];
// 上向きの車の絵。向きは回して変える。屋根の矢印が進む向き
const carArt = (len, color) => {
  const H = len * 60, roof = H * .36, end = H * .8;
  return `<rect x="9" y="8" width="44" height="${H - 11}" rx="13" fill="#0004"/><g fill="#23283a"><rect x="6" y="${H * .17}" width="7" height="17" rx="3"/><rect x="47" y="${H * .17}" width="7" height="17" rx="3"/><rect x="6" y="${H * .68}" width="7" height="17" rx="3"/><rect x="47" y="${H * .68}" width="7" height="17" rx="3"/></g>` +
    `<rect x="9" y="4" width="42" height="${H - 9}" rx="14" fill="${color}"/><path d="M42 5q9 2 9 13v${H - 37}q0 12-9 14z" fill="#0002"/><path d="M14 18q1-9 8-10" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>` +
    `<path d="M14 ${H * .25}q16-8 32 0l-3 ${roof - H * .25}H17z" fill="#2b3954"/><path d="M17 ${end}h26l3 8q-16 6-32 0z" fill="#2b3954"/><path d="M19 ${H * .255}l7-2-4 ${roof - H * .25}h-4z" fill="#fff" opacity=".3"/><rect x="17" y="${roof}" width="26" height="${end - roof}" rx="4" fill="#fff" opacity=".16"/>` +
    `<path d="M30 ${H * .4}l10 12h-6v${H * .15}h-8v-${H * .15}h-6z" fill="${color === '#ffc92e' || color === '#eef1f6' ? '#2b3954' : '#fff'}"/><g fill="#fff6c4"><rect x="13" y="6" width="9" height="5" rx="2.5"/><rect x="38" y="6" width="9" height="5" rx="2.5"/></g><g fill="#c21f2b"><rect x="14" y="${H - 11}" width="8" height="4" rx="2"/><rect x="38" y="${H - 11}" width="8" height="4" rx="2"/></g>`;
};

GAMES.push({
  id: 'park', name: '駐車場', about: '前が空いた車から順に全部出す',
  levels: PARK_SETTINGS.length,
  // hard は曜日で決まる難しさ（0〜5）。無いときは、前からある日の面なので17台のまま
  daily: (seed, hard) => ({ w: hard < 2 ? 6 : 7, h: hard < 2 ? 8 : 9, cars: hard === undefined ? 17 : [12, 13, 15, 16, 18, 19][hard], seed }),
  art: `<rect width="200" height="200" fill="#6d7690"/><path d="M0 100h200M66 0v200M133 0v200" stroke="#ffffff66" stroke-width="4" stroke-dasharray="14 10"/><g transform="translate(70 66)">${carArt(2, '#ef4a45')}</g><g transform="translate(16 20) scale(.85)">${carArt(2, '#3d8df0')}</g><g transform="translate(192 20) rotate(90) scale(.9)">${carArt(2, '#ffc92e')}</g><g transform="translate(190 188) rotate(180) scale(.85)">${carArt(2, '#3fb968')}</g><g transform="translate(6 186) rotate(-90) scale(.6)">${carArt(2, '#eef1f6')}</g>`,

  start(stage, level, api) {
    const { w, h, cars: all } = makeParkLevel(level);
    let cars = [...all], lives = PARK_LIVES, hits = 0, over = false, hinted = false, chain = 0, lastOut = 0;
    const timers = [];
    const later = (work, ms) => timers.push(setTimeout(work, ms));
    stage.className = 'park';
    const lot = document.createElement('div');
    lot.className = 'lot';
    lot.style.aspectRatio = `${w}/${h}`;
    stage.style.setProperty('--shape', w / h);
    lot.style.backgroundSize = `${100 / w}% ${100 / h}%`;
    stage.append(lot);
    const names = ['上', '右', '下', '左'];
    // 残りの台数と、車のバンパー3つ。ぶつかるたびに1つ割れ、残り1つで赤く脈打つ
    const tell = () => api.meter(['残り', cars.length, '台'], `<span class="hide">${lives > 1 ? `ぶつかれるのは、あと${lives - 1}回` : lives ? 'もうぶつかれません' : ''}</span><span class="bumpers ${lives === 1 ? 'last' : ''}" aria-hidden="true">${Array.from({ length: PARK_LIVES }, (_, i) => `<svg viewBox="0 0 30 22" class="${i < lives ? '' : 'broken'}"><path d="M4 12q0-8 8-8h6q8 0 8 8v3q0 4-4 4H8q-4 0-4-4z" stroke-width="2.4"/><path d="M8 11h5M17 11h5" stroke-width="3" stroke-linecap="round"/>${i < lives ? '' : '<path d="M16 2l-4 8 5 2-4 9" fill="none" stroke-width="2.6"/>'}</svg>`).join('')}</span>`, 1 - cars.length / all.length);

    for (const car of all) {
      const side = car.dir % 2;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'car'; btn.dataset.id = car.id;
      btn.setAttribute('aria-label', `${names[car.dir]}向きの車、左から${car.x + 1}、上から${car.y + 1}`);
      btn.style.left = car.x / w * 100 + '%';
      btn.style.top = car.y / h * 100 + '%';
      btn.style.width = (side ? car.len : 1) / w * 100 + '%';
      btn.style.height = (side ? 1 : car.len) / h * 100 + '%';
      const W = side ? car.len * 60 : 60, H = side ? 60 : car.len * 60;
      // 上向きの絵を、中心を合わせて回す
      btn.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><g transform="translate(${W / 2} ${H / 2}) rotate(${car.dir * 90}) translate(-30 ${-car.len * 30})">${carArt(car.len, PARK_COLORS[car.id % PARK_COLORS.length])}</g></svg>`;
      btn.onclick = () => drive(car, btn);
      lot.append(btn);
    }
    const one = () => lot.clientWidth / w; // 1マスの大きさ
    const go = (car, n) => `translate(${PARK_DIRS[car.dir][0] * n * one()}px,${PARK_DIRS[car.dir][1] * n * one()}px)`;
    // 車の端の位置。front が true なら前、false なら後ろ
    function edge(car, front, ahead = 0) {
      const r = lot.getBoundingClientRect(), [dx, dy] = PARK_DIRS[car.dir], u = one(), side = car.dir % 2, k = front ? 1 : -1;
      const cx = car.x + (side ? car.len : 1) / 2 + dx * (car.len / 2 * k + ahead), cy = car.y + (side ? 1 : car.len) / 2 + dy * (car.len / 2 * k + ahead);
      return [r.x + cx * u, r.y + cy * u];
    }
    const dust = (car, ahead, n) => { const [x, y] = edge(car, false, ahead), [dx, dy] = PARK_DIRS[car.dir]; smoke(x, y, n, '#e6e1d3', { angle: Math.atan2(-dy, -dx), wide: 1.3, speed: 100, size: 12, life: .65 }); };

    function drive(car, btn) {
      if (over || btn.dataset.busy) return;
      btn.dataset.busy = '1';
      const { free, hit } = lookAhead(car, cars, w, h);
      api.moved();
      if (!hit) {
        // 判定は押した瞬間に済ませる。走り去る車を待たずに次の車を押せる
        cars = cars.filter(c => c !== car);
        const now = performance.now(), end = !cars.length, ms = end ? 900 : 560;
        chain = now - lastOut < 1100 ? chain + 1 : 0; lastOut = now; // 続けて出すほど、音が高くなる
        sound('go', 1 + Math.min(chain, 8) * .07); if (chain) sound('tick', scale(chain));
        // ひと呼吸しずんでから、砂ぼこりを残して加速する
        const way = w + h;
        if (calm()) btn.style.visibility = 'hidden';
        else btn.animate([{ transform: go(car, 0) }, { transform: go(car, -.09), offset: .13, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: go(car, way) }], { duration: ms, fill: 'forwards' });
        btn.style.zIndex = 2;
        dust(car, 0, 8);
        for (const [i, at] of (end ? [.3, .9, 1.8, 3, 4.4] : [.4, 1.5]).entries()) later(() => dust(car, at, end ? 7 : 4), ms * (.3 + i * .1));
        later(() => btn.remove(), ms);
        tell();
        if (end) { over = true; later(() => { sound('match', 1.2); burst(...mid(lot), { n: 26, colors: ['#ffe27a', '#fff'], kind: 'star', speed: 420, size: 14, life: .7, fall: 0 }); }, 520); api.win(`${all.length}台、全部出せました。${hits ? `${hits}回ぶつかりました。` : ''}`, Math.max(1, lives - hinted), { after: 1050, hinted: hinted && lives > 1 }); }
        return;
      }
      lives--; hits++; chain = 0;
      const reach = 110 + free * 45, other = lot.querySelector(`[data-id="${hit.id}"]`), [dx, dy] = PARK_DIRS[car.dir];
      if (!calm()) btn.animate([{ transform: go(car, 0), easing: 'ease-in' }, { transform: go(car, free + .14), offset: .38 }, { transform: go(car, free + .14), offset: .5, easing: 'ease-out' }, { transform: go(car, -.06), offset: .9 }, { transform: go(car, 0) }], { duration: reach / .38 });
      if (free) sound('go', .8);
      // 当たった瞬間: 相手が押され、火花が散り、盤が揺れる
      later(() => {
        sound('bump');
        jolt(other, dx * 7, dy * 7, 300); jolt(stage, dx * 5, dy * 5, 240);
        const [x, y] = edge(car, true, free);
        burst(x, y, { n: 16, colors: ['#ffe27a', '#fff', '#ff8d2e'], kind: 'star', speed: 260, size: 12, life: .4, fall: 0 }); ring(x, y, '#fff', 40);
        tell();
        const dents = document.querySelectorAll('.bumpers svg'); if (dents[lives]) bump(dents[lives], 1.7, 320);
      }, calm() ? 0 : reach);
      later(() => { delete btn.dataset.busy; }, reach / .38);
      if (lives > 0) return;
      over = true;
      later(() => other.classList.add('lost'), reach);
      later(() => api.lose('3回ぶつかりました。前が空いている車から出せます。', { show: other, back() { lives = 1; over = false; other.classList.remove('lost'); tell(); } }), reach + 750);
    }

    const ready = () => cars.find(c => !lookAhead(c, cars, w, h).hit);
    api.onHint(() => {
      const car = ready();
      if (over || !car) return;
      hinted = true;
      const btn = lot.querySelector(`[data-id="${car.id}"]`);
      btn.classList.add('hint'); api.point([btn]);
      later(() => btn.classList.remove('hint'), 1600);
    });
    api.guide(() => { const car = !over && ready(); return car ? [lot.querySelector(`[data-id="${car.id}"]`)] : null; });
    if (level === 0) api.status('車を押すと、矢印の向きに走ります。前が空いた車から出します。'); else tell();
    return () => timers.forEach(clearTimeout);
  },
});
