/* ===================== 値引きシール・端数募金・スピードくじ・レジ休止中の札 ===================== */
/* ---------- 値引きシール（インストアコード 29 + 種類 + 値） ---------- */
const STICKERS = [['半額', 2, 50], ['3割引', 2, 30], ['2割引', 2, 20], ['100円引', 1, 100], ['50円引', 1, 50], ['30円引', 1, 30]];
const stkCode = (t, v) => { const b = '29' + t + String(v).padStart(4, '0') + '00000'; return b + janCheck(b); };
function stkParse(code){
  const m = String(code).match(/^29([12])(\d{4})00000\d$/); if (!m || janCheck(code.slice(0, 12)) !== code[12]) return null;
  const t = +m[1], v = +m[2], s = STICKERS.find(x => x[1] === t && x[2] === v);
  return {t, v, name:s ? s[0] : t === 2 ? v + '%引' : v + '円引'};
}
/* 値引きシールを商品に貼る（idx を省略すると、直前に読み取った商品） */
function stkApply(st, idx){
  let i = idx != null && idx >= 0 ? idx : -1;
  if (i < 0) for (let j = R.cart.length - 1; j >= 0; j--) if (R.cart[j].p.code === R.lastAdd && !R.cart[j].p.stk){ i = j; break; }
  const x = R.cart[i];
  if (!x) return {err:'値引きシールは、商品を読み取った直後に読み取ってください'};
  if (x.p.bill || x.p.parcel) return {err:'この商品には値引きシールをご利用いただけません'};
  if (x.p.stk) return {err:'この商品はすでに値引きされています'};
  const base = x.p.price, np = st.t === 2 ? Math.round(base * (100 - st.v) / 100) : Math.max(0, base - st.v);
  const p = Object.assign({}, x.p, {orig:x.p.orig || x.p.price, price:np, sale:(x.p.sale ? x.p.sale + '・' : '') + st.name + 'シール', stk:true});
  if (x.q > 1){ x.q--; R.cart.splice(i + 1, 0, {p, q:1}); } else x.p = p;
  return {p};
}
function selfSticker(st){
  const r = stkApply(st);
  if (r.err){ SFX.err(); toast(r.err, 3000); say(r.err); return; }
  SFX.beep(); drawRows(); say('値引きシールを、読み取りました');
  const g = $('#guide span'); if (g) g.textContent = `${r.p.name}　${st.name}シール　${yen(r.p.price)}`;
}
function posSticker(st){
  const r = stkApply(st, POS.sel);
  if (r.err) return posErr(r.err);
  SFX.beep(); POS.sel = -1; posDraw(); posMsg(`${r.p.name}　${st.name}シール　${yen(r.p.price)}`);
}
function posStickerDlg(){
  if (!R.cart.length) return posErr('値引きする商品がありません');
  dialog(`<h2>値引きシール</h2><p>${POS.sel >= 0 ? '選択した商品' : '最後に登録した商品'}に貼るシールを選択してください</p><div class="stkgrid">${STICKERS.map((s, i) => `<button data-d="${i}">${stkSVG(s, true)}</button>`).join('')}</div><div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, d => {
    if (d === 'x'){ closeDlg(); return; }
    const s = STICKERS[+d]; closeDlg(); posSticker({t:s[1], v:s[2], name:s[0]});
  });
}
function stkSVG(s, small){
  const pct = s[1] === 2, col = s[0] === '半額' ? '#e8222e' : pct ? '#ff8a00' : '#f5c400', tc = s[0] === '半額' || pct ? '#fff' : '#c4161c';
  return `<svg viewBox="0 0 120 120" class="stk ${small ? 'sm' : ''}"><circle cx="60" cy="60" r="56" fill="${col}" stroke="#fff" stroke-width="4"/><circle cx="60" cy="60" r="48" fill="none" stroke="${tc}" stroke-width="2" stroke-dasharray="4 4" opacity=".6"/><text x="60" y="${s[0].length > 3 ? 70 : 74}" text-anchor="middle" font-size="${s[0].length > 3 ? 26 : 34}" font-weight="900" fill="${tc}" font-family="sans-serif">${s[0]}</text></svg>`;
}
function stickerSheet(){
  dialog(`<h2>値引きシール</h2><p>シールのバーコードは、商品を読み取った直後に読み取ってください。画面に表示して読み取るか、紙に描き写してお使いいただけます</p>
    <div class="stksheet">${STICKERS.map(s => `<div class="stkc">${stkSVG(s)}<div class="stkbar">${eanSVG(stkCode(s[1], s[2]))}</div></div>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="b">戻る</button></div>`, () => extrasDlg());
}
/* ---------- 端数募金 ---------- */
const bokinOn = () => SET.bokin !== false;
function bokinAdd(v){ LS.set('sc:bokin', LS.get('sc:bokin', 0) + v); }
function bokinOffer(ch){
  const coins = ch % 1000; if (!bokinOn() || coins <= 0) return;
  const out = $('#out'); if (!out) return;
  out.insertAdjacentHTML('afterend', `<button class="btn orange bokinb" data-bokin="${coins}">${IC.coin ? IC.coin() : ''}おつりの小銭 ${yen(coins)} を募金する</button>`);
}
function selfBokin(btn){
  if (!R.pay || !R.pay.receipt) return;
  const coins = +btn.dataset.bokin; btn.remove();
  $$('#out [data-take]').forEach(el => { const v = +el.dataset.take; if (v && v < 1000){ el.remove(); R.pay.left--; } });
  R.pay.receipt.bokin = coins; bokinAdd(coins); SFX.coin(); say('募金へのご協力、ありがとうございます'); toast(`${yen(coins)} を募金しました。ご協力ありがとうございます`, 3000);
  if (R.pay.left <= 0){ $('#out').classList.remove('has'); finish(R.pay.receipt); }
}
function posBokin(){
  const r = POS.rec; if (!r || r.bokin || r.change == null) return;
  const coins = r.change % 1000; if (!coins) return;
  r.bokin = coins; bokinAdd(coins);
  const l = jrnl(), j = l.find(x => x.id === r.id); if (j){ j.bokin = coins; LS.set('sc:jrnl', l); }
  SFX.coin(); say('募金へのご協力、ありがとうございます'); posPanel(); posMsg(`端数募金 ${yen(coins)} をお預かりしました`);
}
/* ---------- スピードくじ ---------- */
const KUJI = {open:false};
const kujiMin = () => SET.kujiMin == null ? 500 : SET.kujiMin;
const kujiOK = r => SET.kuji !== false && r && !r.ret && r.total >= kujiMin();
function kujiDlg(rec, done){
  KUJI.open = true; let picked = false;
  const card = (i, face) => `<button class="kcard ${face ? 'open ' + face.c : ''}" data-d="${i}" ${picked ? 'disabled' : ''}>${face ? `<b>${face.t}</b><small>${face.s}</small>` : '<b>？</b><small>タッチ</small>'}</button>`;
  dialog(`<h2>スピードくじ</h2><p>${yen(kujiMin())}以上お買い上げのお客さまは、くじを1回お引きいただけます。<br>1枚お選びください</p><div class="kcards">${[0, 1, 2].map(i => card(i)).join('')}</div><p class="kres" id="kres"></p><div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, d => {
    if (d === 'x'){ closeDlg(); KUJI.open = false; if (done) done(); return; }
    if (picked) return; picked = true;
    const roll = () => { const r = Math.random(); return r < .05 ? 1 : r < .3 ? 2 : 0; };
    const faces = {1:{t:'1等', s:'当たり', c:'w1'}, 2:{t:'2等', s:'当たり', c:'w2'}, 0:{t:'はずれ', s:'', c:'lose'}};
    const me = roll(), others = [roll(), roll()];
    const box = $('.kcards'); let k = 0;
    box.innerHTML = [0, 1, 2].map(i => i === +d ? card(i, faces[me]).replace('kcard', 'kcard mine') : card(i, faces[others[k++]]).replace('kcard', 'kcard dim')).join('');
    const res = $('#kres');
    if (me === 0){ tone(392, 0, .18, 'triangle', .12); tone(330, .2, .3, 'triangle', .12); res.innerHTML = '残念、はずれです。またのご来店をお待ちしております'; say('残念、はずれです'); return; }
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .2, 'triangle', .14));
    if (me === 2 && rec.wid){ busPub('w/' + rec.wid, {t:'kuji', id:'K'}); res.innerHTML = '<b>2等 当たり！</b><br>なかよしペイに「100円引クーポン」をお送りしました'; say('おめでとうございます。2等、当たりです'); return; }
    res.innerHTML = `<b>${me}等 当たり！</b><br>景品をお渡しします。店員をお呼びしましたので、少々お待ちください`; say(`おめでとうございます。${me}等、当たりです`); setLamp('r');
  });
}
/* ---------- レジ休止中の札・「こちらのレジへどうぞ」 ---------- */
const SIGN = {invite:0};
const regClosed = () => !!LS.get('sc:closed', false);
function regSign(on){
  LS.set('sc:closed', !!on); signDraw();
  if (on){ camStop(); setLamp('off'); } else { setLamp('g'); toast('レジを再開しました'); if (curScreen === 'pos') renderPos(); else if (curScreen === 'scan') startScanCam(); }
}
function signDraw(){
  const show = regClosed() && ['start', 'scan', 'pos'].includes(curScreen); let o = $('#closedov');
  if (!show){ if (o) o.remove(); return; }
  if (o) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="closedov" class="closedov"><div class="csign"><div class="cstand"></div><div class="cboard"><small>${esc(SET.store)}　レジ ${esc(SET.regno)}</small><h1>休止中</h1><p>恐れ入りますが、<br>お隣のレジをご利用ください</p></div></div><button class="creopen" data-reopen>レジを再開する（店員用）</button></div>`);
}
function regInvite(){
  if (regClosed()) return;
  SIGN.invite = Date.now(); setLamp('g'); SFX.chime(); say('お次のお客さま、こちらのレジへどうぞ');
  toast('「こちらのレジへどうぞ」をご案内しました', 2500);
  const b = $('#pos .pbar'); if (b){ b.classList.add('invite'); setTimeout(() => b.classList.remove('invite'), 8000); }
}
function posSignDlg(){
  dialog(`<h2>レジの札</h2><div class="smenu">
    <button data-d="inv">${IC.person()}こちらのレジへどうぞ<small>お次のお客さまをご案内します</small></button>
    <button data-d="close">${IC.arrowDown()}休止中にする<small>「休止中」の札を出します</small></button></div>
    <div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, d => {
      closeDlg(); if (d === 'inv') regInvite(); else if (d === 'close') regSign(true);
    });
}
setInterval(signDraw, 600);
/* ---------- 設定（値引きシール・募金・くじ） ---------- */
function extrasDlg(){
  const draw = () => dialog(`<h2>値引きシール・募金・くじ</h2><div class="adm">
    <div class="rowa"><span class="lab">値引きシール</span><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="sheet">シールとバーコードを表示</button></div>
    <div class="rowa"><span class="lab">端数募金</span><button class="tog ${bokinOn() ? 'on' : ''}" data-d="bk">${bokinOn() ? 'オン' : 'オフ'}</button><span>募金箱の合計 <b>${yen(LS.get('sc:bokin', 0))}</b></span><button class="tog" data-d="bkreset">合計を0円にする</button></div>
    <div class="rowa"><span class="lab">スピードくじ</span><button class="tog ${SET.kuji !== false ? 'on' : ''}" data-d="kj">${SET.kuji !== false ? 'オン' : 'オフ'}</button>${[300, 500, 1000].map(v => `<button class="tog ${kujiMin() === v ? 'on' : ''}" data-d="km${v}">${yen(v)}以上</button>`).join('')}</div>
    <small style="font-weight:700;color:#5d6b7a">スピードくじ：1等 5%（景品）・2等 25%（なかよしペイのお客さまには100円引クーポン、それ以外は景品）</small>
    </div><div class="btns"><button class="btn gray" data-d="back">設定に戻る</button></div>`, async d => {
      SFX.tap();
      if (d === 'back'){ openAdmin(); return; }
      if (d === 'sheet'){ stickerSheet(); return; }
      if (d === 'bk') SET.bokin = !bokinOn();
      else if (d === 'kj') SET.kuji = SET.kuji === false;
      else if (d.startsWith('km')) SET.kujiMin = +d.slice(2);
      else if (d === 'bkreset'){ if (await ask('募金箱の合計を0円にしますか？', '0円にする', 'やめる')) LS.set('sc:bokin', 0); }
      saveSet(); draw();
    });
  draw();
}
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-reopen]')){ if (await ask('レジを再開しますか？', '再開する', 'やめる')) regSign(false); return; }
  if (curScreen === 'pay'){ const b = t.closest('[data-bokin]'); if (b){ selfBokin(b); return; } }
  if (curScreen === 'pos'){
    if (t.closest('[data-pbokin]')){ posBokin(); return; }
    if (t.closest('[data-pkuji]')){ SFX.tap(); const b = t.closest('[data-pkuji]'); b.remove(); kujiDlg(POS.rec); return; }
    if (t.closest('[data-psign]')){ SFX.tap(); posSignDlg(); return; }
    if (t.closest('[data-pstk]')){ SFX.tap(); if (POS.phase === 'reg') posStickerDlg(); return; }
  }
  if (curScreen === 'done' && t.closest('[data-kuji]')){ SFX.tap(); const b = t.closest('[data-kuji]'); b.remove(); kujiDlg(LAST_REC); }
});
