/* ===================== はじまり ===================== */
(function boot(){
  const h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^(scanner|display|staff|kiosk|stock|checker|netresv|stockin|pick|service)\/(\d{4})$/);
  if (m) go(m[1], m[2]);
  else if (['register', 'wallet', 'scanner', 'print', 'mode', 'display', 'staff', 'games', 'pos', 'kiosk', 'stock', 'checker', 'netresv', 'stockin', 'charge', 'hq', 'pick', 'service'].includes(h)) go(h);
  else { const s = LS.get('sc:mode', ''); if (s) go(s); else renderMode(); }
  setTimeout(() => checkUpdate(false), 3000);
  /* 長い時間さわらないと最初の画面へ（レジのとき） */
  let idle = Date.now(); ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => idle = Date.now()));
  setInterval(() => { if (curScreen === 'scan' && !R.cart.length && Date.now() - idle > 90000) renderStart(); }, 5000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) camStop(); else if (curScreen === 'scan') startScanCam(); else if (curScreen === 'scanner') renderScanner(); else if (curScreen === 'game' && G.st === 'play') gameCam(); else if (curScreen === 'pos') posCam(); else if (curScreen === 'checker') renderChecker(); else if (curScreen === 'stockin') siCam(); });
})();
addEventListener('hashchange', () => { const h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^(scanner|display|staff|kiosk|stock|checker|netresv|stockin|pick|service)\/(\d{4})$/); if (m) go(m[1], m[2]); else if (['register', 'wallet', 'scanner', 'print', 'mode', 'display', 'staff', 'games', 'pos', 'kiosk', 'stock', 'checker', 'netresv', 'stockin', 'charge', 'hq', 'pick', 'service'].includes(h)) go(h); });
