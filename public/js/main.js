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
    show('home');
    const t = today(), cleared = save.daily && save.daily.last === t.key, days = streak();
    $('daily').innerHTML = `<span class="date"><small>${Number(t.key.slice(5, 7))}月</small>${Number(t.key.slice(8))}</span>
      <span><small>今日の1面</small><b>${t.game.name}</b><small>${cleared ? 'クリア済み。次は明日0時' : '全員が同じ面に挑戦'}</small></span>
      <span class="streak">${cleared ? starRow(save.daily.stars) : '<em>挑戦</em>'}${days ? `<small>${days}日連続</small>` : ''}</span>`;
    const all = GAMES.reduce((n, g) => n + got(g), 0), max = GAMES.reduce((n, g) => n + g.levels * 3, 0);
    $('total').innerHTML = starCount(all, max);
    $('tiles').innerHTML = GAMES.map(g => `<a href="#${g.id}"><svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g.art.replace(/width="120" height="120"/g, 'width="60" height="60"')}</svg>
        <h2>${g.name}</h2>${starCount(got(g), g.levels * 3)}</a>`).join('');
  }
  const got = g => Object.values(record(g.id).stars).reduce((a, b) => a + b, 0);
  const starCount = (n, max) => `<span class="star-count"><i aria-hidden="true"></i><span class="hide">集めた星</span>${n}<small>/${max}</small></span>`;
  // 3つの画面のうち1つだけを出し、背景を合わせる
  function show(name) {
    for (const id of ['home', 'map', 'play']) $(id).hidden = id !== name;
    document.body.style.backgroundImage = name === 'map' ? 'none' : svgUrl(SCENES[name === 'home' ? 'home' : game.id]);
    document.body.style.backgroundColor = name === 'map' ? MAPS[game.id][0] : '';
  }

  // 前のゲームのアニメーションやタイマーを必ず止める
  function leave() {
    if (stop) stop();
    stop = null; hint = null;
    $('foot').append($('hint')); // ゲームの中に移していたヒントのボタンを、元の場所に戻す
    $('stage').className = '';
    $('stage').replaceChildren();
    $('result').hidden = true;
  }

  // ---------- 面を選ぶ地図 ----------
  // 下から上へ、くねくねした道に面を並べる
  const STEP = 92, MAP_W = 400;
  function showMap() {
    leave();
    daily = null;
    show('map');
    const { done, stars } = record(game.id), [, dark, road, prop] = MAPS[game.id];
    // 次に遊ぶ面＝まだクリアしていない一番下の面
    const next = Array.from({ length: game.levels }, (_, i) => i).find(i => !done.includes(i)) ?? game.levels - 1;
    const H = game.levels * STEP + 240;
    const at = i => [MAP_W / 2 + Math.sin(i * 0.95) * 118, H - 180 - i * STEP];
    let path = `M${at(0)}`;
    for (let i = 1; i < game.levels; i++) { const [x0, y0] = at(i - 1), [x, y] = at(i); path += `C${x0} ${y0 - STEP / 2} ${x} ${y + STEP / 2} ${x} ${y}`; }
    const props = Array.from({ length: game.levels }, (_, i) => { const [x, y] = at(i), side = x > MAP_W / 2 ? -1 : 1; return prop(MAP_W / 2 + side * (128 + i * 37 % 46), y + 20, i); }).join('');
    // 模様はPCの広い画面でも途切れないよう、道より左右に長く描く
    const ground = Array.from({ length: Math.ceil(H / 180) }, (_, i) => `<path d="M-1600 ${i * 180 + 60}${'q100-46 200-10t200 10'.repeat(9)}v84${'q-100 40-200 10t-200-10'.repeat(9)}z" fill="${dark}"/>`).join('');
    $('map-name').textContent = game.name;
    $('map-stars').innerHTML = starCount(got(game), game.levels * 3);
    $('levels').style.height = H + 'px';
    $('levels').innerHTML = `<svg viewBox="0 0 ${MAP_W} ${H}" aria-hidden="true">${ground}<path d="${path}" fill="none" stroke="#0002" stroke-width="34" transform="translate(0 5)"/><path d="${path}" fill="none" stroke="${road}" stroke-width="28" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-dasharray="3 13" stroke-linecap="round"/>${props}</svg>` +
      Array.from({ length: game.levels }, (_, i) => { const [x, y] = at(i), ok = done.includes(i);
        return `<button type="button" data-i="${i}" class="${ok ? 'done' : ''} ${i === next ? 'next' : ''}" style="left:${x / MAP_W * 100}%;top:${y}px" aria-label="${i + 1}面${ok ? `、クリア済み、星${stars[i] || 1}つ` : ''}">${i + 1}${ok ? starRow(stars[i] || 1) : ''}${i === next && !ok ? `<span class="me">${SPRITES.hero}</span>` : ''}</button>`; }).join('');
    $('go').textContent = `${next + 1}面で遊ぶ`;
    $('go').onclick = () => { location.hash = `${game.id}/${next + 1}`; };
    scrollTo(0, at(next)[1] - innerHeight * 0.55);
  }

  function play(next, retry) {
    leave();
    if (!retry) fails = 0;
    level = next;
    if (!daily) { record(game.id).last = level; store(); }
    show('play');
    $('name').innerHTML = daily ? `今日の1面<small>${game.name}</small>` : `ステージ ${level + 1}<small>${game.name}</small>`;
    $('back').href = daily ? '#home' : '#' + game.id;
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
        sound('win');
        showResult(stars, t);
      },
      lose(t) { fails++; sound('lose'); showResult(0, t); },
    });
    // 道具のボタンがあるゲームでは、ヒントも同じ列に並べる
    $('stage').querySelector('.tools')?.append($('hint'));
  }

  function showResult(stars, text) {
    const last = daily || level === game.levels - 1;
    $('rtitle').textContent = stars ? 'クリア' : '失敗';
    $('rstars').innerHTML = stars ? starRow(stars) : '';
    $('rtext').textContent = text + (stars && daily ? ` ${save.daily.streak}日連続です。` : '');
    $('rmain').textContent = !stars ? 'もう一度' : last ? '一覧へ' : '次の面へ';
    $('rsub').hidden = !stars;
    $('rshare').hidden = !stars || !daily;
    $('rshare').textContent = '結果を送る';
    $('rmain').onclick = () => {
      if (!stars) play(level, true);
      else location.hash = daily ? 'home' : last ? game.id : `${game.id}/${level + 2}`;
    };
    $('result').className = stars ? 'won' : '';
    // 紙吹雪。色、位置、落ちる速さを少しずつ変える
    $('confetti').innerHTML = stars ? Array.from({ length: 44 }, (_, i) => `<i style="left:${i * 37 % 100}%;background:${['#ff5043', '#ffcf2e', '#37b6f5', '#5cc94f', '#b56cf0'][i % 5]};animation-delay:${i * 7 % 10 / 10}s;animation-duration:${2.2 + i % 5 * .35}s;rotate:${i * 47}deg"></i>`).join('') : '';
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

  $('levels').onclick = e => { const b = e.target.closest('button'); if (b) location.hash = `${game.id}/${Number(b.dataset.i) + 1}`; };
  $('retry').onclick = () => play(level, true);
  $('rsub').onclick = () => play(level);
  $('hint').onclick = () => { if (hint && $('result').hidden) hint(); };

  // 音の設定も、クリア記録と同じ場所に覚えておく
  audio.on = save.sound !== false;
  const mutes = document.querySelectorAll('.mute');
  const drawMute = () => mutes.forEach(b => { b.innerHTML = audio.on ? ICON.sound : ICON.mute; b.setAttribute('aria-pressed', String(audio.on)); b.setAttribute('aria-label', audio.on ? '音あり' : '音なし'); });
  mutes.forEach(b => { b.onclick = () => { audio.on = !audio.on; save.sound = audio.on; store(); drawMute(); sound('tap'); }; });
  document.querySelectorAll('[data-icon]').forEach(b => { b.innerHTML = ICON[b.dataset.icon]; });
  $('hint').innerHTML = ICON.hint + '<small>ヒント</small>';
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
    const [name, number] = location.hash.slice(1).split('/'); // #tile は地図、#tile/3 は3面
    if (name === 'daily') {
      const t = today();
      game = t.game; daily = t;
      play(game.daily(t.seed));
    } else {
      const found = GAMES.find(g => g.id === name);
      if (!found) { showHome(); scrollTo(0, 0); return; }
      game = found; daily = null;
      if (!(number >= 1 && number <= game.levels)) { showMap(); return; }
      play(Math.floor(number) - 1);
    }
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  // 日付が変わってから戻ってきたら、一覧の「今日の1面」を新しくする
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !game) showHome(); });
  route();
}
