/* ===================== 在庫登録 ===================== */
/* レジ：在庫の情報をまとめて表示（在庫はレジに保存）
   スキャナー（別デバイス）：レジと接続し、読み取り→個数入力→反映。スキャンした履歴を表示 */
const SI = {p:null, n:'', unk:'', code:'', role:'', cur:null};
const siLog = () => LS.get('sc:silog', []);
function siSetStock(code, n, from){
  const s = stockMap(); s[code] = Math.max(0, Math.min(9999, Math.round(+n || 0))); LS.set('sc:stock', s);
  const p = findProd(code), l = siLog(); l.unshift({code, name:p ? p.name : code, n:s[code], from:from || 'レジ', at:Date.now()}); LS.set('sc:silog', l.slice(0, 50));
  if (curScreen === 'stockin' && SI.role === 'reg') siList();
  return s[code];
}
/* レジ側の受信（regBus から呼ばれる） */
function siBus(m, reply){
  if (m.t === 'siGet'){ const p = findProd(String(m.code || '')); if (!p) return reply({ok:false}); const q = stockMap()[p.code]; return reply({ok:true, p:{code:p.code, name:p.name, art:p.art, c:p.c, c2:p.c2, img:''}, qty:q == null ? null : q}); }
  if (m.t === 'siSet'){ const p = findProd(String(m.code || '')); if (!p) return reply({ok:false}); const q = siSetStock(p.code, m.n, m.from || 'スキャナー'); if (curScreen === 'stockin' && SI.role === 'reg'){ SFX.ok(); toast(`${p.name}：在庫を ${q}個 に反映しました`); } return reply({ok:true, qty:q}); }
}
function startStockIn(code){
  if (code){ SI.role = 'scan'; SI.code = code; LS.set('sc:sicode', code); LS.set('sc:sirole', 'scan'); return siScanStart(); }
  SI.role = LS.get('sc:sirole', '');
  if (SI.role === 'reg') return siRegStart();
  if (SI.role === 'scan') return siScanStart();
  camStop();
  $('#stockin').innerHTML = `<div class="dtop"><span>在庫登録</span><button class="hbtn" data-simode>モード選択</button></div>
    <div class="dwait sichoose"><h2>この端末の使い方を選択してください</h2><div class="sichrow">
      <button data-sirole="reg"><b>レジ</b><small>在庫の情報をまとめて表示します</small></button>
      <button data-sirole="scan"><b>スキャナー</b><small>レジと接続して、商品を読み取って個数を入力します</small></button></div></div>`;
  show('stockin');
}
/* ---------- レジ側 ---------- */
function siRegStart(){
  camStop(); busSub('reg/' + pairCode(), regBus);
  $('#stockin').innerHTML = `<div class="dtop"><span>在庫登録（レジ）</span><span class="netinfo">${netDot()}接続番号 <b>${pairCode()}</b></span><button class="hbtn" data-sichg>使い方を変更</button><button class="hbtn" data-simode>モード選択</button></div>
    <div class="sibody"><div class="sileft"><div class="ksum" id="sisum"></div><div class="silist" id="silist"></div></div>
    <div class="siright sicol"><div id="sipanel"></div><div class="silist silog" id="silog"></div></div></div>`;
  show('stockin'); siPanel(); siList();
}
const hm = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function siList(){
  const el = $('#silist'); if (!el) return;
  const s = stockMap(), l = CUSTOM().filter(p => !p.loose), log = siLog();
  const sum = $('#sisum'); if (sum) sum.innerHTML = `<div><small>在庫の合計</small><b>${l.reduce((t, p) => t + (s[p.code] || 0), 0)}個</b></div><div><small>登録した商品</small><b>${l.length}品</b></div><div><small>まだ数えていない商品</small><b>${l.filter(p => s[p.code] == null).length}品</b></div>`;
  el.innerHTML = `<h3>登録した商品の在庫（タッチで変更）</h3>${l.length ? l.map(p => { const last = log.find(x => x.code === p.code); return `<button class="krow sirow" data-sip="${esc(p.code)}"><i>${art(p)}</i><span>${esc(p.name)}${last ? `<small>${hm(last.at)} ${esc(last.from)}で反映</small>` : ''}</span><b>${s[p.code] == null ? '未登録' : s[p.code] + '個'}</b></button>`; }).join('') : '<p class="none">登録した商品はまだありません。設定から商品を登録してください</p>'}`;
  const lg = $('#silog'); if (lg) lg.innerHTML = `<h3>最近の反映</h3>${log.length ? log.slice(0, 15).map(x => `<div class="sihrow"><span>${hm(x.at)}</span><b>${esc(x.name)}</b><em>${x.n}個</em><small>${esc(x.from)}</small></div>`).join('') : '<p class="none">まだありません</p>'}`;
}
/* ---------- スキャナー側 ---------- */
function siScanStart(){
  camStop(); SI.code = SI.code || LS.get('sc:sicode', ''); SI.p = null; SI.unk = '';
  const top = `<div class="dtop"><span>在庫登録（スキャナー）</span>${/^\d{4}$/.test(SI.code) ? `<span class="netinfo">${netDot()}レジ ${SI.code}</span><button class="hbtn" data-sire>番号を変更</button>` : ''}<button class="hbtn" data-sichg>使い方を変更</button><button class="hbtn" data-simode>モード選択</button></div>`;
  if (!/^\d{4}$/.test(SI.code)){ $('#stockin').innerHTML = top + pairForm('sc:sicode', 'レジと接続'); show('stockin'); return; }
  $('#stockin').innerHTML = top + `<div class="sibody"><div class="sileft"><div class="cam ok sicam" id="sicamw"><div id="sireader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><div class="camoff" id="sicoff"></div></div>
      <div class="silist" id="sihist"></div></div><div class="siright" id="sipanel"></div></div>`;
  show('stockin'); siPanel(); siHist(); siCam(); busReady(8000).then(() => { const d = $('#stockin .netdot'); if (d) d.classList.toggle('on', busOK()); });
}
function siCam(){
  const w = $('#sicamw'), off = $('#sicoff'); if (!w) return;
  w.classList.add('ok'); if (off) off.innerHTML = '';
  camStart('sireader', 'environment', code => stockInCode(code)).catch(() => { w.classList.remove('ok'); if (off) off.innerHTML = '<span>カメラが使えません</span>'; });
}
function siHist(){
  const el = $('#sihist'); if (!el) return; const h = LS.get('sc:sihist', []);
  el.innerHTML = `<h3>スキャンした履歴${h.length ? ' <button class="hbtn2" data-sihclr>履歴を消去</button>' : ''}</h3>${h.length ? h.map(x => `<div class="sihrow ${x.ok ? '' : 'ng'}"><span>${hm(x.at)}</span><b>${esc(x.name)}</b><em>${x.ok ? x.n + '個' : '—'}</em><small>${x.ok ? '反映しました' : esc(x.msg || '反映できませんでした')}</small></div>`).join('') : '<p class="none">まだ読み取っていません</p>'}`;
}
function siHistAdd(x){ const h = LS.get('sc:sihist', []); h.unshift(Object.assign({at:Date.now()}, x)); LS.set('sc:sihist', h.slice(0, 100)); siHist(); }
/* ---------- 共通：個数入力パネル ---------- */
function siPanel(){
  const el = $('#sipanel'); if (!el) return;
  if (SI.unk){ el.innerHTML = `<div class="siidle"><h2>登録されていない商品です</h2><p>バーコード：${esc(SI.unk)}</p>${SI.role === 'reg' ? '<button class="btn blue" data-sireg>商品を登録する</button>' : '<p>レジの設定で商品を登録してください</p>'}<button class="btn gray" data-sicancel>閉じる</button></div>`; return; }
  if (!SI.p){ el.innerHTML = SI.role === 'reg' ? `<div class="siidle"><h2>在庫の情報</h2><p>スキャナーの端末で「在庫登録」→「スキャナー」を選び、接続番号 ${pairCode()} を入力すると、読み取った個数がこのレジに反映されます</p></div>` : `<div class="siidle">${IC.scan()}<h2>商品のバーコードを読み取ってください</h2><p>読み取ったあと、今ある個数を入力して「反映する」を押してください</p></div>`; return; }
  el.innerHTML = `<div class="sient"><div class="sih"><i>${art(SI.p)}</i><div><b>${esc(SI.p.name)}</b><small>レジの在庫：${SI.cur == null ? '未登録' : SI.cur + '個'}</small></div></div>
    <p class="siq">何個ありますか？</p>
    <div class="sinum"><button data-sik="-">−</button><b id="sin">${SI.n === '' ? '0' : SI.n}</b><span>個</span><button data-sik="+">＋</button></div>
    <div class="spad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'].map(k => `<button data-sik="${k}" class="${k === 'C' ? 'c' : ''}">${k === 'C' ? 'クリア' : k}</button>`).join('')}</div>
    <div class="gobtns"><button class="btn gray" data-sicancel>やめる</button><button class="btn green" data-siok>反映する</button></div></div>`;
}
function siOpen(p, cur){ SI.p = p; SI.unk = ''; SI.cur = cur; SI.n = String(cur == null ? 1 : cur); siPanel(); }
let SI_BUSY = false;
async function stockInCode(code){
  if (curScreen !== 'stockin' || $('#ov').classList.contains('on') || SI_BUSY) return;
  if (/^NK/.test(code)){ SFX.err(); toast('商品のバーコードを読み取ってください'); return; }
  if (SI.role === 'reg'){
    const p = findProd(code);
    if (!p){ SFX.err(); SI.p = null; SI.unk = code; siPanel(); return; }
    SFX.beep(); siOpen(p, stockMap()[p.code]); return;
  }
  SFX.beep(); SI_BUSY = true; await busReady(6000);
  const r = await busReq('reg/' + SI.code, {t:'siGet', code}, 5000); SI_BUSY = false;
  if (curScreen !== 'stockin') return;
  if (!r){ SFX.err(); toast('レジに接続できません。レジで「在庫登録」の「レジ」を開いてください'); return; }
  if (!r.ok){ SFX.err(); SI.p = null; SI.unk = code; siPanel(); siHistAdd({code, name:`登録されていない商品（${code}）`, ok:false, msg:'登録されていません'}); return; }
  siOpen(r.p, r.qty); say(`${r.p.name}、何個ありますか`);
}
document.addEventListener('click', async e => {
  if (curScreen !== 'stockin') return;
  const t = e.target;
  if (t.closest('[data-simode]')){ SFX.tap(); camStop(); renderMode(); return; }
  if (t.closest('[data-sichg]')){ SFX.tap(); LS.set('sc:sirole', ''); SI.role = ''; SI.p = null; SI.unk = ''; startStockIn(); return; }
  if (t.closest('[data-sire]')){ SFX.tap(); SI.code = ''; LS.set('sc:sicode', ''); siScanStart(); return; }
  const ro = t.closest('[data-sirole]'); if (ro){ SFX.tap(); LS.set('sc:sirole', ro.dataset.sirole); startStockIn(); return; }
  if (t.closest('[data-rconnect]')){ const c = ($('#rcode').value || '').trim(); if (!/^\d{4}$/.test(c)){ SFX.err(); toast('4桁の番号を入力してください'); return; } SFX.ok(); startStockIn(c); return; }
  if (t.closest('[data-sihclr]')){ if (await ask('スキャンした履歴を消去しますか？', '消去する', 'やめる')){ LS.set('sc:sihist', []); siHist(); } return; }
  const r = t.closest('[data-sip]'); if (r){ SFX.tap(); const p = findProd(r.dataset.sip); if (p) siOpen(p, stockMap()[p.code]); return; }
  const k = t.closest('[data-sik]'); if (k){
    SFX.tap(); const v = k.dataset.sik; let n = SI.n;
    if (v === '+') n = String(Math.min(9999, (+n || 0) + 1)); else if (v === '-') n = String(Math.max(0, (+n || 0) - 1));
    else if (v === 'C') n = ''; else if (v === '←') n = n.slice(0, -1); else if (n.length < 4) n = (n === '0' ? '' : n) + v;
    SI.n = n; const b = $('#sin'); if (b) b.textContent = n === '' ? '0' : n; return;
  }
  if (t.closest('[data-siok]') && SI.p){
    const n = Math.max(0, Math.min(9999, +SI.n || 0)), p = SI.p;
    if (SI.role === 'reg'){ const q = siSetStock(p.code, n, 'レジ'); SFX.ok(); toast(`${p.name}：在庫を ${q}個 に反映しました`); SI.p = null; siPanel(); return; }
    const b = t.closest('[data-siok]'); b.disabled = true; b.textContent = '送信しています…';
    await busReady(6000); const res = await busReq('reg/' + SI.code, {t:'siSet', code:p.code, n, from:'スキャナー'}, 5000);
    if (res && res.ok){ SFX.ok(); toast(`${p.name}：在庫を ${res.qty}個 に反映しました`); siHistAdd({code:p.code, name:p.name, n:res.qty, ok:true}); SI.p = null; siPanel(); }
    else { SFX.err(); siHistAdd({code:p.code, name:p.name, ok:false, msg:'レジに届きませんでした'}); b.disabled = false; b.textContent = '反映する'; toast('レジに届きませんでした。もう一度お試しください'); }
    return;
  }
  if (t.closest('[data-sicancel]')){ SFX.tap(); SI.p = null; SI.unk = ''; siPanel(); return; }
  if (t.closest('[data-sireg]')){ const code = SI.unk; regProdDlg(code, p => { closeDlg(); SI.unk = ''; siList(); siOpen(p, stockMap()[p.code]); }); }
});
