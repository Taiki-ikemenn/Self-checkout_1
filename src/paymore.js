/* ===================== まとめ買い割引 ===================== */
const DEALS_DEF = [{code:jan(1001), type:'set', n:2, price:200}, {code:jan(1011), type:'free', n:3}];
function deals(){ let d = LS.get('sc:deals', null); if (!d){ d = DEALS_DEF; LS.set('sc:deals', d); } return d; }
const dealRule = d => d.type === 'free' ? `${d.n}個買うと1個無料` : `${d.n}個で${yen(d.price)}`;
function dealCalc(){
  if (R.dealsFixed) return R.dealsFixed;
  const out = [];
  deals().forEach(d => {
    const items = R.cart.filter(x => x.p.code === d.code && !x.p.resvPay); if (!items.length) return;
    const q = items.reduce((s, x) => s + x.q, 0), p = items[0].p, unit = p.price, sets = Math.floor(q / d.n);
    if (!sets){ out.push({name:`${p.name}　${dealRule(d)}`, off:0, why:`あと${d.n - q % d.n}個で割引になります`}); return; }
    out.push({name:`${p.name}　${dealRule(d)}`, off:d.type === 'free' ? sets * unit : sets * Math.max(0, d.n * unit - d.price), why:''});
  });
  return out;
}
const dealOff = () => dealCalc().reduce((s, x) => s + x.off, 0);
const dealRows = () => dealCalc().map(x => `<div class="row cpn deal"><i>${IC.cart()}</i><span class="nm">まとめ買い ${esc(x.name)}${x.why ? `<small>${esc(x.why)}</small>` : ''}</span><span></span><span></span><span class="am yen">${x.off ? '-' + yen(x.off) : ''}</span></div>`).join('');
function dealsDlg(){
  const all = CATALOG.concat(CUSTOM()), l = deals();
  dialog(`<h2>まとめ買い割引</h2><p>決めた個数がそろうと、自動で値引きされます。</p>
    <div class="rtl">${l.length ? l.map((d, i) => { const p = all.find(x => x.code === d.code); return `<div class="rtr"><span>${esc(p ? p.name : d.code)}<small>${dealRule(d)}</small></span><button class="tog" data-d="del${i}">削除</button></div>`; }).join('') : '<p class="none">まとめ買い割引はありません</p>'}</div>
    <div class="adm"><div class="rowa"><span class="lab">商品</span><select id="dlp" style="font-size:18px;padding:6px;max-width:100%">${all.map(p => `<option value="${esc(p.code)}">${esc(p.name)}（${yen(p.price)}）</option>`).join('')}</select></div>
    <div class="rowa"><span class="lab">割引の種類</span><select id="dlt" style="font-size:18px;padding:6px"><option value="set">○個で○円</option><option value="free">○個買うと1個無料</option></select></div>
    <div class="rowa"><span class="lab">個数</span><input id="dln" type="number" min="2" max="9" value="2" style="width:80px">個<span class="lab" style="min-width:auto">金額（○個で○円のとき）</span><input id="dlpr" type="number" min="1" max="99999" value="200" style="width:110px">円</div></div>
    <div class="btns"><button class="btn gray" data-d="x">設定に戻る</button><button class="btn green" data-d="add">追加する</button></div>`, d => {
      SFX.tap();
      if (d === 'x'){ openAdmin(); return; }
      if (d.startsWith('del')){ const m = deals(); m.splice(+d.slice(3), 1); LS.set('sc:deals', m); dealsDlg(); return; }
      const code = $('#dlp').value, type = $('#dlt').value, n = Math.max(2, Math.min(9, Math.round(+$('#dln').value || 2))), price = Math.round(+$('#dlpr').value || 0);
      if (type === 'set' && !price){ SFX.err(); toast('金額を入力してください'); return; }
      const m = deals().filter(x => x.code !== code); m.push(type === 'set' ? {code, type, n, price} : {code, type, n}); LS.set('sc:deals', m); SFX.ok(); toast('まとめ買い割引を追加しました'); dealsDlg();
    });
}
/* ===================== 電子マネー（なかよしIC） ===================== */
function icBeep(){ tone(2300, 0, .07, 'square', .08); tone(2300, .11, .09, 'square', .08); }
function icCardSVG(){ return `<svg viewBox="0 0 170 108"><defs><linearGradient id="icg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1aa36b"/><stop offset="1" stop-color="#0b6b8f"/></linearGradient></defs><rect x="1" y="1" width="168" height="106" rx="10" fill="url(#icg)"/><text x="14" y="30" fill="#fff" font-size="18" font-weight="900">なかよしIC</text><path d="M128 36q10 18 0 36M138 30q14 24 0 48M148 24q18 30 0 60" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/><rect x="14" y="58" width="34" height="26" rx="4" fill="#f2d27a"/><path d="M14 71h34M31 58v26" stroke="#c9a640" stroke-width="2"/></svg>`; }
function payIC(){
  R.pay = {kind:'ic', st:'wait'};
  payShell('なかよしICをリーダーにタッチしてください', `<div class="icwrap"><div class="icreader" data-drop="ic"><div class="icl"></div><b>IC</b><small>ここにタッチ</small></div>
    <div class="icside"><span class="money iccard" data-iccard="1">${icCardSVG()}</span><small>1台でご利用の場合は、カードをリーダーに重ねてください</small><small>もう1台のなかよしペイでは「電子マネー」の画面でタッチしてください</small></div></div>`);
  amt([['お支払い金額', yen(total())]]); say('なかよしアイシーを、リーダーにタッチしてください');
}
async function icPay(wid){
  const p = R.pay; if (!p || p.kind !== 'ic' || p.st !== 'wait') return {ok:false, msg:'レジで「電子マネー」を選択してからタッチしてください'};
  p.st = 'proc'; icBeep(); const rd = $('.icreader'); if (rd) rd.classList.add('hit'); guide('処理中です…');
  let res = null; if (wid){ R.walletId = wid; res = await busReq('w/' + wid, {t:'pay', kind:'ic', amount:total(), store:SET.store}, 5000); }
  if (res && res.ok === false){ SFX.err(); say('残高が不足しています'); p.st = 'wait'; if (rd) rd.classList.remove('hit'); toast('残高が不足しています。チャージするか、他のお支払い方法を選択してください', 3500); return {ok:false, msg:'残高が不足しています'}; }
  setTimeout(() => finish({kind:'電子マネー（なかよしIC）'}), 700); return {ok:true};
}
async function posIC(wid){
  if (curScreen !== 'pos' || POS.phase !== 'pay' || POS.method !== 'ic' || POS.busy) return {ok:false, msg:'レジで「電子マネー」が選択されてからタッチしてください'};
  POS.busy = true; icBeep(); posMsg('処理中です…');
  let res = null; if (wid){ R.walletId = wid; res = await busReq('w/' + wid, {t:'pay', kind:'ic', amount:total(), store:SET.store}, 5000); }
  POS.busy = false;
  if (res && res.ok === false){ posErr('残高が不足しています。他のお支払い方法を選択してください'); return {ok:false, msg:'残高が不足しています'}; }
  posPay({kind:'電子マネー（なかよしIC）'}); return {ok:true};
}
/* もう1台のなかよしペイから「タッチ」 */
function icBus(m, reply){
  const wid = String(m.wid || '');
  if (curScreen === 'pos'){
    if (POS.phase === 'pay' && POS.method !== 'ic' && !hasBill() && !POS.busy){ POS.method = 'ic'; R.pay = {kind:'ic', st:'wait', paid:0}; posPanel(); }
    posIC(wid).then(reply); return;
  }
  if (curScreen === 'method' && R.cart.length && !hasBill()) payIC();
  if (curScreen === 'pay' && R.pay && R.pay.kind === 'ic'){ icPay(wid).then(reply); return; }
  reply({ok:false, msg:hasBill() ? '公共料金は現金のみのお取り扱いです' : 'レジで「お会計へ進む」→「電子マネー」を選択してからタッチしてください'});
}
/* なかよしペイ：電子マネーの画面でタッチ */
async function icTouch(){
  const st = $('#icst'), code = ($('#iccode').value || '').trim(), c = $('[data-ictouch]');
  if (!/^\d{4}$/.test(code)){ SFX.err(); st.textContent = 'レジの番号（4桁）を入力してください'; return; }
  HS.code = code; LS.set('sc:hscode', code); if (c) c.classList.add('touch'); st.textContent = 'レジに接続しています…';
  await busReady(6000);
  const r = await busReq('reg/' + code, {t:'ic', wid:W.id}, 8000);
  if (c) c.classList.remove('touch');
  if (r && r.ok){ icBeep(); st.textContent = r.msg || 'お支払いが完了しました'; return; }
  SFX.err(); st.textContent = r ? r.msg : (busOK() ? 'レジに届きませんでした。番号をご確認ください' : 'インターネットに接続できません');
}
/* ===================== 自動釣銭機（有人レジ） ===================== */
function posDrawer(change, label){
  const d = $('#drawer'); if (!d) return;
  const den = [10000, 5000, 1000, 500, 100, 50, 10, 5, 1]; let rest = change; const out = [];
  den.forEach(v => { const n = Math.floor(rest / v); if (n){ out.push([v, n]); rest -= v * n; } });
  const bills = out.filter(([v]) => v >= 1000), coins = out.filter(([v]) => v < 1000); let k = 0;
  d.innerHTML = `<div class="cm"><div class="cmh"><b>自動釣銭機</b><span>${label || 'おつり'}</span><em class="yen">${yen(change)}</em></div>
    <div class="cmbody"><div class="cmbill"><small>紙幣</small>${bills.length ? bills.map(([v, n]) => `<div class="cmrow">${moneySVG(v)}<b>×${n}</b></div>`).join('') : '<p>なし</p>'}</div>
    <div class="cmtray"><small>硬貨</small><div class="cmcoins">${coins.length ? coins.map(([v, n]) => Array.from({length:Math.min(n, 9)}, () => `<span class="cmc" style="animation-delay:${(k++) * .09}s">${moneySVG(v)}</span>`).join('')).join('') : '<p>なし</p>'}</div><div class="cmlist">${coins.map(([v, n]) => `${v}円×${n}`).join('　')}</div></div></div>
    <button class="btn green" data-p="drawer">${label === 'ご返金' ? '返金をお渡ししました' : 'おつりを受け取りました'}</button></div>`;
  d.classList.add('open');
  tone(1568, 0, .5, 'sine', .12); for (let i = 0; i < Math.min(k, 8); i++) setTimeout(() => SFX.coin(), 250 + i * 110);
}
/* ===================== 領収書 ===================== */
function ryoshuHTML(doc){
  const d = new Date(doc.at);
  return `<div class="ryoshu"><h2>領収書</h2><div class="ryto"><b>${esc(doc.to)}</b>　様</div><div class="ryamt"><span>金額</span><b class="yen">${yen(doc.amount)}-</b></div><div class="rytd">但し　${esc(doc.tadashi)}　として<br>上記正に領収いたしました</div>
    <div class="ryft"><span>${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日</span><span>${esc(doc.store)}<br>${esc(doc.reg)}　No.${String(doc.no || 0).padStart(4, '0')}</span><span class="rystamp">領収</span></div></div>`;
}
let LAST_REC = null;
function ryoshuDlg(rec, done){
  if (!rec){ return; }
  const f = {to:'上様', tadashi:'お品代'};
  const draw = () => dialog(`<h2>領収書の発行</h2><div class="adm">
    <div class="rowa"><span class="lab">宛名</span><input id="ryto" maxlength="20" value="${esc(f.to)}"><button class="tog" data-d="ue">上様</button></div>
    <div class="rowa"><span class="lab">但し書き</span>${['お品代', 'お食事代', '文具代', '日用品代'].map(x => `<button class="tog ${f.tadashi === x ? 'on' : ''}" data-d="t:${x}">${x}</button>`).join('')}<input id="rytd" maxlength="16" value="${esc(f.tadashi)}" style="width:140px"></div>
    <div class="rowa"><span class="lab">金額</span><b class="yen" style="font-size:26px">${yen(rec.total)}</b></div></div>
    <div class="btns"><button class="btn gray" data-d="x">キャンセル</button><button class="btn green" data-d="ok">発行する</button></div>`, d => {
      f.to = ($('#ryto').value || '').trim().slice(0, 20) || '上様'; f.tadashi = ($('#rytd').value || '').trim().slice(0, 16) || 'お品代'; SFX.tap();
      if (d === 'x'){ closeDlg(); if (done) done(); return; }
      if (d === 'ue'){ f.to = '上様'; draw(); return; }
      if (d.startsWith('t:')){ f.tadashi = d.slice(2); draw(); return; }
      const doc = {to:f.to, tadashi:f.tadashi, amount:rec.total, at:Date.now(), store:rec.store, reg:`${rec.staffed ? 'レジ' : 'セルフレジ'} ${rec.regno}`, no:rec.no};
      const l = jrnl(), o = l.find(x => x.id === rec.id); if (o){ o.ryoshu = doc; LS.set('sc:jrnl', l); }
      if (rec.wid) busPub('w/' + rec.wid, {t:'ryoshu', doc});
      SFX.ok(); say('領収書を発行しました');
      dialog(`<div class="recwrap">${ryoshuHTML(doc)}</div>${rec.wid ? '<p style="text-align:center;font-weight:800">なかよしペイにも領収書をお送りしました</p>' : ''}<div class="btns"><button class="btn green" data-d="ok">閉じる</button></div>`, () => { closeDlg(); if (done) done(); });
    });
  draw();
}
function selfRyoshu(){
  clearInterval(finish.t); const b = $('#backin'); if (b) b.textContent = '';
  ryoshuDlg(LAST_REC, () => { const b2 = $('#backin'); if (b2) b2.textContent = 'まもなく最初の画面に戻ります'; setTimeout(() => { if (curScreen === 'done') renderStart(); }, 3000); });
}
