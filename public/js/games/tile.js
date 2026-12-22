// 3つそろえ: 重なった札を取って手元に並べる。同じ絵が3枚そろうと消え、手元が7枚になると失敗
const TRAY = 7;
const TILE_SETTINGS = Array.from({ length: 20 }, (_, i) => ({
  triples: 4 + i,          // そろえる組の数（札の数はこの3倍）
  kinds: Math.min(12, 4 + Math.floor(i / 2)), // 絵の種類
  layers: Math.min(5, 2 + Math.floor(i / 4)), // 重なりの深さ
  open: i < 5 ? 2 : 3,                        // 同時に集めかけにする組の数。多いほど難しい
  seed: 900 + i * 13,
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

// 札の絵。40×40の中に描く
const TILE_ART = [
  '<path d="m20 4 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffc21f"/>',
  '<path d="M20 35C-4 19 8 2 20 13 32 2 44 19 20 35z" fill="#f0384c"/>',
  '<path d="M20 4c9 12 12 16 12 21a12 12 0 0 1-24 0c0-5 3-9 12-21z" fill="#2a9df0"/>',
  '<path d="M6 32C4 12 18 5 35 6c0 18-9 29-25 25l14-15z" fill="#3fae5a"/>',
  '<path d="M27 5a16 16 0 1 0 8 23A14 14 0 0 1 27 5z" fill="#7a5ae0"/>',
  '<path d="M20 3 36 15 20 37 4 15z" fill="#21c1c7"/><path d="M4 15h32L20 37z" fill="#1496a8"/>',
  '<path d="M23 3 8 23h10l-3 14 17-21H21z" fill="#ff8a1f"/>',
  '<path d="M4 20C6 0 34 0 36 20z" fill="#d9382f"/><path d="M14 20h12v11q-6 6-12 0z" fill="#e9c9a0"/><g fill="#fff"><circle cx="14" cy="13" r="3"/><circle cx="25" cy="10" r="3"/></g>',
  '<path d="M4 20q12-16 24 0l9-8v16l-9-8q-12 16-24 0z" fill="#ff7aa8"/><circle cx="12" cy="18" r="2" fill="#1d2140"/>',
  '<g fill="#b768e8"><circle cx="20" cy="10" r="7"/><circle cx="30" cy="18" r="7"/><circle cx="26" cy="30" r="7"/><circle cx="14" cy="30" r="7"/><circle cx="10" cy="18" r="7"/></g><circle cx="20" cy="21" r="6" fill="#ffd94a"/>',
  '<path d="M20 12C8 6 3 16 6 25s10 13 14 10c4 3 11-1 14-10S32 6 20 12z" fill="#6cc04a"/><path d="M20 12q0-7 6-9" fill="none" stroke="#6b4426" stroke-width="3"/>',
  '<path d="M8 36V16L20 5l12 11v20z" fill="#8a94b8"/><path d="M16 36V24h8v12z" fill="#ffe08a"/>',
];
const tileFace = k => `<svg viewBox="0 0 40 40" aria-hidden="true">${TILE_ART[k]}</svg>`;
const TILE_NAMES = ['星', 'ハート', 'しずく', '葉', '月', '宝石', 'いなずま', 'きのこ', '魚', '花', 'りんご', '家'];

GAMES.push({
  id: 'tile', name: '3つそろえ', about: '重なった札を取って、同じ絵を3枚集める',
  levels: TILE_SETTINGS.length,
  daily: seed => ({ triples: 16, kinds: 9, layers: 4, open: 3, seed }),
  art: `<rect width="200" height="200" fill="#3f8f63"/><path d="M0 150h200v50H0z" fill="#8a5a3c"/>` + [[24, 30, 0], [84, 22, 1], [130, 52, 3], [52, 74, 6], [104, 92, 9], [22, 146, 4], [74, 146, 4], [126, 146, 4]].map(([x, y, k]) =>
    `<g transform="translate(${x} ${y})"><rect y="5" width="48" height="48" rx="9" fill="#c9b27c"/><rect width="48" height="48" rx="9" fill="#fffaf0"/><g transform="translate(6 6) scale(.9)">${TILE_ART[k]}</g></g>`).join(''),

  start(stage, level, api) {
    const set = typeof level === 'object' ? level : TILE_SETTINGS[level];
    const { tiles, order } = makeTileLevel(set);
    let left = [...tiles], tray = [], aside = [], over = false, timer = 0, helps = 0, undos = 3, canSet = true;
    let last = null; // 直前に取った札。そろって消えた後は戻せない
    stage.className = 'tiles';
    stage.innerHTML = '<div class="pile"></div><div class="aside"></div><div class="tray" role="group" aria-label="手元の札"></div><div class="tools"><button type="button" class="tool" data-t="undo"></button><button type="button" class="tool" data-t="aside"></button></div>';
    const [pile, asideBox, trayBox, tools] = stage.children;

    // 札のない上下を切り取り、手元の枠までの距離を縮める
    const top = Math.min(...tiles.map(t => t.y)), rows = Math.max(...tiles.map(t => t.y)) + 2 - top;
    pile.style.aspectRatio = `${TILE_W} / ${rows + 0.6}`;

    function render(hint) {
      pile.innerHTML = left.map(t => {
        const free = isFree(t, left);
        return `<button type="button" class="tile ${hint === t.id ? 'hint' : ''}" data-id="${t.id}" ${free ? '' : 'disabled'} aria-label="${TILE_NAMES[t.kind]}" style="left:${t.x / TILE_W * 100}%;top:${(t.y - top) / (rows + 0.6) * 100}%;z-index:${t.z + 1}">${tileFace(t.kind)}</button>`;
      }).join('');
      asideBox.innerHTML = aside.map(t => `<button type="button" class="tile ${hint === t.id ? 'hint' : ''}" data-id="${t.id}" aria-label="よけた札 ${TILE_NAMES[t.kind]}">${tileFace(t.kind)}</button>`).join('');
      trayBox.innerHTML = Array.from({ length: TRAY }, (_, i) => `<span class="${tray[i] ? 'tile' : ''}" ${tray[i] ? `role="img" aria-label="${TILE_NAMES[tray[i].kind]}"` : ''}>${tray[i] ? tileFace(tray[i].kind) : ''}</span>`).join('');
      tools.children[0].textContent = `1枚戻す（あと${undos}回）`;
      tools.children[0].disabled = !last || !undos || over;
      tools.children[1].textContent = canSet ? '3枚よける' : 'よけ済み';
      tools.children[1].disabled = !canSet || tray.length < 3 || over;
      api.status(`残り${left.length + aside.length}枚。手元は${TRAY}枚になると失敗です。`);
    }

    function take(tile) {
      if (over || !tile) return;
      const from = aside.includes(tile) ? 'aside' : 'left';
      if (from === 'aside') aside = aside.filter(t => t !== tile); else left = left.filter(t => t !== tile);
      // 同じ絵の隣に入れると、そろい具合が見やすい
      const at = tray.findLastIndex(t => t.kind === tile.kind);
      tray.splice(at < 0 ? tray.length : at + 1, 0, tile);
      last = { tile, from };
      if (tray.filter(t => t.kind === tile.kind).length === 3) { tray = tray.filter(t => t.kind !== tile.kind); last = null; sound('good'); }
      else sound('tap');
      if (!left.length && !aside.length && !tray.length) {
        over = true;
        timer = setTimeout(() => api.win(helps ? `助けを${helps}回使って全部そろえました。` : '助けなしで全部そろえました。', helps === 0 ? 3 : helps === 1 ? 2 : 1), 350);
      } else if (tray.length >= TRAY) {
        over = true;
        timer = setTimeout(() => api.lose('手元がいっぱいになりました。集めかけの絵を増やしすぎないのがこつです。'), 500);
      }
      render();
    }
    const byId = b => b && [...left, ...aside].find(t => t.id === Number(b.dataset.id));
    pile.onclick = e => take(byId(e.target.closest('button')));
    asideBox.onclick = pile.onclick;
    tools.children[0].onclick = () => {
      if (!last || !undos) return;
      tray = tray.filter(t => t !== last.tile);
      if (last.from === 'aside') aside.push(last.tile); else left.push(last.tile);
      last = null; undos--; helps++;
      render();
    };
    tools.children[1].onclick = () => {
      if (!canSet || tray.length < 3) return;
      aside = tray.splice(0, 3); canSet = false; last = null; helps++;
      render();
    };
    // ヒント: 手元の札とそろうものを優先し、なければ「必ず解ける順番」で次に来る札を光らせる
    api.onHint(() => {
      if (over) return;
      const free = [...aside, ...left.filter(t => isFree(t, left))];
      const count = k => tray.filter(t => t.kind === k).length;
      const taken = order.filter(id => ![...left, ...aside].some(t => t.id === id));
      const onPath = taken.every((id, i) => order[i] === id);
      const next = onPath ? tiles[order[taken.length]]
        : free.sort((a, b) => count(b.kind) - count(a.kind) || free.filter(t => t.kind === b.kind).length - free.filter(t => t.kind === a.kind).length)[0];
      helps++;
      render(next.id);
    });
    render();
    return () => clearTimeout(timer);
  },
});
