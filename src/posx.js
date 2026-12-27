/* ===================== 有人レジ：予約受付・返品・年齢確認 ===================== */
/* ---------- 年齢確認 ---------- */
const ageWait = () => R.cart.some(x => x.p.age) && !R.ageOK;
function posAgeDlg(){
  say('年齢確認が必要な商品です');
  dialog(`<div class="agebox"><span class="lamp big y"><i></i></span><h2>年齢確認が必要な商品です</h2><p>お客さまが20歳以上であることを確認してください。<br>お客さま用画面がある場合は、お客さまに「はい」を押していただけます。</p></div>
    <div class="btns"><button class="btn gray" data-d="del">年齢確認商品を取り消す</button><button class="btn green" data-d="ok">確認しました</button></div>`, d => {
      SFX.tap(); closeDlg();
      if (d === 'ok'){ R.ageOK = true; posMsg('年齢確認が完了しました'); }
      else { R.cart = R.cart.filter(x => !x.p.age); posDraw(); posMsg('年齢確認商品を取り消しました'); }
    });
}
function ageOKFromCustomer(){
  if (!ageWait()) return; R.ageOK = true; SFX.ok();
  if ($('.agebox')) closeDlg();
  if (curScreen === 'pos') posMsg('お客さまが年齢確認ボタンを押しました'); else { setLamp('g'); toast('年齢確認が完了しました'); }
}
/* ---------- 商品を選ぶ（予約用） ---------- */
let PPICK = 0;
function posPickDlg(){
  const all = CATALOG.concat(CUSTOM()).concat(LOOSE_ALL), per = 12, pages = Math.ceil(all.length / per); PPICK = Math.min(PPICK, pages - 1);
  dialog(`<h2>商品を選択してください</h2><div class="pgrid">${all.slice(PPICK * per, PPICK * per + per).map((p, i) => `<button data-d="p${PPICK * per + i}"><i>${art(p)}</i>${esc(p.name)}<small class="yen">${yen(p.price)}</small></button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">閉じる</button><button class="btn blue" data-d="prev" ${PPICK ? '' : 'disabled'}>前へ</button><b style="align-self:center">${PPICK + 1} / ${pages}</b><button class="btn blue" data-d="next" ${PPICK < pages - 1 ? '' : 'disabled'}>次へ</button></div>`, d => {
      SFX.tap(); if (d === 'x'){ closeDlg(); return; }
      if (d === 'prev' || d === 'next'){ PPICK += d === 'next' ? 1 : -1; posPickDlg(); return; }
      const p = all[+d.slice(1)]; if (!p) return; closeDlg(); addProd(p, POS.mult || 1); POS.mult = 0; POS.input = ''; POS.sel = -1; posDraw(); posLcd(); posMsg(`${p.name}　${yen(withSale(p).price)}`);
    });
}
/* ---------- 予約受付 ---------- */
const resvList = () => LS.get('sc:resv', []);
const dayLabel = n => { const d = new Date(Date.now() + n * 864e5); return `${d.getMonth() + 1}月${d.getDate()}日（${'日月火水木金土'[d.getDay()]}）`; };
function posResvToggle(){
  if (POS.phase !== 'reg') return;
  if (POS.resv){ ask('予約の入力をやめますか？', 'やめる', '続ける').then(y => { if (y){ posReset(); renderPos(); posMsg('予約の入力をやめました'); } }); return; }
  if (R.cart.length) return posErr('お会計中は予約を開始できません');
  POS.resv = true; renderPos(); posMsg('予約受付中：予約する商品をスキャンするか、「商品を選ぶ」を押してください'); say('ご予約を承ります');
}
function resvConfirm(){
  if (!R.cart.length) return posErr('予約する商品を登録してください');
  const f = {name:'', day:1, time:0, pay:0};
  const times = ['午前中', '12〜15時', '15〜18時', '18時以降'];
  const draw = () => dialog(`<h2>ご予約内容の確認</h2><div class="adm">
    <div class="rowa"><span class="lab">お名前</span><input id="rsvname" maxlength="12" value="${esc(f.name)}" placeholder="例：なかよし花子"></div>
    <div class="rowa"><span class="lab">お受け取り日</span>${[0, 1, 2, 3, 7].map(n => `<button class="tog ${f.day === n ? 'on' : ''}" data-d="d${n}">${n === 0 ? '本日' : n === 1 ? '明日' : dayLabel(n)}</button>`).join('')}</div>
    <div class="rowa"><span class="lab">お受け取り時間</span>${times.map((t, i) => `<button class="tog ${f.time === i ? 'on' : ''}" data-d="t${i}">${t}</button>`).join('')}</div>
    <div class="rowa"><span class="lab">お支払い</span><button class="tog ${f.pay === 0 ? 'on' : ''}" data-d="p0">お受け取り時</button><button class="tog ${f.pay === 1 ? 'on' : ''}" data-d="p1">今（前払い）</button></div>
    <div class="rowa"><span class="lab">合計</span><b class="yen" style="font-size:28px;color:#e8222e">${yen(total())}</b>（${count()}点）</div></div>
    <div class="btns"><button class="btn gray" data-d="x">戻る</button><button class="btn green" data-d="ok">予約を確定する</button></div>`, d => {
      f.name = ($('#rsvname').value || '').trim().slice(0, 12); SFX.tap();
      if (d === 'x'){ closeDlg(); return; }
      if (d[0] === 'd') f.day = +d.slice(1); else if (d[0] === 't') f.time = +d.slice(1); else if (d[0] === 'p') f.pay = +d.slice(1);
      if (d !== 'ok'){ draw(); return; }
      if (!f.name){ SFX.err(); toast('お名前を入力してください'); return; }
      const n = (LS.get('sc:rsvno', 0) % 999) + 1; LS.set('sc:rsvno', n);
      const no = 'R' + String(n).padStart(3, '0');
      const r = {no, name:f.name, date:dayLabel(f.day), time:times[f.time], items:R.cart.map(x => ({p:Object.assign({}, x.p, {img:''}), q:x.q})), total:total(), paid:false, status:'予約中', at:Date.now(), clerk:POS.clerk};
      LS.set('sc:resv', [r].concat(resvList()).slice(0, 100));
      closeDlg(); POS.resv = false; SFX.ok();
      if (f.pay === 1){
        R.cart = [{p:{code:'RSV-' + no, name:`ご予約代金（予約番号 ${no}）`, price:r.total, art:'box', c:'#8e44ad', resvPay:no}, q:1}]; R.coupons = [];
        renderPos(); posKey('小計'); posMsg(`予約番号 ${no}：ご予約代金をお支払いください`); return;
      }
      say(`予約番号、${no}で承りました`);
      dialog(`<div class="ktick"><small>予約番号</small><b>${no}</b><span>${esc(r.name)} 様　${esc(r.date)} ${esc(r.time)}</span><em class="yen">${yen(r.total)}</em><small>お支払いはお受け取り時です</small></div><div class="btns"><button class="btn green" data-d="ok">次のお客さま</button></div>`, () => { closeDlg(); posReset(); renderPos(); });
    });
  draw();
}
function resvListDlg(){
  const l = resvList();
  dialog(`<h2>予約一覧</h2><div class="rsvl">${l.length ? l.map((r, i) => `<div class="rsv ${r.status !== '予約中' ? 'done' : ''}"><div><b>${esc(r.no)}</b> ${esc(r.name)} 様${r.online ? '<span class="rsvtag" style="margin-left:6px;font-size:12px;padding:2px 8px">ネット予約</span>' : ''}<small>${esc(r.date)} ${esc(r.time)}　${r.items.length}品　${r.paid ? '前払い済み' : 'お受け取り時払い'}</small><small>${r.items.map(x => esc(x.p.name) + (x.q > 1 ? '×' + x.q : '')).join('、')}</small></div><span class="yen">${yen(r.total)}</span>${r.status === '予約中' ? `<button class="btn green" data-d="g${i}">お渡し</button><button class="btn gray" data-d="c${i}">取消</button>` : `<em>${esc(r.status)}</em>`}</div>`).join('') : '<p class="none">予約はありません</p>'}</div>
    <div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, d => {
      SFX.tap(); if (d === 'x'){ closeDlg(); return; }
      const i = +d.slice(1), list = resvList(), r = list[i]; if (!r) return;
      if (d[0] === 'c'){ ask(`予約番号 ${r.no}（${r.name} 様）を取り消しますか？${r.paid ? '前払い分の返金は「返品・取消」から行ってください。' : ''}`, '取り消す', '戻る').then(y => { if (y){ r.status = '取消'; LS.set('sc:resv', list); } resvListDlg(); }); return; }
      if (r.paid){ ask(`予約番号 ${r.no} の商品をお渡ししますか？（前払い済み）`, 'お渡しした', '戻る').then(y => { if (y){ r.status = 'お渡し済み'; LS.set('sc:resv', list); toast(`予約番号 ${r.no} をお渡ししました`); closeDlg(); } else resvListDlg(); }); return; }
      if (POS.phase !== 'reg' || R.cart.length){ closeDlg(); posErr('お会計中の商品があります。お会計を終えてから操作してください'); return; }
      closeDlg(); R.cart = r.items.map(x => ({p:Object.assign({}, x.p, {resvPick:r.no}), q:x.q})); POS.sel = -1; posDraw(); posMsg(`予約番号 ${r.no}（${r.name} 様）の商品です。「小計」からお会計してください`);
    });
}
/* お会計が終わったら（posPay から） */
function resvAfterPay(){
  toesAfterPay();
  const l = resvList(); let ch = false;
  R.cart.forEach(x => { const r1 = x.p.resvPay && l.find(r => r.no === x.p.resvPay); if (r1){ r1.paid = true; ch = true; } const r2 = x.p.resvPick && l.find(r => r.no === x.p.resvPick); if (r2){ r2.status = 'お渡し済み'; r2.paid = true; ch = true; } });
  if (ch) LS.set('sc:resv', l);
}
/* ---------- 返品・取消 ---------- */
function posReturnDlg(){
  if (POS.phase !== 'reg' || R.cart.length){ posErr('お会計中は返品できません'); return; }
  const l = jrnl().filter(r => !r.ret && r.total > 0).slice(0, 40), two = n => String(n).padStart(2, '0');
  dialog(`<h2>返品・取消</h2><p>返品するお会計を選択してください（レシートの No. をご確認ください）</p><div class="srec" style="max-height:52vh">${l.length ? l.map(r => { const d = new Date(r.at); return `<button data-d="${esc(r.id)}"><span>No.${String(r.no || 0).padStart(4, '0')}　${d.getMonth() + 1}/${d.getDate()} ${two(d.getHours())}:${two(d.getMinutes())}</span><span>${r.count}点</span><span>${esc(r.kind)}</span><b class="yen">${yen(r.total)}</b></button>`; }).join('') : '<p class="none">お会計の記録はありません</p>'}</div>
    <div class="btns"><button class="btn gray" data-d="x">閉じる</button></div>`, d => { SFX.tap(); if (d === 'x'){ closeDlg(); return; } posReturnItems(d); });
}
function posReturnItems(id){
  const r = jrnl().find(x => x.id === id); if (!r) return;
  const done = r.returned || {}, sel = r.items.map((x, i) => 0);
  const left = i => r.items[i].q - (done[i] || 0);
  const amt = () => { const all = r.items.every((x, i) => sel[i] === left(i)) && !Object.keys(done).length; return all ? r.total : r.items.reduce((s, x, i) => s + x.price * sel[i], 0); };
  const draw = () => dialog(`<h2>返品する商品を選択してください</h2><p>No.${String(r.no || 0).padStart(4, '0')}　${esc(r.kind)}　${yen(r.total)}</p><div class="rtl">${r.items.map((x, i) => `<div class="rtr ${left(i) ? '' : 'off'}"><span>${esc(x.name)}<small>${yen(x.price)} × ${x.q}${done[i] ? `（${done[i]}個 返品済み）` : ''}</small></span>${left(i) ? `<span class="gq"><button data-d="m${i}">−</button><b>${sel[i]}</b><button data-d="p${i}">＋</button></span>` : '<em>返品済み</em>'}</div>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">戻る</button><button class="btn blue" data-d="all">すべて選択（取消）</button><button class="btn orange" data-d="ok" ${amt() > 0 ? '' : 'disabled'}>返品する（返金 ${yen(amt())}）</button></div>`, d => {
      SFX.tap();
      if (d === 'x'){ posReturnDlg(); return; }
      if (d === 'all'){ r.items.forEach((x, i) => sel[i] = left(i)); draw(); return; }
      if (d[0] === 'm' || d[0] === 'p'){ const i = +d.slice(1); sel[i] = Math.max(0, Math.min(left(i), sel[i] + (d[0] === 'p' ? 1 : -1))); draw(); return; }
      if (d === 'ok') posDoReturn(r, sel, amt());
    });
  draw();
}
function posDoReturn(r, sel, refund){
  const l = jrnl(), o = l.find(x => x.id === r.id); if (!o) return;
  o.returned = o.returned || {}; sel.forEach((n, i) => { if (n) o.returned[i] = (o.returned[i] || 0) + n; });
  const no = (LS.get('sc:recno', 0) + 1) % 10000; LS.set('sc:recno', no);
  const items = r.items.map((x, i) => sel[i] ? {code:x.code, name:x.name, price:x.price, orig:0, sale:'', q:sel[i]} : null).filter(Boolean);
  const kind = r.kind === '現金' ? '現金' : r.kind;
  const rec = {id:Date.now().toString(36), no, at:Date.now(), store:SET.store, regno:SET.regno, staffed:true, clerk:POS.clerk, ret:true, origNo:r.no, items, bag:null, coupons:[], count:items.reduce((s, x) => s + x.q, 0), total:-refund, kind:`返品（${kind}）`, paid:-refund, change:null, wid:r.wid || ''};
  l.unshift(rec); LS.set('sc:jrnl', l.slice(0, 200));
  const s = stockMap(); let ch = false; items.forEach(x => { if (s[x.code] != null){ s[x.code] += x.q; ch = true; } }); if (ch) LS.set('sc:stock', s);
  if (r.wid){ if (r.kind === 'QRコード決済') busPub('w/' + r.wid, {t:'refund', amount:refund, store:SET.store, kind:r.kind}); busPub('w/' + r.wid, {t:'receipt', rec}); }
  SFX.ok(); say(`${refund}円をご返金いたします`);
  dialog(`<div class="recwrap">${receiptHTML(rec)}</div><p style="text-align:center;font-weight:800">${r.kind === '現金' ? `現金 ${yen(refund)} をお返しください` : `${esc(r.kind)} で ${yen(refund)} を返金しました`}</p><div class="btns"><button class="btn green" data-d="ok">完了</button></div>`, () => { closeDlg(); const dr = $('#drawer'); if (dr) dr.classList.remove('open'); posMsg(`返品が完了しました（返金 ${yen(refund)}）`); });
  if (r.kind === '現金') posDrawer(refund, 'ご返金');
}
