// 画面の切り替えと、クリア記録・日替わりの管理
{
  const $ = id => document.getElementById(id);
  const KEY = 'ad-games-v1';

  // 記録の形: { pin: { done: [0, 1], last: 2, stars: { 0: 3 } }, daily: { last: '2026-12-22', streak: 3, best: 5, stars: 3 }, sound: true }
  let save = {};
  try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { /* 保存できない環境でも遊べるようにする */ }
  function record(id) {
    const r = save[id] || (save[id] = { done: [], last: 0 });
    r.stars = r.stars || {};
    return r;
  }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) {} }

  let game = null, level = 0, stop = null, hint = null, fails = 0;
  let daily = null;  // 今日の1面を遊んでいるときは、その日付とゲーム。遊ぶうちに0時を過ぎても、始めた日の記録にする

  // ---------- 今日の1面 ----------
  // 日付から種を作るので、同じ日はだれが開いても同じ面になる
  const DAILY_GAMES = ['tile', 'park', 'water'];
  const dayKey = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const dayNumber = key => Math.round(Date.parse(key + 'T00:00:00Z') / 86400000);
  function today() {
    const key = dayKey(), n = dayNumber(key);
    return { key, game: GAMES.find(g => g.id === DAILY_GAMES[n % DAILY_GAMES.length]), seed: n * 101 };
  }
  // 昨日か今日に遊んでいれば続いている。1日空いたら0に戻る
  const streak = () => save.daily && dayNumber(dayKey()) - dayNumber(save.daily.last) <= 1 ? save.daily.streak : 0;
  function winDaily(stars) {
    const key = daily.key, before = save.daily || { streak: 0, best: 0 };
    if (before.last === key) before.stars = Math.max(before.stars, stars);
    else if (before.last > key) return; // もう次の日の分を終えている
    else { const n = before.last && dayNumber(key) - dayNumber(before.last) === 1 ? before.streak + 1 : 1; save.daily = { last: key, streak: n, best: Math.max(before.best, n), stars }; }
  }

  const starRow = (n, max = 3) => `<span class="stars" role="img" aria-label="星${n}つ">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

  // ---------- 一覧 ----------
  function showHome() {
    leave();
    game = null; daily = null;
    $('play').hidden = true;
    $('home').hidden = false;
    const t = today(), cleared = save.daily && save.daily.last === t.key, days = streak();
    $('daily').innerHTML = `<span class="date">${Number(t.key.slice(5, 7))}/${Number(t.key.slice(8))}</span>
      <span><b>今日の1面：${t.game.name}</b><small>${cleared ? 'クリア済み。明日また新しい面が出ます。' : '全員が同じ面に挑戦します。毎日0時に変わります。'}</small></span>
      <span class="streak">${cleared ? starRow(save.daily.stars) : ''}${days ? `<small>${days}日連続</small>` : ''}</span>`;
    const all = GAMES.reduce((n, g) => n + Object.values(record(g.id).stars).reduce((a, b) => a + b, 0), 0);
    $('total').textContent = `集めた星 ${all} / ${GAMES.reduce((n, g) => n + g.levels * 3, 0)}`;
    $('tiles').innerHTML = GAMES.map(g => {
      const n = record(g.id).done.length;
      return `<a href="#${g.id}"><svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g.art.replace(/width="120" height="120"/g, 'width="60" height="60"')}</svg>
        <div><h2>${g.name}</h2><p>${g.about}</p><p>${g.levels}面中${n}面クリア</p><b><i style="width:${n / g.levels * 100}%"></i></b></div></a>`;
    }).join('');
  }

  // 前のゲームのアニメーションやタイマーを必ず止める
  function leave() {
    if (stop) stop();
    stop = null; hint = null;
    $('stage').className = '';
    $('stage').replaceChildren();
    $('result').hidden = true;
  }

  function drawLevels() {
    $('levels').hidden = daily;
    if (daily) return;
    const { done, stars } = record(game.id);
    $('levels').innerHTML = Array.from({ length: game.levels }, (_, i) =>
      `<button type="button" data-i="${i}" class="${done.includes(i) ? 'done' : ''}" ${i === level ? 'aria-current="true"' : ''} aria-label="${i + 1}面${done.includes(i) ? `、クリア済み、星${stars[i] || 1}つ` : ''}">${i + 1}${done.includes(i) ? starRow(stars[i] || 1) : ''}</button>`).join('');
    // 今の面が見える位置まで、横に送る
    const now = $('levels').querySelector('[aria-current]');
    $('levels').scrollLeft = now.offsetLeft - ($('levels').clientWidth - now.offsetWidth) / 2;
  }

  function play(next, retry) {
    leave();
    if (!retry) fails = 0;
    level = next;
    if (!daily) { record(game.id).last = level; store(); }
    $('home').hidden = true;
    $('play').hidden = false;
    $('name').textContent = daily ? '今日の1面' : game.name;
    drawLevels();
    $('hint').hidden = true;
    // ゲーム側は、ここにある関数だけで外とやり取りする
    stop = game.start($('stage'), level, {
      fails,
      status: t => { $('status').textContent = t; },
      onHint(f) { hint = f; $('hint').hidden = false; },
      win(t, stars) {
        if (daily) winDaily(stars);
        else {
          const r = record(game.id);
          if (!r.done.includes(level)) r.done.push(level);
          r.stars[level] = Math.max(r.stars[level] || 0, stars);
        }
        store();
        drawLevels();
        sound('win');
        showResult(stars, t);
      },
      lose(t) { fails++; sound('lose'); showResult(0, t); },
    });
  }

  function showResult(stars, text) {
    const last = daily || level === game.levels - 1;
    $('rtitle').textContent = stars ? 'クリア' : '失敗';
    $('rstars').innerHTML = stars ? starRow(stars) : '';
    $('rtext').textContent = text + (stars && daily ? ` ${save.daily.streak}日連続です。` : '');
    $('rmain').textContent = !stars ? 'もう一度' : last ? '一覧へ戻る' : '次の面へ';
    $('rsub').hidden = !stars;
    $('rshare').hidden = !stars || !daily;
    $('rshare').textContent = '結果を送る';
    $('rmain').onclick = () => {
      if (!stars) play(level, true);
      else if (last) location.hash = 'home';
      else play(level + 1);
    };
    $('result').hidden = false;
    $('rmain').focus({ preventScroll: true });
  }

  $('rshare').onclick = async () => {
    const t = daily, url = location.href.split('#')[0];
    const text = `あの広告のゲーム ${t.key.replaceAll('-', '/')}\n今日の1面：${t.game.name} ${'★'.repeat(save.daily.stars)}${'☆'.repeat(3 - save.daily.stars)}\n${save.daily.streak}日連続\n${url}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); $('rshare').textContent = 'コピーしました'; }
    } catch (_) { /* 送るのをやめただけなので、何もしない */ }
  };

  $('levels').onclick = e => { const b = e.target.closest('button'); if (b) play(Number(b.dataset.i)); };
  $('retry').onclick = () => play(level, true);
  $('rsub').onclick = () => play(level);
  $('hint').onclick = () => { if (hint && $('result').hidden) hint(); };

  // 音の設定も、クリア記録と同じ場所に覚えておく
  audio.on = save.sound !== false;
  const drawMute = () => { $('mute').setAttribute('aria-pressed', String(audio.on)); $('mute').setAttribute('aria-label', audio.on ? '音あり' : '音なし'); };
  $('mute').onclick = () => { audio.on = !audio.on; save.sound = audio.on; store(); drawMute(); sound('tap'); };
  drawMute();
  for (const type of ['pointerup', 'keydown']) addEventListener(type, unlockSound, true);

  let sure = false;
  $('clear').onclick = () => {
    if (!sure) { sure = true; $('clear').textContent = 'もう一度押すと、全部消えます'; return; }
    save = {}; store(); sure = false; $('clear').textContent = '記録を全部消す'; showHome();
  };
  if (/^https:\/\//.test(CONTACT_URL)) { $('contact').hidden = false; $('contact').firstChild.href = CONTACT_URL; }

  // URLの # の後ろでどの画面かを決める。戻るボタンも自然に効く
  function route() {
    const name = location.hash.slice(1);
    if (name === 'daily') {
      const t = today();
      game = t.game; daily = t;
      play(game.daily(t.seed));
    } else {
      const found = GAMES.find(g => g.id === name);
      if (!found) { showHome(); return; }
      game = found; daily = null;
      play(Math.min(record(game.id).last, game.levels - 1));
    }
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  // 日付が変わってから戻ってきたら、一覧の「今日の1面」を新しくする
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !game) showHome(); });
  route();
}
