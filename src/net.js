/* ===================== もう1台とつなぐ（Firebase ＋ 予備の中継サーバー MQTT） =====================
   Firebase（Firestore の selfreg コレクション）と 無料の中継サーバー2つに 同時につなぎ、
   同じメッセージは 1回だけ 受け取る。送るのは 商品名・金額などの ごっこ遊びのデータだけ。 */
const FB_CFG = {apiKey:'AIzaSyDNKPM8KCe6RGWuaQOUDorBtjCD3IGoe1E', authDomain:'tai-account.firebaseapp.com', projectId:'tai-account', storageBucket:'tai-account.firebasestorage.app', messagingSenderId:'579819210756', appId:'1:579819210756:web:7eba19a9d4c2ac7697cd51'};
const FB = {db:null, ok:false, subs:{}};
const fbKey = t => t.replace(/[^A-Za-z0-9_-]/g, '_');
function fbStart(){
  if (FB.db || LS.get('sc:nofb', false) || typeof firebase === 'undefined') return;
  try { const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FB_CFG); FB.db = firebase.firestore(app); } catch(e){ return; }
  FB.db.collection('selfreg').doc('_ping').set({at:firebase.firestore.FieldValue.serverTimestamp()}).then(() => { FB.ok = true; busState(); }).catch(() => {});
  Object.keys(BUS.subs).concat('rep/' + BUS.me).forEach(fbListen);
}
function fbListen(topic){
  if (!FB.db || FB.subs[topic]) return;
  const ref = FB.db.collection('selfreg').doc(fbKey(topic));
  if (topic.startsWith('st/')){ FB.subs[topic] = ref.onSnapshot(d => { const v = d.data(); if (v && v.s) busIn(topic, v.s); }, () => {}); return; }
  const since = firebase.firestore.Timestamp.fromMillis(Date.now() - 10000);
  FB.subs[topic] = ref.collection('m').where('at', '>', since).onSnapshot(q => q.docChanges().forEach(ch => { if (ch.type === 'added'){ const v = ch.doc.data(); if (v && v.s) busIn(topic, v.s); } }), () => {});
  /* 古いメッセージの おそうじ */
  if (!topic.startsWith('rep/')) ref.collection('m').where('at', '<', firebase.firestore.Timestamp.fromMillis(Date.now() - 3600e3)).limit(100).get().then(q => q.forEach(d => d.ref.delete().catch(() => {}))).catch(() => {});
}
function fbUnlisten(topic){ const u = FB.subs[topic]; if (u){ try { u(); } catch(e){} delete FB.subs[topic]; } }
function fbPub(topic, s, retain){
  if (!FB.db) return;
  const ref = FB.db.collection('selfreg').doc(fbKey(topic)), at = firebase.firestore.FieldValue.serverTimestamp();
  (retain ? ref.set({s, at}) : ref.collection('m').add({s, at})).catch(() => {});
}
const BROKERS = LS.get('sc:brokers', null) || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const TP = 'nakayoshi-selfreg-1/';
const BUS = {cli:[], subs:{}, seen:new Set(), seenQ:[], me:'c' + Math.random().toString(36).slice(2, 10), wait:{}, up:-1, onUp:[]};
function busStart(){
  fbStart();
  if (BUS.cli.length || typeof mqtt === 'undefined') return;
  BROKERS.forEach(u => {
    let c;
    try { c = mqtt.connect(u, {clientId:BUS.me + Math.random().toString(36).slice(2, 6), keepalive:30, reconnectPeriod:3000, connectTimeout:9000, clean:true}); } catch(e){ return; }
    c._ok = false;
    c.on('connect', () => { c._ok = true; c.subscribe(Object.keys(BUS.subs).map(t => TP + t).concat(TP + 'rep/' + BUS.me)); busState(); });
    c.on('close', () => { c._ok = false; busState(); });
    c.on('offline', () => { c._ok = false; busState(); });
    c.on('error', () => {});
    c.on('message', (topic, buf) => busIn(topic.slice(TP.length), buf));
    BUS.cli.push(c);
  });
}
const busOK = () => FB.ok || BUS.cli.some(c => c._ok);
function busState(){
  const n = BUS.cli.filter(c => c._ok).length + (FB.ok ? 1 : 0); if (n === BUS.up) return; BUS.up = n;
  $$('.netdot').forEach(e => e.classList.toggle('on', n > 0));
  BUS.onUp.forEach(f => { try { f(n > 0); } catch(e){} });
}
function busIn(topic, buf){
  let m; try { m = JSON.parse(typeof buf === 'string' ? buf : new TextDecoder().decode(buf)); } catch(e){ return; }
  if (!m || !m._id || m._from === BUS.me || BUS.seen.has(m._id)) return;
  BUS.seen.add(m._id); BUS.seenQ.push(m._id); if (BUS.seenQ.length > 500) BUS.seen.delete(BUS.seenQ.shift());
  if (topic === 'rep/' + BUS.me){ const w = BUS.wait[m._re]; if (w){ delete BUS.wait[m._re]; w(m); } return; }
  const h = BUS.subs[topic]; if (!h) return;
  try { h(m, r => busPub('rep/' + m._from, Object.assign({}, r, {_re:m._id}))); } catch(e){ console.error(e); }
}
function busSub(topic, h){ const isNew = !BUS.subs[topic]; BUS.subs[topic] = h; busStart(); if (isNew){ BUS.cli.forEach(c => c._ok && c.subscribe(TP + topic)); fbListen(topic); } }
function busUnsub(topic){ if (!BUS.subs[topic]) return; delete BUS.subs[topic]; BUS.cli.forEach(c => c._ok && c.unsubscribe(TP + topic)); fbUnlisten(topic); }
function busPub(topic, msg, retain){
  busStart();
  const id = BUS.me + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const s = JSON.stringify(Object.assign({}, msg, {_id:id, _from:BUS.me}));
  BUS.cli.forEach(c => { if (c._ok) c.publish(TP + topic, s, {qos:0, retain:!!retain}); });
  fbPub(topic, s, retain);
  return id;
}
function busReq(topic, msg, ms){
  return new Promise(res => {
    if (!busOK()) return res(null);
    const id = busPub(topic, msg);
    const t = setTimeout(() => { delete BUS.wait[id]; res(null); }, ms || 4000);
    BUS.wait[id] = r => { clearTimeout(t); res(r); };
  });
}
/* つながるまで 少し待つ */
function busReady(ms){ busStart(); return new Promise(res => { if (busOK()) return res(true); const f = ok => { if (ok){ BUS.onUp = BUS.onUp.filter(x => x !== f); res(true); } }; BUS.onUp.push(f); setTimeout(() => { BUS.onUp = BUS.onUp.filter(x => x !== f); res(busOK()); }, ms || 8000); }); }
const netDot = () => `<i class="netdot ${busOK() ? 'on' : ''}"></i>`;
