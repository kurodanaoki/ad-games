// 画面の切り替えと、クリア記録・日替わりの管理
{
  const $ = id => document.getElementById(id);
  const KEY = 'ad-games-v1';

  // 記録の形: { pin: { done: [0, 1], last: 2, stars: { 0: 3 } }, days: { '2026-12-22': 3 }（今日の1面の日付と星）, sound: true }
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
  const DAILY_GAMES = ['tile', 'park', 'water', 'line'];
  const FIRST_DAY = '2026-12-01'; // カレンダーで戻れる一番古い日
  const dayKey = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const dayNumber = key => Math.round(Date.parse(key + 'T00:00:00Z') / 86400000);
  const keyOfNumber = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const dateName = key => `${Number(key.slice(5, 7))}月${Number(key.slice(8))}日`;
  function dailyOf(key) {
    const n = dayNumber(key);
    return { key, game: GAMES.find(g => g.id === DAILY_GAMES[n % DAILY_GAMES.length]), seed: n * 101 };
  }
  const today = () => dailyOf(dayKey());
  // 前の版は「最後の日と連続日数」だけを持っていた。日付ごとの記録に直す
  if (save.daily) {
    const { last, streak: n = 0, stars = 1 } = save.daily;
    save.days = save.days || {};
    for (let i = 0; i < n; i++) save.days[keyOfNumber(dayNumber(last) - i)] = i ? 1 : stars;
    delete save.daily;
  }
  const days = () => save.days || (save.days = {});
  const runFrom = n => { let c = 0; while (days()[keyOfNumber(n - c)]) c++; return c; }; // その日から前へ、何日続いているか
  // 今日をまだ遊んでいなくても、昨日まで続いていれば途切れていない
  const streak = () => { const n = dayNumber(dayKey()); return runFrom(n) || runFrom(n - 1); };
  const longest = () => Math.max(0, ...Object.keys(days()).map(k => runFrom(dayNumber(k))));
  function winDaily(stars) {
    days()[daily.key] = Math.max(days()[daily.key] || 0, stars);
  }

  const starRow = (n, max = 3) => `<span class="stars" role="img" aria-label="星${n}つ">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

  // ---------- 一覧 ----------
  function showHome() {
    leave();
    game = null; daily = null;
    show('home');
    const t = today(), cleared = days()[t.key], run = streak();
    $('daily').innerHTML = `<span class="date"><small>${Number(t.key.slice(5, 7))}月</small>${Number(t.key.slice(8))}</span>
      <span><small>今日の1面</small><b>${t.game.name}</b><small>${cleared ? 'クリア済み。次は明日0時' : run ? `今日も解くと${run + 1}日連続` : '全員が同じ面に挑戦'}</small></span>
      <span class="streak">${cleared ? starRow(cleared) : '<em>挑戦</em>'}${run ? `<small>${run}日連続</small>` : ''}</span>`;
    const all = GAMES.reduce((n, g) => n + got(g), 0), max = GAMES.reduce((n, g) => n + g.levels * 3, 0);
    $('total').innerHTML = starCount(all, max);
    $('tiles').innerHTML = GAMES.map(g => `<a href="#${g.id}"><svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g.art.replace(/width="120" height="120"/g, 'width="60" height="60"')}</svg>
        <h2>${g.name}</h2>${starCount(got(g), g.levels * 3)}</a>`).join('') +
      `<a href="#calendar"><svg viewBox="0 0 200 200" aria-hidden="true">${CALENDAR_ART}</svg><h2>カレンダー</h2><span class="star-count">${Object.keys(days()).length}<small>日クリア</small></span></a>
       <a href="#trophy"><svg viewBox="0 0 200 200" aria-hidden="true"><path fill="#7a4fc0" d="M0 0h200v200H0z"/><path d="M0 150h200v50H0z" fill="#5b3699"/><g transform="translate(34 26) scale(3.3)">${cup('#ffcf2e', '#a86400')}</g></svg><h2>トロフィー</h2><span class="star-count">${trophies().filter(t => t.n >= t.goal).length}<small>/${trophies().length}</small></span></a>`;
  }
  const got = g => Object.values(record(g.id).stars).reduce((a, b) => a + b, 0);
  const starCount = (n, max) => `<span class="star-count"><i aria-hidden="true"></i><span class="hide">集めた星</span>${n}<small>/${max}</small></span>`;
  // ---------- カレンダー ----------
  const CALENDAR_ART = `<path fill="#ffb648" d="M0 0h200v200H0z"/><rect x="34" y="40" width="132" height="126" rx="16" fill="#fff"/><path d="M34 76V56q0-16 16-16h100q16 0 16 16v20z" fill="#e8372c"/><path d="M68 28v24M132 28v24" stroke="#7a3f00" stroke-width="10" stroke-linecap="round"/><g fill="#d9dfec"><rect x="50" y="90" width="26" height="26" rx="6"/><rect x="87" y="90" width="26" height="26" rx="6"/><rect x="50" y="126" width="26" height="26" rx="6"/><rect x="124" y="126" width="26" height="26" rx="6"/></g><path d="m137 84 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1zM100 120l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffc91f" stroke="#b86f00" stroke-width="2.500" stroke-linejoin="round"/>`.replaceAll('2.500', '2.5');
  let shown = null; // 表示中の月 '2026-12'
  function showCalendar(move = 0) {
    leave(); game = null; daily = null;
    show('calendar');
    const now = dayKey();
    shown = shown || now.slice(0, 7);
    const [y, m] = shown.split('-').map(Number), first = new Date(Date.UTC(y, m - 1 + move, 1));
    shown = first.toISOString().slice(0, 7);
    const size = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    $('cal-month').textContent = `${first.getUTCFullYear()}年${first.getUTCMonth() + 1}月`;
    $('cal-prev').disabled = shown <= FIRST_DAY.slice(0, 7);
    $('cal-next').disabled = shown >= now.slice(0, 7);
    $('cal-top').innerHTML = [[streak(), '日連続'], [longest(), '日が最長'], [Object.keys(days()).length, '日クリア']].map(([n, t]) => `<div><b>${n}</b>${t}</div>`).join('');
    $('cal-days').innerHTML = [...'日月火水木金土'].map(d => `<b>${d}</b>`).join('') + '<i></i>'.repeat(first.getUTCDay()) + Array.from({ length: size }, (_, i) => {
      const key = `${shown}-${String(i + 1).padStart(2, '0')}`, stars = days()[key];
      if (key > now || key < FIRST_DAY) return `<span>${i + 1}</span>`;
      return `<a href="#daily/${key}" class="${stars ? 'done' : ''} ${key === now ? 'now' : ''}" aria-label="${dateName(key)}、${dailyOf(key).game.name}、${stars ? `星${stars}つ` : '未クリア'}">${i + 1}${stars ? starRow(stars) : ''}</a>`;
    }).join('');
  }
  $('cal-prev').onclick = () => showCalendar(-1);
  $('cal-next').onclick = () => showCalendar(1);

  // ---------- トロフィー ----------
  // 記録から毎回数え直すので、取った印を別に保存しなくてよい
  const cup = (c, e) => `<path d="M11 6H4q0 9 9 10M29 6h7q0 9-9 10" fill="none" stroke="${e}" stroke-width="3"/><path d="M10 3h20v10q0 11-10 11T10 13z" fill="${c}" stroke="${e}" stroke-width="2"/><path d="M17 24h6v6h-6z" fill="${e}"/><path d="M11 30h18v6H11z" fill="${c}" stroke="${e}" stroke-width="2" stroke-linejoin="round"/><path d="M14 7v6q0 4 2 6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`;
  function trophies() {
    const stars = GAMES.reduce((n, g) => n + got(g), 0), cleared = GAMES.reduce((n, g) => n + record(g.id).done.length, 0);
    const list = [
      ['はじめの一歩', '1面クリアする', cleared, 1], ['ひととおり', '全部のゲームを1面ずつクリアする', GAMES.filter(g => record(g.id).done.length).length, GAMES.length],
      ['50面突破', '合わせて50面クリアする', cleared, 50], ['星あつめ', '星を50個集める', stars, 50], ['星の海', '星を200個集める', stars, 200],
      ['三日坊主じゃない', '今日の1面を3日続ける', longest(), 3], ['1週間の習慣', '今日の1面を7日続ける', longest(), 7], ['1か月の達人', '今日の1面を30日続ける', longest(), 30],
      ['完ぺきな日', '今日の1面を星3つで解く', Object.values(days()).filter(s => s === 3).length, 1],
      ...GAMES.map(g => [`${g.name}マスター`, `${g.name}を全面クリアする`, record(g.id).done.length, g.levels]),
    ];
    return list.map(([name, how, n, goal]) => ({ name, how, n: Math.min(n, goal), goal }));
  }
  function showTrophies() {
    leave(); game = null; daily = null;
    show('trophy');
    const list = trophies();
    $('trophy-count').innerHTML = `<span class="star-count">${list.filter(t => t.n >= t.goal).length}<small>/${list.length}</small></span>`;
    $('shelf').innerHTML = list.map(t => { const ok = t.n >= t.goal; return `<div class="plate ${ok ? 'have' : ''}"><svg viewBox="0 0 40 40" aria-hidden="true">${ok ? cup('#ffcf2e', '#a86400') : cup('#c9d1e0', '#8c97b2')}</svg><div><h2>${t.name}</h2><p>${t.how}</p>${ok ? '<em>獲得</em>' : `<div class="gauge"><i style="width:${t.n / t.goal * 100}%"></i><span>${t.n} / ${t.goal}</span></div>`}</div></div>`; }).join('');
  }

  // 画面のうち1つだけを出し、背景を合わせる
  function show(name) {
    for (const id of ['home', 'calendar', 'trophy', 'map', 'play']) $(id).hidden = id !== name;
    document.body.style.backgroundImage = name === 'map' ? 'none' : svgUrl(SCENES[game && name !== 'home' ? game.id : 'home']);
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
    const had = trophies().filter(t => t.n >= t.goal).map(t => t.name);
    leave();
    if (!retry) fails = 0;
    level = next;
    if (!daily) { record(game.id).last = level; store(); }
    show('play');
    $('name').innerHTML = daily ? `${daily.key === dayKey() ? '今日' : dateName(daily.key)}の1面<small>${game.name}</small>` : `ステージ ${level + 1}<small>${game.name}</small>`;
    $('back').href = daily ? (daily.key === dayKey() ? '#home' : '#calendar') : '#' + game.id;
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
        showResult(stars, t, trophies().filter(x => x.n >= x.goal && !had.includes(x.name)).map(x => x.name));
      },
      lose(t) { fails++; sound('lose'); showResult(0, t); },
    });
    // 道具のボタンがあるゲームでは、ヒントも同じ列に並べる
    $('stage').querySelector('.tools')?.append($('hint'));
  }

  function showResult(stars, text, won = []) {
    const last = daily || level === game.levels - 1;
    $('rtitle').textContent = stars ? 'クリア' : '失敗';
    $('rstars').innerHTML = stars ? starRow(stars) : '';
    $('rtext').textContent = text + (stars && daily ? (streak() > 1 ? ` ${streak()}日連続です。` : '') : '');
    $('rwon').innerHTML = won.map(t => `<span><svg viewBox="0 0 40 40" aria-hidden="true">${cup('#ffcf2e', '#a86400')}</svg>トロフィー「${t}」を獲得</span>`).join('');
    $('rmain').textContent = !stars ? 'もう一度' : daily ? 'カレンダーへ' : last ? '一覧へ' : '次の面へ';
    $('rsub').hidden = !stars;
    $('rshare').hidden = !stars || !daily;
    $('rshare').textContent = '結果を送る';
    $('rmain').onclick = () => {
      if (!stars) play(level, true);
      else location.hash = daily ? 'calendar' : last ? game.id : `${game.id}/${level + 2}`;
    };
    $('result').className = stars ? 'won' : '';
    // 紙吹雪。色、位置、落ちる速さを少しずつ変える
    $('confetti').innerHTML = stars ? Array.from({ length: 44 }, (_, i) => `<i style="left:${i * 37 % 100}%;background:${['#ff5043', '#ffcf2e', '#37b6f5', '#5cc94f', '#b56cf0'][i % 5]};animation-delay:${i * 7 % 10 / 10}s;animation-duration:${2.2 + i % 5 * .35}s;rotate:${i * 47}deg"></i>`).join('') : '';
    $('result').hidden = false;
    $('rmain').focus({ preventScroll: true });
  }

  $('rshare').onclick = async () => {
    const t = daily, url = location.href.split('#')[0];
    const text = `あの広告のゲーム ${t.key.replaceAll('-', '/')}\n${t.game.name} ${'★'.repeat(days()[t.key])}${'☆'.repeat(3 - days()[t.key])}\n${streak() > 1 ? `${streak()}日連続\n` : ''}${url}`;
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
      // #daily は今日、#daily/2026-12-20 はその日の面。先の日や正しくない日付は、今日にする
      const ok = /^\d{4}-\d{2}-\d{2}$/.test(number || '') && number >= FIRST_DAY && number <= dayKey() && !isNaN(Date.parse(number));
      const t = ok ? dailyOf(number) : today();
      game = t.game; daily = t;
      play(game.daily(t.seed));
    } else if (name === 'calendar') showCalendar();
    else if (name === 'trophy') showTrophies();
    else {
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('home').hidden) showHome(); });
  route();
}
