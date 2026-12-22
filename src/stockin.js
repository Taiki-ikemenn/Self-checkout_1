/* ===================== 在庫登録（スキャンして数を入れて反映） ===================== */
/* この端末（レジ）に在庫を保存する。ハンディスキャナー・なかよしペイのスキャナーからも読める */
const SI = {p:null, n:'', unk:''};
function renderStockIn(){
  camStop();
  $('#stockin').innerHTML = `<div class="dtop"><span>在庫登録</span><span class="netinfo">${netDot()}接続番号 <b>${pairCode()}</b></span><button class="hbtn" data-simode>モード選択</button></div>
    <div class="sibody"><div class="sileft"><div class="cam ok sicam" id="sicamw"><div id="sireader" class="reader"></div><div class="laser"></div><span class="camlabel">スキャナー</span><div class="camoff" id="sicoff"></div></div>
      <small class="sinote">ハンディスキャナーやなかよしペイのスキャナーでも読み取れます（接続番号 ${pairCode()}）</small>
      <div class="silist" id="silist"></div></div><div class="siright" id="sipanel"></div></div>`;
  show('stockin'); siPanel(); siList(); siCam();
}
function siCam(){
  const w = $('#sicamw'), off = $('#sicoff'); if (!w) return;
  if (handyOn()){ camStop(); w.classList.remove('ok'); w.classList.add('handy'); const l = w.querySelector('.camlabel'); if (l) l.textContent = 'ハンディスキャナー接続中'; if (off) off.innerHTML = `${IC.handy()}<span>ハンディスキャナーで読み取ってください</span>`; return; }
  w.classList.remove('handy'); w.classList.add('ok'); if (off) off.innerHTML = '';
  camStart('sireader', SET.cam, code => stockInCode(code)).catch(() => { w.classList.remove('ok'); if (off) off.innerHTML = '<span>カメラが使えません</span>'; });
}
function siList(){
  const el = $('#silist'); if (!el) return;
  const s = stockMap(), l = CUSTOM().filter(p => !p.loose);
  el.innerHTML = `<h3>登録した商品の在庫（タッチで変更）</h3>${l.length ? l.map(p => `<button class="krow sirow" data-sip="${esc(p.code)}"><i>${art(p)}</i><span>${esc(p.name)}</span><b>${s[p.code] == null ? '未登録' : s[p.code] + '個'}</b></button>`).join('') : '<p class="none">登録した商品はまだありません。バーコードを読み取ると登録できます</p>'}`;
}
function siPanel(){
  const el = $('#sipanel'); if (!el) return;
  if (SI.unk){ el.innerHTML = `<div class="siidle"><h2>登録されていない商品です</h2><p>バーコード：${esc(SI.unk)}</p><button class="btn blue" data-sireg>商品を登録する</button><button class="btn gray" data-sicancel>やめる</button></div>`; return; }
  if (!SI.p){ el.innerHTML = `<div class="siidle">${IC.scan()}<h2>商品のバーコードを読み取ってください</h2><p>読み取ったあと、今ある個数を入力して「反映する」を押してください</p></div>`; return; }
  const cur = stockMap()[SI.p.code];
  el.innerHTML = `<div class="sient"><div class="sih"><i>${art(SI.p)}</i><div><b>${esc(SI.p.name)}</b><small>今の在庫：${cur == null ? '未登録' : cur + '個'}</small></div></div>
    <p class="siq">何個ありますか？</p>
    <div class="sinum"><button data-sik="-">−</button><b id="sin">${SI.n === '' ? '0' : SI.n}</b><span>個</span><button data-sik="+">＋</button></div>
    <div class="spad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'].map(k => `<button data-sik="${k}" class="${k === 'C' ? 'c' : ''}">${k === 'C' ? 'クリア' : k}</button>`).join('')}</div>
    <div class="gobtns"><button class="btn gray" data-sicancel>やめる</button><button class="btn green" data-siok>反映する</button></div></div>`;
}
function siOpen(p){ SI.p = p; SI.unk = ''; const cur = stockMap()[p.code]; SI.n = String(cur == null ? 1 : cur); siPanel(); }
function stockInCode(code){
  if (curScreen !== 'stockin' || $('#ov').classList.contains('on')) return;
  if (/^NK/.test(code)){ SFX.err(); toast('商品のバーコードを読み取ってください'); return; }
  const p = findProd(code);
  if (!p){ SFX.err(); SI.p = null; SI.unk = code; siPanel(); return; }
  SFX.beep(); siOpen(p); say(`${p.name}、何個ありますか`);
}
document.addEventListener('click', e => {
  if (curScreen !== 'stockin') return;
  const t = e.target;
  if (t.closest('[data-simode]')){ SFX.tap(); renderMode(); return; }
  const r = t.closest('[data-sip]'); if (r){ SFX.tap(); const p = findProd(r.dataset.sip); if (p) siOpen(p); return; }
  const k = t.closest('[data-sik]'); if (k){
    SFX.tap(); const v = k.dataset.sik; let n = SI.n;
    if (v === '+') n = String(Math.min(9999, (+n || 0) + 1)); else if (v === '-') n = String(Math.max(0, (+n || 0) - 1));
    else if (v === 'C') n = ''; else if (v === '←') n = n.slice(0, -1); else if (n.length < 4) n = (n === '0' ? '' : n) + v;
    SI.n = n; const b = $('#sin'); if (b) b.textContent = n === '' ? '0' : n; return;
  }
  if (t.closest('[data-siok]') && SI.p){
    const n = Math.max(0, Math.min(9999, +SI.n || 0)), s = stockMap(); s[SI.p.code] = n; LS.set('sc:stock', s);
    SFX.ok(); toast(`${SI.p.name}：在庫を ${n}個 に反映しました`); SI.p = null; SI.n = ''; siPanel(); siList(); return;
  }
  if (t.closest('[data-sicancel]')){ SFX.tap(); SI.p = null; SI.unk = ''; siPanel(); return; }
  if (t.closest('[data-sireg]')){ const code = SI.unk; regProdDlg(code, p => { closeDlg(); SI.unk = ''; siList(); siOpen(p); siCam(); }); }
});
