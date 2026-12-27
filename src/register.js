/* ===================== レジ ===================== */
const CUSTOM = () => LS.get('sc:prods', []);
const findProd = code => CATALOG.find(p => p.code === code) || CUSTOM().find(p => p.code === code || (p.codes || []).includes(code)) || LOOSE_ALL.find(p => p.code === code);
/* 本の 2段目のバーコード（192…）から税込みの値段 */
const bookPrice = codes => { for (const c of codes){ const m = String(c).match(/^19[12]\d{4}(\d{5})\d$/); if (m && +m[1]) return Math.floor(+m[1] * 1.1); } return 0; };
const isBookCode = c => /^97[89]\d{10}$|^19[12]\d{10}$/.test(c);
const R = {cart:[], bag:null, pay:null, lastAdd:'', busyScan:false, coupons:[], walletId:'', pointWid:'', codeHook:null};
const STEPS = ['商品スキャン', 'お支払い方法', 'お支払い', '完了'];
const total = () => Math.max(0, R.cart.reduce((s, x) => s + x.p.price * x.q, 0) + (R.bag ? R.bag.price : 0) - couponOff() - dealOff() - giftOff());
const count = () => R.cart.reduce((s, x) => s + x.q, 0);
function hdr(){
  return `<header class="hdr"><div class="logo" data-logo><i>${IC.logo()}</i>${esc(SET.store)}</div><span class="regno">セルフレジ ${esc(SET.regno)}</span><span class="sp"></span><span class="netinfo" title="もう1台と接続番号">${netDot()}接続番号 <b>${pairCode()}</b></span><span class="lamp ${LAMP}" title="呼び出しランプ"><i></i></span><span class="clock">${clockText()}</span><button class="hbtn call" data-call>${IC.bell()}店員を呼ぶ</button></header>`;
}
const CHK = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function stepsHTML(n){ return `<div class="steps">${STEPS.map((s, i) => `<div class="${i === n ? 'on' : i < n ? 'fin' : ''}"><b>${i < n ? CHK : i + 1}</b>${s}</div>`).join('')}</div>`; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
/* ---------- はじめの画面 ---------- */
function renderStart(){
  if (KIOSK.on) return renderKiosk();
  camStop(); R.cart = []; R.bag = null; R.pay = null; R.coupons = []; R.gifts = []; R.walletId = ''; R.codeHook = null; R.goWid = ''; R.ageOK = false; R.dealsFixed = null;
  if (LAMP === 'y') setLamp('g');
  $('#start').innerHTML = `${hdr()}<div class="main"><div class="sign" id="sign">${signSlides().map((h, i) => `<div class="slide ${i ? '' : 'on'}">${h}</div>`).join('')}<div class="dots">${signSlides().map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></div>
    <button class="startbtn" data-go="scan">${IC.cart()}お会計を開始<small>画面にタッチしてください</small></button><button class="btn gray rsvbtn" data-go="resv">${IC.phone()}ご予約商品のお受け取り</button><button class="btn gray rsvbtn" data-go="toes">${IC.cart()}テーブルのお会計</button></div>`;
  show('start'); signStart();
}
/* ---------- 待ち受け広告・セール ---------- */
const DAYKEY = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };
function rng(seed){ let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const SALE_KINDS = [['半額', p => Math.round(p / 2)], ['20%引', p => Math.round(p * .8)], ['30円引', p => Math.max(1, p - 30)], ['10%引', p => Math.round(p * .9)]];
let SALE_CACHE = null;
function sales(){
  const ov = LS.get('sc:saleset', null);
  if (ov){ const m = {}, all = CATALOG.concat(CUSTOM()); Object.entries(ov).forEach(([code, k]) => { const p = all.find(x => x.code === code), s = SALE_KINDS[k]; if (p && s) m[code] = {label:s[0], price:s[1](p.price)}; }); return m; }
  const k = DAYKEY(); if (SALE_CACHE && SALE_CACHE.k === k) return SALE_CACHE.m;
  const r = rng(k * 7 + 13), pool = CATALOG.slice(), m = {};
  for (let i = 0; i < 4 && pool.length; i++){ const p = pool.splice(Math.floor(r() * pool.length), 1)[0], s = SALE_KINDS[i % SALE_KINDS.length]; m[p.code] = {label:s[0], price:s[1](p.price)}; }
  SALE_CACHE = {k, m}; return m;
}
function withSale(p){ const s = sales()[p.code]; return s && !p.orig ? Object.assign({}, p, {orig:p.price, price:s.price, sale:s.label}) : p; }
function signSlides(){
  const sm = sales(), sp = CATALOG.concat(CUSTOM()).filter(p => sm[p.code]), r = rng(DAYKEY() + 99), rec = CATALOG[Math.floor(r() * CATALOG.length)];
  return [
    `<div class="welcome"><h1>いらっしゃいませ</h1><p>セルフレジをご利用いただきありがとうございます</p>
      <div class="notes"><div>${IC.scan()}商品のバーコードをスキャナーにかざしてください</div><div>${IC.qr()}クーポンは商品のスキャン中にかざしてください</div><div>${IC.person()}ご不明な点は「店員を呼ぶ」を押してください</div></div></div>`,
    `<div class="ad sale"><div class="adh"><b>本日の特売</b><span>${new Date().getMonth() + 1}月${new Date().getDate()}日限り</span></div><div class="sgrid">${sp.length ? '' : '<p style="grid-column:1/-1;text-align:center;font-weight:800">本日の特売はありません</p>'}${sp.map(p => `<div><i>${art(p)}</i><em>${sm[p.code].label}</em><b>${esc(p.name)}</b><span><s>${yen(p.price)}</s> → <strong>${yen(sm[p.code].price)}</strong></span></div>`).join('')}</div></div>`,
    `<div class="ad rec"><div class="adh"><b>今週のおすすめ</b><span>${esc(SET.store)} イチオシ</span></div><div class="recb"><i>${art(rec)}</i><div><b>${esc(rec.name)}</b><strong>${yen(rec.price)}</strong><small>税込</small></div></div></div>`,
    `<div class="ad point"><div class="adh"><b>なかよしGO</b><span>${esc(SET.store)}</span></div><div class="big1">お買い物中にスキャン</div><p>${IC.phone()}なかよしペイの「なかよしGO」なら、レジではQRコードをかざすだけです</p></div>`
  ];
}
let SIGN_T = null;
function signStart(){
  clearInterval(SIGN_T); let i = 0;
  SIGN_T = setInterval(() => {
    const s = $('#sign'); if (curScreen !== 'start' || !s){ clearInterval(SIGN_T); return; }
    const sl = s.querySelectorAll('.slide'), dt = s.querySelectorAll('.dots i'); i = (i + 1) % sl.length;
    sl.forEach((e, j) => e.classList.toggle('on', j === i)); dt.forEach((e, j) => e.classList.toggle('on', j === i));
  }, 6000);
}
/* ---------- 呼び出しランプ・店員モード ---------- */
let LAMP = 'g';
function setLamp(s){ LAMP = s; $$('.lamp').forEach(e => e.className = 'lamp ' + s); }
/* ---------- スキャン ---------- */
function renderScan(){
  $('#scan').innerHTML = `${hdr()}${stepsHTML(0)}<div class="body">
    <div class="listp"><div class="listh"><span></span><span>商品名</span><span>単価</span><span>数量</span><span>金額</span></div><div class="rows" id="rows"></div></div>
    <div class="sidep"><div class="guide" id="guide">${IC.scan()}<span>商品のバーコードをスキャナーにかざしてください<small>20〜30cm離して、ゆっくりかざしてください</small></span></div>
      <div class="cam" id="camw"><div id="reader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><button class="cantread" data-go="pick">読み取れない場合はこちら</button><div class="camoff" id="camoff"><span>カメラを準備しています…</span></div></div>
      <div class="totalbox"><div class="r"><span>点数</span><b class="yen" id="cnt">0点</b></div><div class="big"><span>合計（税込）</span><b class="yen" id="tot">¥0</b></div></div>
      <div class="sideb"><button class="btn orange" data-go="loose">バーコードのない商品<small>野菜・果物<br>パンなど</small></button><button class="btn tbcb" data-go="tbc">タバコ<small>番号で選択</small></button><button class="btn gray" data-go="cancel">お会計を中止</button>
        <button class="btn green full" data-go="checkout" id="ckbtn">お会計へ進む</button></div></div></div>`;
  show('scan'); drawRows(); startScanCam();
  say('商品のバーコードを、スキャナーにかざしてください');
}
async function startScanCam(){
  const off = $('#camoff'), w = $('#camw');
  if (handyOn()){ camStop(); if (w){ w.classList.remove('ok'); w.classList.add('handy'); const l = w.querySelector('.camlabel'); if (l) l.textContent = 'ハンディスキャナー接続中'; } if (off) off.innerHTML = `${IC.handy()}<span>ハンディスキャナーで読み取ってください</span><small>ハンディスキャナーが接続されているため、画面のカメラは使用しません</small>`; return; }
  if (w){ w.classList.remove('handy'); const l = w.querySelector('.camlabel'); if (l) l.textContent = 'スキャナー'; } if (off) off.innerHTML = '';
  try { await camStart('reader', SET.cam, code => onScan(code)); if (w) w.classList.add('ok'); }
  catch(e){ if (off) off.innerHTML = `<span>カメラが使えません</span><small>「設定」でカメラを許可してください</small><button data-go="camretry">もう一度</button>`; }
}
const cpRows = () => couponCalc().map((x, i) => `<div class="row cpn"><i>${IC.qr()}</i><span class="nm">クーポン ${esc(x.d.name)}${x.why ? `<small>${esc(x.why)}</small>` : ''}</span><span></span><span class="qty"><button data-cpdel="${i}" style="width:auto;padding:0 10px">取消</button></span><span class="am yen">-${yen(x.off)}</span></div>`).join('');
function drawRows(){
  const rows = $('#rows'); if (!rows) return;
  rows.innerHTML = R.cart.length ? R.cart.map((x, i) => `<div class="row ${x.p.code === R.lastAdd ? 'new' : ''}"><i>${art(x.p)}</i><span class="nm">${esc(x.p.name)}${x.p.sale ? `<em class="saletag">${esc(x.p.sale)}</em>` : ''}${x.p.loose ? '<small>バーコードのない商品</small>' : ''}</span><span class="pr yen">${x.p.orig ? `<s>${yen(x.p.orig)}</s>` : ''}${yen(x.p.price)}</span><span class="qty"><button data-q="-${i}">−</button><b>${x.q}</b><button data-q="+${i}">＋</button></span><span class="am yen">${yen(x.p.price * x.q)}</span></div>`).join('') + dealRows() + cpRows() + giftRows()
    : `<div class="empty">${IC.scan()}<span>まだ商品がありません<br>バーコードをスキャンしてください</span></div>`;
  const n = $('#cnt'), t = $('#tot'), b = $('#ckbtn'); if (n) n.textContent = count() + '点'; if (t) t.textContent = yen(total()); if (b) b.disabled = !R.cart.length;
  if (R.lastAdd){ const r = rows.querySelector('.row.new'); if (r) r.scrollIntoView({block:'nearest'}); }
}
function addProd(p, q){
  p = withSale(p);
  const x = R.cart.find(x => x.p.code === p.code && !x.p.stk); if (x) x.q += q || 1; else R.cart.push({p, q:q || 1});
  R.lastAdd = p.code; drawRows(); SFX.beep();
  const g = $('#guide span'); if (g) g.textContent = `${p.name}　${yen(p.price)}${p.sale ? '（' + p.sale + '）' : ''}`;
}
/* 読んだバーコード */
function onScan(code){
  if (code === 'NKSTAFF'){ SFX.beep(); staffMenu(); return; }
  if (R.codeHook){ R.codeHook(code); return; }
  if (regClosed()) return;
  if (curScreen === 'start'){ renderScan(); }
  if (curScreen === 'pay' && R.pay && R.pay.onCode){ R.pay.onCode(code); return; }
  if (curScreen !== 'scan') return;
  if ($('#ov').classList.contains('on')) return;
  const cp = code.match(/^NKCPN:([A-Z]):(\d{10})$/); if (cp){ applyCoupon(cp[1], cp[2]); return; }
  const gm = code.match(/^NKGO:(\d{10}):(.+)$/); if (gm){ goImport(gm[1], gm[2]); return; }
  const rv = code.match(/^NKRSV:(R\d{3}):(\w+)$/); if (rv){ selfResvApply(rv[1], rv[2]); return; }
  const tc = code.match(/^NKTOES:(\d{6})$/); if (tc){ selfToesCode(tc[1]); return; }
  const gc = code.match(/^NKGC:(\d{8})$/); if (gc){ const er = giftApply(gc[1]); if (er){ SFX.err(); toast(er, 3000); say(er); } else { SFX.ok(); drawRows(); say('商品券を、読み取りました'); } return; }
  if (/^NKBILL:/.test(code)){ SFX.err(); say('公共料金は、有人レジでお支払いください'); toast('公共料金は有人レジでお支払いください', 3000); return; }
  if (/^NKPAY:|^NKCARD:|^20\d{11}$/.test(code)){ SFX.err(); toast('お支払いの画面で読み取ってください'); return; }
  const st = stkParse(code); if (st){ selfSticker(st); return; }
  const p = findProd(code);
  if (p){ addProd(p); if (p.age && !R.ageOK) setTimeout(selfAgeAsk, 300); return; }
  SFX.err(); setLamp('y'); say('この商品は、登録されていません');
  dialog(`<h2>登録されていない商品です</h2><p>バーコード：<b>${esc(code)}</b></p><p>この商品をレジに登録して追加できます。</p>
    <div class="btns"><button class="btn gray" data-d="x">キャンセル</button>${CUSTOM().length ? '<button class="btn orange" data-d="link">登録した商品にバーコードを追加</button>' : ''}<button class="btn blue" data-d="reg">新しく登録して追加</button></div>`, d => {
      if (d === 'x') closeDlg(); else if (d === 'link') linkCodeDlg(code); else regProdDlg(code, p2 => { closeDlg(); addProd(p2); }); });
}
function linkCodeDlg(code){
  dialog(`<h2>どの商品に追加しますか？</h2><p>バーコード <b>${esc(code)}</b> を、登録した商品に追加します（書籍の2段目のバーコードなど）</p><div class="slist">${CUSTOM().map((p, i) => `<button data-d="p${i}"><i>${art(p)}</i><span>${esc(p.name)}</span><b>${yen(p.price)}</b></button>`).join('')}</div><div class="btns"><button class="btn gray" data-d="x">キャンセル</button></div>`, d => {
    if (d === 'x'){ closeDlg(); return; }
    const l = CUSTOM(), p = l[+d.slice(1)]; if (!p) return;
    p.codes = [...new Set((p.codes || []).concat(code))]; LS.set('sc:prods', l); SFX.ok(); toast(`「${p.name}」にバーコードを追加しました`); closeDlg(); addProd(p);
  });
}
/* ---------- バーコードのない商品 ---------- */
let looseCat = 0;
function looseDlg(){
  const draw = () => dialog(`<h2>バーコードのない商品</h2><div class="cats">${LOOSE.map(([c], i) => `<button class="${i === looseCat ? 'on' : ''}" data-d="c${i}">${c}</button>`).join('')}</div>
    <div class="pgrid">${LOOSE[looseCat][1].map(p => `<button data-d="p${p.code}"><i>${art(p)}</i>${esc(p.name)}<small class="yen">${yen(p.price)}</small></button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">戻る</button></div>`, d => {
      SFX.tap();
      if (d === 'x') return closeDlg();
      if (d[0] === 'c'){ looseCat = +d.slice(1); draw(); return; }
      if (d[0] === 'p') qtyDlg(LOOSE_ALL.find(p => 'p' + p.code === d));
    });
  draw(); say('商品を選んでください');
}
let pickPage = 0;
function pickDlg(){
  const all = CATALOG.concat(CUSTOM().filter(p => !p.loose)), per = 12, pages = Math.max(1, Math.ceil(all.length / per));
  pickPage = Math.min(pickPage, pages - 1);
  const draw = () => dialog(`<h2>商品を選択<small style="font-size:16px;color:#5d6b7a;margin-left:10px">バーコードが読み取れない場合</small></h2>
    <div class="pgrid">${all.slice(pickPage * per, pickPage * per + per).map(p => `<button data-d="p${esc(p.code)}"><i>${art(p)}</i>${esc(p.name)}<small class="yen">${yen(p.price)}</small></button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">戻る</button><button class="btn blue" data-d="prev" ${pickPage ? '' : 'disabled'}>前へ</button><b style="align-self:center;font-size:18px">${pickPage + 1} / ${pages}</b><button class="btn blue" data-d="next" ${pickPage < pages - 1 ? '' : 'disabled'}>次へ</button></div>`, d => {
      if (d === 'x'){ SFX.tap(); return closeDlg(); }
      if (d === 'prev' || d === 'next'){ SFX.tap(); pickPage += d === 'next' ? 1 : -1; draw(); return; }
      if (d[0] === 'p'){ const p = all.find(x => 'p' + x.code === d); closeDlg(); if (p) onScan(p.code); }
    });
  draw(); say('商品を選んでください');
}
function qtyDlg(p){
  let q = 1;
  const draw = () => dialog(`<div class="prodhead"><i>${art(p)}</i><div><b>${esc(p.name)}</b><small class="yen">${yen(p.price)}</small></div></div><p>数量を選択してください</p>
    <div class="qtyp"><button data-d="-">−</button><b>${q}</b><button data-d="+">＋</button></div>
    <div class="btns"><button class="btn gray" data-d="x">戻る</button><button class="btn green" data-d="ok">追加する（${yen(p.price * q)}）</button></div>`, d => {
      SFX.tap();
      if (d === '-') { q = Math.max(1, q - 1); draw(); } else if (d === '+'){ q = Math.min(20, q + 1); draw(); }
      else if (d === 'x') looseDlg(); else if (d === 'ok'){ closeDlg(); addProd(p, q); }
    });
  draw();
}
/* ---------- お会計の前のしつもん ---------- */
function checkout(){
  if (!R.cart.length) return;
  if (ageWait()){ selfAgeAsk(); return; }
  camStop(); R.bag = null; renderMethod();
}
/* ---------- お支払い方法 ---------- */
function renderMethod(){
  camStop(); R.pay = null;
  $('#method').innerHTML = `${hdr()}${stepsHTML(1)}<div class="methods">
    <button class="method" data-m="cash">${IC.cash()}現金<small>お札・小銭を入れてください</small></button>
    <button class="method" data-m="card">${IC.card()}クレジットカード<small>カードを差し込んでください</small></button>
    <button class="method" data-m="ic"><span class="micic">${icCardSVG()}</span>電子マネー<small>なかよしICをタッチしてください</small></button>
    <button class="method" data-m="qr">${IC.qr()}QRコード決済<small>スマートフォンのバーコードをかざしてください</small></button></div>
    <div class="mbar"><button class="btn gray" data-go="back2scan">← 商品スキャンに戻る</button><span class="tot">お支払い金額<b class="yen">${yen(total())}</b></span></div>`;
  show('method'); say('お支払い方法を、選択してください');
  if (KIOSK.on){ const b = $('[data-go="back2scan"]'); if (b) b.textContent = '← お会計番号の選択に戻る'; }
  if (hasBill()) ['card', 'qr', 'ic'].forEach(k => { const b = $(`[data-m="${k}"]`); if (b){ b.disabled = true; b.querySelector('small').textContent = '公共料金は現金のみのお取り扱いです'; } });
}
/* ---------- お支払い：共通 ---------- */
function payShell(title, right){
  $('#pay').innerHTML = `${hdr()}${stepsHTML(2)}<div class="body"><div class="payl"><div class="guide" id="pguide">${IC.scan()}<span>${title}</span></div>
      <div class="amtbox" id="amt"></div><button class="btn gray" data-go="method" id="pback">お支払い方法を変更</button></div>
    <div class="payr" id="payr">${right}</div></div>`;
  show('pay');
}
function guide(t){ const g = $('#pguide span'); if (g) g.textContent = t; }
function amt(rows){ $('#amt').innerHTML = rows.map(([k, v, c]) => `<div class="l ${c || ''}"><span>${k}</span><b class="yen">${v}</b></div>`).join(''); }
/* ---------- 現金 ---------- */
function payCash(){
  R.pay = {kind:'cash', paid:0, lock:false};
  payShell('お金を入れてください', `<div class="machine"><div class="slot bill" data-drop="bill">${IC.arrowDown()}<div class="mouth"></div>紙幣投入口<small>お札</small></div><div class="slot coin" data-drop="coin">${IC.arrowDown()}<div class="mouth"></div>硬貨投入口<small>小銭</small></div></div>
    <div class="outtray" id="out">おつり・レシート</div>
    <div class="tray" id="mtray">${BILLS.concat(COINS).map(v => `<span class="money" data-money="${v}">${moneySVG(v, v >= 1000 ? .62 : .95)}</span>`).join('')}</div>`);
  $$('#pay .slot svg').forEach(s => s.classList.add('arrow'));
  cashAmt(); say('お金を、入れてください');
}
function cashAmt(){ const t = total(), p = R.pay.paid; amt([['お支払い金額', yen(t)], ['お預かり', yen(p)], p >= t ? ['おつり', yen(p - t), 'chg'] : ['不足金額', yen(t - p), 'due']]); const b = $('#pback'); if (b) b.textContent = p ? '中止して返金' : 'お支払い方法を変更'; }
function cashDrop(where, v){
  if (!R.pay || R.pay.kind !== 'cash' || R.pay.lock || !where) return;
  const isBill = v >= 1000;
  if ((where === 'bill') !== isBill){ SFX.err(); toast(isBill ? 'お札は「紙幣投入口」に入れてください' : '小銭は「硬貨投入口」に入れてください'); return; }
  isBill ? SFX.bill() : SFX.coin(); R.pay.paid += v; cashAmt();
  if (R.pay.paid >= total()){ R.pay.lock = true; guide('お会計中です…'); setTimeout(cashChange, 900); }
}
function breakDown(n){ const out = []; for (const v of BILLS.concat(COINS)) while (n >= v){ out.push(v); n -= v; } return out; }
function cashChange(){
  const ch = R.pay.paid - total(), out = $('#out'); $('#mtray').style.opacity = .35; $('#mtray').style.pointerEvents = 'none';
  R.pay.left = breakDown(ch).length;
  const parts = breakDown(ch).map((v, i) => `<span class="money" data-take="${v}" style="animation:print .3s ${i * .08}s both">${moneySVG(v, v >= 1000 ? .55 : .85)}</span>`).join('');
  out.classList.add('has'); out.innerHTML = (parts || '') + `<span class="money" data-take="r" title="レシート">${receiptMini()}</span>`; R.pay.left++;
  SFX.coin(); setTimeout(SFX.print, 200);
  guide(ch ? 'おつりとレシートをお取りください' : 'レシートをお取りください'); say(ch ? 'おつりとレシートを、お取りください' : 'レシートを、お取りください');
  R.pay.receipt = {kind:'現金', paid:R.pay.paid, change:ch}; bokinOffer(ch);
}
const receiptMini = () => `<svg width="46" height="60" viewBox="0 0 46 60"><path d="M3 2h40v52l-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4z" fill="#fff" stroke="#888" stroke-width="1.5"/>${[12, 18, 24, 30, 36].map(y => `<path d="M9 ${y}h28" stroke="#999" stroke-width="2"/>`).join('')}</svg>`;
function takeOut(el){
  el.remove(); SFX.tap(); R.pay.left--;
  if (R.pay.left <= 0){ $('#out').classList.remove('has'); finish(R.pay.receipt); }
}
/* ---------- クレジットカード ---------- */
function payCard(){
  R.pay = {kind:'card', st:'insert', pin:'', via:''};
  payShell('カードを差し込んでください', `<div style="flex:1;display:flex;align-items:center;justify-content:center;gap:24px;padding:16px;flex-wrap:wrap">
      <div class="term"><div class="scr" id="tscr"></div><div class="keys" id="tkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button class="cn" data-k="cn">取消</button><button data-k="0">0</button><button class="ok" data-k="ok">確定</button></div><div class="cslot" data-drop="cslot" id="cslot"></div></div>
      <div class="cardpick" id="cpick"><span class="money" data-card="1" style="width:200px">${cardSVG()}</span><small style="font-weight:800;color:#33475b">カードを端末の差し込み口へ</small>
        <small class="touchhint">${IC.phone()}もう1台のなかよしペイの「カード」を上にスワイプしてもお支払いいただけます</small></div></div>`);
  amt([['お支払い金額', yen(total())]]); termScr(); say('カードを、差し込んでください');
}
const cardSVG = () => `<svg viewBox="0 0 200 126" width="200" height="126"><rect x="1" y="1" width="198" height="124" rx="12" fill="#2f5bc4" stroke="#123076" stroke-width="2"/><rect x="18" y="36" width="34" height="26" rx="4" fill="#e6c25a"/><text x="18" y="92" font-size="15" fill="#fff" font-family="monospace" letter-spacing="2">1234 5678 9012 3456</text><text x="18" y="112" font-size="10" fill="#cfe0ff" font-family="monospace">NAKAYOSHI CARD</text><circle cx="160" cy="104" r="12" fill="#f39c12" opacity=".9"/><circle cx="176" cy="104" r="12" fill="#e74c3c" opacity=".8"/></svg>`;
function termScr(){
  const s = $('#tscr'), p = R.pay; if (!s) return;
  s.innerHTML = {insert:`<span>カードを</span><span>差し込んでください</span>`, pin:`<span>暗証番号を入力</span><b>${'＊'.repeat(p.pin.length)}${'＿'.repeat(4 - p.pin.length)}</b><small>${yen(total())}</small>`, proc:`<span>処理中です</span><span>カードを抜かないでください</span>`, ok:`<b>承認されました</b><span>カードをお抜きください</span>`}[p.st] || '';
}
function cardTouch(wid){
  const p = R.pay; if (!p || p.kind !== 'card' || p.st !== 'insert') return false;
  p.via = 'touch'; p.wid = wid; p.st = 'proc'; SFX.beep(); const cp = $('#cpick'); if (cp) cp.style.visibility = 'hidden'; termScr(); guide('処理中です…'); say('カードを、読み取りました');
  setTimeout(cardApproved, 1600); return true;
}
function cardInserted(via){
  const p = R.pay; if (!p || p.st !== 'insert') return;
  p.via = via; p.st = 'pin'; SFX.beep(); termScr(); guide('暗証番号を入力して「確定」を押してください'); say('暗証番号を入力して、確定を押してください');
  if (via === 'slot'){ $('#cpick').style.visibility = 'hidden'; $('#cslot').innerHTML = `<span class="incard" id="incard">${cardSVG()}</span>`; }
}
function cardKey(k){
  const p = R.pay; if (!p || p.st !== 'pin') return; SFX.tap();
  if (k === 'cn'){ p.pin = p.pin.slice(0, -1); }
  else if (k === 'ok'){ if (p.pin.length < 4){ SFX.err(); toast('暗証番号は4桁です'); return; } p.st = 'proc'; termScr(); guide('処理中です…'); setTimeout(cardApproved, 2200); }
  else if (p.pin.length < 4) p.pin += k;
  termScr();
}
function cardApproved(){
  const p = R.pay; p.st = 'ok'; termScr(); SFX.ok();
  if (p.wid){ R.walletId = p.wid; busPub('w/' + p.wid, {t:'pay', kind:'card', amount:total(), store:SET.store}); }
  if (p.via === 'slot'){ guide('カードをお抜きください'); say('カードを、お抜きください'); }
  else setTimeout(() => finish({kind:'クレジットカード', card:'****3456'}), 1500);
}
/* ---------- QRコード決済 ---------- */
function payQR(){
  R.pay = {kind:'qr', st:'wait'};
  payShell('スマートフォンのバーコードをかざしてください', `<div style="flex:1;display:flex;align-items:center;justify-content:center;gap:20px;padding:16px;flex-wrap:wrap">
      <div style="display:flex;flex-direction:column;gap:10px;align-items:center"><div class="cam ok" style="width:340px;max-height:none"><div id="preader" class="reader"></div><div class="laser"></div><span class="camlabel">バーコードリーダー</span><div class="camoff" id="pcamoff"></div></div><small style="font-weight:800;color:#33475b">もう1台の「お財布アプリ」のバーコードをカメラにかざしてください</small></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div class="reader2" data-drop="qr"><div class="glass"></div>ここにかざしてください</div><span class="money" data-phone="1" style="width:110px">${IC.phone()}</span><small style="font-weight:800;color:#33475b">1台でご利用の場合はスマートフォンを上へ</small></div></div>`);
  amt([['お支払い金額', yen(total())]]); say('スマートフォンのバーコードを、かざしてください');
  R.pay.onCode = qrCode;
  camStart('preader', SET.cam, code => onScan(code)).catch(() => { const o = $('#pcamoff'); if (o){ o.parentElement.classList.remove('ok'); o.innerHTML = '<span>カメラが使えません</span>'; } });
}
function walletOf(code){ let m = code.match(/^NKPAY:(\d{10})/); if (m) return m[1]; m = code.match(/^20(\d{10})\d$/); return m ? m[1] : null; }
async function qrCode(code){
  const p = R.pay; if (!p || p.st !== 'wait') return;
  const wid = walletOf(code); if (!wid){ SFX.err(); toast('お支払い用のバーコードではありません'); return; }
  await qrPay(wid);
}
async function qrPay(wid){
  const p = R.pay; p.st = 'proc'; SFX.beep(); camStop(); guide('お支払い中です…');
  $('#payr').innerHTML = `<div class="done"><div class="spinner"></div><p>お支払い中です</p></div>`;
  let res = null; if (wid){ R.walletId = wid; res = await busReq('w/' + wid, {t:'pay', kind:'qr', amount:total(), store:SET.store}, 5000); } if (!res) await new Promise(r => setTimeout(r, 800));
  if (res && res.ok === false){ SFX.err(); say('残高が足りません'); $('#payr').innerHTML = `<div class="done"><h1>残高が足りません</h1><p>お財布アプリでチャージするか、他のお支払い方法を選択してください</p><button class="btn blue" data-go="method">お支払い方法を変更</button></div>`; return; }
  SFX.pay(); setTimeout(() => finish({kind:'QRコード決済'}), 900);
}
/* ---------- 完了・レシート ---------- */
function finish(info){
  camStop(); R.pay = null; const t = total(), d = new Date();
  if (KIOSK.on && KIOSK.cur) Object.assign(info, {clerk:KIOSK.cur.clerk, staffed:true});
  const rec = makeRecord(info); LAST_REC = rec; REG_DONE = {total:rec.total, change:rec.change, kind:rec.kind}; kioskDone(rec); resvAfterPay();
  const rc = receiptHTML(rec);
  let left = SET.back;
  $('#done').innerHTML = `${hdr()}${stepsHTML(3)}<div class="done"><h1>ありがとうございました</h1><p>またのご来店をお待ちしております</p>${rc}<button class="btn gray ryb" data-go="ryoshu">領収書が必要な方はこちら</button><span class="backin" id="backin">${left}秒後に最初の画面に戻ります</span></div>`;
  show('done'); SFX.chime();
  if (kujiOK(rec)){ KUJI.open = true; setTimeout(() => { if (curScreen === 'done') kujiDlg(rec); else KUJI.open = false; }, 1500); }
  setTimeout(() => say('ありがとうございました。またのご来店を、お待ちしております'), 400);
  clearInterval(finish.t); finish.t = setInterval(() => { if (KUJI.open) return; left--; const b = $('#backin'); if (b) b.textContent = `${left}秒後に最初の画面に戻ります`; if (left <= 0 || curScreen !== 'done'){ clearInterval(finish.t); if (curScreen === 'done') renderStart(); } }, 1000);
}
/* ---------- 店員を呼ぶ ---------- */
function callStaff(){
  SFX.chime(); setLamp('r'); say('店員を呼んでいます。少々お待ちください');
  dialog(`<div class="callbox"><span class="lamp big r"><i></i></span><h2>店員を呼んでいます</h2><p>少々お待ちください</p></div>
    <div class="btns"><button class="btn gray" data-d="cancel">呼び出しを取り消す</button><button class="btn blue" data-d="staff">店員の方はこちら</button></div>`, d => {
      SFX.tap();
      if (d === 'cancel'){ setLamp('g'); closeDlg(); return; }
      if (d === 'staff') staffLogin();
    });
}
function staffLogin(){
  let pin = '';
  const draw = () => dialog(`<h2>店員ログイン</h2><p>店員番号（4桁）を入力するか、店員カードをスキャナーにかざしてください</p>
    <div class="pinbox">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="spad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map(k => `<button data-d="k${k}" class="${k === 'OK' ? 'ok' : k === 'C' ? 'c' : ''}">${k === 'C' ? 'クリア' : k}</button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="back">戻る</button></div>`, d => {
      SFX.tap();
      if (d === 'back'){ LAMP === 'r' ? callStaff() : closeDlg(); return; }
      const k = d.slice(1);
      if (k === 'C') pin = ''; else if (k === 'OK'){ if (pin === String(SET.staff || '0000')){ staffMenu(); return; } SFX.err(); toast('店員番号が違います'); pin = ''; } else if (pin.length < 4) pin += k;
      draw();
    });
  draw();
}
/* タバコ（番号を入力） */
function selfTobaccoDlg(){
  let v = '';
  const draw = () => dialog(`<h2>タバコの番号を入力してください</h2><p>棚に表示されている番号を入力してください。年齢確認のため、店員が確認いたします。</p>
    <div class="plcd" style="max-width:300px;margin:0 auto"><small>番号</small><b>${v || '—'}</b></div>
    <div class="spad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map(k => `<button data-d="k${k}" class="${k === 'OK' ? 'ok' : k === 'C' ? 'c' : ''}">${k === 'C' ? 'クリア' : k}</button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">戻る</button></div>`, d => {
      SFX.tap(); if (d === 'x'){ closeDlg(); return; }
      const k = d.slice(1);
      if (k === 'C') v = ''; else if (k === 'OK'){ if (!+v){ SFX.err(); return; } const it = tbcItem(+v); closeDlg(); addProd(it, 1); say(`${it.name}ですね`); if (!R.ageOK) setTimeout(selfAgeAsk, 300); return; } else if (v.length < 3) v += k;
      draw();
    });
  draw();
}
function selfAgeAsk(){
  if (!ageWait()) return;
  say('年齢確認が必要な商品です。店員をお呼びしています');
  dialog(`<div class="agebox"><span class="lamp big y"><i></i></span><h2>年齢確認が必要な商品です</h2><p>店員が確認いたします。少々お待ちください。</p></div>
    <div class="btns"><button class="btn gray" data-d="del">年齢確認商品を取り消す</button><button class="btn blue" data-d="staff">店員の方はこちら</button></div>`, d => {
      SFX.tap();
      if (d === 'del'){ R.cart = R.cart.filter(x => !x.p.age); drawRows(); closeDlg(); return; }
      staffLogin();
    });
  setLamp('y');
}
function staffMenu(){
  setLamp('g'); if (curScreen === 'scan') camStop();
  const inCart = curScreen === 'scan' && R.cart.length;
  dialog(`<h2>店員メニュー</h2><div class="smenu">
    <button data-d="ok">${IC.person()}呼び出しを解除<small>お客さまの画面に戻る</small></button>
    <button data-d="age" ${ageWait() ? '' : 'disabled'}>${IC.person()}年齢確認<small>20歳以上を確認しました</small></button>
    <button data-d="del" ${inCart ? '' : 'disabled'}>${IC.cart()}商品の取り消し<small>スキャンした商品を削除</small></button>
    <button data-d="disc" ${inCart ? '' : 'disabled'}>${IC.scan()}値引き<small>半額シールなど</small></button>
    <button data-d="stop">${IC.arrowDown()}お会計を中止<small>最初の画面へ</small></button>
    <button data-d="closed">${IC.arrowDown()}休止中にする<small>「休止中」の札を出す</small></button>
    <button data-d="sales">${IC.printer()}売上・履歴<small>お会計の記録</small></button>
    <button data-d="set">${IC.handy()}設定<small>レジの設定</small></button></div>`, d => {
      SFX.tap();
      if (d === 'ok'){ closeDlg(); resumeCam(); say('お待たせしました'); }
      else if (d === 'del') staffPick('del');
      else if (d === 'disc') staffPick('disc');
      else if (d === 'stop'){ closeDlg(); renderStart(); }
      else if (d === 'closed'){ closeDlg(); renderStart(); regSign(true); }
      else if (d === 'set') openAdmin();
      else if (d === 'sales') localSales();
      else if (d === 'age'){ R.ageOK = true; closeDlg(); resumeCam(); toast('年齢確認が完了しました'); }
    });
}
function resumeCam(){ if (curScreen === 'scan') startScanCam(); }
function staffPick(mode){
  const kinds = STAFF_KINDS;
  let sel = -1;
  const draw = () => dialog(`<h2>${mode === 'del' ? '取り消す商品を選択' : '値引きする商品を選択'}</h2><div class="slist">${R.cart.map((x, i) => `<button data-d="i${i}" class="${i === sel ? 'on' : ''}"><i>${art(x.p)}</i><span>${esc(x.p.name)}${x.p.sale ? ` <em class="saletag">${esc(x.p.sale)}</em>` : ''}</span><b>${yen(x.p.price)} ×${x.q}</b></button>`).join('')}</div>
    ${mode === 'disc' && sel >= 0 ? `<div class="dkinds">${kinds.map((k, j) => `<button class="btn orange" data-d="k${j}">${k[0]}</button>`).join('')}</div>` : ''}
    <div class="btns"><button class="btn gray" data-d="back">店員メニューへ</button></div>`, d => {
      SFX.tap();
      if (d === 'back'){ staffMenu(); return; }
      if (d[0] === 'i'){ const i = +d.slice(1); if (mode === 'del'){ const x = R.cart[i]; if (x.q > 1) x.q--; else R.cart.splice(i, 1); drawRows(); toast(`${x.p.name} を取り消しました`); if (!R.cart.length){ staffMenu(); return; } } else sel = i; draw(); return; }
      if (d[0] === 'k' && sel >= 0){ const x = R.cart[sel], k = kinds[+d.slice(1)], base = x.p.orig || x.p.price; x.p = Object.assign({}, x.p, {orig:base, price:k[1](base), sale:k[0]}); drawRows(); SFX.beep(); toast(`${x.p.name} を ${k[0]} にしました`); sel = -1; draw(); }
    });
  draw();
}
/* ---------- タップ・ドラッグ ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-call]')){ callStaff(); return; }
  const go = t.closest('[data-go]'); if (go){ SFX.tap(); const g = go.dataset.go;
    if (g === 'ryoshu'){ selfRyoshu(); } else if (g === 'tbc'){ selfTobaccoDlg(); } else if (g === 'toes'){ toesDlg(selfToesApply); } else if (g === 'resv'){ if (curScreen === 'start') renderScan(); selfResvDlg(); } else if (g === 'scan') renderScan(); else if (g === 'loose') looseDlg(); else if (g === 'checkout') checkout(); else if (g === 'back2scan'){ if (KIOSK.on) renderKiosk(); else renderScan(); }
    else if (g === 'camretry') startScanCam(); else if (g === 'pick') pickDlg(); else if (g === 'method'){ if (R.pay && R.pay.kind === 'cash' && R.pay.paid && !R.pay.lock){ toast(`${yen(R.pay.paid)} をお返しします`); SFX.coin(); } renderMethod(); }
    else if (g === 'cancel'){ ask('お会計を中止しますか？', '中止する', '続ける').then(y => { if (y) renderStart(); }); }
    else if (g === 'cardcam'){ $('#cpick').innerHTML = `<div class="cam ok" id="cardcamw" style="width:300px"><div id="creader" class="reader"></div><div class="laser"></div><span class="camlabel">カードをかざす</span></div><small style="font-weight:800;color:#33475b">もう1台の「お財布アプリ」→「カード」のコードをかざす</small>`;
      R.pay.onCode = code => { if (R.pay && R.pay.st === 'insert'){ const m = code.match(/^NKCARD:(\d{10})/); if (!m){ SFX.err(); toast('カードの画面を読んでください'); return; } R.pay.wid = m[1]; camStop(); cardInserted('cam'); } };
      camStart('creader', SET.cam, code => onScan(code)).catch(() => toast('カメラが使えません')); }
    return; }
  const m = t.closest('[data-m]'); if (m){ SFX.tap(); ({cash:payCash, card:payCard, qr:payQR, ic:payIC})[m.dataset.m](); return; }
  const q = t.closest('[data-q]'); if (q){ SFX.tap(); const s = q.dataset.q, i = +s.slice(1), x = R.cart[i]; if (!x) return;
    if (s[0] === '+') x.q++; else if (x.q > 1) x.q--; else { ask(`「${x.p.name}」を取り消しますか？`, '取り消す', 'キャンセル').then(y => { if (y){ R.cart.splice(i, 1); R.lastAdd = ''; drawRows(); } }); return; }
    R.lastAdd = ''; drawRows(); return; }
  const cd = t.closest('[data-cpdel]'); if (cd){ SFX.tap(); R.coupons.splice(+cd.dataset.cpdel, 1); drawRows(); return; }
  const k = t.closest('[data-k]'); if (k){ cardKey(k.dataset.k); return; }
});
document.addEventListener('pointerdown', e => {
  const t = e.target;
  const tk = t.closest('[data-take]'); if (tk){ takeOut(tk); return; }
  const mo = t.closest('[data-money]'); if (mo && R.pay && R.pay.kind === 'cash' && !R.pay.lock){ startDrag(e, mo, +mo.dataset.money, (w, v) => cashDrop(w, v)); return; }
  const cd = t.closest('[data-card]'); if (cd && R.pay && R.pay.kind === 'card' && R.pay.st === 'insert'){ startDrag(e, cd, 1, w => { if (w === 'cslot') cardInserted('slot'); }); return; }
  const ic = t.closest('#incard'); if (ic && R.pay && R.pay.kind === 'card' && R.pay.st === 'ok'){ startDrag(e, ic, 1, () => { SFX.tap(); finish({kind:'クレジットカード', card:'****3456'}); }); ic.style.visibility = 'hidden'; return; }
  const icc = t.closest('[data-iccard]'); if (icc && R.pay && R.pay.kind === 'ic' && R.pay.st === 'wait'){ startDrag(e, icc, 1, w => { if (w === 'ic') icPay(null); }); return; }
  const ph = t.closest('[data-phone]'); if (ph && R.pay && R.pay.kind === 'qr' && R.pay.st === 'wait'){ startDrag(e, ph, 1, w => { if (w === 'qr') qrPay(null); }); return; }
});
