/* ===================== お財布アプリ（もう1台） ===================== */
const W = {id:LS.get('sc:wid', ''), tab:'pay', t:0};
if (!/^\d{10}$/.test(W.id)){ W.id = String(Math.floor(1e9 + Math.random() * 9e9)); LS.set('sc:wid', W.id); }
const wbal = () => LS.get('sc:wbal', 5000), wsetBal = v => LS.set('sc:wbal', Math.max(0, Math.round(v)));
const whist = () => LS.get('sc:whist', []);
function whistAdd(name, v){ const h = whist(); h.unshift({name, v, at:Date.now()}); LS.set('sc:whist', h.slice(0, 30)); }
function renderWallet(){
  const b = wbal(), cardNo = `4980 ${W.id.slice(0, 4)} ${W.id.slice(4, 8)} ${W.id.slice(8)}00`;
  const ean = '20' + W.id, ean13 = ean + janCheck(ean);
  const body = {
    pay:`<div class="wcode"><small>お店の人に この画面を 見せてください</small><div class="bc">${eanSVG(ean13)}</div><div class="qr">${qrSVG('NKPAY:' + W.id)}</div><small>レジの カメラに かざすと お支払い</small></div>`,
    card:`<div class="ccard"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-family:sans-serif">なかよしカード</b><span>CREDIT</span></div><div class="chip"></div><div class="no">${cardNo}</div><div class="nm"><span>NAKAYOSHI TARO</span><span>12/30</span></div></div>
      <div class="wcode"><small>レジで「もう1台のカード画面を読む」を押して、このコードを かざす</small><div class="qr">${qrSVG('NKCARD:' + W.id)}</div></div>`,
    charge:`<div class="wcode"><small>チャージ（おうちの人と いっしょに）</small>${[1000, 3000, 5000, 10000].map(v => `<button class="btn blue" style="width:100%" data-wc="${v}">＋${v.toLocaleString()}円</button>`).join('')}</div>`,
    hist:`<div class="whist">${whist().map(h => `<div><span>${esc(h.name)}<br><small style="color:#8a97a6">${new Date(h.at).toLocaleString('ja-JP')}</small></span><b class="yen" style="color:${h.v < 0 ? '#d93025' : '#13a05a'}">${h.v < 0 ? '−' : '＋'}${yen(Math.abs(h.v))}</b></div>`).join('') || '<div>まだ ありません</div>'}</div>`
  }[W.tab];
  $('#wallet').innerHTML = `<div class="wtop"><span class="t">なかよしペイ</span><button class="hbtn" data-wmode>モード</button></div>
    <div class="wbal"><small>残高</small><b class="yen">${yen(b)}</b></div>
    <div class="wtabs">${[['pay', '支払う'], ['card', 'カード'], ['charge', 'チャージ'], ['hist', '履歴']].map(([k, n]) => `<button data-wt="${k}" class="${W.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="wbody">${body}</div><div class="wpaid" id="wpaid"></div>`;
  show('wallet');
}
function walletPaid(t){
  const ov = $('#wpaid'); if (!ov) return;
  ov.innerHTML = t; ov.classList.add('on'); setTimeout(() => { ov.classList.remove('on'); renderWallet(); }, 3200);
}
function walletData(d, c){
  if (!d || d.t !== 'pay') return;
  if (d.kind === 'card'){ whistAdd(`${d.store}（カード）`, -d.amount); SFX.pay(); walletPaid(`<span>カードで お支払い</span><b class="yen">${yen(d.amount)}</b><span>${esc(d.store)}</span>`); c.send({ok:true}); return; }
  const b = wbal();
  if (b < d.amount){ SFX.err(); walletPaid(`<span>残高が 足りません</span><b class="yen">${yen(d.amount)}</b><span>チャージしてね</span>`); c.send({ok:false, bal:b}); return; }
  wsetBal(b - d.amount); whistAdd(d.store, -d.amount); SFX.pay(); say('お支払いが完了しました');
  walletPaid(`<span>お支払い 完了</span><b class="yen">${yen(d.amount)}</b><span>${esc(d.store)}　残高 ${yen(b - d.amount)}</span>`); c.send({ok:true, bal:b - d.amount});
}
document.addEventListener('click', e => {
  if (curScreen !== 'wallet') return;
  const t = e.target.closest('[data-wt]'); if (t){ SFX.tap(); W.tab = t.dataset.wt; renderWallet(); return; }
  const c = e.target.closest('[data-wc]'); if (c){ const v = +c.dataset.wc; wsetBal(wbal() + v); whistAdd('チャージ', v); SFX.coin(); toast(`${yen(v)} チャージしました`); renderWallet(); return; }
  if (e.target.closest('[data-wmode]')) renderMode();
});
function startWallet(){ renderWallet(); peerOpen('nkself-w-' + W.id, walletData).catch(() => toast('つなぐ準備が できませんでした（インターネットを確認）', 3000)); }

/* ===================== ハンディスキャナー（もう1台） ===================== */
const HS = {code:'', conn:null};
function renderScanner(){
  $('#scanner').innerHTML = `<div class="top">${IC.handy()}<span style="flex:1">ハンディスキャナー</span><button class="hbtn" data-smode>モード</button></div>
    <div class="camwrap"><div id="sreader"></div></div>
    <div class="bottom"><div class="last" id="slast">${HS.conn ? 'バーコードを 読んでください' : 'レジと つないでください'}</div><div class="st" id="sst"></div>
      <div class="pair"><span>レジの番号</span><input id="scode" inputmode="numeric" maxlength="4" value="${esc(HS.code)}"><button class="btn green" data-sconnect style="padding:10px 16px;font-size:17px">つなぐ</button></div></div>`;
  show('scanner');
  camStart('sreader', 'environment', code => scannerSend(code)).catch(() => { $('#sst').textContent = 'カメラが 使えません'; });
}
async function scannerConnect(){
  const code = ($('#scode').value || '').trim(); if (!/^\d{4}$/.test(code)){ toast('4けたの番号を 入れてください'); return; }
  HS.code = code; LS.set('sc:hscode', code); $('#sst').textContent = 'つないでいます…';
  try {
    const p = NETP.peer && !NETP.peer.destroyed ? NETP.peer : await peerOpen('nkself-h-' + Math.random().toString(36).slice(2, 10), () => {});
    const c = p.connect('nkself-reg-' + code, {reliable:true});
    c.on('open', () => { HS.conn = c; $('#sst').textContent = `レジ ${code} と つながりました`; $('#slast').textContent = 'バーコードを 読んでください'; SFX.ok(); });
    c.on('data', d => { if (d && d.t === 'res'){ $('#slast').textContent = d.ok ? (d.name ? `${d.name}　${yen(d.price)}` : d.msg) : d.msg; if (!d.ok) SFX.err(); } });
    c.on('close', () => { HS.conn = null; $('#sst').textContent = 'レジとの つながりが 切れました'; });
    c.on('error', () => { $('#sst').textContent = 'つなげませんでした。番号を 確かめてください'; });
    setTimeout(() => { if (!HS.conn) $('#sst').textContent = 'つなげませんでした。レジが「レジ」の画面か 確かめてください'; }, 6000);
  } catch(e){ $('#sst').textContent = 'つなげませんでした（インターネットを確認）'; }
}
function scannerSend(code){
  SFX.beep();
  if (!HS.conn || !HS.conn.open){ $('#slast').textContent = `読みました：${code}（レジと つないでください）`; return; }
  HS.conn.send({t:'scan', code}); $('#slast').textContent = '送りました…';
}
document.addEventListener('click', e => {
  if (curScreen !== 'scanner') return;
  if (e.target.closest('[data-sconnect]')) scannerConnect();
  if (e.target.closest('[data-smode]')){ camStop(); renderMode(); }
});

/* ===================== 設定（店名を 2秒 長押し） ===================== */
const pairCode = () => { let c = LS.get('sc:pair', ''); if (!/^\d{4}$/.test(c)){ c = String(1000 + Math.floor(Math.random() * 9000)); LS.set('sc:pair', c); } return c; };
let lpT = 0;
document.addEventListener('pointerdown', e => { if (e.target.closest('[data-logo]')){ clearTimeout(lpT); lpT = setTimeout(() => { SFX.ok(); openAdmin(); }, 2000); } });
addEventListener('pointerup', () => clearTimeout(lpT)); addEventListener('pointercancel', () => clearTimeout(lpT));
function openAdmin(){
  camStop();
  const url = location.origin + location.pathname + '#scanner/' + pairCode();
  const draw = () => dialog(`<h2>設定（おとな用）</h2><div class="adm">
    <div class="rowa"><span class="lab">バージョン</span>v${VERSION}<button class="btn blue" style="font-size:16px;padding:10px 14px" data-d="upd">アップデートを確認</button></div>
    <div class="rowa"><span class="lab">音</span><button class="tog ${SET.sound ? 'on' : ''}" data-d="sound">${SET.sound ? 'オン' : 'オフ'}</button><span class="lab" style="min-width:auto">声</span><button class="tog ${SET.voice ? 'on' : ''}" data-d="voice">${SET.voice ? 'オン' : 'オフ'}</button></div>
    <div class="rowa"><span class="lab">カメラ</span><button class="tog ${SET.cam === 'user' ? 'on' : ''}" data-d="camu">前（画面がわ）</button><button class="tog ${SET.cam === 'environment' ? 'on' : ''}" data-d="came">うしろ</button></div>
    <div class="rowa"><span class="lab">カメラの ズーム</span>${[1, 1.5, 2, 3].map(z => `<button class="tog ${(SET.zoom == null ? 2 : SET.zoom) === z ? 'on' : ''}" data-d="zm${z}">${z}倍</button>`).join('')}<small style="font-weight:700;color:#5d6b7a">${CAM.zoomMax ? 'このカメラは ' + CAM.zoomMax + '倍まで' : 'ズームできない カメラでは 1倍のまま'}</small></div>
    <div class="rowa"><span class="lab">カメラの 左右</span><button class="tog ${SET.mirror !== false ? 'on' : ''}" data-d="mir1">鏡みたい（反転）</button><button class="tog ${SET.mirror === false ? 'on' : ''}" data-d="mir0">そのまま</button></div>
    <div class="rowa"><span class="lab">音量</span><input type="range" id="aVol" min="0" max="100" step="5" value="${SET.vol == null ? 80 : SET.vol}" style="flex:1;max-width:320px"><b id="aVolT" style="min-width:56px">${SET.vol == null ? 80 : SET.vol}</b></div>
    <div class="rowa"><span class="lab">お店の名前</span><input id="aStore" value="${esc(SET.store)}" maxlength="16"><span class="lab" style="min-width:auto">レジ番号</span><input id="aReg" value="${esc(SET.regno)}" maxlength="3" style="width:70px"></div>
    <div class="rowa"><span class="lab">店員番号（4けた）</span><input id="aStaff" inputmode="numeric" maxlength="4" value="${esc(SET.staff || '0000')}" style="width:110px"><small style="font-weight:700;color:#5d6b7a">「店員を呼ぶ」→「店員の方はこちら」で使う</small></div>
    <div class="rowa"><span class="lab">終わってから もどるまで</span><input id="aBack" type="number" min="3" max="30" value="${SET.back}" style="width:90px">秒</div>
    <div class="rowa"><span class="lab">ハンディスキャナー</span>レジの番号 <b style="font-size:28px;letter-spacing:.2em">${pairCode()}</b><span style="width:110px;display:inline-block">${qrSVG(url)}</span><small>もう1台で このQRを読むか、番号を入れる</small></div>
    <div class="rowa"><span class="lab">登録した商品</span><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="newp">商品を登録</button><button class="btn gray" style="font-size:16px;padding:10px 14px" data-d="print">バーコードを印刷</button></div>
    <div class="plist">${CUSTOM().map((p, i) => `<div><i>${art(p)}</i><span>${esc(p.name)}</span><code>${esc(p.code)}</code><span class="sp"></span><b class="yen">${yen(p.price)}</b><button class="tog" data-d="del${i}">けす</button></div>`).join('') || '<div>まだ ありません（読めない本物のバーコードを登録できます）</div>'}</div>
    <div class="rowa"><span class="lab">モード</span><button class="tog" data-d="mode">モードをえらぶ（レジ・お財布・スキャナー）</button></div>
    </div><div class="btns"><button class="btn green" data-d="close">とじる</button></div>`, d => {
      SFX.tap();
      if (d === 'sound'){ SET.sound = !SET.sound; } else if (d === 'voice'){ SET.voice = !SET.voice; } else if (d.startsWith('zm')) SET.zoom = +d.slice(2); else if (d === 'mir1') SET.mirror = true; else if (d === 'mir0') SET.mirror = false; else if (d === 'camu') SET.cam = 'user'; else if (d === 'came') SET.cam = 'environment';
      else if (d === 'upd'){ checkUpdate(true); return; } else if (d === 'newp'){ regProdDlg('', () => openAdmin()); return; } else if (d === 'print'){ closeDlg(); renderPrint(); return; }
      else if (d === 'mode'){ closeDlg(); renderMode(); return; } else if (d.startsWith('del')){ const l = CUSTOM(); l.splice(+d.slice(3), 1); LS.set('sc:prods', l); }
      else if (d === 'close'){ SET.staff = (($('#aStaff').value || '').replace(/\D/g, '') + '0000').slice(0, 4); SET.store = ($('#aStore').value || 'なかよしマート').trim(); SET.regno = ($('#aReg').value || '01').trim(); SET.back = Math.max(3, Math.min(30, +$('#aBack').value || 5)); saveSet(); closeDlg(); if (curScreen === 'scan') renderScan(); else renderStart(); return; }
      saveSet(); draw();
    });
  draw();
}
document.addEventListener('input', e => { if (e.target.id !== 'aVol') return; SET.vol = +e.target.value; saveSet(); const t = $('#aVolT'); if (t) t.textContent = SET.vol; });
document.addEventListener('change', e => { if (e.target.id === 'aVol'){ SFX.beep(); say('音量を変えました'); } });
/* 商品を登録 */
function regProdDlg(code, done){
  const cols = ['#d8343a', '#ff9a1f', '#f2c21b', '#3e9b4f', '#2f8fd8', '#8e44ad', '#f06fa0', '#6b3d1e', '#7a8794'];
  let a = 'box', c = cols[0], img = '', f = {code:code || '', name:'', price:'100'};
  const keep = () => { if ($('#pc')) f = {code:$('#pc').value, name:$('#pn').value, price:$('#pp').value}; };
  const draw = () => {
    dialog(`<h2>商品を 登録</h2><div class="adm">
    <div class="rowa"><span class="lab">バーコード</span><input id="pc" inputmode="numeric" value="${esc(f.code)}" placeholder="13けた など"></div>
    <div class="rowa"><span class="lab">商品名</span><input id="pn" maxlength="20" value="${esc(f.name)}" placeholder="れい：ノート"></div>
    <div class="rowa"><span class="lab">ねだん（円）</span><input id="pp" type="number" min="1" max="99999" value="${esc(f.price)}" style="width:120px"></div>
    <div class="rowa"><span class="lab">絵</span>
      <label class="tog artimg ${a === 'img' ? 'on' : ''}">${img ? `<img src="${img}" alt="">` : ''}写真・画像を えらぶ<input type="file" id="pf" accept="image/*" hidden></label>
      <button class="tog ${a === 'none' ? 'on' : ''}" data-d="a:none">なし</button></div>
    <div class="artgrid">${ART_GROUPS.map(([g, l]) => `<div class="artsec">${g}</div>` + l.map(x => `<button class="tog ${x === a ? 'on' : ''}" data-d="a:${x}"><span>${ART[x](c)}</span></button>`).join('')).join('')}</div>
    <div class="rowa"><span class="lab">色</span>${cols.map(x => `<button class="tog ${x === c ? 'on' : ''}" data-d="c:${x}" style="width:40px;height:40px;padding:0;background:${x}"></button>`).join('')}</div></div>
    <div class="btns"><button class="btn gray" data-d="x">やめる</button><button class="btn green" data-d="ok">登録する</button></div>`, d => {
      keep();
      if (d.startsWith('a:')){ SFX.tap(); a = d.slice(2); draw(); return; }
      if (d.startsWith('c:')){ SFX.tap(); c = d.slice(2); if (a === 'img' || a === 'none') a = 'box'; draw(); return; }
      if (d === 'x'){ closeDlg(); return; }
      if (d === 'ok'){
        const p = {code:f.code.trim(), name:f.name.trim(), price:Math.max(1, Math.min(99999, Math.round(+f.price || 0))), art:a === 'img' ? 'box' : a, c};
        if (a === 'img' && img) p.img = img;
        if (!p.code || !p.name){ SFX.err(); toast('バーコードと 商品名を 入れてください'); return; }
        const l = CUSTOM().filter(x => x.code !== p.code); l.push(p); LS.set('sc:prods', l);
        if (!CUSTOM().some(x => x.code === p.code)){ SFX.err(); toast('保存できませんでした（画像が多すぎるかも）'); return; }
        SFX.ok(); toast('登録しました'); done(p);
      }
    });
    $('#pf').onchange = e => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      keep();
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const S = 200, cv = document.createElement('canvas'), k = Math.min(im.width, im.height), g = cv.getContext('2d');
        cv.width = cv.height = S; g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
        g.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, S, S);
        img = cv.toDataURL('image/jpeg', .8); a = 'img'; URL.revokeObjectURL(u); SFX.ok(); draw();
      };
      im.onerror = () => { URL.revokeObjectURL(u); SFX.err(); toast('この画像は 読みこめませんでした'); };
      im.src = u;
    };
  };
  draw();
}
/* ===================== バーコード印刷 ===================== */
function renderPrint(){
  camStop();
  const all = CATALOG.concat(CUSTOM().filter(p => /^\d{13}$/.test(p.code)));
  $('#print').innerHTML = `<div class="bar"><button class="btn gray" data-pr="back" style="font-size:16px;padding:10px 14px">もどる</button><b style="flex:1">商品カード（切りとって 使えます。QRのほうが 読みやすい）</b><button class="btn blue" data-pr="print" style="font-size:16px;padding:10px 14px">印刷する</button></div>
    <div class="cards big"><div class="pcard staffc"><b>店員カード</b><span class="pqr">${qrSVG('NKSTAFF')}</span><small>かざすと 店員メニュー</small></div>${all.map(p => `<div class="pcard"><div class="ptop"><i>${art(p)}</i><div><b>${esc(p.name)}</b><small>${yen(p.price)}</small></div><span class="pqr">${qrSVG(p.code)}</span></div>${eanSVG(p.code)}</div>`).join('')}</div>`;
  show('print'); document.body.style.overflow = 'auto';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pr]'); if (!b) return; if (b.dataset.pr === 'print') window.print(); else { document.body.style.overflow = ''; renderMode(); } });
/* ===================== モード ===================== */
function renderMode(){
  camStop();
  $('#mode').innerHTML = `${hdr()}<div class="main">
    <button data-mode="register">${IC.scan()}レジ<small>iPadで セルフレジ</small></button>
    <button data-mode="wallet">${IC.phone()}お財布アプリ<small>もう1台で QR決済・カード</small></button>
    <button data-mode="scanner">${IC.handy()}ハンディスキャナー<small>もう1台の カメラで 読んで レジへ</small></button>
    <button data-mode="print">${IC.printer()}バーコード印刷<small>商品カードを 印刷</small></button></div>
    <div style="text-align:center;padding:0 0 20px;color:#5d6b7a;font-weight:700">v${VERSION}　あとで変えるときは、レジの お店の名前を 2秒 長押し →「モードをえらぶ」</div>`;
  show('mode');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; SFX.tap(); go(b.dataset.mode); });
function go(m, arg){
  ac();
  if (m !== 'print') LS.set('sc:mode', m);
  if (m === 'register'){ renderStart(); peerOpen('nkself-reg-' + pairCode(), regPeerData).catch(() => {}); }
  else if (m === 'wallet') startWallet();
  else if (m === 'scanner'){ if (arg) HS.code = arg; else HS.code = LS.get('sc:hscode', ''); renderScanner(); if (arg) setTimeout(scannerConnect, 300); }
  else if (m === 'print') renderPrint();
  else renderMode();
}
