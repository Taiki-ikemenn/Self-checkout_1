/* ===================== 有人レジ ===================== */
const DEPTS = [['青果', 'carrot', '#3e9b4f'], ['精肉', 'pack', '#d8343a'], ['鮮魚', 'pack', '#2f8fd8'], ['惣菜', 'bento', '#ff9a1f'], ['パン', 'bread', '#a0642a'], ['菓子', 'snack', '#f06fa0'], ['飲料', 'bottle', '#2f8fd8'], ['日用品', 'tissue', '#8e44ad']];
const POS = {clerk:LS.get('sc:posClerk', ''), phase:'reg', input:'', mult:0, sel:-1, method:'cash', rec:null, busy:false};
const posItemCam = () => SET.posItemCam || 'user', posCpnCam = () => SET.posCpnCam || 'environment', posPayCam = () => SET.posPayCam || 'environment';
const camName = f => f === 'user' ? '前のカメラ' : '後ろのカメラ';
function posReset(){
  R.cart = []; R.bag = null; R.pay = null; R.coupons = []; R.gifts = []; R.walletId = ''; R.codeHook = null; R.goWid = ''; R.lastAdd = ''; R.dealsFixed = null;
  Object.assign(POS, {phase:'reg', input:'', mult:0, sel:-1, method:'cash', rec:null, busy:false, cpn:false, resv:false}); R.ageOK = false; REG_DONE = null;
}
function renderPos(){
  camStop(); setLamp('g');
  if (!POS.clerk) return posLogin();
  $('#pos').innerHTML = `${hdr()}<div class="pbar"><span>担当：<b>${esc(POS.clerk)}</b></span><span class="pmsg" id="pmsg">${POS.resv ? '予約受付中：予約する商品をスキャンしてください' : '商品をスキャンしてください'}</span>${POS.resv ? '<span class="rsvtag">予約受付中</span>' : ''}<button class="tog" data-psign>レジ札</button><button class="tog" data-p="resvlist">予約一覧</button><button class="tog" data-p="ret">返品・取消</button><button class="tog" data-p="close">レジ締め</button><button class="tog" data-p="mode">モード選択</button></div>
    <div class="pmain"><div class="pleft"><div class="plist" id="plist"></div><div class="ptot" id="ptot"></div></div><div class="pright" id="pright"></div></div><div class="drawer" id="drawer"></div>`;
  show('pos'); posBadge(); posPanel(); posDraw();
}
function posBadge(){ const b = $('#pos .regno'); if (b) b.textContent = 'レジ ' + SET.regno; }
/* ---------- 担当者ログイン ---------- */
function posLogin(){
  camStop(); const names = LS.get('sc:posStaffs', []);
  $('#pos').innerHTML = `${hdr()}<div class="plogin"><h1>担当者ログイン</h1><p>担当者名を入力するか、一覧から選択してください</p>
    ${names.length ? `<div class="pnames">${names.map(n => `<button class="btn gray" data-plogin="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
    <div class="pin"><input id="pname" maxlength="10" placeholder="例：たろう"><button class="btn green" data-p="login">ログイン</button></div>
    <button class="btn gray" data-p="mode">モード選択</button></div>`;
  show('pos'); posBadge();
}
function posDoLogin(name){
  name = String(name || '').trim().slice(0, 10); if (!name){ SFX.err(); toast('担当者名を入力してください'); return; }
  POS.clerk = name; LS.set('sc:posClerk', name);
  LS.set('sc:posStaffs', [name].concat(LS.get('sc:posStaffs', []).filter(x => x !== name)).slice(0, 8));
  SFX.ok(); toast(`担当者「${name}」でログインしました`); posReset(); renderPos();
}
/* ---------- 右側（スキャン・テンキー・部門キー／お支払い） ---------- */
function posPanel(){
  const el = $('#pright'); if (!el) return;
  const camLabel = POS.phase === 'pay' ? `QRコード決済（${camName(posPayCam())}）` : POS.cpn ? `クーポン読み取り（${camName(posCpnCam())}）` : `商品読み取り（${camName(posItemCam())}）`;
  const cam = `<div class="cam ok pcam ${POS.phase === 'pay' && POS.method !== 'qr' ? 'idle' : ''}"><div id="pcreader" class="reader"></div><div class="laser"></div><span class="camlabel">${camLabel}</span><div class="camoff" id="pcoff">${POS.phase === 'pay' && POS.method !== 'qr' ? '<span>QRコード決済を選択すると、カメラが起動します</span>' : ''}</div></div>`;
  const lcd = `<div class="plcd" id="plcd"></div>`;
  const vis = {cash:[IC.cash(), '現金', 'お預り金額を入力してください'], card:[IC.card(), 'クレジットカード', 'カードを読み取ってください'], ic:[IC.card(), '電子マネー', 'なかよしICをタッチしてください'], kiosk:[IC.handy(), '精算機', 'お会計番号で精算機へご案内します']}[POS.method];
  const pvis = vis ? `<div class="pvis">${vis[0]}<div><b>${vis[1]}</b><small>${vis[2]}</small></div></div>` : '';
  const key = (k, cls) => `<button class="pk ${cls || ''}" data-pk="${k}">${k}</button>`;
  if (POS.phase === 'done'){
    el.innerHTML = `<div class="pdone"><div class="recwrap">${receiptHTML(POS.rec)}</div><div class="pdb">${POS.rec.kind === '現金' && POS.rec.change % 1000 && !POS.rec.bokin && bokinOn() ? `<button class="btn orange" data-pbokin>端数募金 ${yen(POS.rec.change % 1000)}</button>` : ''}${kujiOK(POS.rec) && !POS.rec.kuji ? '<button class="btn blue" data-pkuji>スピードくじ</button>' : ''}<button class="btn gray" data-p="ryoshu">領収書</button><button class="btn green" data-p="next">次のお客さま</button></div></div>`;
  } else if (POS.phase === 'pay'){
    el.innerHTML = (POS.method === 'qr' ? cam : pvis) + lcd + `<div class="pmeth">${[['cash', '現金'], ['card', 'クレジット'], ['ic', '電子マネー'], ['qr', 'QRコード決済'], ['kiosk', '精算機']].map(([k, n]) => `<button class="pm ${POS.method === k ? 'on' : ''}" data-pm="${k}" ${k !== 'cash' && hasBill() ? 'disabled' : ''}>${n}</button>`).join('')}${hasBill() ? '<small class="pnote">公共料金は現金のみのお取り扱いです</small>' : ''}</div>
      ${POS.method === 'cash' ? `<div class="pquick">${[1000, 5000, 10000].map(v => `<button class="pk q" data-pq="${v}">${v.toLocaleString()}円</button>`).join('')}<button class="pk q" data-pk="ちょうど">ちょうど</button></div>` : POS.method === 'ic' ? `<div class="pcardw"><button class="btn blue" data-p="icread">タッチ（読み取り）</button><small>お客さまのなかよしペイ「電子マネー」でタッチしても読み取れます</small></div>` : POS.method === 'kiosk' ? `<div class="pcardw"><button class="btn blue" data-p="tokiosk">精算機へ送る</button><small>お会計番号をお伝えし、精算機でお支払いいただきます（精算機で接続番号 ${pairCode()} を入力）</small></div>` : POS.method === 'card' ? `<div class="pcardw"><button class="btn blue" data-p="cardread">カードを読み取る</button><small>お客さまの なかよしペイで「カード」を上にスワイプしても読み取れます</small></div>` : `<div class="pcardw"><small>お客さまのスマートフォンのバーコードを、${camName(posPayCam())}にかざしていただいてください</small></div>`}
      <div class="pkeys">${['7', '8', '9'].map(k => key(k)).join('')}${key('C', 'fn')}${['4', '5', '6'].map(k => key(k)).join('')}${key('戻る', 'fn')}${['1', '2', '3'].map(k => key(k)).join('')}${key('00')}${key('0', 'w2')}${key('お預り', 'big w2')}</div>`;
  } else {
    el.innerHTML = cam + lcd + `<div class="pdepts">${DEPTS.map((d, i) => `<button class="pd" data-pd="${i}" style="--c:${d[2]}">${d[0]}</button>`).join('')}${POS.resv ? '<button class="pd" data-p="pick" style="--c:#13a05a">商品を選ぶ</button>' : `<button class="pd cpnk ${POS.cpn ? 'on' : ''}" data-p="cpn" style="--c:#e8222e">${POS.cpn ? '商品読み取りに戻る' : 'クーポン'}</button>`}<button class="pd" data-p="bill" style="--c:#1c4f9c" ${POS.resv ? 'disabled' : ''}>公共料金</button><button class="pd" data-p="parcel" style="--c:#a0642a" ${POS.resv ? 'disabled' : ''}>宅配便</button><button class="pd ${POS.resv ? 'cpnk on' : ''}" data-p="resv" style="--c:#8e44ad">${POS.resv ? '予約をやめる' : '予約'}</button><button class="pd" data-p="tbc" style="--c:#5a6470" ${POS.resv ? 'disabled' : ''}>タバコ</button><button class="pd" data-pstk style="--c:#d98c00" ${POS.resv ? 'disabled' : ''}>値引シール</button><button class="pd" data-p="rsvcall" style="--c:#6d3a8f" ${POS.resv ? 'disabled' : ''}>予約呼出</button><button class="pd" data-p="toes" style="--c:#ff8a1f" ${POS.resv ? 'disabled' : ''}>テーブル会計</button></div>
      <div class="pkeys">${['7', '8', '9'].map(k => key(k)).join('')}${key('×', 'fn')}${['4', '5', '6'].map(k => key(k)).join('')}${key('取消', 'fn red')}${['1', '2', '3'].map(k => key(k)).join('')}${key('C', 'fn')}${key('0')}${key('00')}${POS.resv ? `<button class="pk big w2 rsvk" data-pk="小計">予約確定</button>` : key('小計', 'big w2')}</div>`;
  }
  posLcd(); posCam();
}
function posCam(){
  if (curScreen !== 'pos') return;
  if (POS.phase === 'reg' && !POS.cpn && handyOn()){ camStop(); const o = $('#pcoff'); if (o){ const c = o.parentElement; c.classList.remove('ok'); c.classList.add('handy'); const l = c.querySelector('.camlabel'); if (l) l.textContent = 'ハンディスキャナー接続中'; o.innerHTML = `${IC.handy()}<span>ハンディスキャナーで読み取ってください</span>`; } return; }
  if (POS.phase === 'reg') camStart('pcreader', POS.cpn ? posCpnCam() : posItemCam(), code => posCode(code)).catch(() => posOff());
  else if (POS.phase === 'pay' && POS.method === 'qr' && !POS.busy) camStart('pcreader', posPayCam(), code => posCode(code)).catch(() => posOff());
  else camStop();
}
function posOff(){ const o = $('#pcoff'); if (o){ o.parentElement.classList.remove('ok'); o.innerHTML = '<span>カメラが使えません</span>'; } }
function posLcd(){
  const e = $('#plcd'); if (!e) return;
  if (POS.phase === 'pay' && R.pay) R.pay.paid = POS.method === 'cash' ? (+POS.input || 0) : 0;
  const lab = POS.phase === 'pay' ? (POS.method === 'cash' ? 'お預り' : POS.method === 'card' ? 'クレジット' : POS.method === 'ic' ? '電子マネー' : POS.method === 'kiosk' ? '精算機' : 'QRコード決済') : POS.mult ? `数量 ×${POS.mult}` : '入力';
  e.innerHTML = `<small>${lab}</small><b>${POS.input ? Number(POS.input).toLocaleString() : POS.phase === 'pay' && POS.method !== 'cash' ? yen(total()) : '0'}</b>`;
}
function posMsg(t, err){ const m = $('#pmsg'); if (m){ m.textContent = t; m.classList.toggle('err', !!err); } }
function posErr(t){ SFX.err(); posMsg(t, true); }
/* ---------- 左側（明細・合計） ---------- */
function posDraw(){
  const l = $('#plist'), tt = $('#ptot'); if (!l || !tt) return;
  const sel = POS.sel >= 0 ? POS.sel : R.cart.length - 1;
  l.innerHTML = R.cart.length ? R.cart.map((x, i) => `<div class="prow ${i === sel && POS.phase === 'reg' ? 'on' : ''}" data-psel="${i}"><span class="no">${i + 1}</span><span class="nm">${esc(x.p.name)}${x.p.sale ? `<em class="saletag">${esc(x.p.sale)}</em>` : ''}</span><span class="q">${x.q > 1 ? `${yen(x.p.price)} ×${x.q}` : ''}</span><b class="yen">${yen(x.p.price * x.q)}</b></div>`).join('')
    + dealCalc().map(x => `<div class="prow cpn"><span class="no">割</span><span class="nm">まとめ買い ${esc(x.name)}${x.why ? `<small>${esc(x.why)}</small>` : ''}</span><span class="q"></span><b class="yen">${x.off ? '-' + yen(x.off) : ''}</b></div>`).join('')
    + couponCalc().map(x => `<div class="prow cpn"><span class="no">券</span><span class="nm">クーポン ${esc(x.d.name)}${x.why ? `<small>${esc(x.why)}</small>` : ''}</span><span class="q"></span><b class="yen">-${yen(x.off)}</b></div>`).join('')
    + (R.gifts || []).map(g => `<div class="prow cpn"><span class="no">券</span><span class="nm">なかよし商品券<small>No.${esc(g.id)}</small></span><span class="q"></span><b class="yen">-${yen(g.v)}</b></div>`).join('')
    : '<div class="pempty">商品をスキャンするか、金額を入力して部門キーを押してください</div>';
  const r = l.querySelector('.prow.on') || l.lastElementChild; if (r && r.scrollIntoView) r.scrollIntoView({block:'nearest'});
  const pay = POS.phase === 'done' && POS.rec ? `<div class="r"><span>${esc(POS.rec.kind)}</span><b class="yen">${yen(POS.rec.paid)}</b></div>${POS.rec.change != null ? `<div class="r chg"><span>おつり</span><b class="yen">${yen(POS.rec.change)}</b></div>` : ''}` : '';
  tt.innerHTML = `<div class="r"><span>点数</span><b>${count()}点</b></div><div class="r big"><span>${POS.phase === 'reg' ? '小計' : '合計'}</span><b class="yen">${yen(total())}</b></div>${pay}`;
}
/* ---------- キー ---------- */
function posKey(k){
  if (POS.phase === 'done' || POS.busy) return;
  SFX.tap();
  if (/^\d+$/.test(k)){ if ((POS.input + k).length <= 7) POS.input = (POS.input + k).replace(/^0+(?=\d)/, ''); posLcd(); return; }
  if (k === 'C'){ POS.input = ''; POS.mult = 0; posLcd(); posMsg(POS.phase === 'pay' ? 'お支払い方法を選択してください' : '商品をスキャンしてください'); return; }
  if (POS.phase === 'reg'){
    if (k === '×'){ if (!+POS.input) return posErr('数量を入力してから「×」を押してください'); POS.mult = Math.min(99, +POS.input); POS.input = ''; posLcd(); posMsg(`数量 ×${POS.mult}：商品をスキャンするか、部門キーを押してください`); return; }
    if (k === '取消'){ const i = POS.sel >= 0 ? POS.sel : R.cart.length - 1; if (i < 0) return posErr('取り消す商品がありません'); const x = R.cart.splice(i, 1)[0]; POS.sel = -1; posMsg(`取消：${x.p.name}`); posDraw(); return; }
    if (k === '小計'){
      if (!R.cart.length) return posErr('商品が登録されていません');
      if (POS.resv) return resvConfirm();
      if (ageWait()) return posAgeDlg();
      POS.phase = 'pay'; POS.method = 'cash'; POS.input = ''; R.pay = {kind:'cash', st:'wait', paid:0};
      say(`合計、${total()}円でございます`); posPanel(); posDraw(); posMsg('お支払い方法を選択し、お預り金額を入力してください'); return;
    }
  }
  if (POS.phase === 'pay'){
    if (k === '戻る'){ POS.phase = 'reg'; R.pay = null; POS.input = ''; posPanel(); posDraw(); posMsg('商品をスキャンしてください'); return; }
    if (k === 'ちょうど'){ POS.method = 'cash'; POS.input = String(total()); k = 'お預り'; }
    if (k === 'お預り'){
      if (POS.method !== 'cash') return posErr('お預りは現金のときに使用します');
      const v = +POS.input; if (!v && total()) return posErr('お預り金額を入力してください');
      if (v < total()) return posErr(`お預り金額が ${yen(total() - v)} 不足しています`);
      posPay({kind:'現金', paid:v, change:v - total()});
    }
  }
}
function posDept(i){
  if (POS.phase !== 'reg') return;
  const d = DEPTS[+i], v = +POS.input;
  if (!v) return posErr('金額を入力してから部門キーを押してください');
  addProd({code:`DEPT${i}-${v}`, name:d[0], price:v, art:d[1], c:d[2], dept:true}, POS.mult || 1);
  POS.mult = 0; POS.input = ''; POS.sel = -1; posDraw(); posLcd(); posMsg(`${d[0]}　${yen(v)}`);
}
/* ---------- スキャン（カメラ・ハンディ） ---------- */
function posCode(code){
  if (curScreen !== 'pos' || POS.busy || regClosed()) return;
  if (POS.phase === 'pay'){ if (POS.method === 'qr') posQR(code); return; }
  if (POS.phase !== 'reg') return;
  const cp = code.match(/^NKCPN:([A-Z]):(\d{10})$/); if (cp){ applyCoupon(cp[1], cp[2]); posDraw(); posMsg('クーポンを読み取りました'); if (POS.cpn){ POS.cpn = false; posPanel(); } return; }
  if (POS.cpn) return posErr('クーポンのバーコードではありません');
  const gm = code.match(/^NKGO:(\d{10}):(.+)$/); if (gm){ goImport(gm[1], gm[2]).then(() => { posDraw(); posMsg('なかよしGOの商品を読み込みました'); }); return; }
  const tc = code.match(/^NKTOES:(\d{6})$/); if (tc) return posToesCode(tc[1]);
  const gc = code.match(/^NKGC:(\d{8})$/); if (gc){ const er = giftApply(gc[1]); if (er) return posErr(er); SFX.ok(); posDraw(); posMsg('商品券を読み取りました'); return; }
  const rm = code.match(/^NKRSV:(R\d{3}):(\w+)$/); if (rm){ posResvApply(resvLoad(rm[1], rm[2])); return; }
  const bm = code.match(/^NKBILL:([0-9A-Z]{6,10}):(\d{1,6}):(\d):(\d{10})$/);
  if (bm){ if (R.cart.some(x => x.p.bill && x.p.bill.id === bm[1])) return posErr('この払込票はすでに読み取りました'); const it = billItem(bm[1], +bm[2], +bm[3], bm[4]); addProd(it, 1); if (!R.walletId) R.walletId = bm[4]; POS.sel = -1; posDraw(); posMsg(`${it.name}　${yen(it.price)}`); say('公共料金のお支払いですね'); return; }
  const st = stkParse(code); if (st) return posSticker(st);
  if (/^NK|^20\d{11}$/.test(code)) return posErr('お支払いの際に読み取ってください');
  const p = findProd(code); if (!p) return posErr(`登録されていない商品です（${code}）`);
  addProd(p, POS.mult || 1); POS.mult = 0; POS.input = ''; POS.sel = -1; posDraw(); posLcd(); posMsg(`${p.name}　${yen(withSale(p).price)}`);
  if (p.age && !R.ageOK && !POS.resv) posAgeDlg();
}
async function posQR(code){
  const wid = walletOf(code); if (!wid) return posErr('お支払い用のバーコードではありません');
  POS.busy = true; camStop(); SFX.beep(); posMsg('お支払い中です…');
  const res = await busReq('w/' + wid, {t:'pay', kind:'qr', amount:total(), store:SET.store}, 5000);
  POS.busy = false;
  if (res && res.ok === false){ say('残高が不足しています'); posErr('残高が不足しています。他のお支払い方法を選択してください'); posCam(); return; }
  R.walletId = wid; posPay({kind:'QRコード決済'});
}
function posCard(wid){
  if (curScreen !== 'pos' || POS.phase !== 'pay' || POS.method !== 'card' || POS.busy) return false;
  POS.busy = true; SFX.beep(); posMsg('処理中です…');
  if (wid){ R.walletId = wid; busPub('w/' + wid, {t:'pay', kind:'card', amount:total(), store:SET.store}); }
  setTimeout(() => { POS.busy = false; posPay({kind:'クレジットカード', card:'****' + (wid ? wid.slice(-4) : '3456')}); }, 1500);
  return true;
}
function posPay(info){
  camStop(); info.clerk = POS.clerk; info.staffed = true;
  const rec = makeRecord(info); POS.rec = rec; resvAfterPay(); REG_DONE = {total:rec.total, change:rec.change, kind:rec.kind};
  POS.phase = 'done'; R.pay = {kind:POS.method, st:'done', paid:rec.paid};
  SFX.pay(); say(rec.change != null ? `${rec.change}円のお返しでございます。ありがとうございました` : 'ありがとうございました');
  posMsg(rec.change != null ? `おつり ${yen(rec.change)} をお渡しください` : 'お支払いが完了しました');
  posPanel(); posDraw();
  if (rec.kind === '現金') posDrawer(rec.change);
}
/* ---------- タバコ（番号で） ---------- */
const TBC_PRICE = 600;
const tbcList = () => LS.get('sc:tobacco', {});
function tbcItem(n){ const t = tbcList()[n] || {}; return {code:'TBC-' + n, name:t.name || `タバコ ${n}番`, price:t.price || TBC_PRICE, art:'box', c:'#5a6470', c2:'#fff', age:true, tbc:n}; }
function posTobacco(){
  if (POS.phase !== 'reg' || POS.resv) return;
  const n = +POS.input; if (!n || n > 999) return posErr('タバコの番号を入力してから「タバコ」を押してください');
  const it = tbcItem(n), q = POS.mult || 1;
  addProd(it, q); POS.input = ''; POS.mult = 0; POS.sel = -1; posDraw(); posLcd(); posMsg(`${it.name}　${yen(it.price)}${q > 1 ? ' ×' + q : ''}`);
  if (!R.ageOK) posAgeDlg();
}
function tobaccoDlg(){
  const l = tbcList(), nums = Object.keys(l).map(Number).sort((a, b) => a - b);
  dialog(`<h2>タバコの番号</h2><p>有人レジでは、番号を入力して「タバコ」キーを押します。登録していない番号は「タバコ ○番」（${yen(TBC_PRICE)}）になります。</p>
    <div class="rtl">${nums.length ? nums.map(n => `<div class="rtr"><span>${n}番　${esc(l[n].name)}<small>${yen(l[n].price)}</small></span><button class="tog" data-d="del${n}">削除</button></div>`).join('') : '<p class="none">登録はまだありません</p>'}</div>
    <div class="adm"><div class="rowa"><span class="lab">番号</span><input id="tbn" inputmode="numeric" maxlength="3" style="width:90px" placeholder="18"><span class="lab">名前</span><input id="tbname" maxlength="16" placeholder="例：なかよしライト"><span class="lab">価格</span><input id="tbp" type="number" min="1" max="9999" value="${TBC_PRICE}" style="width:100px"></div></div>
    <div class="btns"><button class="btn gray" data-d="x">設定に戻る</button><button class="btn green" data-d="add">登録する</button></div>`, d => {
      SFX.tap();
      if (d === 'x'){ openAdmin(); return; }
      if (d.startsWith('del')){ const m = tbcList(); delete m[d.slice(3)]; LS.set('sc:tobacco', m); tobaccoDlg(); return; }
      const n = +($('#tbn').value || 0), name = ($('#tbname').value || '').trim().slice(0, 16), price = Math.round(+$('#tbp').value || 0);
      if (!n || n > 999){ SFX.err(); toast('番号を入力してください'); return; }
      if (!price){ SFX.err(); toast('価格を入力してください'); return; }
      const m = tbcList(); m[n] = {name:name || `タバコ ${n}番`, price}; LS.set('sc:tobacco', m); SFX.ok(); toast(`${n}番を登録しました`); tobaccoDlg();
    });
}
/* ---------- 公共料金（手入力）・宅配便の受付 ---------- */
function posBillDlg(){
  if (POS.phase !== 'reg') return;
  const v = +POS.input; if (!v) return posErr('金額を入力してから「公共料金」を押すか、払込票のバーコードを読み取ってください');
  dialog(`<h2>公共料金の種類を選択してください</h2><p>金額：<b>${yen(v)}</b></p><div class="pnames">${BILL_KINDS.map((b, i) => `<button class="btn gray" data-d="${i}">${b[0]}<small style="display:block;font-size:13px">${b[1]}</small></button>`).join('')}</div><div class="btns"><button class="btn gray" data-d="x">キャンセル</button></div>`, d => {
    SFX.tap(); closeDlg(); if (d === 'x') return;
    const id = Date.now().toString(36).toUpperCase().slice(-8), it = billItem(id, v, +d, '');
    addProd(it, 1); POS.input = ''; POS.mult = 0; POS.sel = -1; posDraw(); posLcd(); posMsg(`${it.name}　${yen(v)}`);
  });
}
function posParcelDlg(){
  if (POS.phase !== 'reg') return;
  const f = {size:1, area:0, when:0, to:''};
  const price = () => PCL_SIZES[f.size][1] + PCL_AREAS[f.area][1];
  const draw = () => dialog(`<h2>宅配便の受付</h2><div class="adm">
    <div class="rowa"><span class="lab">サイズ</span>${PCL_SIZES.map((s, i) => `<button class="tog ${f.size === i ? 'on' : ''}" data-d="s${i}">${s[0]}</button>`).join('')}</div>
    <div class="rowa"><span class="lab">お届け地域</span>${PCL_AREAS.map((a, i) => `<button class="tog ${f.area === i ? 'on' : ''}" data-d="a${i}">${a[0]}</button>`).join('')}</div>
    <div class="rowa"><span class="lab">お届け日時</span>${PCL_TIMES.map((t, i) => `<button class="tog ${f.when === i ? 'on' : ''}" data-d="w${i}">${t}</button>`).join('')}</div>
    <div class="rowa"><span class="lab">お届け先のお名前</span><input id="pclto" maxlength="12" value="${esc(f.to)}" placeholder="例：なかよし花子"></div>
    <div class="rowa"><span class="lab">運賃</span><b class="yen" style="font-size:28px;color:#e8222e">${yen(price())}</b></div></div>
    <div class="btns"><button class="btn gray" data-d="x">キャンセル</button><button class="btn green" data-d="ok">受け付ける</button></div>`, d => {
      f.to = ($('#pclto').value || '').trim().slice(0, 12); SFX.tap();
      if (d === 'x'){ closeDlg(); return; }
      if (d[0] === 's') f.size = +d.slice(1); else if (d[0] === 'a') f.area = +d.slice(1); else if (d[0] === 'w') f.when = +d.slice(1);
      if (d !== 'ok'){ draw(); return; }
      if (!f.to){ SFX.err(); toast('お届け先のお名前を入力してください'); return; }
      const n = String(Math.floor(1e11 + Math.random() * 9e11)), track = `${n.slice(0, 4)}-${n.slice(4, 8)}-${n.slice(8, 12)}`;
      const sz = PCL_SIZES[f.size][0];
      addProd({code:'PCL-' + n, name:`宅配便 ${sz}サイズ（${PCL_AREAS[f.area][0]}）`, price:price(), art:'box', c:'#a0642a', parcel:{track, size:sz, area:PCL_AREAS[f.area][0], when:PCL_TIMES[f.when], to:f.to}}, 1);
      closeDlg(); POS.sel = -1; posDraw(); posMsg(`宅配便を受け付けました（お問い合わせ番号 ${track}）`); say('お荷物をお預かりいたします');
    });
  draw();
}
/* ---------- レジ締め ---------- */
function posClose(){
  const today = new Date().toDateString(), l = jrnl().filter(r => r.staffed && new Date(r.at).toDateString() === today);
  const by = {}, kinds = {}; let sum = 0;
  l.forEach(r => { sum += r.total; const c = by[r.clerk || '不明'] = by[r.clerk || '不明'] || {n:0, t:0}; c.n++; c.t += r.total; kinds[r.kind] = (kinds[r.kind] || 0) + r.total; });
  dialog(`<h2>レジ締め</h2><p>本日の有人レジの売上です。精算してログアウトします。</p><div class="sales"><div class="ssum"><div><small>売上合計</small><b class="yen">${yen(sum)}</b></div><div><small>客数</small><b>${l.length}人</b></div><div><small>現金</small><b class="yen">${yen(kinds['現金'] || 0)}</b></div></div>
    <div class="scols"><div><h3>担当者別</h3>${Object.keys(by).length ? Object.entries(by).map(([n, c]) => `<div class="skind"><span>${esc(n)}（${c.n}件）</span><b class="yen">${yen(c.t)}</b></div>`).join('') : '<p class="none">記録はありません</p>'}</div>
    <div><h3>お支払い方法別</h3>${Object.keys(kinds).length ? Object.entries(kinds).map(([k, v]) => `<div class="skind"><span>${esc(k)}</span><b class="yen">${yen(v)}</b></div>`).join('') : '<p class="none">記録はありません</p>'}</div></div></div>
    <div class="btns"><button class="btn gray" data-d="x">キャンセル</button><button class="btn blue" data-d="out">精算してログアウト</button></div>`, d => {
      SFX.tap(); closeDlg(); if (d !== 'out') return;
      toast(`担当者「${POS.clerk}」がログアウトしました`); POS.clerk = ''; LS.set('sc:posClerk', ''); posReset(); renderPos();
    });
}
/* ---------- タップ ---------- */
document.addEventListener('click', e => {
  if (curScreen !== 'pos') return;
  const t = e.target;
  const k = t.closest('[data-pk]'); if (k){ posKey(k.dataset.pk); return; }
  const d = t.closest('[data-pd]'); if (d){ SFX.tap(); posDept(d.dataset.pd); return; }
  const q = t.closest('[data-pq]'); if (q){ SFX.tap(); POS.input = q.dataset.pq; posLcd(); return; }
  const m = t.closest('[data-pm]'); if (m && !POS.busy){ SFX.tap(); POS.method = m.dataset.pm; POS.input = ''; R.pay = {kind:POS.method, st:'wait', paid:0}; posPanel(); posMsg(POS.method === 'cash' ? 'お預り金額を入力してください' : POS.method === 'card' ? 'カードを読み取ってください' : POS.method === 'ic' ? 'なかよしICをタッチしてください' : POS.method === 'kiosk' ? '「精算機へ送る」を押してください' : 'お客さまのバーコードを読み取ってください'); return; }
  const s = t.closest('[data-psel]'); if (s && POS.phase === 'reg'){ SFX.tap(); POS.sel = +s.dataset.psel; posDraw(); return; }
  const lg = t.closest('[data-plogin]'); if (lg){ posDoLogin(lg.dataset.plogin); return; }
  const p = t.closest('[data-p]'); if (!p) return; const a = p.dataset.p; SFX.tap();
  if (a === 'login') posDoLogin($('#pname').value);
  else if (a === 'mode') renderMode();
  else if (a === 'close') posClose();
  else if (a === 'cardread') posCard('');
  else if (a === 'icread') posIC('');
  else if (a === 'ryoshu') ryoshuDlg(POS.rec);
  else if (a === 'tokiosk') posToKiosk();
  else if (a === 'bill') posBillDlg();
  else if (a === 'tbc') posTobacco();
  else if (a === 'rsvcall'){ if (POS.phase !== 'reg' || POS.resv) return; const n = +POS.input; if (!n) return posErr('予約番号（R のあとの数字）を入力してから「予約呼出」を押すか、スマートフォンの予約バーコードを読み取ってください'); POS.input = ''; posLcd(); posResvApply(resvLoad('R' + String(n).padStart(3, '0'), '')); }
  else if (a === 'resv') posResvToggle();
  else if (a === 'toes') posToesKey();
  else if (a === 'pick') posPickDlg();
  else if (a === 'resvlist') resvListDlg();
  else if (a === 'ret') posReturnDlg();
  else if (a === 'parcel') posParcelDlg();
  else if (a === 'cpn'){ if (POS.phase !== 'reg') return; POS.cpn = !POS.cpn; posPanel(); posMsg(POS.cpn ? 'クーポンのバーコードを読み取ってください' : '商品をスキャンしてください'); }
  else if (a === 'drawer'){ $('#drawer').classList.remove('open'); SFX.coin(); }
  else if (a === 'next'){ const dr = $('#drawer'); if (dr) dr.classList.remove('open'); posReset(); renderPos(); }
});
document.addEventListener('keydown', e => { if (curScreen === 'pos' && e.key === 'Enter' && e.target.id === 'pname') posDoLogin(e.target.value); });
