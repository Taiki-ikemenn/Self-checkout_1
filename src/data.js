/* ===================== 絵・商品・お金 ===================== */
const VERSION = '1.0.0β';
const sv = (vb, body) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const SH = '<ellipse cx="50" cy="94" rx="30" ry="4" fill="rgba(0,0,0,.12)"/>';
/* 商品の絵（種類 × 色） */
const ART = {
  bottle:(c, c2) => sv('0 0 100 100', `${SH}<rect x="40" y="6" width="20" height="10" rx="2" fill="${c2 || '#fff'}" stroke="#333" stroke-width="2"/><path d="M38 16h24l6 14v58a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6V30z" fill="#dff1ff" stroke="#333" stroke-width="2.5"/><path d="M33 44h34v28H33z" fill="${c}"/><path d="M38 52h24M38 60h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M33 78h34" stroke="${c}" stroke-width="3" opacity=".5"/>`),
  can:(c, c2) => sv('0 0 100 100', `${SH}<path d="M30 14h40v74a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4z" fill="${c}" stroke="#333" stroke-width="2.5"/><ellipse cx="50" cy="14" rx="20" ry="5" fill="#cfd6dd" stroke="#333" stroke-width="2.5"/><path d="M30 40h40v22H30z" fill="${c2 || '#fff'}" opacity=".85"/><circle cx="50" cy="51" r="7" fill="${c}"/>`),
  snack:(c, c2) => sv('0 0 100 100', `${SH}<path d="M22 14h56l-4 8 4 8v52l-4 6 4 6H22l4-6-4-6V30l4-8z" fill="${c}" stroke="#333" stroke-width="2.5"/><circle cx="50" cy="52" r="18" fill="${c2 || '#ffe08a'}" stroke="#333" stroke-width="2"/><path d="M42 50q8 8 16 0" fill="none" stroke="#333" stroke-width="2.5"/><path d="M30 26h40" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`),
  box:(c, c2) => sv('0 0 100 100', `${SH}<path d="M24 22l26-10 26 10v66H24z" fill="${c}" stroke="#333" stroke-width="2.5"/><path d="M24 22l26 8 26-8" fill="none" stroke="#333" stroke-width="2"/><rect x="32" y="42" width="36" height="26" rx="4" fill="${c2 || '#fff'}"/><path d="M38 50h24M38 58h14" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`),
  cup:(c, c2) => sv('0 0 100 100', `${SH}<path d="M22 22h56l-8 68H30z" fill="${c}" stroke="#333" stroke-width="2.5"/><rect x="18" y="14" width="64" height="10" rx="3" fill="${c2 || '#f4f4f4'}" stroke="#333" stroke-width="2.5"/><path d="M30 44h40l-2 22H32z" fill="#fff" opacity=".9"/><path d="M38 52q12 8 24 0" fill="none" stroke="${c}" stroke-width="3"/>`),
  carton:(c, c2) => sv('0 0 100 100', `${SH}<path d="M28 28l8-16h28l8 16v60H28z" fill="#fff" stroke="#333" stroke-width="2.5"/><path d="M36 12l-8 16h44l-8-16" fill="${c}" stroke="#333" stroke-width="2"/><rect x="28" y="46" width="44" height="26" fill="${c}"/><path d="M36 58h28" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`),
  juicebox:(c, c2) => sv('0 0 100 100', `${SH}<rect x="30" y="22" width="40" height="66" rx="4" fill="${c}" stroke="#333" stroke-width="2.5"/><path d="M58 22l4-14h6" fill="none" stroke="#333" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="54" r="12" fill="${c2 || '#ffb020'}" stroke="#333" stroke-width="2"/><path d="M50 42v-4" stroke="#3a9d3a" stroke-width="3"/>`),
  bread:(c, c2) => sv('0 0 100 100', `${SH}<path d="M16 50q0-26 34-26t34 26v30a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z" fill="${c || '#e3a65a'}" stroke="#333" stroke-width="2.5"/><path d="M30 40q20-10 40 0" fill="none" stroke="#a5672a" stroke-width="3" stroke-linecap="round"/><path d="M14 60h72v14H14z" fill="${c2 || 'rgba(255,255,255,.35)'}" opacity=".6"/>`),
  onigiri:(c, c2) => sv('0 0 100 100', `${SH}<path d="M50 12q8 0 32 54q4 22-32 22T18 66Q42 12 50 12z" fill="#fff" stroke="#333" stroke-width="2.5"/><rect x="34" y="58" width="32" height="30" rx="4" fill="#1e2b23"/><circle cx="50" cy="42" r="6" fill="${c || '#e2453c'}"/>`),
  bento:(c, c2) => sv('0 0 100 100', `${SH}<rect x="12" y="26" width="76" height="60" rx="8" fill="#333" stroke="#222" stroke-width="2"/><rect x="18" y="32" width="36" height="48" rx="4" fill="#fff"/><rect x="58" y="32" width="24" height="22" rx="4" fill="${c || '#e2783c'}"/><rect x="58" y="58" width="24" height="22" rx="4" fill="${c2 || '#6bbf59'}"/><circle cx="36" cy="56" r="5" fill="#e2453c"/>`),
  egg:(c) => sv('0 0 100 100', `${SH}<rect x="12" y="38" width="76" height="46" rx="6" fill="#dfe6ee" stroke="#333" stroke-width="2.5"/>${[0, 1, 2].map(i => `<ellipse cx="${30 + i * 20}" cy="50" rx="8" ry="10" fill="#fff4dc" stroke="#333" stroke-width="2"/><ellipse cx="${30 + i * 20}" cy="72" rx="8" ry="10" fill="#fff4dc" stroke="#333" stroke-width="2"/>`).join('')}`),
  ice:(c, c2) => sv('0 0 100 100', `${SH}<path d="M50 92L32 50h36z" fill="#e7b46a" stroke="#333" stroke-width="2.5"/><circle cx="50" cy="38" r="22" fill="${c}" stroke="#333" stroke-width="2.5"/><circle cx="42" cy="32" r="4" fill="#fff" opacity=".7"/>`),
  candy:(c, c2) => sv('0 0 100 100', `${SH}<path d="M16 40l14 10-14 10zM84 40L70 50l14 10z" fill="${c2 || c}" stroke="#333" stroke-width="2"/><circle cx="50" cy="50" r="22" fill="${c}" stroke="#333" stroke-width="2.5"/><path d="M38 42q12 18 24 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`),
  yogurt:(c) => sv('0 0 100 100', `${SH}<path d="M26 30h48l-6 58H32z" fill="#fff" stroke="#333" stroke-width="2.5"/><rect x="22" y="22" width="56" height="10" rx="3" fill="${c}" stroke="#333" stroke-width="2.5"/><circle cx="50" cy="60" r="10" fill="${c}"/>`),
  tofu:(c) => sv('0 0 100 100', `${SH}<rect x="16" y="34" width="68" height="48" rx="6" fill="#dceefd" stroke="#333" stroke-width="2.5"/><rect x="26" y="42" width="48" height="32" rx="3" fill="#fffdf4" stroke="#333" stroke-width="2"/>`),
  apple:(c) => sv('0 0 100 100', `${SH}<path d="M50 30q-18-10-28 6q-10 22 8 44q10 12 20 4q10 8 20-4q18-22 8-44q-10-16-28-6z" fill="${c || '#e23b3b'}" stroke="#333" stroke-width="2.5"/><path d="M50 30q0-12 8-18" fill="none" stroke="#6b3d16" stroke-width="3.5" stroke-linecap="round"/><path d="M54 22q12-8 18 2q-10 6-18-2z" fill="#4caf50" stroke="#333" stroke-width="2"/>`),
  banana:() => sv('0 0 100 100', `${SH}<path d="M18 30q4 44 54 50q12 0 14-8q-40-4-56-46z" fill="#ffd93b" stroke="#333" stroke-width="2.5"/><path d="M26 40q10 28 40 34" fill="none" stroke="#c9a400" stroke-width="2"/><path d="M18 30l-4-6" stroke="#6b3d16" stroke-width="4" stroke-linecap="round"/>`),
  orange:(c) => sv('0 0 100 100', `${SH}<circle cx="50" cy="54" r="30" fill="${c || '#ff9a1f'}" stroke="#333" stroke-width="2.5"/><path d="M50 24q6-8 14-6q-4 8-14 6z" fill="#4caf50" stroke="#333" stroke-width="2"/><circle cx="40" cy="44" r="4" fill="#fff" opacity=".5"/>`),
  grape:() => sv('0 0 100 100', `${SH}${[[50, 34], [38, 46], [62, 46], [44, 58], [56, 58], [50, 70], [32, 34], [68, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#7b3fa0" stroke="#333" stroke-width="2"/>`).join('')}<path d="M50 24v-10" stroke="#6b3d16" stroke-width="3.5" stroke-linecap="round"/>`),
  carrot:() => sv('0 0 100 100', `${SH}<path d="M30 30q20-6 34 10L36 90q-8-40-6-60z" fill="#ff8a1f" stroke="#333" stroke-width="2.5"/><path d="M30 30q-6-14 2-20q4 10 6 18q4-14 14-14q-4 12-12 18" fill="#4caf50" stroke="#333" stroke-width="2"/>`),
  cabbage:() => sv('0 0 100 100', `${SH}<circle cx="50" cy="54" r="32" fill="#a6d86a" stroke="#333" stroke-width="2.5"/><path d="M50 22q-16 32 0 64M50 22q16 32 0 64M24 46q26 10 52 0" fill="none" stroke="#5d9a2c" stroke-width="2.5"/>`),
  tomato:() => sv('0 0 100 100', `${SH}<circle cx="50" cy="56" r="30" fill="#e8402f" stroke="#333" stroke-width="2.5"/><path d="M50 30l-12-6 8 10-12 2 14 2-4 10 6-10 6 10-4-10 14-2-12-2 8-10z" fill="#4caf50" stroke="#333" stroke-width="1.5"/>`),
  potato:() => sv('0 0 100 100', `${SH}<ellipse cx="50" cy="58" rx="34" ry="24" fill="#c99a5b" stroke="#333" stroke-width="2.5"/><circle cx="38" cy="52" r="2.5" fill="#7a5527"/><circle cx="58" cy="64" r="2.5" fill="#7a5527"/><circle cx="64" cy="50" r="2" fill="#7a5527"/>`),
  onion:() => sv('0 0 100 100', `${SH}<path d="M50 14q4 14 22 30q14 20-2 38q-20 14-40 0q-16-18-2-38q18-16 22-30z" fill="#e0b27a" stroke="#333" stroke-width="2.5"/><path d="M50 30v54M38 44q-6 20 4 38M62 44q6 20-4 38" fill="none" stroke="#a8763d" stroke-width="2"/>`),
  croquette:(c) => sv('0 0 100 100', `${SH}<rect x="10" y="50" width="80" height="34" rx="6" fill="#fff" stroke="#333" stroke-width="2.5"/><ellipse cx="38" cy="54" rx="22" ry="14" fill="${c || '#d88a2f'}" stroke="#333" stroke-width="2"/><ellipse cx="64" cy="58" rx="20" ry="13" fill="${c || '#d88a2f'}" stroke="#333" stroke-width="2"/>`),
  pack:(c, c2) => sv('0 0 100 100', `${SH}<rect x="12" y="40" width="76" height="44" rx="6" fill="#fff" stroke="#333" stroke-width="2.5"/><rect x="18" y="46" width="64" height="32" rx="4" fill="${c}"/><path d="M24 54q26 14 52 0" fill="none" stroke="${c2 || '#fff'}" stroke-width="4" opacity=".7"/>`)
};
const art = p => (ART[p.art] || ART.box)(p.c, p.c2);
/* JANコード（チェックデジットつき） */
function janCheck(d12){ let s = 0; for (let i = 0; i < 12; i++) s += (+d12[i]) * (i % 2 ? 3 : 1); return String((10 - s % 10) % 10); }
const jan = n => { const b = '4999' + String(n).padStart(8, '0'); return b + janCheck(b); };
/* バーコードがある商品（にせものの番号。本物のお店のものではない） */
const CATALOG = [
  ['おいしいお茶 500ml', 128, 'bottle', '#3e9b4f'], ['すっきり水 500ml', 98, 'bottle', '#4fb3e8', '#4fb3e8'], ['オレンジジュース', 148, 'bottle', '#ff9a1f'], ['りんごジュース', 148, 'bottle', '#d8343a'],
  ['しゅわしゅわサイダー', 138, 'can', '#2f8fd8', '#e8f6ff'], ['コーラ風ドリンク', 138, 'can', '#c4282d'], ['いちごミルク', 118, 'carton', '#f06fa0'], ['牛乳 1000ml', 228, 'carton', '#2a6fd0'],
  ['りんごジュース 200ml', 88, 'juicebox', '#d8343a', '#f04848'], ['オレンジ 200ml', 88, 'juicebox', '#ff9a1f'], ['ポテトチップス うすしお', 158, 'snack', '#f2c21b'], ['ポテトチップス のりしお', 158, 'snack', '#4e9a3a'],
  ['コーンスナック', 98, 'snack', '#e8562e', '#ffd166'], ['チョコクッキー', 198, 'box', '#6b3d1e'], ['いちごチョコ', 168, 'box', '#f06fa0', '#ffe6ef'], ['ビスケット', 128, 'box', '#d9a45a'],
  ['カップラーメン しょうゆ', 178, 'cup', '#d8343a'], ['カップラーメン みそ', 178, 'cup', '#c9822b'], ['カップうどん', 168, 'cup', '#f2c21b'], ['プリン', 108, 'yogurt', '#f2b31b'],
  ['ヨーグルト', 138, 'yogurt', '#3e7fd8'], ['とうふ', 88, 'tofu', '#7cc0ff'], ['たまご 6こ入り', 198, 'egg'], ['バニラアイス', 128, 'ice', '#fff3d6'],
  ['チョコアイス', 128, 'ice', '#7a4a2b'], ['いちごアイス', 128, 'ice', '#f58fb0'], ['ぶどうあめ', 98, 'candy', '#8e44ad'], ['レモンあめ', 98, 'candy', '#ffd93b'],
  ['ツナおにぎり', 138, 'onigiri', '#f2c21b'], ['うめおにぎり', 128, 'onigiri', '#e2453c'], ['からあげ弁当', 498, 'bento', '#c9822b'], ['のり弁当', 398, 'bento', '#1e2b23', '#e2783c'],
  ['ハム 4まい', 228, 'pack', '#f08a9a'], ['ソーセージ', 258, 'pack', '#c9573b'], ['チーズ 6こ', 298, 'pack', '#f2c21b'], ['食パン 6まい', 168, 'bread', '#e3b071', '#fff']
].map((x, i) => ({code:jan(1001 + i), name:x[0], price:x[1], art:x[2], c:x[3], c2:x[4]}));
/* バーコードのない商品 */
const LOOSE = [
  ['野菜', [['にんじん', 48, 'carrot'], ['キャベツ', 198, 'cabbage'], ['トマト', 98, 'tomato'], ['じゃがいも', 38, 'potato'], ['たまねぎ', 48, 'onion']]],
  ['果物', [['りんご', 128, 'apple', '#e23b3b'], ['青りんご', 138, 'apple', '#8cc63f'], ['バナナ', 39, 'banana'], ['みかん', 58, 'orange'], ['ぶどう', 398, 'grape']]],
  ['パン', [['メロンパン', 150, 'bread', '#f2d27a'], ['クロワッサン', 130, 'bread', '#d98f3c'], ['あんぱん', 140, 'bread', '#c97c3a'], ['カレーパン', 160, 'bread', '#c98a2b'], ['チョココロネ', 150, 'bread', '#7a4a2b']]],
  ['お惣菜', [['コロッケ', 80, 'croquette'], ['メンチカツ', 120, 'croquette', '#a86a2b'], ['からあげ 1こ', 60, 'croquette', '#c9822b'], ['えびフライ', 150, 'croquette', '#e8b04a'], ['やきとり', 100, 'croquette', '#8a4b1f']]]
].map(([cat, list], ci) => [cat, list.map((x, i) => ({code:'L' + (ci * 10 + i), name:x[0], price:x[1], art:x[2], c:x[3], loose:true}))]);
const LOOSE_ALL = LOOSE.flatMap(([, l]) => l);
/* お金の絵（本物のお札とは ちがう、おもちゃのデザイン） */
const BILLS = [10000, 5000, 1000], COINS = [500, 100, 50, 10, 5, 1];
const BILL_C = {10000:['#c8a97a', '#6b4b22'], 5000:['#b8a3d6', '#4b3175'], 1000:['#9cc3e6', '#1f4f84']};
const COIN_C = {500:['#e6c25a', '#8a6a12', 42], 100:['#d9dde2', '#6d747c', 38], 50:['#e4e7ea', '#6d747c', 36], 10:['#d08a4e', '#6e3f17', 38], 5:['#e3c35c', '#8a6a12', 36], 1:['#eef1f4', '#9aa2ab', 34]};
function moneySVG(v, s){
  if (v >= 1000){ const [c, d] = BILL_C[v], w = 150 * (s || 1), h = 72 * (s || 1);
    return `<svg width="${w}" height="${h}" viewBox="0 0 150 72"><rect x="1" y="1" width="148" height="70" rx="6" fill="${c}" stroke="${d}" stroke-width="2"/><rect x="8" y="8" width="134" height="56" rx="4" fill="none" stroke="${d}" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="112" cy="36" r="18" fill="rgba(255,255,255,.45)" stroke="${d}" stroke-width="1.5"/><text x="112" y="41" font-size="13" text-anchor="middle" fill="${d}" font-weight="900">見本</text><text x="16" y="30" font-size="11" fill="${d}" font-weight="800">なかよし銀行券</text><text x="16" y="56" font-size="24" fill="${d}" font-weight="900">${v.toLocaleString()}円</text></svg>`; }
  const [c, d, r] = COIN_C[v], z = r * 2 * (s || 1);
  return `<svg width="${z}" height="${z}" viewBox="0 0 ${r * 2} ${r * 2}"><circle cx="${r}" cy="${r}" r="${r - 1.5}" fill="${c}" stroke="${d}" stroke-width="2"/><circle cx="${r}" cy="${r}" r="${r - 6}" fill="none" stroke="${d}" stroke-width="1" opacity=".5"/>${v === 50 || v === 5 ? `<circle cx="${r}" cy="${r}" r="${r * .22}" fill="#f7f9fb" stroke="${d}" stroke-width="1.5"/>` : ''}<text x="${r}" y="${v === 50 || v === 5 ? r * .62 : r + 6}" font-size="${v >= 100 ? 15 : 16}" text-anchor="middle" fill="${d}" font-weight="900">${v}</text></svg>`;
}
/* アイコン */
const IC = {
  cart:() => sv('0 0 64 64', '<path d="M6 10h8l6 30h30l6-22H18" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="52" r="5" fill="currentColor"/><circle cx="48" cy="52" r="5" fill="currentColor"/>'),
  logo:() => sv('0 0 40 40', '<circle cx="20" cy="20" r="18" fill="#13a05a"/><path d="M11 22q9 10 18 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="14" cy="15" r="3" fill="#fff"/><circle cx="26" cy="15" r="3" fill="#fff"/>'),
  bell:() => sv('0 0 24 24', '<path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM9 19a3 3 0 0 0 6 0" fill="currentColor"/>'),
  scan:() => sv('0 0 64 64', '<rect x="6" y="14" width="52" height="36" rx="5" fill="#fff" stroke="#333" stroke-width="3"/>' + [12, 17, 20, 26, 29, 34, 39, 42, 47, 52].map((x, i) => `<rect x="${x}" y="20" width="${i % 3 ? 2 : 3}" height="24" fill="#222"/>`).join('') + '<path d="M2 32h60" stroke="#ff2a2a" stroke-width="3"/>'),
  cash:() => sv('0 0 150 110', `<rect x="6" y="20" width="120" height="58" rx="6" fill="#9cc3e6" stroke="#1f4f84" stroke-width="3"/><text x="66" y="58" font-size="22" text-anchor="middle" fill="#1f4f84" font-weight="900">1000円</text><circle cx="112" cy="82" r="22" fill="#e6c25a" stroke="#8a6a12" stroke-width="3"/><text x="112" y="88" font-size="16" text-anchor="middle" fill="#8a6a12" font-weight="900">500</text><circle cx="78" cy="92" r="16" fill="#d9dde2" stroke="#6d747c" stroke-width="3"/>`),
  card:() => sv('0 0 150 110', '<rect x="10" y="16" width="130" height="82" rx="10" fill="#2f5bc4" stroke="#123076" stroke-width="3"/><rect x="24" y="38" width="28" height="20" rx="3" fill="#e6c25a"/><path d="M24 76h70" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="112" cy="78" r="10" fill="#f39c12" opacity=".9"/><circle cx="124" cy="78" r="10" fill="#e74c3c" opacity=".8"/>'),
  qr:() => sv('0 0 150 110', `<rect x="44" y="4" width="62" height="102" rx="10" fill="#333"/><rect x="49" y="14" width="52" height="80" rx="3" fill="#fff"/>${[[54, 26], [80, 26], [54, 56]].map(([x, y]) => `<rect x="${x}" y="${y}" width="16" height="16" fill="none" stroke="#222" stroke-width="4"/>`).join('')}<rect x="80" y="56" width="6" height="6" fill="#222"/><rect x="88" y="64" width="6" height="6" fill="#222"/><rect x="80" y="70" width="6" height="6" fill="#222"/><rect x="58" y="80" width="34" height="5" fill="#e6304b"/>`),
  bag:() => sv('0 0 64 64', '<path d="M14 22h36l-3 34H17z" fill="#fff" stroke="#333" stroke-width="3"/><path d="M24 22q0-12 8-12t8 12" fill="none" stroke="#333" stroke-width="3"/>'),
  person:() => sv('0 0 64 64', '<circle cx="32" cy="20" r="11" fill="#ffd8b0" stroke="#333" stroke-width="3"/><path d="M12 58q2-20 20-20t20 20z" fill="#2f78d8" stroke="#333" stroke-width="3"/>'),
  phone:() => sv('0 0 100 100', '<rect x="28" y="6" width="44" height="88" rx="9" fill="#333"/><rect x="32" y="14" width="36" height="66" rx="3" fill="#fff"/><rect x="38" y="24" width="24" height="24" fill="none" stroke="#222" stroke-width="3"/><rect x="38" y="56" width="24" height="4" fill="#222"/><rect x="38" y="64" width="18" height="4" fill="#222"/>'),
  handy:() => sv('0 0 100 100', '<path d="M30 10h40l6 40-10 6v34H34V56l-10-6z" fill="#3b4654" stroke="#111" stroke-width="3"/><rect x="38" y="18" width="24" height="18" rx="2" fill="#8fd18f"/><path d="M36 6h28" stroke="#ff2a2a" stroke-width="4"/>'),
  printer:() => sv('0 0 100 100', '<rect x="16" y="36" width="68" height="34" rx="6" fill="#dfe6ee" stroke="#333" stroke-width="3"/><rect x="28" y="12" width="44" height="26" fill="#fff" stroke="#333" stroke-width="3"/><rect x="28" y="60" width="44" height="30" fill="#fff" stroke="#333" stroke-width="3"/>' + [64, 70, 76, 82].map(y => `<path d="M34 ${y}h32" stroke="#555" stroke-width="2"/>`).join('')),
  arrowDown:() => sv('0 0 24 24', '<path d="M12 3v14M5 11l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
};
/* JAN(EAN-13) バーコードのSVG */
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_G = EAN_L.map(p => p.split('').map(b => b === '0' ? '1' : '0').reverse().join(''));
const EAN_R = EAN_L.map(p => p.split('').map(b => b === '0' ? '1' : '0').join(''));
const EAN_PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function eanSVG(code){
  if (!/^\d{13}$/.test(code)) return '';
  const d = code.split('').map(Number), par = EAN_PAR[d[0]];
  let bits = '101'; for (let i = 1; i <= 6; i++) bits += (par[i - 1] === 'L' ? EAN_L : EAN_G)[d[i]]; bits += '01010'; for (let i = 7; i <= 12; i++) bits += EAN_R[d[i]]; bits += '101';
  const W = bits.length + 18, rects = [];
  for (let i = 0; i < bits.length; i++) if (bits[i] === '1'){ const guard = i < 3 || (i >= 45 && i < 50) || i >= 92; rects.push(`<rect x="${i + 9}" y="2" width="1" height="${guard ? 56 : 50}"/>`); }
  return `<svg class="bc" viewBox="0 0 ${W} 66" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${W}" height="66" fill="#fff"/><g fill="#000">${rects.join('')}</g><g font-family="monospace" font-size="9" text-anchor="middle" fill="#000"><text x="4" y="62">${d[0]}</text><text x="${9 + 3 + 21}" y="62">${code.slice(1, 7)}</text><text x="${9 + 50 + 21}" y="62">${code.slice(7)}</text></g></svg>`;
}
function qrSVG(text){
  if (typeof qrcode !== 'function') return '<div style="padding:20px;font-weight:800">QRを作れませんでした</div>';
  const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({cellSize:6, margin:2, scalable:true});
}
