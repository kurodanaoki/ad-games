// 3つそろえ: 重なった札を取って手元に並べる。同じ絵が3枚そろうと消え、手元が7枚になると失敗
const TRAY = 7;
// 並びを決める種。よく考えて取る人が勝てる割合が、面が進むほど100%から40%へ下がるものを選んだ（tests/check.js で確かめる）
const TILE_SEEDS = [900, 913, 926, 939, 952, 965, 979, 999, 1014, 1019, 1037, 1050, 1061, 1070, 1093, 1105, 1109, 1126, 1140, 1148];
const TILE_SETTINGS = Array.from({ length: 20 }, (_, i) => ({
  triples: 4 + i,          // そろえる組の数（札の数はこの3倍）
  kinds: Math.min(12, 4 + Math.floor(i / 2)), // 絵の種類
  layers: Math.min(5, 2 + Math.floor(i / 4)), // 重なりの深さ
  open: i < 5 ? 2 : 3,                        // 同時に集めかけにする組の数。多いほど難しい
  seed: TILE_SEEDS[i],
}));
const TILE_W = 14, TILE_H = 16; // 盤の広さ。札1枚は 2×2 で、1ずつずらして重ねられる

const covers = (a, b) => a.z > b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
const isFree = (tile, left) => !left.some(t => covers(t, tile));

// 必ず解ける並びの作り方: 先に札の場所だけを決め、実際に上から取っていく順番を1つ作る。
// その順番の中で「集めかけの組は3つまで」を守って絵を割り当てるので、その順に取れば手元は最大6枚で済む
function makeTileLevel(set) {
  const random = makeRandom(set.seed);
  const int = n => Math.floor(random() * n);
  const total = set.triples * 3;
  const tiles = [];
  for (let z = 0; tiles.length < total; z++) {
    // 下の段から順に埋める。1段ごとに位置を1ずつずらすので、上の札は下の札にまたがって重なる
    const goal = Math.ceil(total * Math.min(1, (z + 1) / set.layers));
    while (tiles.length < goal) {
      const spots = [];
      for (let x = z % 2; x <= TILE_W - 2; x += 2) for (let y = z % 2; y <= TILE_H - 2; y += 2) {
        const tile = { x, y, z };
        if (tiles.some(t => t.z === z && t.x === x && t.y === y)) continue;
        // 一番下は真ん中に寄せ、上の段は、まだ取れる札をふさぐ場所ほど選ばれやすくする
        const middle = -(Math.abs(x + 1 - TILE_W / 2) + Math.abs(y + 1 - TILE_H / 2)) * 0.45;
        const blocks = z ? tiles.filter(t => covers(tile, t) && isFree(t, tiles)).length * 1.3 : 0;
        spots.push([random() * 2 + middle + blocks, tile]);
      }
      if (!spots.length) break;
      tiles.push(spots.reduce((p, q) => (q[0] > p[0] ? q : p))[1]);
    }
  }
  tiles.forEach((t, i) => { t.id = i; });

  let left = [...tiles], groups = [], started = 0;
  const order = [], need = tiles.length / 3;
  while (left.length) {
    const free = left.filter(t => isFree(t, left));
    const tile = free[int(free.length)];
    left = left.filter(t => t !== tile);
    order.push(tile.id);
    const canStart = started < need && groups.length < set.open;
    if (canStart && (!groups.length || random() < 0.6)) {
      const kinds = Array.from({ length: set.kinds }, (_, k) => k).filter(k => !groups.some(g => g.kind === k));
      groups.push({ kind: kinds[int(kinds.length)], n: 0 });
      started++;
      tile.kind = groups.at(-1).kind; groups.at(-1).n = 1;
    } else {
      const g = groups[int(groups.length)];
      tile.kind = g.kind; g.n++;
      if (g.n === 3) groups = groups.filter(x => x !== g);
    }
  }
  return { tiles, order };
}

// 今の盤から全部取り切れる順番を探し、札の並びで返す。見つからなければ null
// 1枚ずつ試し、行き詰まったら1つ前へ戻って別の札を試す（深さ優先探索）。画面が止まらないよう、ms で打ち切る
function solveTile(left, aside, tray, ms = 150) {
  const stopAt = performance.now() + ms, seen = new Set(), path = [], gone = new Set();
  const above = new Map(left.map(t => [t, left.filter(o => covers(o, t))]));
  const all = [...aside, ...left], held = {};
  tray.forEach(t => { held[t.kind] = (held[t.kind] || 0) + 1; });
  let size = tray.length;
  function search() {
    if (path.length === all.length) return true;
    const key = all.map(t => (gone.has(t) ? 1 : 0)).join('');
    if (seen.has(key) || performance.now() > stopAt) return false; // 残り方が同じなら、手元も同じなので調べ直さない
    seen.add(key);
    const free = all.filter(t => !gone.has(t) && (above.get(t) || []).every(o => gone.has(o)));
    // すぐ3枚そろう絵から試すと、早く見つかる
    const need = t => { const have = held[t.kind] || 0; return free.filter(o => o.kind === t.kind).length + have >= 3 ? 3 - have : 9 - have; };
    for (const { t } of free.map(t => ({ t, n: need(t) })).sort((a, b) => a.n - b.n)) {
      const had = held[t.kind] || 0, before = size;
      if (had < 2 && size + 1 >= TRAY) continue;
      held[t.kind] = had === 2 ? 0 : had + 1; size += had === 2 ? -2 : 1;
      gone.add(t); path.push(t);
      if (search()) return true;
      gone.delete(t); path.pop();
      held[t.kind] = had; size = before;
    }
    return false;
  }
  return search() ? path : null;
}

// 手元の枚数と、いま取れる枚数を見て選ぶ人に plays 回遊ばせ、勝てた割合（%）を返す
function carefulRate(tiles, plays) {
  const random = makeRandom(77), under = tiles.map(t => tiles.flatMap((o, i) => (covers(t, o) ? [i] : []))), cover = tiles.map(t => tiles.filter(o => covers(o, t)).length);
  let wins = 0;
  for (let n = 0; n < plays; n++) {
    const above = [...cover], held = Array(TILE_ART.length).fill(0);
    let free = tiles.flatMap((_, i) => (above[i] ? [] : [i])), size = 0;
    while (free.length && size < TRAY) {
      const see = Array(TILE_ART.length).fill(0);
      free.forEach(i => { see[tiles[i].kind]++; });
      let pick = 0, top = -1;
      for (const i of free) { const k = tiles[i].kind, v = (held[k] === 2 ? 100 : 0) + (held[k] + see[k] >= 3 ? 50 : 0) + held[k] * 10 + see[k] + random() * 2; if (v > top) { top = v; pick = i; } }
      free = free.filter(i => i !== pick);
      for (const i of under[pick]) if (!--above[i]) free.push(i);
      const k = tiles[pick].kind;
      if (held[k] === 2) { held[k] = 0; size -= 2; } else { held[k]++; size++; }
    }
    if (!free.length && size < TRAY) wins++;
  }
  return wins / plays * 100;
}

// 札の絵。40×40の中に描く
const berry = (x, y, r, c, e) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${e}" stroke-width="1.6"/><circle cx="${x - r * .35}" cy="${y - r * .35}" r="${r * .24}" fill="#fff" opacity=".85"/>`;
const TILE_ART = [
  `<path d="M20 36C8 31 3 20 8 13q5-5 12-2 7-3 12 2c5 7 0 18-12 23z" fill="#f2384a" stroke="#a5152b" stroke-width="1.8"/><path d="M20 12l-9-2 5-3-1-5 5 4 5-4-1 5 5 3z" fill="#55b544" stroke="#2c7a2a" stroke-width="1.6" stroke-linejoin="round"/><g fill="#ffe48a"><ellipse cx="14" cy="18" rx="1" ry="1.6"/><ellipse cx="21" cy="17" rx="1" ry="1.6"/><ellipse cx="27" cy="19" rx="1" ry="1.6"/><ellipse cx="17" cy="24" rx="1" ry="1.6"/><ellipse cx="24" cy="25" rx="1" ry="1.6"/><ellipse cx="20" cy="30" rx="1" ry="1.6"/></g>`,
  `<path d="M20 12C9 6 4 15 6 23s8 14 14 11c6 3 12-3 14-11S31 6 20 12z" fill="#7cc940" stroke="#3f7f1d" stroke-width="1.8"/><path d="M20 12q0-6 4-9" fill="none" stroke="#6b4426" stroke-width="2.6" stroke-linecap="round"/><path d="M11 17q2-4 5-4" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".8"/>`,
  `<circle cx="20" cy="22" r="14" fill="#ff9a26" stroke="#c4620a" stroke-width="1.8"/><path d="M20 9q8-7 13-3-4 7-13 3z" fill="#4fae45" stroke="#2c7a2a" stroke-width="1.4"/><path d="M11 18q2-5 7-6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".75"/><g fill="#d9740f"><circle cx="24" cy="29" r="1"/><circle cx="28" cy="25" r="1"/><circle cx="19" cy="31" r="1"/></g>`,
  berry(12, 16, 5.6, '#8b4fd8', '#532294') + berry(20, 14, 5.6, '#8b4fd8', '#532294') + berry(28, 16, 5.6, '#8b4fd8', '#532294') + berry(16, 24, 5.6, '#9a5fe4', '#532294') + berry(24, 24, 5.6, '#9a5fe4', '#532294') + berry(20, 32, 5.6, '#a56cec', '#532294') + '<path d="M20 9V3q6-1 9 3-4 4-9 3" fill="#55b544" stroke="#2c7a2a" stroke-width="1.4"/>',
  '<path d="M12 25Q14 10 27 4 25 14 29 25" fill="none" stroke="#5b8a2c" stroke-width="2.4"/><path d="M27 4q9-1 10 6-8 1-10-6z" fill="#55b544" stroke="#2c7a2a" stroke-width="1.4"/>' + berry(12, 28, 7.6, '#e0233f', '#8f0f28') + berry(28, 28, 7.6, '#e0233f', '#8f0f28'),
  '<path d="M3 14h34a17 19 0 0 1-34 0z" fill="#3f9f45" stroke="#1f6a2c" stroke-width="1.8"/><path d="M6.5 14h27a13.5 15 0 0 1-27 0z" fill="#f6f5d8"/><path d="M9 14h22a11 12.5 0 0 1-22 0z" fill="#ff4f5b"/><g fill="#3a1a1a"><ellipse cx="15" cy="18" rx="1.1" ry="1.7"/><ellipse cx="21" cy="21" rx="1.1" ry="1.7"/><ellipse cx="26" cy="17.5" rx="1.1" ry="1.7"/></g>',
  '<path d="M8 6q4-3 6 0 1 14 20 17 3 3 0 6Q8 34 6 12z" fill="#ffd93b" stroke="#b98700" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 11q3 13 18 16" stroke="#fff3a6" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M8 6q4-3 6 0l0 3H7z" fill="#7a5a1c"/>',
  '<path d="M4 22C4 8 14 4 20 4s16 4 16 18z" fill="#e8453c" stroke="#94201b" stroke-width="1.8"/><path d="M13 22h14l1 9q-8 6-16 0z" fill="#fff0d6" stroke="#b08a5c" stroke-width="1.8"/><g fill="#fff"><circle cx="14" cy="13" r="3.4"/><circle cx="25" cy="10" r="2.8"/><circle cx="29" cy="17.5" r="2.2"/></g>',
  '<path d="M6 35Q8 18 19 13q9 0 8 9Q21 32 6 35z" fill="#ff8b2b" stroke="#c2570a" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 22l5 4M11 27l4 3" stroke="#c2570a" stroke-width="1.8" stroke-linecap="round"/><path d="M23 15q-1-9 3-12 3 5 1 9 5-4 9-3-1 6-9 9z" fill="#55b544" stroke="#2c7a2a" stroke-width="1.5" stroke-linejoin="round"/>',
  '<circle cx="20" cy="20" r="15" fill="#e2a65a" stroke="#99602a" stroke-width="1.8"/><path d="M20 6.5a13.5 13.5 0 0 1 13 13q-2 5-5 3t-5 3-6-1-5 1-4-5a13.5 13.5 0 0 1 12-14z" fill="#ff8fb8"/><circle cx="20" cy="20" r="5" fill="#fffaf0" stroke="#99602a" stroke-width="1.6"/><g stroke-width="2.2" stroke-linecap="round"><path d="M12 14l2 1" stroke="#fff"/><path d="M19 10l2 1" stroke="#ffe04a"/><path d="M27 13l-1 2" stroke="#5cc9f5"/><path d="M29 20l-2 1" stroke="#fff"/><path d="M11 20l2-1" stroke="#5cc9f5"/></g>',
  '<g fill="#4dbb50" stroke="#247a33" stroke-width="1.6"><path d="M20 20C8 20 4 14 8 9q5-4 12 11zM20 20C20 8 26 4 31 8q4 5-11 12zM20 20c12 0 16 6 12 11q-5 4-12-11zM20 20c0 12-6 16-11 12q-4-5 11-12z"/></g><path d="M20 20L10 11M20 20l10-10M20 20l10 10M20 20l-9 10" stroke="#a5e59a" stroke-width="1.8" stroke-linecap="round"/>',
  '<path d="M20 3l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffce2b" stroke="#c07a00" stroke-width="1.8" stroke-linejoin="round"/><path d="M20 9l-3 7-6 1" stroke="#fff3b0" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
];
const tileFace = k => `<svg viewBox="0 0 40 40" aria-hidden="true">${TILE_ART[k]}</svg>`;
const KIND_COLORS = ['#f2384a', '#7cc940', '#ff9a26', '#9a5fe4', '#e0233f', '#ff4f5b', '#ffd93b', '#e8453c', '#ff8b2b', '#ff8fb8', '#4dbb50', '#ffce2b']; // はじける粒の色
const TILE_NAMES = ['いちご', '青りんご', 'みかん', 'ぶどう', 'さくらんぼ', 'すいか', 'バナナ', 'きのこ', 'にんじん', 'ドーナツ', 'クローバー', '星'];

GAMES.push({
  id: 'tile', name: '3つそろえ', about: '重なった札を取って、同じ絵を3枚集める',
  levels: TILE_SETTINGS.length,
  // hard は曜日で決まる難しさ（0〜5）。よく考えて取る人が勝てる割合が、目安に入る種を探す
  daily(seed, hard) {
    if (hard === undefined) return { triples: 16, kinds: 9, layers: 4, open: 3, seed };
    const [triples, kinds, layers, low, high] = [[10, 7, 3, 90, 100], [11, 7, 3, 85, 100], [12, 8, 3, 75, 95], [13, 8, 4, 65, 90], [15, 9, 4, 55, 80], [16, 10, 4, 40, 65]][hard];
    let best = null;
    for (let i = 0; i < 12; i++) {
      const set = { triples, kinds, layers, open: 3, seed: seed + i }, rate = carefulRate(makeTileLevel(set).tiles, 40);
      const off = Math.max(low - rate, rate - high, 0);
      if (!best || off < best.off) best = { off, set };
      if (!off) break;
    }
    return best.set;
  },
  art: `<rect width="200" height="200" fill="#8fd9f7"/><path d="M0 74q60-34 110-8t90-12v146H0z" fill="#a5dc7c"/><path d="M0 128q90-30 200 0v72H0z" fill="#7cc65b"/>` + [[24, 46, 6], [128, 46, 3], [50, 96, 2], [104, 96, 7], [76, 30, 9], [22, 144, 0], [76, 144, 0], [130, 144, 0]].map(([x, y, k]) =>
    `<g transform="translate(${x} ${y})"><rect y="7" width="48" height="48" rx="10" fill="#7d9a5a"/><rect y="4" width="48" height="48" rx="10" fill="#d9d2b4"/><rect width="48" height="48" rx="10" fill="#fffdf4"/><g transform="translate(5 5) scale(.95)">${TILE_ART[k]}</g></g>`).join(''),

  start(stage, level, api) {
    const set = typeof level === 'object' ? level : TILE_SETTINGS[level];
    const { tiles, order } = makeTileLevel(set);
    let left = [...tiles], tray = [], aside = [], over = false, helps = 0, undos = 3, canSet = true, told = null; // told: ヒントで教えた札
    let last = null; // 直前に取った札。そろって消えた後は戻せない
    let way = order.map(id => tiles[id]); // ヒントで示す、取り切れる順番。違う札を取ったら、次のヒントで探し直す
    const history = [], timers = [];
    const later = (work, ms) => { const id = setTimeout(work, ms); timers.push(id); return id; };
    stage.className = 'tiles';
    stage.innerHTML = '<div class="pile"></div><div class="aside"></div><div class="tray" role="group" aria-label="手元の札"></div>';
    const [pile, asideBox, trayBox] = stage.children;
    trayBox.innerHTML = '<span></span>'.repeat(TRAY);
    const undo = api.tool('undo', '1枚戻す', stepBack), put = api.tool('aside', '3枚よける', setAside);
    for (const b of [undo, put]) b.append(document.createElement('em')); // 残りの回数
    undo.dataset.t = 'undo'; put.dataset.t = 'aside';

    // 札のない上下を切り取り、手元の枠までの距離を縮める
    const top = Math.min(...tiles.map(t => t.y)), rows = Math.max(...tiles.map(t => t.y)) + 2 - top;
    pile.style.aspectRatio = `${TILE_W} / ${rows + 0.6}`;
    stage.style.setProperty('--shape', TILE_W / (rows + 0.6));

    // 札1枚につきボタンを1つ作り、盤、手元、よけた段の間をそのまま動かす。作り直さないので、動きがつながって見える
    const face = tiles.map(t => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tile'; b.dataset.id = t.id; b.innerHTML = tileFace(t.kind);
      b.style.cssText = `left:${t.x / TILE_W * 100}%;top:${(t.y - top) / (rows + 0.6) * 100}%;z-index:${t.z + 1};--z:${t.z}`;
      return b;
    });
    if (!calm()) { pile.classList.add('deal'); later(() => pile.classList.remove('deal'), 700); }

    let matched = []; // 3枚そろって、消えるのを待っている札
    // いまの答えに画面を合わせる。場所が変わった札は、前の場所から飛ばす
    function render(hint, moving) {
      const shown = [...tray];
      if (matched.length) shown.splice(matched.at, 0, ...matched);
      const place = [...left.map(t => [t, pile]), ...aside.map(t => [t, asideBox]), ...shown.map((t, i) => [t, trayBox.children[i]])];
      const jumps = [];
      for (const [t, box] of place) {
        const b = face[t.id], off = box === pile ? !isFree(t, left) : box !== asideBox;
        if (b.parentNode !== box) { if (b.isConnected) jumps.push([t, b, b.getBoundingClientRect()]); }
        if (b.disabled !== off) b.disabled = off;
        b.classList.toggle('hint', hint === t.id);
        const name = (box === asideBox ? 'よけた札 ' : '') + TILE_NAMES[t.kind];
        if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name);
      }
      for (const [t, box] of place) if (face[t.id].parentNode !== box) box.append(face[t.id]);
      for (const [t, b, from] of jumps) fly(b, from, moving === t ? { ms: 200, arc: 26, grow: .12 } : { ms: 130, arc: 0 });
      face.forEach((b, i) => { if (b.isConnected && !place.some(([t]) => t.id === i)) b.remove(); });
      const n = shown.length;
      trayBox.className = 'tray' + (n >= 6 ? ' full' : n === 5 ? ' near' : '');
      undo.querySelector('em').textContent = undos; undo.disabled = !last || !undos || over;
      put.querySelector('em').textContent = canSet ? 1 : 0; put.disabled = !canSet || tray.length < 3 || over;
      undo.classList.remove('hint'); put.classList.remove('hint');
      const rest = left.length + aside.length;
      if (level !== 0 || rest < tiles.length) api.meter(['残り', rest, '枚'], helps ? `助け${helps}回` : ['助けなし'], 1 - (rest + tray.length) / tiles.length);
    }
    // そろった3枚を、真ん中に寄せてはじけさせる。次の札が押されたら、待たずに片づける
    function clear() {
      if (!matched.length) return;
      const list = matched.map(t => face[t.id]), kind = matched[0].kind; clearTimeout(matched.timer); matched = [];
      const spots = list.map(b => b.getBoundingClientRect()), [x, y] = [spots[1].x + spots[1].width / 2, spots[1].y + spots[1].height / 2];
      if (!calm()) list.forEach((b, i) => {
        const c = b.cloneNode(true); c.className = 'tile gone'; c.removeAttribute('data-id'); c.setAttribute('aria-hidden', 'true');
        c.style.cssText = `position:fixed;left:${spots[i].x}px;top:${spots[i].y}px;width:${spots[i].width}px;height:${spots[i].height}px`;
        document.body.append(c);
        c.animate([{ transform: 'none' }, { transform: `translate(${(1 - i) * spots[0].width * 1.02}px,-6px) scale(1.12)`, offset: .55 }, { transform: `translate(${(1 - i) * spots[0].width * 1.02}px,-6px) scale(0)` }], { duration: 210, easing: 'ease-in' }).onfinish = () => {
          c.remove();
          if (i === 1) { ring(x, y - 6, '#fff', 46); burst(x, y - 6, { n: 18, colors: [KIND_COLORS[kind], '#fff', '#ffe27a'], speed: 280, size: 7, life: .5 }); }
        };
      });
      sound('match', scale(Math.min(9, pairs++)));
      render();
    }
    let pairs = 0;

    function take(tile) {
      if (over || !tile) return;
      clear();
      history.push({ left, tray, aside, way });
      const from = aside.includes(tile) ? 'aside' : 'left';
      if (from === 'aside') aside = aside.filter(t => t !== tile); else left = left.filter(t => t !== tile);
      const before = way;
      way = way?.[0] === tile ? way.slice(1) : null;
      // 同じ絵の隣に入れると、そろい具合が見やすい
      const at = tray.findLastIndex(t => t.kind === tile.kind);
      tray = at < 0 ? [...tray, tile] : [...tray.slice(0, at + 1), tile, ...tray.slice(at + 1)];
      last = { tile, from, way: before };
      api.moved();
      const same = tray.filter(t => t.kind === tile.kind);
      sound('tap', [1, 1.2, 1.45][same.length - 1]);
      if (same.length === 3) {
        // 判定はここで済ませる。3枚並んだ所を見せてから消す
        const spot = tray.indexOf(same[0]);
        tray = tray.filter(t => t.kind !== tile.kind); last = null;
        matched = same; matched.at = spot;
        render(null, tile);
        if (calm()) clear(); else matched.timer = later(clear, 320);
      } else render(null, tile);
      if (!left.length && !aside.length && !tray.length) {
        over = true;
        api.win(helps ? `助けを${helps}回使って全部そろえました。` : '助けなしで全部そろえました。', helps === 0 ? 3 : helps === 1 ? 2 : 1, { after: calm() ? 350 : 850 });
      } else if (tray.length >= TRAY) {
        over = true; render();
        let found;
        later(() => { trayBox.classList.add('lost'); jolt(trayBox, 7, 0, 300); sound('bump'); }, calm() ? 0 : 230);
        later(() => { found = backTo(); }, calm() ? 0 : 560); // 探す間は画面が止まるので、揺れが収まってから
        later(() => api.lose('手元がいっぱいになりました。', { show: trayBox, steps: found.steps, back() {
          ({ left, tray, aside } = found.state); way = found.way; history.length -= found.steps;
          over = false; last = null; render();
        } }), calm() ? 500 : 850);
      }
    }
    // 負けたときに戻る所。取り切れる順番が残っている、一番近い手を探す。時間内に見つからなければ1手前
    function backTo() {
      const stopAt = performance.now() + 240;
      for (let steps = 1; steps <= Math.min(15, history.length) && performance.now() < stopAt; steps++) {
        const state = history.at(-steps), found = solveTile(state.left, state.aside, state.tray, 30);
        if (found) return { steps, state, way: found };
      }
      return { steps: 1, state: history.at(-1), way: null };
    }
    const byId = b => b && [...left, ...aside].find(t => t.id === Number(b.dataset.id));
    pile.onclick = asideBox.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      const at = btn.getBoundingClientRect();
      take(byId(btn));
      focusNear(stage, at);
    };
    function stepBack() {
      if (!last || !undos || over) return;
      const { tile } = last;
      tray = tray.filter(t => t !== tile);
      if (last.from === 'aside') aside = [...aside, tile]; else left = [...left, tile];
      way = last.way; last = null; undos--; helps++; history.pop();
      sound('lift', .8); render(null, tile);
    }
    function setAside() {
      if (!canSet || tray.length < 3 || over) return;
      clear();
      aside = tray.slice(0, 3); tray = tray.slice(3); canSet = false; last = way = null; helps++;
      sound('lift'); render(null, aside[1]);
    }
    // ヒント: 取り切れる順番の、次の札を指す。順番がないときは星を減らさず、立て直す道具を光らせる
    api.onHint(() => {
      if (over) return;
      clear();
      way = way || solveTile(left, aside, tray);
      if (way) {
        if (told !== way[0]) helps++; // 取る前にもう一度押しても、同じ札なら1回と数える
        told = way[0]; render(told.id); api.point([face[told.id]]);
        return;
      }
      const can = [undo, put].filter(b => !b.disabled);
      render(); can.forEach(b => b.classList.add('hint'));
      api.status('取り切れる順番が見つかりません。' + (can.length ? can.map(b => `「${b.querySelector('small').textContent}」`).join('か') + 'で立て直せます。' : '「やり直す」を押してください。'));
    });
    // 遊び方: 次にそろう3枚を順に指す
    api.guide(() => { if (over || !way) return null; const free = way.filter(t => aside.includes(t) || isFree(t, left)), k = way[0].kind; return free.filter(t => t.kind === k).slice(0, 3).map(t => face[t.id]); });
    if (level === 0) api.status('同じ絵を3枚取ると消えます。手元が7枚になると失敗です。');
    render();
    return () => timers.forEach(clearTimeout);
  },
});
