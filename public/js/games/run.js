// ゲートラン: 左右に動いて得なゲートを選び、仲間を増やしてボスに挑む
function applyGate(count, op) {
  const n = Number(op.slice(1));
  if (op[0] === '+') return count + n;
  if (op[0] === '-') return Math.max(0, count - n);
  if (op[0] === '×') return count * n;
  return Math.floor(count / n); // ÷
}

// 並びを決める種。青いゲートを選び、敵をよけるだけの人が勝てる割合が、面が進むほど下がるものを選んだ（tests/check.js で確かめる）
const RUN_SEEDS = [500, 507, 514, 521, 528, 540, 553, 616, 608, 583, 643, 580, 598, 600, 611, 735, 619, 737, 668, 857];

// 1段は、左右のゲート { gates: [左, 右], sway } か、左右の敵の数 { enemies: [左, 右] }
function makeRunLevel(level, seed = RUN_SEEDS[level]) {
  const random = makeRandom(seed);
  const int = (a, b) => a + Math.floor(random() * (b - a + 1));
  const start = int(3, 6);
  let best = start; // 毎回得な方を選んだときの人数
  const rows = [];
  const total = Math.min(14, 5 + level); // 長さ、ボスの強さ、速さには上限を付け、反射神経だけの勝負にしない
  for (let i = 0; i < total; i++) {
    let row;
    if (i % 3 === 2) {
      // 敵の群れ。初めは片側だけなので、よければ減らない。11面からは両側にもいて、少ない方を選ぶ
      const many = Math.max(2, Math.floor(best * (0.3 + random() * 0.3)));
      const few = level >= 10 && random() < 0.6 ? Math.floor(best * (0.08 + random() * 0.12)) : 0;
      row = { enemies: random() < 0.5 ? [many, few] : [few, many] };
      best -= few;
    } else {
      let good, bad;
      if (i % 3 === 0 || best > 250) {
        // 掛け算と足し算のどちらが得かは、今の人数で変わる
        const near = Math.max(2, Math.round(best * (0.6 + random() * 0.8)));
        good = best > 250 ? '+' + int(20, 60) : '×2'; bad = best > 250 ? '-' + int(20, 60) : '+' + near;
      } else {
        good = '+' + int(4, 10 + level * 3);
        bad = random() < 0.5 ? '÷2' : '-' + int(2, 6 + level * 2);
      }
      row = { gates: random() < 0.5 ? [good, bad] : [bad, good] };
      if (level >= 12 && random() < 0.6) row.sway = random() * 6; // 13面からは、ゲートの境目が左右に動くことがある
      best = Math.max(applyGate(best, row.gates[0]), applyGate(best, row.gates[1]));
    }
    rows.push(row);
  }
  return { start, rows, best, boss: Math.floor(best * Math.min(0.92, 0.6 + level * 0.04)), speed: Math.min(12, 6.5 + level * 0.6) };
}

GAMES.push({
  id: 'run', name: 'ゲートラン', about: '得なゲートを選んで仲間を増やす',
  levels: 20,
  art: `<rect width="200" height="200" fill="#7fd3f7"/><circle cx="160" cy="34" r="16" fill="#fff6c8"/><path d="M0 74h200v126H0z" fill="#2aa7dc"/><path d="M78 74h44l78 126H0z" fill="#eef1f7"/><path d="M78 74L0 200h10L82 74zM122 74l78 126h-10L118 74z" fill="#ff8d2e"/><path d="M98 74h4l3 126h-10z" fill="#c9d2e0"/><path d="M44 70h54v62H44z" fill="#2a9df0ee"/><path d="M102 70h54v62h-54z" fill="#e8372cee"/><g fill="#fff" font-family="M PLUS Rounded 1c,sans-serif" font-weight="900" font-size="25" text-anchor="middle"><text x="71" y="110">×2</text><text x="129" y="110">÷2</text></g><g transform="translate(43 134) scale(.6)">${SPRITES.hero}</g><g transform="translate(88 132) scale(.6)">${SPRITES.hero}</g><g transform="translate(24 152) scale(.72)">${SPRITES.hero}</g><g transform="translate(64 150) scale(.72)">${SPRITES.hero}</g>`,

  start(stage, level, api) {
    const data = makeRunLevel(level);
    const W = 480, H = 620, HORIZON = 150, GROUND = 510, GAP = 13;
    const canvas = document.createElement('canvas');
    const sharp = Math.min(2, Math.max(1, (devicePixelRatio || 1) * .75)); // 画面の細かさに合わせて、くっきり描く
    canvas.width = W * sharp; canvas.height = H * sharp; canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '道を走る仲間たち。左右キーかドラッグで動く');
    stage.className = 'fit';
    stage.style.setProperty('--shape', W / H);
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    // SVGの絵は描くのに時間がかかるので、先に小さいcanvasへ1度だけ写して使い回す
    const img = Object.fromEntries(['hero', 'happy', 'enemy', 'boss'].map(name => {
      const c = document.createElement('canvas'), i = spriteImage(name);
      c.width = c.height = 88 * sharp;
      i.onload = () => c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      return [name, c];
    }));
    let count = data.start, x = 0, target = 0, distance = 0, running = false, finished = false, bossLeft = data.boss, fight = 0;
    let time = 0, over = 0, clash = null, fighting = 0, bigger = 0, glow = 0, seen = count, lastPop = 0; // seen: 札に出ている、数え上げ中の人数
    // z は主人公からの距離。並べた順に奥へ置く
    // foes はいま残っている敵の数。元の enemies は、負けた後の計算に使うので変えない
    const rows = data.rows.map((r, i) => ({ ...r, foes: r.enemies && [...r.enemies], z: 14 + i * GAP }));
    const bossZ = 14 + rows.length * GAP;
    const chosen = []; // 通ったゲートと敵。負けたときに、どこで損をしたかを言うのに使う
    api.status(level === 10 ? '両側に敵がいたら、少ない方へ。' : level === 12 ? '境目が動くゲートもあります。' : level === 0 ? '指でなぞって、得なゲートへ動かします。' : `ボスは${data.boss}人。それより多く集めます。`);
    const tell = () => api.meter(['ボス', data.boss, '人'], [`${data.best - data.boss}人残し`], Math.min(1, distance / bossZ));

    // 遠いものほど小さく、地平線の近くに描く（遠近法）
    function project(px, z) {
      const k = 6 / (6 + z);
      return { x: W / 2 + px * 210 * k, y: HORIZON + (GROUND - HORIZON) * k, k };
    }

    function begin() {
      if (running || finished) return;
      running = true; api.moved(); sound('jump');
      tell();
    }
    function steer(e) {
      const r = canvas.getBoundingClientRect();
      target = Math.max(-0.75, Math.min(0.75, ((e.clientX - r.left) / r.width - 0.5) * 2.4));
    }
    canvas.onpointerdown = e => { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} steer(e); begin(); };
    canvas.onpointermove = e => { if (running) steer(e); };
    function onKey(e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      target = e.key === 'ArrowLeft' ? -0.5 : 0.5;
      begin();
    }
    addEventListener('keydown', onKey);
    // 遊び方: 指を左右になぞる
    api.guide(() => (running ? null : [-.4, .4, -.4].map(k => () => { const r = canvas.getBoundingClientRect(); return [r.x + r.width * (.5 + k * .7), r.y + r.height * .9]; })), { drag: true });

    // 縁取りの文字と、文字の幅を測るのは重い。毎コマやり直すと遅いスマホで引っかかるので、1度だけ大きめ（72px）に描いて使い回す
    const FONT = 72, labels = new Map(), widths = new Map();
    const font = size => `900 ${size}px "M PLUS Rounded 1c",sans-serif`;
    const redo = () => { labels.clear(); widths.clear(); }; // 書体が後から届いたら、描き直す
    document.fonts?.addEventListener?.('loadingdone', redo);
    function widthOf(s) {
      if (!widths.has(s)) { ctx.font = font(FONT); widths.set(s, ctx.measureText(s).width / FONT); }
      return widths.get(s);
    }
    // edge を false にすると、縁取りなし
    function text(s, tx, ty, size, color = '#fff', edge = true) {
      const key = s + edge;
      let c = labels.get(key);
      if (!c) {
        c = document.createElement('canvas'); c.width = Math.ceil((widthOf(s) + .5) * FONT); c.height = FONT * 1.6;
        const g = c.getContext('2d');
        g.font = font(FONT); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = FONT / 5; g.strokeStyle = '#1d2140'; g.lineJoin = 'round';
        if (edge) g.strokeText(s, c.width / 2, c.height / 2);
        g.fillStyle = color; g.fillText(s, c.width / 2, c.height / 2);
        labels.set(key, c);
      }
      const w = c.width * size / FONT, h = c.height * size / FONT;
      ctx.drawImage(c, tx - w / 2, ty - h / 2, w, h);
    }
    // 人数の札。群れのすぐ上に出す
    function badge(n, tx, ty, size, color, edge) {
      const digits = [...String(n)], long = digits.reduce((sum, d) => sum + widthOf(d), 0) * size, w = Math.max(size * 1.7, long + size), h = size * 1.4;
      ctx.fillStyle = edge; ctx.beginPath(); ctx.roundRect(tx - w / 2, ty - h / 2 + 3, w, h, h / 2); ctx.fill();
      ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = size / 8; ctx.beginPath(); ctx.roundRect(tx - w / 2, ty - h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
      let left = tx - long / 2; // 人数は毎コマ変わるので、0〜9の絵を並べる
      for (const d of digits) { const wide = widthOf(d) * size; text(d, left + wide / 2, ty + size * .06, size, '#fff', false); left += wide; }
    }

    // 描く人数。60人までは1人ずつ、そこからは少しずつ増やし、180人で止める。正しい人数は札の数字で示す
    const heads = n => Math.min(180, n <= 60 ? n : Math.round(60 + (n - 60) * .35));
    // 群れ。1人ずつが自分の場所を持ち、増えた人は真ん中から湧いて広がる
    function crowdOf(image, size) {
      const people = [];
      return {
        // n 人に合わせる。減った分は前の列から消え、消えた数を返す
        set(n) {
          const want = heads(n), gone = Math.max(0, people.length - want);
          people.length = Math.min(people.length, want);
          while (people.length < want) people.push({ i: people.length, x: 0, y: 0, s: running && !calm() ? 0 : 1 });
          return gone;
        },
        // 体の大きさは、増えるほど少し小さくする。道の幅からはみ出さない
        draw(px, z, dt) {
          const p = project(px, z), n = people.length, small = n > 60 ? Math.max(.66, 1 - (n - 60) * .005) : 1, s = size * p.k * small, wide = Math.min(1, dt * 11);
          if (!n) return p;
          const R = Math.sqrt(n) * 10.5 * small;
          ctx.fillStyle = '#0000001c'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, (R + size * .36) * p.k, (R * .55 + size * .13) * p.k, 0, 0, 7); ctx.fill();
          for (const q of people) {
            const r = Math.sqrt(q.i) * 10.5 * small, a = q.i * 2.4; // ひまわりの種の並び方で円く詰める
            q.x += (Math.cos(a) * r - q.x) * wide; q.y += (Math.sin(a) * r * .55 - q.y) * wide; q.s += (1 - q.s) * wide;
          }
          for (const q of [...people].sort((u, v) => u.y - v.y)) { // 奥の人から描く
            const hop = (running && !finished) || over ? Math.abs(Math.sin(time * 13 + q.i * 1.7)) * (over ? 11 : 5) : 0, d = s * q.s;
            ctx.drawImage(image(), p.x + q.x * p.k - d / 2, p.y + (q.y - hop) * p.k - d, d, d);
          }
          p.top = p.y - (R * .55 + size * small) * p.k;
          return p;
        },
      };
    }
    const team = crowdOf(() => (over ? img.happy : img.hero), 46), bosses = crowdOf(() => img.boss, 62);
    team.set(count); bosses.set(bossLeft);
    rows.forEach(r => { if (r.enemies) r.groups = r.enemies.map(n => { const g = crowdOf(() => img.enemy, 46); g.set(n); return g; }); });
    // canvasの中の位置で、粒を出す
    function at(cx, cy) { const r = canvas.getBoundingClientRect(), k = r.width / W; return [r.x + cx * k, r.y + cy * k]; }

    // 空、雲、島、海は動かないので、最初に1度だけ描いて使い回す
    const back = document.createElement('canvas'); back.width = canvas.width; back.height = canvas.height;
    {
      const g = back.getContext('2d'); g.scale(sharp, sharp);
      const sky = g.createLinearGradient(0, 0, 0, HORIZON), sea = g.createLinearGradient(0, HORIZON, 0, H);
      sky.addColorStop(0, '#4dbcf2'); sky.addColorStop(1, '#d3f2ff'); sea.addColorStop(0, '#5fc8ea'); sea.addColorStop(1, '#1590c8');
      g.fillStyle = sky; g.fillRect(0, 0, W, HORIZON);
      g.fillStyle = '#fff'; for (const [cx, cy, r] of [[70, 58, 20], [98, 48, 27], [130, 60, 19], [350, 88, 17], [374, 78, 23], [402, 90, 16]]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
      g.fillStyle = '#7fc38a'; g.beginPath(); g.ellipse(90, HORIZON, 90, 22, 0, Math.PI, 0); g.ellipse(400, HORIZON, 70, 32, 0, Math.PI, 0); g.fill();
      g.fillStyle = sea; g.fillRect(0, HORIZON, W, H);
    }
    // 海の上の橋。左右の縁は、紅白を交互に塗ると速さが伝わる
    function drawRoad() {
      ctx.drawImage(back, 0, 0, W, H);
      const strip = (l, r2, z0, z1) => { const a = project(l, z0), b2 = project(r2, z0), c = project(r2, z1), d = project(l, z1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.fill(); };
      ctx.fillStyle = '#eef1f7'; strip(-1.08, 1.08, 80, -2.2);
      for (let z = 60 - distance % 6, i = 0; z > -2.2; z -= 3, i++) {
        const end = Math.max(-2.2, z - 3);
        ctx.fillStyle = i % 2 ? '#fff' : '#ff6b3d'; strip(-1.16, -1.04, z, end); strip(1.04, 1.16, z, end);
        if (i % 2) { ctx.fillStyle = '#d3dae6'; strip(-0.015, 0.015, z, end); }
      }
    }

    // 左右のゲートの境目。動くゲートは、近づくにつれて左右に揺れる
    const middle = (r, z) => r.sway === undefined ? 0 : Math.sin(r.sway + z * 0.18) * 0.35;

    // near: いま一番手前の段か。奥の段の字は薄くして、次に選ぶ数字だけを目立たせる
    function drawRow(r, z, near, dt) {
      if (r.enemies) {
        r.groups.forEach((g, i) => {
          const n = r.foes[i];
          if (!n) return;
          const p = g.draw(i ? 0.5 : -0.5, z, dt);
          ctx.globalAlpha = near ? 1 : .55; badge(n, p.x, p.top - 15 * p.k - 6, Math.max(15, 27 * p.k), '#e8372c', '#8e160f'); ctx.globalAlpha = 1;
        });
        return;
      }
      const mid = middle(r, z);
      r.gates.forEach((op, i) => {
        const a = project(i ? mid + 0.03 : -1, z), b2 = project(i ? 1 : mid - 0.03, z);
        const h = 150 * a.k;
        const good = /[+×]/.test(op), glass = ctx.createLinearGradient(0, a.y - h, 0, a.y);
        glass.addColorStop(0, good ? '#2f9bffee' : '#ff4a42ee'); glass.addColorStop(1, good ? '#7cc8ff88' : '#ff9a9088');
        ctx.fillStyle = glass; ctx.fillRect(a.x, a.y - h, b2.x - a.x, h);
        ctx.fillStyle = good ? '#1567c4' : '#b81f1a'; // 左右の柱と上の梁
        const post = 9 * a.k; ctx.fillRect(a.x, a.y - h, post, h); ctx.fillRect(b2.x - post, a.y - h, post, h); ctx.fillRect(a.x, a.y - h - post, b2.x - a.x, post * 1.6);
        const size = Math.min(66 * a.k, (b2.x - a.x) / op.length * 1.35); // せまいゲートでもはみ出さない大きさ
        ctx.globalAlpha = near ? 1 : .45; text(op, (a.x + b2.x) / 2, a.y - h * .68, near ? Math.max(Math.min(28, (b2.x - a.x) / op.length * 1.5), size) : size); ctx.globalAlpha = 1;
      });
    }

    // 仲間が減った分だけ、前の列ではじけさせる。音は細かく、間を空けて鳴らす
    function popAt(p, gone, colors, pitch) {
      if (!gone) return;
      const [px, py] = at(p.x + (Math.random() - .5) * 70, p.y - 26);
      burst(px, py, { n: Math.min(8, 2 + gone), colors, speed: 230, size: 6, life: .4, area: 14 });
      if (time - lastPop > .05) { lastPop = time; sound('pop', pitch); }
    }
    const BLUE = ['#2f8ff0', '#8cc6ff', '#fff'], PINK = ['#e0457f', '#ff96bb', '#fff1c9'];

    // どの段を反対にしていれば一番得だったか。その後は同じ通り方をしたとして数える
    function regret() {
      let best = null;
      const total = skip => chosen.reduce((c, s, i) => { const k = i === skip ? 1 - s : s, r = rows[i]; return !c ? 0 : r.gates ? applyGate(c, r.gates[k]) : Math.max(0, c - r.enemies[k]); }, data.start);
      chosen.forEach((s, i) => { const n = total(i); if (rows[i].gates && (!best || n > best.n)) best = { n, i, op: rows[i].gates[1 - s] }; });
      const met = total(-1);
      if (!best || best.n <= met) return '';
      const nth = rows.slice(0, best.i + 1).filter(r => r.gates).length;
      return `${nth}番目のゲートで${best.op.replace('-', '−')}を選んでいれば、${best.n > data.boss && chosen.length === rows.length ? '勝てました。' : `あと${best.n - met}人多くなりました。`}`;
    }
    function end(win, text2, stars) {
      finished = true;
      if (win) { over = .01; api.win(text2, stars, { after: calm() ? 0 : 900 }); } else timer = setTimeout(() => api.lose(text2, { show: canvas }), calm() ? 0 : 650);
    }
    let timer = 0;

    function update(dt) {
      x += (target - x) * Math.min(1, dt * 12);
      if (!running || finished) return;
      if (clash) { // 敵の群れとぶつかっている間は、ゆっくり進みながら1組ずつ減る
        const c = clash; c.t = Math.min(1, c.t + dt / (calm() ? .01 : .42));
        const lost = Math.min(c.start, Math.floor(c.n * c.t)), foes = c.n - Math.floor(c.n * c.t);
        const p = project(c.side ? .5 : -.5, 1);
        popAt(p, team.set(c.start - lost), BLUE, 1.1); popAt(p, c.row.groups[c.side].set(foes), PINK, .8);
        count = c.start - lost; c.row.foes[c.side] = foes;
        distance += data.speed * dt * .12;
        if (c.t < 1) return;
        clash = null;
        if (count === 0) end(false, `仲間がいなくなりました。${regret()}`);
        return;
      }
      if (distance < bossZ - 4.5) {
        const before = distance;
        distance += data.speed * dt;
        for (const r of rows) {
          const line = r.z - (r.gates ? 0 : 2.2); // 敵とは、体が触れる少し手前でぶつかる
          if (line <= before || line > distance || finished) continue;
          const side = x < (r.gates ? middle(r, 0) : 0) ? 0 : 1;
          chosen.push(side);
          if (r.gates) {
            const next = applyGate(count, r.gates[side]), up = next > count, [sx, sy] = at(project(x, 0).x, GROUND - 120);
            sound(up ? 'good' : 'bad', up ? 1 + Math.min(1, chosen.length * .05) : 1); if (up) sound('match', 1 + chosen.length * .04);
            say(up ? `＋${next - count}` : `−${count - next}`, sx, sy, up ? '#8fe3ff' : '#ffb3ab', 34);
            if (up) { ring(sx, sy + 60, '#8fe3ff', 90, 10); glow = 1; } else jolt(canvas, 6, 0);
            const gone = (count = next, team.set(count)); if (gone) popAt(project(x, 0), 6, BLUE, .8);
            bigger = up ? 1 : -.6;
            if (count === 0) end(false, `仲間がいなくなりました。${regret()}`);
          } else if (r.enemies[side]) { clash = { row: r, side, n: r.enemies[side], start: count, t: 0 }; sound('hit'); jolt(canvas, 5, 4); return; }
        }
        tell();
        return;
      }
      // ボス戦: 両方が真ん中へ寄り、同じ数だけ減って、残った方の勝ち。だんだん速くなる
      if (!fighting) { sound('go', 1.4); jolt(canvas, 8, 5); }
      fighting += dt; target = 0;
      distance = Math.min(bossZ - 2.4, distance + dt * 6);
      if (fighting < .35 && !calm()) return;
      fight += dt * Math.max(20, data.boss / 1.1) * (.4 + Math.min(1.6, (fighting - .35) * 1.3));
      const hit = Math.min(Math.floor(fight), count, bossLeft);
      fight -= Math.floor(fight);
      count -= hit; bossLeft -= hit;
      const p = project(0, 1.2), pitch = .9 + Math.min(1, fighting * .5);
      popAt(p, team.set(count) || (hit && 1), BLUE, pitch); popAt(p, bosses.set(bossLeft) || (hit && 1), PINK, pitch * .7);
      if (bossLeft > 0 && count > 0) return;
      if (count > 0) {
        const [bx, by] = at(W / 2, project(0, 2).y - 40);
        sound('hit', .6); jolt(canvas, 10, 7, 320); ring(bx, by, '#ffe27a', 120, 12); burst(bx, by, { n: 40, colors: ['#ffcf2e', '#fff', '#ff96bb'], speed: 460, size: 10, life: .8, area: 20 });
        end(true, `${count}人残して勝ちました。最高は${data.best - data.boss}人です。`, count >= data.best - data.boss ? 3 : count >= (data.best - data.boss) * 0.5 ? 2 : 1);
      } else end(false, `ボスまで、あと${bossLeft + 1}人でした。${regret()}`);
    }

    const stop = loop(dt => {
      time += dt; if (over) over += dt;
      update(dt);
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      drawRoad();
      const bz = bossZ - distance;
      if (bz < 45 && bossLeft > 0) {
        const p = bosses.draw(0, bz, dt);
        badge(bossLeft, p.x, p.top - 20 * p.k - 8, Math.max(18, 36 * p.k), '#e8372c', '#8e160f');
      }
      // 奥から手前の順に描くと重なりが正しくなる
      const ahead = rows.filter(r => r.z - distance > 0 && r.z - distance < 32);
      for (const r of [...ahead].reverse()) drawRow(r, r.z - distance, r === ahead[0], dt);
      const p = team.draw(x, fighting ? Math.min(.9, fighting * 2) : 0, dt);
      if (glow > .03) { glow *= Math.exp(-dt * 7); ctx.fillStyle = `rgba(140,225,255,${glow * .45})`; ctx.beginPath(); ctx.ellipse(p.x, p.y - 20, 150 * (1.4 - glow * .5), 74 * (1.4 - glow * .5), 0, 0, 7); ctx.fill(); }
      if (fighting) seen = count;
      seen += (count - seen) * (calm() ? 1 : Math.min(1, dt * 14)); if (Math.abs(count - seen) < .6) seen = count;
      bigger *= Math.exp(-dt * 7);
      if (count > 0) badge(Math.round(seen), p.x, fighting ? p.y + 30 : p.top - 24, 28 * (1 + bigger * .35), '#1668c9', '#0c3f80');
      if (!running && !finished) text('触ってスタート', W / 2, 330, 34, '#ffd02e');
    });
    return () => { stop(); clearTimeout(timer); removeEventListener('keydown', onKey); document.fonts?.removeEventListener?.('loadingdone', redo); };
  },
});
