import {
  BOARD, REGIONS, SETTINGS, PRESETS, JAIL_FEE, MAX_PLAYERS,
  squareName, owned, rent, cityRent, worth, hasHouses, buildError, groupOf,
} from './board.js';
import * as World from './world.js';
import { TEAM, GROUP } from './paint.js';
import { portrait } from './studio.js';
import { itemOf, MIN_ROUNDS } from './shop.js';
import * as Profile from './profile.js';
import { $, h, button, money, toast, icon, memo, sure, stage, tem, tems, tile, medal, facts, lettering, cutLine, rich, countTo, replay, flash, star, banner, cutin, flyCoins } from './ui.js';
import { sfx, unlock, isMuted, setMuted, isMusic, setMusic } from './sound.js';
import { settled, lift } from './intro.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

const face = p => h('span', { class: 'face' }, h('img', { src: portrait(p.look, p.token), alt: '' }));
const who = (p, text = p.name) => h('span', { class: 'who', style: team(p.token) }, face(p), h('strong', {}, text));
const team = token => `--c:${TEAM[token]}`;
const LIGHT = [1, 2, 3, 5]; // nhóm màu sáng, chữ trên nền này phải là màu mực
const tint = i => (BOARD[i].type === 'city' ? `--g:${GROUP[BOARD[i].group]};--t:${LIGHT.includes(BOARD[i].group) ? '#3a1a22' : '#fff8e6'}` : '--g:#bfe9e4');

$('logo').append(lettering('Cờ', 'nho'), lettering('Tỷ Phú'), h('small', {}, lettering('Ba miền')));

/* Bàn 3D và âm thanh */
const ready = settled.then(() => World.initWorld($('world'), i => openCell(i))).catch(e => {
  console.error(e);
  $('load').querySelector('p').textContent = 'Trình duyệt này không mở được đồ họa 3D. Thử Chrome, Edge hoặc Safari bản mới nhé';
  $('load').classList.add('fail');
  return new Promise(() => {}); // không có bàn cờ thì dừng ở đây
});
function look() {
  const { w, h } = stage();
  if (document.body.dataset.screen !== 'game') return World.setView('home', w / h < 0.8 ? { l: 6, r: 6, t: h * 0.27, b: h * 0.4 } : { l: w * 0.4, r: 34, t: 30, b: 10 });
  const p = $('players'), a = $('side'), low = h <= 560, gap = low ? 3 : 12, left = p.offsetLeft + p.offsetWidth + gap;
  World.setView('game', p.offsetWidth > w / 2 ? { l: 4, r: 4, t: p.offsetTop + p.offsetHeight + 4, b: Math.max(w < 560 ? 276 : 192, Math.min(h - a.offsetTop + 6, h / 2)) } // chừa sẵn chỗ cho bảng thao tác, bảng dài hơn thì bàn lùi lại
    : { l: left, r: state?.game?.phase === 'over' ? left : w - a.offsetLeft + gap, t: gap, b: gap }); // hết ván bảng kết quả ra giữa, bàn cũng ra giữa
}
function screen(name) { document.body.dataset.screen = name; look(); lift(); }
ready.then(() => addEventListener('resize', look));
for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock, { once: true }); // trình duyệt chỉ cho phát tiếng sau khi người chơi bấm
document.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('#roll')) sfx('click'); });
function drawSound() {
  $('sound').querySelector('use').setAttribute('href', isMuted() ? '#i-tat' : '#i-loa');
  $('sound').classList.toggle('off', isMuted()); $('sound').setAttribute('aria-pressed', String(!isMuted()));
  $('music').classList.toggle('off', !isMusic() || isMuted()); $('music').setAttribute('aria-pressed', String(isMusic()));
}
$('sound').onclick = () => { setMuted(!isMuted()); drawSound(); };
$('music').onclick = () => { setMusic(!isMusic()); drawSound(); };
drawSound();

/* Kết nối */
const socket = io({ auth: done => done({ token: memo.get('ctp-ma') }) });
let seat = null, state = null, skew = 0;

const ask = (event, data = {}) => new Promise(done => socket.emit(event, data, done));
async function send(event, data) {
  const r = await ask(event, data);
  if (r.error) toast(r.error);
  return r;
}
let busy = false, focused = null;
function lock() { // khóa bảng thao tác trong lúc chờ, để bấm hai lần liền chỉ tính một
  if ($('act').contains(document.activeElement)) focused = document.activeElement.id;
  $('act').inert = true;
}
function unlockAct() {
  $('act').inert = busy;
  if (busy || !focused) return;
  if (document.activeElement === document.body) ($(focused) ?? $('act')).focus({ preventScroll: true });
  focused = null;
}
async function play(type, data) {
  lock();
  const r = await send('act', { type, data });
  if (r.error) unlockAct(); // làm được thì trạng thái mới sẽ mở khóa
  return r;
}
Profile.setup({ send, team: () => state?.players.find(p => p.id === seat?.id)?.token ?? 0 });
socket.on('me', async ({ user, token }) => {
  if (token) memo.set('ctp-ma', token);
  await ready;
  const changed = JSON.stringify(Profile.me?.gear) !== JSON.stringify(user.gear);
  Profile.update(user);
  if (changed) World.setHero(user.gear);
  if (user.name && document.activeElement !== $('name')) $('name').value = user.name;
});
socket.on('connect_error', e => { if (!socket.active) { toast(e.message); setTimeout(() => socket.connect(), 5000); } });

const saved = () => { try { return JSON.parse(memo.get('ctp')) ?? {}; } catch { return {}; } };
const save = data => memo.set('ctp', JSON.stringify(data));

// Link mời có dạng #phong-ABCDE. Artifact chỉ chuyển được phần sau dấu # nên không dùng ?phong=
const invited = () => /^#phong-([a-z]{5})$/i.exec(location.hash)?.[1].toUpperCase();
const inviteLink = () => `${window.GAME_URL ?? location.origin + location.pathname}#phong-${seat.code}`;
function showInvite() {
  $('homeForm').classList.toggle('invited', !!invited());
  if (invited()) $('code').value = invited();
}
addEventListener('hashchange', () => { if (!seat) showInvite(); });

const TITLE = document.title;
function enter({ code, id, secret }) {
  seat = { code, id, secret };
  $('toast').classList.remove('on');
  save({ name: $('name').value || saved().name, ...seat });
  location.hash = `phong-${code}`;
}
async function goHome() {
  await ready;
  seat = state = null;
  World.clear();
  document.title = TITLE;
  $('meta').replaceChildren();
  screen('home');
  showInvite();
  $('cell').close();
  $('tradeBox').close();
}

let first = true;
socket.on('connect', async () => {
  const { name } = saved(), { code, secret } = seat ?? saved(), back = first || seat; // bị cửa sổ khác thay chỗ thì không giành lại
  first = false;
  const link = invited();
  $('name').value ||= name ?? '';
  if (back && secret && (!link || link === code)) {
    const r = await ask('join', { code, secret, name: seat ? name : undefined }); // mất chỗ mà phòng còn thì vào lại như người mới
    if (r.ok) return enter(r);
    save({ name });
    if (seat) { toast(r.error); location.hash = ''; $('code').value = ''; }
  }
  goHome();
});
socket.on('disconnect', () => { if (seat) toast('Mất kết nối, đang vào lại', 1e9); });
socket.on('replaced', async () => { await goHome(); toast('Bạn đã mở ván này ở cửa sổ khác'); });

// Enter luôn kích hoạt nút đầu tiên; nếu đã có mã phòng thì ý người chơi là vào phòng đó.
$('homeForm').onkeydown = e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || !$('code').value) return;
  e.preventDefault();
  $('homeForm').requestSubmit($('join'));
};
$('homeForm').onsubmit = async e => {
  e.preventDefault();
  const { value } = e.submitter, code = $('code').value.trim();
  if (value === 'join' && !code) { $('code').focus(); return toast('Nhập mã phòng bạn bè gửi'); }
  $('homeForm').inert = true;
  const r = await send(value === 'join' ? 'join' : 'create', { name: $('name').value, code, bots: value === 'solo' });
  $('homeForm').inert = false;
  if (r.ok) enter(r);
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(inviteLink()); toast('Đã chép link, gửi cho bạn bè nhé'); }
  catch { sure('Chép link này gửi cho bạn bè', null, inviteLink()); }
};
$('leave').onclick = async () => {
  const over = state?.game?.phase === 'over' || state?.game?.players.find(p => p.id === seat.id)?.dead;
  if (!over && !await sure('Rời ván là bỏ hết tài sản và không vào lại được.', 'Rời ván')) return;
  if ((await send('leave')).ok) leave();
};
function leave() { save({ name: saved().name }); location.hash = ''; $('code').value = ''; goHome(); }

/* Nhận trạng thái: diễn nước đi trước, rồi mới vẽ lại */
let queue = Promise.resolve(), latest;
socket.on('state', s => {
  skew = Date.now() - s.now;
  latest = s;
  queue = queue.then(() => show(s)).catch(console.error);
});

let seen = null; // tiền, lượt và thẻ đã diễn, để biết trạng thái mới khác gì

async function show(s) {
  await ready;
  if (!seat || s.code !== seat.code) return;
  const fresh = !state?.game;
  if (!s.game) { state = s; seen = null; renderLobby(); return; }
  if (fresh) { plates.clear(); buildBoard(s.game); World.seat(s.game.players, s.game.settings); World.setDice(s.game.dice); }
  busy = true; lock();
  await animate(s.game, fresh || !seen || s !== latest || document.hidden).catch(console.error);
  busy = false;
  if (seat?.code !== s.code) return; // đã rời phòng trong lúc diễn
  state = s;
  renderGame();
  unlockAct();
  if (fresh) screen('game'); else look();
  if (fresh && s.game.round === 1 && s.game.rolls === 0) { sfx('banner'); banner('Khởi hành!'); }
  else if (turned) { turned = false; sfx('banner'); banner('Tới lượt bạn', portrait(view().me.look, view().me.token)); }
}
let turned = false; // vừa chuyển sang lượt mình
const remember = g => ({ rolls: g.rolls, turn: g.players[g.turn].id, over: g.phase === 'over',
  cash: new Map(g.players.map(p => [p.id, p.cash])), dead: new Set(g.players.filter(p => p.dead).map(p => p.id)), props: g.props });

async function perform(g) {
  const { cash } = seen;
  if (g.rolls !== seen.rolls) await World.rollDice(seen.turn, g.dice);
  for (const { card, id, to, walk } of g.moves) {
    if (card) { await drawCard(card); continue; }
    const from = World.whereIs(id);
    if (walk) await World.walk(id, to); else await World.fly(id, to, to === 10 && g.players.find(p => p.id === id).jail > 0);
    if (walk && to < from) { World.pop('+200', id, 'plus'); sfx('item'); cash.set(id, cash.get(id) + 200); }
  }
  await pay(g, cash);
  for (const p of g.players) if (p.dead && !seen.dead.has(p.id)) await World.bust(p.id);
}
async function animate(g, skip) {
  if (skip) World.setDice(g.dice);
  else await perform(g).catch(console.error); // hoạt ảnh lỗi thì vẫn phải đặt quân và đất đúng chỗ, không được kẹt ván
  if (!seat) return;
  World.putTokens(g.players);
  World.setLand(g, skip);
  if (!skip) deals(g);
  World.active(g.phase === 'over' ? null : g.players[g.turn].id);
  if (g.phase === 'over' && !seen?.over) {
    World.mood(g.winner.id, 'happy');
    if (!skip) { sfx('win'); World.confettiRain(); }
  } else if (!skip && g.players[g.turn].id === seat.id && seen.turn !== seat.id) turned = true;
  seen = remember(g);
}
async function pay(g, cash) {
  const diff = g.players.map(p => [p.id, p.cash - cash.get(p.id)]).filter(([, n]) => n);
  if (!diff.length) return;
  const out = diff.filter(([, n]) => n < 0), into = diff.filter(([, n]) => n > 0);
  const bought = Object.entries(g.props).some(([i, q]) => q.owner !== seen.props[i].owner || q.houses > seen.props[i].houses);
  const tell = list => list.forEach(([id, n]) => {
    World.pop(`${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('vi-VN')}`, id, n > 0 ? 'plus' : 'minus');
    const el = plates.get(id)?.querySelector('.cash');
    if (!el) return;
    const cashNow = cash.get(id) + n, count = Math.min(9, 3 + Math.floor(n / 60));
    if (n > 0) { flyCoins(World.screenOf(id), el, count); for (let i = 0; i < Math.min(5, count); i++) setTimeout(sfx, 560 + i * 70, 'coin', i); }
    countTo(el, cashNow, 600, n > 0 ? 520 : 0);
    setTimeout(() => { const li = el.closest('li'); if (li) replay(li, n > 0 ? 'gain' : 'lose'); }, n > 0 ? 560 : 0);
  });
  const [a, b] = [out[0], into[0]].map(x => x && g.players.find(p => p.id === x[0]));
  if (out.length === 1 && into.length === 1 && -out[0][1] >= (a.id === seat.id || b.id === seat.id ? 60 : 200)) { // tiền thuê lớn thì chen khung truyện
    cutin(`Trả ${(-out[0][1]).toLocaleString('vi-VN')}!`, [portrait(a.look, a.token), portrait(b.look, b.token)], TEAM[b.token]);
  }
  tell(out); // người nhận chỉ hiện số khi tiền bay tới nơi
  if (into.length && out.length) await Promise.all(out.flatMap(([a]) => into.map(([b]) => World.coins(a, b))));
  else await Promise.all(diff.map(([id, n]) => (n > 0 ? World.coins(null, id) : World.coins(id, null, !bought))));
  tell(into);
}
// Vừa mua được đất: sổ đỏ của mình bay ra, đóng dấu. Vừa đủ bộ màu thì cả bộ sáng lên
function deals(g) {
  const fresh = Object.keys(g.props).map(Number).filter(i => g.props[i].owner && g.props[i].owner !== seen.props[i].owner);
  for (const group of new Set(fresh.map(i => BOARD[i].group))) {
    const list = groupOf(fresh.find(i => BOARD[i].group === group)), { owner } = g.props[list[0]];
    if (!list.every(i => g.props[i].owner === owner)) continue;
    const p = g.players.find(x => x.id === owner);
    setTimeout(() => {
      sfx('six'); World.pop('Đủ bộ!', owner, 'big');
      list.forEach((i, n) => setTimeout(World.light, n * 130, i, TEAM[p.token], 900));
    }, 700);
  }
  const mine = fresh.filter(i => g.props[i].owner === seat.id);
  if (mine.length !== 1) return;
  const s = BOARD[mine[0]], { look, token } = g.players.find(p => p.id === seat.id);
  setTimeout(sfx, 420, 'stamp');
  flash(h('div', { class: 'sodo' }, star('mat'), lettering('Sổ đỏ'), h('div', { class: s.region ?? '', style: tint(mine[0]) }, h('h2', {}, s.name), h('small', {}, REGIONS[s.region] ?? 'Tiện ích')),
    h('p', {}, 'Giá ', h('b', {}, money(s.price))), h('span', { class: 'dau', style: team(token) }, h('img', { src: portrait(look, token), alt: '' }), 'Chủ mới')), 1900);
}
async function drawCard({ deck, text }) {
  const el = h('div', { class: 'the', style: `--k:${deck === 'coHoi' ? '#f08a22' : '#d93226'}` }, h('div', { class: 'lung' }, star('mat')), h('div', { class: 'ruot' }, star('mat'), icon(deck === 'coHoi' ? 'v-hoi' : 'v-lixi'), lettering(deck === 'coHoi' ? 'Cơ hội' : 'Khí vận'), h('p', {}, rich(text))));
  $('cardPop').replaceChildren(el);
  sfx('box', 1);
  setTimeout(() => el.remove(), 2500);
  await sleep(1700);
}

/* 40 ô ẩn dưới bàn 3D, để dùng được bằng bàn phím và trình đọc màn hình */
const cells = [];
function buildBoard(g) {
  cells.length = 0;
  cells.push(...BOARD.map((_, i) => h('button', { type: 'button', onclick: () => openCell(i), onfocus: () => World.setHover(i), onblur: () => World.setHover(-1) }, squareName(i, g.settings))));
  $('cells').replaceChildren(...cells);
}

/* Phòng chờ */
function renderLobby() {
  $('meta').replaceChildren();
  document.title = TITLE;
  World.clear();
  screen('lobby');
  $('cell').close();
  $('tradeBox').close();
  if (Profile.me) Profile.update(Profile.me); // màu áo đổi theo chỗ ngồi
  const { players, host, settings, code } = state, isHost = host === seat.id;
  $('lobbyCode').replaceChildren(...[...code].map(c => h('b', {}, c)));
  $('lobbyCount').textContent = `${players.length}/${MAX_PLAYERS}`;
  $('lobbyPlayers').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, t) => {
    const p = players.find(x => x.token === t), scene = (look, alt, ...more) => h('div', { class: 'scene' }, h('img', { src: portrait(look, t), alt }), more);
    if (!p) return h('li', { class: 'empty', style: team(t) }, scene({ figure: ['trau', 'voi', 'vit', 'rua'][t], hat: 'goc', back: 'khong' }, ''), h('strong', {}, 'Còn trống'),
      h('div', { class: 'under' }, tems(tem('cat', 'Chờ người vào')), isHost && button(`bot-${t}`, [icon('v-them'), 'Thêm máy'], () => send('bot'))));
    const mine = p.id === seat.id, owner = p.id === host;
    return h('li', { class: [mine && 'mine', !p.online && 'off'].filter(Boolean).join(' '), style: team(t) },
      scene(p.look, itemOf(p.look.figure).name, !p.bot && medal(p.level), p.title && !p.bot && h('em', {}, icon('v-sao'), p.title)),
      h('strong', {}, p.name),
      h('div', { class: 'under' }, tems(owner && tem('vuong', 'Chủ phòng', 'gold'), mine && tem('nguoi', 'Bạn', 'mine'), p.bot && tem('may', 'Máy', 'blue'),
        !p.online ? tem('mat', 'Mất mạng', 'red') : !owner && !mine && !p.bot && tem('dung', 'Đã vào', 'green')),
        mine && button('dress', [icon('v-ao'), 'Thay đồ'], () => Profile.openShop(true)), p.bot && isHost && button(`bot-${t}`, [icon('v-bot'), 'Bỏ máy'], () => send('bot', { remove: p.id }))));
  }));
  const count = players.filter(p => p.online).length;
  keepFocus(() => {
    $('lobbyActions').replaceChildren(
      h('p', { class: 'note' }, count < 2 ? isHost ? [icon('v-link'), 'Mời bạn bè bằng link hoặc thêm máy vào chỗ trống'] : [icon('v-nguoi'), 'Cần ít nhất 2 người'] : isHost ? '' : [icon('v-cat'), 'Chờ chủ phòng bắt đầu']),
      button('leaveLobby', [icon('i-ra'), 'Rời phòng'], async () => { if ((await send('leave')).ok) leave(); }),
      isHost ? button('start', [icon('v-xx'), 'Bắt đầu'], () => send('start'), { class: 'primary', disabled: count < 2 }) : '');
    renderSettings(settings, isHost);
  });
}
const RULE = { build: 'nha', minutes: 'gio', rounds: 'vong', turn: 'cat', cash: 'tien', special: 'cup', festival: 'den', auction: 'bua', trade: 'doi', mortgage: 'khoa' };
function renderSettings(settings, isHost) {
  const change = patch => send('settings', { ...settings, ...patch });
  const pitch = {
    nhanh: ['set', tem('gio', `${PRESETS.nhanh.minutes} phút`), tem('vong', `${PRESETS.nhanh.rounds} vòng`)],
    coDien: ['cuon', tem('bua', 'Đấu giá'), tem('doi', 'Trao đổi'), tem('khoa', 'Cầm cố')],
  };
  const rows = Object.entries(SETTINGS).map(([key, { label, hint, opts }]) => {
    const id = `set-${key}`;
    const input = typeof opts[0][0] === 'boolean'
      ? h('input', { id, type: 'checkbox', checked: settings[key], disabled: !isHost, onchange: e => change({ [key]: e.target.checked }) })
      : h('select', { id, disabled: !isHost, onchange: e => change({ [key]: opts[e.target.selectedIndex][0] }) },
        opts.map(([value, text]) => h('option', { selected: value === settings[key] }, text)));
    return h('label', { class: 'setting', for: id }, tile(RULE[key]), h('span', {}, label, hint && h('small', {}, hint)), input);
  });
  $('settings').replaceChildren(
    h('div', { class: 'presets' }, Object.entries(PRESETS).map(([key, p]) =>
      button(`preset-${key}`, [tile(pitch[key][0]), h('span', {}, p.name), tems(...pitch[key].slice(1))], () => change(p), {
        'aria-pressed': String(Object.keys(SETTINGS).every(k => settings[k] === p[k])), disabled: !isHost,
      }))),
    h('div', { class: 'rules' }, rows));
}
function keepFocus(draw) {
  const id = document.activeElement?.id;
  draw();
  if (id) $(id)?.focus();
}

/* Ván chơi */
const view = () => {
  const g = state.game, me = g.players.find(p => p.id === seat.id), current = g.players[g.turn];
  return { g, me, current, mine: current === me && !me.dead };
};

const plates = new Map(); // thẻ của từng người giữ nguyên qua các lần vẽ, để hoạt ảnh trên thẻ không bị cắt
function plateOf(p) {
  if (!plates.has(p.id)) plates.set(p.id, h('li', { style: team(p.token) }, h('div', { class: 'pic' }, face(p), p.id === seat.id && tem('nguoi', 'Bạn', 'mine')), h('div', {}, h('strong', {}, p.name),
    h('div', { class: 'money' }, h('b', {}, h('span', { class: 'cash' }), ' tr'), h('small', { class: 'asset', title: 'Tổng tài sản' })), h('div', { class: 'extra' }, h('div', { class: 'tems' }), h('div', { class: 'pips' })))));
  return plates.get(p.id);
}
const byGroup = (a, b) => String(BOARD[a].group).localeCompare(String(BOARD[b].group)) || a - b;

function renderGame() {
  const { g, me, mine } = view();
  const left = g.endsAt && Math.max(0, Math.ceil((g.endsAt + skew - Date.now()) / 60_000));
  $('meta').replaceChildren(...[tem('vong', `Vòng ${g.round}${g.settings.rounds ? `/${g.settings.rounds}` : ''}`), g.endsAt && tem('gio', `Còn ${left} phút`)].filter(Boolean));

  cells.forEach((el, i) => {
    const q = g.props[i];
    if (!q) return;
    const owner = g.players.find(p => p.id === q.owner);
    el.setAttribute('aria-label', [BOARD[i].name, money(BOARD[i].price), owner && `của ${owner.name}`,
      q.houses && (q.houses === 5 ? 'khách sạn' : `${q.houses} nhà`), q.mort && 'đang cầm cố', g.festival === i && 'có lễ hội'].filter(Boolean).join(', '));
  });

  document.title = g.phase !== 'over' && mine ? `Tới lượt bạn · ${TITLE}` : TITLE;
  if (g.phase === 'over') $('tradeBox').close();
  World.setMarks(!mine ? [] : g.phase === 'festival' ? owned(g, me.id) : g.phase === 'roll' && me.bus && !me.jail ? BOARD.map((_, i) => i).filter(i => i !== me.pos) : []);
  const list = g.players.map(plateOf);
  if (list.some((li, i) => $('players').children[i] !== li)) $('players').replaceChildren(...list);
  g.players.forEach((p, i) => {
    const li = list[i], online = state.players.find(x => x.id === p.id)?.online, land = owned(g, p.id).sort(byGroup);
    li.classList.toggle('turn', i === g.turn && g.phase !== 'over');
    li.classList.toggle('dead', p.dead);
    countTo(li.querySelector('.cash'), p.cash);
    li.querySelector('.asset').replaceChildren(icon('v-ks'), worth(g, p).toLocaleString('vi-VN'));
    li.querySelector('.tems').replaceChildren(...(p.dead ? [tem('vo', 'Phá sản')] : [!online ? tem('mat', 'Mất mạng', 'red') : p.away && tem('may', 'Máy đi thay', 'blue'),
      p.jail && tem('tu', 'Trong tù', 'grey'), p.bus && tem('xe', 'Vé xe', 'green'), p.free && tem('giay', p.free > 1 ? `Bảo lãnh ×${p.free}` : 'Bảo lãnh')]).filter(Boolean));
    li.querySelector('.pips').replaceChildren(...land.map((k, n) => h('i', { style: tint(k), class: `${g.props[k].mort ? 'mort' : ''} ${n && BOARD[k].group !== BOARD[land[n - 1]].group ? 'gap' : ''}` })));
  });

  keepFocus(() => { renderAct(); renderMine(); renderTrades(); });
  $('log').replaceChildren(...g.log.map(t => { const [name] = cutLine(t, g.players.map(p => p.name)), p = g.players.find(x => x.name === name); return h('li', { style: p ? team(p.token) : '' }, name && h('strong', {}, name), rich(t.slice(name.length))); }));
  $('log').scrollTop = $('log').scrollHeight;
  if ($('cell').open) fillCell();
}

// Một ô đất: dải màu của bộ, trên dải là số nhà, khách sạn, ổ khóa cầm cố hoặc hình của ô
const mark = i => {
  const s = BOARD[i], { houses, mort } = state.game.props[i];
  return mort ? icon('v-khoa') : houses === 5 ? icon('v-ks') : houses ? [icon('v-nha'), houses] : s.type === 'spot' ? icon('v-nui') : s.type === 'util' && icon(s.name === 'Điện lực' ? 'v-set' : 'v-nuoc');
};
const plot = (i, ...more) => [h('i', { style: tint(i) }, mark(i)), h('span', {}, BOARD[i].name, more)];
const chip = (i, prefix, onclick, what, price) => button(`${prefix}-${i}`, [...plot(i, what && h('small', {}, what)), price && h('b', {}, price, h('span', { class: 'unit' }, ' tr'))],
  onclick, { class: `chip${price ? ' wide' : ''}${state.game.props[i].mort ? ' mort' : ''}` });
const about = (i, ...more) => tems(...more, BOARD[i].region && tem('dat', REGIONS[BOARD[i].region]), BOARD[i].type === 'spot' && tem('nui', 'Du lịch'), BOARD[i].type === 'util' && tem('set', 'Tiện ích'));
const spotRent = n => 25 * 2 ** (n - 1);
const UTIL = [['set', 'Có 1 tiện ích', '×4'], ['nuoc', 'Có cả hai', '×10']];

function renderMine() {
  const { g, me } = view();
  const list = me.dead ? [] : owned(g, me.id).sort(byGroup);
  const canTrade = g.settings.trade && !me.dead && g.phase !== 'over';
  $('mine').replaceChildren(...(list.length || canTrade ? [
    h('h2', {}, icon('v-dat'), 'Đất của bạn', h('span', { class: 'count' }, list.length)),
    list.length ? h('div', { class: 'chips' }, list.map(i => chip(i, 'mine', () => openCell(i))))
      : h('p', { class: 'note' }, 'Chưa có ô nào'),
    canTrade && button('trade', [icon('v-doi'), 'Trao đổi'], openTrade),
  ].filter(Boolean) : []));
}

// Bấm là đổ. Giữ nút thì xúc xắc lắc trên mặt trống tới khi buông tay
function rollButton() {
  let rolled = false;
  const drop = async () => { rolled = true; if ((await play('roll')).error) World.holdDice(false); };
  const lift = () => {
    World.holdDice(true); sfx('rattle');
    document.querySelector('.banner')?.remove(); // đổ nhanh thì dải "Tới lượt bạn" không che đĩa xúc xắc
    const beat = setInterval(sfx, 170, 'rattle'), end = () => {
      clearInterval(beat); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      setTimeout(() => { if (!rolled) World.holdDice(false); }, 80); // click tới sau pointerup
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };
  return button('roll', [h('span', {}, 'Đổ xúc xắc'), h('small', {}, 'Giữ để lắc')], drop, { class: 'primary', onpointerdown: lift, oncontextmenu: e => e.preventDefault() });
}
let ended = false; // bảng kết quả đã hiện, vẽ lại thì không diễn lần nữa
function renderEnd(g, me) {
  const w = g.players.find(p => p.id === g.winner.id), xu = g.rewards?.[me.id], host = state.host === seat.id;
  const total = n => { const el = h('span'); el.shown = ended ? n : 0; countTo(el, n, 900, 900); return el; };
  $('act').replaceChildren(
    h('div', { class: 'champ', style: team(w.token) }, star('mat'), h('img', { src: portrait(w.look, w.token), alt: '' })),
    h('h2', { class: 'win' }, lettering(w === me ? 'Bạn thắng!' : `${w.name} thắng!`)),
    h('p', { class: 'note' }, g.winner.reason),
    h('ol', { class: 'rank' }, [...g.players].sort((a, b) => (b === w) - (a === w) || worth(g, b) - worth(g, a)).map((p, i) =>
      h('li', { style: `${team(p.token)};--i:${i}` }, h('b', {}, i + 1), face(p), h('strong', {}, p.name), h('b', { class: 'sum' }, p.dead ? 'Phá sản' : [total(worth(g, p)), ' tr'])))),
    g.rewards ? xu ? h('p', { class: 'prize' }, icon('i-xu'), h('b', {}, h('span', { class: 'dau-tinh' }, '+'), total(xu)), 'xu') : h('p', { class: 'note' }, g.round < MIN_ROUNDS ? `Ván dưới ${MIN_ROUNDS} vòng nên không tính xu` : 'Máy đi thay bạn tới hết ván nên không có xu') : '',
    host ? h('div', { class: 'row' }, button('again', 'Chơi ván mới', () => send('lobby'), { class: 'primary' })) : h('p', { class: 'note' }, 'Chờ chủ phòng mở ván mới'));
  if (!ended) replay($('act'), 'hien');
  ended = true;
}

function renderAct() {
  const { g, me, current, mine } = view(), s = BOARD[me.pos];
  const out = [];
  const title = (text, id) => out.push(h('h2', {}, id && icon(`v-${id}`), text));
  const deed = (i, ...more) => out.push(h('div', { class: 'deed', style: tint(i) }, h('h2', {}, BOARD[i].name), about(i, ...more)));
  const note = text => out.push(h('p', { class: 'note' }, text));
  const row = (...kids) => out.push(h('div', { class: 'row' }, kids));
  if (g.phase === 'over') return renderEnd(g, me);
  ended = false;
  if (g.card) out.push(h('p', { class: 'slip' }, icon(g.card.deck === 'coHoi' ? 'v-hoi' : 'v-lixi'), h('span', {}, rich(g.card.text))));
  if (g.phase === 'auction') {
    const { pos, bid, bidder } = g.auction, w = g.players.find(p => p.id === bidder);
    deed(pos, tem('bua', 'Đấu giá', 'gold'));
    out.push(h('div', { class: 'bid' }, w ? who(w, w === me ? 'Bạn trả' : w.name) : h('span', { class: 'who' }, tile('bua'), h('strong', {}, 'Chưa ai trả')), w && h('b', {}, money(bid))));
    if (!me.dead) out.push(h('div', { class: 'row bids' }, [10, 50, 100].map(n => button(`bid${n}`, `+${n}`, () => play('bid', { amount: bid + n }), { 'aria-label': `Trả ${money(bid + n)}`, disabled: bid + n > me.cash || w === me }))));
    out.push(facts([['tien', 'Giá gốc', money(BOARD[pos].price)]]));
  } else if (!mine) {
    out.push(h('div', { class: 'whose', style: team(current.token) }, face(current), h('h2', {}, h('small', {}, 'Lượt của'), h('strong', {}, current.name))));
    out.push(tems(me.dead && tem('vo', 'Bạn đã phá sản'), tem(...{
      roll: ['xx', 'Chờ đổ xúc xắc'], buy: ['dat', `Đang xem ${BOARD[current.pos].name}`], debt: ['tien', 'Đang xoay tiền trả nợ'], festival: ['den', 'Đang chọn chỗ mở lễ hội'], end: ['nha', 'Đang xây nhà'],
    }[g.phase])));
  } else if (g.phase === 'roll' && me.jail) {
    title('Trại giam', 'tu');
    note('Đổ ra đôi thì được thả');
    out.push(h('div', { class: 'tries', role: 'img', 'aria-label': `Lần thử ${me.jail} trên 3` }, [1, 2, 3].map(n => h('span', { class: n < me.jail ? 'gone' : n === me.jail ? 'on' : '' }, icon('v-xx'), `Lần ${n}`))));
    row(rollButton(),
      button('bail', [icon('v-tien'), `Nộp ${money(JAIL_FEE)}`], () => play('bail'), { disabled: me.cash < JAIL_FEE }),
      me.free > 0 && button('free', [icon('v-giay'), 'Dùng bảo lãnh'], () => play('useFree')));
  } else if (g.phase === 'roll') {
    title(g.again ? 'Ra đôi! Đổ tiếp' : 'Tới lượt bạn', 'xx');
    if (me.bus) out.push(h('p', { class: 'slip bus' }, icon('v-xe'), h('span', {}, 'Có vé xe: bấm vào ô muốn tới hoặc cứ đổ xúc xắc')));
    row(rollButton());
    buildRow(g, me, row, out);
  } else if (g.phase === 'buy') {
    deed(me.pos);
    note(s.type === 'util' ? 'Tiền thuê nhân theo số xúc xắc' : 'Tiền thuê sẽ thu');
    out.push(facts(s.type === 'city' ? [['dat', 'Đất trống', money(cityRent(me.pos, 0))], ['nha', '1 nhà', money(cityRent(me.pos, 1))], ['ks', 'Khách sạn', money(cityRent(me.pos, 5))]]
      : s.type === 'spot' ? [1, 2, 3, 4].map(n => ['nui', `Có ${n} điểm`, money(spotRent(n))]) : UTIL));
    row(button('buy', [icon('v-tien'), `Mua ${money(s.price)}`], () => play('buy'), { class: 'primary', disabled: me.cash < s.price }),
      button('pass', g.settings.auction ? [icon('v-bua'), 'Đem đấu giá'] : 'Bỏ qua', () => play('pass')));
  } else if (g.phase === 'debt') {
    const { amount, to } = g.debt, w = g.players.find(p => p.id === to);
    title('Thiếu tiền', 'tien');
    out.push(facts([['thue', w ? `Trả ${w.name}` : 'Phải trả', money(amount)], ['tien', 'Đang có', money(me.cash)], ['vo', 'Còn thiếu', money(amount - me.cash), 'hot']]));
    out.push(h('div', { class: 'chips' }, owned(g, me.id).flatMap(i => {
      const q = g.props[i], half = n => `+${n / 2}`;
      if (q.houses) return chip(i, 'sell', () => play('sellHouse', { pos: i }), 'Bán 1 cấp', half(BOARD[i].house));
      if (q.mort || hasHouses(g, i)) return [];
      return chip(i, 'sell', () => play('dropLand', { pos: i }), g.settings.mortgage ? 'Cầm cố' : 'Bán đất', half(BOARD[i].price));
    })));
    row(button('quit', [icon('v-vo'), 'Chịu phá sản'], async () => { if (await sure('Phá sản là thua ván này.', 'Chịu phá sản')) play('quit'); }));
  } else if (g.phase === 'festival') {
    title('Mở lễ hội', 'den');
    note('Chọn một ô đất để nhân đôi tiền thuê');
    out.push(h('div', { class: 'chips' }, owned(g, me.id).map(i => chip(i, 'fest', () => play('festival', { pos: i })))));
  } else {
    title('Xây nhà', 'nha');
    buildRow(g, me, row, out);
    row(button('end', [icon('v-dung'), 'Xong lượt'], () => play('end'), { class: 'primary' }));
  }
  if (me.away && !me.dead) row(button('back', [icon('v-may'), 'Tôi quay lại chơi'], () => play('back'), { class: 'primary' }));
  out.push(h('span', { id: 'clock', role: 'timer', 'aria-label': 'Số giây còn lại' }));
  $('act').replaceChildren(...out);
  tick();
}
function buildRow(g, me, row, out) {
  const list = owned(g, me.id).filter(i => !buildError(g, me, i));
  if (list.length) out.push(h('div', { class: 'chips' }, list.map(i => chip(i, 'build', () => play('build', { pos: i }), g.props[i].houses === 4 ? 'Khách sạn' : `Xây nhà ${g.props[i].houses + 1}`, BOARD[i].house))));
}

let ticked = 0, span = {}; // span: mốc hết giờ đang đếm và số giây lúc bắt đầu, để vẽ vòng quanh đồng hồ
function tick() {
  const el = $('clock');
  if (!el || !state?.game) return;
  const s = Math.max(0, Math.ceil((state.game.deadline + skew - Date.now()) / 1000));
  el.textContent = s;
  if (span.end !== state.game.deadline) span = { end: state.game.deadline, full: s };
  el.style.setProperty('--p', s / (span.full || 1));
  el.classList.toggle('soon', s <= 5);
  if (s !== ticked && s > 0 && s <= 5 && view().mine) sfx('click'); // sắp hết giờ của mình
  ticked = s;
}
setInterval(tick, 500);

function renderTrades() {
  const { g, me } = view(), by = id => g.players.find(p => p.id === id);
  const bag = (id, list, cash) => h('div', { class: 'bag' }, who(by(id), id === me.id ? 'Bạn đưa' : `${by(id).name} đưa`), h('div', { class: 'chips' },
    list.map(i => h('span', { class: 'chip' }, plot(i))), cash > 0 && tem('tien', money(cash), 'green'), !list.length && !cash && tem('hoi', 'Không gì cả')));
  $('trades').replaceChildren(...g.trades.filter(t => t.to === me.id || t.from === me.id).map(t => h('div', { class: 'deal' },
    h('h3', {}, icon('v-doi'), t.to === me.id ? 'Lời mời trao đổi' : 'Đang chờ trả lời'),
    bag(t.from, t.give, t.giveCash), bag(t.to, t.get, t.getCash),
    h('div', { class: 'row' }, t.to === me.id
      ? [button(`yes-${t.id}`, 'Đồng ý', () => play('answer', { id: t.id, yes: true }), { class: 'primary' }), button(`no-${t.id}`, 'Từ chối', () => play('answer', { id: t.id, yes: false }))]
      : button(`no-${t.id}`, 'Rút lại', () => play('answer', { id: t.id, yes: false }))))));
}

/* Thông tin một ô */
let cellAt = 0;
function openCell(i) { cellAt = i; fillCell(); $('cell').showModal(); }
const closeOnBackdrop = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };
for (const id of ['cell', 'tradeBox', 'shop', 'profile']) $(id).onclick = closeOnBackdrop;
for (const el of document.querySelectorAll('dialog .shut-it')) el.onclick = () => el.closest('dialog').close();

const SIGN = { go: 'co', jail: 'tu', tax: 'thue', card: 'hoi', rest: 'nui', arrest: 'tu' }, FEST = { rest: 'den', arrest: 'xe' };
const INFO = {
  go: 'Mỗi lần đi qua nhận 200 tr', jail: 'Ghé thăm thì không sao. Bị bắt thì phải đổ ra đôi, nộp phạt 50 tr hoặc dùng giấy bảo lãnh',
  tax: 'Nộp thuế cho nhà nước', card: 'Rút một thẻ may rủi', rest: 'Nghỉ chân, không mất gì', arrest: 'Đi thẳng vào trại giam',
};
function fillCell() {
  const { g, me, mine } = view(), i = cellAt, s = BOARD[i], q = g.props[i], acts = [];
  const price = (id, text, cost) => [icon(`v-${id}`), h('span', {}, text), h('b', {}, cost)];
  const add = (id, label, type, props) => acts.push(button(id, label, async () => { if ((await play(type, { pos: i })).ok && type !== 'build') $('cell').close(); }, props));
  if (mine && g.phase === 'roll' && me.bus && !me.jail && i !== me.pos) add('c-go', [icon('v-xe'), 'Đi xe tới đây'], 'travel', { class: 'primary' });
  let info, sign;
  if (q) {
    const owner = g.players.find(p => p.id === q.owner);
    sign = tems(owner && who(owner, owner === me ? 'Của bạn' : `Của ${owner.name}`), !owner && tem('dat', 'Chưa có chủ'), !owner && tem('tien', money(s.price), 'green'),
      q.mort && tem('khoa', 'Đang cầm cố', 'grey'), g.festival === i && tem('den', 'Lễ hội ×2', 'gold'));
    const rows = s.type === 'city' ? ['Đất trống', '1 nhà', '2 nhà', '3 nhà', '4 nhà', 'Khách sạn'].map((t, n) => [n === 5 ? icon('v-ks') : n ? Array.from({ length: n }, () => icon('v-nha')) : icon('v-dat'), t, cityRent(i, n), owner && !q.mort && q.houses === n])
      : s.type === 'spot' ? [1, 2, 3, 4].map(n => [Array.from({ length: n }, () => icon('v-nui')), `Có ${n} điểm`, spotRent(n), owner && !q.mort && groupOf(i).filter(k => g.props[k].owner === q.owner).length === n]) : [];
    info = [
      sign,
      rows.length > 0 && h('table', {}, h('tbody', {}, rows.map(([pic, t, r, now]) => h('tr', { class: now ? 'now' : '' }, h('td', {}, h('span', { class: 'pics' }, pic)), h('td', {}, t), h('td', {}, money(r)))))),
      s.type === 'util' && h('p', { class: 'note' }, 'Tiền thuê nhân theo số xúc xắc'), s.type === 'util' && facts(UTIL),
      (s.house || (owner && !q.mort && s.type !== 'util')) && facts([owner && !q.mort && ['tien', 'Ghé vào phải trả', money(rent(g, i)), 'hot'], s.house && ['nha', 'Xây mỗi cấp', money(s.house)]].filter(Boolean)),
      s.house && h('p', { class: 'note' }, 'Đủ bộ màu thì tiền thuê đất trống gấp đôi'),
    ];
    if (mine && owner === me) {
      const manage = ['roll', 'buy', 'end', 'debt'].includes(g.phase), calm = ['roll', 'end'].includes(g.phase);
      const error = s.house && buildError(g, me, i);
      if (g.phase === 'festival') add('c-fest', [icon('v-den'), 'Mở lễ hội ở đây'], 'festival', { class: 'primary' });
      if (calm && s.house && q.houses < 5) {
        if (error) info.push(h('p', { class: 'note' }, error));
        else add('c-build', price(q.houses === 4 ? 'ks' : 'nha', q.houses === 4 ? 'Xây khách sạn' : `Xây nhà ${q.houses + 1}`, money(s.house)), 'build', { class: 'primary' });
      }
      if (manage && q.houses) add('c-sell', price('nha', q.houses === 5 ? 'Bán khách sạn' : 'Bán 1 nhà', `+${money(s.house / 2)}`), 'sellHouse');
      if (!q.mort && !hasHouses(g, i) && (g.settings.mortgage ? manage : g.phase === 'debt')) add('c-drop', price('khoa', g.settings.mortgage ? 'Cầm cố' : 'Bán đất', `+${money(s.price / 2)}`), 'dropLand');
      if (q.mort && calm) add('c-redeem', price('khoa', 'Chuộc lại', money(Math.ceil(s.price * 0.55))), 'redeem');
    }
  } else {
    const text = g.settings.festival && s.type === 'rest' ? 'Chọn một ô đất của bạn để nhân đôi tiền thuê'
      : g.settings.festival && s.type === 'arrest' ? 'Lượt sau được đi thẳng tới ô bất kỳ' : INFO[s.type];
    info = [h('div', { class: 'say' }, tile((g.settings.festival && FEST[s.type]) || (s.deck === 'khiVan' ? 'lixi' : SIGN[s.type])), h('p', {}, text)), s.amount && facts([['tien', 'Phải nộp', money(s.amount), 'hot']])];
  }
  const here = g.players.filter(p => p.pos === i && !p.dead);
  keepFocus(() => $('cell').replaceChildren(
    h('div', { class: 'head', style: s.type === 'city' ? tint(i) : '' }, h('h2', {}, squareName(i, g.settings)), q && about(i)),
    h('div', { class: 'body' }, info,
      here.length > 0 && h('div', { class: 'here' }, h('small', {}, 'Đang đứng đây'), h('div', { class: 'tems' }, here.map(p => who(p, p === me ? 'Bạn' : p.name)))),
      h('div', { class: 'stack' }, acts, button('c-close', 'Đóng', () => $('cell').close())))));
}

/* Đề nghị trao đổi */
function openTrade() {
  const { g, me } = view(), others = g.players.filter(p => p !== me && !p.dead);
  let to = others[0];
  const draw = () => {
    const side = (p, prefix) => h('div', { class: 'bag' }, who(p, p === me ? 'Bạn đưa' : `${p.name} đưa`),
      h('label', { for: `${prefix}Cash` }, 'Tiền', tem('tien', `Tối đa ${money(p.cash)}`, 'green')),
      h('input', { id: `${prefix}Cash`, type: 'number', min: 0, max: p.cash, step: 1, value: 0, inputmode: 'numeric' }),
      owned(g, p.id).filter(i => !hasHouses(g, i)).sort(byGroup).map(i => h('label', { class: 'chip tick' }, h('input', { type: 'checkbox', name: prefix, value: i }), plot(i))));
    const picked = name => [...form.querySelectorAll(`[name=${name}]:checked`)].map(x => Number(x.value));
    const form = h('form', {
      onsubmit: async e => {
        e.preventDefault();
        const r = await play('offer', { to: to.id, give: picked('give'), get: picked('get'), giveCash: Number($('giveCash').value), getCash: Number($('getCash').value) });
        if (r.ok) $('tradeBox').close();
      },
    }, h('div', { class: 'head' }, h('h2', {}, icon('v-doi'), 'Trao đổi')), h('div', { class: 'body' },
    h('div', { class: 'partners', role: 'group', 'aria-label': 'Đổi với' }, others.map(p => button(`with-${p.id}`, who(p), () => { to = p; keepFocus(draw); }, { 'aria-pressed': String(p === to) }))),
    h('div', { class: 'sides' }, side(me, 'give'), side(to, 'get')),
    h('p', { class: 'note' }, 'Đất còn nhà phải bán hết nhà mới đổi được'),
    h('div', { class: 'row' }, h('button', { class: 'primary' }, icon('v-dung'), 'Gửi đề nghị'), button('t-close', 'Đóng', () => $('tradeBox').close()))));
    $('tradeBox').replaceChildren(form);
  };
  draw();
  $('tradeBox').showModal();
}
