// どのゲームからも使う共通部品
// 各ゲームは GAMES に自分を追加する。main.js はこの一覧だけを見て画面を作る
const GAMES = [];

// 種(seed)が同じなら毎回同じ数列になる乱数。面の内容を固定するために使う
function makeRandom(seed) {
  let a = seed;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// キャラクターの絵。SVGなのでHTMLにもcanvasにも同じものを使える
const SPRITES = {
  hero: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="120" height="120"><path d="M14 58v-8h11v8zM35 58v-8h11v8z" fill="#123f7d"/><path d="M8 34a22 24 0 0 1 44 0v14q0 6-6 6H14q-6 0-6-6z" fill="#2a86e8"/><path d="M40 13q12 8 12 21v14q0 6-6 6H34q10-18 6-41z" fill="#1668c9"/><rect x="13" y="24" width="34" height="17" rx="8" fill="#ffe0bd"/><circle cx="23" cy="32" r="3" fill="#1d2140"/><circle cx="37" cy="32" r="3" fill="#1d2140"/><path d="M29 11q1-12 13-9-8 2-6 10z" fill="#e8372c"/></svg>`,
  enemy: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="120" height="120"><path d="M12 24 5 5l17 11zM48 24 55 5 38 16z" fill="#fff1c9"/><path d="M7 36a23 23 0 0 1 46 0v20l-8-5-7 6-8-6-8 6-7-6-8 5z" fill="#d13a7a"/><path d="M41 16q12 8 12 20v20l-8-5-7 6q8-20 3-41z" fill="#a8235c"/><path d="m16 25 12 6a6 6 0 1 1-12-6zM44 25l-12 6a6 6 0 1 0 12-6z" fill="#fff"/><circle cx="22" cy="31" r="2.5"/><circle cx="38" cy="31" r="2.5"/><path d="M19 42h22l-4 6-4-4-3 4-4-4-4 4z" fill="#fff"/></svg>`,
};
SPRITES.boss = SPRITES.enemy.replace('</svg>', '<path d="M18 15 15 0l9 6 6-6 6 6 9-6-3 15z" fill="#ffd02e"/></svg>');

// SVGをcanvasで描ける画像に変える
function spriteImage(name) {
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(SPRITES[name]);
  return img;
}

// 毎フレーム draw(経過秒) を呼ぶ。戻り値を呼ぶと止まる
function loop(draw) {
  let last = performance.now();
  let id = requestAnimationFrame(tick);
  let alive = true;
  function tick(now) {
    // タブを離れて戻ったとき一気に進まないよう、最大0.05秒に抑える
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    draw(dt);
    if (alive) id = requestAnimationFrame(tick);
  }
  return function stop() { alive = false; cancelAnimationFrame(id); };
}

// 効果音。音のファイルは使わず、その場で波形を作って鳴らす
// 1つの音 = [高さHz, 終わりの高さHz, 始まる秒, 長さ秒, 波の形, 大きさ]
const SOUNDS = {
  tap: [[520, 520, 0, .06, 'triangle', .25]],
  pour: [[300, 720, 0, .22, 'sine', .25]],
  pin: [[900, 300, 0, .12, 'triangle', .3]],
  good: [[520, 780, 0, .12, 'triangle', .3]],
  bad: [[260, 150, 0, .18, 'square', .12]],
  hit: [[180, 70, 0, .12, 'square', .15]],
  go: [[140, 420, 0, .35, 'sawtooth', .1]],
  bump: [[120, 60, 0, .2, 'square', .2]],
  win: [[523, 523, 0, .14, 'triangle', .3], [659, 659, .12, .14, 'triangle', .3], [784, 784, .24, .3, 'triangle', .3]],
  lose: [[330, 300, 0, .2, 'triangle', .25], [230, 160, .2, .4, 'triangle', .25]],
};
const audio = { on: true, ctx: null };
function sound(name) {
  if (!audio.on || !audio.ctx || audio.ctx.state !== 'running') return;
  for (const [from, to, wait, sec, type, volume] of SOUNDS[name]) {
    const t = audio.ctx.currentTime + wait;
    const o = audio.ctx.createOscillator(), v = audio.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + sec);
    v.gain.setValueAtTime(volume, t); v.gain.exponentialRampToValueAtTime(.001, t + sec);
    o.connect(v).connect(audio.ctx.destination); o.start(t); o.stop(t + sec);
  }
}
// ブラウザの決まりで、音は利用者が画面を触ってからでないと鳴らせない
function unlockSound() {
  try {
    audio.ctx = audio.ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {});
  } catch (_) { /* 音が出ない環境でも遊べるようにする */ }
}
