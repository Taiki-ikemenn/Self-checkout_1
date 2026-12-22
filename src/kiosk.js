/* ===================== セミセルフ精算機 ===================== */
/* 有人レジで店員がスキャン →「精算機」で送る → この精算機でお客さまがお支払い → 記録を有人レジへ返す */
const KIOSK = {on:false, code:'', q:[], cur:null, st:''};
function startKiosk(code){
  KIOSK.on = true; document.body.classList.add('kiosk');
  KIOSK.code = code || LS.get('sc:kscode', '');
  if (!/^\d{4}$/.test(KIOSK.code)){ kioskPair(); return; }
  LS.set('sc:kscode', KIOSK.code);
  Object.keys(BUS.subs).filter(t => t.startsWith('kiosk/')).forEach(busUnsub);
  busSub('kiosk/' + KIOSK.code, (m, reply) => {
    if (m.t !== 'kq' || !m.tx || !Array.isArray(m.tx.items)) return;
    if (!KIOSK.q.some(x => x.no === m.tx.no) && !(KIOSK.cur && KIOSK.cur.no === m.tx.no)) KIOSK.q.push(m.tx);
    reply({ok:true}); SFX.chime();
    if (curScreen === 'kiosk') renderKiosk();
  });
  KIOSK.st = 'checking'; renderKiosk(); kioskCheck();
}
/* 接続先の有人レジを入力する画面 */
function kioskPair(err){
  camStop();
  $('#kiosk').innerHTML = `<div class="dtop"><span>精算機の接続先</span><button class="hbtn" data-kmode>モード選択</button></div>
    <div class="pairbox"><h2>有人レジの接続番号を入力してください</h2>
    <p>精算機は「有人レジ」とつないで使います。有人レジの画面の右上に表示されている<b>「接続番号」（4桁）</b>を入力してください。</p>
    <div class="kpairhelp"><span class="kph1">有人レジの画面</span><span class="kph2">接続番号 <b>1234</b></span><small>↑ この数字です（セルフレジの番号ではありません）</small></div>
    <div class="pair"><input id="rcode" inputmode="numeric" maxlength="4" value="${esc(KIOSK.code || '')}" placeholder="1234"><button class="btn green" data-rconnect>接続</button></div>
    <div class="st" id="rst" style="color:${err ? '#d93025' : 'inherit'}">${err ? esc(err) : ''}</div></div>`;
  show('kiosk');
}
/* つないだ先が 有人レジか 確かめる */
async function kioskCheck(){
  await busReady(6000);
  const r = await busReq('reg/' + KIOSK.code, {t:'hello'}, 5000);
  if (!KIOSK.on) return;
  KIOSK.st = !r ? 'notfound' : r.mode === 'pos' ? 'ok' : 'notpos'; KIOSK.peer = r;
  if (curScreen === 'kiosk' && !KIOSK.cur) renderKiosk();
}
function stopKiosk(){ KIOSK.on = false; document.body.classList.remove('kiosk'); }
function renderKiosk(){
  camStop(); R.pay = null;
  if (KIOSK.cur){ KIOSK.q.unshift(KIOSK.cur); KIOSK.cur = null; }
  const q = KIOSK.q;
  $('#kiosk').innerHTML = `${hdr()}<div class="kbody">${q.length ? `<h1>お会計番号を選択してください</h1><p>店員からお伝えした番号を押して、お支払いください</p>
      <div class="kq">${q.map((t, i) => `<button data-kq="${i}"><small>お会計番号</small><b>${String(t.no).padStart(3, '0')}</b><span class="yen">${yen(t.total)}</span></button>`).join('')}</div>`
    : `<div class="kwait">${IC.cash()}<h1>精算機</h1><p>店員が商品を読み取ったあと、こちらでお支払いください</p></div>`}
    <div class="kconn ${KIOSK.st}"><span>${netDot()}接続先：有人レジ（接続番号 <b>${KIOSK.code}</b>）</span><em>${{checking:'接続を確認しています…', ok:`接続しました${KIOSK.peer ? '（' + esc(KIOSK.peer.store) + ' レジ ' + esc(KIOSK.peer.regno) + '）' : ''}`, notfound:'有人レジが見つかりません。有人レジの画面を開いて、接続番号をご確認ください', notpos:'この番号はセルフレジです。有人レジの接続番号を入力してください'}[KIOSK.st] || ''}</em><button class="btn gray" data-kchange>接続先を変更</button></div></div>`;
  show('kiosk'); const b = $('#kiosk .regno'); if (b) b.textContent = '精算機';
}
function kioskStart(i){
  const t = KIOSK.q.splice(i, 1)[0]; if (!t) return;
  KIOSK.cur = t;
  R.cart = t.items.map(x => ({p:x.p, q:x.q})); R.bag = null; R.coupons = t.coupons || []; R.walletId = t.walletId || ''; R.goWid = ''; R.codeHook = null; R.ageOK = true; R.dealsFixed = t.deals || [];
  SFX.tap(); say(`お会計は、${total()}円です。お支払い方法を、選択してください`); renderMethod();
}
/* お支払いが終わったら（finish から呼ぶ） */
function kioskDone(rec){
  if (!KIOSK.on || !KIOSK.cur) return;
  busPub('reg/' + KIOSK.code, {t:'kioskDone', no:KIOSK.cur.no, rec}); KIOSK.cur = null;
}
document.addEventListener('click', e => {
  if (curScreen !== 'kiosk') return;
  const k = e.target.closest('[data-kq]'); if (k){ kioskStart(+k.dataset.kq); return; }
  if (e.target.closest('[data-kmode]')){ SFX.tap(); stopKiosk(); renderMode(); return; }
  if (e.target.closest('[data-kchange]')){ SFX.tap(); kioskPair(); return; }
  if (e.target.closest('[data-rconnect]')){ const c = ($('#rcode').value || '').trim(); if (!/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の番号を入力してください'); return; } SFX.ok(); LS.set('sc:kscode', c); KIOSK.q = []; startKiosk(c); }
});
/* ---------- 有人レジ側：精算機へ送る ---------- */
async function posToKiosk(){
  if (!R.cart.length || POS.busy) return;
  const no = (LS.get('sc:kno', 0) % 999) + 1; LS.set('sc:kno', no);
  const tx = {no, total:total(), clerk:POS.clerk, items:R.cart.map(x => ({p:Object.assign({}, x.p, {img:x.p.img && x.p.img.length < 40000 ? x.p.img : ''}), q:x.q})), coupons:R.coupons, deals:dealCalc(), walletId:R.walletId};
  POS.busy = true; posMsg('精算機に送信しています…');
  await busReady(5000);
  const r = await busReq('kiosk/' + pairCode(), {t:'kq', tx}, 5000);
  POS.busy = false;
  if (!r){ posErr('精算機が接続されていません。精算機で「接続番号 ' + pairCode() + '」を入力してください'); return; }
  const pend = LS.get('sc:kpend', []); pend.push({no, total:tx.total, at:Date.now()}); LS.set('sc:kpend', pend.slice(-30));
  SFX.ok(); say(`お会計番号、${no}番で、精算機でお支払いください`);
  dialog(`<div class="ktick"><small>お会計番号</small><b>${String(no).padStart(3, '0')}</b><span>精算機で番号を押してお支払いください</span><em class="yen">${yen(tx.total)}</em></div><div class="btns"><button class="btn green" data-d="ok">次のお客さま</button></div>`, () => { closeDlg(); posReset(); renderPos(); posMsg(`お会計番号 ${no} を精算機に送信しました`); });
}
/* 精算機から「お支払い完了」 */
function posKioskDone(m){
  const r = m.rec; if (!r || !Array.isArray(r.items)) return;
  const l = jrnl(); if (!l.some(x => x.id === r.id)){ jrnlAdd(Object.assign({}, r, {staffed:true, kiosk:true})); stockSold(r); }
  LS.set('sc:kpend', LS.get('sc:kpend', []).filter(x => x.no !== m.no));
  SFX.chime(); toast(`お会計番号 ${String(m.no).padStart(3, '0')}：精算機でお支払いが完了しました（${r.kind}）`, 4000);
}
