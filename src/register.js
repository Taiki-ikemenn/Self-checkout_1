/* ===================== レジ ===================== */
const CUSTOM = () => LS.get('sc:prods', []);
const findProd = code => CATALOG.find(p => p.code === code) || CUSTOM().find(p => p.code === code) || LOOSE_ALL.find(p => p.code === code);
const R = {cart:[], bag:null, point:false, pay:null, lastAdd:'', busyScan:false};
const STEPS = ['商品スキャン', 'お支払い方法', 'お支払い', '完了'];
const total = () => R.cart.reduce((s, x) => s + x.p.price * x.q, 0) + (R.bag ? R.bag.price : 0);
const count = () => R.cart.reduce((s, x) => s + x.q, 0);
function hdr(){
  return `<header class="hdr"><div class="logo" data-logo><i>${IC.logo()}</i>${esc(SET.store)}</div><span class="regno">セルフレジ ${esc(SET.regno)}</span><span class="sp"></span><span class="lamp ${LAMP}" title="呼び出しランプ"><i></i></span><span class="clock">${clockText()}</span><button class="hbtn call" data-call>${IC.bell()}店員を呼ぶ</button></header>`;
}
const CHK = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function stepsHTML(n){ return `<div class="steps">${STEPS.map((s, i) => `<div class="${i === n ? 'on' : i < n ? 'fin' : ''}"><b>${i < n ? CHK : i + 1}</b>${s}</div>`).join('')}</div>`; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
/* ---------- はじめの画面 ---------- */
function renderStart(){
  camStop(); R.cart = []; R.bag = null; R.point = false; R.pay = null;
  if (LAMP === 'y') setLamp('g');
  $('#start').innerHTML = `${hdr()}<div class="main"><div class="sign" id="sign">${signSlides().map((h, i) => `<div class="slide ${i ? '' : 'on'}">${h}</div>`).join('')}<div class="dots">${signSlides().map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></div>
    <button class="startbtn" data-go="scan">${IC.cart()}お会計を はじめる<small>画面に タッチしてください</small></button></div>`;
  show('start'); signStart();
}
/* ---------- 待ち受け広告・セール ---------- */
const DAYKEY = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };
function rng(seed){ let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const SALE_KINDS = [['半額', p => Math.round(p / 2)], ['20%引', p => Math.round(p * .8)], ['30円引', p => Math.max(1, p - 30)], ['10%引', p => Math.round(p * .9)]];
let SALE_CACHE = null;
function sales(){
  const k = DAYKEY(); if (SALE_CACHE && SALE_CACHE.k === k) return SALE_CACHE.m;
  const r = rng(k * 7 + 13), pool = CATALOG.slice(), m = {};
  for (let i = 0; i < 4 && pool.length; i++){ const p = pool.splice(Math.floor(r() * pool.length), 1)[0], s = SALE_KINDS[i % SALE_KINDS.length]; m[p.code] = {label:s[0], price:s[1](p.price)}; }
  SALE_CACHE = {k, m}; return m;
}
function withSale(p){ const s = sales()[p.code]; return s && !p.orig ? Object.assign({}, p, {orig:p.price, price:s.price, sale:s.label}) : p; }
function signSlides(){
  const sm = sales(), sp = CATALOG.filter(p => sm[p.code]), r = rng(DAYKEY() + 99), rec = CATALOG[Math.floor(r() * CATALOG.length)];
  return [
    `<div class="welcome"><h1>いらっしゃいませ</h1><p>セルフレジをご利用いただき ありがとうございます</p>
      <div class="notes"><div>${IC.scan()}商品のバーコードを スキャナーに かざしてください</div><div>${IC.bag()}マイバッグを ご用意ください</div><div>${IC.person()}わからないときは「店員を呼ぶ」を 押してください</div></div></div>`,
    `<div class="ad sale"><div class="adh"><b>本日の 特売</b><span>${new Date().getMonth() + 1}月${new Date().getDate()}日 かぎり</span></div><div class="sgrid">${sp.map(p => `<div><i>${art(p)}</i><em>${sm[p.code].label}</em><b>${esc(p.name)}</b><span><s>${yen(p.price)}</s> → <strong>${yen(sm[p.code].price)}</strong></span></div>`).join('')}</div></div>`,
    `<div class="ad rec"><div class="adh"><b>今週の おすすめ</b><span>${esc(SET.store)} イチオシ！</span></div><div class="recb"><i>${art(rec)}</i><div><b>${esc(rec.name)}</b><strong>${yen(rec.price)}</strong><small>税込</small></div></div></div>`,
    `<div class="ad point"><div class="adh"><b>ポイントカード</b><span>お会計のときに 出してね</span></div><div class="big1">100円で <strong>1ポイント</strong></div><p>${IC.bag()}レジ袋は 有料です。マイバッグに ご協力ください</p></div>`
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
    <div class="sidep"><div class="guide" id="guide">${IC.scan()}<span>商品のバーコードを スキャナーに かざしてください<small>20〜30cm はなして、ゆっくり</small></span></div>
      <div class="cam" id="camw"><div id="reader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><button class="cantread" data-go="pick">読めないときは こちら</button><div class="camoff" id="camoff"><span>カメラを 準備しています…</span></div></div>
      <div class="totalbox"><div class="r"><span>点数</span><b class="yen" id="cnt">0点</b></div><div class="big"><span>合計（税込）</span><b class="yen" id="tot">¥0</b></div></div>
      <div class="sideb"><button class="btn orange" data-go="loose">バーコードのない商品<small>野菜・果物・パン など</small></button><button class="btn gray" data-go="cancel">お会計をやめる</button>
        <button class="btn green full" data-go="checkout" id="ckbtn">お会計へ すすむ</button></div></div></div>`;
  show('scan'); drawRows(); startScanCam();
  say('商品のバーコードを、スキャナーにかざしてください');
}
async function startScanCam(){
  const off = $('#camoff'), w = $('#camw');
  try { await camStart('reader', SET.cam, code => onScan(code)); if (w) w.classList.add('ok'); }
  catch(e){ if (off) off.innerHTML = `<span>カメラが使えません</span><small>「設定」でカメラを許可してください</small><button data-go="camretry">もう一度</button>`; }
}
function drawRows(){
  const rows = $('#rows'); if (!rows) return;
  rows.innerHTML = R.cart.length ? R.cart.map((x, i) => `<div class="row ${x.p.code === R.lastAdd ? 'new' : ''}"><i>${art(x.p)}</i><span class="nm">${esc(x.p.name)}${x.p.sale ? `<em class="saletag">${esc(x.p.sale)}</em>` : ''}${x.p.loose ? '<small>バーコードのない商品</small>' : ''}</span><span class="pr yen">${x.p.orig ? `<s>${yen(x.p.orig)}</s>` : ''}${yen(x.p.price)}</span><span class="qty"><button data-q="-${i}">−</button><b>${x.q}</b><button data-q="+${i}">＋</button></span><span class="am yen">${yen(x.p.price * x.q)}</span></div>`).join('')
    : `<div class="empty">${IC.scan()}<span>まだ 商品が ありません<br>バーコードを スキャンしてください</span></div>`;
  const n = $('#cnt'), t = $('#tot'), b = $('#ckbtn'); if (n) n.textContent = count() + '点'; if (t) t.textContent = yen(total()); if (b) b.disabled = !R.cart.length;
  if (R.lastAdd){ const r = rows.querySelector('.row.new'); if (r) r.scrollIntoView({block:'nearest'}); }
}
function addProd(p, q){
  p = withSale(p);
  const x = R.cart.find(x => x.p.code === p.code); if (x) x.q += q || 1; else R.cart.push({p, q:q || 1});
  R.lastAdd = p.code; drawRows(); SFX.beep();
  const g = $('#guide span'); if (g) g.textContent = `${p.name}　${yen(p.price)}${p.sale ? '（' + p.sale + '）' : ''}`;
}
/* 読んだバーコード */
function onScan(code){
  if (code === 'NKSTAFF'){ SFX.beep(); staffMenu(); return; }
  if (curScreen === 'start'){ renderScan(); }
  if (curScreen === 'pay' && R.pay && R.pay.onCode){ R.pay.onCode(code); return; }
  if (curScreen !== 'scan') return;
  if ($('#ov').classList.contains('on')) return;
  if (/^NKPAY:|^NKCARD:|^20\d{11}$/.test(code)){ SFX.err(); toast('お支払いの画面で 読んでください'); return; }
  const p = findProd(code);
  if (p){ addProd(p); return; }
  SFX.err(); setLamp('y'); say('この商品は、登録されていません');
  dialog(`<h2>登録されていない商品です</h2><p>バーコード：<b>${esc(code)}</b></p><p>この商品を レジに登録して 追加できます（おうちの人と いっしょに）。</p>
    <div class="btns"><button class="btn gray" data-d="x">やめる</button><button class="btn blue" data-d="reg">登録して追加</button></div>`, d => { if (d === 'x') closeDlg(); else regProdDlg(code, p2 => { closeDlg(); addProd(p2); }); });
}
/* ---------- バーコードのない商品 ---------- */
let looseCat = 0;
function looseDlg(){
  const draw = () => dialog(`<h2>バーコードのない商品</h2><div class="cats">${LOOSE.map(([c], i) => `<button class="${i === looseCat ? 'on' : ''}" data-d="c${i}">${c}</button>`).join('')}</div>
    <div class="pgrid">${LOOSE[looseCat][1].map(p => `<button data-d="p${p.code}"><i>${art(p)}</i>${esc(p.name)}<small class="yen">${yen(p.price)}</small></button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">もどる</button></div>`, d => {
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
  const draw = () => dialog(`<h2>商品を えらぶ<small style="font-size:16px;color:#5d6b7a;margin-left:10px">バーコードが 読めないとき</small></h2>
    <div class="pgrid">${all.slice(pickPage * per, pickPage * per + per).map(p => `<button data-d="p${esc(p.code)}"><i>${art(p)}</i>${esc(p.name)}<small class="yen">${yen(p.price)}</small></button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">もどる</button><button class="btn blue" data-d="prev" ${pickPage ? '' : 'disabled'}>前へ</button><b style="align-self:center;font-size:18px">${pickPage + 1} / ${pages}</b><button class="btn blue" data-d="next" ${pickPage < pages - 1 ? '' : 'disabled'}>次へ</button></div>`, d => {
      if (d === 'x'){ SFX.tap(); return closeDlg(); }
      if (d === 'prev' || d === 'next'){ SFX.tap(); pickPage += d === 'next' ? 1 : -1; draw(); return; }
      if (d[0] === 'p'){ const p = all.find(x => 'p' + x.code === d); closeDlg(); if (p) onScan(p.code); }
    });
  draw(); say('商品を選んでください');
}
function qtyDlg(p){
  let q = 1;
  const draw = () => dialog(`<div class="prodhead"><i>${art(p)}</i><div><b>${esc(p.name)}</b><small class="yen">${yen(p.price)}</small></div></div><p>いくつ 買いますか？</p>
    <div class="qtyp"><button data-d="-">−</button><b>${q}</b><button data-d="+">＋</button></div>
    <div class="btns"><button class="btn gray" data-d="x">もどる</button><button class="btn green" data-d="ok">追加する（${yen(p.price * q)}）</button></div>`, d => {
      SFX.tap();
      if (d === '-') { q = Math.max(1, q - 1); draw(); } else if (d === '+'){ q = Math.min(20, q + 1); draw(); }
      else if (d === 'x') looseDlg(); else if (d === 'ok'){ closeDlg(); addProd(p, q); }
    });
  draw();
}
/* ---------- お会計の前の しつもん ---------- */
function checkout(){
  if (!R.cart.length) return;
  camStop(); say('レジ袋は、ご利用ですか');
  dialog(`<h2>レジ袋は ご利用ですか？</h2><div class="pgrid">${[['いらない', 0, ''], ['S サイズ', 3, 'S'], ['M サイズ', 5, 'M'], ['L サイズ', 7, 'L']].map(([n, pr, s]) => `<button data-d="${s || 'no'}"><i>${IC.bag()}</i>${n}<small>${pr ? yen(pr) : 'マイバッグ'}</small></button>`).join('')}</div>`, d => {
    SFX.tap(); R.bag = d === 'no' ? null : {name:`レジ袋 ${d}`, price:{S:3, M:5, L:7}[d]};
    say('ポイントカードは、お持ちですか');
    dialog(`<h2>ポイントカードは お持ちですか？</h2><p>お買い物 100円ごとに 1ポイント たまります。</p><div class="btns"><button class="btn gray" data-d="no">持っていない</button><button class="btn blue" data-d="yes">持っている</button></div>`, d2 => {
      SFX.tap(); R.point = d2 === 'yes'; closeDlg(); if (R.point) toast(`ポイントカードを 読みました（+${Math.floor(total() / 100)}ポイント）`); renderMethod();
    });
  });
}
/* ---------- お支払い方法 ---------- */
function renderMethod(){
  camStop(); R.pay = null;
  $('#method').innerHTML = `${hdr()}${stepsHTML(1)}<div class="methods">
    <button class="method" data-m="cash">${IC.cash()}現金<small>お札・小銭を 入れてください</small></button>
    <button class="method" data-m="card">${IC.card()}クレジットカード<small>カードを 差し込んでください</small></button>
    <button class="method" data-m="qr">${IC.qr()}QRコード決済<small>スマホの バーコードを かざしてください</small></button></div>
    <div class="mbar"><button class="btn gray" data-go="back2scan">← 商品スキャンに もどる</button><span class="tot">お支払い金額<b class="yen">${yen(total())}</b></span></div>`;
  show('method'); say('お支払い方法を、選択してください');
}
/* ---------- お支払い：共通 ---------- */
function payShell(title, right){
  $('#pay').innerHTML = `${hdr()}${stepsHTML(2)}<div class="body"><div class="payl"><div class="guide" id="pguide">${IC.scan()}<span>${title}</span></div>
      <div class="amtbox" id="amt"></div><button class="btn gray" data-go="method" id="pback">お支払い方法を 変える</button></div>
    <div class="payr" id="payr">${right}</div></div>`;
  show('pay');
}
function guide(t){ const g = $('#pguide span'); if (g) g.textContent = t; }
function amt(rows){ $('#amt').innerHTML = rows.map(([k, v, c]) => `<div class="l ${c || ''}"><span>${k}</span><b class="yen">${v}</b></div>`).join(''); }
/* ---------- 現金 ---------- */
function payCash(){
  R.pay = {kind:'cash', paid:0, lock:false};
  payShell('お金を 入れてください', `<div class="machine"><div class="slot bill" data-drop="bill">${IC.arrowDown()}<div class="mouth"></div>紙幣投入口<small>お札</small></div><div class="slot coin" data-drop="coin">${IC.arrowDown()}<div class="mouth"></div>硬貨投入口<small>小銭</small></div></div>
    <div class="outtray" id="out">おつり・レシート</div>
    <div class="tray" id="mtray">${BILLS.concat(COINS).map(v => `<span class="money" data-money="${v}">${moneySVG(v, v >= 1000 ? .62 : .95)}</span>`).join('')}</div>`);
  $$('#pay .slot svg').forEach(s => s.classList.add('arrow'));
  cashAmt(); say('お金を、入れてください');
}
function cashAmt(){ const t = total(), p = R.pay.paid; amt([['お支払い金額', yen(t)], ['お預かり', yen(p)], p >= t ? ['おつり', yen(p - t), 'chg'] : ['不足金額', yen(t - p), 'due']]); const b = $('#pback'); if (b) b.textContent = p ? 'やめて お金を返す' : 'お支払い方法を 変える'; }
function cashDrop(where, v){
  if (!R.pay || R.pay.kind !== 'cash' || R.pay.lock || !where) return;
  const isBill = v >= 1000;
  if ((where === 'bill') !== isBill){ SFX.err(); toast(isBill ? 'お札は「紙幣投入口」に 入れてください' : '小銭は「硬貨投入口」に 入れてください'); return; }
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
  guide(ch ? 'おつりと レシートを お取りください' : 'レシートを お取りください'); say(ch ? 'おつりとレシートを、お取りください' : 'レシートを、お取りください');
  R.pay.receipt = {kind:'現金', paid:R.pay.paid, change:ch};
}
const receiptMini = () => `<svg width="46" height="60" viewBox="0 0 46 60"><path d="M3 2h40v52l-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4z" fill="#fff" stroke="#888" stroke-width="1.5"/>${[12, 18, 24, 30, 36].map(y => `<path d="M9 ${y}h28" stroke="#999" stroke-width="2"/>`).join('')}</svg>`;
function takeOut(el){
  el.remove(); SFX.tap(); R.pay.left--;
  if (R.pay.left <= 0){ $('#out').classList.remove('has'); finish(R.pay.receipt); }
}
/* ---------- クレジットカード ---------- */
function payCard(){
  R.pay = {kind:'card', st:'insert', pin:'', via:''};
  payShell('カードを 差し込んでください', `<div style="flex:1;display:flex;align-items:center;justify-content:center;gap:24px;padding:16px;flex-wrap:wrap">
      <div class="term"><div class="scr" id="tscr"></div><div class="keys" id="tkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button class="cn" data-k="cn">取消</button><button data-k="0">0</button><button class="ok" data-k="ok">確定</button></div><div class="cslot" data-drop="cslot" id="cslot"></div></div>
      <div class="cardpick" id="cpick"><span class="money" data-card="1" style="width:200px">${cardSVG()}</span><small style="font-weight:800;color:#33475b">カードを 端末の 差し込み口へ</small>
        <button class="btn gray" data-go="cardcam" style="font-size:16px;padding:12px">${IC.phone()}もう1台の カード画面を 読む</button></div></div>`);
  amt([['お支払い金額', yen(total())]]); termScr(); say('カードを、差し込んでください');
}
const cardSVG = () => `<svg viewBox="0 0 200 126" width="200" height="126"><rect x="1" y="1" width="198" height="124" rx="12" fill="#2f5bc4" stroke="#123076" stroke-width="2"/><rect x="18" y="36" width="34" height="26" rx="4" fill="#e6c25a"/><text x="18" y="92" font-size="15" fill="#fff" font-family="monospace" letter-spacing="2">1234 5678 9012 3456</text><text x="18" y="112" font-size="10" fill="#cfe0ff" font-family="monospace">NAKAYOSHI CARD</text><circle cx="160" cy="104" r="12" fill="#f39c12" opacity=".9"/><circle cx="176" cy="104" r="12" fill="#e74c3c" opacity=".8"/></svg>`;
function termScr(){
  const s = $('#tscr'), p = R.pay; if (!s) return;
  s.innerHTML = {insert:`<span>カードを</span><span>差し込んでください</span>`, pin:`<span>暗証番号を入力</span><b>${'＊'.repeat(p.pin.length)}${'＿'.repeat(4 - p.pin.length)}</b><small>${yen(total())}</small>`, proc:`<span>処理中です</span><span>カードを抜かないで ください</span>`, ok:`<b>承認されました</b><span>カードを お抜きください</span>`}[p.st] || '';
}
function cardInserted(via){
  const p = R.pay; if (!p || p.st !== 'insert') return;
  p.via = via; p.st = 'pin'; SFX.beep(); termScr(); guide('暗証番号を 入力して「確定」を 押してください'); say('暗証番号を入力して、確定を押してください');
  if (via === 'slot'){ $('#cpick').style.visibility = 'hidden'; $('#cslot').innerHTML = `<span class="incard" id="incard">${cardSVG()}</span>`; }
}
function cardKey(k){
  const p = R.pay; if (!p || p.st !== 'pin') return; SFX.tap();
  if (k === 'cn'){ p.pin = p.pin.slice(0, -1); }
  else if (k === 'ok'){ if (p.pin.length < 4){ SFX.err(); toast('暗証番号は 4けたです'); return; } p.st = 'proc'; termScr(); guide('処理中です…'); setTimeout(cardApproved, 2200); }
  else if (p.pin.length < 4) p.pin += k;
  termScr();
}
function cardApproved(){
  const p = R.pay; p.st = 'ok'; termScr(); SFX.ok();
  if (p.wid && NETP.peer && NETP.peer.open) peerSendTo('nkself-w-' + p.wid, {t:'pay', kind:'card', amount:total(), store:SET.store});
  if (p.via === 'slot'){ guide('カードを お抜きください'); say('カードを、お抜きください'); }
  else setTimeout(() => finish({kind:'クレジットカード', card:'****3456'}), 1500);
}
/* ---------- QRコード決済 ---------- */
function payQR(){
  R.pay = {kind:'qr', st:'wait'};
  payShell('スマートフォンの バーコードを かざしてください', `<div style="flex:1;display:flex;align-items:center;justify-content:center;gap:20px;padding:16px;flex-wrap:wrap">
      <div style="display:flex;flex-direction:column;gap:10px;align-items:center"><div class="cam ok" style="width:340px;max-height:none"><div id="preader" class="reader"></div><div class="laser"></div><span class="camlabel">バーコードリーダー</span><div class="camoff" id="pcamoff"></div></div><small style="font-weight:800;color:#33475b">もう1台の「お財布アプリ」の バーコードを カメラに かざす</small></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div class="reader2" data-drop="qr"><div class="glass"></div>ここに かざす</div><span class="money" data-phone="1" style="width:110px">${IC.phone()}</span><small style="font-weight:800;color:#33475b">1台で遊ぶときは スマホを 上に</small></div></div>`);
  amt([['お支払い金額', yen(total())]]); say('スマートフォンのバーコードを、かざしてください');
  R.pay.onCode = qrCode;
  camStart('preader', SET.cam, code => onScan(code)).catch(() => { const o = $('#pcamoff'); if (o){ o.parentElement.classList.remove('ok'); o.innerHTML = '<span>カメラが使えません</span>'; } });
}
function walletOf(code){ let m = code.match(/^NKPAY:(\d{10})/); if (m) return m[1]; m = code.match(/^20(\d{10})\d$/); return m ? m[1] : null; }
async function qrCode(code){
  const p = R.pay; if (!p || p.st !== 'wait') return;
  const wid = walletOf(code); if (!wid){ SFX.err(); toast('お支払い用の バーコードでは ありません'); return; }
  await qrPay(wid);
}
async function qrPay(wid){
  const p = R.pay; p.st = 'proc'; SFX.beep(); camStop(); guide('お支払い中です…');
  $('#payr').innerHTML = `<div class="done"><div class="spinner"></div><p>お支払い中です</p></div>`;
  let res = null; if (wid && NETP.peer && NETP.peer.open) res = await peerSendTo('nkself-w-' + wid, {t:'pay', kind:'qr', amount:total(), store:SET.store}, 3000); else await new Promise(r => setTimeout(r, 1200));
  if (res && res.ok === false){ SFX.err(); say('残高が足りません'); $('#payr').innerHTML = `<div class="done"><h1>残高が 足りません</h1><p>お財布アプリで チャージするか、ほかの お支払い方法を えらんでください</p><button class="btn blue" data-go="method">お支払い方法を 変える</button></div>`; return; }
  SFX.pay(); setTimeout(() => finish({kind:'QRコード決済'}), 900);
}
/* ---------- 完了・レシート ---------- */
function finish(info){
  camStop(); R.pay = null; const t = total(), d = new Date();
  const lines = R.cart.map(x => x.p.orig ? `<div class="ln"><span>${esc(x.p.name)}${x.q > 1 ? ` ×${x.q}` : ''}</span><span>${yen(x.p.orig * x.q)}</span></div><div class="ln disc"><span>　割引 ${esc(x.p.sale)}</span><span>-${yen((x.p.orig - x.p.price) * x.q)}</span></div>` : `<div class="ln"><span>${esc(x.p.name)}${x.q > 1 ? ` ×${x.q}` : ''}</span><span>${yen(x.p.price * x.q)}</span></div>`).join('') + (R.bag ? `<div class="ln"><span>${R.bag.name}</span><span>${yen(R.bag.price)}</span></div>` : '');
  const rc = `<div class="receipt"><h3>${esc(SET.store)}</h3><div style="text-align:center">${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}<br>セルフレジ ${esc(SET.regno)}</div><hr>${lines}<hr>
    <div class="ln"><span>点数</span><span>${count()}点</span></div><div class="ln tot"><span>合計</span><span>${yen(t)}</span></div><div class="ln"><span>（内消費税等</span><span>${yen(Math.floor(t * 8 / 108))}）</span></div><hr>
    <div class="ln"><span>${info.kind}</span><span>${yen(info.paid || t)}</span></div>${info.change != null ? `<div class="ln"><span>おつり</span><span>${yen(info.change)}</span></div>` : ''}${info.card ? `<div class="ln"><span>カード番号</span><span>${info.card}</span></div>` : ''}
    ${R.point ? `<hr><div class="ln"><span>今回のポイント</span><span>${Math.floor(t / 100)}P</span></div>` : ''}<hr><div style="text-align:center">お買い上げ ありがとうございました</div></div>`;
  let left = SET.back;
  $('#done').innerHTML = `${hdr()}${stepsHTML(3)}<div class="done"><h1>ありがとうございました</h1><p>またの ご来店を お待ちしております</p>${rc}<span class="backin" id="backin">${left}秒後に はじめの画面に もどります</span></div>`;
  show('done'); SFX.chime(); setTimeout(() => say('ありがとうございました。またのご来店を、お待ちしております'), 400);
  clearInterval(finish.t); finish.t = setInterval(() => { left--; const b = $('#backin'); if (b) b.textContent = `${left}秒後に はじめの画面に もどります`; if (left <= 0 || curScreen !== 'done'){ clearInterval(finish.t); if (curScreen === 'done') renderStart(); } }, 1000);
}
/* ---------- 店員を呼ぶ ---------- */
function callStaff(){
  SFX.chime(); setLamp('r'); say('店員を呼んでいます。少々お待ちください');
  dialog(`<div class="callbox"><span class="lamp big r"><i></i></span><h2>店員を 呼んでいます</h2><p>少々 お待ちください</p></div>
    <div class="btns"><button class="btn gray" data-d="cancel">呼び出しを やめる</button><button class="btn blue" data-d="staff">店員の 方は こちら</button></div>`, d => {
      SFX.tap();
      if (d === 'cancel'){ setLamp('g'); closeDlg(); return; }
      if (d === 'staff') staffLogin();
    });
}
function staffLogin(){
  let pin = '';
  const draw = () => dialog(`<h2>店員 ログイン</h2><p>店員番号（4けた）を 入れるか、店員カードを スキャナーに かざしてください</p>
    <div class="pinbox">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="spad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map(k => `<button data-d="k${k}" class="${k === 'OK' ? 'ok' : k === 'C' ? 'c' : ''}">${k === 'C' ? 'クリア' : k}</button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="back">もどる</button></div>`, d => {
      SFX.tap();
      if (d === 'back'){ LAMP === 'r' ? callStaff() : closeDlg(); return; }
      const k = d.slice(1);
      if (k === 'C') pin = ''; else if (k === 'OK'){ if (pin === String(SET.staff || '0000')){ staffMenu(); return; } SFX.err(); toast('店員番号が ちがいます'); pin = ''; } else if (pin.length < 4) pin += k;
      draw();
    });
  draw();
}
function staffMenu(){
  setLamp('g'); if (curScreen === 'scan') camStop();
  const inCart = curScreen === 'scan' && R.cart.length;
  dialog(`<h2>店員メニュー</h2><div class="smenu">
    <button data-d="ok">${IC.person()}呼び出しを 解除<small>お客さまの 画面に もどる</small></button>
    <button data-d="del" ${inCart ? '' : 'disabled'}>${IC.cart()}商品の 取り消し<small>スキャンした商品を 消す</small></button>
    <button data-d="disc" ${inCart ? '' : 'disabled'}>${IC.scan()}値引き<small>半額シール など</small></button>
    <button data-d="stop">${IC.arrowDown()}お会計を 中止<small>はじめの画面へ</small></button>
    <button data-d="set">${IC.handy()}設定<small>おとな用</small></button></div>`, d => {
      SFX.tap();
      if (d === 'ok'){ closeDlg(); resumeCam(); say('お待たせしました'); }
      else if (d === 'del') staffPick('del');
      else if (d === 'disc') staffPick('disc');
      else if (d === 'stop'){ closeDlg(); renderStart(); }
      else if (d === 'set') openAdmin();
    });
}
function resumeCam(){ if (curScreen === 'scan') startScanCam(); }
function staffPick(mode){
  const kinds = [['半額', p => Math.round(p / 2)], ['20%引', p => Math.round(p * .8)], ['50円引', p => Math.max(1, p - 50)], ['10円引', p => Math.max(1, p - 10)]];
  let sel = -1;
  const draw = () => dialog(`<h2>${mode === 'del' ? '取り消す 商品を えらぶ' : '値引きする 商品を えらぶ'}</h2><div class="slist">${R.cart.map((x, i) => `<button data-d="i${i}" class="${i === sel ? 'on' : ''}"><i>${art(x.p)}</i><span>${esc(x.p.name)}${x.p.sale ? ` <em class="saletag">${esc(x.p.sale)}</em>` : ''}</span><b>${yen(x.p.price)} ×${x.q}</b></button>`).join('')}</div>
    ${mode === 'disc' && sel >= 0 ? `<div class="dkinds">${kinds.map((k, j) => `<button class="btn orange" data-d="k${j}">${k[0]}</button>`).join('')}</div>` : ''}
    <div class="btns"><button class="btn gray" data-d="back">店員メニューへ</button></div>`, d => {
      SFX.tap();
      if (d === 'back'){ staffMenu(); return; }
      if (d[0] === 'i'){ const i = +d.slice(1); if (mode === 'del'){ const x = R.cart[i]; if (x.q > 1) x.q--; else R.cart.splice(i, 1); drawRows(); toast(`${x.p.name} を 取り消しました`); if (!R.cart.length){ staffMenu(); return; } } else sel = i; draw(); return; }
      if (d[0] === 'k' && sel >= 0){ const x = R.cart[sel], k = kinds[+d.slice(1)], base = x.p.orig || x.p.price; x.p = Object.assign({}, x.p, {orig:base, price:k[1](base), sale:k[0]}); drawRows(); SFX.beep(); toast(`${x.p.name} を ${k[0]} にしました`); sel = -1; draw(); }
    });
  draw();
}
/* ---------- タップ・ドラッグ ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-call]')){ callStaff(); return; }
  const go = t.closest('[data-go]'); if (go){ SFX.tap(); const g = go.dataset.go;
    if (g === 'scan') renderScan(); else if (g === 'loose') looseDlg(); else if (g === 'checkout') checkout(); else if (g === 'back2scan') renderScan();
    else if (g === 'camretry') startScanCam(); else if (g === 'pick') pickDlg(); else if (g === 'method'){ if (R.pay && R.pay.kind === 'cash' && R.pay.paid && !R.pay.lock){ toast(`${yen(R.pay.paid)} を お返しします`); SFX.coin(); } renderMethod(); }
    else if (g === 'cancel'){ ask('お会計を やめますか？', 'やめる', 'つづける').then(y => { if (y) renderStart(); }); }
    else if (g === 'cardcam'){ $('#cpick').innerHTML = `<div class="cam ok" id="cardcamw" style="width:300px"><div id="creader" class="reader"></div><div class="laser"></div><span class="camlabel">カードを かざす</span></div><small style="font-weight:800;color:#33475b">もう1台の「お財布アプリ」→「カード」の コードを かざす</small>`;
      R.pay.onCode = code => { if (R.pay && R.pay.st === 'insert'){ const m = code.match(/^NKCARD:(\d{10})/); if (!m){ SFX.err(); toast('カードの画面を 読んでください'); return; } R.pay.wid = m[1]; camStop(); cardInserted('cam'); } };
      camStart('creader', SET.cam, code => onScan(code)).catch(() => toast('カメラが使えません')); }
    return; }
  const m = t.closest('[data-m]'); if (m){ SFX.tap(); ({cash:payCash, card:payCard, qr:payQR})[m.dataset.m](); return; }
  const q = t.closest('[data-q]'); if (q){ SFX.tap(); const s = q.dataset.q, i = +s.slice(1), x = R.cart[i]; if (!x) return;
    if (s[0] === '+') x.q++; else if (x.q > 1) x.q--; else { ask(`「${x.p.name}」を 取り消しますか？`, '取り消す', 'やめる').then(y => { if (y){ R.cart.splice(i, 1); R.lastAdd = ''; drawRows(); } }); return; }
    R.lastAdd = ''; drawRows(); return; }
  const k = t.closest('[data-k]'); if (k){ cardKey(k.dataset.k); return; }
});
document.addEventListener('pointerdown', e => {
  const t = e.target;
  const tk = t.closest('[data-take]'); if (tk){ takeOut(tk); return; }
  const mo = t.closest('[data-money]'); if (mo && R.pay && R.pay.kind === 'cash' && !R.pay.lock){ startDrag(e, mo, +mo.dataset.money, (w, v) => cashDrop(w, v)); return; }
  const cd = t.closest('[data-card]'); if (cd && R.pay && R.pay.kind === 'card' && R.pay.st === 'insert'){ startDrag(e, cd, 1, w => { if (w === 'cslot') cardInserted('slot'); }); return; }
  const ic = t.closest('#incard'); if (ic && R.pay && R.pay.kind === 'card' && R.pay.st === 'ok'){ startDrag(e, ic, 1, () => { SFX.tap(); finish({kind:'クレジットカード', card:'****3456'}); }); ic.style.visibility = 'hidden'; return; }
  const ph = t.closest('[data-phone]'); if (ph && R.pay && R.pay.kind === 'qr' && R.pay.st === 'wait'){ startDrag(e, ph, 1, w => { if (w === 'qr') qrPay(null); }); return; }
});
/* ---------- ハンディスキャナーから ---------- */
function regPeerData(d, c){
  if (!d || d.t !== 'scan') return;
  if (curScreen === 'start') renderScan();
  if (curScreen === 'pay' && R.pay && R.pay.onCode){ R.pay.onCode(d.code); c.send({t:'res', ok:true, msg:'お支払いに 使いました'}); return; }
  if (curScreen !== 'scan'){ c.send({t:'res', ok:false, msg:'いまは 読めません'}); return; }
  const p = findProd(d.code);
  onScan(d.code);
  c.send(p ? {t:'res', ok:true, name:p.name, price:p.price} : {t:'res', ok:false, msg:'登録されていない商品です'});
}
