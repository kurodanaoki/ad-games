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
    canvas.width = W; canvas.height = H; canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '道を走る仲間たち。左右キーかドラッグで動く');
    stage.className = 'fit';
    stage.style.setProperty('--shape', W / H);
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    const img = { hero: spriteImage('hero'), enemy: spriteImage('enemy'), boss: spriteImage('boss') };
    let count = data.start, x = 0, target = 0, distance = 0, running = false, finished = false, bossLeft = data.boss, fight = 0;
    // z は主人公からの距離。並べた順に奥へ置く
    const rows = data.rows.map((r, i) => ({ ...r, z: 14 + i * GAP }));
    const bossZ = 14 + rows.length * GAP;
    api.status('ドラッグか左右キーで動きます。触ると走り出します。' + (level === 10 ? '両側に敵がいたら、少ない方へ。' : level === 12 ? '境目が動くゲートもあります。' : ''));

    // 遠いものほど小さく、地平線の近くに描く（遠近法）
    function project(px, z) {
      const k = 6 / (6 + z);
      return { x: W / 2 + px * 210 * k, y: HORIZON + (GROUND - HORIZON) * k, k };
    }

    function begin() {
      if (running || finished) return;
      running = true;
      api.status(`ボスは${data.boss}人です。それより多く集めましょう。`);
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

    function text(s, tx, ty, size, color = '#fff') {
      ctx.font = `900 ${size}px "M PLUS Rounded 1c",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = size / 5; ctx.strokeStyle = '#1d2140'; ctx.lineJoin = 'round';
      ctx.strokeText(s, tx, ty); ctx.fillStyle = color; ctx.fillText(s, tx, ty);
    }

    // 人数が多くても描くのは60人まで。数字で正しい人数を示す
    function crowd(image, n, px, z, size) {
      const p = project(px, z);
      const list = [];
      for (let i = 0; i < Math.min(n, 60); i++) {
        const r = Math.sqrt(i) * 11, a = i * 2.4; // ひまわりの種の並び方で円く詰める
        list.push([Math.cos(a) * r, Math.sin(a) * r * 0.55, i]);
      }
      list.sort((q, w) => q[1] - w[1]); // 奥の人から描く
      for (const [dx, dy, i] of list) {
        const hop = running && !finished ? Math.abs(Math.sin(distance * 2.2 + i)) * 5 : 0;
        const s = size * p.k;
        ctx.fillStyle = '#0002'; ctx.beginPath(); ctx.ellipse(p.x + dx * p.k, p.y + dy * p.k - 1, s * .34, s * .1, 0, 0, 7); ctx.fill(); // 足もとの影
        ctx.drawImage(image, p.x + dx * p.k - s / 2, p.y + (dy - hop) * p.k - s, s, s);
      }
      return p;
    }

    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON), sea = ctx.createLinearGradient(0, HORIZON, 0, H);
    sky.addColorStop(0, '#4dbcf2'); sky.addColorStop(1, '#d3f2ff'); sea.addColorStop(0, '#5fc8ea'); sea.addColorStop(1, '#1590c8');
    // 海の上の橋。左右の縁は、紅白を交互に塗ると速さが伝わる
    function drawRoad() {
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON);
      ctx.fillStyle = '#fff'; for (const [cx, cy, r] of [[70, 58, 20], [98, 48, 27], [130, 60, 19], [350, 88, 17], [374, 78, 23], [402, 90, 16]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#7fc38a'; ctx.beginPath(); ctx.ellipse(90, HORIZON, 90, 22, 0, Math.PI, 0); ctx.ellipse(400, HORIZON, 70, 32, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = sea; ctx.fillRect(0, HORIZON, W, H);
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

    function drawRow(r, z) {
      if (r.enemies) {
        r.enemies.forEach((n, i) => {
          if (!n) return;
          const p = crowd(img.enemy, n, i ? 0.5 : -0.5, z, 44);
          text(n, p.x, p.y - 95 * p.k, Math.max(17, 44 * p.k));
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
        text(op, (a.x + b2.x) / 2, a.y - h / 2, Math.max(17, Math.min(60 * a.k, (b2.x - a.x) / op.length * 1.35))); // せまいゲートでもはみ出さない大きさ
      });
    }

    function update(dt) {
      x += (target - x) * Math.min(1, dt * 12);
      if (!running || finished) return;
      if (distance < bossZ - 2.2) {
        const before = distance;
        distance += data.speed * dt;
        for (const r of rows) {
          if (r.z > before && r.z <= distance) {
            const side = x < (r.gates ? middle(r, 0) : 0) ? 0 : 1;
            if (r.gates) {
              const next = applyGate(count, r.gates[side]);
              sound(next > count ? 'good' : 'bad');
              count = next;
            } else if (r.enemies[side]) { count = Math.max(0, count - r.enemies[side]); sound('hit'); }
            if (count === 0) { finished = true; api.lose('仲間がいなくなりました。'); }
          }
        }
        return;
      }
      // ボス戦: 両方が同じ数だけ減り、残った方の勝ち
      fight += dt * Math.max(20, data.boss / 1.4);
      const hit = Math.min(Math.floor(fight), count, bossLeft);
      fight -= Math.floor(fight);
      count -= hit; bossLeft -= hit;
      if (bossLeft === 0 || count === 0) {
        finished = true;
        if (count > 0) api.win(`${count}人残して勝ちました。最高は${data.best - data.boss}人です。`, count >= data.best - data.boss ? 3 : count >= (data.best - data.boss) * 0.5 ? 2 : 1);
        else api.lose(`ボスの${data.boss}人に届きませんでした。`);
      }
    }

    return (() => {
      const stop = loop(dt => {
        update(dt);
        drawRoad();
        const bz = bossZ - distance;
        if (bz < 45 && bossLeft > 0) {
          const p = crowd(img.boss, bossLeft, 0, bz, 62);
          text(bossLeft, p.x, p.y - 125 * p.k, Math.max(17, 56 * p.k), '#ffd02e');
        }
        // 奥から手前の順に描くと重なりが正しくなる
        for (const r of [...rows].reverse()) {
          const z = r.z - distance;
          if (z > 0 && z < 32) drawRow(r, z);
        }
        crowd(img.hero, count, x, 0, 44);
        text(count, project(x, 0).x, GROUND + 78, 40);
        if (!running && !finished) text('触ってスタート', W / 2, 330, 34, '#ffd02e');
      });
      return () => { stop(); removeEventListener('keydown', onKey); };
    })();
  },
});
