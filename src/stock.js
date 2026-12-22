/* ===================== 品出し・棚卸し（在庫はレジに保存） ===================== */
const LOW = 3;
const stockMap = () => LS.get('sc:stock', {});
/* 売れたら在庫を減らす（在庫を数えている商品だけ） */
function stockSold(r){
  const s = stockMap(); let ch = false;
  (r.items || []).forEach(x => { if (x.code && s[x.code] != null){ s[x.code] = Math.max(0, s[x.code] - x.q); ch = true; } });
  if (ch) LS.set('sc:stock', s);
}
function stockBus(m, reply){
  const all = CATALOG.concat(CUSTOM());
  if (m.t === 'stock'){ const cu = CUSTOM().map(x => x.code); return reply({stock:stockMap(), prods:all.map(p => ({code:p.code, codes:p.codes || [], name:p.name, price:p.price, art:p.art, c:p.c, c2:p.c2, custom:cu.includes(p.code)}))}); }
  if (m.t === 'stockAdd'){ const p = all.find(x => x.code === m.code); if (!p) return reply({ok:false}); const s = stockMap(), n = Math.max(-999, Math.min(999, Math.round(+m.n || 0))); s[p.code] = Math.max(0, (s[p.code] || 0) + n); LS.set('sc:stock', s); return reply({ok:true, qty:s[p.code]}); }
  if (m.t === 'stockSet'){ const s = stockMap(); Object.entries(m.counts || {}).forEach(([c, n]) => { if (all.some(x => x.code === c)) s[c] = Math.max(0, Math.min(9999, Math.round(+n || 0))); }); LS.set('sc:stock', s); return reply({ok:true}); }
}
/* ---------- 品出し・棚卸しの端末 ---------- */
const STK = {code:'', tab:'list', data:null, count:{}, n:5};
function startStock(code){
  STK.code = code || LS.get('sc:stkcode', '');
  if (!/^\d{4}$/.test(STK.code)){ $('#stock').innerHTML = `<div class="dtop"><span>品出し・棚卸し</span><button class="hbtn" data-smode>モード選択</button></div>${pairForm('sc:stkcode', 'レジと接続')}`; show('stock'); return; }
  LS.set('sc:stkcode', STK.code); STK.count = LS.get('sc:stkcount', {}); stockLoad();
}
async function stockLoad(){
  drawStock(true); await busReady(6000);
  const r = await busReq('reg/' + STK.code, {t:'stock'}, 6000);
  if (curScreen !== 'stock') return;
  STK.data = r; drawStock();
}
const stkFind = code => STK.data && STK.data.prods.find(p => p.code === code || (p.codes || []).includes(code));
function drawStock(loading){
  camStop();
  const d = STK.data, top = `<div class="dtop"><span>品出し・棚卸し</span><span class="netinfo">${netDot()}レジ ${STK.code}</span><button class="hbtn" data-smode>モード選択</button></div>`;
  if (!d){ $('#stock').innerHTML = top + `<div class="dwait">${loading ? '<div class="spinner"></div><p>レジから在庫を取得しています…</p>' : '<p>レジから在庫を取得できませんでした。<br>レジで「レジ」か「有人レジ」の画面を開き、番号をご確認ください</p><button class="btn gray" data-sre>もう一度</button> <button class="btn gray" data-sreset>番号を入力し直す</button>'}</div>`; show('stock'); return; }
  const tabs = `<div class="stabs">${[['list', '在庫一覧'], ['add', '品出し'], ['count', '棚卸し']].map(([k, n]) => `<button data-stk="${k}" class="${STK.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const low = d.prods.filter(p => d.stock[p.code] != null && d.stock[p.code] <= LOW);
  let body;
  if (STK.tab === 'list'){
    const shown = d.prods.filter(p => p.custom || d.stock[p.code] != null);
    const rows = shown.length ? shown.map(p => { const q = d.stock[p.code]; return `<div class="krow ${q != null && q <= LOW ? 'low' : ''}"><i>${art(p)}</i><span>${esc(p.name)}${q != null && q <= LOW ? '<small>品出しが必要です</small>' : q == null ? '<small>まだ数えていません</small>' : ''}</span><b>${q == null ? '—' : q + '個'}</b></div>`; }).join('') : '<p class="none">登録した商品はまだありません。レジの設定で商品を登録してください</p>';
    body = `<div class="spad2"><div class="ksum"><div><small>品出しが必要</small><b>${low.length}品</b></div><div><small>登録した商品</small><b>${d.prods.filter(p => p.custom).length}品</b></div></div>${rows}</div>`;
  } else if (STK.tab === 'add'){
    body = `<div class="spad2 wscan"><div class="camwrap"><div id="streader"></div><div class="laser"></div></div><div class="last" id="stlast">品出しする商品のバーコードを読み取ってください</div>
      <div class="knum"><span>1回の品出し</span>${[1, 3, 5, 10].map(n => `<button class="tog ${STK.n === n ? 'on' : ''}" data-stn="${n}">${n}個</button>`).join('')}</div>
      <h3>品出しが必要な商品</h3>${low.length ? low.map(p => `<div class="krow low"><i>${art(p)}</i><span>${esc(p.name)}</span><b>${d.stock[p.code]}個</b></div>`).join('') : '<p class="none">ありません</p>'}</div>`;
  } else {
    const ent = Object.entries(STK.count);
    body = `<div class="spad2 wscan"><div class="camwrap"><div id="streader"></div><div class="laser"></div></div><div class="last" id="stlast">棚の商品を1つずつ読み取ってください</div>
      ${ent.length ? ent.map(([c, n]) => { const p = stkFind(c) || {name:c}; const was = d.stock[c]; return `<div class="krow"><i>${p.art ? art(p) : ''}</i><span>${esc(p.name)}<small>レジの在庫：${was == null ? '—' : was + '個'}${was != null && was !== n ? `（差 ${n - was > 0 ? '+' : ''}${n - was}）` : ''}</small></span><span class="gq"><button data-stc="-${c}">−</button><b>${n}</b><button data-stc="+${c}">＋</button></span></div>`; }).join('') : '<p class="none">まだ読み取っていません</p>'}
      <div class="gobtns"><button class="btn gray" data-stclr ${ent.length ? '' : 'disabled'}>やり直す</button><button class="btn green" data-stok ${ent.length ? '' : 'disabled'}>棚卸しを確定</button></div></div>`;
  }
  $('#stock').innerHTML = top + tabs + `<div class="stbody">${body}</div>`; show('stock');
  if (STK.tab !== 'list') camStart('streader', 'environment', code => stockScan(code)).catch(() => { const e = $('#stlast'); if (e) e.textContent = 'カメラが使えません'; });
}
async function stockScan(code){
  const p = stkFind(code), l = $('#stlast');
  if (!p){ SFX.err(); if (l) l.textContent = `登録されていない商品です（${code}）`; return; }
  if (STK.tab === 'count'){ STK.count[p.code] = (STK.count[p.code] || 0) + 1; LS.set('sc:stkcount', STK.count); SFX.beep(); drawStock(); const l2 = $('#stlast'); if (l2) l2.textContent = `${p.name}：${STK.count[p.code]}個`; return; }
  SFX.beep(); if (l) l.textContent = '送信しています…';
  const r = await busReq('reg/' + STK.code, {t:'stockAdd', code:p.code, n:STK.n}, 5000);
  if (!r || !r.ok){ SFX.err(); const l2 = $('#stlast'); if (l2) l2.textContent = 'レジに届きませんでした'; return; }
  STK.data.stock[p.code] = r.qty; SFX.ok(); camStop(); drawStock(); const l3 = $('#stlast'); if (l3) l3.textContent = `${p.name} を${STK.n}個品出ししました（在庫 ${r.qty}個）`;
}
document.addEventListener('click', async e => {
  if (curScreen !== 'stock') return;
  const t = e.target;
  if (t.closest('[data-smode]')){ SFX.tap(); renderMode(); return; }
  if (t.closest('[data-sre]')){ SFX.tap(); stockLoad(); return; }
  if (t.closest('[data-sreset]')){ SFX.tap(); LS.set('sc:stkcode', ''); startStock(); return; }
  if (t.closest('[data-rconnect]')){ const c = ($('#rcode').value || '').trim(); if (!/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の番号を入力してください'); return; } SFX.ok(); startStock(c); return; }
  const tb = t.closest('[data-stk]'); if (tb){ SFX.tap(); STK.tab = tb.dataset.stk; if (STK.tab === 'list') stockLoad(); else drawStock(); return; }
  const n = t.closest('[data-stn]'); if (n){ SFX.tap(); STK.n = +n.dataset.stn; drawStock(); return; }
  const c = t.closest('[data-stc]'); if (c){ SFX.tap(); const s = c.dataset.stc, code = s.slice(1); STK.count[code] = Math.max(0, (STK.count[code] || 0) + (s[0] === '+' ? 1 : -1)); if (!STK.count[code]) delete STK.count[code]; LS.set('sc:stkcount', STK.count); drawStock(); return; }
  if (t.closest('[data-stclr]')){ if (await ask('数えた内容を消して、やり直しますか？', 'やり直す', 'キャンセル')){ STK.count = {}; LS.set('sc:stkcount', {}); } drawStock(); return; }
  if (t.closest('[data-stok]')){
    if (!(await ask(`${Object.keys(STK.count).length}品の在庫を、数えた数に変更しますか？`, '確定する', 'キャンセル'))){ drawStock(); return; }
    const r = await busReq('reg/' + STK.code, {t:'stockSet', counts:STK.count}, 6000);
    if (!r){ SFX.err(); toast('レジに届きませんでした'); drawStock(); return; }
    SFX.ok(); toast('棚卸しを確定しました'); STK.count = {}; LS.set('sc:stkcount', {}); STK.tab = 'list'; stockLoad();
  }
});
