/* ===================== お財布アプリ（もう1台） ===================== */
const W = {id:LS.get('sc:wid', ''), tab:'pay', t:0};
if (!/^\d{10}$/.test(W.id)){ W.id = String(Math.floor(1e9 + Math.random() * 9e9)); LS.set('sc:wid', W.id); }
const wbal = () => LS.get('sc:wbal', 5000), wsetBal = v => LS.set('sc:wbal', Math.max(0, Math.round(v)));
const whist = () => LS.get('sc:whist', []);
function whistAdd(name, v, extra){ const h = whist(); h.unshift(Object.assign({name, v, at:Date.now()}, extra || {})); LS.set('sc:whist', h.slice(0, 40)); }
function newBill(){ const d = new Date(Date.now() + 14 * 864e5); return {id:Math.random().toString(36).slice(2, 10).toUpperCase(), k:Math.floor(Math.random() * BILL_KINDS.length), amount:Math.round((800 + Math.random() * 8200) / 10) * 10, due:`${d.getMonth() + 1}月${d.getDate()}日`, paid:0}; }
function wbills(){ let l = LS.get('sc:wbills', null); if (!l){ l = [newBill(), newBill()]; LS.set('sc:wbills', l); } return l; }
const CPN_WAIT = 60000;
const wcpnAt = () => LS.get('sc:wcpn2', {});
const cpnLeft = id => Math.max(0, CPN_WAIT - (Date.now() - (wcpnAt()[id] || 0)));
function renderWallet(){
  const b = wbal(), cardNo = `4980 ${W.id.slice(0, 4)} ${W.id.slice(4, 8)} ${W.id.slice(8)}00`;
  const ean = '20' + W.id, ean13 = ean + janCheck(ean), hl = whist();
  const body = {
    pay:`<div class="wcode"><small>レジのスキャナーにこの画面をかざしてください</small><div class="bc">${eanSVG(ean13)}</div><div class="qr">${qrSVG('NKPAY:' + W.id)}</div><small>レジのカメラにかざすとお支払いが完了します</small></div>`,
    card:`<div class="cswipe"><div class="swipehint">↑ 上にスワイプしてお支払い</div><div class="ccard" data-cswipe><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-family:sans-serif">なかよしカード</b><span>CREDIT</span></div><div class="chip"></div><div class="no">${cardNo}</div><div class="nm"><span>NAKAYOSHI TARO</span><span>12/30</span></div></div>
      </div>
      <div class="wcode"><small>レジで「クレジットカード」を選択してから、カードを上にスワイプしてください（タッチ決済）</small><div class="cpair"><span>レジの番号</span><input id="ccode" inputmode="numeric" maxlength="4" value="${esc(HS.code || LS.get('sc:hscode', ''))}"></div><div class="cst" id="cst"></div></div>`,
    bill:`<div class="bills">${wbills().map((b, i) => `<div class="billc ${b.paid ? 'paid' : ''}"><div class="bh"><b>${esc(BILL_KINDS[b.k][0])}</b><span>${esc(BILL_KINDS[b.k][1])}</span></div><div class="bm"><span>ご請求金額</span><b class="yen">${yen(b.amount)}</b></div><div class="bf"><span>お支払い期限 ${esc(b.due)}</span>${b.paid ? `<em>支払済み</em>` : `<button class="btn orange" data-wbill="${i}">レジで支払う</button>`}</div></div>`).join('')}
      <button class="btn gray" data-wbnew style="width:100%">新しい払込票を受け取る</button></div>`,
    ic:`<div class="ictab"><div class="iccard2" data-ictouch>${icCardSVG()}</div><div class="icbal">残高 <b class="yen">${yen(wbal())}</b></div><p>レジで「電子マネー」を選択してから、カードをタッチしてください</p><div class="cpair"><span>レジの番号</span><input id="iccode" inputmode="numeric" maxlength="4" value="${esc(HS.code || LS.get('sc:hscode', ''))}"></div><div class="cst" id="icst"></div></div>`,
    charge:`<div class="wcode"><small>チャージする金額を選択してください</small>${[1000, 3000, 5000, 10000].map(v => `<button class="btn blue" style="width:100%" data-wc="${v}">＋${v.toLocaleString()}円</button>`).join('')}</div>`,
    coupon:`<div class="cpns">${COUPONS.filter(c => !c.kuji).map(c => { const left = cpnLeft(c.id); return `<div class="cpn ${left ? 'used' : ''}"><div class="cpl"><b>${esc(c.name)}</b><small>${c.min ? yen(c.min) + ' 以上のお買い物で' : c.what + 'にご利用いただけます'}　1分に1回ご利用いただけます</small></div>${left ? `<em data-cdl="${Date.now() + left}">あと ${Math.ceil(left / 1000)}秒</em>` : `<button class="btn orange" data-wcp="${c.id}">使用する</button>`}</div>`; }).join('')}${LS.get('sc:wkuji', 0) > 0 ? `<div class="cpn kujic"><div class="cpl"><b>スピードくじ当選 100円引（${LS.get('sc:wkuji', 0)}枚）</b><small>${yen(300)} 以上のお買い物で、1回につき1枚ご利用いただけます</small></div><button class="btn orange" data-wcp="K">使用する</button></div>` : ''}${LS.get('sc:wgifts', []).map(x => `<div class="cpn kujic"><div class="cpl"><b>なかよし商品券 ${yen(x.v)}</b><small>${esc(x.store)}のレジでご利用いただけます（おつりは出ません）　No.${esc(x.id)}</small></div><button class="btn orange" data-wgift="${esc(x.id)}">使用する</button></div>`).join('')}</div>`,
    go:`<div class="wscan wgo"><div class="gohead"><b>なかよしGO</b><small>商品をカゴに入れるときにスキャンし、レジではQRコードをかざしてお支払いいただくだけです</small></div>
      <div class="camwrap"><div id="wgreader"></div><div class="laser"></div></div><div class="last" id="glast">商品のバーコードを読んでください</div>
      <div id="golist"></div></div>`,
    scan:`<div class="wscan"><div class="camwrap"><div id="wsreader"></div><div class="laser"></div></div><div class="last" id="slast">${HS.ok ? 'バーコードを読んでください' : 'レジと接続すると、読み取った商品がレジに登録されます'}</div><div class="st" id="sst">${HS.ok ? `レジ ${HS.code} と接続しています` : ''}</div>
      <div class="pair"><span>レジの番号</span><input id="scode" inputmode="numeric" maxlength="4" value="${esc(HS.code || LS.get('sc:hscode', ''))}"><button class="btn green" data-sconnect>接続</button></div></div>`,
    hist:`<div class="whist">${hl.map((h, i) => `<div ${h.rec || h.ry ? `data-wrec="${i}" class="hasrec"` : ''}><span>${esc(h.name)}${h.rec ? '<em class="rtag">レシート</em>' : ''}${h.ry ? '<em class="rtag">領収書</em>' : ''}<br><small style="color:#8a97a6">${new Date(h.at).toLocaleString('ja-JP')}</small></span>${h.v ? `<b class="yen" style="color:${h.v < 0 ? '#d93025' : '#13a05a'}">${h.v < 0 ? '−' : '＋'}${yen(Math.abs(h.v))}</b>` : `<b class="yen" style="color:#5d6b7a">${esc(h.note || '')}</b>`}</div>`).join('') || '<div>まだありません</div>'}</div>`
  }[W.tab];
  $('#wallet').innerHTML = `<div class="wtop"><span class="t">なかよしペイ</span><span class="netinfo">${netDot()}</span><button class="hbtn" data-wmode>モード</button></div>
    <div class="wbal"><small>残高</small><b class="yen">${yen(b)}</b></div>
    <div class="wtabs">${[['pay', 'お支払い'], ['ic', '電子マネー'], ['go', 'なかよしGO'], ['bill', '払込票'], ['scan', 'スキャナー'], ['card', 'カード'], ['coupon', 'クーポン'], ['charge', 'チャージ'], ['hist', '履歴']].map(([k, n]) => `<button data-wt="${k}" class="${W.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="wbody">${body}</div><div class="wpaid" id="wpaid"></div>`;
  show('wallet');
  if (W.tab === 'scan') camStart('wsreader', 'environment', code => scannerSend(code)).catch(() => { const e = $('#sst'); if (e) e.textContent = 'カメラが使えません'; });
  else if (W.tab === 'go'){ goDraw(); goCatalog(); camStart('wgreader', 'environment', code => goScan(code)).catch(() => { const e = $('#glast'); if (e) e.textContent = 'カメラが使えません'; }); }
  else camStop();
}
function walletPaid(t){
  const ov = $('#wpaid'); if (!ov) return;
  ov.innerHTML = t; ov.classList.add('on'); setTimeout(() => { ov.classList.remove('on'); if (W.tab !== 'scan' && W.tab !== 'go') renderWallet(); }, 3200);
}
function walletBus(m, reply){
  if (m.t === 'charge'){ const a = Math.max(0, Math.min(50000, Math.round(+m.amount || 0))); wsetBal(wbal() + a); whistAdd(`${String(m.store || 'お店')}（チャージ機）`, a, {kind:m.via === 'ic' ? 'ic' : 'qr'}); SFX.coin(); toast(`${yen(a)} をチャージしました`, 3000); if (curScreen === 'wallet' && W.tab !== 'scan' && W.tab !== 'go') renderWallet(); return reply({ok:true, bal:wbal()}); }
  if (m.t === 'gift' && Array.isArray(m.list)){ const l = LS.get('sc:wgifts', []); m.list.forEach(x => { if (!l.some(y => y.id === String(x.id))) l.push({id:String(x.id).slice(0, 12), v:+x.v || 0, store:String(m.store || '').slice(0, 16)}); }); LS.set('sc:wgifts', l); SFX.chime(); toast('商品券が届きました（クーポンの画面）', 3500); if (curScreen === 'wallet' && W.tab === 'coupon') renderWallet(); return; }
  if (m.t === 'kuji'){ LS.set('sc:wkuji', LS.get('sc:wkuji', 0) + 1); SFX.chime(); toast('スピードくじの当たりクーポンが届きました', 3500); if (curScreen === 'wallet' && W.tab === 'coupon') renderWallet(); return; }
  if (m.t === 'pay'){
    const amt = Math.max(0, Math.round(+m.amount || 0)), store = String(m.store || 'お店');
    if (m.kind === 'card'){ whistAdd(`${store}（クレジットカード）`, -amt, {kind:'card'}); SFX.pay(); walletPaid(`<span>カードでお支払い</span><b class="yen">${yen(amt)}</b><span>${esc(store)}</span>`); return reply({ok:true}); }
    const b = wbal();
    if (b < amt){ SFX.err(); walletPaid(`<span>残高が足りません</span><b class="yen">${yen(amt)}</b><span>チャージしてください</span>`); return reply({ok:false, bal:b}); }
    wsetBal(b - amt); whistAdd(`${store}（${m.kind === 'ic' ? '電子マネー' : 'QRコード決済'}）`, -amt, {kind:m.kind === 'ic' ? 'ic' : 'qr'}); if (m.kind === 'ic') icBeep(); else SFX.pay(); say('お支払いが完了しました');
    walletPaid(`<span>お支払い完了</span><b class="yen">${yen(amt)}</b><span>${esc(store)}　残高 ${yen(b - amt)}</span>`); return reply({ok:true, bal:b - amt});
  }
  if (m.t === 'ryoshu' && m.doc){ const dc = m.doc; whistAdd(`${String(dc.store || 'お店')}（領収書）`, 0, {note:yen(+dc.amount || 0), ry:{to:String(dc.to || '').slice(0, 20), tadashi:String(dc.tadashi || '').slice(0, 16), amount:+dc.amount || 0, at:+dc.at || Date.now(), store:String(dc.store || '').slice(0, 16), reg:String(dc.reg || '').slice(0, 20), no:+dc.no || 0}}); SFX.chime(); toast('領収書が届きました'); if (curScreen === 'wallet' && W.tab === 'hist') renderWallet(); return; }
  if (m.t === 'refund'){ const amt = Math.max(0, Math.round(+m.amount || 0)); wsetBal(wbal() + amt); whistAdd(`${String(m.store || 'お店')}（返金）`, amt); SFX.coin(); toast(`${yen(amt)} が返金されました`, 3000); if (curScreen === 'wallet' && W.tab !== 'scan' && W.tab !== 'go') renderWallet(); return; }
  if (m.t === 'goCart') return reply(m.tk && m.tk === LS.get('sc:wgotk', '') ? {items:wgo()} : {items:null});
  if (m.t === 'receipt' && m.rec && Array.isArray(m.rec.items)){
    const r = m.rec, h = whist();
    const hit = h.find(x => !x.rec && Date.now() - x.at < 180000 && -x.v === r.total);
    if (hit) hit.rec = r; else h.unshift({name:`${r.store}（${r.kind}）`, v:0, note:yen(r.total), at:Date.now(), rec:r});
    LS.set('sc:whist', h.slice(0, 40));
    if (r.go && r.wid === W.id) LS.set('sc:wgo', []);
    const bl = wbills(); let bch = false; (r.items || []).forEach(x => { if (x.bill && x.bill.wid === W.id){ const b = bl.find(y => y.id === x.bill.id); if (b && !b.paid){ b.paid = Date.now(); bch = true; } } }); if (bch) LS.set('sc:wbills', bl);
    const used = (r.coupons || []).filter(c => c.off).map(c => c.id); if (used.length){ const c = wcpnAt(); used.forEach(id => c[id] = Date.now()); LS.set('sc:wcpn2', c); if (used.includes('K')) LS.set('sc:wkuji', Math.max(0, LS.get('sc:wkuji', 0) - 1)); }
    if ((r.gifts || []).length){ const ug = r.gifts.map(x => x.id); LS.set('sc:wgifts', LS.get('sc:wgifts', []).filter(x => !ug.includes(x.id))); }
    setTimeout(() => { SFX.chime(); toast('電子レシートが届きました', 3500); if (curScreen === 'wallet' && !$('#wpaid.on') && W.tab !== 'scan' && W.tab !== 'go') renderWallet(); if (W.tab === 'go') goDraw(); }, 3400);
  }
}
document.addEventListener('click', e => {
  if (curScreen !== 'wallet') return;
  const t = e.target.closest('[data-wt]'); if (t){ SFX.tap(); W.tab = t.dataset.wt; renderWallet(); return; }
  if (e.target.closest('[data-sconnect]')){ scannerConnect(); return; }
  const c = e.target.closest('[data-wc]'); if (c){ const v = +c.dataset.wc; wsetBal(wbal() + v); whistAdd('チャージ', v); SFX.coin(); toast(`${yen(v)} チャージしました`); renderWallet(); return; }
  const wb = e.target.closest('[data-wbill]'); if (wb){ SFX.tap(); const b = wbills()[+wb.dataset.wbill]; if (!b) return; dialog(`<h2>払込票</h2><p style="font-size:18px;font-weight:900">${esc(BILL_KINDS[b.k][0])}（${esc(BILL_KINDS[b.k][1])}）　<span class="yen" style="color:#e8222e">${yen(b.amount)}</span></p><div class="qr" style="width:240px;margin:0 auto">${qrSVG('NKBILL:' + b.id + ':' + b.amount + ':' + b.k + ':' + W.id)}</div><p>有人レジで店員にこの画面をお見せください。公共料金は現金でのお支払いとなります。</p><div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, () => closeDlg()); return; }
  if (e.target.closest('[data-wbnew]')){ const l = wbills(); l.unshift(newBill()); LS.set('sc:wbills', l.slice(0, 10)); SFX.chime(); toast('新しい払込票が届きました'); renderWallet(); return; }
  const wg = e.target.closest('[data-wgift]'); if (wg){ SFX.tap(); const x = LS.get('sc:wgifts', []).find(y => y.id === wg.dataset.wgift); if (x) dialog(`<h2>なかよし商品券</h2><p style="font-size:22px;font-weight:900">${yen(x.v)}</p><div class="qr" style="width:240px;margin:0 auto">${qrSVG('NKGC:' + x.id)}</div><p>お会計の前に、レジでこのQRコードをかざしてください</p><div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, () => closeDlg()); return; }
  const cp = e.target.closest('[data-wcp]'); if (cp){ SFX.tap(); const c = COUPONS.find(x => x.id === cp.dataset.wcp); dialog(`<h2>クーポン</h2><p style="font-size:20px;font-weight:900">${esc(c.name)}</p><div class="qr" style="width:240px;margin:0 auto">${qrSVG('NKCPN:' + c.id + ':' + W.id)}</div><p>レジで商品をスキャンする際に、このQRコードをかざしてください</p><div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, () => closeDlg()); return; }
  const wr = e.target.closest('[data-wrec]'); if (wr){ const h = whist()[+wr.dataset.wrec]; if (h && h.rec){ SFX.tap(); recDlg(h.rec); } else if (h && h.ry){ SFX.tap(); dialog(`<div class="recwrap">${ryoshuHTML(h.ry)}</div><div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, () => closeDlg()); } return; }
  if (e.target.closest('[data-ictouch]')){ icTouch(); return; }
  if (e.target.closest('[data-wmode]')) renderMode();
});
setInterval(() => {
  if (curScreen !== 'wallet' || W.tab !== 'coupon') return;
  let redo = false; $$('[data-cdl]').forEach(e => { const l = +e.dataset.cdl - Date.now(); if (l <= 0) redo = true; else e.textContent = `あと ${Math.ceil(l / 1000)}秒`; });
  if (redo && !$('#ov').classList.contains('on')){ SFX.chime(); renderWallet(); }
}, 1000);
function startWallet(){ renderWallet(); busSub('w/' + W.id, walletBus); }

/* ===================== カードをスワイプしてレジへ（タッチ決済） ===================== */
const SW = {y:0, dy:0, on:false, busy:false};
document.addEventListener('pointerdown', e => { if (curScreen !== 'wallet' || W.tab !== 'card' || SW.busy) return; const c = e.target.closest('[data-cswipe]'); if (!c) return; SW.on = true; SW.y = e.clientY; SW.dy = 0; c.style.transition = 'none'; try { c.setPointerCapture(e.pointerId); } catch(_){} });
document.addEventListener('pointermove', e => { if (!SW.on) return; const c = $('[data-cswipe]'); if (!c) return; SW.dy = Math.min(0, e.clientY - SW.y); c.style.transform = `translateY(${SW.dy}px) rotate(${SW.dy / 40}deg)`; });
document.addEventListener('pointerup', e => { if (!SW.on) return; SW.on = false; const c = $('[data-cswipe]'); if (!c) return; c.style.transition = 'transform .35s'; if (SW.dy < -70) cardSwipe(c); else c.style.transform = ''; });
async function cardSwipe(c){
  const st = $('#cst'), code = ($('#ccode').value || '').trim();
  if (!/^\d{4}$/.test(code)){ c.style.transform = ''; SFX.err(); st.textContent = 'レジの番号（4桁）を入力してください'; return; }
  HS.code = code; LS.set('sc:hscode', code); SW.busy = true;
  c.style.transform = 'translateY(-120vh) rotate(-8deg)'; SFX.beep(); try { navigator.vibrate && navigator.vibrate(60); } catch(_){}
  st.textContent = 'レジに送信しています…';
  await busReady(6000);
  const r = await busReq('reg/' + code, {t:'card', wid:W.id}, 6000);
  SW.busy = false;
  if (r && r.ok && r.game){ c.style.transition = 'none'; c.style.transform = ''; st.textContent = `ゲーム中：${r.n}回`; SFX.tap(); return; }
  if (r && r.ok){ st.textContent = 'レジで処理しています…'; setTimeout(() => { const c2 = $('[data-cswipe]'); if (c2 && !$('#wpaid.on')){ c2.style.transform = ''; } }, 4000); return; }
  SFX.err(); st.textContent = r ? r.msg : (busOK() ? 'レジに届きませんでした。番号をご確認ください' : 'インターネットに接続できません'); c.style.transform = '';
}
/* ===================== なかよしGO（カゴに入れるときにスキャン） ===================== */
const GO = {cat:null};
const wgo = () => LS.get('sc:wgo', []);
function goFind(code){
  const custom = (GO.cat && GO.cat.custom) || [];
  const p = CATALOG.find(x => x.code === code) || custom.find(x => x.code === code || (x.codes || []).includes(code)); if (!p) return null;
  const sm = GO.cat ? GO.cat.sales || {} : sales(), s = sm[p.code];
  return s ? Object.assign({}, p, {orig:p.price, price:s.price, sale:s.label}) : p;
}
async function goCatalog(){ const c = HS.code || LS.get('sc:hscode', ''); if (!/^\d{4}$/.test(c) || GO.cat) return; await busReady(6000); const r = await busReq('reg/' + c, {t:'catalog'}, 5000); if (r){ GO.cat = r; if (curScreen === 'wallet' && W.tab === 'go') goDraw(); } }
function goScan(code){
  if (/^NK|^2[01]\d{11}$/.test(code)){ SFX.err(); toast('商品のバーコードを読み取ってください'); return; }
  const p = goFind(code), l = wgo(), key = p ? p.code : code, x = l.find(i => i.code === key);
  if (x) x.q++; else l.push({code:key, q:1});
  LS.set('sc:wgo', l); SFX.beep();
  const g = $('#glast'); if (g) g.textContent = p ? `${p.name}　${yen(p.price)}${p.sale ? '（' + p.sale + '）' : ''}` : `${code}（レジで確認します）`;
  goDraw();
}
function goDraw(){
  const el = $('#golist'); if (!el) return;
  const l = wgo(); let n = 0, t = 0, unk = 0;
  const rows = l.map((x, i) => { const p = goFind(x.code); n += x.q; if (p) t += p.price * x.q; else unk++;
    return `<div class="gorow"><i>${p ? art(p) : IC.scan()}</i><span>${p ? esc(p.name) : '不明な商品<small>' + esc(x.code) + '</small>'}${p && p.sale ? `<em class="saletag">${esc(p.sale)}</em>` : ''}</span><span class="gq"><button data-gq="-${i}">−</button><b>${x.q}</b><button data-gq="+${i}">＋</button></span><b class="yen">${p ? yen(p.price * x.q) : '?'}</b></div>`; }).join('');
  el.innerHTML = `<div class="golist">${rows || '<p class="none">カゴに商品はありません</p>'}</div>
    <div class="gotot"><span>${n}点</span><span>合計（目安）</span><b class="yen">${yen(t)}${unk ? '＋?' : ''}</b></div>
    <div class="gobtns"><button class="btn gray" data-gclr ${n ? '' : 'disabled'}>空にする</button><button class="btn green" data-gqr ${n ? '' : 'disabled'}>レジでお支払い</button></div>`;
}
function goQR(){
  const l = wgo(); if (!l.length) return;
  let data = l.map(x => x.code + '*' + x.q).join(',');
  if (data.length > 90){ const tk = Math.random().toString(36).slice(2, 8); LS.set('sc:wgotk', tk); data = 'T' + tk; }
  const pc = HS.code || LS.get('sc:hscode', '');
  dialog(`<h2>レジでかざしてください</h2><p>セルフレジのスキャナーにこのQRコードをかざすと、カゴの商品がすべて登録されます。あとはお支払いのみです。</p>
    <div class="qr" style="width:min(280px,70vw);margin:0 auto">${qrSVG('NKGO:' + W.id + ':' + data)}</div>
    <div class="btns"><button class="btn gray" data-d="x">閉じる</button>${/^\d{4}$/.test(pc) ? `<button class="btn blue" data-d="send">QRを使わずにレジ ${pc} へ送信</button>` : ''}</div>`, async d => {
      SFX.tap(); if (d === 'x'){ closeDlg(); return; }
      if (d === 'send'){ await busReady(6000); const r = await busReq('reg/' + pc, {t:'go', wid:W.id, items:wgo()}, 6000); if (r && r.ok){ SFX.ok(); closeDlg(); toast('レジに送信しました。レジでお支払いください', 3000); } else { SFX.err(); toast(r ? r.msg : 'レジに届きませんでした', 3000); } }
    });
}
document.addEventListener('click', e => {
  if (curScreen !== 'wallet' || W.tab !== 'go') return;
  const q = e.target.closest('[data-gq]'); if (q){ SFX.tap(); const s = q.dataset.gq, l = wgo(), x = l[+s.slice(1)]; if (!x) return; if (s[0] === '+') x.q++; else if (--x.q <= 0) l.splice(+s.slice(1), 1); LS.set('sc:wgo', l); goDraw(); return; }
  if (e.target.closest('[data-gclr]')){ ask('カゴを空にしますか？', '空にする', 'キャンセル').then(y => { if (y){ LS.set('sc:wgo', []); goDraw(); } }); return; }
  if (e.target.closest('[data-gqr]')) goQR();
});
/* ===================== ハンディスキャナー（もう1台） ===================== */
const HS = {code:'', ok:false};
function renderScanner(){
  $('#scanner').innerHTML = `<div class="top">${IC.handy()}<span style="flex:1">ハンディスキャナー</span><span class="netinfo">${netDot()}</span><button class="hbtn" data-smode>モード</button></div>
    <div class="camwrap"><div id="sreader"></div></div>
    <div class="bottom"><div class="last" id="slast">${HS.ok ? 'バーコードを読んでください' : 'レジと接続してください'}</div><div class="st" id="sst"></div>
      <div class="pair"><span>レジの番号</span><input id="scode" inputmode="numeric" maxlength="4" value="${esc(HS.code)}"><button class="btn green" data-sconnect style="padding:10px 16px;font-size:17px">接続</button></div></div>`;
  show('scanner');
  camStart('sreader', 'environment', code => scannerSend(code)).catch(() => { $('#sst').textContent = 'カメラが使えません'; });
}
async function scannerConnect(){
  const code = ($('#scode').value || '').trim(); if (!/^\d{4}$/.test(code)){ toast('4桁の番号を入力してください'); return; }
  HS.code = code; LS.set('sc:hscode', code); $('#sst').textContent = '接続しています…';
  await busReady(8000);
  const r = await busReq('reg/' + code, {t:'hello', role:'handy'}, 6000);
  if (curScreen !== 'scanner' && curScreen !== 'wallet') return;
  clearInterval(HS.pingT); HS.pingT = setInterval(() => { if (HS.ok && (curScreen === 'scanner' || (curScreen === 'wallet' && W.tab === 'scan'))) busPub('reg/' + HS.code, {t:'ping', role:'handy'}); }, 8000);
  if (r){ HS.ok = true; $('#sst').textContent = `${r.store} セルフレジ${r.regno}（${code}）と接続しました`; $('#slast').textContent = 'バーコードを読んでください'; SFX.ok(); }
  else { HS.ok = false; SFX.err(); $('#sst').textContent = busOK() ? 'レジが見つかりません。レジで「レジ」の画面を開き、番号をご確認ください' : 'インターネットに接続できません'; }
}
async function scannerSend(code){
  SFX.beep();
  if (!HS.ok){ $('#slast').textContent = `読み取りました：${code}（レジと接続してください）`; return; }
  $('#slast').textContent = '送信しています…';
  const d = await busReq('reg/' + HS.code, {t:'scan', code, role:'handy'}, 5000);
  if (!d){ SFX.err(); $('#slast').textContent = 'レジに届きませんでした'; return; }
  $('#slast').textContent = d.ok ? (d.name ? `${d.name}　${yen(d.price)}` : d.msg) : d.msg; if (!d.ok) SFX.err();
}
document.addEventListener('click', e => {
  if (curScreen !== 'scanner') return;
  if (e.target.closest('[data-sconnect]')) scannerConnect();
  if (e.target.closest('[data-smode]')){ camStop(); renderMode(); }
});

/* ===================== アップデート履歴（5件ずつ） ===================== */
function updLog(pg){
  const per = 5, pages = Math.max(1, Math.ceil(NOTES.length / per)); pg = Math.max(0, Math.min(pages - 1, pg));
  dialog(`<h2>アップデート履歴</h2><div class="ulog">${NOTES.slice(pg * per, pg * per + per).map(n => `<div><b>v${esc(n[0])}</b><small>${esc(n[1])}</small><p>${esc(n[2])}</p></div>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="back">設定に戻る</button><div class="upage"><button class="btn blue" data-d="prev" ${pg ? '' : 'disabled'}>前へ</button><span>${pg + 1} / ${pages}</span><button class="btn blue" data-d="next" ${pg < pages - 1 ? '' : 'disabled'}>次へ</button></div></div>`, d => {
      SFX.tap(); if (d === 'back') openAdmin(); else updLog(pg + (d === 'next' ? 1 : -1));
    });
}
/* ===================== バックアップ ===================== */
function backupSave(){
  const data = {}; for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (k && k.startsWith('sc:')) data[k] = localStorage.getItem(k); }
  const d = new Date(), two = n => String(n).padStart(2, '0'), name = `nakayoshi-selfreg-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify({app:'nakayoshi-selfreg', version:VERSION, at:d.toISOString(), data}, null, 1)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  SFX.ok(); toast(`バックアップを保存しました（${Object.keys(data).length}項目）`, 3000);
}
document.addEventListener('change', e => {
  if (e.target.id !== 'bkfile') return; const f = e.target.files && e.target.files[0]; if (!f) return;
  const rdr = new FileReader();
  rdr.onload = () => {
    let j; try { j = JSON.parse(rdr.result); } catch(_){ j = null; }
    if (!j || j.app !== 'nakayoshi-selfreg' || !j.data || typeof j.data !== 'object'){ SFX.err(); toast('バックアップのファイルではありません', 3000); return; }
    const keys = Object.keys(j.data).filter(k => k.startsWith('sc:') && typeof j.data[k] === 'string');
    ask(`${new Date(j.at).toLocaleString('ja-JP')} のバックアップ（${keys.length}項目）から復元しますか？ 今のデータは置き換えられます。`, '復元する', 'キャンセル').then(y => {
      if (!y){ openAdmin(); return; }
      const old = []; for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (k && k.startsWith('sc:')) old.push(k); }
      old.forEach(k => localStorage.removeItem(k)); keys.forEach(k => localStorage.setItem(k, j.data[k]));
      SFX.ok(); toast('復元しました。再読み込みします', 2000); setTimeout(() => location.reload(), 1200);
    });
  };
  rdr.readAsText(f);
});
/* ===================== 設定（店名を 2回タップ） ===================== */
/* 接続番号の変更（ほかのレジで使われていないか確認してから） */
async function pairSave(){
  const nv = ($('#aPair').value || '').trim(), old = pairCode();
  if (!/^\d{4}$/.test(nv)){ SFX.err(); toast('4桁の数字を入力してください'); return; }
  if (nv === old){ toast('同じ番号です'); return; }
  const b = $('[data-d="pairsave"]'); if (b){ b.disabled = true; b.textContent = '確認しています…'; }
  const online = await busReady(5000);
  const used = online ? await busReq('reg/' + nv, {t:'hello'}, 3500) : null;
  if (used){ SFX.err(); toast(`接続番号 ${nv} は、ほかのレジ（${used.store} レジ ${used.regno}）で使われています`, 4000); openAdmin(); return; }
  if (!online && !(await ask('インターネットに接続していないため、ほかのレジで使われているか確認できません。変更しますか？', '変更する', 'キャンセル'))){ openAdmin(); return; }
  const live = !!BUS.subs['reg/' + old];
  busUnsub('reg/' + old); LS.set('sc:pair', nv);
  if (live){ busSub('reg/' + nv, regBus); REG_LAST = ''; }
  SFX.ok(); toast(`接続番号を ${nv} に変更して保存しました。もう1台では新しい番号を入力してください`, 4000); openAdmin();
  $$('.netinfo b').forEach(e => { if (e.textContent === old) e.textContent = nv; });
}
/* 設定の入力は その場で保存 */
document.addEventListener('change', e => {
  const id = e.target.id; if (!['aStore', 'aReg', 'aStaff', 'aBack'].includes(id)) return;
  if (id === 'aStore') SET.store = (e.target.value || 'なかよしマート').trim().slice(0, 16);
  if (id === 'aReg') SET.regno = (e.target.value || '01').trim().slice(0, 3);
  if (id === 'aStaff') SET.staff = ((e.target.value || '').replace(/\D/g, '') + '0000').slice(0, 4);
  if (id === 'aBack') SET.back = Math.max(3, Math.min(30, +e.target.value || 5));
  saveSet(); toast('保存しました');
});
const pairCode = () => { let c = LS.get('sc:pair', ''); if (!/^\d{4}$/.test(c)){ c = String(1000 + Math.floor(Math.random() * 9000)); LS.set('sc:pair', c); } return c; };
let tapT = 0;
document.addEventListener('pointerup', e => { if (!e.target.closest('[data-logo]')) return; const now = Date.now(); if (now - tapT < 450){ tapT = 0; SFX.ok(); openAdmin(); } else tapT = now; });
function openAdmin(){
  camStop();
  const url = location.origin + location.pathname + '#scanner/' + pairCode();
  const draw = () => dialog(`<h2>設定</h2><div class="adm">
    <div class="rowa"><span class="lab">バージョン</span>v${VERSION}<button class="btn blue" style="font-size:16px;padding:10px 14px" data-d="upd">アップデートを確認</button><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="ulog">アップデート履歴</button></div>
    <div class="rowa"><span class="lab">バックアップ</span><button class="btn blue" style="font-size:16px;padding:10px 14px" data-d="bk">すべてのデータを保存</button><label class="btn gray" style="font-size:16px;padding:10px 14px;cursor:pointer">バックアップから復元<input type="file" id="bkfile" accept="application/json,.json" hidden></label><small style="font-weight:700;color:#5d6b7a">商品・売上・設定・ランキングなど、この端末のデータをファイルに保存します</small></div>
    <div class="rowa"><span class="lab">音</span><button class="tog ${SET.sound ? 'on' : ''}" data-d="sound">${SET.sound ? 'オン' : 'オフ'}</button><span class="lab" style="min-width:auto">声</span><button class="tog ${SET.voice ? 'on' : ''}" data-d="voice">${SET.voice ? 'オン' : 'オフ'}</button></div>
    <div class="rowa"><span class="lab">カメラ</span><button class="tog ${SET.cam === 'user' ? 'on' : ''}" data-d="camu">前（画面側）</button><button class="tog ${SET.cam === 'environment' ? 'on' : ''}" data-d="came">後ろ</button></div>
    <div class="rowa"><span class="lab">有人レジのカメラ</span>商品<button class="tog ${(SET.posItemCam || 'user') === 'user' ? 'on' : ''}" data-d="piu">前</button><button class="tog ${SET.posItemCam === 'environment' ? 'on' : ''}" data-d="pie">後ろ</button>　QRコード決済<button class="tog ${(SET.posPayCam || 'environment') === 'environment' ? 'on' : ''}" data-d="ppe">後ろ</button><button class="tog ${SET.posPayCam === 'user' ? 'on' : ''}" data-d="ppu">前</button>　クーポン<button class="tog ${(SET.posCpnCam || 'environment') === 'environment' ? 'on' : ''}" data-d="pce">後ろ</button><button class="tog ${SET.posCpnCam === 'user' ? 'on' : ''}" data-d="pcu">前</button></div>
    <div class="rowa"><span class="lab">カメラのズーム</span>${[1, 1.5, 2, 3].map(z => `<button class="tog ${(SET.zoom == null ? 2 : SET.zoom) === z ? 'on' : ''}" data-d="zm${z}">${z}倍</button>`).join('')}<small style="font-weight:700;color:#5d6b7a">${CAM.zoomMax ? 'このカメラは ' + CAM.zoomMax + '倍まで' : 'ズームに対応していないカメラでは1倍のままです'}</small></div>
    <div class="rowa"><span class="lab">カメラの左右</span><button class="tog ${SET.mirror !== false ? 'on' : ''}" data-d="mir1">鏡のように反転</button><button class="tog ${SET.mirror === false ? 'on' : ''}" data-d="mir0">そのまま</button></div>
    <div class="rowa"><span class="lab">音量</span><input type="range" id="aVol" min="0" max="100" step="5" value="${SET.vol == null ? 80 : SET.vol}" style="flex:1;max-width:320px"><b id="aVolT" style="min-width:56px">${SET.vol == null ? 80 : SET.vol}</b></div>
    <div class="rowa"><span class="lab">お店の名前</span><input id="aStore" value="${esc(SET.store)}" maxlength="16"><span class="lab" style="min-width:auto">レジ番号</span><input id="aReg" value="${esc(SET.regno)}" maxlength="3" style="width:70px"></div>
    <div class="rowa"><span class="lab">店員番号（4桁）</span><input id="aStaff" inputmode="numeric" maxlength="4" value="${esc(SET.staff || '0000')}" style="width:110px"><small style="font-weight:700;color:#5d6b7a">「店員を呼ぶ」→「店員の方はこちら」で使用します</small></div>
    <div class="rowa"><span class="lab">完了後に戻るまで</span><input id="aBack" type="number" min="3" max="30" value="${SET.back}" style="width:90px">秒</div>
    <div class="rowa"><span class="lab">接続番号（レジの番号）</span><input id="aPair" inputmode="numeric" maxlength="4" value="${pairCode()}" style="width:110px;font-size:24px;letter-spacing:.15em;text-align:center"><button class="btn blue" style="font-size:16px;padding:10px 14px" data-d="pairsave">変更して保存</button><small style="font-weight:700;color:#5d6b7a">ほかのレジで使われていない番号に変更できます</small></div>
    <div class="rowa"><span class="lab">ハンディスキャナー</span>レジの番号 <b style="font-size:28px;letter-spacing:.2em">${pairCode()}</b><span style="width:110px;display:inline-block">${qrSVG(url)}</span><small>ハンディスキャナー・お客さま用画面・店員端末は、この番号で接続します（ハンディスキャナーはQRコードでも接続できます）</small></div>
    <div class="rowa"><span class="lab">まとめ買い割引</span><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="deals">まとめ買い割引の設定</button><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="extras">値引きシール・募金・くじ</button><small style="font-weight:700;color:#5d6b7a">「2個で200円」「3個買うと1個無料」など</small></div>
    <div class="rowa"><span class="lab">タバコの番号</span><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="tbc">番号ごとの名前と価格</button><small style="font-weight:700;color:#5d6b7a">有人レジで番号を入力して「タバコ」キー</small></div>
    <div class="rowa"><span class="lab">登録した商品</span><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="newp">商品を登録</button><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="print">バーコードを印刷</button></div>
    <div class="plist">${CUSTOM().map((p, i) => `<div><i>${art(p)}</i><span>${esc(p.name)}</span><code>${esc(p.code)}${(p.codes || []).length ? ` ほか${p.codes.length}こ` : ''}</code><span class="sp"></span><b class="yen">${yen(p.price)}</b><button class="tog" data-d="edit${i}">編集</button><button class="tog" data-d="del${i}">削除</button></div>`).join('') || '<div>まだありません（お手持ちの商品のバーコードを登録できます）</div>'}</div>
    <div class="rowa"><span class="lab">モード</span><button class="tog" data-d="mode">モード選択</button></div>
    </div><div class="btns"><button class="btn green" data-d="close">閉じる</button></div>`, d => {
      SFX.tap();
      if (d === 'sound'){ SET.sound = !SET.sound; } else if (d === 'voice'){ SET.voice = !SET.voice; } else if (d.startsWith('zm')) SET.zoom = +d.slice(2); else if (d === 'pie') SET.posItemCam = 'environment'; else if (d === 'piu') SET.posItemCam = 'user'; else if (d === 'ppu') SET.posPayCam = 'user'; else if (d === 'ppe') SET.posPayCam = 'environment'; else if (d === 'pce') SET.posCpnCam = 'environment'; else if (d === 'pcu') SET.posCpnCam = 'user'; else if (d === 'mir1') SET.mirror = true; else if (d === 'mir0') SET.mirror = false; else if (d === 'camu') SET.cam = 'user'; else if (d === 'came') SET.cam = 'environment';
      else if (d === 'upd'){ checkUpdate(true); return; } else if (d === 'pairsave'){ pairSave(); return; } else if (d === 'tbc'){ tobaccoDlg(); return; } else if (d === 'deals'){ dealsDlg(); return; } else if (d === 'extras'){ extrasDlg(); return; } else if (d === 'ulog'){ updLog(0); return; } else if (d === 'bk'){ backupSave(); return; } else if (d === 'newp'){ regProdDlg('', () => openAdmin()); return; } else if (d === 'print'){ closeDlg(); renderPrint(); return; }
      else if (d === 'mode'){ closeDlg(); renderMode(); return; } else if (d.startsWith('edit')){ const p = CUSTOM()[+d.slice(4)]; if (p) regProdDlg(p.code, () => openAdmin(), p); return; } else if (d.startsWith('del')){ const l = CUSTOM(); l.splice(+d.slice(3), 1); LS.set('sc:prods', l); }
      else if (d === 'close'){ SET.staff = (($('#aStaff').value || '').replace(/\D/g, '') + '0000').slice(0, 4); SET.store = ($('#aStore').value || 'なかよしマート').trim(); SET.regno = ($('#aReg').value || '01').trim(); SET.back = Math.max(3, Math.min(30, +$('#aBack').value || 5)); saveSet(); closeDlg(); if (curScreen === 'pos') renderPos(); else if (curScreen === 'scan') renderScan(); else renderStart(); return; }
      saveSet(); draw();
    });
  draw();
}
document.addEventListener('input', e => { if (e.target.id !== 'aVol') return; SET.vol = +e.target.value; saveSet(); const t = $('#aVolT'); if (t) t.textContent = SET.vol; });
document.addEventListener('change', e => { if (e.target.id === 'aVol'){ SFX.beep(); say('音量を変えました'); } });
/* 商品を登録 */
function regProdDlg(code, done, edit){
  const cols = ['#d8343a', '#ff9a1f', '#f2c21b', '#3e9b4f', '#2f8fd8', '#8e44ad', '#f06fa0', '#6b3d1e', '#7a8794'];
  let a = 'box', c = cols[0], img = '', codes = [code || ''], f = {name:'', price:'100'}, priceTouched = false, camOn = false, usedCam = false, age = !!(edit && edit.age);
  if (edit){ codes = [edit.code].concat(edit.codes || []); f = {name:edit.name, price:String(edit.price)}; priceTouched = true; c = edit.c || c; if (edit.img){ img = edit.img; a = 'img'; } else a = edit.art || 'box'; }
  else if (isBookCode(code)){ a = 'book'; c = '#2f8fd8'; f.name = '本'; }
  const auto = () => { const bp = bookPrice(codes); if (bp && !priceTouched) f.price = String(bp); };
  auto();
  const keep = () => { if (!$('#pn')) return; codes = $$('.pcx').map(e => e.value.trim()); f = {name:$('#pn').value, price:$('#pp').value}; };
  const stopCam = () => { if (camOn){ camOn = false; camStop(); } };
  const draw = () => {
    dialog(`<h2>${edit ? '商品を編集' : '商品を登録'}</h2><div class="adm">
    <div class="rowa" style="align-items:flex-start"><span class="lab">バーコード<small style="display:block;font-size:12px;color:#5d6b7a">複数登録できます</small></span><div class="pcodes2">${codes.map((x, i) => `<div><input class="pcx" inputmode="numeric" value="${esc(x)}" placeholder="13桁など">${codes.length > 1 ? `<button class="tog" data-d="rc${i}">削除</button>` : ''}</div>`).join('')}
      <div><button class="tog" data-d="addc">＋ 入力して追加</button><button class="tog" data-d="camc">${camOn ? 'カメラを止める' : 'カメラで読んで追加'}</button></div>
      ${camOn ? `<div class="cam ok" style="width:min(340px,70vw);height:200px;max-height:none"><div id="rpreader" class="reader"></div><div class="laser"></div><span class="camlabel">追加するバーコード</span></div>` : ''}
      ${codes.some(isBookCode) ? '<small class="bookhint">書籍は裏表紙の上下2段のバーコードを両方登録すると、どちらを読み取っても登録されます。下段（192…）から価格が自動で入力されます。</small>' : ''}</div></div>
    <div class="rowa"><span class="lab">商品名</span><input id="pn" maxlength="20" value="${esc(f.name)}" placeholder="例：ノート"></div>
    <div class="rowa"><span class="lab">年齢確認</span><button class="tog ${age ? 'on' : ''}" data-d="age">年齢確認が必要な商品</button></div>
    <div class="rowa"><span class="lab">価格（円）</span><input id="pp" type="number" min="1" max="99999" value="${esc(f.price)}" style="width:120px"></div>
    <div class="rowa"><span class="lab">絵</span>
      <label class="tog artimg ${a === 'img' ? 'on' : ''}">${img ? `<img src="${img}" alt="">` : ''}写真・画像を選択<input type="file" id="pf" accept="image/*" hidden></label>
      <button class="tog ${a === 'none' ? 'on' : ''}" data-d="a:none">なし</button></div>
    <div class="artgrid">${ART_GROUPS.map(([g, l]) => `<div class="artsec">${g}</div>` + l.map(x => `<button class="tog ${x === a ? 'on' : ''}" data-d="a:${x}"><span>${ART[x](c)}</span></button>`).join('')).join('')}</div>
    <div class="rowa"><span class="lab">色</span>${cols.map(x => `<button class="tog ${x === c ? 'on' : ''}" data-d="c:${x}" style="width:40px;height:40px;padding:0;background:${x}"></button>`).join('')}</div></div>
    <div class="btns"><button class="btn gray" data-d="x">キャンセル</button><button class="btn green" data-d="ok">${edit ? '保存する' : '登録する'}</button></div>`, d => {
      keep();
      if (d.startsWith('a:')){ SFX.tap(); a = d.slice(2); draw(); return; }
      if (d.startsWith('c:')){ SFX.tap(); c = d.slice(2); if (a === 'img' || a === 'none') a = 'box'; draw(); return; }
      if (d === 'age'){ SFX.tap(); age = !age; draw(); return; }
      if (d === 'addc'){ SFX.tap(); codes.push(''); draw(); const l = $$('.pcx'); l[l.length - 1].focus(); return; }
      if (d.startsWith('rc')){ SFX.tap(); codes.splice(+d.slice(2), 1); draw(); return; }
      if (d === 'camc'){ SFX.tap(); if (camOn){ stopCam(); draw(); return; } camOn = true; usedCam = true; draw(); return; }
      if (d === 'x'){ stopCam(); closeDlg(); if (usedCam && curScreen === 'scan') startScanCam(); return; }
      if (d === 'ok'){
        const list = [...new Set(codes.map(x => x.trim()).filter(Boolean))];
        const p = {code:list[0] || '', codes:list.slice(1), name:f.name.trim(), price:Math.max(1, Math.min(99999, Math.round(+f.price || 0))), art:a === 'img' ? 'box' : a, c, age};
        if (a === 'img' && img) p.img = img;
        if (!p.code || !p.name){ SFX.err(); toast('バーコードと商品名を入れてください'); return; }
        stopCam();
        const l = CUSTOM().filter(x => !list.includes(x.code) && !(edit && x.code === edit.code)); if (edit){ const i = CUSTOM().findIndex(x => x.code === edit.code); l.splice(Math.max(0, Math.min(l.length, i)), 0, p); } else l.push(p); LS.set('sc:prods', l);
        if (!CUSTOM().some(x => x.code === p.code)){ SFX.err(); toast('保存できませんでした（画像の容量が上限に達している可能性があります）'); return; }
        SFX.ok(); toast(edit ? '保存しました' : list.length > 1 ? `登録しました（バーコード ${list.length}こ）` : '登録しました'); done(p);
        if (usedCam && curScreen === 'scan' && !$('#ov').classList.contains('on')) startScanCam();
      }
    });
    $('#pp').oninput = () => { priceTouched = true; };
    $$('.pcx').forEach(e => e.onchange = () => { keep(); const before = f.price; auto(); if (f.price !== before) $('#pp').value = f.price; });
    if (camOn) camStart('rpreader', SET.cam, x => { keep(); if (codes.includes(x)){ SFX.err(); toast('そのバーコードはすでに登録されています'); return; } SFX.beep(); if (codes.length === 1 && !codes[0]) codes[0] = x; else codes.push(x); if (isBookCode(x) && a === 'box'){ a = 'book'; if (!f.name) f.name = '本'; } auto(); stopCam(); draw(); toast('バーコードを追加しました'); }).catch(() => { camOn = false; toast('カメラが使えません'); });
    $('#pf').onchange = e => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      keep();
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const S = 200, cv = document.createElement('canvas'), k = Math.min(im.width, im.height), g = cv.getContext('2d');
        cv.width = cv.height = S; g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
        g.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, S, S);
        img = cv.toDataURL('image/jpeg', .8); a = 'img'; URL.revokeObjectURL(u); SFX.ok(); draw();
      };
      im.onerror = () => { URL.revokeObjectURL(u); SFX.err(); toast('この画像は読み込めませんでした'); };
      im.src = u;
    };
  };
  draw();
}
/* ===================== バーコード印刷 ===================== */
function renderPrint(){
  camStop();
  const all = CATALOG.concat(CUSTOM().filter(p => /^\d{13}$/.test(p.code)));
  $('#print').innerHTML = `<div class="bar"><button class="btn gray" data-pr="back" style="font-size:16px;padding:10px 14px">戻る</button><b style="flex:1">商品カード（切り取ってお使いください。QRコードのほうが読み取りやすくなっています）</b><button class="btn blue" data-pr="print" style="font-size:16px;padding:10px 14px">印刷する</button></div>
    <div class="cards big"><div class="pcard staffc"><b>店員カード</b><span class="pqr">${qrSVG('NKSTAFF')}</span><small>かざすと店員メニューを表示</small></div>${all.map(p => `<div class="pcard"><div class="ptop"><i>${art(p)}</i><div><b>${esc(p.name)}</b><small>${yen(p.price)}</small></div><span class="pqr">${qrSVG(p.code)}</span></div>${eanSVG(p.code)}</div>`).join('')}</div>`;
  show('print'); document.body.style.overflow = 'auto';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pr]'); if (!b) return; if (b.dataset.pr === 'print') window.print(); else { document.body.style.overflow = ''; renderMode(); } });
/* ===================== モード ===================== */
function renderMode(){
  camStop();
  $('#mode').innerHTML = `${hdr()}<div class="main">
    <button data-mode="register">${IC.scan()}レジ<small>iPadでセルフレジ</small></button>
    <button data-mode="wallet">${IC.phone()}お財布アプリ<small>もう1台で QR決済・カード</small></button>
    <button data-mode="scanner">${IC.handy()}ハンディスキャナー<small>もう1台のカメラで読み取ってレジへ送信</small></button>
    <button data-mode="display">${IC.person()}お客さま用画面<small>もう1台に商品と合計を表示</small></button>
    <button data-mode="staff">${IC.bell()}店員端末<small>呼び出し・売上・特売を管理</small></button>
    <button data-mode="pos">${IC.cash()}有人レジ<small>店員がスキャンしてお会計</small></button>
    <button data-mode="kiosk">${IC.card()}精算機<small>セミセルフ：有人レジの次にお支払い</small></button>
    <button data-mode="stockin">${IC.scan()}在庫登録<small>レジと別の端末で、読み取って個数を入力</small></button>
    <button data-mode="stock">${IC.handy()}品出し・棚卸し<small>在庫を数える店員のお仕事</small></button>
    <button data-mode="netresv">${IC.phone()}ネット予約<small>スマートフォンで予約して、後日レジでお受け取り</small></button>
    <button data-mode="checker">${IC.scan()}プライスチェッカー<small>バーコードをかざして価格を確認</small></button>
    <button data-mode="charge">${IC.cash()}チャージ機<small>なかよしペイ・なかよしICに現金でチャージ</small></button>
    <button data-mode="pick">${IC.cart()}ネットスーパー ピッキング<small>ネットのご注文の商品をカゴに集める</small></button>
    <button data-mode="service">${IC.person()}サービスカウンター<small>商品券・両替・落とし物・店内放送</small></button>
    <button data-mode="hq">${IC.printer()}本部 売上分析<small>つないだレジの売上をまとめて分析</small></button>
    <button data-mode="games">${IC.scan()}ミニゲーム<small>スキャン競争・カードスライド・商品探し</small></button>
    <button data-mode="print">${IC.printer()}バーコード印刷<small>商品カードを印刷</small></button></div>
    <div style="text-align:center;padding:0 0 20px;color:#5d6b7a;font-weight:700">v${VERSION}　モードの変更は、レジのお店の名前を2回タップ →「モード選択」</div>`;
  show('mode');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; SFX.tap(); go(b.dataset.mode); });
function go(m, arg){
  if (m !== 'kiosk' && typeof stopKiosk === 'function') stopKiosk();
  ac();
  if (m !== 'print') LS.set('sc:mode', m);
  if (m === 'register'){ renderStart(); busSub('reg/' + pairCode(), regBus); regStateLoop(); }
  else if (m === 'display') startDisplay(arg);
  else if (m === 'staff') startStaff(arg);
  else if (m === 'kiosk') startKiosk(arg);
  else if (m === 'checker') startChecker(arg);
  else if (m === 'netresv') startNetResv(arg);
  else if (m === 'stock') startStock(arg);
  else if (m === 'stockin') startStockIn(arg);
  else if (['charge', 'hq', 'pick', 'service'].includes(m)) startM2(m, arg);
  else if (m === 'pos'){ renderPos(); busSub('reg/' + pairCode(), regBus); regStateLoop(); }
  else if (m === 'games'){ renderGames(); busSub('reg/' + pairCode(), regBus); }
  else if (m === 'wallet') startWallet();
  else if (m === 'scanner'){ if (arg) HS.code = arg; else HS.code = LS.get('sc:hscode', ''); renderScanner(); if (arg) setTimeout(scannerConnect, 300); }
  else if (m === 'print') renderPrint();
  else renderMode();
}
