/* ===================== ネット予約（スマートフォン） ===================== */
const NR = {code:'', tab:'shop', prods:null, cart:{}, f:{day:1, time:0, name:''}};
const NR_TIMES = ['午前中', '12〜15時', '15〜18時', '18時以降'];
const myResv = () => LS.get('sc:myresv', []);
function startNetResv(code){
  NR.code = code || LS.get('sc:nrcode', '');
  if (!/^\d{4}$/.test(NR.code)){ $('#netresv').innerHTML = `<div class="dtop"><span>ネット予約</span><button class="hbtn" data-nrmode>モード選択</button></div>${pairForm('sc:nrcode', 'お店と接続')}`; show('netresv'); return; }
  LS.set('sc:nrcode', NR.code); NR.cart = LS.get('sc:nrcart', {}); nrLoad();
}
async function nrLoad(){
  nrDraw(true); await busReady(6000);
  const r = await busReq('reg/' + NR.code, {t:'stock'}, 6000);
  NR.prods = r ? r.prods.concat(LOOSE_ALL.map(p => ({code:p.code, name:p.name, price:p.price, art:p.art, c:p.c}))) : null;
  if (curScreen === 'netresv') nrDraw();
}
const nrFind = c => NR.prods && NR.prods.find(p => p.code === c);
function nrDraw(loading){
  const top = `<div class="dtop"><span>なかよしマート ネット予約</span><span class="netinfo">${netDot()}</span><button class="hbtn" data-nrmode>モード選択</button></div>`;
  if (!NR.prods){ $('#netresv').innerHTML = top + `<div class="dwait">${loading ? '<div class="spinner"></div><p>お店の商品を読み込んでいます…</p>' : '<p>お店に接続できませんでした。<br>レジで「レジ」か「有人レジ」の画面を開き、番号をご確認ください</p><button class="btn gray" data-nrre>もう一度</button> <button class="btn gray" data-nrreset>番号を入力し直す</button>'}</div>`; show('netresv'); return; }
  const n = Object.values(NR.cart).reduce((s, q) => s + q, 0), t = Object.entries(NR.cart).reduce((s, [c, q]) => s + ((nrFind(c) || {}).price || 0) * q, 0);
  const tabs = `<div class="stabs">${[['shop', '商品を選ぶ'], ['cart', `予約内容${n ? `（${n}）` : ''}`], ['mine', '予約の確認']].map(([k, l]) => `<button data-nrt="${k}" class="${NR.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  let body;
  if (NR.tab === 'shop') body = `<div class="spad2"><p class="nrlead">ご予約いただいた商品は、後日お店のレジでお受け取り・お支払いいただけます。</p><div class="nrgrid">${NR.prods.map(p => `<div class="nrp"><i>${art(p)}</i><b>${esc(p.name)}</b><span class="yen">${yen(p.price)}</span><div class="gq"><button data-nrq="-${esc(p.code)}" ${NR.cart[p.code] ? '' : 'disabled'}>−</button><b>${NR.cart[p.code] || 0}</b><button data-nrq="+${esc(p.code)}">＋</button></div></div>`).join('')}</div></div>
    ${n ? `<div class="nrbar"><span>${n}点　<b class="yen">${yen(t)}</b></span><button class="btn green" data-nrt="cart">予約内容へ進む</button></div>` : ''}`;
  else if (NR.tab === 'cart') body = `<div class="spad2">${n ? Object.entries(NR.cart).map(([c, q]) => { const p = nrFind(c) || {name:c, price:0}; return `<div class="krow"><i>${p.art ? art(p) : ''}</i><span>${esc(p.name)}<small>${yen(p.price)}</small></span><span class="gq"><button data-nrq="-${esc(c)}">−</button><b>${q}</b><button data-nrq="+${esc(c)}">＋</button></span></div>`; }).join('') + `
      <div class="nrform"><h3>お受け取り</h3><div class="nrrow">${[1, 2, 3, 7].map(d => `<button class="tog ${NR.f.day === d ? 'on' : ''}" data-nrd="${d}">${d === 1 ? '明日' : dayLabel(d)}</button>`).join('')}</div>
      <div class="nrrow">${NR_TIMES.map((x, i) => `<button class="tog ${NR.f.time === i ? 'on' : ''}" data-nrtm="${i}">${x}</button>`).join('')}</div>
      <h3>お名前</h3><input id="nrname" maxlength="12" value="${esc(NR.f.name)}" placeholder="例：なかよし花子">
      <div class="nrsum"><span>合計（${n}点）</span><b class="yen">${yen(t)}</b></div><small>お支払いはお受け取りの際に、お店のレジでお願いいたします。</small>
      <button class="btn green" data-nrok style="width:100%">この内容で予約する</button></div>` : '<p class="none">商品が選択されていません</p><button class="btn gray" data-nrt="shop">商品を選ぶ</button>'}</div>`;
  else { const l = myResv(); body = `<div class="spad2">${l.length ? l.map((r, i) => `<div class="nrcard ${r.status && r.status !== '予約中' ? 'done' : ''}"><div class="nrh"><small>予約番号</small><b>${esc(r.no)}</b><em>${esc((r.status || '予約中') === '予約中' && r.picked ? '準備ができました' : r.status || '予約中')}</em></div><div class="nrinfo">${esc(r.date)} ${esc(r.time)}　${esc(r.name)} 様<br>${r.items.map(esc).join('、')}<br><b class="yen">${yen(r.total)}</b>（お受け取り時にお支払い）</div>
      ${(r.status || '予約中') === '予約中' ? `<div class="qr nrqr">${qrSVG('NKRSV:' + r.no + ':' + r.token)}</div><small>お受け取りの際、レジでこのバーコードをかざすか、予約番号をお伝えください</small><button class="btn gray" data-nrcancel="${i}">予約をキャンセル</button>` : ''}</div>`).join('') : '<p class="none">ご予約はありません</p>'}</div>`; }
  $('#netresv').innerHTML = top + tabs + `<div class="stbody">${body}</div>`; show('netresv');
}
async function nrRefreshMine(){
  const l = myResv(); if (!l.length) return;
  for (const r of l){ if ((r.status || '予約中') !== '予約中') continue; const x = await busReq('reg/' + (r.code || NR.code), {t:'resvGet', no:r.no, token:r.token}, 4000); if (x && x.status){ r.status = x.status; r.picked = !!x.picked; } }
  LS.set('sc:myresv', l); if (curScreen === 'netresv' && NR.tab === 'mine') nrDraw();
}
document.addEventListener('click', async e => {
  if (curScreen !== 'netresv') return;
  const t = e.target;
  if (t.closest('[data-nrmode]')){ SFX.tap(); renderMode(); return; }
  if (t.closest('[data-nrre]')){ SFX.tap(); nrLoad(); return; }
  if (t.closest('[data-nrreset]')){ SFX.tap(); LS.set('sc:nrcode', ''); startNetResv(); return; }
  if (t.closest('[data-rconnect]')){ const c = ($('#rcode').value || '').trim(); if (!/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の番号を入力してください'); return; } SFX.ok(); startNetResv(c); return; }
  const nameEl = $('#nrname'); if (nameEl) NR.f.name = nameEl.value.trim().slice(0, 12);
  const tb = t.closest('[data-nrt]'); if (tb){ SFX.tap(); NR.tab = tb.dataset.nrt; nrDraw(); if (NR.tab === 'mine') nrRefreshMine(); return; }
  const q = t.closest('[data-nrq]'); if (q){ SFX.tap(); const s = q.dataset.nrq, c = s.slice(1); NR.cart[c] = Math.max(0, Math.min(99, (NR.cart[c] || 0) + (s[0] === '+' ? 1 : -1))); if (!NR.cart[c]) delete NR.cart[c]; LS.set('sc:nrcart', NR.cart); const y = window.scrollY, el = $('#netresv .stbody'), st = el ? el.scrollTop : 0; nrDraw(); const el2 = $('#netresv .stbody'); if (el2) el2.scrollTop = st; return; }
  const d = t.closest('[data-nrd]'); if (d){ SFX.tap(); NR.f.day = +d.dataset.nrd; nrDraw(); return; }
  const tm = t.closest('[data-nrtm]'); if (tm){ SFX.tap(); NR.f.time = +tm.dataset.nrtm; nrDraw(); return; }
  if (t.closest('[data-nrok]')){
    if (!NR.f.name){ SFX.err(); toast('お名前を入力してください'); return; }
    const b = t.closest('[data-nrok]'); b.disabled = true; b.textContent = '送信しています…';
    const r = await busReq('reg/' + NR.code, {t:'resvNew', r:{name:NR.f.name, date:dayLabel(NR.f.day), time:NR_TIMES[NR.f.time], items:Object.entries(NR.cart).map(([code, q]) => ({code, q}))}}, 6000);
    if (!r || !r.ok){ SFX.err(); toast(r ? r.msg : 'お店に届きませんでした', 3000); nrDraw(); return; }
    const l = myResv(); l.unshift({no:r.no, token:r.token, total:r.total, items:r.items, date:dayLabel(NR.f.day), time:NR_TIMES[NR.f.time], name:NR.f.name, status:'予約中', code:NR.code, at:Date.now()}); LS.set('sc:myresv', l.slice(0, 20));
    NR.cart = {}; LS.set('sc:nrcart', {}); NR.tab = 'mine'; SFX.chime(); say(`ご予約を承りました。予約番号は${r.no}です`); nrDraw(); return;
  }
  const cc = t.closest('[data-nrcancel]'); if (cc){
    const l = myResv(), r = l[+cc.dataset.nrcancel]; if (!r) return;
    if (!(await ask(`予約番号 ${r.no} をキャンセルしますか？`, 'キャンセルする', '戻る'))){ nrDraw(); return; }
    const x = await busReq('reg/' + (r.code || NR.code), {t:'resvCancel', no:r.no, token:r.token}, 5000);
    if (!x || !x.ok){ SFX.err(); toast(x ? x.msg : 'お店に届きませんでした'); nrDraw(); return; }
    r.status = '取消'; LS.set('sc:myresv', l); SFX.ok(); toast('予約をキャンセルしました'); nrDraw();
  }
});
/* ===================== レジ側：ネット予約の受付・呼び出し ===================== */
function resvBus(m, reply){
  const l = resvList();
  if (m.t === 'resvNew'){
    const x = m.r || {}, items = (x.items || []).map(it => { const p = findProd(String(it.code)); return p ? {p:Object.assign({}, withSale(p), {img:''}), q:Math.max(1, Math.min(99, Math.round(+it.q || 1)))} : null; }).filter(Boolean);
    if (!items.length) return reply({ok:false, msg:'予約できる商品がありません'});
    const n = (LS.get('sc:rsvno', 0) % 999) + 1; LS.set('sc:rsvno', n);
    const no = 'R' + String(n).padStart(3, '0'), token = Math.random().toString(36).slice(2, 8);
    const r = {no, token, online:true, name:String(x.name || '').slice(0, 12) || 'お客さま', date:String(x.date || '').slice(0, 20), time:String(x.time || '').slice(0, 12), items, total:items.reduce((s, y) => s + y.p.price * y.q, 0), paid:false, status:'予約中', at:Date.now(), clerk:'ネット予約'};
    LS.set('sc:resv', [r].concat(l).slice(0, 100)); SFX.chime(); toast(`ネット予約が入りました（予約番号 ${no}・${r.name} 様）`, 4000);
    return reply({ok:true, no, token, total:r.total, items:items.map(y => y.p.name + (y.q > 1 ? '×' + y.q : ''))});
  }
  const r = l.find(y => y.no === m.no && y.token === m.token);
  if (m.t === 'resvGet') return reply(r ? {status:r.status, picked:!!r.picked} : {status:'見つかりません'});
  if (m.t === 'resvCancel'){ if (!r || r.status !== '予約中') return reply({ok:false, msg:'キャンセルできません'}); r.status = '取消'; LS.set('sc:resv', l); toast(`予約番号 ${r.no} がキャンセルされました`, 3000); return reply({ok:true}); }
}
/* スマホのバーコード（NKRSV:R001:token）または 予約番号で 呼び出して、カゴに入れる */
function resvLoad(no, token){
  const l = resvList(), r = l.find(y => y.no === no);
  if (!r) return '予約が見つかりません';
  if (token && r.token && r.token !== token) return '予約が見つかりません';
  if (r.status !== '予約中') return `この予約は「${r.status}」です`;
  if (R.cart.some(x => x.p.resvPick === no)) return 'この予約はすでに読み込んでいます';
  if (r.paid){ r.status = 'お渡し済み'; LS.set('sc:resv', l); return {paid:true, r}; }
  r.items.forEach(x => R.cart.push({p:Object.assign({}, x.p, {resvPick:r.no}), q:x.q}));
  return {r};
}
/* セルフレジ：「ご予約の方」 */
function selfResvDlg(){
  let v = '';
  const draw = () => dialog(`<h2>ご予約商品のお受け取り</h2><p>スマートフォンの予約バーコードをスキャナーにかざすか、予約番号（R のあとの数字）を入力してください</p>
    <div class="plcd" style="max-width:300px;margin:0 auto"><small>予約番号</small><b>R${v.padStart(3, '0')}</b></div>
    <div class="spad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map(k => `<button data-d="k${k}" class="${k === 'OK' ? 'ok' : k === 'C' ? 'c' : ''}">${k === 'C' ? 'クリア' : k}</button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">戻る</button></div>`, d => {
      SFX.tap(); if (d === 'x'){ R.codeHook = null; closeDlg(); return; }
      const k = d.slice(1);
      if (k === 'C') v = ''; else if (k === 'OK'){ if (!v){ SFX.err(); return; } R.codeHook = null; selfResvApply('R' + v.padStart(3, '0'), ''); return; } else if (v.length < 3) v += k;
      draw();
    });
  draw();
  R.codeHook = code => { const m = code.match(/^NKRSV:(R\d{3}):(\w+)$/); if (!m){ SFX.err(); toast('予約のバーコードをかざしてください'); return; } R.codeHook = null; selfResvApply(m[1], m[2]); };
}
function selfResvApply(no, token){
  const res = resvLoad(no, token);
  if (typeof res === 'string'){ SFX.err(); toast(res, 3000); closeDlg(); return; }
  closeDlg(); SFX.ok();
  if (res.paid){ say('お支払い済みのご予約です'); toast(`予約番号 ${no}：お支払い済みです。商品をお受け取りください`, 4000); return; }
  if (curScreen !== 'scan') renderScan(); else drawRows();
  say('ご予約の商品を読み込みました'); toast(`予約番号 ${no}（${res.r.name} 様）の商品を読み込みました`, 3000);
}
