/* ===================== チャージ機・本部の売上分析・ネットスーパーのピッキング・サービスカウンター ===================== */
const mTop = (title, extra, back) => `<div class="dtop"><span>${title}</span>${extra || ''}<button class="hbtn" data-m2mode>モード選択</button></div>`;

/* ---------- チャージ機 ---------- */
const CHG = {wid:'', via:'', paid:0, st:'idle'};
function startCharge(){
  busSub('reg/' + pairCode(), chargeBus); busReady(8000).then(() => { const d = $('#m2 .netdot'); if (d) d.classList.toggle('on', busOK()); });
  Object.assign(CHG, {wid:'', via:'', paid:0, st:'idle'}); chargeDraw();
}
function chargeDraw(){
  camStop();
  const top = mTop('チャージ機', `<span class="netinfo">${netDot()}接続番号 <b>${pairCode()}</b></span>`);
  let body;
  if (CHG.st === 'idle') body = `<div class="chgwrap"><div class="chgl"><h2>なかよしペイ・なかよしICにチャージできます</h2>
      <div class="chgstep"><b>1</b><span>なかよしペイの「電子マネー」の画面で、レジの番号に <em>${pairCode()}</em> を入力してタッチしてください</span></div>
      <div class="chgstep"><b>2</b><span>または、なかよしペイの「お支払い」のバーコードをカメラにかざしてください</span></div></div>
      <div class="chgr"><div class="cam ok"><div id="chreader" class="reader"></div><div class="laser"></div><span class="camlabel">バーコード読み取り</span><div class="camoff" id="chcoff"></div></div><div class="icreader2">${IC.card()}<span>ICカードをタッチ</span></div></div></div>`;
  else if (CHG.st === 'cash') body = `<div class="chgwrap"><div class="chgl"><h2>お金を入れてください</h2><div class="chgamt"><small>入金額（チャージする金額）</small><b class="yen">${yen(CHG.paid)}</b></div>
      <p class="chgnote">${CHG.via === 'ic' ? 'なかよしIC' : 'なかよしペイ'}にチャージします。お札・硬貨を投入口にドラッグしてください（1円玉・5円玉はご利用いただけません）</p>
      <div class="gobtns"><button class="btn gray" data-chgcancel>${CHG.paid ? '中止して返金' : 'やめる'}</button><button class="btn green" data-chgok ${CHG.paid ? '' : 'disabled'}>チャージする</button></div></div>
      <div class="chgr"><div class="machine"><div class="slot bill" data-drop="bill"><div class="mouth"></div>紙幣投入口</div><div class="slot coin" data-drop="coin"><div class="mouth"></div>硬貨投入口</div></div>
      <div class="tray">${BILLS.concat(COINS).filter(v => v >= 10).map(v => `<span class="money" data-chgm="${v}">${moneySVG(v, v >= 1000 ? .62 : .95)}</span>`).join('')}</div></div></div>`;
  else if (CHG.st === 'busy') body = `<div class="dwait"><div class="spinner"></div><p>チャージしています…</p></div>`;
  else body = `<div class="dwait chgdone"><h1>チャージが完了しました</h1><div class="chgamt"><small>チャージ金額</small><b class="yen">${yen(CHG.done.amount)}</b></div>${CHG.done.bal != null ? `<p>チャージ後の残高　<b class="yen">${yen(CHG.done.bal)}</b></p>` : ''}<button class="btn blue" data-chgnext>最初の画面に戻る</button></div>`;
  $('#m2').innerHTML = top + body; show('m2');
  if (CHG.st === 'idle') camStart('chreader', SET.cam, code => { const w = walletOf(code); if (!w){ SFX.err(); toast('なかよしペイのお支払いのバーコードをかざしてください'); return; } chargeStart(w, 'pay'); }).catch(() => { const o = $('#chcoff'); if (o) o.innerHTML = '<span>カメラが使えません</span>'; });
}
function chargeStart(wid, via){ if (CHG.st !== 'idle') return false; SFX.beep(); if (via === 'ic') icBeep(); Object.assign(CHG, {wid, via, paid:0, st:'cash'}); chargeDraw(); say('お金を、入れてください'); return true; }
function chargeBus(m, reply){
  if (m.t === 'ic'){ if (curScreen !== 'm2' || M2.mode !== 'charge') return reply({ok:false, msg:'チャージ機が準備中です'}); return reply(chargeStart(String(m.wid || ''), 'ic') ? {ok:true, msg:'チャージ機でお金を入れてください'} : {ok:false, msg:'チャージ機で処理中です'}); }
  if (m.t === 'hello') return reply({t:'hi', store:SET.store, regno:SET.regno, mode:'charge'});
}
async function chargeDo(){
  const amount = CHG.paid; CHG.st = 'busy'; chargeDraw(); await busReady(6000);
  const r = await busReq('w/' + CHG.wid, {t:'charge', amount, store:SET.store, via:CHG.via}, 6000);
  if (!r || !r.ok){ SFX.err(); CHG.st = 'cash'; chargeDraw(); toast('なかよしペイに届きませんでした。もう一度お試しください', 3500); return; }
  const l = LS.get('sc:chglog', []); l.unshift({at:Date.now(), amount, via:CHG.via}); LS.set('sc:chglog', l.slice(0, 100));
  CHG.done = {amount, bal:r.bal}; CHG.st = 'done'; SFX.pay(); say('チャージが完了しました'); chargeDraw();
}

/* ---------- 本部の売上分析 ---------- */
const HQ = {codes:LS.get('sc:hqcodes', []), data:{}, per:'today', busy:false};
function startHQ(){ hqDraw(); if (HQ.codes.length) hqLoad(); }
async function hqLoad(){
  HQ.busy = true; hqDraw(); await busReady(8000);
  await Promise.all(HQ.codes.map(async c => { const h = await busReq('reg/' + c, {t:'hello'}, 5000); const s = h ? await busReq('reg/' + c, {t:'sales', all:true}, 6000) : null; HQ.data[c] = h && s ? {name:`${h.store} ${h.mode === 'pos' ? 'レジ' : 'セルフレジ'} ${h.regno}`, list:s.list || []} : {name:'接続番号 ' + c, list:[], err:true}; }));
  HQ.busy = false; if (curScreen === 'm2' && M2.mode === 'hq') hqDraw();
}
function hqDraw(){
  const top = mTop('本部　売上分析', `<span class="netinfo">${netDot()}</span><button class="hbtn" data-hqload>更新</button>`);
  const since = HQ.per === 'today' ? new Date().setHours(0, 0, 0, 0) : HQ.per === 'week' ? Date.now() - 7 * 864e5 : 0;
  const regs = HQ.codes.map(c => ({c, d:HQ.data[c] || {name:'接続番号 ' + c, list:[]}}));
  const all = []; regs.forEach(r => r.d.list.forEach(x => { if (x.at >= since) all.push(Object.assign({reg:r.d.name}, x)); }));
  const sales = all.reduce((s, x) => s + x.total, 0), cnt = all.filter(x => !x.ret).length, qty = all.filter(x => !x.ret).reduce((s, x) => s + (x.count || 0), 0);
  const bar = (rows, unit) => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.length ? rows.map(r => `<div class="hqbar"><span>${esc(r[0])}</span><div><i style="width:${Math.max(2, r[1] / mx * 100)}%"></i></div><b>${unit === '円' ? yen(r[1]) : r[1] + unit}</b></div>`).join('') : '<p class="none">データがありません</p>'; };
  const byReg = regs.map(r => [r.d.name + (r.d.err ? '（接続できません）' : ''), r.d.list.filter(x => x.at >= since).reduce((s, x) => s + x.total, 0)]);
  const items = {}; all.filter(x => !x.ret).forEach(x => (x.items || []).forEach(it => { if (it.bill || it.parcel) return; const k = it.name; items[k] = items[k] || [k, 0, 0]; items[k][1] += it.q; items[k][2] += it.price * it.q; }));
  const rank = Object.values(items).sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, 10);
  const hours = {}; all.filter(x => !x.ret).forEach(x => { const h = new Date(x.at).getHours(); hours[h] = (hours[h] || 0) + x.total; });
  const hrs = Object.keys(hours).map(Number).sort((a, b) => a - b), hmax = Math.max(1, ...Object.values(hours));
  const kinds = {}; all.filter(x => !x.ret).forEach(x => { const k = String(x.kind || 'その他').replace(/（.*）/, ''); kinds[k] = (kinds[k] || 0) + x.total; });
  const body = `<div class="hqbody">
    <div class="hqreg"><b>つないでいるレジ</b>${HQ.codes.map(c => `<span class="hqchip">${esc((HQ.data[c] || {}).name || c)}<button data-hqdel="${c}">×</button></span>`).join('') || '<span class="none">まだありません</span>'}<span class="hqadd"><input id="hqcode" inputmode="numeric" maxlength="4" placeholder="接続番号"><button class="btn green" data-hqadd>追加</button></span></div>
    <div class="hqper">${[['today', '今日'], ['week', '7日間'], ['all', 'すべて']].map(([k, n]) => `<button class="tog ${HQ.per === k ? 'on' : ''}" data-hqper="${k}">${n}</button>`).join('')}${HQ.busy ? '<span class="hqbusy">レジから取得しています…</span>' : ''}</div>
    <div class="ksum hqk"><div><small>売上合計</small><b class="yen">${yen(sales)}</b></div><div><small>お会計の回数</small><b>${cnt}回</b></div><div><small>客単価</small><b class="yen">${yen(cnt ? Math.round(sales / cnt) : 0)}</b></div><div><small>売れた点数</small><b>${qty}点</b></div></div>
    <div class="hqgrid">
      <div class="hqcard"><h3>売れた商品ランキング</h3>${rank.length ? rank.map((r, i) => `<div class="hqrank"><em class="r${i + 1}">${i + 1}</em><span>${esc(r[0])}</span><b>${r[1]}個</b><small>${yen(r[2])}</small></div>`).join('') : '<p class="none">データがありません</p>'}</div>
      <div class="hqcard"><h3>時間ごとの売上</h3>${hrs.length ? `<div class="hqhours">${hrs.map(h => `<div><i style="height:${Math.max(3, hours[h] / hmax * 100)}%" title="${yen(hours[h])}"></i><small>${h}時</small></div>`).join('')}</div>` : '<p class="none">データがありません</p>'}</div>
      <div class="hqcard"><h3>レジごとの売上</h3>${bar(byReg, '円')}</div>
      <div class="hqcard"><h3>お支払い方法</h3>${bar(Object.entries(kinds).sort((a, b) => b[1] - a[1]), '円')}</div>
    </div><small class="hqnote">各レジの最近のお会計（最大200件）から集計しています</small></div>`;
  $('#m2').innerHTML = top + body; show('m2');
}

/* ---------- ネットスーパーのピッキング ---------- */
const PK = {code:'', list:null, cur:null, got:{}};
function startPick(code){
  PK.code = code || LS.get('sc:pkcode', '');
  if (!/^\d{4}$/.test(PK.code)){ $('#m2').innerHTML = mTop('ネットスーパー　ピッキング') + pairForm('sc:pkcode', 'レジと接続'); show('m2'); return; }
  LS.set('sc:pkcode', PK.code); PK.cur = null; pickLoad();
}
async function pickLoad(){
  PK.list = null; pickDraw(true); await busReady(8000);
  const r = await busReq('reg/' + PK.code, {t:'pickList'}, 6000);
  if (curScreen !== 'm2' || M2.mode !== 'pick') return;
  PK.list = r ? r.list : false; pickDraw();
}
function pickDraw(loading){
  camStop();
  const top = mTop('ネットスーパー　ピッキング', `<span class="netinfo">${netDot()}レジ ${PK.code}</span>${PK.cur ? '<button class="hbtn" data-pkback>注文一覧</button>' : '<button class="hbtn" data-pkre>更新</button>'}<button class="hbtn" data-pkreset>番号を変更</button>`);
  let body;
  if (PK.list === null) body = `<div class="dwait"><div class="spinner"></div><p>注文を取得しています…</p></div>`;
  else if (PK.list === false) body = `<div class="dwait"><p>レジから注文を取得できませんでした。<br>レジで「レジ」か「有人レジ」の画面を開き、番号をご確認ください</p><button class="btn gray" data-pkre>もう一度</button></div>`;
  else if (!PK.cur){
    const l = PK.list;
    body = `<div class="spad2"><h3 class="pkh">ネットのご注文（お受け取り待ち）</h3>${l.length ? l.map((r, i) => `<button class="pkord ${r.picked ? 'ok' : ''}" data-pko="${i}"><div><b>${esc(r.no)}</b><span>${esc(r.name)} 様</span></div><div><small>${esc(r.date)} ${esc(r.time)}</small><small>${r.items.reduce((s, x) => s + x.q, 0)}点</small></div><em>${r.picked ? '準備完了' : 'ピッキング待ち'}</em></button>`).join('') : '<p class="none">お受け取り待ちのネットのご注文はありません</p>'}</div>`;
  } else {
    const r = PK.cur, need = r.items.reduce((s, x) => s + x.q, 0), got = r.items.reduce((s, x) => s + Math.min(x.q, PK.got[x.p.code] || 0), 0);
    body = `<div class="sibody"><div class="sileft"><div class="cam ok sicam"><div id="pkreader" class="reader"></div><div class="laser"></div><span class="camlabel">商品を読み取ってカゴへ</span><div class="camoff" id="pkcoff"></div></div><div class="pkprog"><b>${got} / ${need}点</b><div><i style="width:${need ? got / need * 100 : 0}%"></i></div></div></div>
      <div class="siright sicol"><h3 class="pkh">${esc(r.no)}　${esc(r.name)} 様</h3>${r.items.map(x => { const g = Math.min(x.q, PK.got[x.p.code] || 0); return `<div class="pkit ${g >= x.q ? 'ok' : ''}"><i>${art(x.p)}</i><span>${esc(x.p.name)}</span><b>${g} / ${x.q}</b>${g >= x.q ? '<em>✓</em>' : ''}</div>`; }).join('')}
      <div class="gobtns"><button class="btn gray" data-pkclr>やり直す</button><button class="btn green" data-pkdone ${got >= need ? '' : 'disabled'}>ピッキング完了</button></div></div></div>`;
  }
  $('#m2').innerHTML = top + body; show('m2');
  if (PK.cur) camStart('pkreader', 'environment', code => pickScan(code)).catch(() => { const o = $('#pkcoff'); if (o) o.innerHTML = '<span>カメラが使えません</span>'; });
}
function pickScan(code){
  const r = PK.cur; if (!r || $('#ov').classList.contains('on')) return;
  const x = r.items.find(y => y.p.code === code || (y.p.codes || []).includes(code));
  if (!x){ SFX.err(); toast('このご注文の商品ではありません'); return; }
  if ((PK.got[x.p.code] || 0) >= x.q){ SFX.err(); toast(`${x.p.name} はすべてカゴに入っています`); return; }
  PK.got[x.p.code] = (PK.got[x.p.code] || 0) + 1; SFX.beep(); toast(`${x.p.name} をカゴに入れました`); pickDraw();
}
/* レジ側 */
function pickBus(m, reply){
  const l = resvList();
  if (m.t === 'pickList') return reply({list:l.filter(r => r.online && r.status === '予約中').map(r => ({no:r.no, name:r.name, date:r.date, time:r.time, picked:!!r.picked, items:r.items.map(x => ({p:{code:x.p.code, codes:x.p.codes || [], name:x.p.name, art:x.p.art, c:x.p.c, c2:x.p.c2}, q:x.q}))}))});
  if (m.t === 'pickDone'){ const r = l.find(y => y.no === m.no); if (!r) return reply({ok:false}); r.picked = Date.now(); LS.set('sc:resv', l); toast(`ネットのご注文 ${r.no}（${r.name} 様）の準備ができました`, 3500); return reply({ok:true}); }
}

/* ---------- サービスカウンター ---------- */
const SV = {code:'', tab:'gift', gv:1000, gn:1, issued:null, ex:1000};
const EXCH = {1000:[['100円×10', [[100, 10]]], ['500円×1・100円×5', [[500, 1], [100, 5]]], ['50円×20', [[50, 20]]], ['10円×100', [[10, 100]]]], 5000:[['1000円×5', [[1000, 5]]], ['1000円×4・500円×2', [[1000, 4], [500, 2]]]], 10000:[['1000円×10', [[1000, 10]]], ['5000円×1・1000円×5', [[5000, 1], [1000, 5]]]]};
const ANN = [
  ['迷子のお知らせ', 'n', 'お子さまのお名前', n => `ご来店中のお客さまに、迷子のお知らせをいたします。${n || 'お子さま'}が、お連れさまをお待ちです。お心当たりのお客さまは、サービスカウンターまでお越しください。`],
  ['お車の呼び出し', 'n', '車の色・ナンバー', n => `ご来店中のお客さまに、お呼び出しを申し上げます。${n || 'お車'}でお越しのお客さま、サービスカウンターまでお越しください。`],
  ['タイムセール', 'n', 'セールの商品', n => `ご来店中のお客さまにお知らせいたします。ただいまより、${n || '一部の商品'}のタイムセールを開始いたします。どうぞこの機会をお見逃しなく。`],
  ['お会計のご案内', '', '', () => 'ただいま、レジが大変混み合っております。空いているレジ、またはセルフレジをご利用ください。'],
  ['閉店のお知らせ', '', '', () => `本日も、${SET.store}にご来店いただき、誠にありがとうございます。まもなく閉店のお時間です。お買い忘れのないよう、ご注意ください。`],
  ['自由に入力', 'n', '放送する文章', n => n]
];
function annChime(){ [[784, 0], [659, .45], [523, .9], [392, 1.35]].forEach(([f, t]) => tone(f, t, .6, 'sine', .16)); }
function annPlay(text){ annChime(); setTimeout(() => say(text), 2000); toast('放送：' + text.slice(0, 40) + (text.length > 40 ? '…' : ''), 6000); }
function startService(code){
  SV.code = code || LS.get('sc:svcode', '');
  if (!/^\d{4}$/.test(SV.code)){ $('#m2').innerHTML = mTop('サービスカウンター') + pairForm('sc:svcode', 'レジと接続'); show('m2'); return; }
  LS.set('sc:svcode', SV.code); SV.issued = null; svDraw();
}
function svDraw(){
  camStop();
  const top = mTop('サービスカウンター', `<span class="netinfo">${netDot()}レジ ${SV.code}</span><button class="hbtn" data-svreset>番号を変更</button>`);
  const tabs = `<div class="stabs">${[['gift', '商品券'], ['exch', '両替'], ['lost', '落とし物'], ['ann', '店内放送']].map(([k, n]) => `<button data-svt="${k}" class="${SV.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  let body;
  if (SV.tab === 'gift'){
    if (SV.issued) body = `<div class="svbox"><h2>商品券を発行しました</h2><div class="gcards">${SV.issued.map(g => `<div class="gcard"><small>${esc(SET.store)}</small><b>なかよし商品券</b><em class="yen">${yen(g.v)}</em><div class="qr">${qrSVG('NKGC:' + g.id)}</div><small>No.${esc(g.id)}</small></div>`).join('')}</div>
      <p>お客さまのなかよしペイに送る場合は、「お支払い」のバーコードをカメラにかざしていただいてください</p><div class="cam ok svcam"><div id="svreader" class="reader"></div><div class="laser"></div><span class="camlabel">なかよしペイを読み取る</span><div class="camoff" id="svcoff"></div></div><button class="btn blue" data-svgdone>完了</button></div>`;
    else body = `<div class="svbox"><h2>商品券の販売</h2><p>なかよし商品券は、つないでいるレジでお会計のときにご利用いただけます（おつりは出ません）</p>
      <div class="svrow"><span>券の種類</span>${[500, 1000, 3000].map(v => `<button class="tog ${SV.gv === v ? 'on' : ''}" data-svgv="${v}">${yen(v)}券</button>`).join('')}</div>
      <div class="svrow"><span>枚数</span><span class="gq"><button data-svgn="-">−</button><b>${SV.gn}</b><button data-svgn="+">＋</button></span><span>枚</span></div>
      <div class="chgamt"><small>お会計（現金）</small><b class="yen">${yen(SV.gv * SV.gn)}</b></div>
      <button class="btn green" data-svgsell>現金をお預かりして発行する</button></div>`;
  } else if (SV.tab === 'exch'){
    const opts = EXCH[SV.ex];
    body = `<div class="svbox"><h2>両替</h2><div class="svrow"><span>お預かりするお札</span>${[1000, 5000, 10000].map(v => `<button class="tog ${SV.ex === v ? 'on' : ''}" data-svex="${v}">${v.toLocaleString()}円札</button>`).join('')}</div>
      <p>両替の内容を選択してください</p><div class="svexo">${opts.map((o, i) => `<button class="btn gray" data-svexo="${i}">${o[0]}</button>`).join('')}</div><div class="svout" id="svout"></div></div>`;
  } else if (SV.tab === 'lost'){
    const l = LS.get('sc:lost', []);
    body = `<div class="svbox"><h2>落とし物の受付</h2><div class="svrow"><input id="lname" maxlength="16" placeholder="品物（例：青いぼうし）"><select id="lplace">${['レジの近く', '売り場', '入口', 'トイレ', '駐車場'].map(p => `<option>${p}</option>`).join('')}</select><button class="btn green" data-lostadd>受付</button></div>
      ${l.length ? l.map((x, i) => `<div class="lostrow ${x.back ? 'done' : ''}"><span>${hm(x.at)}</span><b>${esc(x.name)}</b><small>${esc(x.place)}</small>${x.back ? `<em>お渡し済み</em>` : `<button class="tog" data-lostback="${i}">お渡しした</button>`}</div>`).join('') : '<p class="none">受け付けた落とし物はありません</p>'}</div>`;
  } else {
    body = `<div class="svbox"><h2>店内放送</h2><p>放送する内容を選択してください。つないでいるレジでも流れます</p><div class="anngrid">${ANN.map((a, i) => `<button class="btn ${i === SV.ann ? 'blue' : 'gray'}" data-anns="${i}">${a[0]}</button>`).join('')}</div>
      ${SV.ann != null ? `${ANN[SV.ann][1] ? `<div class="svrow"><input id="annin" maxlength="60" placeholder="${ANN[SV.ann][2]}" style="flex:1"></div>` : ''}<button class="btn green" data-annplay>放送する</button>` : ''}</div>`;
  }
  $('#m2').innerHTML = top + tabs + `<div class="stbody">${body}</div>`; show('m2');
  if (SV.tab === 'gift' && SV.issued) camStart('svreader', SET.cam, code => svGiftSend(code)).catch(() => { const o = $('#svcoff'); if (o) o.innerHTML = '<span>カメラが使えません</span>'; });
}
async function svGiftSend(code){
  const wid = walletOf(code); if (!wid || !SV.issued){ SFX.err(); toast('なかよしペイのお支払いのバーコードをかざしてください'); return; }
  camStop(); SFX.beep(); busPub('w/' + wid, {t:'gift', list:SV.issued.map(g => ({id:g.id, v:g.v})), store:SET.store});
  toast('なかよしペイに商品券を送りました', 3000); say('なかよしペイに、商品券をお送りしました'); SV.issued = null; svDraw();
}
/* レジ側：商品券の発行・確認 */
const giftDB = () => LS.get('sc:gifts', {});
function giftBus(m, reply){
  if (m.t === 'giftNew'){ const v = [500, 1000, 3000].includes(+m.v) ? +m.v : 500, n = Math.max(1, Math.min(5, +m.n || 1)), db = giftDB(), out = [];
    for (let i = 0; i < n; i++){ let id; do { id = String(Math.floor(1e7 + Math.random() * 9e7)); } while (db[id]); db[id] = {v, at:Date.now(), used:0}; out.push({id, v}); }
    LS.set('sc:gifts', db); return reply({ok:true, list:out}); }
}
const giftOff = () => { const pre = Math.max(0, R.cart.reduce((s, x) => s + x.p.price * x.q, 0) + (R.bag ? R.bag.price : 0) - couponOff() - dealOff()); return Math.min(pre, (R.gifts || []).reduce((s, g) => s + g.v, 0)); };
function giftApply(id){
  const g = giftDB()[id];
  if (!g) return 'このお店で発行された商品券ではありません';
  if (g.used) return 'この商品券はすでに使用されています';
  R.gifts = R.gifts || []; if (R.gifts.some(x => x.id === id)) return 'この商品券はすでに読み取り済みです';
  R.gifts.push({id, v:g.v}); return '';
}
function giftUse(list){ if (!list || !list.length) return; const db = giftDB(); list.forEach(g => { if (db[g.id]) db[g.id].used = Date.now(); }); LS.set('sc:gifts', db); }
const giftRows = () => (R.gifts || []).map(g => `<div class="row cpn"><i>${IC.card()}</i><span class="nm">なかよし商品券 ${yen(g.v)}<small>No.${esc(g.id)}</small></span><span></span><span class="qty"></span><span class="am yen">-${yen(g.v)}</span></div>`).join('');

/* ---------- 共通 ---------- */
const M2 = {mode:''};
function startM2(m, arg){ M2.mode = m; if (m === 'charge') startCharge(); else if (m === 'hq') startHQ(); else if (m === 'pick') startPick(arg); else startService(arg); }
document.addEventListener('pointerdown', e => {
  if (curScreen !== 'm2' || M2.mode !== 'charge' || CHG.st !== 'cash') return;
  const mo = e.target.closest('[data-chgm]'); if (!mo) return;
  startDrag(e, mo, +mo.dataset.chgm, (w, v) => {
    if (!w) return; const isBill = v >= 1000;
    if ((w === 'bill') !== isBill){ SFX.err(); toast(isBill ? 'お札は「紙幣投入口」に入れてください' : '小銭は「硬貨投入口」に入れてください'); return; }
    if (CHG.paid + v > 50000){ SFX.err(); toast('一度にチャージできるのは 50,000円 までです'); return; }
    isBill ? SFX.bill() : SFX.coin(); CHG.paid += v; chargeDraw();
  });
});
document.addEventListener('click', async e => {
  if (curScreen !== 'm2') return;
  const t = e.target;
  if (t.closest('[data-m2mode]')){ SFX.tap(); camStop(); renderMode(); return; }
  if (t.closest('[data-rconnect]')){ const c = ($('#rcode').value || '').trim(); if (!/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の番号を入力してください'); return; } SFX.ok(); M2.mode === 'pick' ? startPick(c) : startService(c); return; }
  /* チャージ機 */
  if (t.closest('[data-chgcancel]')){ SFX.tap(); if (CHG.paid) toast(`${yen(CHG.paid)} を返金しました`); Object.assign(CHG, {wid:'', paid:0, st:'idle'}); chargeDraw(); return; }
  if (t.closest('[data-chgok]')){ chargeDo(); return; }
  if (t.closest('[data-chgnext]')){ SFX.tap(); Object.assign(CHG, {wid:'', paid:0, st:'idle'}); chargeDraw(); return; }
  /* 本部 */
  if (t.closest('[data-hqload]')){ SFX.tap(); hqLoad(); return; }
  const hp = t.closest('[data-hqper]'); if (hp){ SFX.tap(); HQ.per = hp.dataset.hqper; hqDraw(); return; }
  const hd = t.closest('[data-hqdel]'); if (hd){ SFX.tap(); HQ.codes = HQ.codes.filter(c => c !== hd.dataset.hqdel); LS.set('sc:hqcodes', HQ.codes); hqDraw(); return; }
  if (t.closest('[data-hqadd]')){ const c = ($('#hqcode').value || '').trim(); if (!/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の接続番号を入力してください'); return; } if (!HQ.codes.includes(c)){ HQ.codes.push(c); LS.set('sc:hqcodes', HQ.codes); } SFX.ok(); hqLoad(); return; }
  /* ピッキング */
  if (t.closest('[data-pkre]')){ SFX.tap(); pickLoad(); return; }
  if (t.closest('[data-pkreset]')){ SFX.tap(); LS.set('sc:pkcode', ''); startPick(); return; }
  if (t.closest('[data-pkback]')){ SFX.tap(); PK.cur = null; pickLoad(); return; }
  const po = t.closest('[data-pko]'); if (po){ SFX.tap(); PK.cur = PK.list[+po.dataset.pko]; PK.got = PK.cur.picked ? Object.fromEntries(PK.cur.items.map(x => [x.p.code, x.q])) : {}; pickDraw(); return; }
  if (t.closest('[data-pkclr]')){ SFX.tap(); PK.got = {}; pickDraw(); return; }
  if (t.closest('[data-pkdone]')){ const r = await busReq('reg/' + PK.code, {t:'pickDone', no:PK.cur.no}, 6000); if (!r || !r.ok){ SFX.err(); toast('レジに届きませんでした'); return; } SFX.ok(); say('ピッキングが完了しました'); toast(`${PK.cur.no} のピッキングが完了しました`); PK.cur = null; pickLoad(); return; }
  /* サービスカウンター */
  if (t.closest('[data-svreset]')){ SFX.tap(); LS.set('sc:svcode', ''); startService(); return; }
  const st = t.closest('[data-svt]'); if (st){ SFX.tap(); SV.tab = st.dataset.svt; SV.issued = null; svDraw(); return; }
  const gv = t.closest('[data-svgv]'); if (gv){ SFX.tap(); SV.gv = +gv.dataset.svgv; svDraw(); return; }
  const gn = t.closest('[data-svgn]'); if (gn){ SFX.tap(); SV.gn = Math.max(1, Math.min(5, SV.gn + (gn.dataset.svgn === '+' ? 1 : -1))); svDraw(); return; }
  if (t.closest('[data-svgsell]')){ await busReady(6000); const r = await busReq('reg/' + SV.code, {t:'giftNew', v:SV.gv, n:SV.gn}, 6000); if (!r || !r.ok){ SFX.err(); toast('レジに接続できません。レジの画面を開き、番号をご確認ください', 3500); return; } SFX.pay(); say('商品券を発行しました'); SV.issued = r.list; svDraw(); return; }
  if (t.closest('[data-svgdone]')){ SFX.tap(); SV.issued = null; svDraw(); return; }
  const ex = t.closest('[data-svex]'); if (ex){ SFX.tap(); SV.ex = +ex.dataset.svex; svDraw(); return; }
  const eo = t.closest('[data-svexo]'); if (eo){ const o = EXCH[SV.ex][+eo.dataset.svexo]; let k = 0; $('#svout').innerHTML = `<small>${SV.ex.toLocaleString()}円札をお預かりしました。こちらをお受け取りください</small><div class="cmcoins">${o[1].map(([v, n]) => Array.from({length:Math.min(n, 12)}, () => `<span class="cmc" style="animation-delay:${(k++) * .06}s">${moneySVG(v, v >= 1000 ? .5 : .8)}</span>`).join('') + (n > 12 ? `<b>…×${n}</b>` : '')).join('')}</div>`; SFX.coin(); setTimeout(SFX.coin, 300); say('両替でございます'); return; }
  if (t.closest('[data-lostadd]')){ const n = ($('#lname').value || '').trim(); if (!n){ SFX.err(); toast('品物を入力してください'); return; } const l = LS.get('sc:lost', []); l.unshift({name:n, place:$('#lplace').value, at:Date.now()}); LS.set('sc:lost', l.slice(0, 50)); SFX.ok(); svDraw(); return; }
  const lb = t.closest('[data-lostback]'); if (lb){ const l = LS.get('sc:lost', []); if (l[+lb.dataset.lostback]) l[+lb.dataset.lostback].back = Date.now(); LS.set('sc:lost', l); SFX.ok(); svDraw(); return; }
  const as = t.closest('[data-anns]'); if (as){ SFX.tap(); SV.ann = +as.dataset.anns; svDraw(); return; }
  if (t.closest('[data-annplay]')){ const a = ANN[SV.ann], text = a[3](($('#annin') ? $('#annin').value : '').trim()); if (!text){ SFX.err(); toast('文章を入力してください'); return; } annPlay(text); busPub('reg/' + SV.code, {t:'announce', text}); return; }
});
