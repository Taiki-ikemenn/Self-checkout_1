/* ===================== ミニゲーム ===================== */
const GAMES = {
  scan:{name:'スキャン競争', desc:'15秒で 何こ スキャンできるかな？（同じ商品を つづけて 読んでも 数えないよ）', unit:'こ', better:'high', time:15},
  card:{name:'カードスライド競争', desc:'15秒で 何回 カードを スライドできるかな？ もう1台の なかよしペイで スワイプしても OK', unit:'回', better:'high', time:15},
  find:{name:'商品さがし', desc:'出てきた 商品を さがして もってきて、スキャン！ 何秒で できるかな？', unit:'秒', better:'low', time:180}
};
const G = {kind:'', st:'', n:0, t0:0, tick:0, target:null, last:'', lastT:0, rankAt:-1};
const nick = () => LS.get('sc:nick', '');
const rankOf = k => LS.get('sc:rank:' + k, []);
const fmtScore = (k, v) => k === 'find' ? v.toFixed(1) + '秒' : v + GAMES[k].unit;
function rankAdd(k, score){
  const l = rankOf(k), e = {name:nick() || 'ななし', score, at:Date.now()}; l.push(e);
  l.sort((a, b) => GAMES[k].better === 'high' ? b.score - a.score || a.at - b.at : a.score - b.score || a.at - b.at);
  const top = l.slice(0, 10); LS.set('sc:rank:' + k, top); return top.indexOf(e);
}
function rankHTML(k, max, hi){
  const l = rankOf(k).slice(0, max);
  return l.length ? `<ol class="grank">${l.map((e, i) => `<li class="${i === hi ? 'me' : ''}"><span class="no">${i + 1}</span><b>${esc(e.name)}</b><em>${fmtScore(k, e.score)}</em></li>`).join('')}</ol>` : '<p class="gnone">まだ だれも あそんでいません</p>';
}
function renderGames(){
  camStop(); clearInterval(G.tick); G.st = '';
  $('#games').innerHTML = `${hdr()}<div class="gmenu"><div class="gtop"><h1>ミニゲーム</h1><div class="gnick">ニックネーム <b>${esc(nick() || 'まだ ありません')}</b><button class="tog" data-gnick>${nick() ? 'かえる' : '決める'}</button></div><button class="btn gray" data-gmode>モードを えらぶ</button></div>
    <div class="gcards">${Object.entries(GAMES).map(([k, g]) => `<div class="gcard g-${k}"><h2>${g.name}</h2><p>${g.desc}</p><button class="btn green" data-gstart="${k}">あそぶ</button><h3>ランキング</h3>${rankHTML(k, 5)}</div>`).join('')}</div></div>`;
  show('games');
}
function nickDlg(then){
  dialog(`<h2>ニックネームを 入れてね</h2><p>この ${'端末'}に 保存されます。ランキングに 出るよ。</p><input id="gnk" maxlength="10" value="${esc(nick())}" placeholder="れい：たろう" style="font-size:24px;width:100%;text-align:center">
    <div class="btns"><button class="btn gray" data-d="x">やめる</button><button class="btn green" data-d="ok">決める</button></div>`, d => {
      if (d === 'x'){ closeDlg(); return; }
      const v = ($('#gnk').value || '').trim().slice(0, 10); if (!v){ SFX.err(); toast('ニックネームを 入れてね'); return; }
      LS.set('sc:nick', v); SFX.ok(); closeDlg(); then ? then() : renderGames();
    });
  setTimeout(() => { const i = $('#gnk'); if (i) i.focus(); }, 50);
}
/* ---------- ゲームの はじまり ---------- */
function gameStart(k){
  if (!nick()){ nickDlg(() => gameStart(k)); return; }
  G.kind = k; G.n = 0; G.last = ''; G.lastT = 0; G.st = 'ready'; G.target = null;
  if (k === 'find'){
    const own = CUSTOM().filter(p => !p.loose), pool = own.length ? own : CATALOG;
    let t; do { t = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && t.code === G.lastTarget);
    G.target = t; G.lastTarget = t.code; G.fromCatalog = !own.length;
  }
  drawGame(); gameCam();
  let c = 3; const cd = () => { const e = $('#gcount'); if (!e || G.st !== 'ready') return; if (c > 0){ e.textContent = c; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); SFX.tap(); c--; setTimeout(cd, 800); } else { e.textContent = 'スタート！'; SFX.ok(); say('スタート'); setTimeout(() => { const x = $('#gcount'); if (x) x.remove(); }, 600); gamePlay(); } };
  say(k === 'find' ? `${G.target.name}を、さがしてね` : 'よーい'); setTimeout(cd, 400);
}
function gameCam(){ if (G.kind === 'card') return; camStart('greader', SET.cam, code => gameCode(code)).catch(() => { const o = $('#gcamoff'); if (o) o.textContent = 'カメラが 使えません'; }); }
function drawGame(){
  const g = GAMES[G.kind];
  let main;
  if (G.kind === 'scan') main = `<div class="gplay"><div class="gside"><div class="gbig"><b id="gn">0</b><span>こ</span></div><div class="gbar"><i id="gbar"></i></div><div class="gtime" id="gtime">15.0</div><div class="glast" id="glast">商品の バーコードを どんどん 読もう！</div></div>
      <div class="cam ok gcam"><div id="greader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><div class="camoff" id="gcamoff"></div></div></div>`;
  else if (G.kind === 'card') main = `<div class="gplay"><div class="gside"><div class="gbig"><b id="gn">0</b><span>回</span></div><div class="gbar"><i id="gbar"></i></div><div class="gtime" id="gtime">15.0</div><div class="glast" id="glast">カードを 左から 右へ スライド！<br><small>もう1台の なかよしペイ（つなぐ番号 ${pairCode()}）で スワイプしても 数えるよ</small></div></div>
      <div class="swtrack" id="swtrack"><div class="swslot"><span>カードを スライド →</span></div><span class="swcard" id="swcard" data-swcard>${cardSVG()}</span><div class="swend"></div></div></div>`;
  else main = `<div class="gplay"><div class="gside"><div class="gfind"><small>この 商品を もってきて スキャン！</small><i>${art(G.target)}</i><b>${esc(G.target.name)}</b>${G.fromCatalog ? '<small>（登録した 商品が ないので、印刷した 商品カードから さがしてね）</small>' : ''}</div><div class="gtime big" id="gtime">0.0</div><div class="glast" id="glast"></div><button class="btn gray" data-ggive>あきらめる</button></div>
      <div class="cam ok gcam"><div id="greader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><div class="camoff" id="gcamoff"></div></div></div>`;
  $('#game').innerHTML = `${hdr()}<div class="ghead"><b>${g.name}</b><span>${esc(nick())}</span><button class="btn gray" data-gquit>やめる</button></div>${main}<div class="gcount" id="gcount"></div>`;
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
    const key = p ? p.code : code; if (key === G.last){ SFX.err(); const l = $('#glast'); if (l) l.textContent = 'ちがう 商品を 読もう！'; return; }
    G.last = key; G.n++; SFX.beep(); const n = $('#gn'); if (n){ n.textContent = G.n; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
    const l = $('#glast'); if (l) l.textContent = p ? p.name : code;
  } else if (G.kind === 'find'){
    if (p && (p.code === G.target.code)){ SFX.beep(); gameEnd(); }
    else { SFX.err(); const l = $('#glast'); if (l) l.textContent = `ちがうよ！ それは「${p ? p.name : code}」`; }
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
  SFX.chime(); say('おしまい！'); G.rankAt = (k !== 'find' && score <= 0) ? -1 : rankAdd(k, score); gameResult(score);
}
function gameResult(score){
  const k = G.kind;
  const msg = score == null ? '時間 切れ…' : fmtScore(k, score);
  const rk = G.rankAt >= 0 && score != null ? `<p class="grk">ランキング <b>${G.rankAt + 1}位</b>！</p>` : '<p class="grk">ランキング 10位までに 入れなかった…</p>';
  dialog(`<div class="gres"><small>${GAMES[k].name}</small><h1>${msg}</h1>${score == null ? '' : rk}${rankHTML(k, 10, score == null ? -1 : G.rankAt)}</div>
    <div class="btns"><button class="btn gray" data-d="menu">ゲームを えらぶ</button><button class="btn green" data-d="again">もう一度</button></div>`, d => { SFX.tap(); closeDlg(); d === 'again' ? gameStart(k) : renderGames(); });
  if (score != null && G.rankAt === 0) say('いちばん！ すごい！');
}
/* ---------- 画面の カードを スライド ---------- */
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
  if (t.closest('[data-gnick]')){ SFX.tap(); nickDlg(); return; }
  if (t.closest('[data-gmode]')){ SFX.tap(); renderMode(); return; }
  if (t.closest('[data-gquit]')){ SFX.tap(); G.st = ''; clearInterval(G.tick); renderGames(); return; }
  if (t.closest('[data-ggive]')){ SFX.tap(); G.st = ''; clearInterval(G.tick); camStop(); renderGames(); return; }
});
