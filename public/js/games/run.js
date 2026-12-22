// ゲートラン: 左右に動いて得なゲートを選び、仲間を増やしてボスに挑む
function applyGate(count, op) {
  const n = Number(op.slice(1));
  if (op[0] === '+') return count + n;
  if (op[0] === '-') return Math.max(0, count - n);
  if (op[0] === '×') return count * n;
  return Math.floor(count / n); // ÷
}

function makeRunLevel(level) {
  const random = makeRandom(500 + level * 7);
  const int = (a, b) => a + Math.floor(random() * (b - a + 1));
  const start = int(3, 6);
  let best = start; // 毎回得な方を選んだときの人数
  const rows = [];
  const total = Math.min(14, 5 + level); // 長さ、ボスの強さ、速さには上限を付け、反射神経だけの勝負にしない
  for (let i = 0; i < total; i++) {
    let row;
    if (i % 3 === 2) {
      // 敵の群れ。片側だけにいるので、よければ避けられる
      row = { enemy: Math.max(2, Math.floor(best * (0.3 + random() * 0.3))), side: random() < 0.5 ? -1 : 1 };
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
      best = Math.max(applyGate(best, row.gates[0]), applyGate(best, row.gates[1]));
    }
    rows.push(row);
  }
  return { start, rows, best, boss: Math.floor(best * Math.min(0.92, 0.6 + level * 0.04)), speed: Math.min(12, 6.5 + level * 0.6) };
}

GAMES.push({
  id: 'run', name: 'ゲートラン', about: '得なゲートを選んで仲間を増やす',
  levels: 20,
  art: `<rect width="200" height="200" fill="#ff9d5c"/><circle cx="100" cy="58" r="34" fill="#ffe08a"/><path d="M0 74q50-20 100 0t100-4v130H0z" fill="#e8743b"/><path d="M78 74h44l78 126H0z" fill="#59607e"/><path d="M98 74h4l3 126h-10z" fill="#ffffffaa"/><path d="M44 70h54v62H44z" fill="#2a9df0ee"/><path d="M102 70h54v62h-54z" fill="#e8372cee"/><g fill="#fff" font-family="Dela Gothic One,sans-serif" font-size="25" text-anchor="middle"><text x="71" y="110">×2</text><text x="129" y="110">÷2</text></g><g transform="translate(43 134) scale(.6)">${SPRITES.hero}</g><g transform="translate(88 132) scale(.6)">${SPRITES.hero}</g><g transform="translate(24 152) scale(.72)">${SPRITES.hero}</g><g transform="translate(64 150) scale(.72)">${SPRITES.hero}</g>`,

  start(stage, level, api) {
    const data = makeRunLevel(level);
    const W = 480, H = 620, HORIZON = 150, GROUND = 510, GAP = 13;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H; canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '道を走る仲間たち。左右キーかドラッグで動く');
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    const img = { hero: spriteImage('hero'), enemy: spriteImage('enemy'), boss: spriteImage('boss') };
    let count = data.start, x = 0, target = 0, distance = 0, running = false, finished = false, bossLeft = data.boss, fight = 0;
    // z は主人公からの距離。並べた順に奥へ置く
    const rows = data.rows.map((r, i) => ({ ...r, z: 14 + i * GAP }));
    const bossZ = 14 + rows.length * GAP;
    api.status('ドラッグか左右キーで動きます。触ると走り出します。');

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
      ctx.font = `${size}px "Dela Gothic One",sans-serif`;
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
        ctx.drawImage(image, p.x + dx * p.k - s / 2, p.y + (dy - hop) * p.k - s, s, s);
      }
      return p;
    }

    function drawRoad() {
      ctx.fillStyle = '#ffb27a'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(W / 2, 110, 62, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8743b'; ctx.fillRect(0, HORIZON, W, H);
      const far = project(1.1, 80), near = project(1.1, -1.6);
      ctx.fillStyle = '#59607e'; ctx.beginPath();
      ctx.moveTo(W - far.x, far.y); ctx.lineTo(far.x, far.y); ctx.lineTo(near.x, near.y + 40); ctx.lineTo(W - near.x, near.y + 40); ctx.fill();
      ctx.fillStyle = '#ffffff66';
      for (let z = 60 - distance % 4; z > -1.6; z -= 4) {
        const a = project(0, z), b2 = project(0, Math.max(-1.6, z - 1.6));
        ctx.beginPath(); ctx.moveTo(a.x - 5 * a.k, a.y); ctx.lineTo(a.x + 5 * a.k, a.y);
        ctx.lineTo(b2.x + 5 * b2.k, b2.y); ctx.lineTo(b2.x - 5 * b2.k, b2.y); ctx.fill();
      }
    }

    function drawRow(r, z) {
      if (r.enemy) {
        const p = crowd(img.enemy, r.enemy, r.side * 0.5, z, 44);
        text(r.enemy, p.x, p.y - 95 * p.k, Math.max(17, 44 * p.k));
        return;
      }
      r.gates.forEach((op, i) => {
        const a = project(i ? 0.03 : -1, z), b2 = project(i ? 1 : -0.03, z);
        const h = 150 * a.k;
        ctx.fillStyle = /[+×]/.test(op) ? '#2a9df0d9' : '#e8372cd9';
        ctx.fillRect(a.x, a.y - h, b2.x - a.x, h);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 * a.k; ctx.strokeRect(a.x, a.y - h, b2.x - a.x, h);
        text(op, (a.x + b2.x) / 2, a.y - h / 2, Math.max(17, 60 * a.k));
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
            if (r.gates) {
              const next = applyGate(count, r.gates[x < 0 ? 0 : 1]);
              sound(next > count ? 'good' : 'bad');
              count = next;
            } else if ((x < 0 ? -1 : 1) === r.side) { count = Math.max(0, count - r.enemy); sound('hit'); }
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
