// 背景の景色、アイコン、題名の絵。画像ファイルは使わず、SVGの文字列で持つ
const svgUrl = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

// 木や雲など、いくつかの景色で使い回す部品
const PROPS = {
  cloud: (x, y, s, o = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><circle cx="20" cy="22" r="16"/><circle cx="44" cy="14" r="22"/><circle cx="70" cy="22" r="17"/><rect x="8" y="20" width="76" height="19" rx="9"/></g>`,
  tree: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="2" rx="24" ry="6" fill="#0003"/><path d="M-5 0v-22H5V0z" fill="#8a5a33"/><circle cy="-40" r="24" fill="#3f9a42"/><circle cx="-14" cy="-30" r="16" fill="#3f9a42"/><circle cx="15" cy="-30" r="16" fill="#338338"/><circle cx="-7" cy="-47" r="11" fill="#66ba56"/></g>`,
  pine: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="2" rx="20" ry="5" fill="#0003"/><path d="M-4 0v-12H4V0z" fill="#7a4d2b"/><path d="M0-78l17 28H9l15 22H12l10 18h-44l10-18h-12l15-22h-8z" fill="#2f8455"/><path d="M0-78l17 28H9l15 22H12l10 18H4z" fill="#256c46"/></g>`,
  rock: (x, y, s, c = '#9aa3b0') => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="2" cy="1" rx="30" ry="6" fill="#0003"/><path d="M-26 0l6-20 16-12 18 6 12 26z" fill="${c}"/><path d="M-4-32l18 6 12 26H8z" fill="#0002"/></g>`,
  flower: (x, y, c) => `<g transform="translate(${x} ${y})"><g fill="${c}"><circle cx="-4" r="4"/><circle cx="4" r="4"/><circle cy="-4" r="4"/><circle cy="4" r="4"/></g><circle r="3" fill="#ffd94a"/></g>`,
  cactus: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="22" ry="5" fill="#0002"/><path d="M0 0v-52M0-18h-16v-16M0-26h16v-18" stroke="#3d8f56" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M-3-4v-44" stroke="#6fbd7c" stroke-width="3" stroke-linecap="round"/></g>`,
  lamp: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-58" r="34" fill="#ffd36b" opacity=".18"/><path d="M0 0v-50" stroke="#39425e" stroke-width="6"/><circle cy="-58" r="11" fill="#ffe7a1"/></g>`,
};
const fade = (id, ...c) => `<linearGradient id="${id}" x2="0" y2="1">${c.map((x, i) => `<stop offset="${i / (c.length - 1)}" stop-color="${x}"/>`).join('')}</linearGradient>`;
const scene = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice"><defs>${defs}</defs>${body}</svg>`;

// 遊んでいる間の、画面いっぱいの背景
const SCENES = {
  home: scene(fade('a', '#49b4f0', '#a5e2ff', '#e4f8ff'), `<path fill="url(#a)" d="M0 0h400v800H0z"/>${PROPS.cloud(20, 90, .9)}${PROPS.cloud(270, 40, 1.1)}${PROPS.cloud(250, 250, .7, .8)}${PROPS.cloud(-20, 330, .8, .8)}
    <path d="M0 560q90-70 190-20t210-30v290H0z" fill="#9ddc78"/><path d="M0 640q120-70 240-20t160-10v190H0z" fill="#7ccb5c"/><path d="M0 730q140-50 260-10t140 0v80H0z" fill="#5fb548"/>${PROPS.tree(40, 640, 1)}${PROPS.tree(366, 628, .9)}`),
  tile: scene(fade('a', '#7ed0f5', '#d6f3ff'), `<path fill="url(#a)" d="M0 0h400v300H0z"/>${PROPS.cloud(30, 60, .8)}${PROPS.cloud(280, 100, .9)}<path d="M0 210q110-60 220-14t180-20v630H0z" fill="#a8dd7f"/><path d="M0 300q130-50 250-8t150-12v520H0z" fill="#8fd069"/><path d="M0 640q150-60 400-10v170H0z" fill="#6dbb4f"/>${PROPS.tree(24, 330, 1)}${PROPS.tree(380, 316, 1.1)}${PROPS.flower(30, 700, '#fff')}${PROPS.flower(90, 760, '#ffb3c8')}${PROPS.flower(350, 720, '#fff')}${PROPS.flower(300, 776, '#ffb3c8')}${PROPS.flower(376, 600, '#ffb3c8')}`),
  water: scene(fade('a', '#141a3d', '#2c2f6b', '#4a3d80'), `<path fill="url(#a)" d="M0 0h400v800H0z"/><g class="one"><circle cx="330" cy="90" r="80" fill="#fff" opacity=".06"/><circle cx="330" cy="90" r="40" fill="#fff3cc"/><circle cx="318" cy="80" r="7" fill="#eeddab"/><circle cx="342" cy="102" r="9" fill="#eeddab"/></g><g fill="#fff">${[[40, 60], [110, 30], [190, 90], [70, 160], [250, 40], [280, 190], [20, 250], [380, 220], [150, 220], [360, 330], [30, 420]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.2 + i % 3 * .6}" opacity=".8"/>`).join('')}</g><path d="M0 640l70-90 60 60 90-120 80 100 50-50 50 60v200H0z" fill="#201f4d"/><path d="M0 720q120-50 400-20v100H0z" fill="#16163a"/>`),
  pin: scene(fade('a', '#3b2f4e', '#241c33'), `<path fill="url(#a)" d="M0 0h400v800H0z"/><g fill="#fff" opacity=".045">${Array.from({ length: 60 }, (_, i) => `<rect x="${(i % 5) * 88 - (Math.floor(i / 5) % 2 ? 44 : 0)}" y="${Math.floor(i / 5) * 68}" width="80" height="60" rx="8"/>`).join('')}</g><g>${[36, 364].map(x => `<circle cx="${x}" cy="690" r="90" fill="#ff9d3b" opacity=".13"/><path d="M${x - 5} 700h10v46h-10z" fill="#7a4d2b"/><path d="M${x} 660q18 22 8 40h-16q-10-18 8-40z" fill="#ff8a2a"/><path d="M${x} 678q9 12 4 22h-8q-5-10 4-22z" fill="#ffe27a"/>`).join('')}</g>`),
  line: scene(fade('a', '#17324f', '#2b6186', '#57a0b5'), `<path fill="url(#a)" d="M0 0h400v800H0z"/>${PROPS.cloud(20, 70, .8, .12)}${PROPS.cloud(280, 130, 1, .12)}<path d="M0 600q100-50 200-10t200-20v230H0z" fill="#1f4f6b"/><path d="M0 700q140-40 400-10v110H0z" fill="#173d56"/>${PROPS.lamp(34, 716, 1)}${PROPS.lamp(366, 706, 1)}`),
  tower: scene(fade('a', '#4fb7ef', '#c5ecff'), `<path fill="url(#a)" d="M0 0h400v800H0z"/>${PROPS.cloud(16, 130, 1)}${PROPS.cloud(280, 80, .8)}${PROPS.cloud(300, 260, .6, .8)}<path d="M0 520l80-120 70 80 90-140 80 120 80-70v410H0z" fill="#a9cfe4"/><path d="M0 620q120-70 230-20t170-20v220H0z" fill="#84c964"/><path d="M0 700q150-40 400-6v106H0z" fill="#62ad49"/>${PROPS.pine(28, 716, .9)}${PROPS.pine(372, 706, 1)}`),
  run: scene(fade('a', '#39b0ee', '#b9eaff'), `<path fill="url(#a)" d="M0 0h400v800H0z"/>${PROPS.cloud(24, 60, .9)}${PROPS.cloud(276, 120, .8)}<path d="M0 420h400v380H0z" fill="#22a3d6"/><path d="M0 700q100-40 200-10t200-10v120H0z" fill="#f4dba0"/>${PROPS.rock(50, 760, .8)}${PROPS.rock(350, 750, .7)}`),
  park: scene('', `<path fill="#8ccb67" d="M0 0h400v800H0z"/><g fill="#7dbd59">${Array.from({ length: 10 }, (_, i) => `<path d="M0 ${i * 80}h400v40H0z"/>`).join('')}</g>${PROPS.tree(30, 90, .8)}${PROPS.tree(370, 80, .9)}${PROPS.tree(22, 740, .9)}${PROPS.tree(376, 770, 1)}${PROPS.tree(330, 730, .7)}`),
};

// 横に広い画面用の景色。同じ絵を左右に裏返しながら並べるので、つなぎ目が合う。月のように1つだけのもの（class="one"）は、真ん中の1枚だけに残す
// 1枚ずつ仕上げて並べると、つなぎ目に下の色がにじんで線が出る。空を全部並べる → 雲を全部並べる、の順に、部品ごとに少し重ねて敷く
function wideScene(svg, W) {
  const left = (W - 400) / 2, side = Math.ceil(left / 400);
  const parts = [...new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement.children];
  const body = parts.map(el => {
    if (el.tagName === 'defs') return el.outerHTML;
    if (el.getAttribute('class') === 'one') return `<g transform="translate(${left * 1.6} 0)">${el.outerHTML}</g>`;
    const opacity = el.getAttribute('opacity') || 1; el.removeAttribute('opacity'); // 透ける部品は、重なった所だけ濃くならないよう、並べてからまとめて透かす
    return `<g opacity="${opacity}">${Array.from({ length: side * 2 + 1 }, (_, i) => { const n = i - side, x = left + n * 400; return `<g transform="${n % 2 ? `translate(${x + 403} 0) scale(-1.015 1)` : `translate(${x - 3} 0) scale(1.015 1)`}">${el.outerHTML}</g>`; }).join('')}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 800" preserveAspectRatio="xMidYMax slice">${body}</svg>`;
}

// 地図の色と、道ばたに置く飾り。[景色の色2つ, 道, 飾りを描く関数]
const MAPS = {
  tile: ['#a5dc7c', '#8dcf67', '#f0dda8', (x, y, i) => [PROPS.tree(x, y, .9), PROPS.flower(x, y, '#fff') + PROPS.flower(x + 16, y + 9, '#ffb3c8'), PROPS.tree(x, y, .7)][i % 3]],
  water: ['#38366f', '#302e62', '#7d76c4', (x, y, i) => [PROPS.pine(x, y, .8), PROPS.lamp(x, y, 1), PROPS.rock(x, y, .7, '#6a689f')][i % 3]],
  pin: ['#55466b', '#4a3c5e', '#a994bd', (x, y, i) => [PROPS.rock(x, y, .9, '#86759b'), PROPS.lamp(x, y, 1), PROPS.rock(x, y, .6, '#77678b')][i % 3]],
  tower: ['#97d27b', '#86c668', '#e9dcc0', (x, y, i) => [PROPS.pine(x, y, .9), PROPS.rock(x, y, .8), PROPS.pine(x, y, .7)][i % 3]],
  run: ['#f6dfa4', '#efd38f', '#fff6dd', (x, y, i) => [PROPS.cactus(x, y, .9), PROPS.rock(x, y, .8, '#c9a878'), PROPS.cactus(x, y, .7)][i % 3]],
  line: ['#3f7f97', '#37738b', '#a9dbe0', (x, y, i) => [PROPS.lamp(x, y, 1), PROPS.pine(x, y, .8), PROPS.rock(x, y, .7, '#7fa9b8')][i % 3]],
  park: ['#93cf70', '#84c25f', '#737b93', (x, y, i) => [PROPS.tree(x, y, .8), PROPS.lamp(x, y, .9), PROPS.tree(x, y, 1)][i % 3]],
};

const ICON = Object.fromEntries(Object.entries({
  back: '<path d="M14.5 5l-7 7 7 7"/>', retry: '<path d="M6 8a8 8 0 1 1-2 6M4 4v5h5"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5q3 3.5 0 7"/>', mute: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="m16.5 9 5 6m0-6-5 6"/>',
  prev: '<path d="M14.5 5l-7 7 7 7"/>', next: '<path d="M9.5 5l7 7-7 7"/>',
  hint: '<path d="M8.5 15.5a6 6 0 1 1 7 0V18h-7zM10 21h4"/>', undo: '<path d="M9 6L4.5 10.5 9 15M5 10.5h8.5a5 5 0 0 1 0 10H9"/>', aside: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 14v6h16v-6"/>',
}).map(([k, d]) => [k, `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`.replace(/(\.\d)00/g, '$1')]));
