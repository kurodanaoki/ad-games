// 画面の切り替えと、クリア記録の保存
{
  const $ = id => document.getElementById(id);
  const KEY = 'ad-games-v1';

  // 記録の形: { pin: { done: [0, 1], last: 2 }, ... }
  let save = {};
  try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { /* 保存できない環境でも遊べるようにする */ }
  const record = id => save[id] || (save[id] = { done: [], last: 0 });
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) {} }

  let game = null, level = 0, stop = null;

  function showHome() {
    leave();
    game = null;
    $('play').hidden = true;
    $('home').hidden = false;
    $('tiles').innerHTML = GAMES.map(g => {
      const n = record(g.id).done.length;
      return `<a href="#${g.id}"><svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g.art.replace(/width="120" height="120"/g, 'width="60" height="60"')}</svg>
        <div><h2>${g.name}</h2><p>${g.about}</p><p>${g.levels}面中${n}面クリア</p><b><i style="width:${n / g.levels * 100}%"></i></b></div></a>`;
    }).join('');
  }

  // 前のゲームのアニメーションやタイマーを必ず止める
  function leave() {
    if (stop) stop();
    stop = null;
    $('stage').className = '';
    $('stage').replaceChildren();
    $('result').hidden = true;
  }

  function drawLevels() {
    const done = record(game.id).done;
    $('levels').innerHTML = Array.from({ length: game.levels }, (_, i) =>
      `<button type="button" data-i="${i}" class="${done.includes(i) ? 'done' : ''}" ${i === level ? 'aria-current="true"' : ''} aria-label="${i + 1}面${done.includes(i) ? ' クリア済み' : ''}">${i + 1}</button>`).join('');
  }

  function play(newLevel) {
    leave();
    level = newLevel;
    record(game.id).last = level;
    store();
    $('home').hidden = true;
    $('play').hidden = false;
    $('name').textContent = game.name;
    drawLevels();
    // ゲーム側は、この3つの関数だけで外とやり取りする
    stop = game.start($('stage'), level, {
      status: t => { $('status').textContent = t; },
      win(t) {
        const r = record(game.id);
        if (!r.done.includes(level)) r.done.push(level);
        store();
        drawLevels();
        sound('win');
        showResult(true, t);
      },
      lose(t) { sound('lose'); showResult(false, t); },
    });
  }

  function showResult(won, text) {
    const last = level === game.levels - 1;
    $('rtitle').textContent = won ? 'クリア' : '失敗';
    $('rtext').textContent = text;
    $('rmain').textContent = !won ? 'もう一度' : last ? '一覧へ戻る' : '次の面へ';
    $('rsub').hidden = !won;
    $('rmain').onclick = () => {
      if (!won) play(level);
      else if (last) location.hash = 'home';
      else play(level + 1);
    };
    $('result').hidden = false;
    $('rmain').focus({ preventScroll: true });
  }

  $('levels').onclick = e => { const b = e.target.closest('button'); if (b) play(Number(b.dataset.i)); };
  $('retry').onclick = () => play(level);
  $('rsub').onclick = () => play(level);

  // 音の設定も、クリア記録と同じ場所に覚えておく
  audio.on = save.sound !== false;
  const drawMute = () => { $('mute').textContent = audio.on ? '音あり' : '音なし'; $('mute').setAttribute('aria-pressed', String(audio.on)); };
  $('mute').onclick = () => { audio.on = !audio.on; save.sound = audio.on; store(); drawMute(); sound('tap'); };
  drawMute();
  for (const type of ['pointerup', 'keydown']) addEventListener(type, unlockSound, true);

  if (/^https:\/\//.test(CONTACT_URL)) { $('contact').hidden = false; $('contact').firstChild.href = CONTACT_URL; }

  // URLの # の後ろでどの画面かを決める。戻るボタンも自然に効く
  function route() {
    const found = GAMES.find(g => g.id === location.hash.slice(1));
    if (!found) { showHome(); return; }
    game = found;
    play(Math.min(record(game.id).last, game.levels - 1));
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  route();
}
