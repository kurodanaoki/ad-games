// 画面の切り替えと、クリア記録・日替わりの管理
{
  const $ = id => document.getElementById(id);
  const KEY = 'ad-games-v1';

  // ---------- 日付 ----------
  const dayKey = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const dayNumber = key => Math.round(Date.parse(key + 'T00:00:00Z') / 86400000);
  const keyOfNumber = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const isDay = key => /^\d{4}-\d{2}-\d{2}$/.test(key) && dayNumber(key) >= 0 && keyOfNumber(dayNumber(key)) === key; // 2月30日のような無い日を除く
  const dateName = key => `${Number(key.slice(5, 7))}月${Number(key.slice(8))}日`;

  // ---------- 記録 ----------
  // 形: { pin: { done: [0, 1], stars: { 0: 3 } }, days: { '2026-12-22': 3 }（今日の1面の日付と星）, sound: true,
  //       recent: 'pin'（最後に遊んだゲーム）, best: 5（日付ごとの記録がなかった版での、最長の連続日数） }
  const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStars = n => n === 1 || n === 2 || n === 3;
  // 端末から読む。壊れている所だけを捨て、読める所は残す。知らない項目は、新しい版のものかもしれないので触らない
  function load() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* 読めない環境でも遊べるようにする */ }
    if (!isMap(data)) data = {};
    for (const g of GAMES) {
      const old = isMap(data[g.id]) ? data[g.id] : {};
      const stars = Object.fromEntries(Object.entries(old.stars || {}).filter(([i, n]) => /^\d+$/.test(i) && isStars(n)));
      const done = [...(Array.isArray(old.done) ? old.done : []), ...Object.keys(stars).map(Number)];
      const list = [...new Set(done)].filter(i => Number.isInteger(i) && i >= 0);
      for (const i of list) stars[i] ||= 1; // 星を数え始める前の版でクリアした面。地図では星1つと出るので、合計にも入れる
      data[g.id] = { ...old, done: list, stars };
    }
    if (!Number.isInteger(data.best)) delete data.best;
    data.days = Object.fromEntries(Object.entries(isMap(data.days) ? data.days : {}).filter(([key, n]) => isDay(key) && isStars(n)));
    // 前の版は「最後の日と連続日数」だけを持っていた。日付ごとの記録に直す
    if (isMap(data.daily) && isDay(data.daily.last)) {
      const { last, streak, best, stars } = data.daily;
      if (Number.isInteger(best) && best < 999) data.best = Math.max(best, data.best || 0); // 日付の分からない、昔の最長
      for (let i = 0; i < Math.min(streak, 999); i++) {
        const key = keyOfNumber(dayNumber(last) - i);
        data.days[key] = Math.max(data.days[key] || 1, !i && isStars(stars) ? stars : 1);
      }
    }
    delete data.daily;
    return data;
  }
  let save = load(), kept = true; // kept: このブラウザに記録を残せるか
  try { localStorage.setItem(KEY + '-test', '1'); localStorage.removeItem(KEY + '-test'); } catch (_) { kept = false; }
  // 残せないブラウザでは、読み直すと空に戻ってしまうので、開いている間の記録をそのまま使う
  const reload = () => { if (kept) save = load(); };
  // 記録を変えるときは必ずここを通す。書く直前に読み直すので、古いタブを開いたままでも、ほかのタブの新しい記録を消さない
  function change(work) {
    reload();
    work();
    try { localStorage.setItem(KEY, JSON.stringify(save)); kept = true; } catch (_) { kept = false; }
  }

  let game = null, level = 0, stop = null, hint = null;
  let daily = null;  // 今日の1面を遊んでいるときは、その日付とゲーム。遊ぶうちに0時を過ぎても、始めた日の記録にする

  // ---------- 今日の1面 ----------
  // 日付から種を作るので、同じ日はだれが開いても同じ面になる。月曜はやさしく、土曜に向けて難しくする
  const DAILY_GAMES = ['tile', 'park', 'water', 'line'];
  const FIRST_DAY = '2026-12-01'; // カレンダーで戻れる一番古い日
  const WEEK_DAY = '2027-01-04'; // この日から曜日で難しさを変える。前の日の面は変えない
  function dailyOf(key) {
    const n = dayNumber(key), day = (n + 4) % 7; // 0が日曜
    return { key, game: GAMES.find(g => g.id === DAILY_GAMES[n % DAILY_GAMES.length]), seed: n * 101, day, hard: key >= WEEK_DAY ? DAY_HARD[day] : undefined };
  }
  const today = () => dailyOf(dayKey());
  const runFrom = n => { let c = 0; while (save.days[keyOfNumber(n - c)]) c++; return c; }; // その日から前へ、何日続いているか
  // 今日をまだ遊んでいなくても、昨日まで続いていれば途切れていない
  const streak = () => { const n = dayNumber(dayKey()); return runFrom(n) || runFrom(n - 1); };
  // 続いた日の、最後の日からだけ数える。毎日から数えると、何年も続けた人の画面が止まる
  const longest = () => Math.max(save.best || 0, ...Object.keys(save.days).map(dayNumber).filter(n => !save.days[keyOfNumber(n + 1)]).map(runFrom));

  const starRow = (n, max = 3) => `<span class="stars" role="img" aria-label="星${n}つ">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

  // ---------- 一覧 ----------
  const firstLeft = g => Array.from({ length: g.levels }, (_, i) => i).find(i => !save[g.id].done.includes(i)); // まだクリアしていない一番下の面
  // 1回押すだけで続きへ行くための、次に遊ぶ面。最後に遊んだゲームを全部クリアしていたら、まだのゲームへ
  function nextUp() {
    const recent = GAMES.find(g => g.id === save.recent) || GAMES.find(g => save[g.id].done.length);
    const g = [recent, ...GAMES].find(g => g && firstLeft(g) !== undefined);
    return g ? { game: g, level: firstLeft(g), fresh: !recent } : null;
  }
  const artOf = (g, cls = '') => `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true">${g.art.replace(/width="120" height="120"/g, 'width="60" height="60"')}</svg>`;

  function showHome() {
    leave();
    game = null; daily = null; shown = null; // カレンダーは、また今月から開く
    show('home');
    later(refresh, new Date().setHours(24, 0, 1, 0) - Date.now()); // 開いたまま0時を過ぎたら、新しい日の面に変える
    $('unsaved').hidden = kept;
    sure = false; $('clear').textContent = '記録を全部消す'; // 1回目を押したまま離れた人が、次の1回で消してしまわないように
    const all = GAMES.reduce((n, g) => n + got(g), 0), max = GAMES.reduce((n, g) => n + g.levels * 3, 0);
    $('total').innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">${cup('#ffcf2e', '#a86400')}</svg><span class="hide">トロフィーを見る</span>${starCount(all, max)}`;

    const up = nextUp();
    $('resume').hidden = !up;
    if (up) {
      const { game: g, level: l, fresh } = up;
      $('resume').href = `#${g.id}/${l + 1}`;
      $('resume').style.backgroundImage = `linear-gradient(#0000 40%,#0d153366),${svgUrl(SCENES[g.id])}`;
      $('resume').innerHTML = `${artOf(g)}<span class="what"><small>${fresh ? '最初の1面' : 'つづき'}</small><b>${g.name}</b><span class="bar" role="img" aria-label="${g.levels}面のうち${save[g.id].done.length}面クリア"><i style="width:${save[g.id].done.length / g.levels * 100}%"></i></span></span>
        <span class="big">${fresh ? 'はじめる' : `${l + 1}面を遊ぶ`}</span>`;
      if (fresh) later(() => pointHand([$('resume').querySelector('.big')]), 900); // はじめての人に、押す所を見せる
    }

    const t = today(), cleared = save.days[t.key], run = streak(), n = dayNumber(t.key);
    // 直近の7日。どの日が空いているかが見えると、うめたくなる
    const week = Array.from({ length: 7 }, (_, i) => { const key = keyOfNumber(n - 6 + i), s = save.days[key]; return `<i class="${s ? 'on' : ''} ${i === 6 ? 'now' : ''} ${key < FIRST_DAY ? 'none' : ''}">${'日月火水木金土'[(n - 6 + i + 4) % 7]}</i>`; }).join('');
    $('daily').innerHTML = `<a class="today" href="#daily"><span class="date"><small>${Number(t.key.slice(5, 7))}月</small>${Number(t.key.slice(8))}</span>
        <span><small>今日の1面${t.hard === undefined ? '' : `・${levelName(t)}`}</small><b>${t.game.name}</b></span>${cleared ? starRow(cleared) : '<em>挑戦</em>'}</a>
      <a class="week" href="#calendar"><span class="days" aria-hidden="true">${week}</span><span class="run">${run ? `${run}日連続` : 'カレンダー'}</span>${ICON.next}</a>`;
    $('tiles').innerHTML = GAMES.map(g => `<a href="#${g.id}">${artOf(g)}<h2>${g.name}</h2>${starCount(got(g), g.levels * 3)}</a>`).join('');
  }
  const DAY_HARD = [3, 0, 1, 2, 3, 4, 5]; // 日曜から土曜までの難しさ。0がやさしい
  const levelName = t => `${'日月火水木金土'[t.day]}曜は${['やさしめ', 'やさしめ', 'ふつう', 'ふつう', '難しめ', '一番難しい'][t.hard]}`;
  const got = g => Object.values(save[g.id].stars).reduce((a, b) => a + b, 0);
  const starCount = (n, max) => `<span class="star-count"><i aria-hidden="true"></i><span class="hide">集めた星</span>${n}<small>/${max}</small></span>`;
  // ---------- カレンダー ----------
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
    $('cal-top').innerHTML = [[streak(), '日連続'], [longest(), '日が最長'], [Object.keys(save.days).length, '日クリア']].map(([n, t]) => `<div><b>${n}</b>${t}</div>`).join('');
    $('cal-days').innerHTML = [...'日月火水木金土'].map(d => `<b>${d}</b>`).join('') + '<i></i>'.repeat(first.getUTCDay()) + Array.from({ length: size }, (_, i) => {
      const key = `${shown}-${String(i + 1).padStart(2, '0')}`, stars = save.days[key];
      if (key > now || key < FIRST_DAY) return `<span class="off">${i + 1}</span>`;
      return `<a href="#daily/${key}" class="${stars ? 'done' : ''} ${key === now ? 'now' : ''}" aria-label="${dateName(key)}、${dailyOf(key).game.name}、${stars ? `星${stars}つ` : '未クリア'}">${i + 1}${stars ? starRow(stars) : ''}</a>`;
    }).join('');
  }
  $('cal-prev').onclick = () => showCalendar(-1);
  $('cal-next').onclick = () => showCalendar(1);

  // ---------- トロフィー ----------
  // 記録から毎回数え直すので、取った印を別に保存しなくてよい
  const cup = (c, e) => `<path d="M11 6H4q0 9 9 10M29 6h7q0 9-9 10" fill="none" stroke="${e}" stroke-width="3"/><path d="M10 3h20v10q0 11-10 11T10 13z" fill="${c}" stroke="${e}" stroke-width="2"/><path d="M17 24h6v6h-6z" fill="${e}"/><path d="M11 30h18v6H11z" fill="${c}" stroke="${e}" stroke-width="2" stroke-linejoin="round"/><path d="M14 7v6q0 4 2 6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`;
  function trophies() {
    const stars = GAMES.reduce((n, g) => n + got(g), 0), cleared = GAMES.reduce((n, g) => n + save[g.id].done.length, 0);
    const list = [
      ['はじめの一歩', '1面クリアする', cleared, 1], ['ひととおり', '全部のゲームを1面ずつクリアする', GAMES.filter(g => save[g.id].done.length).length, GAMES.length],
      ['50面突破', '合わせて50面クリアする', cleared, 50], ['星あつめ', '星を50個集める', stars, 50], ['星の海', '星を200個集める', stars, 200],
      ['三日坊主じゃない', '今日の1面を3日続ける', longest(), 3], ['1週間の習慣', '今日の1面を7日続ける', longest(), 7], ['1か月の達人', '今日の1面を30日続ける', longest(), 30],
      ['完ぺきな日', '今日の1面を星3つで解く', Object.values(save.days).filter(s => s === 3).length, 1],
      ...GAMES.map(g => [`${g.name}マスター`, `${g.name}を全面クリアする`, save[g.id].done.length, g.levels]),
    ];
    return list.map(([name, how, n, goal]) => ({ name, how, n: Math.min(n, goal), goal }));
  }
  let chosen = null; // 棚で押したトロフィーの番号。上の札に、条件と進み具合を大きく出す
  function showTrophies() {
    leave(); game = null; daily = null;
    show('trophy');
    const list = trophies();
    $('trophy-count').innerHTML = `<span class="star-count">${list.filter(t => t.n >= t.goal).length}<small>/${list.length}</small></span>`;
    const ok = t => t.n >= t.goal, common = list.length - GAMES.length;
    // 何も選んでいなければ、あと少しで取れるものを出す
    const near = list.map((t, i) => i).filter(i => !ok(list[i])).sort((a, b) => list[b].n / list[b].goal - list[a].n / list[a].goal)[0];
    const at = chosen ?? near ?? 0, t = list[at];
    const face = (t, i) => i < common ? `<svg viewBox="0 0 40 40" aria-hidden="true">${ok(t) ? cup('#ffcf2e', '#a86400') : cup('#d9d0e8', '#9484b4')}</svg>` : artOf(GAMES[i - common], 'round-art');
    $('shelf-top').className = 'plate' + (ok(t) ? ' have' : '');
    $('shelf-top').innerHTML = `${face(t, at)}<div><small>${ok(t) ? '獲得ずみ' : chosen === null ? 'もう少しで取れる' : 'まだ取っていない'}</small><h2>${t.name}</h2><p>${t.how}</p>${ok(t) ? '' : `<div class="gauge"><i style="width:${t.n / t.goal * 100}%"></i><span>${t.n} / ${t.goal}</span></div>`}</div>`;
    const item = (t, i) => `<button type="button" data-i="${i}" class="${ok(t) ? 'have' : ''}" aria-pressed="${i === at}">${face(t, i)}<span>${i < common ? t.name : GAMES[i - common].name}</span>${ok(t) ? '<span class="hide">獲得ずみ</span>' : ''}</button>`;
    $('shelf').innerHTML = list.slice(0, common).map(item).join('');
    $('shelf-games').innerHTML = list.slice(common).map((t, i) => item(t, i + common)).join('');
  }
  $('trophy').onclick = e => { const b = e.target.closest('button'); if (!b) return; chosen = Number(b.dataset.i); sound('tap'); showTrophies(); $('trophy').querySelector(`[data-i="${chosen}"]`).focus({ preventScroll: true }); bump($('shelf-top').querySelector('svg'), 1.15); };

  // 画面のうち1つだけを出し、背景を合わせる
  function show(name) {
    for (const id of ['home', 'calendar', 'trophy', 'map', 'play']) $(id).hidden = id !== name;
    paint(name);
  }
  // 横に広い画面では、景色を引き伸ばさず、左右に折り返して続ける
  function paint(name) {
    const id = game && name !== 'home' ? game.id : 'home', wide = innerWidth / innerHeight;
    document.body.style.backgroundImage = name === 'map' ? 'none' : svgUrl(wide > .7 ? wideScene(SCENES[id], Math.ceil(800 * wide)) : SCENES[id]);
    document.body.style.backgroundColor = name === 'map' ? MAPS[game.id][0] : '';
  }
  addEventListener('resize', () => paint(['home', 'calendar', 'trophy', 'map', 'play'].find(id => !$(id).hidden)));

  let timers = [];
  const later = (work, ms) => timers.push(setTimeout(work, ms)); // 画面を離れると取り消される
  // 前のゲームのアニメーションやタイマーを必ず止める
  function leave() {
    if (stop) stop();
    stop = null; hint = null; guide = null; count = 0;
    timers.forEach(clearTimeout); timers = [];
    hideHand();
    fx.parts.length = 0;
    $('foot').querySelectorAll('.own').forEach(b => b.remove());
    calmRetry();
    $('stage').className = '';
    $('stage').replaceChildren();
    closeResult();
  }

  // ---------- 面を選ぶ地図 ----------
  // 下から上へ、くねくねした道に面を並べる
  const STEP = 92, MAP_W = 400;
  function showMap() {
    leave();
    daily = null;
    show('map');
    const { done, stars } = save[game.id], [, dark, road, prop] = MAPS[game.id];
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
    $('levels').style.aspectRatio = `${MAP_W} / ${H}`; // 画面の幅に合わせて、道とボタンを同じ割合で縮める
    $('levels').innerHTML = `<svg viewBox="0 0 ${MAP_W} ${H}" aria-hidden="true">${ground}<path d="${path}" fill="none" stroke="#0002" stroke-width="34" transform="translate(0 5)"/><path d="${path}" fill="none" stroke="${road}" stroke-width="28" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-dasharray="3 13" stroke-linecap="round"/>${props}</svg>` +
      Array.from({ length: game.levels }, (_, i) => { const [x, y] = at(i), ok = done.includes(i);
        return `<button type="button" data-i="${i}" class="${ok ? 'done' : ''} ${i === next ? 'next' : ''}" style="left:${x / MAP_W * 100}%;top:${y / H * 100}%" aria-label="${i + 1}面${ok ? `、クリア済み、星${stars[i] || 1}つ` : ''}">${i + 1}${ok ? starRow(stars[i] || 1) : ''}${i === next && !ok ? `<span class="me">${SPRITES.hero}</span>` : ''}</button>`; }).join('');
    $('go').textContent = `${next + 1}面で遊ぶ`;
    $('go').onclick = () => { location.hash = `${game.id}/${next + 1}`; };
    scrollTo(0, at(next)[1] * $('levels').clientWidth / MAP_W - innerHeight * 0.55);
  }

  let count = 0, guide = null; // 今の面で動かした手数と、遊び方を指す手の行き先
  // 1面だけ、白い手が遊び方を見せる。触ると消え、3秒止まるとまた出る
  function teach(wait) {
    if (!guide) return;
    clearTimeout(teach.timer);
    teach.timer = setTimeout(() => { if (guide && $('result').hidden && !$('play').hidden) { const [spots, more] = [guide(), guide.more]; if (spots) pointHand(spots, more); } }, wait);
    timers.push(teach.timer);
  }
  addEventListener('pointerdown', () => { if (!$('play').hidden) { hideHand(); teach(3000); } }, true);
  addEventListener('keydown', () => { if (!$('play').hidden) { hideHand(); teach(3000); } }, true);

  function play(next, start) {
    const had = trophies().filter(t => t.n >= t.goal).map(t => t.name);
    leave();
    level = next;
    show('play');
    if (!daily && save.recent !== game.id) change(() => { save.recent = game.id; });
    $('name').innerHTML = daily ? `${daily.key === dayKey() ? '今日' : dateName(daily.key)}の1面<small>${game.name}</small>` : `ステージ ${level + 1}<small>${game.name}</small>`;
    $('back').href = daily ? (daily.key === dayKey() ? '#home' : '#calendar') : '#' + game.id;
    $('hint').hidden = true;
    let undone = false; // 負けた後に前の手へ戻ったか。戻れるのは1回だけで、星は2つまでになる
    const best = daily ? save.days[daily.key] || 0 : save[game.id].stars[level] || 0; // 始める前の星
    // ゲーム側は、ここにある関数だけで外とやり取りする
    const api = {
      // 記録だけを残す。星は多い方が残る
      keep(stars) {
        change(() => {
          if (daily) { save.days[daily.key] = Math.max(save.days[daily.key] || 0, stars); return; }
          const r = save[game.id];
          if (!r.done.includes(level)) r.done.push(level);
          r.stars[level] = Math.max(r.stars[level] || 0, stars);
        });
      },
      // 帯に文を出す。遊び方や、ヒントが見つからないときの知らせ
      status(t) { const box = $('status'); box.className = ''; box.style.removeProperty('--full'); setText(box, t); },
      // 帯に数字を出す。left は [前の字, 数, 後ろの字]、right は右端の文（[星3つの条件] か HTML）、full は進み具合 0〜1
      meter([before, n, after = ''], right, full = 0) {
        const box = $('status');
        if (box.className !== 'meter') { box.className = 'meter'; box.innerHTML = '<span class="left"><small></small><b></b><small></small></span><span class="aim"></span>'; }
        const [left, aim] = box.children, [a, b, c] = left.children;
        const say = Array.isArray(right) ? `<i aria-hidden="true"></i><span class="hide">星3つは</span>${right[0]}` : right;
        if (a.textContent !== before) a.textContent = before;
        if (c.textContent !== after) c.textContent = after;
        if (b.textContent !== String(n)) { b.textContent = n; bump(b, 1.25, 180); }
        if (aim.dataset.now !== say) { aim.dataset.now = say; aim.innerHTML = say; }
        full = full.toFixed(2); // ゲートランは毎コマ呼ぶので、1%動いたときだけ書きかえる
        if (box.style.getPropertyValue('--full') !== full) box.style.setProperty('--full', full);
      },
      // 下の列に、そのゲームだけの道具を足す
      tool(icon, label, work) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'tool own'; b.innerHTML = `${ICON[icon]}<small>${label}</small>`;
        b.onclick = work;
        $('foot').insertBefore(b, $('hint'));
        return b;
      },
      onHint(f) { hint = f; $('hint').hidden = false; },
      point(spots, more) { pointHand(spots, { times: 2, ...more }); },
      // 1面で、まだクリアしていない人だけに見せる
      guide(f, more) { if (!daily && level === 0 && !save[game.id].done.includes(0)) { guide = f; guide.more = more; teach(700); } },
      moved() { count++; hideHand(); teach(3000); },
      // 解けたらすぐ呼ぶ。記録はその場で残し、札は after ミリ秒後に出す。動きを見ている間に「戻る」を押しても、記録は消えない
      // hinted は、ヒントで星を減らしたか
      win(t, stars, { after = 0, hinted = false } = {}) {
        if (undone && stars === 3) { stars = 2; t += ' 前の手に戻ったので、星は2つまでです。'; }
        else if (hinted) t += ' ヒントで星が1つ減りました。';
        api.keep(stars);
        const won = trophies().filter(x => x.n >= x.goal && !had.includes(x.name)).map(x => x.name);
        later(() => { sound('win'); showResult(stars, t, { won, best }); }, after);
      },
      // back は、前の手へ戻す関数。steps は何手前か。show は、札に隠れると困る、負けた原因の要素
      lose(t, { back, steps = 1, show } = {}) {
        sound('lose');
        showResult(0, t, { show, steps, back: back && !undone ? () => { if (undone) return; undone = true; closeResult(); back(); } : null });
      },
    };
    stop = game.start($('stage'), level, api);
    if (start) start();
  }

  let ready = 0;
  function closeResult() { $('result').hidden = true; $('play').inert = false; $('play').style.translate = ''; }
  function showResult(stars, text, { won = [], best = 0, back, steps, show } = {}) {
    const last = daily || level === game.levels - 1;
    clearTimeout(teach.timer); hideHand();
    $('rtitle').textContent = stars ? 'クリア' : '失敗';
    $('rstars').innerHTML = stars ? starRow(stars) : '';
    setText($('rtext'), text + (stars && best && stars > best ? ` 前より星が${stars - best}つ増えました。` : '') + (stars && daily ? (streak() > 1 ? ` ${streak()}日連続です。` : '') : '') + (stars && !kept ? ' この記録は、閉じると消えます。' : ''));
    $('rwon').innerHTML = won.map(t => `<span><svg viewBox="0 0 40 40" aria-hidden="true">${cup('#ffcf2e', '#a86400')}</svg>トロフィー「${t}」を獲得</span>`).join('');
    $('rmain').textContent = back ? `${steps}手前に戻る` : !stars ? 'もう一度' : daily ? 'カレンダーへ' : last ? '一覧へ' : '次の面へ';
    $('rmain').onclick = back || (() => {
      if (!stars) play(level);
      else location.hash = daily ? 'calendar' : last ? game.id : `${game.id}/${level + 2}`;
    });
    // 脇のボタン。星3つなら、次へ進むだけでよいので「もう一度」は出さない
    $('rsub').hidden = stars === 3 || (!stars && !back);
    $('rsub').textContent = stars ? 'もう一度' : '最初から';
    $('rhint').hidden = !!stars || !!back || !hint;
    $('rlist').hidden = !!stars;
    $('rlist').href = $('back').href;
    $('rlist').textContent = daily ? 'やめる' : '面を選ぶ';
    $('rshare').hidden = !stars || !daily;
    $('rshare').textContent = '結果を送る';
    // 盤を続けて押している人が、読む前に「もう一度」を押してしまわないよう、出た直後の0.4秒は押せなくする
    $('result').className = (stars ? 'won' : 'lost') + ' wait';
    clearTimeout(ready);
    ready = setTimeout(() => { $('result').classList.remove('wait'); $('rmain').focus({ preventScroll: true }); }, 400);
    $('result').hidden = false;
    $('play').inert = true; // 札が出ている間、Tabキーで後ろのボタンへ抜けないようにする
    if (stars) {
      // 星は1つずつ、音を上げながら止まる。紙吹雪は、星3つと今日の1面だけ
      document.querySelectorAll('#rstars .on').forEach((s, i) => later(() => { sound('star', scale(i * 2)); burst(...mid(s), { n: 10, colors: ['#ffe27a', '#fff'], kind: 'star', speed: 190, size: 11, life: .5, fall: 0 }); }, 430 + i * 190));
      if (stars === 3 || daily) for (const side of [0, 1]) burst(side ? innerWidth : 0, innerHeight * .72, { n: 34, colors: ['#ff5043', '#ffcf2e', '#37b6f5', '#5cc94f', '#ff8cc6'], kind: 'paper', speed: 900, size: 10, life: 2, fall: 620, drag: 1.7, angle: side ? -2.1 : -1.04, wide: .9, wait: .15 });
    } else if (show) {
      // 負けた原因が札の下に隠れるなら、盤ごと上へ送る
      const over = show.getBoundingClientRect().bottom + 14 - (innerHeight - document.querySelector('.panel').offsetHeight);
      if (over > 0) $('play').style.translate = `0 ${-over}px`;
    }
  }

  $('rshare').onclick = async () => {
    const t = daily, url = location.href.split('#')[0];
    const text = `あの広告のゲーム ${t.key.replaceAll('-', '/')}\n${t.game.name} ${'★'.repeat(save.days[t.key])}${'☆'.repeat(3 - save.days[t.key])}\n${streak() > 1 ? `${streak()}日連続\n` : ''}${url}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); $('rshare').textContent = 'コピーしました'; }
    } catch (e) { if (e.name !== 'AbortError') $('rshare').textContent = '送れませんでした'; } // AbortErrorは、送るのをやめただけ
  };

  $('levels').onclick = e => { const b = e.target.closest('button'); if (b) location.hash = `${game.id}/${Number(b.dataset.i) + 1}`; };
  $('rsub').onclick = () => play(level);
  $('rhint').onclick = () => play(level, () => hint());
  // 3手以上進めた盤は、1回押しただけでは消さない
  let asked = 0;
  function calmRetry() { clearTimeout(asked); asked = 0; $('retry').classList.remove('ask'); $('retry').querySelector('small').textContent = 'やり直す'; }
  $('retry').onclick = () => {
    if (count < 3 || asked) { play(level); return; }
    $('retry').classList.add('ask'); $('retry').querySelector('small').textContent = 'もう一度押す';
    asked = setTimeout(calmRetry, 2000);
  };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('result').hidden) location.hash = $('back').hash; });
  $('hint').onclick = () => { if (hint && $('result').hidden) hint(); };

  // 音の設定も、クリア記録と同じ場所に覚えておく
  audio.on = save.sound !== false;
  const mutes = document.querySelectorAll('.mute');
  const drawMute = () => mutes.forEach(b => { b.innerHTML = audio.on ? ICON.sound : ICON.mute; b.setAttribute('aria-pressed', String(audio.on)); b.setAttribute('aria-label', audio.on ? '音あり' : '音なし'); });
  mutes.forEach(b => { b.onclick = () => { audio.on = !audio.on; change(() => { save.sound = audio.on; }); drawMute(); sound('tap'); }; });
  document.querySelectorAll('[data-icon]').forEach(b => { b.insertAdjacentHTML('afterbegin', ICON[b.dataset.icon]); });
  drawMute();
  for (const type of ['pointerup', 'keydown']) addEventListener(type, unlockSound, true);

  let sure = false;
  $('clear').onclick = () => {
    if (!sure) { sure = true; $('clear').textContent = 'もう一度押すと、全部消えます'; return; }
    try { localStorage.removeItem(KEY); } catch (_) {}
    save = load();
    if (!audio.on) change(() => { save.sound = false; }); // 音を消していた人に、次から急に鳴らさない
    showHome();
  };
  if (/^https:\/\//.test(CONTACT_URL)) { $('contact').hidden = false; $('contact').firstChild.href = CONTACT_URL; }

  // URLの # の後ろでどの画面かを決める。戻るボタンも自然に効く
  function route() {
    reload();
    const [name, number] = location.hash.slice(1).split('/'); // #tile は地図、#tile/3 は3面
    if (name === 'daily') {
      // #daily は今日、#daily/2026-12-20 はその日の面。先の日や正しくない日付は、今日にする
      const ok = isDay(number) && number >= FIRST_DAY && number <= dayKey();
      const t = ok ? dailyOf(number) : today();
      game = t.game; daily = t; shown = t.key.slice(0, 7); // 終わった後のカレンダーは、この日の月を開く
      play(game.daily(t.seed, t.hard));
    } else if (name === 'calendar') showCalendar();
    else if (name === 'trophy') { chosen = null; showTrophies(); }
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
  // 日付が変わった後や、ほかのタブで遊んだ後に戻ってきたら、一覧とカレンダーを新しくする
  function refresh() {
    if (document.hidden) return;
    reload();
    if (!$('home').hidden) showHome();
    if (!$('calendar').hidden) showCalendar();
  }
  document.addEventListener('visibilitychange', refresh);
  addEventListener('storage', e => { if (e.key === KEY) refresh(); }); // 2つの窓を並べているとき、もう片方で記録が変わると呼ばれる
  route();

  // 丸い文字は最後に読む。HTMLに書くと、文字の配信元の返事が遅いときに画面が真っ白のままになる
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;900&display=swap' }));
}
