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
const TILE_NAMES = ['いちご', '青りんご', 'みかん', 'ぶどう', 'さくらんぼ', 'すいか', 'バナナ', 'きのこ', 'にんじん', 'ドーナツ', 'クローバー', '星'];

GAMES.push({
  id: 'tile', name: '3つそろえ', about: '重なった札を取って、同じ絵を3枚集める',
  levels: TILE_SETTINGS.length,
  daily: seed => ({ triples: 16, kinds: 9, layers: 4, open: 3, seed }),
  art: `<rect width="200" height="200" fill="#8fd9f7"/><path d="M0 74q60-34 110-8t90-12v146H0z" fill="#a5dc7c"/><path d="M0 128q90-30 200 0v72H0z" fill="#7cc65b"/>` + [[24, 46, 6], [128, 46, 3], [50, 96, 2], [104, 96, 7], [76, 30, 9], [22, 144, 0], [76, 144, 0], [130, 144, 0]].map(([x, y, k]) =>
    `<g transform="translate(${x} ${y})"><rect y="7" width="48" height="48" rx="10" fill="#7d9a5a"/><rect y="4" width="48" height="48" rx="10" fill="#d9d2b4"/><rect width="48" height="48" rx="10" fill="#fffdf4"/><g transform="translate(5 5) scale(.95)">${TILE_ART[k]}</g></g>`).join(''),

  start(stage, level, api) {
    const set = typeof level === 'object' ? level : TILE_SETTINGS[level];
    const { tiles, order } = makeTileLevel(set);
    let left = [...tiles], tray = [], aside = [], over = false, timer = 0, helps = 0, undos = 3, canSet = true;
    let last = null; // 直前に取った札。そろって消えた後は戻せない
    let way = order.map(id => tiles[id]); // ヒントで示す、取り切れる順番。違う札を取ったら、次のヒントで探し直す
    stage.className = 'tiles';
    stage.innerHTML = '<div class="pile"></div><div class="aside"></div><div class="tray" role="group" aria-label="手元の札"></div><div class="tools"><button type="button" class="tool" data-t="undo"></button><button type="button" class="tool" data-t="aside"></button></div>';
    const [pile, asideBox, trayBox, tools] = stage.children;

    // 札のない上下を切り取り、手元の枠までの距離を縮める
    const top = Math.min(...tiles.map(t => t.y)), rows = Math.max(...tiles.map(t => t.y)) + 2 - top;
    pile.style.aspectRatio = `${TILE_W} / ${rows + 0.6}`;
    stage.style.setProperty('--shape', TILE_W / (rows + 0.6));

    function render(hint) {
      pile.innerHTML = left.map(t => {
        const free = isFree(t, left);
        return `<button type="button" class="tile ${hint === t.id ? 'hint' : ''}" data-id="${t.id}" ${free ? '' : 'disabled'} aria-label="${TILE_NAMES[t.kind]}" style="left:${t.x / TILE_W * 100}%;top:${(t.y - top) / (rows + 0.6) * 100}%;z-index:${t.z + 1}">${tileFace(t.kind)}</button>`;
      }).join('');
      asideBox.innerHTML = aside.map(t => `<button type="button" class="tile ${hint === t.id ? 'hint' : ''}" data-id="${t.id}" aria-label="よけた札 ${TILE_NAMES[t.kind]}">${tileFace(t.kind)}</button>`).join('');
      trayBox.innerHTML = Array.from({ length: TRAY }, (_, i) => `<span class="${tray[i] ? 'tile' : ''}" ${tray[i] ? `role="img" aria-label="${TILE_NAMES[tray[i].kind]}"` : ''}>${tray[i] ? tileFace(tray[i].kind) : ''}</span>`).join('');
      tools.children[0].innerHTML = ICON.undo + `<small>1枚戻す</small><em>${undos}</em>`;
      tools.children[0].disabled = !last || !undos || over;
      tools.children[1].innerHTML = ICON.aside + `<small>3枚よける</small><em>${canSet ? 1 : 0}</em>`;
      tools.children[1].disabled = !canSet || tray.length < 3 || over;
      for (const b of tools.children) b.classList.remove('hint');
      api.status(`残り${left.length + aside.length}枚。手元は${TRAY}枚になると失敗です。`);
    }

    function take(tile) {
      if (over || !tile) return;
      const from = aside.includes(tile) ? 'aside' : 'left';
      if (from === 'aside') aside = aside.filter(t => t !== tile); else left = left.filter(t => t !== tile);
      const before = way;
      way = way?.[0] === tile ? way.slice(1) : null;
      // 同じ絵の隣に入れると、そろい具合が見やすい
      const at = tray.findLastIndex(t => t.kind === tile.kind);
      tray.splice(at < 0 ? tray.length : at + 1, 0, tile);
      last = { tile, from, way: before };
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
    pile.onclick = asideBox.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const at = btn.getBoundingClientRect();
      take(byId(btn));
      focusNear(stage, at);
    };
    tools.children[0].onclick = () => {
      if (!last || !undos) return;
      tray = tray.filter(t => t !== last.tile);
      if (last.from === 'aside') aside.push(last.tile); else left.push(last.tile);
      way = last.way; last = null; undos--; helps++;
      render();
    };
    tools.children[1].onclick = () => {
      if (!canSet || tray.length < 3) return;
      aside = tray.splice(0, 3); canSet = false; last = way = null; helps++;
      render();
    };
    // ヒント: 取り切れる順番の、次の札を光らせる。順番がないときは星を減らさず、立て直す道具を光らせる
    api.onHint(() => {
      if (over) return;
      way = way || solveTile(left, aside, tray);
      if (way) { helps++; render(way[0].id); return; }
      const can = [...tools.children].filter(b => !b.disabled && b.dataset.t);
      can.forEach(b => b.classList.add('hint'));
      api.status('ここから取り切れる順番が見つかりません。' + (can.length ? can.map(b => `「${b.querySelector('small').textContent}」`).join('か') + 'を使いましょう。' : '「やり直す」を押しましょう。'));
    });
    render();
    return () => clearTimeout(timer);
  },
});
