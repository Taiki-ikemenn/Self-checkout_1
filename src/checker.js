/* ===================== プライスチェッカー ===================== */
const PC = {code:'', cat:null, stock:null, t:0};
function startChecker(code){
  PC.code = code || LS.get('sc:pccode', ''); if (code) LS.set('sc:pccode', code);
  renderChecker(); pcFetch();
}
async function pcFetch(){
  if (!/^\d{4}$/.test(PC.code)) return;
  await busReady(6000);
  const [a, b] = await Promise.all([busReq('reg/' + PC.code, {t:'catalog'}, 5000), busReq('reg/' + PC.code, {t:'stock'}, 5000)]);
  if (a) PC.cat = a; if (b) PC.stock = b.stock;
  const s = $('#pcst'); if (s) s.innerHTML = `${netDot()}${a ? `レジ ${PC.code} の情報を表示しています` : 'レジに接続できませんでした'}`;
}
function pcFind(code){
  const custom = PC.cat ? PC.cat.custom || [] : CUSTOM();
  const p = CATALOG.find(x => x.code === code) || custom.find(x => x.code === code || (x.codes || []).includes(code)); if (!p) return null;
  const s = (PC.cat ? PC.cat.sales || {} : sales())[p.code];
  return s ? Object.assign({}, p, {orig:p.price, price:s.price, sale:s.label}) : p;
}
function renderChecker(){
  $('#checker').innerHTML = `<div class="dtop"><span>プライスチェッカー</span><span class="netinfo" id="pcst">${/^\d{4}$/.test(PC.code) ? netDot() + 'レジに接続しています…' : 'この端末の商品情報を表示しています'}</span><button class="hbtn" data-pcpair>接続</button><button class="hbtn" data-pcmode>モード選択</button></div>
    <div class="pcbody"><div class="cam ok pccam"><div id="pcreader" class="reader"></div><div class="laser"></div><span class="camlabel">ここにバーコードをかざしてください</span></div><div class="pcres" id="pcres"></div></div>`;
  show('checker'); pcIdle();
  camStart('pcreader', SET.cam || 'user', code => pcShow(code)).catch(() => { const r = $('#pcres'); if (r) r.innerHTML = '<div class="pcidle"><h2>カメラが使えません</h2></div>'; });
}
function pcIdle(){ const r = $('#pcres'); if (r) r.innerHTML = `<div class="pcidle">${IC.scan()}<h2>価格をお調べします</h2><p>商品のバーコードをカメラにかざしてください</p></div>`; }
function pcShow(code){
  const r = $('#pcres'); if (!r) return; clearTimeout(PC.t);
  const p = pcFind(code);
  if (!p){ SFX.err(); r.innerHTML = `<div class="pcidle"><h2>商品の情報が見つかりませんでした</h2><p>お近くの店員にお問い合わせください</p></div>`; say('商品の情報が見つかりませんでした'); }
  else {
    SFX.beep(); const q = PC.stock ? PC.stock[p.code] : undefined;
    const st = q == null ? '' : q === 0 ? '<span class="pcs out">在庫なし</span>' : q <= LOW ? '<span class="pcs low">残りわずか</span>' : '<span class="pcs ok">在庫あり</span>';
    r.innerHTML = `<div class="pcitem"><i>${art(p)}</i><h2>${esc(p.name)}</h2>${p.sale ? `<div class="pcsale"><em>${esc(p.sale)}</em><s class="yen">${yen(p.orig)}</s></div>` : ''}<div class="pcprice"><b class="yen">${yen(p.price)}</b><small>（税込）</small></div>${st}${p.age ? '<span class="pcs low">年齢確認が必要な商品です</span>' : ''}</div>`;
    say(`${p.name}、${p.price}円です`);
  }
  PC.t = setTimeout(pcIdle, 8000);
}
document.addEventListener('click', e => {
  if (curScreen !== 'checker') return;
  if (e.target.closest('[data-pcmode]')){ SFX.tap(); renderMode(); return; }
  if (e.target.closest('[data-pcpair]')){
    SFX.tap();
    dialog(`<h2>レジと接続</h2><p>レジ右上の接続番号（4桁）を入力すると、登録商品・特売・在庫を表示します。空欄にすると、この端末の情報を表示します。</p><input id="pcc" inputmode="numeric" maxlength="4" value="${esc(PC.code)}" style="font-size:28px;width:100%;text-align:center"><div class="btns"><button class="btn gray" data-d="x">キャンセル</button><button class="btn green" data-d="ok">接続</button></div>`, d => {
      if (d === 'x'){ closeDlg(); return; }
      const c = ($('#pcc').value || '').trim(); if (c && !/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の番号を入力してください'); return; }
      closeDlg(); PC.code = c; PC.cat = null; PC.stock = null; LS.set('sc:pccode', c); renderChecker(); pcFetch();
    });
  }
});
