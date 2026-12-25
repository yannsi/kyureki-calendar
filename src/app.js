/* =====================================================================
   大きな字の旧暦カレンダー — 画面と印刷
   ---------------------------------------------------------------------
   暦の計算は koyomi.mjs（okinawa-kurashi-mcp と同じもの）を使う。
   家の日（命日・御願など）は、リンクの「#」の後ろと、この端末の中だけに置く。
   ===================================================================== */

const DAYMS = 86400000;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dn = (y, m, d) => Date.UTC(y, m - 1, d) / DAYMS;          // 新暦 → 日数
const ymd = (n) => { const t = new Date(n * DAYMS); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; };
const wd = (n) => ((n % 7) + 4 + 7) % 7;                          // 0=日曜
const MIN_YEAR = 2022, MAX_YEAR = 2069;

// ---- 行事の短い名前（マスの中に出す） --------------------------------
const SHORT = {
  '旧正月（ソーグヮチ）': '旧正月',
  'ジュウルクニチー（十六日祭）': '十六日祭',
  '浜下り（ハマウリ）': '浜下り',
  'ユッカヌヒー': 'ユッカヌヒー',
  '七夕（タナバタ）': '七夕',
  '旧盆・ウンケー（お迎え）': 'ウンケー',
  '旧盆・ナカヌヒー（中日）': 'ナカヌヒー',
  '旧盆・ウークイ（お送り）': 'ウークイ',
  '十五夜（ジューグヤ）': '十五夜',
  'カジマヤー': 'カジマヤー',
  'ムーチー（鬼餅）': 'ムーチー',
  '御願解き（ウガンブトゥチ）': '御願解き',
  '清明祭（シーミー）の期間の始まり': 'シーミー入り',
  'トゥンジー（冬至）': 'トゥンジー',
};

// ---- 祝日（2022年以降の祝日法。法律が変わったらここを直す） ----------
function nthMonday(y, m, nth) {
  const first = dn(y, m, 1);
  const off = (1 - wd(first) + 7) % 7;
  return first + off + (nth - 1) * 7;
}
// 春分・秋分の日は、二十四節気の表の日（日本時間）
const termDay = (y, name) => {
  const t = sekkiInYear(y).find((s) => s.name === name);
  return t ? toDayNum(t.date) : null;
};
const HOLI_CACHE = new Map();
function holidays(y) {
  if (HOLI_CACHE.has(y)) return HOLI_CACHE.get(y);
  const h = new Map();
  const add = (n, name) => { if (n != null) h.set(n, name); };
  add(dn(y, 1, 1), '元日');
  add(nthMonday(y, 1, 2), '成人の日');
  add(dn(y, 2, 11), '建国記念の日');
  add(dn(y, 2, 23), '天皇誕生日');
  add(termDay(y, '春分'), '春分の日');
  add(dn(y, 4, 29), '昭和の日');
  add(dn(y, 5, 3), '憲法記念日');
  add(dn(y, 5, 4), 'みどりの日');
  add(dn(y, 5, 5), 'こどもの日');
  add(nthMonday(y, 7, 3), '海の日');
  add(dn(y, 8, 11), '山の日');
  add(nthMonday(y, 9, 3), '敬老の日');
  add(termDay(y, '秋分'), '秋分の日');
  add(nthMonday(y, 10, 2), 'スポーツの日');
  add(dn(y, 11, 3), '文化の日');
  add(dn(y, 11, 23), '勤労感謝の日');
  // 国民の休日：祝日にはさまれた平日
  for (const n of [...h.keys()]) {
    if (h.has(n + 2) && !h.has(n + 1) && wd(n + 1) !== 0) h.set(n + 1, '国民の休日');
  }
  // 振替休日：日曜の祝日の次の、祝日でない日
  for (const n of [...h.keys()].sort((a, b) => a - b)) {
    if (wd(n) === 0) { let k = n + 1; while (h.has(k)) k++; h.set(k, '振替休日'); }
  }
  HOLI_CACHE.set(y, h);
  return h;
}

// ---- 1年分の行事・家の日 -------------------------------------------------
const GY_CACHE = new Map();
function gyoujiOfYearMap(y) {
  if (GY_CACHE.has(y)) return GY_CACHE.get(y);
  const map = new Map();
  const push = (n, item) => { if (!map.has(n)) map.set(n, []); map.get(n).push(item); };
  for (const g of okinawaGyouji(y)) {
    const n = toDayNum(g.date);
    push(n, { kind: 'gyouji', short: SHORT[g.name] || g.name, name: g.name.replace('の期間の始まり', '（この日から）'),
      kyu: g.kyureki, note: g.note });
  }
  push(dn(y, 6, 23), { kind: 'gyouji', short: '慰霊の日', name: '慰霊の日', kyu: '',
    note: '沖縄戦で亡くなった人を悼む日。正午に黙とうをする' });
  GY_CACHE.set(y, map);
  return map;
}

function ieOfYear(y, ie) {
  const out = [];
  for (const e of ie) {
    if (!e.name) continue;
    if (e.k === 'shin') {
      const last = new Date(Date.UTC(y, e.m, 0)).getUTCDate();
      if (e.d <= last) out.push({ n: dn(y, e.m, e.d), name: e.name, kyu: '', note: '' });
      else out.push({ n: dn(y, e.m, last), name: e.name, kyu: `新暦${e.m}月${e.d}日`,   // 2月29日で、うるう年でない年
        note: `この年の${e.m}月は${last}日までなので、${last}日にしています` });
      continue;
    }
    for (const ky of [y - 1, y]) {
      let n = null, note = '';
      try { n = shinreki(ky, e.m, e.d, false); }
      catch { if (e.d === 30) { try { n = shinreki(ky, e.m, 29, false); note = 'この年の旧暦' + e.m + '月は29日までなので、29日にしています'; } catch { /* 表の外 */ } } }
      if (n != null && ymd(n)[0] === y) out.push({ n, name: e.name, kyu: `旧暦${e.m}月${e.d}日`, note });
    }
  }
  return out;
}

// ---- 状態 ------------------------------------------------------------------
const now = new Date(Date.now() + 9 * 3600000);
const S = {
  y: now.getUTCFullYear(), m: now.getUTCMonth() + 1,
  t: '',            // 名前（「〇〇さんの家」など）
  e: [],            // 家の日 { name, k:'kyu'|'shin', m, d }
  j: true,          // 旧暦1日・15日の印
  r: false,         // 六曜
  p: 'A4',          // 紙の大きさ（A4 / A3）
};
const todayN = Math.floor((Date.now() + 9 * 3600000) / DAYMS);

function encodeState() {
  const o = { t: S.t, e: S.e.map((x) => [x.name, x.k === 'shin' ? 1 : 0, x.m, x.d]), j: S.j ? 1 : 0, r: S.r ? 1 : 0, p: S.p === 'A3' ? 3 : 4 };
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeState(s) {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    S.t = String(o.t || '').slice(0, 30);
    S.e = (o.e || []).slice(0, 20).map(([name, k, m, d]) => ({ name: String(name).slice(0, 20), k: k ? 'shin' : 'kyu', m: +m, d: +d }))
      .filter((x) => x.m >= 1 && x.m <= 12 && x.d >= 1 && x.d <= 31);
    S.j = o.j !== 0; S.r = o.r === 1; S.p = o.p === 3 ? 'A3' : 'A4';
    return true;
  } catch { return false; }
}
// 届いたリンクを見ている間は guest = true。自分のカレンダー（mine）は、確かめるまで上書きしない
let guest = false, mine = '';
const loadMine = () => { try { return localStorage.getItem('kyureki-cal') || ''; } catch { return ''; } };
function backToMine() {
  guest = false;
  S.t = ''; S.e = []; decodeState(mine);
  history.replaceState(null, '', location.pathname + location.search);
  showState();
}
/** 画面の設定を保存する。届いたカレンダーを変えようとしたときは、先に確かめる */
function save() {
  if (guest) {
    if (!confirm('届いたカレンダーを、自分のカレンダーにしますか？\n\n「OK」… 届いた方を使います（自分の名前と家の日は消えます）\n「キャンセル」… 変えずに、自分のカレンダーに戻ります')) { backToMine(); return; }
    guest = false; $('#guest').hidden = true;
  }
  const code = encodeState();
  try { localStorage.setItem('kyureki-cal', code); } catch { /* 保存できない端末もある */ }
  history.replaceState(null, '', S.t || S.e.length || !S.j || S.r || S.p === 'A3' ? '#c=' + code : location.pathname + location.search);
}

// ---- 1か月の紙 -------------------------------------------------------------
function kyuMonthsLabel(first, last) {
  const a = kyureki(first), b = kyureki(last);
  const f = (k) => `${k.leap ? '閏' : ''}${k.month}月`;
  return a.month === b.month && a.leap === b.leap ? `旧暦 ${f(a)}` : `旧暦 ${f(a)}〜${f(b)}`;
}

function sheetHTML(y, m) {
  const first = dn(y, m, 1);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = first + days - 1;
  const off = wd(first);
  const rows = Math.ceil((off + days) / 7);
  const hol = holidays(y);
  const gy = gyoujiOfYearMap(y);
  const ie = ieOfYear(y, S.e);
  const ieBy = new Map();
  for (const x of ie) { if (!ieBy.has(x.n)) ieBy.set(x.n, []); ieBy.get(x.n).push(x); }
  const yk = yearKanshi(y);

  let cells = '';
  for (let i = 0; i < rows * 7; i++) {
    const n = first + i - off;
    if (n < first || n > last) { cells += '<div class="c out"></div>'; continue; }
    const d = i - off + 1;
    const w = wd(n);
    const k = kyureki(n);
    const holi = hol.get(n);
    const marks = [];
    for (const g of gy.get(n) || []) marks.push(`<span class="ev${g.short.length > 5 ? ' long' : ''}">${esc(g.short)}</span>`);
    for (const x of ieBy.get(n) || []) marks.push(`<span class="ev ie${x.name.length > 5 ? ' long' : ''}">${esc(x.name)}</span>`);
    const kyuTxt = k.day === 1 ? `旧${k.leap ? '閏' : ''}${k.month}月1日` : `旧${k.day}日`;
    const ju = S.j && (k.day === 1 || k.day === 15);
    const cls = ['c', w === 0 || holi ? 'sun' : w === 6 ? 'sat' : '', n === todayN ? 'today' : '', marks.length ? 'has' : ''].join(' ');
    cells += `<div class="${cls}">
      <div class="d">${d}</div>
      <div class="kyu${ju ? ' ju' : ''}">${ju ? '◎' : ''}${kyuTxt}${S.r ? `<span class="rk">${rokuyo(k)}</span>` : ''}</div>
      ${holi ? `<div class="hol">${esc(holi)}</div>` : ''}
      ${marks.join('')}
    </div>`;
  }

  // 下の一覧：行事と家の日（日付順）
  const items = [];
  for (let n = first; n <= last; n++) {
    for (const g of gy.get(n) || []) items.push({ n, name: g.name, kyu: g.kyu, note: g.note, ie: false });
    for (const x of ieBy.get(n) || []) items.push({ n, name: x.name, kyu: x.kyu, note: x.note, ie: true });
  }
  const WEEK = '日月火水木金土';
  const list = items.length
    ? items.map((it) => `<li class="${it.ie ? 'ie' : ''}">
        <div class="lh"><span class="ld">${ymd(it.n)[2]}日（${WEEK[wd(it.n)]}）</span><b>${esc(it.name)}</b>${it.kyu ? `<span class="lk">${esc(it.kyu)}</span>` : ''}</div>
        ${it.note ? `<p>${esc(it.note)}</p>` : ''}</li>`).join('')
    : '<li class="none">今月は大きな行事はありません</li>';

  return `<section class="sheet" data-rows="${rows}">
    <header class="sh">
      <div class="ttl"><span class="yy">${y}年</span><span class="mm">${m}</span><span class="gt">月</span></div>
      <div class="sub">
        ${S.t ? `<div class="who">${esc(S.t)}</div>` : ''}
        <div>${kyuMonthsLabel(first, last)}</div>
        <div class="small">令和${y - 2018}年・${yk.kanshi}（${yk.eto}）</div>
      </div>
    </header>
    <div class="wk">${[...WEEK].map((c, i) => `<div class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${c}</div>`).join('')}</div>
    <div class="grid" style="--rows:${rows}">${cells}</div>
    <div class="list"><ul>${list}</ul></div>
    <footer class="lg">${S.j ? '<span><b>◎</b> 旧暦の1日・15日（ヒヌカンや仏壇にお茶・お花を供える日）</span>' : ''}<span>行事の日・やり方は、地域や家によって違うことがあります</span></footer>
  </section>`;
}

// 一覧があふれたら、字を少しずつ小さくする（それでも入らなければ説明を省く）
function fitLists(root) {
  for (const l of root.querySelectorAll('.list')) {
    l.classList.remove('s1', 's2', 'nonote');
    if (l.scrollHeight > l.clientHeight + 1) l.classList.add('s1');
    if (l.scrollHeight > l.clientHeight + 1) { l.classList.remove('s1'); l.classList.add('s2'); }
    if (l.scrollHeight > l.clientHeight + 1) l.classList.add('nonote');
  }
}

// ---- 1年の行事一覧（1枚） ------------------------------------------------
function yearListHTML(y) {
  const gy = gyoujiOfYearMap(y);
  const rows = [];
  for (const [n, arr] of gy) for (const g of arr) rows.push({ n, name: g.name, kyu: g.kyu, ie: false });
  for (const x of ieOfYear(y, S.e)) rows.push({ n: x.n, name: x.name, kyu: x.kyu, ie: true });
  rows.sort((a, b) => a.n - b.n);
  const WEEK = '日月火水木金土';
  return `<section class="sheet ylist">
    <header class="sh"><div class="ttl"><span class="yy">${y}年</span><span class="gt">の行事</span></div>
      <div class="sub">${S.t ? `<div class="who">${esc(S.t)}</div>` : ''}<div class="small">令和${y - 2018}年・${yearKanshi(y).kanshi}（${yearKanshi(y).eto}）</div></div></header>
    <table><tbody>${rows.map((r) => { const [, mm, dd] = ymd(r.n); return `<tr class="${r.ie ? 'ie' : ''}">
      <td class="yd">${mm}月${dd}日<small>（${WEEK[wd(r.n)]}）</small></td><td class="yn">${esc(r.name)}</td><td class="yk">${esc(r.kyu)}</td></tr>`; }).join('')}</tbody></table>
    <footer class="lg"><span>行事の日・やり方は、地域や家によって違うことがあります</span></footer>
  </section>`;
}

// ---- 画面 --------------------------------------------------------------------
function renderView() {
  $('#ym').textContent = `${S.y}年${S.m}月`;
  $('#view').innerHTML = sheetHTML(S.y, S.m);
  fitLists($('#view'));
  // 字の形（BIZ UDPゴシック）が届いたあとで、もう一度測り直す
  document.fonts?.ready.then(() => fitLists($('#view')));
  $('#prev').disabled = S.y === MIN_YEAR && S.m === 1;
  $('#next').disabled = S.y === MAX_YEAR && S.m === 12;
  $('#yearBtn').textContent = `${S.y}年の12か月を印刷`;
  $('#listBtn').textContent = `${S.y}年の行事一覧を印刷`;
}

function renderIe() {
  const box = $('#ieList');
  box.innerHTML = S.e.length ? S.e.map((x, i) => `<li><span class="iek">${x.k === 'shin' ? '新暦' : '旧暦'}${x.m}月${x.d}日</span>
    <span class="ien">${esc(x.name)}</span><button type="button" class="del" data-i="${i}" aria-label="${esc(x.name)}を消す">消す</button></li>`).join('')
    : '<li class="none">まだありません</li>';
}

function fillDays() {
  const sel = $('#ieD'), k = $('#ieK').value, m = +$('#ieM').value;
  const max = k === 'kyu' ? 30 : new Date(Date.UTC(2024, m, 0)).getUTCDate();
  const cur = +sel.value || 1;
  sel.innerHTML = Array.from({ length: max }, (_, i) => `<option value="${i + 1}">${i + 1}日</option>`).join('');
  sel.value = String(Math.min(cur, max));
}

// 紙の大きさ（縦向き・余白8mm）。紙面の中は紙の幅に合わせて大きくなるので、A3でも同じ見た目のまま2倍の大きさになる
const PAPER = { A4: [210, 297], A3: [297, 420] };
function applyPaper() {
  const [w, h] = PAPER[S.p] || PAPER.A4;
  document.documentElement.style.setProperty('--pw', `${w - 16}mm`);
  document.documentElement.style.setProperty('--ph', `${((w - 16) * 258 / 194).toFixed(1)}mm`);
  $('#pageSize').textContent = `@page{size:${S.p} portrait;margin:8mm}`;
}

function printSheets(html) {
  const p = $('#print');
  p.innerHTML = html;
  document.body.classList.add('printing');
  fitLists(p);
  const done = () => { document.body.classList.remove('printing'); p.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 50);
}

/** 名前・家の日・設定を画面に出す */
function showState() {
  $('#title').value = S.t;
  $('#optJ').checked = S.j;
  $('#optR').checked = S.r;
  $(S.p === 'A3' ? '#pA3' : '#pA4').checked = true;
  $('#guest').hidden = !guest;
  applyPaper();
  renderIe();
  renderView();
}

function init() {
  const h = location.hash.match(/^#c=([\w-]+)/);
  mine = loadMine();
  if (mine) decodeState(mine);
  if (h) {
    const own = { t: S.t, e: S.e }, code = encodeState();
    if (decodeState(h[1])) guest = !!(own.t || own.e.length) && encodeState() !== code;
  }
  if (S.y < MIN_YEAR) S.y = MIN_YEAR;
  if (S.y > MAX_YEAR) S.y = MAX_YEAR;

  $('#ieM').innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}月</option>`).join('');
  fillDays();
  showState();

  $('#backMine').onclick = backToMine;
  // ページを開いたまま、別のリンクを開いたとき
  window.addEventListener('hashchange', () => { window.scrollTo(0, 0); location.reload(); });
  $('#prev').onclick = () => { if (--S.m < 1) { S.m = 12; S.y--; } renderView(); };
  $('#next').onclick = () => { if (++S.m > 12) { S.m = 1; S.y++; } renderView(); };
  $('#todayBtn').onclick = () => { S.y = now.getUTCFullYear(); S.m = now.getUTCMonth() + 1; renderView(); };
  $('#title').oninput = (e) => { S.t = e.target.value.slice(0, 30); save(); renderView(); };
  $('#optJ').onchange = (e) => { S.j = e.target.checked; save(); renderView(); };
  $('#optR').onchange = (e) => { S.r = e.target.checked; save(); renderView(); };
  for (const r of document.querySelectorAll('input[name=paper]')) r.onchange = (e) => { S.p = e.target.value; applyPaper(); save(); };
  $('#ieK').onchange = fillDays;
  $('#ieM').onchange = fillDays;
  $('#ieAdd').onclick = () => {
    const name = $('#ieN').value.trim().slice(0, 20);
    if (!name) { $('#ieN').focus(); return; }
    if (S.e.length >= 20) return;
    S.e.push({ name, k: $('#ieK').value, m: +$('#ieM').value, d: +$('#ieD').value });
    $('#ieN').value = '';
    save(); renderIe(); renderView();
  };
  $('#ieList').onclick = (e) => {
    const b = e.target.closest('.del'); if (!b) return;
    S.e.splice(+b.dataset.i, 1); save(); renderIe(); renderView();
  };
  $('#monthBtn').onclick = () => printSheets(sheetHTML(S.y, S.m));
  $('#yearBtn').onclick = () => printSheets(Array.from({ length: 12 }, (_, i) => sheetHTML(S.y, i + 1)).join(''));
  $('#listBtn').onclick = () => printSheets(yearListHTML(S.y));
  $('#shareBtn').onclick = async () => {
    if (!guest) save();   // 届いたものをそのまま送るときは、自分のカレンダーに触らない
    const url = location.href;
    const text = `旧暦カレンダー${S.t ? '：' + S.t : ''}`;
    try {
      if (navigator.share) { await navigator.share({ title: text, text, url }); return; }
      await navigator.clipboard.writeText(url);
      $('#shareMsg').textContent = 'リンクをコピーしました';
    } catch { $('#shareMsg').textContent = '送れませんでした。上のアドレスをコピーしてください'; }
    setTimeout(() => { $('#shareMsg').textContent = ''; }, 4000);
  };
  window.addEventListener('beforeprint', () => { if (!document.body.classList.contains('printing')) fitLists($('#view')); });
}
init();

// ---- ネットなしでも開けるようにする（保存の中身は sw.js） ----------------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
    .then(() => { $('#offMsg').textContent = 'この端末に保存しました。ネットがなくても開けます。'; }).catch(() => {});
}
