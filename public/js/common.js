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
  hero: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="120" height="120"><g stroke="#12305e" stroke-width="2.6" stroke-linejoin="round"><path d="M15 50h9v7h-9zM35 50h9v7h-9z" fill="#1b4c90"/><path d="M8 34a22 23 0 0 1 44 0v13q0 6-6 6H14q-6 0-6-6z" fill="#2f8ff0"/><path d="M29 12Q29 2 41 4q-7 2-6 8z" fill="#ff5043"/><rect x="12" y="24" width="36" height="17" rx="8.5" fill="#ffe3c4"/></g><path d="M14 23q5-8 14-8" stroke="#8cc6ff" stroke-width="3.4" stroke-linecap="round" fill="none"/><circle cx="23" cy="32" r="3.6" fill="#1b2340"/><circle cx="37" cy="32" r="3.6" fill="#1b2340"/><circle cx="24.3" cy="30.7" r="1.3" fill="#fff"/><circle cx="38.3" cy="30.7" r="1.3" fill="#fff"/><path d="M8.500 43h43v5h-43z" fill="#ff5043"/></svg>`,
  enemy: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="120" height="120"><g stroke="#4a1038" stroke-width="2.6" stroke-linejoin="round"><path d="M13 24 5 6l16 9zM47 24 55 6l-16 9z" fill="#fff1c9"/><path d="M7 35a23 22 0 0 1 46 0v20l-8-5-7 5-8-5-8 5-7-5-8 5z" fill="#e0457f"/></g><path d="M14 25q5-7 13-8" stroke="#ff96bb" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="m16 25 12 6a6 6 0 1 1-12-6zM44 25l-12 6a6 6 0 1 0 12-6z" fill="#fff"/><circle cx="22.5" cy="31" r="2.6" fill="#33092a"/><circle cx="37.5" cy="31" r="2.6" fill="#33092a"/><path d="M19 41h22q-2 8-11 8t-11-8z" fill="#5c1240"/><path d="M22 41h4l-2 4zM34 41h4l-2 4z" fill="#fff"/></svg>`,
};
SPRITES.boss = SPRITES.enemy.replace('</svg>', '<path d="M18 15 15 0l9 6 6-6 6 6 9-6-3 15z" fill="#ffcf2e" stroke="#8a5200" stroke-width="2"/></svg>');

SPRITES.hurt = SPRITES.hero.replace('#2f8ff0', '#f0483c').replace('#8cc6ff', '#ffb9b0'); // 溶岩などに触れたときの、赤い主人公

// SVGをcanvasで描ける画像に変える
function spriteImage(name) {
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(SPRITES[name]);
  return img;
}

// 端末で「動きを減らす」を選んでいるか
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// 押したボタンが消えた後、一番近い押せるボタンを選んだ状態にする。キーボードで遊ぶ人が、押すたびに画面の先頭へ戻されないように
// at は、消える前のボタンの場所（getBoundingClientRect）
function focusNear(box, at) {
  const far = b => { const r = b.getBoundingClientRect(); return Math.hypot(r.x - at.x, r.y - at.y); };
  const list = [...box.querySelectorAll('button:not(:disabled)')].map(b => ({ b, d: far(b) })).sort((p, q) => p.d - q.d);
  list[0]?.b.focus({ preventScroll: true });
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
const BUZZ = { bump: 60, hit: 25, pin: 15, good: 15, lose: [80, 60, 120], win: [30, 50, 30, 50, 60] };
const audio = { on: true, ctx: null };
function sound(name) {
  // 音を消していなければ、ぶつかったときや終わったときに短く振動させる（iPhoneのブラウザは対応していない）
  if (audio.on && BUZZ[name]) try { navigator.vibrate?.(BUZZ[name]); } catch (_) {}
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
