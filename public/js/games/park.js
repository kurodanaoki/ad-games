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
    while (cars.length < count) {
      const used = new Set(cars.flatMap(carCells).map(String));
      const spots = [];
      for (let dir = 0; dir < 4; dir++) for (let len = 2; len <= 3; len++) for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
        const car = { x, y, dir, len };
        if (carCells(car).some(([cx, cy]) => cx >= w || cy >= h || used.has(cx + ',' + cy))) continue;
        if (lookAhead(car, cars, w, h).hit) continue;
        // すでに置いた車の前をふさぐ場所ほど選ばれやすくする。ふさぐ車が多いほど、順番を考える面になる
        const blocks = cars.filter(c => !lookAhead(c, cars, w, h).hit && lookAhead(c, [...cars, car], w, h).hit).length;
        spots.push([random() + blocks * 0.8, car]);
      }
      if (!spots.length) break;
      cars.push(spots.reduce((a, b) => (b[0] > a[0] ? b : a))[1]);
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
  daily: seed => ({ w: 7, h: 9, cars: 17, seed }),
  art: `<rect width="200" height="200" fill="#6d7690"/><path d="M0 100h200M66 0v200M133 0v200" stroke="#ffffff66" stroke-width="4" stroke-dasharray="14 10"/><g transform="translate(70 66)">${carArt(2, '#ef4a45')}</g><g transform="translate(16 20) scale(.85)">${carArt(2, '#3d8df0')}</g><g transform="translate(192 20) rotate(90) scale(.9)">${carArt(2, '#ffc92e')}</g><g transform="translate(190 188) rotate(180) scale(.85)">${carArt(2, '#3fb968')}</g><g transform="translate(6 186) rotate(-90) scale(.6)">${carArt(2, '#eef1f6')}</g>`,

  start(stage, level, api) {
    const { w, h, cars: all } = makeParkLevel(level);
    let cars = [...all], lives = PARK_LIVES, over = false, hinted = false;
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
    const tell = () => api.status(`残り${cars.length}台。ぶつかれるのは、あと${lives - 1}回です。`);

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

    function move(btn, car, cells, ms) {
      const [dx, dy] = PARK_DIRS[car.dir], one = lot.clientWidth / w;
      btn.style.transition = `transform ${ms}ms ${cells > w + h - 1 ? 'ease-in' : 'ease-out'}`;
      btn.style.transform = `translate(${dx * cells * one}px,${dy * cells * one}px)`;
    }

    function drive(car, btn) {
      if (over || btn.dataset.busy) return;
      btn.dataset.busy = '1';
      const { free, hit } = lookAhead(car, cars, w, h);
      if (!hit) {
        // 判定は押した瞬間に済ませる。走り去る車を待たずに次の車を押せる
        cars = cars.filter(c => c !== car);
        sound('go');
        move(btn, car, w + h, 550);
        later(() => btn.remove(), 550);
        if (cars.length) tell();
        else { over = true; api.status('全部の車が出ました。'); later(() => api.win(`${all.length}台、全部出せました。`, Math.max(1, lives - (hinted ? 1 : 0))), 600); }
        return;
      }
      lives--;
      sound('bump');
      move(btn, car, free + 0.18, 110 + free * 40);
      later(() => {
        lot.querySelector(`[data-id="${hit.id}"]`)?.classList.add('shake');
        move(btn, car, 0, 180);
      }, 130 + free * 40);
      later(() => {
        delete btn.dataset.busy;
        lot.querySelector('.shake')?.classList.remove('shake');
      }, 330 + free * 40);
      if (lives > 0) tell();
      else { over = true; api.status('ぶつかりすぎました。'); later(() => api.lose('3回ぶつかりました。前が空いている車から出しましょう。'), 450 + free * 40); }
    }

    api.onHint(() => {
      const car = cars.find(c => !lookAhead(c, cars, w, h).hit);
      if (over || !car) return;
      hinted = true;
      const btn = lot.querySelector(`[data-id="${car.id}"]`);
      btn.classList.add('hint');
      later(() => btn.classList.remove('hint'), 1600);
    });
    api.status(level === 0 ? '車を押すと、矢印の向きに走ります。前が空いている車から順に、全部出しましょう。' : `${all.length}台あります。3回ぶつかると失敗です。`);
    return () => timers.forEach(clearTimeout);
  },
});
