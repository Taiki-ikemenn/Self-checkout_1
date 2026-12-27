/* ===================== テーブルのお会計（T-oes のお会計番号を読み込む） ===================== */
/* T-oes（店舗タブレット・モバイルオーダー）で「お会計」を押すと、6桁のお会計番号と内容が st/bill-番号 に保存される。
   レジで番号を入力するか QR（NKTOES:番号）を読み取ると、カゴに入る。お支払いが終わると「支払い済み」を送り返す。 */
const TOES = {bills:{}, ids:{}};
function toesLoad(code){
  return new Promise(async res => {
    if (!/^\d{6}$/.test(code)) return res({err:'6桁のお会計番号を入力してください'});
    if (R.cart.some(x => x.p.toes === code)) return res({err:'このお会計番号は、すでに読み込まれています'});
    await busReady(6000);
    if (!busOK()) return res({err:'インターネットに接続できません'});
    const tp = 'st/bill-' + code; let done = false;
    if (TOES.ids[code]) BUS.seen.delete(TOES.ids[code]);
    const end = r => { if (done) return; done = true; busUnsub(tp); res(r); };
    busSub(tp, m => {
      if (!m || m.code !== code) return;
      TOES.ids[code] = m._id;
      if (m.paid) return end({err:'このお会計は、お支払い済みです'});
      if (m.canceled) return end({err:'このお会計は取り消されています'});
      TOES.bills[code] = m; end({bill:m});
    });
    setTimeout(() => end({err:'お会計番号が見つかりません。番号をご確認ください'}), 7000);
  });
}
function toesItems(b){ return (b.items || []).map((it, i) => ({p:{code:`TOES-${b.code}-${i}`, name:String(it.name || '').slice(0, 40), price:it.disc ? -Math.min(99999, Math.abs(Math.round(+it.price || 0))) : Math.max(0, Math.round(+it.price || 0)), art:it.disc ? 'note' : 'bento', c:'#ff8a1f', c2:'#fff', toes:b.code}, q:Math.max(1, Math.min(99, Math.round(+it.q || 1)))})); }
function toesAfterPay(){
  const codes = [...new Set(R.cart.map(x => x.p.toes).filter(Boolean))];
  codes.forEach(c => { const b = TOES.bills[c]; if (!b) return; busPub('st/bill-' + c, Object.assign({}, b, {paid:true, paidAt:Date.now(), reg:SET.store + ' レジ' + SET.regno}), true); delete TOES.bills[c]; });
}
function toesDlg(done){
  let v = '';
  const draw = msg => dialog(`<h2>${IC.cart()}テーブルのお会計</h2><p>タブレットまたはスマートフォンに表示された「お会計番号」（6桁）を入力してください。QRコードを読み取ることもできます</p>
    <div class="toesnum">${Array.from({length:6}, (_, i) => `<b>${v[i] || ''}</b>`).join('')}</div>${msg ? `<p class="toeserr">${msg}</p>` : ''}
    <div class="toespad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'].map(k => `<button data-d="k${k}">${k === 'C' ? 'クリア' : k}</button>`).join('')}</div>
    <div class="btns"><button class="btn gray" data-d="x">やめる</button><button class="btn green" data-d="ok" ${v.length === 6 ? '' : 'disabled'}>読み込む</button></div>`, async d => {
      if (d === 'x'){ closeDlg(); return; }
      if (d[0] === 'k'){ const k = d.slice(1); SFX.tap(); if (k === 'C') v = ''; else if (k === '←') v = v.slice(0, -1); else if (v.length < 6) v += k; draw(); return; }
      if (d === 'ok'){ dialog(`<h2>読み込んでいます…</h2><p>お会計番号 ${v}</p>`); const r = await toesLoad(v); if (r.err){ SFX.err(); draw(r.err); return; } closeDlg(); done(r.bill); }
    });
  draw();
}
/* セルフレジ */
function selfToesApply(b){
  if (curScreen === 'start') renderScan();
  toesItems(b).forEach(x => R.cart.push(x)); R.lastAdd = '';
  SFX.ok(); drawRows(); say('テーブルのご注文を、読み込みました'); toast(`テーブル ${b.table}（${b.storeName || ''}）のご注文を読み込みました`, 3000);
}
async function selfToesCode(code){ const r = await toesLoad(code); if (r.err){ SFX.err(); toast(r.err, 3000); say(r.err); return; } selfToesApply(r.bill); }
/* 有人レジ */
function posToesApply(b){ toesItems(b).forEach(x => R.cart.push(x)); POS.sel = -1; SFX.ok(); posDraw(); posMsg(`テーブル ${b.table} のご注文を読み込みました。「小計」からお会計してください`); }
async function posToesCode(code){ posMsg('お会計番号を確認しています…'); const r = await toesLoad(code); if (r.err) return posErr(r.err); posToesApply(r.bill); }
function posToesKey(){
  if (POS.phase !== 'reg' || POS.resv) return;
  if (/^\d{6}$/.test(POS.input)){ const c = POS.input; POS.input = ''; posToesCode(c); return; }
  toesDlg(posToesApply);
}
