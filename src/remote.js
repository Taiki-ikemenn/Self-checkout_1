/* ===================== 公共料金・宅配便 ===================== */
const BILL_KINDS = [['電気料金', 'なかよし電力'], ['ガス料金', 'なかよしガス'], ['水道料金', 'なかよし市水道局'], ['携帯電話料金', 'なかよしモバイル'], ['通信販売', 'なかよし通販']];
const PCL_SIZES = [[60, 800], [80, 1000], [100, 1300], [120, 1600], [140, 1900], [160, 2200]];
const PCL_AREAS = [['県内', 0], ['関東', 100], ['遠方', 600]];
const PCL_TIMES = ['指定なし', '午前中', '14〜16時', '16〜18時', '18〜20時', '19〜21時'];
const hasBill = () => R.cart.some(x => x.p.bill);
function billItem(id, amount, k, wid){ const b = BILL_KINDS[k] || BILL_KINDS[0]; return {code:'BILL-' + id, name:`${b[0]}（${b[1]}）`, price:amount, art:'note', c:'#2f8fd8', bill:{id, kind:k, company:b[1], type:b[0], wid:wid || ''}}; }
/* ===================== クーポン ===================== */
const COUPONS = [
  {id:'A', name:'お会計から 50円引', min:300, off:s => 50},
  {id:'B', name:'お会計から 10%引', min:500, off:s => Math.floor(s * .1)},
  {id:'C', name:'お飲み物1本 30円引', arts:['bottle', 'can', 'carton', 'juicebox'], each:30, what:'お飲み物'},
  {id:'D', name:'お菓子1個 20円引', arts:['snack', 'candy', 'ice'], each:20, what:'お菓子'},
  {id:'K', name:'スピードくじ当選 100円引', min:300, off:s => 100, kuji:true}
];
const subtotal = () => R.cart.reduce((s, x) => s + (x.p.bill || x.p.parcel ? 0 : x.p.price * x.q), 0);
/* それぞれのクーポンでいくら引けるか（条件に合わないときは 0 と理由） */
function couponCalc(){
  const sub = subtotal();
  return (R.coupons || []).map(c => {
    const d = COUPONS.find(x => x.id === c.id); if (!d) return {c, d:{name:'クーポン'}, off:0, why:'ご利用いただけません'};
    if (d.min && sub < d.min) return {c, d, off:0, why:`${yen(d.min)} 以上でご利用いただけます`};
    if (d.arts){ const x = R.cart.find(x => d.arts.includes(x.p.art)); if (!x) return {c, d, off:0, why:`${d.what}が含まれていません`}; return {c, d, off:Math.min(d.each, x.p.price)}; }
    return {c, d, off:Math.min(sub, d.off(sub))};
  });
}
const couponOff = () => couponCalc().reduce((s, x) => s + x.off, 0);
function applyCoupon(id, wid){
  const d = COUPONS.find(x => x.id === id); if (!d){ SFX.err(); toast('ご利用いただけないクーポンです'); return; }
  R.coupons = R.coupons || [];
  if (R.coupons.some(c => c.id === id)){ SFX.err(); toast('このクーポンはすでに読み取り済みです'); return; }
  R.coupons.push({id, wid}); if (!R.walletId) R.walletId = wid;
  SFX.ok(); say('クーポンを、読み取りました'); drawRows();
  const g = $('#guide span'); if (g) g.textContent = `クーポン「${d.name}」`;
}
/* ===================== なかよしGO：カゴをレジに入れる ===================== */
async function goImport(wid, data){
  let items;
  if (data[0] === 'T'){ const r = await busReq('w/' + wid, {t:'goCart', tk:data.slice(1)}, 6000); items = r && r.items; if (!items){ SFX.err(); toast('お財布アプリからカゴの情報を取得できませんでした'); return; } }
  else items = data.split(',').map(s => { const [c, q] = s.split('*'); return {code:c, q:+q || 1}; });
  goAdd(wid, items);
}
function goAdd(wid, items){
  if (R.goWid === wid && R.cart.length){ SFX.err(); toast('なかよしGOのカゴはすでに登録されています'); return false; }
  let n = 0; const miss = [];
  (items || []).slice(0, 60).forEach(it => { const p = findProd(String(it.code)), q = Math.max(1, Math.min(99, Math.round(+it.q || 1))); if (p){ addProd(p, q); n += q; } else miss.push(it.code); });
  R.walletId = R.walletId || wid; R.goWid = wid;
  SFX.ok(); say('なかよしゴーの商品を、読み込みました');
  toast(`なかよしGO：${n}点を読み込みました${miss.length ? `（不明な商品が ${miss.length}こ）` : ''}`, 3000);
  if (n && !miss.length) setTimeout(() => { if (curScreen === 'scan' && !$('#ov').classList.contains('on')) checkout(); }, 1800);
  return true;
}
/* ===================== 売上の記録・レシート ===================== */
const jrnl = () => LS.get('sc:jrnl', []);
function jrnlAdd(r){ const l = jrnl(); l.unshift(r); LS.set('sc:jrnl', l.slice(0, 200)); }
function receiptHTML(r){
  const d = new Date(r.at), two = n => String(n).padStart(2, '0');
  const lines = r.items.map(x => x.orig ? `<div class="ln"><span>${esc(x.name)}${x.q > 1 ? ` ×${x.q}` : ''}</span><span>${yen(x.orig * x.q)}</span></div><div class="ln disc"><span>　割引 ${esc(x.sale)}</span><span>-${yen((x.orig - x.price) * x.q)}</span></div>` : `<div class="ln"><span>${esc(x.name)}${x.q > 1 ? ` ×${x.q}` : ''}</span><span>${yen(x.price * x.q)}</span></div>`).join('')
    + (r.bag ? `<div class="ln"><span>${esc(r.bag.name)}</span><span>${yen(r.bag.price)}</span></div>` : '')
    + (r.deals || []).filter(c => c.off).map(c => `<div class="ln disc"><span>まとめ買い割引</span><span>-${yen(c.off)}</span></div>`).join('') + (r.coupons || []).filter(c => c.off).map(c => `<div class="ln disc"><span>クーポン ${esc(c.name)}</span><span>-${yen(c.off)}</span></div>`).join('') + (r.giftOff ? `<div class="ln disc"><span>なかよし商品券</span><span>-${yen(r.giftOff)}</span></div>` : '');
  if (r.ret) return `<div class="receipt"><h3>${esc(r.store)}</h3><div style="text-align:center">${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${two(d.getHours())}:${two(d.getMinutes())}<br>レジ ${esc(r.regno)}${r.clerk ? '　担当：' + esc(r.clerk) : ''}　No.${String(r.no || 0).padStart(4, '0')}</div><hr><div style="text-align:center;font-weight:900;font-size:1.2em">【返品】</div><div style="text-align:center">元のお会計 No.${String(r.origNo || 0).padStart(4, '0')}</div><hr>${r.items.map(x => `<div class="ln"><span>${esc(x.name)}${x.q > 1 ? ` ×${x.q}` : ''}</span><span>-${yen(x.price * x.q)}</span></div>`).join('')}<hr><div class="ln tot"><span>ご返金</span><span>${yen(-r.total)}</span></div><div class="ln"><span>${esc(r.kind)}</span><span>${yen(-r.total)}</span></div><hr><div style="text-align:center">またのご来店をお待ちしております</div></div>`;
  return `<div class="receipt"><h3>${esc(r.store)}</h3><div style="text-align:center">${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${two(d.getHours())}:${two(d.getMinutes())}<br>${r.staffed ? 'レジ' : 'セルフレジ'} ${esc(r.regno)}${r.clerk ? '　担当：' + esc(r.clerk) : ''}　No.${String(r.no || 0).padStart(4, '0')}</div><hr>${lines}<hr>
    <div class="ln"><span>点数</span><span>${r.count}点</span></div><div class="ln tot"><span>合計</span><span>${yen(r.total)}</span></div><div class="ln"><span>（内消費税等</span><span>${yen(Math.floor(r.total * 8 / 108))}）</span></div><hr>
    <div class="ln"><span>${esc(r.kind)}</span><span>${yen(r.paid || r.total)}</span></div>${r.change != null ? `<div class="ln"><span>おつり</span><span>${yen(r.change)}</span></div>` : ''}${r.bokin ? `<div class="ln"><span>端数募金</span><span>${yen(r.bokin)}</span></div><div style="text-align:center">募金へのご協力ありがとうございます</div>` : ''}${r.card ? `<div class="ln"><span>カード番号</span><span>${esc(r.card)}</span></div>` : ''}
    ${r.items.filter(x => x.bill).map(x => `<hr><div class="rsec"><b>【受領証】</b><div class="ln"><span>${esc(x.bill.type)}</span><span>${yen(x.price)}</span></div><div class="ln"><span>収納先</span><span>${esc(x.bill.company)}</span></div><div class="ln"><span>払込票番号</span><span>${esc(x.bill.id)}</span></div><div class="stamp">領収済</div></div>`).join('')}${r.items.filter(x => x.parcel).map(x => `<hr><div class="rsec"><b>【宅配便 お客様控え】</b><div class="ln"><span>お問い合わせ番号</span><span>${esc(x.parcel.track)}</span></div><div class="ln"><span>サイズ・地域</span><span>${x.parcel.size}サイズ・${esc(x.parcel.area)}</span></div><div class="ln"><span>お届け日時</span><span>${esc(x.parcel.when)}</span></div><div class="ln"><span>お届け先</span><span>${esc(x.parcel.to)} 様</span></div></div>`).join('')}<hr><div style="text-align:center">お買い上げありがとうございました</div></div>`;
}
/* レジで会計が終わったら：記録して、お財布アプリへ電子レシート */
function makeRecord(info){
  const t = total(), no = (LS.get('sc:recno', 0) + 1) % 10000; LS.set('sc:recno', no);
  const r = {id:Date.now().toString(36), no, at:Date.now(), store:SET.store, regno:SET.regno,
    items:R.cart.map(x => ({code:x.p.code, name:x.p.name, price:x.p.price, orig:x.p.orig || 0, sale:x.p.sale || '', q:x.q, bill:x.p.bill || null, parcel:x.p.parcel || null})),
    bag:R.bag, coupons:couponCalc().map(x => ({id:x.c.id, name:x.d.name, off:x.off})), deals:dealCalc().filter(x => x.off).map(x => ({name:x.name, off:x.off})), gifts:(R.gifts || []).map(g => ({id:g.id, v:g.v})), giftOff:giftOff(), count:count(), total:t,
    kind:info.kind, clerk:info.clerk || '', staffed:!!info.staffed, paid:info.paid || t, change:info.change == null ? null : info.change, card:info.card || '',
    wid:R.walletId || '', go:!!R.goWid, bokin:info.bokin || 0};
  jrnlAdd(r); giftUse(r.gifts); if (!KIOSK.on) stockSold(r);
  if (r.wid) busPub('w/' + r.wid, {t:'receipt', rec:r});
  return r;
}
/* 売上の画面（レジでも店員端末でも使う） */
let SALES_VIEW = [];
function salesHTML(list){
  SALES_VIEW = list;
  const today = new Date().toDateString(), td = list.filter(r => new Date(r.at).toDateString() === today);
  const sum = td.reduce((s, r) => s + r.total, 0), top = {}, kinds = {};
  td.forEach(r => { r.items.forEach(x => top[x.name] = (top[x.name] || 0) + x.q); kinds[r.kind] = (kinds[r.kind] || 0) + r.total; });
  const tops = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5), two = n => String(n).padStart(2, '0');
  return `<div class="sales"><div class="ssum"><div><small>今日の売上</small><b class="yen">${yen(sum)}</b></div><div><small>お客さま</small><b>${td.length}人</b></div><div><small>1人あたり</small><b class="yen">${yen(td.length ? Math.round(sum / td.length) : 0)}</b></div></div>
    <div class="scols"><div><h3>よく売れた商品</h3>${tops.length ? `<ol class="stop">${tops.map(([n, q]) => `<li><span>${esc(n)}</span><b>${q}こ</b></li>`).join('')}</ol>` : '<p class="none">まだありません</p>'}</div>
    <div><h3>お支払い方法</h3>${Object.keys(kinds).length ? Object.entries(kinds).map(([k, v]) => `<div class="skind"><span>${esc(k)}</span><b class="yen">${yen(v)}</b></div>`).join('') : '<p class="none">まだありません</p>'}</div></div>
    <h3>レシート（${list.length}枚）</h3><div class="srec">${list.slice(0, 80).map((r, i) => { const d = new Date(r.at); return `<button data-rec="${i}"><span>${d.getMonth() + 1}/${d.getDate()} ${two(d.getHours())}:${two(d.getMinutes())}</span><span>${r.count}点</span><span>${esc(r.kind)}</span><b class="yen">${yen(r.total)}</b></button>`; }).join('') || '<p class="none">まだありません</p>'}</div></div>`;
}
function recDlg(r, back){
  dialog(`<div class="recwrap">${receiptHTML(r)}</div><div class="btns"><button class="btn gray" data-d="x">戻る</button></div>`, () => { SFX.tap(); back ? back() : closeDlg(); });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-rec]'); if (!b) return; const r = SALES_VIEW[+b.dataset.rec]; if (!r) return; SFX.tap(); recDlg(r, b.closest('#ov') ? localSales : null); });
/* レジ本体の「売上・履歴」 */
function localSales(){
  dialog(`<h2>売上・お会計の履歴</h2>${salesHTML(jrnl())}<div class="btns"><button class="btn gray" data-d="clr">記録を削除</button><button class="btn blue" data-d="back">店員メニューへ</button></div>`, d => {
    SFX.tap();
    if (d === 'back') staffMenu();
    if (d === 'clr') ask('売上の記録をすべて削除しますか？', '削除する', 'キャンセル').then(y => { if (y) LS.set('sc:jrnl', []); localSales(); });
  });
}
/* ハンディスキャナーが つながっているあいだは、画面のカメラを使わない */
const HANDY = {at:0, was:false};
const handyOn = () => Date.now() - HANDY.at < 25000;
function handyMark(){ HANDY.at = Date.now(); handyCheck(); }
function handyCheck(){
  const on = handyOn(); if (on === HANDY.was) return; HANDY.was = on;
  if (curScreen === 'scan') startScanCam();
  if (curScreen === 'stockin') siCam();
  if (curScreen === 'pos' && POS.phase === 'reg' && !POS.cpn) posPanel();
  if (['scan', 'pos', 'start', 'stockin'].includes(curScreen)) toast(on ? 'ハンディスキャナーが接続されました' : 'ハンディスキャナーの接続が切れました');
}
setInterval(handyCheck, 3000);
/* ===================== レジ：もう1台からのメッセージ ===================== */
const STAFF_KINDS = [['半額', p => Math.round(p / 2)], ['20%引', p => Math.round(p * .8)], ['50円引', p => Math.max(1, p - 50)], ['10円引', p => Math.max(1, p - 10)]];
function regBus(m, reply){
  if (m.role === 'handy') handyMark();
  if (m.t === 'ping') return;
  if (m.t === 'stock' || m.t === 'stockAdd' || m.t === 'stockSet') return stockBus(m, reply);
  if (m.t === 'siGet' || m.t === 'siSet') return siBus(m, reply);
  if (m.t === 'kioskDone'){ posKioskDone(m); return; }
  if (m.t === 'resvNew' || m.t === 'resvGet' || m.t === 'resvCancel') return resvBus(m, reply);
  if (m.t === 'ic') return icBus(m, reply);
  if (m.t === 'pickList' || m.t === 'pickDone') return pickBus(m, reply);
  if (m.t === 'giftNew') return giftBus(m, reply);
  if (m.t === 'announce'){ annPlay(String(m.text || '').slice(0, 200)); return reply({ok:true}); }
  if (m.t === 'ageok'){ ageOKFromCustomer(); return reply({ok:true}); }
  if (m.t === 'hello') return reply({t:'hi', store:SET.store, regno:SET.regno, mode:curScreen === 'pos' || LS.get('sc:mode', '') === 'pos' ? 'pos' : 'self'});
  if (m.t === 'scan'){
    const code = String(m.code || '');
    if (curScreen === 'game'){ gameCode(code); return reply({t:'res', ok:true, msg:'ゲームで読み取りました'}); }
    if (curScreen === 'stockin'){ const p = findProd(code); stockInCode(code); return reply(p ? {t:'res', ok:true, name:p.name, price:p.price} : {t:'res', ok:false, msg:'登録されていない商品です'}); }
    if (curScreen === 'pos'){ const p = findProd(code); posCode(code); return reply(p ? {t:'res', ok:true, name:p.name, price:withSale(p).price} : {t:'res', ok:true, msg:'読み取りました'}); }
    if (curScreen === 'games') return reply({t:'res', ok:false, msg:'ゲームを選択してください'});
    if (curScreen === 'start') renderScan();
    if (R.codeHook){ R.codeHook(code); return reply({t:'res', ok:true, msg:'読み取りました'}); }
    if (curScreen === 'pay' && R.pay && R.pay.onCode){ R.pay.onCode(code); return reply({t:'res', ok:true, msg:'お支払いに使用しました'}); }
    if (curScreen !== 'scan') return reply({t:'res', ok:false, msg:'現在は読み取りできません'});
    const p = findProd(code); onScan(code);
    return reply(p ? {t:'res', ok:true, name:p.name, price:withSale(p).price} : /^NKCPN:/.test(code) ? {t:'res', ok:true, msg:'クーポンを読み取りました'} : {t:'res', ok:false, msg:'登録されていない商品です'});
  }
  if (m.t === 'card'){
    const wid = String(m.wid || '');
    if (curScreen === 'pos') return reply(posCard(wid) ? {ok:true} : {ok:false, msg:'レジで「クレジット」が選択されてからスワイプしてください'});
    if (curScreen === 'game' && G.kind === 'card'){ const ok = gameCard(); return reply(ok ? {ok:true, game:true, n:G.n} : {ok:false, msg:'スタートまでお待ちください'}); }
    if (curScreen === 'method' && R.cart.length) payCard();
    if (curScreen === 'pay' && R.pay && R.pay.kind === 'card' && R.pay.st === 'insert'){ cardTouch(wid); return reply({ok:true}); }
    if (curScreen === 'pay' && R.pay && R.pay.kind === 'card') return reply({ok:false, msg:'レジでカードの処理中です'});
    return reply({ok:false, msg:curScreen === 'scan' && R.cart.length ? 'レジで「お会計へ進む」→「クレジットカード」を選択してください' : 'レジでお会計を進めてからスワイプしてください'});
  }
  if (m.t === 'go'){
    if (curScreen === 'start') renderScan();
    if (curScreen !== 'scan' || $('#ov').classList.contains('on')) return reply({ok:false, msg:'レジが現在受け付けできません（最初の画面かスキャン画面でお試しください）'});
    return reply(goAdd(String(m.wid || ''), m.items) ? {ok:true} : {ok:false, msg:'すでに登録されています'});
  }
  if (m.t === 'staff'){
    const c = m.cmd;
    if (c === 'age'){ R.ageOK = true; if ($('.agebox')) closeDlg(); setLamp('g'); toast('店員が年齢確認をしました'); }
    else if (c === 'clear'){ setLamp('g'); if ($('.callbox')) closeDlg(); say('お待たせしました'); }
    else if (c === 'del'){ const x = R.cart[m.i]; if (x){ if (x.q > 1) x.q--; else R.cart.splice(m.i, 1); R.lastAdd = ''; drawRows(); toast(`店員が「${x.p.name}」を取り消しました`); } }
    else if (c === 'disc'){ const x = R.cart[m.i], k = STAFF_KINDS[m.k]; if (x && k){ const base = x.p.orig || x.p.price; x.p = Object.assign({}, x.p, {orig:base, price:k[1](base), sale:k[0]}); drawRows(); SFX.beep(); toast(`店員が「${x.p.name}」を ${k[0]} にしました`); } }
    else if (c === 'stop'){ closeDlg(); renderStart(); toast('店員がお会計を中止しました'); }
    if (curScreen === 'pos') posDraw();
    return reply({ok:true});
  }
  if (m.t === 'sales') return reply({list:jrnl().slice(0, m.all ? 200 : 80)});
  if (m.t === 'catalog') return reply({set:LS.get('sc:saleset', null), sales:sales(), custom:CUSTOM().map(p => Object.assign({}, p, {img:''}))});
  if (m.t === 'setSale'){ const s = LS.get('sc:saleset', null) || Object.fromEntries(Object.entries(sales()).map(([c, v]) => [c, SALE_KINDS.findIndex(k => k[0] === v.label)])); if (m.k < 0) delete s[m.code]; else s[m.code] = m.k; LS.set('sc:saleset', s); SALE_CACHE = null; if (curScreen === 'start') renderStart(); return reply({ok:true}); }
  if (m.t === 'saleAuto'){ LS.set('sc:saleset', null); SALE_CACHE = null; if (curScreen === 'start') renderStart(); return reply({ok:true}); }
  if (m.t === 'addProd'){ const p = m.p || {}; if (!p.code || !p.name) return reply({ok:false}); const q = {code:String(p.code).slice(0, 20), name:String(p.name).slice(0, 20), price:Math.max(1, Math.min(99999, Math.round(+p.price || 0))), art:String(p.art || 'box').slice(0, 20), c:String(p.c || '#d8343a').slice(0, 9), age:!!p.age}; if (typeof p.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.img) && p.img.length < 60000) q.img = p.img; if (Array.isArray(p.codes)) q.codes = p.codes.map(String).filter(x => /^[0-9A-Za-z:-]{1,30}$/.test(x)).slice(0, 8); const old = m.old ? CUSTOM().find(x => x.code === m.old) : null; if (!q.img && m.keepImg && old && old.img) q.img = old.img; const l = CUSTOM().filter(x => x.code !== q.code && x.code !== m.old); l.push(q); LS.set('sc:prods', l); toast(`店員が「${q.name}」を ${old ? '編集' : '登録'}しました`); return reply({ok:true}); }
  if (m.t === 'delProd'){ LS.set('sc:prods', CUSTOM().filter(x => x.code !== m.code)); return reply({ok:true}); }
}
/* レジの様子を送りつづける（お客さま用画面・店員端末が見る） */
let REG_LAST = '', REG_T = 0, REG_DONE = null;
function regState(){
  const cc = couponCalc();
  const pos = curScreen === 'pos';
  return {t:'st', scr:pos ? ({reg:R.cart.length ? 'scan' : 'start', pay:'pay', done:'done'}[POS.phase]) : curScreen, staffed:pos, clerk:pos ? POS.clerk : '', ageWait:ageWait(), store:SET.store, regno:SET.regno, lamp:LAMP, closed:regClosed(), invite:Date.now() - SIGN.invite < 10000,
    items:R.cart.map(x => ({n:x.p.name, pr:x.p.price, o:x.p.orig || 0, s:x.p.sale || '', q:x.q, a:x.p.art, c:x.p.c, c2:x.p.c2, img:x.p.img && x.p.img.length < 40000 ? x.p.img : ''})),
    dl:dealCalc().filter(x => x.off).map(x => ({n:x.name, off:x.off})), cps:cc.map(x => ({n:x.d.name, off:x.off, why:x.why || ''})), bag:R.bag, total:total(), cnt:count(), last:R.lastAdd,
    pay:R.pay ? {k:R.pay.kind, st:R.pay.st || '', paid:R.pay.paid || 0} : null, done:(curScreen === 'done' || (pos && POS.phase === 'done')) ? REG_DONE : null};
}
function regStateLoop(){
  clearInterval(REG_T);
  REG_T = setInterval(() => { if (!busOK() || !['start', 'scan', 'method', 'pay', 'done', 'pos'].includes(curScreen)) return; const s = JSON.stringify(regState()); if (s === REG_LAST) return; REG_LAST = s; busPub('st/' + pairCode(), JSON.parse(s), true); }, 500);
  BUS.onUp.push(ok => { if (ok) REG_LAST = ''; });
}
/* ===================== もう1台：つなぐ画面（共通） ===================== */
function pairForm(key, title){
  return `<div class="pairbox"><h2>${title}</h2><p>レジ右上の接続番号（4桁）を入力してください</p><div class="pair"><input id="rcode" inputmode="numeric" maxlength="4" value="${esc(LS.get(key, ''))}" placeholder="1234"><button class="btn green" data-rconnect>接続</button></div><div class="st" id="rst">${busOK() ? '' : 'インターネットに接続しています…'}</div></div>`;
}
/* ===================== お客さま用画面 ===================== */
const DSP = {code:'', st:null, t:0};
function startDisplay(code){
  if (code) DSP.code = code; else DSP.code = LS.get('sc:dspcode', '');
  if (!/^\d{4}$/.test(DSP.code)) return renderDisplayPair();
  LS.set('sc:dspcode', DSP.code); DSP.st = null;
  Object.keys(BUS.subs).filter(t => t.startsWith('st/')).forEach(busUnsub);
  busSub('st/' + DSP.code, m => { if (m.t !== 'st') return; DSP.st = m; if (curScreen === 'display') drawDisplay(); else if (curScreen === 'staff') drawStaff(); });
  drawDisplay();
  clearTimeout(DSP.t); DSP.t = setTimeout(() => { if (!DSP.st && curScreen === 'display') drawDisplay(true); }, 9000);
}
function renderDisplayPair(){ $('#display').innerHTML = `<div class="dtop"><span>お客さま用画面</span><button class="hbtn" data-rmode>モード</button></div>${pairForm('sc:dspcode', 'レジと接続')}`; show('display'); }
function drawDisplay(lost){
  const s = DSP.st, el = $('#display');
  const top = `<div class="dtop"><span>${s ? esc(s.store) + (s.staffed ? '　レジ ' : '　セルフレジ ') + esc(s.regno) + (s.clerk ? '　担当：' + esc(s.clerk) : '') : 'お客さま用画面'}</span><span class="netinfo">${netDot()}${DSP.code}</span><button class="hbtn" data-rmode>モード</button></div>`;
  if (!s){ el.innerHTML = top + `<div class="dwait"><div class="spinner"></div><p>${lost ? 'レジが見つかりません。<br>レジで「レジ」の画面を開き、番号をご確認ください' : 'レジと接続しています…'}</p>${lost ? '<button class="btn gray" data-rre>番号を入力し直す</button>' : ''}</div>`; show('display'); return; }
  let body;
  if (s.closed) body = `<div class="dbig"><span class="lamp big"><i></i></span><h1>休止中</h1><p>恐れ入りますが、お隣のレジをご利用ください</p></div>`;
  else if (s.ageWait) body = s.staffed ? `<div class="dbig"><h1>年齢確認</h1><p>20歳以上の方ですか？</p><button class="btn green dage" data-dage>はい（20歳以上です）</button></div>` : `<div class="dbig"><span class="lamp big y"><i></i></span><h1>年齢確認</h1><p>店員が確認いたします。少々お待ちください</p></div>`;
  else if (s.lamp === 'r') body = `<div class="dbig"><span class="lamp big r"><i></i></span><h1>店員を呼んでいます</h1><p>少々お待ちください</p></div>`;
  else if (s.scr === 'start' || (!s.items.length && s.scr === 'scan')) body = s.invite ? `<div class="dbig"><span class="lamp big g blink"><i></i></span><h1>こちらのレジへどうぞ</h1><p>お次のお客さま、どうぞ</p></div>` : `<div class="dbig"><h1>いらっしゃいませ</h1><p>${esc(s.store)}へようこそ</p><p class="sub">商品のバーコードをスキャンしてください</p></div>`;
  else if (s.scr === 'done' && s.done) body = `<div class="dbig"><h1>ありがとうございました</h1><div class="dsum"><div><small>合計</small><b class="yen">${yen(s.done.total)}</b></div>${s.done.change != null ? `<div><small>おつり</small><b class="yen">${yen(s.done.change)}</b></div>` : ''}</div><p class="sub">${esc(s.done.kind)}</p></div>`;
  else {
    const msg = s.scr === 'method' ? 'お支払い方法をお選びください' : s.scr === 'pay' ? (s.pay && s.pay.k === 'cash' ? (s.pay.paid ? `お預かり ${yen(s.pay.paid)}` : '合計金額をご確認ください') : s.pay && s.pay.k === 'qr' ? 'お支払い用のバーコードをかざしてください' : s.pay && s.pay.k === 'card' ? 'カードでお支払いください' : 'お支払い中です') : '';
    body = `<div class="dlist">${s.items.map(x => `<div class="drow"><i>${x.img ? `<img src="${esc(x.img)}" alt="">` : art({art:x.a, c:x.c, c2:x.c2})}</i><span>${esc(x.n)}${x.s ? `<em class="saletag">${esc(x.s)}</em>` : ''}</span><span class="q">${x.q > 1 ? '×' + x.q : ''}</span><b class="yen">${yen(x.pr * x.q)}</b></div>`).join('')}
      ${s.bag ? `<div class="drow"><i>${IC.bag()}</i><span>${esc(s.bag.name)}</span><span></span><b class="yen">${yen(s.bag.price)}</b></div>` : ''}${(s.dl || []).map(c => `<div class="drow cp"><i>${IC.cart()}</i><span>まとめ買い ${esc(c.n)}</span><span></span><b class="yen">-${yen(c.off)}</b></div>`).join('')}${s.cps.map(c => `<div class="drow cp"><i>${IC.qr()}</i><span>クーポン ${esc(c.n)}${c.why ? `<small>${esc(c.why)}</small>` : ''}</span><span></span><b class="yen">-${yen(c.off)}</b></div>`).join('')}</div>
      <div class="dtot">${msg ? `<div class="dmsg">${msg}</div>` : ''}<div><small>${s.cnt}点</small><span>合計</span><b class="yen">${yen(s.total)}</b></div></div>`;
  }
  el.innerHTML = top + `<div class="dbody">${body}</div>`; show('display');
  const l = el.querySelector('.dlist'); if (l) l.scrollTop = l.scrollHeight;
}
/* ===================== 店員端末 ===================== */
const STF = {tab:'live', drawn:'', sel:-1, prevLamp:'', alarmT:0};
function startStaff(code){
  STF.tab = 'live'; STF.drawn = '';
  if (code) DSP.code = code; else DSP.code = LS.get('sc:stfcode', '');
  if (!/^\d{4}$/.test(DSP.code)){ $('#staff').innerHTML = `<div class="dtop"><span>店員端末</span><button class="hbtn" data-rmode>モード</button></div>${pairForm('sc:stfcode', '店員端末をレジと接続')}`; show('staff'); return; }
  LS.set('sc:stfcode', DSP.code); DSP.st = null;
  Object.keys(BUS.subs).filter(t => t.startsWith('st/')).forEach(busUnsub);
  busSub('st/' + DSP.code, m => { if (m.t !== 'st') return; DSP.st = m; if (curScreen === 'staff') drawStaff(); });
  drawStaff();
  clearTimeout(DSP.t); DSP.t = setTimeout(() => { if (!DSP.st && curScreen === 'staff') drawStaff(); }, 9000);
}
const SCR_NAME = {start:'待機中', scan:'商品スキャン中', method:'お支払い方法を選択中', pay:'お支払い中', done:'お会計完了'};
function drawStaff(){
  const s = DSP.st;
  if (s && s.lamp === 'r' && STF.prevLamp !== 'r') staffAlarm(true);
  if (s && s.lamp !== 'r' && STF.prevLamp === 'r') staffAlarm(false);
  STF.prevLamp = s ? s.lamp : '';
  if (STF.tab !== 'live' && STF.drawn === STF.tab && $('#stbody')){ const h = $('#sthead'); if (h) h.innerHTML = staffHead(); return; }
  STF.drawn = STF.tab;
  let body;
  if (STF.tab === 'live'){
    if (!s) body = `<div class="dwait"><div class="spinner"></div><p>レジの状態を確認しています…<br><small>レジで「レジ」の画面を開いてください</small></p><button class="btn gray" data-rre>番号を入力し直す</button></div>`;
    else {
      STF.sel = Math.min(STF.sel, s.items.length - 1);
      body = `<div class="slive"><div class="sl-items">${s.items.length ? s.items.map((x, i) => `<button class="srow ${i === STF.sel ? 'on' : ''}" data-ssel="${i}"><i>${x.img ? `<img src="${esc(x.img)}" alt="">` : art({art:x.a, c:x.c, c2:x.c2})}</i><span>${esc(x.n)}${x.s ? `<em class="saletag">${esc(x.s)}</em>` : ''}</span><b>${yen(x.pr)} ×${x.q}</b></button>`).join('') : '<p class="none">まだ商品はありません</p>'}
        <div class="sl-tot"><span>${s.cnt}点</span><b class="yen">${yen(s.total)}</b></div></div>
        <div class="sl-btns"><button class="btn ${s.lamp === 'r' ? 'red' : 'gray'}" data-scmd="clear">呼び出しを解除</button>
          <button class="btn orange" data-scmd="del" ${STF.sel >= 0 ? '' : 'disabled'}>選択した商品を取り消す</button>
          <div class="dk">${STAFF_KINDS.map((k, j) => `<button class="btn blue" data-scmd="disc" data-k="${j}" ${STF.sel >= 0 ? '' : 'disabled'}>${k[0]}</button>`).join('')}</div>
          ${s.ageWait ? '<button class="btn orange" data-scmd="age">年齢確認 OK</button>' : ''}<button class="btn gray" data-scmd="stop">お会計を中止</button><small>商品をタッチして選択してから、「取り消す」または値引きのボタンを押してください</small></div></div>`;
    }
  } else body = '<div class="dwait"><div class="spinner"></div></div>';
  $('#staff').innerHTML = `<div class="dtop"><span>店員端末</span><span id="sthead" class="sthead">${staffHead()}</span><button class="hbtn" data-rmode>モード</button></div>
    <div class="stabs">${[['live', 'レジの状態'], ['sales', '売上'], ['sale', '特売・商品']].map(([k, n]) => `<button data-stab="${k}" class="${STF.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="stbody" id="stbody">${body}</div><div class="alarm" id="alarm"></div>`;
  show('staff');
  if (STF.tab === 'sales') staffSales(); if (STF.tab === 'sale') staffSale();
}
function staffHead(){ const s = DSP.st; return `${netDot()}レジ ${DSP.code}${s ? `　<span class="lamp ${s.lamp}"><i></i></span> ${SCR_NAME[s.scr] || ''}` : '　（未接続）'}`; }
function staffAlarm(on){
  clearInterval(STF.alarmT); const a = $('#alarm');
  if (!on){ if (a) a.classList.remove('on'); return; }
  const ring = () => { SFX.chime(); try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch(e){} };
  ring(); STF.alarmT = setInterval(ring, 4000); say(`セルフレジ${DSP.st ? DSP.st.regno : ''}で、呼び出しがあります`);
  setTimeout(() => { const a2 = $('#alarm'); if (!a2) return; a2.innerHTML = `<div><span class="lamp big r"><i></i></span><h1>呼び出しがあります</h1><p>セルフレジ ${esc(DSP.st ? DSP.st.regno : '')}</p><button class="btn green" data-salarm>対応する</button></div>`; a2.classList.add('on'); }, 50);
}
async function staffCmd(cmd, extra){
  const r = await busReq('reg/' + DSP.code, Object.assign({t:'staff', cmd}, extra || {}), 4000);
  if (!r){ SFX.err(); toast('レジに届きませんでした'); return; }
  SFX.ok(); if (cmd !== 'clear') STF.sel = -1;
}
async function staffSales(){
  const b = $('#stbody'); const r = await busReq('reg/' + DSP.code, {t:'sales'}, 6000);
  if (STF.tab !== 'sales' || !$('#stbody')) return;
  $('#stbody').innerHTML = r ? `<div class="spad2"><button class="btn gray" data-stab="sales" style="float:right;padding:8px 14px;font-size:15px">更新</button>${salesHTML(r.list || [])}</div>` : `<div class="dwait"><p>レジから売上を取得できませんでした</p><button class="btn gray" data-stab="sales">もう一度</button></div>`;
}
async function staffSale(){
  const r = await busReq('reg/' + DSP.code, {t:'catalog'}, 6000);
  if (STF.tab !== 'sale' || !$('#stbody')) return;
  if (!r){ $('#stbody').innerHTML = `<div class="dwait"><p>レジから商品を取得できませんでした</p><button class="btn gray" data-stab="sale">もう一度</button></div>`; return; }
  const all = CATALOG.concat(r.custom || []), sm = r.sales || {};
  $('#stbody').innerHTML = `<div class="spad2"><div class="sbar"><b>特売の商品</b><span>${r.set ? '店員が決めた特売' : '毎日おまかせ'}</span><button class="btn gray" data-sauto ${r.set ? '' : 'disabled'}>毎日おまかせに戻す</button><button class="btn green" data-snew>商品を登録</button></div>
    <div class="slist2">${all.map(p => { const cur = sm[p.code] ? SALE_KINDS.findIndex(k => k[0] === sm[p.code].label) : -1; const isC = (r.custom || []).some(x => x.code === p.code);
      return `<div class="sitem"><i>${art(p)}</i><span>${esc(p.name)}<small>${yen(p.price)}${isC ? '　登録した商品' : ''}</small></span><div class="kinds"><button class="tog ${cur < 0 ? 'on' : ''}" data-sset="${esc(p.code)}" data-k="-1">なし</button>${SALE_KINDS.map((k, j) => `<button class="tog ${cur === j ? 'on' : ''}" data-sset="${esc(p.code)}" data-k="${j}">${k[0]}</button>`).join('')}${isC ? `<button class="tog" data-sedit="${esc(p.code)}">編集</button><button class="tog" data-sdel="${esc(p.code)}">削除</button>` : ''}</div></div>`; }).join('')}</div></div>`;
}
document.addEventListener('click', async e => {
  if (curScreen !== 'staff' && curScreen !== 'display') return;
  const t = e.target;
  if (t.closest('[data-rmode]')){ SFX.tap(); renderMode(); return; }
  if (t.closest('[data-dage]')){ SFX.ok(); busPub('reg/' + DSP.code, {t:'ageok'}); const b = t.closest('[data-dage]'); b.disabled = true; b.textContent = 'ありがとうございます'; return; }
  if (t.closest('[data-rre]')){ SFX.tap(); DSP.code = ''; LS.set(curScreen === 'staff' ? 'sc:stfcode' : 'sc:dspcode', ''); curScreen === 'staff' ? startStaff() : startDisplay(); return; }
  if (t.closest('[data-rconnect]')){ const c = ($('#rcode').value || '').trim(); if (!/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の番号を入力してください'); return; } SFX.ok(); curScreen === 'staff' ? startStaff(c) : startDisplay(c); return; }
  if (curScreen !== 'staff') return;
  const tab = t.closest('[data-stab]'); if (tab){ SFX.tap(); STF.tab = tab.dataset.stab; STF.drawn = ''; drawStaff(); return; }
  const sel = t.closest('[data-ssel]'); if (sel){ SFX.tap(); const i = +sel.dataset.ssel; STF.sel = STF.sel === i ? -1 : i; drawStaff(); return; }
  const cm = t.closest('[data-scmd]'); if (cm && !cm.disabled){ SFX.tap(); const c = cm.dataset.scmd; if (c === 'stop' && !(await ask('お会計を中止しますか？', '中止する', 'キャンセル'))) return; await staffCmd(c, {i:STF.sel, k:+(cm.dataset.k || 0)}); drawStaff(); return; }
  if (t.closest('[data-salarm]')){ SFX.tap(); clearInterval(STF.alarmT); $('#alarm').classList.remove('on'); return; }
  const ss = t.closest('[data-sset]'); if (ss){ SFX.tap(); const r = await busReq('reg/' + DSP.code, {t:'setSale', code:ss.dataset.sset, k:+ss.dataset.k}, 4000); if (!r){ SFX.err(); toast('レジに届きませんでした'); } staffSale(); return; }
  if (t.closest('[data-sauto]')){ SFX.tap(); await busReq('reg/' + DSP.code, {t:'saleAuto'}, 4000); staffSale(); return; }
  const sd = t.closest('[data-sdel]'); if (sd){ if (!(await ask('この商品を削除しますか？', '削除', 'キャンセル'))) return; await busReq('reg/' + DSP.code, {t:'delProd', code:sd.dataset.sdel}, 4000); staffSale(); return; }
  const se = t.closest('[data-sedit]'); if (se){ SFX.tap(); const r0 = await busReq('reg/' + DSP.code, {t:'catalog'}, 5000); const orig = r0 && (r0.custom || []).find(x => x.code === se.dataset.sedit); if (!orig){ SFX.err(); toast('レジから商品を取得できませんでした'); return; }
    regProdDlg(orig.code, async p => { closeDlg(); const r = await busReq('reg/' + DSP.code, {t:'addProd', p, old:orig.code, keepImg:!p.img}, 6000); r && r.ok ? toast('レジの商品を保存しました') : (SFX.err(), toast('レジに届きませんでした')); staffSale(); }, orig); return; }
  if (t.closest('[data-snew]')){ SFX.tap(); regProdDlg('', async p => { closeDlg(); const r = await busReq('reg/' + DSP.code, {t:'addProd', p}, 6000); r && r.ok ? toast('レジに登録しました') : (SFX.err(), toast('レジに届きませんでした')); staffSale(); }); return; }
});
