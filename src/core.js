/* ===================== 共通（音・声・ドラッグ・カメラ・つなぐ・アップデート） ===================== */
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const yen = n => '¥' + Math.round(n).toLocaleString();
const LS = {get:(k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } }, set:(k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }};
const SET = Object.assign({vol:80, mirror:true, voice:true, sound:true, cam:'user', store:'なかよしマート', regno:'01', back:5}, LS.get('sc:set', {}));
const saveSet = () => LS.set('sc:set', SET);
let curScreen = '';
function show(id){ $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); curScreen = id; }
function toast(t, ms){ const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', ms || 1800); }
function dialog(html, onClick){ const ov = $('#ov'); ov.innerHTML = `<div class="dlg">${html}</div>`; ov.classList.add('on'); ov.onclick = e => { const b = e.target.closest('[data-d]'); if (b && onClick) onClick(b.dataset.d, b, e); }; return ov.firstChild; }
function closeDlg(){ if (typeof LAMP !== 'undefined' && LAMP === 'y') setLamp('g'); const ov = $('#ov'); ov.classList.remove('on'); ov.innerHTML = ''; ov.onclick = null; }
function ask(msg, yes, no){ return new Promise(r => dialog(`<h2>${msg}</h2><div class="btns"><button class="btn gray" data-d="n">${no || 'いいえ'}</button><button class="btn green" data-d="y">${yes || 'はい'}</button></div>`, d => { closeDlg(); r(d === 'y'); })); }
/* ---------- 音 ---------- */
let AC = null;
function ac(){ if (!AC){ try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, t0, dur, type, vol){ const a = ac(); if (!a || !SET.sound) return; const o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.value = f; g.gain.setValueAtTime(Math.max(.0002, (vol || .12) * (SET.vol == null ? 80 : SET.vol) / 60), a.currentTime + t0); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + t0 + dur); o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + .02); }
const SFX = {
  beep:() => tone(2730, 0, .11, 'square', .09),
  tap:() => tone(880, 0, .05, 'sine', .08),
  err:() => { tone(330, 0, .18, 'square', .08); tone(250, .2, .25, 'square', .08); },
  coin:() => { tone(1760, 0, .06, 'triangle', .1); tone(2350, .05, .12, 'triangle', .08); },
  bill:() => { for (let i = 0; i < 6; i++) tone(180 + i * 20, i * .05, .05, 'sawtooth', .04); },
  ok:() => { tone(1046, 0, .12, 'sine', .12); tone(1318, .12, .12, 'sine', .12); tone(1568, .24, .25, 'sine', .12); },
  pay:() => { tone(1568, 0, .09, 'sine', .14); tone(2093, .09, .2, 'sine', .14); },
  chime:() => { [659, 523, 587, 392].forEach((f, i) => tone(f, i * .38, .5, 'sine', .1)); },
  print:() => { for (let i = 0; i < 14; i++) tone(120 + (i % 2) * 30, i * .07, .05, 'sawtooth', .03); }
};
/* ---------- 声（本物のセルフレジみたいに しゃべる） ---------- */
function say(t){
  if (!SET.voice || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ja-JP'; u.rate = 1.02; u.volume = Math.max(0, Math.min(1, (SET.vol == null ? 80 : SET.vol) / 100)); const v = speechSynthesis.getVoices().find(v => /ja/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch(e){}
}
/* ---------- ドラッグ（お金・カード・スマホ） ---------- */
let DRAG = null;
function startDrag(e, el, data, onDrop, onHover){
  e.preventDefault(); ac();
  const g = el.cloneNode(true); g.classList.add('ghost'); document.body.append(g);
  DRAG = {g, data, onDrop, onHover, hot:null}; moveDrag(e);
}
function moveDrag(e){
  if (!DRAG) return; const x = e.clientX, y = e.clientY;
  DRAG.g.style.left = x + 'px'; DRAG.g.style.top = y + 'px';
  DRAG.g.style.display = 'none'; const t = document.elementFromPoint(x, y); DRAG.g.style.display = '';
  const hot = t && t.closest('[data-drop]');
  if (hot !== DRAG.hot){ if (DRAG.hot) DRAG.hot.classList.remove('hot'); if (hot) hot.classList.add('hot'); DRAG.hot = hot; if (DRAG.onHover) DRAG.onHover(hot); }
}
function endDrag(){ if (!DRAG) return; const d = DRAG; DRAG = null; d.g.remove(); if (d.hot) d.hot.classList.remove('hot'); if (d.onDrop) d.onDrop(d.hot ? d.hot.dataset.drop : null, d.data, d.hot); }
addEventListener('pointermove', e => { if (DRAG){ e.preventDefault(); moveDrag(e); } }, {passive:false});
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
/* ---------- カメラでバーコードを読む ---------- */
const CAM = {q:null, el:null, last:'', lastT:0, busy:false};
/* zxing-cpp（WebAssembly）でバーコードを読む。Androidの Chrome などは 本体の機能を使う */
async function getDet(){
  if (CAM.det) return CAM.det;
  const want = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code', 'code_128'];
  try { if ('BarcodeDetector' in window){ const s = await window.BarcodeDetector.getSupportedFormats(); if (s.includes('ean_13')) return CAM.det = new window.BarcodeDetector({formats:want.filter(f => s.includes(f))}); } } catch(e){}
  if (window.BarcodeDetectionAPI) return CAM.det = new BarcodeDetectionAPI.BarcodeDetector({formats:want});
  throw new Error('nolib');
}
async function camStart(elId, facing, onCode){
  await camStop(); const run = CAM.run;
  const box = document.getElementById(elId); if (!box) return;
  const det = await getDet(), fc = facing || 'user';
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:fc, width:{ideal:3840}, height:{ideal:2160}}}); }
  catch(e){ stream = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:fc}}); }
  if (run !== CAM.run){ stream.getTracks().forEach(t => t.stop()); return; }
  try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.focusMode && cap.focusMode.includes('continuous')) await tr.applyConstraints({advanced:[{focusMode:'continuous'}]}); } catch(e){}
  CAM.zoomMax = 0;
  try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.zoom && cap.zoom.max > 1){ CAM.zoomMax = cap.zoom.max; const z = Math.max(cap.zoom.min || 1, Math.min(cap.zoom.max, SET.zoom == null ? 2 : SET.zoom)); await tr.applyConstraints({advanced:[{zoom:z}]}); } } catch(e){}
  const v = document.createElement('video'); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.muted = true; v.autoplay = true; v.srcObject = stream;
  box.innerHTML = ''; box.appendChild(v); box.classList.toggle('mir', fc === 'user' && SET.mirror !== false);
  CAM.stream = stream; CAM.video = v;
  try { await v.play(); } catch(e){}
  const cv = document.createElement('canvas'), g = cv.getContext('2d', {willReadFrequently:true});
  const hit = txt => {
    const now = Date.now(); if (txt === CAM.last && now - CAM.lastT < 1600) return; CAM.last = txt; CAM.lastT = now;
    const w = box.closest('.cam'); if (w){ w.classList.remove('hit'); void w.offsetWidth; w.classList.add('hit'); }
    onCode(String(txt).trim());
  };
  let n = 0;
  const tick = async () => {
    if (run !== CAM.run) return;
    if (v.readyState >= 2 && v.videoWidth && !document.hidden){
      const W = v.videoWidth, H = v.videoHeight; n++;
      let sx = 0, sy = 0, sw = W, sh = H;
      if (n % 2){ sw = Math.round(W * .5); sh = Math.round(H * .5); sx = (W - sw) >> 1; sy = (H - sh) >> 1; }
      const k = Math.min(1, 1920 / sw); cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
      g.drawImage(v, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      try { const r = await det.detect(g.getImageData(0, 0, cv.width, cv.height)); if (run !== CAM.run) return; const c = r && r.length && r[0].rawValue; if (c) hit(c); } catch(e){}
    }
    CAM.timer = setTimeout(tick, 40);
  };
  tick();
}
async function camStop(){
  CAM.run = (CAM.run || 0) + 1; clearTimeout(CAM.timer);
  if (CAM.stream) CAM.stream.getTracks().forEach(t => { try { t.stop(); } catch(e){} });
  if (CAM.video){ CAM.video.srcObject = null; CAM.video.remove(); }
  CAM.stream = null; CAM.video = null;
}
/* 読み取りの準備（WASMを先に読みこむ） */
setTimeout(() => { getDet().then(d => { const c = document.createElement('canvas'); c.width = c.height = 8; return d.detect(c.getContext('2d').getImageData(0, 0, 8, 8)); }).catch(() => {}); }, 800);
/* ---------- もう1台とつなぐ（PeerJS） ---------- */
const NETP = {peer:null, conns:[], id:'', onData:null};
function peerOpen(id, onData){
  return new Promise((res, rej) => {
    if (typeof Peer !== 'function') return rej(new Error('nolib'));
    if (NETP.peer && NETP.id === id && !NETP.peer.destroyed){ NETP.onData = onData; return res(NETP.peer); }
    try { if (NETP.peer) NETP.peer.destroy(); } catch(e){}
    const p = new Peer(id, {debug:0}); NETP.peer = p; NETP.id = id; NETP.onData = onData; NETP.conns = [];
    p.on('open', () => res(p)); p.on('error', err => rej(err));
    p.on('connection', c => { NETP.conns.push(c); c.on('data', d => NETP.onData && NETP.onData(d, c)); c.on('close', () => { NETP.conns = NETP.conns.filter(x => x !== c); }); });
  });
}
function peerSendTo(targetId, msg, wait){
  return new Promise(res0 => {
    let fin0 = false; const res = v => { if (!fin0){ fin0 = true; res0(v); } }; setTimeout(() => res(null), (wait || 4000) + 1500);
    try {
      const mine = NETP.peer && !NETP.peer.destroyed ? NETP.peer : new Peer(undefined, {debug:0});
      const go = () => { const c = mine.connect(targetId, {reliable:true}); let done = false; const fin = v => { if (!done){ done = true; res(v); } };
        c.on('open', () => { c.send(msg); if (!wait) setTimeout(() => fin(true), 300); });
        c.on('data', d => fin(d)); c.on('error', () => fin(null)); setTimeout(() => fin(null), wait || 4000); };
      if (mine.open) go(); else { mine.on('open', go); mine.on('error', () => res(null)); }
    } catch(e){ res(null); }
  });
}
/* ---------- 時計 ---------- */
const clockText = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
setInterval(() => { const t = clockText(); $$('.clock').forEach(e => e.textContent = t); }, 1000);
/* ---------- アップデート ---------- */
const UPD = {latest:null};
async function checkUpdate(manual){
  try {
    const r = await fetch('version.json?t=' + Date.now(), {cache:'no-store'}); if (!r.ok) throw 0;
    const j = await r.json(); UPD.latest = j;
    if (j.version && j.version !== VERSION){ $('#upd').innerHTML = `<span>新しいバージョン v${j.version} があります</span><button class="btn blue" data-upd="go">アップデート</button>`; $('#upd').classList.add('on'); return true; }
    if (manual) toast(`いまは最新（v${VERSION}）です`);
  } catch(e){ if (manual) toast('アップデートを確認できませんでした'); }
  return false;
}
function doUpdate(){
  const v = UPD.latest && UPD.latest.version || Date.now();
  try { if (navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())); if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))); } catch(e){}
  location.replace(location.pathname + '?v=' + encodeURIComponent(v) + location.hash);
}
document.addEventListener('click', e => { if (e.target.closest('[data-upd="go"]')) doUpdate(); });
setInterval(() => checkUpdate(false), 10 * 60 * 1000);
