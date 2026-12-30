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
// 勝ったときの、目を細めて笑う主人公
SPRITES.happy = SPRITES.hero.replace(/<circle cx="[23][37]" cy="32".*?\/><circle cx="37" cy="32".*?\/><circle cx="24\.3".*?\/><circle cx="38\.3".*?\/>/, '<path d="M19 34q4-6 8 0M33 34q4-6 8 0" fill="none" stroke="#1b2340" stroke-width="3" stroke-linecap="round"/>');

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

// ---------- 手ごたえ ----------
// 判定は押した瞬間に済ませ、ここにある動きで見た目だけを後から追わせる。だから、動きの途中でも次を押せる
// 「動きを減らす」設定では、どれも何もせず、結果だけが出る

// 要素のまん中の、画面の上での位置
const mid = el => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };

// 要素を、前にあった場所 from（getBoundingClientRect）から、今の場所へ飛ばす。arc は弧の高さ
function fly(el, from, { ms = 180, arc = 24, grow = 0, delay = 0 } = {}) {
  if (calm()) return;
  el.getAnimations().forEach(a => a.cancel());
  const to = el.getBoundingClientRect();
  const dx = from.x + from.width / 2 - to.x - to.width / 2, dy = from.y + from.height / 2 - to.y - to.height / 2, s = from.width / (to.width || 1);
  if (Math.abs(dx) + Math.abs(dy) < 1) return;
  const frames = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, e = 1 - (1 - t) ** 2, up = 4 * t * (1 - t);
    return { transform: `translate(${dx * (1 - e)}px,${dy * (1 - e) - arc * up}px) scale(${s + (1 - s) * e + grow * up})` };
  });
  el.animate(frames, { duration: ms, delay, fill: 'backwards' });
}

// 数字を from から to まで数え上げる
function countUp(el, from, to, ms = 300) {
  const t0 = performance.now(), jump = calm() || document.hidden;
  if (jump) { el.textContent = to; return; }
  (function tick() {
    if (!el.isConnected) return;
    const t = Math.min(1, (performance.now() - t0) / ms);
    el.textContent = Math.round(from + (to - from) * (1 - (1 - t) ** 2));
    if (t < 1) requestAnimationFrame(tick);
  })();
}

// 要素を x,y の向きへ一度押し、揺り戻す。ぶつかった手ごたえに使う
function jolt(el, x = 6, y = 0, ms = 220) {
  if (!calm()) el.animate([0, 1, -.6, .35, -.15, 0].map(k => ({ translate: `${x * k}px ${y * k}px` })), { duration: ms });
}
// 要素を一度ふくらませて戻す
function bump(el, size = 1.25, ms = 220) {
  if (!calm()) el.animate([{ scale: 1 }, { scale: size, offset: .35 }, { scale: 1 }], { duration: ms, easing: 'ease-out' });
}

// 角丸の四角を描けない古いiPhoneでは、ふつうの四角で代える
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

// 粒、けむり、浮き文字。画面いっぱいの透明な1枚に描き、動くものがある間だけ描き直す
const fx = { parts: [], view: null, on: false };
function addParts(list) {
  if (calm() || document.hidden) return;
  fx.parts.push(...list);
  if (fx.parts.length > 400) fx.parts.splice(0, fx.parts.length - 400); // 続けて出しても重くならないように
  if (fx.on) return;
  fx.on = true;
  if (!fx.view) { fx.view = document.createElement('canvas'); fx.view.id = 'fx'; fx.view.setAttribute('aria-hidden', 'true'); document.body.append(fx.view); }
  const k = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, c = fx.view.getContext('2d');
  fx.view.width = W * k; fx.view.height = H * k; fx.view.hidden = false;
  const stop = loop(dt => {
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    fx.parts = fx.parts.filter(p => (p.age += dt) < p.life);
    for (const p of fx.parts) if (p.age > 0) drawPart(c, p, dt);
    c.globalAlpha = 1;
    if (!fx.parts.length) { stop(); fx.on = false; fx.view.hidden = true; }
  });
}
function drawPart(c, p, dt) {
  const t = p.age / p.life;
  p.vy += p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
  c.globalAlpha = p.kind === 'puff' ? .75 * (1 - t) : Math.min(1, (1 - t) * 3);
  if (p.kind === 'text') {
    const s = t < .15 ? .5 + t / .15 * .7 : Math.max(1, 1.2 - (t - .15) * 2);
    c.font = `900 ${p.size * s}px "M PLUS Rounded 1c",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = p.size / 4; c.strokeStyle = '#1d2340'; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.color; c.fillText(p.text, p.x, p.y);
  } else if (p.kind === 'ring') {
    c.strokeStyle = p.color; c.lineWidth = p.width * (1 - t); c.beginPath(); c.arc(p.x, p.y, p.size * (1 - (1 - t) ** 3), 0, 7); c.stroke();
  } else if (p.kind === 'puff') {
    c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (.5 + t), 0, 7); c.fill();
  } else if (p.kind === 'star') { // 細長い十字のきらめき
    const r = p.size * Math.sin(t * Math.PI), q = r * .22;
    c.fillStyle = p.color; c.beginPath(); c.moveTo(p.x, p.y - r); c.lineTo(p.x + q, p.y - q); c.lineTo(p.x + r, p.y); c.lineTo(p.x + q, p.y + q); c.lineTo(p.x, p.y + r); c.lineTo(p.x - q, p.y + q); c.lineTo(p.x - r, p.y); c.lineTo(p.x - q, p.y - q); c.fill();
  } else if (p.kind === 'paper') { // 紙吹雪。ひらひら回る
    c.save(); c.translate(p.x, p.y); c.rotate(p.turn + p.age * 5); c.scale(1, Math.cos(p.age * 9 + p.turn)); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size * .8, p.size, p.size * 1.6); c.restore();
  } else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (1 - t * .8), 0, 7); c.fill(); }
}
// (x,y) から粒を散らす。angle は飛ぶ向き、wide は広がり（ラジアン）
function burst(x, y, { n = 12, colors = ['#fff'], kind = 'dot', speed = 170, size = 5, life = .5, fall = 500, drag = 2, angle = -Math.PI / 2, wide = Math.PI * 2, area = 0, wait = 0 } = {}) {
  addParts(Array.from({ length: n }, (_, i) => {
    const a = angle + (Math.random() - .5) * wide, v = speed * (.4 + Math.random() * .8), at = Math.random() * 7, r = Math.random() * area;
    return { kind, x: x + Math.cos(at) * r, y: y + Math.sin(at) * r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, fall, drag, size: size * (.6 + Math.random() * .7), color: colors[i % colors.length], life: life * (.7 + Math.random() * .6), age: -wait * Math.random(), turn: at };
  }));
}
const smoke = (x, y, n = 6, color = '#fff', more = {}) => burst(x, y, { n, colors: [color], kind: 'puff', speed: 60, size: 11, life: .5, fall: -40, drag: 3, ...more });
const ring = (x, y, color = '#fff', size = 40, width = 7) => addParts([{ kind: 'ring', x, y, vx: 0, vy: 0, fall: 0, color, size, width, life: .35, age: 0 }]);
// 「＋93」のような、浮き上がって消える文字
const say = (text, x, y, color = '#fff', size = 26) => addParts([{ kind: 'text', text, x, y, vx: 0, vy: -90, fall: 90, color, size, life: .8, age: 0 }]);

// ---------- 白い手 ----------
// 広告でおなじみの指さす手。1面の遊び方と、ヒントを、文ではなくこれで見せる
const HAND = '<svg viewBox="0 0 60 66" aria-hidden="true"><path d="M20 6q7-1 8 6l2 15q2-4 7-2 2-3 7-1 3-3 7 0 4 3 4 10 1 9-3 16l-1 8H25l-3-7Q12 43 8 38q-3-5 1-8 4-2 8 2l3 3-4-23q-1-6 4-6z" fill="#fff" stroke="#24304f" stroke-width="3.4" stroke-linejoin="round"/><path d="M31 28l1 8M38 26l1 9M45 25l1 9" stroke="#24304f" stroke-width="2.4" stroke-linecap="round"/><path d="M25 58h27v6H25z" fill="#e8372c" stroke="#24304f" stroke-width="3" stroke-linejoin="round"/></svg>';
const TIP = [21, 8]; // 絵の中の、指先の位置
const hand = { el: null, run: 0 };
function hideHand() { hand.run++; if (hand.el) hand.el.hidden = true; }
// spots は、指す要素か、[x, y] を返す関数の一覧。順に指し、くり返す。drag なら押したままなぞる
async function pointHand(spots, { drag = false, times = Infinity } = {}) {
  hideHand();
  const run = hand.run;
  if (!spots || !spots.length) return;
  if (!hand.el) { hand.el = document.createElement('div'); hand.el.id = 'hand'; hand.el.innerHTML = HAND; document.body.append(hand.el); }
  const el = hand.el, put = s => { const [x, y] = typeof s === 'function' ? s() : mid(s); return `translate(${x - TIP[0]}px,${y - TIP[1]}px)`; };
  const alive = () => run === hand.run && spots.every(s => typeof s === 'function' || s.isConnected);
  const move = async (frames, ms) => { try { await el.animate(frames, { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished; } catch (_) { /* 途中で消したとき */ } };
  el.hidden = false; el.getAnimations().forEach(a => a.cancel());
  if (calm()) { el.style.transform = put(spots[0]); return; }
  for (let n = 0; n < times; n++) {
    let at = put(spots[0]);
    await move([{ transform: at + ' translate(14px,26px)', opacity: 0 }, { transform: at, opacity: 1 }], 260);
    for (let i = 0; i < spots.length; i++) {
      if (!alive()) { if (run === hand.run) hideHand(); return; }
      const next = put(spots[i]);
      if (i) await move([{ transform: at + (drag ? ' scale(.88)' : '') }, { transform: next + (drag ? ' scale(.88)' : '') }], drag ? 240 : 380);
      at = next;
      if (!alive()) { if (run === hand.run) hideHand(); return; }
      if (!drag || !i) { await move([{ transform: at }, { transform: at + ' scale(.82)' }], 150); if (run === hand.run) { const [x, y] = typeof spots[i] === 'function' ? spots[i]() : mid(spots[i]); ring(x, y, '#ffffff', 26, 5); } }
      if (!drag) await move([{ transform: at + ' scale(.82)' }, { transform: at }], 160);
    }
    await move([{ transform: at, opacity: 1 }, { transform: at + ' translate(8px,18px)', opacity: 0 }], 300);
    await move([{ opacity: 0 }, { opacity: 0 }], 350);
    if (run !== hand.run) return;
  }
  hideHand();
}

// ---------- 文 ----------
// 日本語が言葉の途中で折れないよう、切れてよい所だけに <wbr> を入れる。使えない端末では、そのまま入れる
function setText(el, text) {
  if (!window.Intl?.Segmenter) { el.textContent = text; return; }
  const out = [];
  for (const { segment: w } of new Intl.Segmenter('ja', { granularity: 'word' }).segment(text)) {
    const prev = out.at(-1);
    // 助詞や約物は前の言葉に、数の単位は数字につなげる。文が終わった後の言葉は、つなげない
    if (prev && (/^[、。！？」）\s]+$/.test(w) || !/。\s*$/.test(prev) && (/^[ぁ-んー]+$/.test(w) || /[「（\s\d×÷+−]$/.test(prev)))) out[out.length - 1] += w; else out.push(w);
  }
  // 1文ごとに箱へ入れる。2文あるときは、まず文の切れ目で折れる
  const lines = [[]];
  for (const t of out) { lines.at(-1).push(t); if (/。\s*$/.test(t)) lines.push([]); }
  el.replaceChildren(...lines.filter(l => l.length).map(l => { const s = document.createElement('span'); s.className = 'line'; s.append(...l.flatMap((t, i) => (i ? [document.createElement('wbr'), t] : [t]))); return s; }));
}

// ---------- 音 ----------
// 音のファイルは使わず、その場で波形を作って鳴らす
// 1つの音 = [高さHz, 終わりの高さHz, 始まる秒, 長さ秒, 波の形, 大きさ]。noise は「ザッ」という雑音で、高さはこもり具合になる
const SOUNDS = {
  tap: [[520, 560, 0, .05, 'triangle', .25], [1400, 900, 0, .025, 'noise', .12]],
  tick: [[660, 660, 0, .045, 'triangle', .2]],
  lift: [[380, 620, 0, .09, 'sine', .28]],
  pour: [[500, 1500, 0, .34, 'noise', .3], [260, 640, 0, .34, 'sine', .14]],
  cork: [[900, 260, 0, .07, 'sine', .4], [2000, 900, 0, .03, 'noise', .25]],
  pin: [[2100, 1700, 0, .06, 'triangle', .2], [620, 210, .02, .13, 'triangle', .3], [3000, 1800, 0, .05, 'noise', .25]],
  coin: [[1250, 1250, 0, .03, 'square', .035], [1870, 1870, .025, .07, 'square', .035]],
  hiss: [[4200, 1600, 0, .4, 'noise', .22]],
  jump: [[260, 620, 0, .16, 'sine', .25]],
  good: [[520, 780, 0, .12, 'triangle', .3]],
  match: [[660, 660, 0, .08, 'triangle', .26], [990, 990, .06, .16, 'triangle', .26], [2600, 5200, 0, .16, 'noise', .07]],
  bad: [[260, 150, 0, .18, 'square', .12]],
  hit: [[190, 60, 0, .13, 'square', .16], [900, 300, 0, .09, 'noise', .4]],
  pop: [[430, 180, 0, .05, 'triangle', .22], [1500, 700, 0, .03, 'noise', .14]],
  go: [[110, 330, 0, .34, 'sawtooth', .09], [500, 1100, 0, .3, 'noise', .12]],
  bump: [[130, 50, 0, .2, 'square', .2], [700, 200, 0, .14, 'noise', .55]],
  star: [[1050, 1050, 0, .07, 'triangle', .24], [1570, 1570, .05, .22, 'triangle', .2]],
  win: [[523, 523, 0, .14, 'triangle', .3], [659, 659, .12, .14, 'triangle', .3], [784, 784, .24, .3, 'triangle', .3]],
  lose: [[330, 300, 0, .2, 'triangle', .25], [230, 160, .2, .4, 'triangle', .25]],
};
const BUZZ = { bump: 60, hit: 25, pin: 15, good: 15, match: 18, cork: 15, lose: [80, 60, 120], win: [30, 50, 30, 50, 60] };
const audio = { on: true, ctx: null, noise: null };
// ドレミソラ。続けるほど上がっていく音に使う。n 番目の音の高さの倍率を返す
const scale = n => 2 ** (([0, 2, 4, 7, 9][n % 5] + 12 * Math.min(2, Math.floor(n / 5))) / 12);
function sound(name, pitch = 1) {
  // 音を消していなければ、ぶつかったときや終わったときに短く振動させる（iPhoneのブラウザは対応していない）
  if (audio.on && BUZZ[name]) try { navigator.vibrate?.(BUZZ[name]); } catch (_) {}
  const c = audio.ctx;
  if (!audio.on || !c || c.state !== 'running') return;
  for (const [from, to, wait, sec, type, volume] of SOUNDS[name]) {
    const t = c.currentTime + wait, v = c.createGain();
    let part; // [鳴らすもの, 高さのつまみ]
    v.gain.setValueAtTime(volume, t); v.gain.exponentialRampToValueAtTime(.001, t + sec);
    if (type === 'noise') {
      if (!audio.noise) { audio.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate); const d = audio.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const n = c.createBufferSource(), f = c.createBiquadFilter();
      n.buffer = audio.noise; f.type = 'bandpass'; f.Q.value = .8; n.connect(f).connect(v); part = [n, f.frequency];
    } else { const o = c.createOscillator(); o.type = type; o.connect(v); part = [o, o.frequency]; }
    const [source, hz] = part;
    hz.setValueAtTime(from * pitch, t); hz.exponentialRampToValueAtTime(to * pitch, t + sec);
    v.connect(c.destination); source.start(t); source.stop(t + sec);
  }
}
// ブラウザの決まりで、音は利用者が画面を触ってからでないと鳴らせない
function unlockSound() {
  try {
    audio.ctx = audio.ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {});
  } catch (_) { /* 音が出ない環境でも遊べるようにする */ }
}
