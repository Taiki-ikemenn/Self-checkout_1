/* ===================== ミニゲーム ===================== */
const GAMES = {
  scan:{name:'スキャン競争', desc:'15秒間で何点スキャンできるかを競います。同じ商品を続けて読み取った場合は数えません。', unit:'点', better:'high', time:15},
  card:{name:'カードスライド競争', desc:'15秒間でカードを何回スライドできるかを競います。もう1台のなかよしペイでのスワイプも数えます。', unit:'回', better:'high', time:15},
  find:{name:'商品探し', desc:'表示された商品を探してお持ちいただき、スキャンするまでの時間を競います。', unit:'秒', better:'low', time:180}
};
const G = {kind:'', st:'', n:0, t0:0, tick:0, target:null, last:'', lastT:0, rankAt:-1};
/* プレイヤー（1台のレジで 何人でも。ニックネームは 1人ずつ） */
function players(){
  let l = LS.get('sc:players', null);
  if (!l){ const n = LS.get('sc:nick', ''); l = n ? [{id:'p1', name:n}] : []; LS.set('sc:players', l); if (n) LS.set('sc:player', 'p1'); }
  return l;
}
const curPlayer = () => players().find(p => p.id === LS.get('sc:player', '')) || null;
const nick = () => (curPlayer() || {}).name || '';
const pname = e => { const p = e.pid && players().find(x => x.id === e.pid); return p ? p.name : e.name; };
const rankOf = k => LS.get('sc:rank:' + k, []);
const fmtScore = (k, v) => k === 'find' ? v.toFixed(1) + '秒' : v + GAMES[k].unit;
function rankAdd(k, score){
  const pl = curPlayer(), l = rankOf(k), e = {name:pl ? pl.name : '名前なし', pid:pl ? pl.id : '', score, at:Date.now()}; l.push(e);
  l.sort((a, b) => GAMES[k].better === 'high' ? b.score - a.score || a.at - b.at : a.score - b.score || a.at - b.at);
  const top = l.slice(0, 10); LS.set('sc:rank:' + k, top); return top.indexOf(e);
}
function rankHTML(k, max, hi){
  const l = rankOf(k).slice(0, max);
  return l.length ? `<ol class="grank">${l.map((e, i) => `<li class="${i === hi ? 'me' : ''}"><span class="no">${i + 1}</span><b>${esc(pname(e))}</b><em>${fmtScore(k, e.score)}</em></li>`).join('')}</ol>` : '<p class="gnone">記録はまだありません</p>';
}
function renderGames(){
  camStop(); clearInterval(G.tick); G.st = '';
  $('#games').innerHTML = `${hdr()}<div class="gmenu"><div class="gtop"><h1>ミニゲーム</h1><div class="gplayers"><span>プレイヤー</span>${players().map(p => `<span class="gpl ${curPlayer() && curPlayer().id === p.id ? 'on' : ''}"><button data-gpsel="${p.id}">${esc(p.name)}</button><button class="ed" data-gpedit="${p.id}" title="ニックネームを変更">変更</button></span>`).join('')}<button class="tog" data-gpadd>＋ 追加</button></div><button class="btn gray" data-gmode>モード選択</button></div>
    <div class="gcards">${Object.entries(GAMES).map(([k, g]) => `<div class="gcard g-${k}"><h2>${g.name}</h2><p>${g.desc}</p><button class="btn green" data-gstart="${k}">スタート</button><h3>ランキング</h3>${rankHTML(k, 5)}</div>`).join('')}</div></div>`;
  show('games');
}
function nickDlg(then, pid){
  const pl = pid ? players().find(p => p.id === pid) : null;
  dialog(`<h2>${pl ? 'ニックネームを変更' : 'プレイヤーを追加'}</h2><p>ニックネームはこの端末に保存され、ランキングに表示されます。${pl ? 'ほかのプレイヤーのニックネームは変わりません。' : ''}</p><input id="gnk" maxlength="10" value="${esc(pl ? pl.name : '')}" placeholder="例：たろう" style="font-size:24px;width:100%;text-align:center">
    <div class="btns">${pl ? '<button class="btn gray" data-d="del">削除</button>' : ''}<button class="btn gray" data-d="x">キャンセル</button><button class="btn green" data-d="ok">${pl ? '変更' : '追加'}</button></div>`, d => {
      if (d === 'x'){ closeDlg(); return; }
      if (d === 'del'){ ask(`「${pl.name}」を削除しますか？ ランキングの記録は残ります。`, '削除する', 'キャンセル').then(y => { if (y){ LS.set('sc:players', players().filter(p => p.id !== pid)); if (LS.get('sc:player', '') === pid) LS.set('sc:player', ''); } closeDlg(); renderGames(); }); return; }
      const v = ($('#gnk').value || '').trim().slice(0, 10); if (!v){ SFX.err(); toast('ニックネームを入力してください'); return; }
      const l = players();
      if (l.some(p => p.name === v && p.id !== pid)){ SFX.err(); toast('同じニックネームのプレイヤーがいます'); return; }
      if (pl){ l.find(p => p.id === pid).name = v; }
      else { const id = 'p' + Date.now().toString(36); l.push({id, name:v}); LS.set('sc:player', id); }
      LS.set('sc:players', l); SFX.ok(); closeDlg(); then ? then() : renderGames();
    });
  setTimeout(() => { const i = $('#gnk'); if (i) i.focus(); }, 50);
}
/* だれが遊ぶか えらぶ */
function playerPick(k){
  const l = players();
  if (!l.length){ nickDlg(() => gameStart(k, true)); return; }
  dialog(`<h2>どなたが遊びますか？</h2><div class="pnames">${l.map(p => `<button class="btn ${curPlayer() && curPlayer().id === p.id ? 'green' : 'gray'}" data-d="p:${p.id}">${esc(p.name)}</button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">キャンセル</button><button class="btn blue" data-d="add">＋ プレイヤーを追加</button></div>`, d => {
      SFX.tap(); if (d === 'x'){ closeDlg(); return; }
      if (d === 'add'){ nickDlg(() => gameStart(k, true)); return; }
      LS.set('sc:player', d.slice(2)); closeDlg(); gameStart(k, true);
    });
}
/* ---------- ゲームのはじまり ---------- */
function gameStart(k, picked){
  if (!picked){ playerPick(k); return; }
  G.kind = k; G.n = 0; G.last = ''; G.lastT = 0; G.st = 'ready'; G.target = null;
  if (k === 'find'){
    const own = CUSTOM().filter(p => !p.loose), pool = own.length ? own : CATALOG;
    let t; do { t = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && t.code === G.lastTarget);
    G.target = t; G.lastTarget = t.code; G.fromCatalog = !own.length;
  }
  drawGame(); gameCam();
  let c = 3; const cd = () => { const e = $('#gcount'); if (!e || G.st !== 'ready') return; if (c > 0){ e.textContent = c; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); SFX.tap(); c--; setTimeout(cd, 800); } else { e.textContent = 'スタート'; SFX.ok(); say('スタート'); setTimeout(() => { const x = $('#gcount'); if (x) x.remove(); }, 600); gamePlay(); } };
  say(k === 'find' ? `${G.target.name}を、探してください` : 'まもなくスタートします'); setTimeout(cd, 400);
}
function gameCam(){ if (G.kind === 'card') return; camStart('greader', SET.cam, code => gameCode(code)).catch(() => { const o = $('#gcamoff'); if (o) o.textContent = 'カメラが使えません'; }); }
function drawGame(){
  const g = GAMES[G.kind];
  let main;
  if (G.kind === 'scan') main = `<div class="gplay"><div class="gside"><div class="gbig"><b id="gn">0</b><span>こ</span></div><div class="gbar"><i id="gbar"></i></div><div class="gtime" id="gtime">15.0</div><div class="glast" id="glast">商品のバーコードを読み取ってください</div></div>
      <div class="cam ok gcam"><div id="greader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><div class="camoff" id="gcamoff"></div></div></div>`;
  else if (G.kind === 'card') main = `<div class="gplay"><div class="gside"><div class="gbig"><b id="gn">0</b><span>回</span></div><div class="gbar"><i id="gbar"></i></div><div class="gtime" id="gtime">15.0</div><div class="glast" id="glast">カードを左から右へスライドしてください<br><small>もう1台のなかよしペイ（接続番号 ${pairCode()}）でのスワイプも数えます</small></div></div>
      <div class="swtrack" id="swtrack"><div class="swslot"><span>カードをスライド →</span></div><span class="swcard" id="swcard" data-swcard>${cardSVG()}</span><div class="swend"></div></div></div>`;
  else main = `<div class="gplay"><div class="gside"><div class="gfind"><small>こちらの商品をお持ちいただき、スキャンしてください</small><i>${art(G.target)}</i><b>${esc(G.target.name)}</b>${G.fromCatalog ? '<small>（登録商品がないため、印刷した商品カードから出題しています）</small>' : ''}</div><div class="gtime big" id="gtime">0.0</div><div class="glast" id="glast"></div><button class="btn gray" data-ggive>中止する</button></div>
      <div class="cam ok gcam"><div id="greader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><div class="camoff" id="gcamoff"></div></div></div>`;
  $('#game').innerHTML = `${hdr()}<div class="ghead"><b>${g.name}</b><span>${esc(nick())}</span><button class="btn gray" data-gquit>キャンセル</button></div>${main}<div class="gcount" id="gcount"></div>`;
  show('game');
}
function gamePlay(){
  G.st = 'play'; G.t0 = performance.now(); clearInterval(G.tick);
  G.tick = setInterval(() => {
    const t = (performance.now() - G.t0) / 1000, el = $('#gtime');
    if (G.kind === 'find'){ if (el) el.textContent = t.toFixed(1); if (t >= GAMES.find.time) gameEnd(true); return; }
    const left = Math.max(0, 15 - t); if (el) el.textContent = left.toFixed(1); const b = $('#gbar'); if (b) b.style.width = (left / 15 * 100) + '%';
    if (left <= 3 && el) el.classList.add('hurry');
    if (left <= 0) gameEnd();
  }, 50);
}
/* スキャンされた（カメラ・ハンディ・なかよしペイ） */
function gameCode(code){
  if (G.st !== 'play') return;
  if (/^NK|^2[01]\d{11}$/.test(code)){ SFX.err(); return; }
  const p = findProd(code);
  if (G.kind === 'scan'){
    if (!p && !/^\d{8,14}$/.test(code)){ SFX.err(); return; }
    const key = p ? p.code : code; if (key === G.last){ SFX.err(); const l = $('#glast'); if (l) l.textContent = '別の商品を読み取ってください'; return; }
    G.last = key; G.n++; SFX.beep(); const n = $('#gn'); if (n){ n.textContent = G.n; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
    const l = $('#glast'); if (l) l.textContent = p ? p.name : code;
  } else if (G.kind === 'find'){
    if (p && (p.code === G.target.code)){ SFX.beep(); gameEnd(); }
    else { SFX.err(); const l = $('#glast'); if (l) l.textContent = `違う商品です：「${p ? p.name : code}」`; }
  }
}
function gameCard(){
  if (G.st !== 'play' || G.kind !== 'card') return false;
  G.n++; SFX.beep(); const n = $('#gn'); if (n){ n.textContent = G.n; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
  return true;
}
function gameEnd(timeout){
  if (G.st !== 'play') return; G.st = 'end'; clearInterval(G.tick); camStop();
  const k = G.kind, score = k === 'find' ? Math.round((performance.now() - G.t0) / 100) / 10 : G.n;
  if (k === 'find' && timeout){ SFX.err(); gameResult(null); return; }
  SFX.chime(); say('終了です'); G.rankAt = (k !== 'find' && score <= 0) ? -1 : rankAdd(k, score); gameResult(score);
}
function gameResult(score){
  const k = G.kind;
  const msg = score == null ? '時間切れです' : fmtScore(k, score);
  const rk = G.rankAt >= 0 && score != null ? `<p class="grk">ランキング第<b>${G.rankAt + 1}位</b>です</p>` : '<p class="grk">ランキング10位以内には入りませんでした</p>';
  dialog(`<div class="gres"><small>${GAMES[k].name}</small><h1>${msg}</h1>${score == null ? '' : rk}${rankHTML(k, 10, score == null ? -1 : G.rankAt)}</div>
    <div class="btns"><button class="btn gray" data-d="menu">ゲーム選択</button><button class="btn green" data-d="again">もう一度</button></div>`, d => { SFX.tap(); closeDlg(); d === 'again' ? gameStart(k, true) : renderGames(); });
  if (score != null && G.rankAt === 0) say('第1位です。おめでとうございます');
}
/* ---------- 画面のカードをスライド ---------- */
const SWG = {on:false, x0:0, w:0};
document.addEventListener('pointerdown', e => {
  if (curScreen !== 'game' || G.kind !== 'card') return;
  const c = e.target.closest('[data-swcard]'); if (!c) return;
  const tr = $('#swtrack').getBoundingClientRect(); SWG.on = true; SWG.x0 = e.clientX; SWG.w = tr.width - c.getBoundingClientRect().width; c.style.transition = 'none';
  try { c.setPointerCapture(e.pointerId); } catch(_){}
});
document.addEventListener('pointermove', e => {
  if (!SWG.on) return; const c = $('#swcard'); if (!c) return;
  const dx = Math.max(0, Math.min(SWG.w, e.clientX - SWG.x0)); c.style.transform = `translateX(${dx}px)`;
  if (dx >= SWG.w * .92){ SWG.on = false; if (G.st === 'play') gameCard(); else SFX.err(); c.style.transition = 'transform .12s'; c.style.transform = ''; }
});
document.addEventListener('pointerup', () => { if (!SWG.on) return; SWG.on = false; const c = $('#swcard'); if (c){ c.style.transition = 'transform .2s'; c.style.transform = ''; } });
document.addEventListener('click', e => {
  if (curScreen !== 'games' && curScreen !== 'game') return;
  const t = e.target;
  const st = t.closest('[data-gstart]'); if (st){ SFX.tap(); gameStart(st.dataset.gstart); return; }
  const ps = t.closest('[data-gpsel]'); if (ps){ SFX.tap(); LS.set('sc:player', ps.dataset.gpsel); renderGames(); return; }
  const pe = t.closest('[data-gpedit]'); if (pe){ SFX.tap(); nickDlg(null, pe.dataset.gpedit); return; }
  if (t.closest('[data-gpadd]')){ SFX.tap(); nickDlg(); return; }
  if (t.closest('[data-gmode]')){ SFX.tap(); renderMode(); return; }
  if (t.closest('[data-gquit]')){ SFX.tap(); G.st = ''; clearInterval(G.tick); renderGames(); return; }
  if (t.closest('[data-ggive]')){ SFX.tap(); G.st = ''; clearInterval(G.tick); camStop(); renderGames(); return; }
});
