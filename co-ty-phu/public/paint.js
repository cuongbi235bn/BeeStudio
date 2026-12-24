// Tranh in trên mặt bàn. Đơn vị vẽ trùng toạ độ x, z của bàn 3D, gốc ở giữa bàn.
import { BOARD, squareName } from './board.js';

export const TEAM = ['#e2402f', '#2f7fe0', '#f6a51a', '#2c9f58'];
export const GROUP = ['#9c5a33', '#55bde6', '#ea5c9f', '#f28a22', '#dc3b34', '#f6c51d', '#2f9f59', '#4b55c9'];
export const INK = '#3a1a22', GOLD = '#ffc63a', PAPER = '#fff8e6';
const TAU = Math.PI * 2;

/* Vị trí ô: ô 0 ở góc dưới bên phải, đi theo chiều kim đồng hồ */
export const W = 1.9, L = 2.9, HALF = L + 4.5 * W, BAND = 0.62;
const side = i => Math.floor(i / 10);
export const INWARD = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function center(i) {
  const k = i % 10, a = k ? HALF - L - W * (k - 0.5) : HALF - L / 2, b = HALF - L / 2;
  return [[a, b], [-b, a], [-a, -b], [b, -a]][side(i)];
}
export const size = i => (i % 10 === 0 ? [L, L] : side(i) % 2 ? [L, W] : [W, L]);
export function squareAt(x, z) {
  return BOARD.findIndex((_, i) => {
    const [cx, cz] = center(i), [w, d] = size(i);
    return Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2;
  });
}
// Phần còn lại của ô sau khi trừ dải màu, là chỗ viết tên và giá.
function textArea(i) {
  const [cx, cz] = center(i), [w, d] = size(i), [ix, iz] = INWARD[side(i)];
  const b = BOARD[i].type === 'city' ? BAND : 0;
  return { x: cx - ix * b / 2, z: cz - iz * b / 2, w: w - Math.abs(ix) * b, d: d - Math.abs(iz) * b };
}
// Giá và huy hiệu chủ đất: ô dọc thì ở mép dưới, ô ngang thì ở mép ngoài.
const flatTile = i => i % 10 > 0 && side(i) % 2 === 1;
export function pricePoint(i) {
  const a = textArea(i), [cx] = center(i);
  return flatTile(i) ? [cx - INWARD[side(i)][0] * (L / 2 - 0.52), a.z] : [a.x, a.z + a.d / 2 - 0.44];
}
export function bandPoint(i) {
  const [cx, cz] = center(i), [ix, iz] = INWARD[side(i)], r = L / 2 - BAND / 2;
  return [cx + ix * r, cz + iz * r];
}

/* Nét cơ bản */
function path(c, d, fill, stroke = 0, color = INK) {
  const p = new Path2D(d);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = color; c.lineWidth = stroke; c.stroke(p); }
}
function dot(c, x, y, r, fill, stroke = 0, color = INK) {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = color; c.lineWidth = stroke; c.stroke(); }
}
function at(c, x, y, s, draw) { c.save(); c.translate(x, y); c.scale(s, s); draw(); c.restore(); }
function around(c, n, draw) { c.save(); for (let i = 0; i < n; i++) { draw(i); c.rotate(TAU / n); } c.restore(); }
// Chữ vẽ ở cỡ lớn rồi thu lại, vì trình duyệt dàn chữ dưới 1 px không chuẩn.
function text(c, str, x, y, s, color, maxW = 9) {
  at(c, x, y, 0.01, () => {
    c.font = `800 ${s * 108}px Phudu, system-ui, sans-serif`;
    const k = Math.min(1, maxW * 100 / c.measureText(str).width);
    c.scale(k, k);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = color; c.fillText(str, 0, s * 37);
  });
}

/* Biểu tượng trên lưới 24 x 24 */
const ICON = {
  dien: c => path(c, 'M13.500 1.500 4 14h6.500L9 22.500 20 9.500h-6.500z', '#ffc21f', 1.6),
  nuoc: c => { path(c, 'M12 2c4.700 5 7.500 8.300 7.500 12a7.500 7.500 0 0 1-15 0C4.500 10.300 7.300 7 12 2z', '#37b3ec', 1.6); path(c, 'M8.500 14.500a3.600 3.600 0 0 0 3 3.600', null, 1.6, '#fff'); },
  tax: c => { path(c, 'M5 2v20l2.300-1.800L9.700 22 12 20.200l2.300 1.800 2.400-1.800L19 22V2z', '#fff', 1.6); path(c, 'M8.500 7h7M8.500 11h7M8.500 15h4', null, 1.6, '#c98a4b'); },
  khiVan: c => { path(c, 'M6.500 2h11a1.500 1.500 0 0 1 1.500 1.500v17a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 20.500v-17A1.500 1.500 0 0 1 6.500 2z', '#e2352c', 1.6); path(c, 'M5 6c4 4.500 10 4.500 14 0', null, 1.4, '#ffd15a'); dot(c, 12, 13.500, 3, '#ffd15a', 1.2); path(c, 'M11 12.500h2v2h-2z', '#e2352c'); },
  dao: c => { path(c, 'M2 18c4-4 16-4 20 0z', '#ffdf9b', 1.4); path(c, 'M11.500 16c.300-4 1-6 2.500-8', null, 2.6); path(c, 'M11.500 16c.300-4 1-6 2.500-8', null, 1.2, '#b87838'); path(c, 'M14 8c-4-3.500-7-2-8 .800C9 7.500 11.500 7.500 14 8c-1.500-4 .500-6 3.500-6 0 2.500-1.500 4.500-3.500 6 4-2 7 0 7.500 3-2.500-2-5-3-7.500-3z', '#3fae5c', 1.2); path(c, 'M1 20.500c2-1.500 3.500-1.500 5.500 0s3.500 1.500 5.500 0 3.500-1.500 5.500 0 3.500 1.500 5.500 0', null, 1.6, '#2aa5c4'); },
  haiDang: c => { path(c, 'M2 19c3-4 17-4 20 0z', '#7cc26a', 1.4); path(c, 'M9 17 10 7h4l1 10z', '#fff', 1.4); path(c, 'M9.500 13h5M9.800 10h4.400', null, 1.8, '#e2402f'); path(c, 'M9.300 7h5.400L12 3z', '#e2402f', 1.4); path(c, 'M1 21.500c2-1.300 3.500-1.300 5.500 0s3.500 1.300 5.500 0 3.500-1.300 5.500 0 3.500 1.300 5.500 0', null, 1.6, '#2aa5c4'); },
  hang: c => { path(c, 'M2 20C2 9 6 3 12 3s10 6 10 17z', '#8fa88f', 1.5); path(c, 'M6.500 20c0-7 2-10 5.500-10s5.500 3 5.500 10z', '#33424d', 1.4); path(c, 'M9 10.800v3M12 10v4M15 10.800v3', null, 1.4, '#8fa88f'); path(c, 'M6.500 20c3-2 8-2 11 0z', '#37b3ec', 1.2); },
  nui: c => { path(c, 'M1 20 9 6l4 6 3-4 7 12z', '#5b9e8c', 1.5); path(c, 'M9 6l-2.700 4.700 2.200 1.300 1.500-1.500 1.500.500z', '#fff', 1.1); path(c, 'M9 6V1.500l4 1.500-4 1.500', '#e2402f', 1.2); },
  vong: c => { path(c, 'M3 4v17M21 4v17', null, 2.4); path(c, 'M3 8c4 9 14 9 18 0-2 12-16 12-18 0z', '#f28a22', 1.4); },
  coi: c => { path(c, 'M3 9h12v3a6 6 0 1 1-10.500 4z', '#ffc63a', 1.6); path(c, 'M15 9h6v3h-6z', '#ffc63a', 1.6); dot(c, 10, 14.500, 2, INK); },
};
const icon = (c, name, x, z, s) => at(c, x - s / 2, z - s / 2, s / 24, () => ICON[name](c));

/* Hoa văn từng miền trên dải màu: thổ cẩm, sóng biển, khăn rằn */
function pattern(c, region, w, h) {
  const light = 'rgba(255,255,255,.62)', dark = 'rgba(40,10,20,.2)';
  if (region === 'bac') {
    for (let x = -w / 2; x < w / 2; x += 0.38) {
      path(c, `M${x} 0l.19-.17.19.17-.19.17z`, light);
      path(c, `M${x - 0.19} ${-h / 2}h.38l-.19.14zM${x - 0.19} ${h / 2}h.38l-.19-.14z`, dark);
    }
  } else if (region === 'trung') {
    c.lineCap = 'round';
    for (const y of [-0.12, 0.13]) for (let x = -w / 2; x < w / 2; x += 0.4) path(c, `M${x} ${y + 0.07}q.1-.17.2 0t.2 0`, null, 0.065, light);
  } else {
    c.fillStyle = dark;
    for (let x = -w / 2, i = 0; x < w / 2; x += 0.155, i++) for (let y = -h / 2, j = 0; y < h / 2; y += 0.155, j++) if ((i + j) % 2) c.fillRect(x, y, 0.155, 0.155);
    c.fillStyle = light;
    c.fillRect(-w / 2, -0.035, w, 0.07);
  }
}

const SPOT_ICON = { 5: 'dao', 15: 'haiDang', 25: 'hang', 35: 'nui' };
const CORNER = { 0: ['#e2402f', '#fff3cf'], 10: ['#cfc4d6', INK], 20: ['#ffd257', INK], 30: ['#8fdccb', INK] };

function paintTile(c, i, settings) {
  const s = BOARD[i], [cx, cz] = center(i), [w, d] = size(i), a = textArea(i);
  const fill = CORNER[i]?.[0] ?? { spot: '#d5f1ee', util: '#eee9fb', card: s.deck === 'coHoi' ? '#ffe0a8' : '#ffd5cf', tax: '#ece3d4' }[s.type] ?? PAPER;
  c.fillStyle = fill;
  c.fillRect(cx - w / 2, cz - d / 2, w, d);
  if (s.type === 'city') {
    const [bx, bz] = bandPoint(i);
    c.save();
    c.translate(bx, bz); c.rotate(side(i) * Math.PI / 2);
    c.beginPath(); c.rect(-W / 2, -BAND / 2, W, BAND); c.clip();
    c.fillStyle = GROUP[s.group]; c.fillRect(-W, -BAND, W * 2, BAND * 2);
    pattern(c, s.region, W, BAND);
    c.fillStyle = INK; c.fillRect(-W, BAND / 2 - 0.045, W * 2, 0.09);
    c.restore();
  }
  const name = squareName(i, settings), words = name.split(' ');
  if (i % 10 === 0) {
    const [, color] = CORNER[i], pic = { 20: settings.festival ? null : 'vong', 30: settings.festival ? null : 'coi' }[i];
    if (pic) icon(c, pic, cx, cz - 0.42, 1.25);
    if (i === 0) { // mũi tên Xuất phát chỉ hướng đi
      path(c, `M${cx + 0.95} ${cz - 0.24}h-1.15v-.34l-.8.58.8.58v-.34h1.15z`, GOLD, 0.09);
      text(c, 'Nhận 200', cx, cz + 1.06, 0.4, GOLD);
    }
    text(c, name, cx, cz + (i ? 1.02 : 0.64), 0.52, color, w - 0.3);
    return;
  }
  // Ô dọc xếp tên hai dòng, ô ngang đủ chỗ thì để một dòng.
  const lines = words.length < 2 || s.type === 'card' || s.type === 'util' ? [name] : [words[0], words.slice(1).join(' ')];
  const pic = s.type === 'spot' ? SPOT_ICON[i] : s.type === 'util' ? (i === 12 ? 'dien' : 'nuoc') : s.type === 'tax' ? 'tax' : s.deck === 'khiVan' ? 'khiVan' : null;
  if (s.type === 'city') {
    const flat = flatTile(i), x = flat ? a.x + INWARD[side(i)][0] * 0.46 : a.x, y = a.z - (flat ? 0 : 0.36);
    lines.forEach((t, n) => text(c, t, x, y + (n - (lines.length - 1) / 2) * 0.5, 0.52, INK, flat ? 1.26 : a.w - 0.24));
  } else if (d > w) {
    if (pic) icon(c, pic, cx, cz - 0.74, 1.15); else text(c, '?', cx, cz - 0.6, 1.5, '#e8741d');
    lines.forEach((t, n) => text(c, t, cx, cz + (s.price ? 0.24 : 0.42) + (n - (lines.length - 1) / 2) * 0.42, 0.44, INK, w - 0.2));
  } else {
    const dir = INWARD[side(i)][0], [px] = pricePoint(i), cost = s.price ?? s.amount;
    if (pic) icon(c, pic, px + dir * 0.06, cz, 1.1); else text(c, '?', px + dir * 0.06, cz, 1.4, '#e8741d');
    const two = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [name], y = cz - (cost ? 0.24 : 0);
    two.forEach((t, n) => text(c, t, cx + dir * 0.5, y + (n - (two.length - 1) / 2) * 0.44, 0.45, INK, 1.65));
    if (cost) text(c, cost, cx + dir * 0.5, cz + 0.62, 0.38, '#a8502b');
    return;
  }
  const cost = s.price ?? s.amount;
  if (cost) { const [px, pz] = pricePoint(i); text(c, cost, px, pz + (flatTile(i) ? 0 : 0.1), flatTile(i) ? 0.37 : 0.42, '#a8502b'); }
}

/* Sa bàn giữa: ruộng bậc thang ở trên, sông chảy hình chữ S, đồng bằng ở dưới */
export const RIVER = [[-0.8, -8.8], [0.4, -6.1], [3.5, -4], [4.7, -0.7], [3.4, 2.7], [-0.6, 4.7], [-1.7, 6.6], [0.6, 8.8]];
function river(c, grow, color) {
  // vẽ từng đoạn ngắn để lòng sông rộng dần về phía Nam
  const n = 90, p = t => {
    const f = t * (RIVER.length - 1), i = Math.min(RIVER.length - 2, Math.floor(f)), u = f - i;
    const q = k => RIVER[Math.max(0, Math.min(RIVER.length - 1, i + k))];
    return [0, 1].map(j => 0.5 * (2 * q(0)[j] + (q(1)[j] - q(-1)[j]) * u + (2 * q(-1)[j] - 5 * q(0)[j] + 4 * q(1)[j] - q(2)[j]) * u * u + (3 * q(0)[j] - q(-1)[j] - 3 * q(1)[j] + q(2)[j]) * u ** 3));
  };
  c.lineCap = 'round'; c.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    c.beginPath(); c.moveTo(...p(i / n)); c.lineTo(...p((i + 1) / n));
    c.lineWidth = 0.9 + 2.3 * (i / n) ** 1.7 + grow; c.stroke();
  }
}
function seeded(seed) { return () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296; }

function paintGround(c) {
  const r = HALF - L, rnd = seeded(7);
  c.save();
  c.beginPath(); c.rect(-r, -r, 2 * r, 2 * r); c.clip();
  const g = c.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#7fc08a'); g.addColorStop(0.45, '#a4d374'); g.addColorStop(1, '#bfdc6a');
  c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r);
  // đường mức ruộng bậc thang
  for (let i = 0; i < 6; i++) {
    c.beginPath(); c.ellipse(-6.3, -2.9, 3.4 - i * 0.42, 2 - i * 0.26, -0.15, 0, TAU);
    c.fillStyle = i % 2 ? '#d6dc6b' : '#9ccc62'; c.fill();
  }
  // thửa ruộng miền Tây
  for (const [x, z, w, h, a] of [[-6.2, 6.6, 3, 1.5, 0.1], [5.6, 6.9, 3, 1.7, -0.12], [6.6, 3.6, 2, 1.7, 0.05]]) {
    c.save(); c.translate(x, z); c.rotate(a);
    c.fillStyle = '#e4d865'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 0.15); c.fill();
    c.strokeStyle = '#b8b444'; c.lineWidth = 0.06; c.setLineDash([0.16, 0.12]);
    for (let y = -h / 2 + 0.2; y < h / 2; y += 0.24) { c.beginPath(); c.moveTo(-w / 2 + 0.15, y); c.lineTo(w / 2 - 0.15, y); c.stroke(); }
    c.setLineDash([]); c.restore();
  }
  // đường làng
  c.strokeStyle = '#f2dca0'; c.lineWidth = 0.55; c.lineCap = 'round';
  c.stroke(new Path2D('M-8.500 1.700C-6 1.400-5 .800-3 .900M8.500-.900H3M-4.600 5.200C-3.600 3.600-2.600 2.800-1.700 2.200'));
  river(c, 0.7, '#f0dc9c'); river(c, 0.22, '#e9fbf6'); river(c, 0, '#46bfd2');
  c.lineWidth = 0.055; c.strokeStyle = '#c9f3f2';
  for (const [x, z] of [[0.1, -6.7], [2.4, -4.7], [4.6, -2.2], [4.3, 1], [2.5, 3.4], [0.3, 4.6], [-1.3, 5.4], [-1.2, 7.3], [0.6, 7.2], [0.2, 8.1]]) c.stroke(new Path2D(`M${x - 0.35} ${z}q.18-.12.35 0t.35 0`));
  // cỏ và hoa
  for (let i = 0; i < 260; i++) {
    const x = (rnd() - 0.5) * 2 * r, z = (rnd() - 0.5) * 2 * r;
    if (Math.hypot(x, z) < 3 || RIVER.some(([a, b]) => Math.hypot(a - x, b - z) < 2.1)) continue;
    if (i % 5) path(c, `M${x} ${z}l-.07-.16M${x} ${z}l.07-.17`, null, 0.045, '#5f9f51');
    else dot(c, x, z, 0.065, ['#fff', '#ffd15a', '#ff9db4'][i % 3]);
  }
  const shade = c.createLinearGradient(0, -r, 0, -r + 0.7);
  shade.addColorStop(0, 'rgba(40,20,20,.35)'); shade.addColorStop(1, 'rgba(40,20,20,0)');
  c.fillStyle = shade; c.fillRect(-r, -r, 2 * r, 0.7);
  c.restore();
}

export function paintBoard(canvas, settings) {
  const c = canvas.getContext('2d'), k = canvas.width / (2 * HALF);
  c.setTransform(k, 0, 0, k, canvas.width / 2, canvas.width / 2);
  c.lineJoin = 'round';
  paintGround(c);
  BOARD.forEach((_, i) => paintTile(c, i, settings));
}

/* Mặt trống đồng làm khay đổ xúc xắc */
export function paintDrum(c, w) {
  c.translate(w / 2, w / 2); c.scale(w / 2, w / 2);
  const dark = '#8a4a1c', gold = '#f3bf55';
  dot(c, 0, 0, 1, '#b8691f'); dot(c, 0, 0, 0.97, gold);
  around(c, 48, () => path(c, 'M-.055-.955h.11l-.055.09z', dark));
  dot(c, 0, 0, 0.845, null, 0.012, dark);
  around(c, 36, () => { dot(c, 0, -0.79, 0.034, null, 0.012, dark); dot(c, 0, -0.79, 0.01, dark); });
  dot(c, 0, 0, 0.735, null, 0.012, dark);
  dot(c, 0, 0, 0.72, '#e2a53c');
  // chim lạc bay vòng quanh
  around(c, 9, () => path(c, 'M-.2-.6c.08-.02.12-.01.16.02l.05-.11c.03.05.04.09.03.13l.1.01-.09.03c-.02.05-.06.08-.12.09.01-.04.02-.06.01-.09-.05-.03-.09-.05-.14-.08z', dark));
  dot(c, 0, 0, 0.44, gold, 0.014, dark);
  around(c, 28, () => path(c, 'M0-.425v.05', null, 0.012, dark));
  dot(c, 0, 0, 0.36, '#e2a53c', 0.012, dark);
  around(c, 14, () => path(c, 'M-.05-.09 0-.34l.05.25z', '#fff0bd', 0.01, dark));
  dot(c, 0, 0, 0.11, '#fff0bd', 0.01, dark);
}

const PIPS = { 1: [[0.5, 0.5]], 2: [[0.27, 0.27], [0.73, 0.73]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]], 5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]], 6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]] };
export function paintDie(c, w, n, { face, pip, one }) {
  c.fillStyle = face; c.fillRect(0, 0, w, w);
  for (const [x, y] of PIPS[n]) dot(c, x * w, y * w, w * (n === 1 ? 0.17 : 0.1), n === 1 || n === 4 ? one : pip);
}
