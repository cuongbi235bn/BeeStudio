// Luật chơi. Không biết gì về mạng: server gọi act() khi người chơi bấm, timeout() khi hết giờ.
import { randomInt } from 'node:crypto';
import {
  BOARD, CARDS, SETTINGS, PRESETS, JAIL, JAIL_FEE, GO_MONEY,
  owned, rent, worth, hasHouses, buildError, specialWin, nextSpot, squareName, groupOf,
} from './public/board.js';

export class RuleError extends Error {}
const no = msg => { throw new RuleError(msg); };

const AUCTION_SECONDS = 8;
const AWAY_SECONDS = 4; // đủ để mọi người xem hết hoạt ảnh một lượt

export const cleanSettings = raw => Object.fromEntries(Object.entries(SETTINGS).map(([key, { opts }]) =>
  [key, opts.some(([value]) => value === raw?.[key]) ? raw[key] : PRESETS.nhanh[key]]));

export function newGame(people, settings) {
  const first = randomInt(people.length);
  const g = {
    settings,
    players: [...people.slice(first), ...people.slice(0, first)].map(({ id, name, token, look, bot }) => ({
      id, name, token, look, bot: !!bot, hotels: 0, cash: settings.cash, pos: 0, jail: 0, free: 0, bus: false, away: false, dead: false,
    })),
    props: Object.fromEntries(BOARD.flatMap((s, i) => (s.price ? [[i, { owner: null, houses: 0, mort: false }]] : []))),
    turn: 0, round: 1, phase: 'roll', deadline: 0,
    endsAt: settings.minutes ? Date.now() + settings.minutes * 60_000 : null,
    dice: [1, 1], rolls: 0, doubles: 0, again: false,
    landed: null, builds: 0, festival: null, card: null,
    debt: null, auction: null, trades: [], tradeId: 0,
    moves: [], log: [], winner: null,
  };
  touch(g);
  return g;
}

const cur = g => g.players[g.turn];
const byId = (g, id) => g.players.find(p => p.id === id);
const say = (g, text) => { g.log.push(text); if (g.log.length > 60) g.log.shift(); };

export function touch(g) {
  const seconds = g.phase === 'auction' ? AUCTION_SECONDS : cur(g).away ? AWAY_SECONDS : g.settings.turn;
  g.deadline = Date.now() + seconds * 1000;
}

function setPhase(g, phase) {
  if (g.phase === 'over') return;
  g.phase = phase;
  touch(g);
}

function finish(g, p, reason) {
  if (g.phase === 'over') return;
  Object.assign(g, { phase: 'over', winner: { id: p.id, reason }, auction: null, debt: null, trades: [] });
  say(g, `${p.name} thắng. ${reason}`);
}

const richest = g => g.players.filter(p => !p.dead).reduce((a, b) => (worth(g, b) > worth(g, a) ? b : a));

function checkWin(g) {
  const alive = g.players.filter(p => !p.dead);
  if (alive.length === 1) return finish(g, alive[0], 'Các đối thủ đều phá sản');
  if (alive.every(p => p.bot)) return finish(g, richest(g), 'Chỉ còn máy, tổng tài sản lớn nhất');
  if (!g.settings.special) return;
  for (const p of alive) {
    const reason = specialWin(g, p.id);
    if (reason) return finish(g, p, reason);
  }
}

// Xử lý xong ô vừa ghé: đổ tiếp nếu ra đôi, dừng lại nếu còn xây được, không thì qua lượt.
function settle(g) {
  if (g.phase === 'over') return;
  g.debt = null;
  const p = cur(g);
  if (p.dead) return nextTurn(g);
  if (g.again) return setPhase(g, 'roll');
  if (owned(g, p.id).some(i => !buildError(g, p, i))) return setPhase(g, 'end');
  nextTurn(g);
}

function nextTurn(g) {
  if (g.phase === 'over') return;
  let i = g.turn;
  do i = (i + 1) % g.players.length; while (g.players[i].dead);
  const wrapped = i <= g.turn;
  if (g.endsAt && Date.now() >= g.endsAt) return finish(g, richest(g), 'Hết giờ, tổng tài sản lớn nhất');
  if (wrapped && g.settings.rounds && g.round >= g.settings.rounds) return finish(g, richest(g), 'Hết số vòng, tổng tài sản lớn nhất');
  if (wrapped) g.round++;
  Object.assign(g, { turn: i, doubles: 0, again: false, landed: null, debt: null, card: null });
  setPhase(g, 'roll');
}

const liquid = (g, p) => owned(g, p.id).reduce((sum, i) =>
  sum + g.props[i].houses * (BOARD[i].house ?? 0) / 2 + (g.props[i].mort ? 0 : BOARD[i].price / 2), p.cash);

function pay(g, p, amount, to) {
  p.cash -= amount;
  if (to) byId(g, to).cash += amount;
  say(g, `${p.name} trả ${amount} tr${to ? ` cho ${byId(g, to).name}` : ''}`);
}

function owe(g, amount, to) {
  const p = cur(g);
  if (p.cash >= amount) { pay(g, p, amount, to); return settle(g); }
  // Khi được trao đổi, người chơi còn có thể xoay tiền từ người khác nên chưa phá sản ngay.
  if (!g.settings.trade && liquid(g, p) < amount) return bankrupt(g, p, to);
  g.debt = { amount, to };
  say(g, `${p.name} thiếu tiền, cần ${amount} tr`);
  setPhase(g, 'debt');
}

function tryDebt(g) {
  if (g.phase !== 'debt' || cur(g).cash < g.debt.amount) return;
  pay(g, cur(g), g.debt.amount, g.debt.to);
  settle(g);
}

function bankrupt(g, p, to) {
  const heir = to && byId(g, to);
  say(g, `${p.name} phá sản`);
  for (const i of owned(g, p.id)) {
    const q = g.props[i];
    if (heir) p.cash += q.houses * (BOARD[i].house ?? 0) / 2;
    g.props[i] = { owner: heir ? heir.id : null, houses: 0, mort: heir ? q.mort : false };
  }
  if (heir) { heir.cash += p.cash; heir.free += p.free; }
  Object.assign(p, { cash: 0, free: 0, bus: false, jail: 0, dead: true });
  if (g.debt?.to === p.id) g.debt.to = null;
  if (g.auction?.bidder === p.id) Object.assign(g.auction, { bid: 0, bidder: null });
  checkWin(g);
  if (cur(g) === p && g.phase !== 'auction') nextTurn(g);
}

function goJail(g) {
  const p = cur(g);
  Object.assign(p, { pos: JAIL, jail: 1 });
  Object.assign(g, { again: false, landed: null });
  g.moves.push({ id: p.id, to: JAIL, walk: false });
  say(g, `${p.name} vào trại giam`);
  settle(g);
}

function go(g, pos, walk = true) {
  const p = cur(g);
  if (walk && pos < p.pos) { p.cash += GO_MONEY; say(g, `${p.name} qua Xuất phát, nhận ${GO_MONEY} tr`); }
  p.pos = pos;
  g.moves.push({ id: p.id, to: pos, walk });
  land(g);
}

function land(g) {
  const p = cur(g), s = BOARD[p.pos], q = g.props[p.pos], set = g.settings;
  Object.assign(g, { landed: p.pos, builds: 3 });
  say(g, `${p.name} tới ${squareName(p.pos, set)}`);
  if (q) {
    if (q.owner === null) {
      const canRaise = set.auction || set.mortgage || set.trade;
      return p.cash < s.price && !canRaise ? settle(g) : setPhase(g, 'buy');
    }
    return q.owner === p.id || q.mort ? settle(g) : owe(g, rent(g, p.pos), q.owner);
  }
  if (s.type === 'tax') return owe(g, s.amount, null);
  if (s.type === 'card') return playCard(g, s.deck, CARDS[s.deck][randomInt(CARDS[s.deck].length)]);
  if (s.type === 'rest' && set.festival && owned(g, p.id).length) return setPhase(g, 'festival');
  if (s.type === 'arrest') {
    if (!set.festival) return goJail(g);
    p.bus = true;
  }
  settle(g);
}

export function playCard(g, deck, c) {
  const p = cur(g);
  g.card = { deck, text: c.text };
  g.moves.push({ card: g.card }); // thẻ nằm giữa các nước đi, vì một thẻ có thể dẫn tới ô rút thẻ khác
  say(g, `${p.name} rút thẻ: ${c.text}`);
  if (c.to !== undefined) return go(g, c.to);
  if (c.back) return go(g, p.pos - c.back, false);
  if (c.nextSpot) return go(g, nextSpot(p.pos));
  if (c.jail) return goJail(g);
  if (c.cash < 0) return owe(g, -c.cash, null);
  if (c.repair) return owe(g, owned(g, p.id).reduce((n, i) => n + (g.props[i].houses === 5 ? 100 : g.props[i].houses * 25), 0), null);
  if (c.cash) p.cash += c.cash;
  if (c.free) p.free++;
  if (c.each) {
    for (const o of g.players) {
      if (o === p) continue;
      const gift = Math.min(o.cash, c.each); // người mừng hết tiền thì mừng ít hơn, không phá sản
      o.cash -= gift;
      p.cash += gift;
    }
  }
  settle(g);
}

export function applyRoll(g, [a, b]) {
  const p = cur(g), double = a === b, jailed = p.jail > 0;
  Object.assign(g, { dice: [a, b], rolls: g.rolls + 1, card: null, again: false });
  p.bus = false;
  say(g, `${p.name} đổ ${a} và ${b}`);
  if (jailed && !double) {
    if (p.jail < 3) { p.jail++; say(g, `${p.name} chưa ra được trại giam`); return settle(g); }
    p.jail = 0;
    if (p.cash < JAIL_FEE) return owe(g, JAIL_FEE, null); // không đủ tiền phạt thì ra tù nhưng đứng yên lượt này
    pay(g, p, JAIL_FEE, null);
  }
  p.jail = 0;
  if (double && !jailed) {
    if (++g.doubles === 3) return goJail(g);
    g.again = true;
  }
  go(g, (p.pos + a + b) % BOARD.length);
}

function closeAuction(g) {
  const { pos, bid, bidder } = g.auction;
  g.auction = null;
  if (bidder) {
    const w = byId(g, bidder);
    w.cash -= bid;
    g.props[pos].owner = bidder;
    say(g, `${w.name} thắng đấu giá ${BOARD[pos].name} với ${bid} tr`);
    checkWin(g);
  } else say(g, `Không ai đấu giá ${BOARD[pos].name}`);
  settle(g);
}

function sellHouse(g, p, pos) {
  g.props[pos].houses--;
  p.cash += BOARD[pos].house / 2;
  say(g, `${p.name} bán một cấp nhà ở ${BOARD[pos].name}`);
}

function dropLand(g, p, pos) {
  const q = g.props[pos];
  if (g.settings.mortgage) q.mort = true; else q.owner = null;
  p.cash += BOARD[pos].price / 2;
  say(g, `${p.name} ${g.settings.mortgage ? 'cầm cố' : 'bán'} ${BOARD[pos].name}`);
}

// Trả nợ thay người vắng mặt: bán nhà trước, rồi tới đất rẻ nhất.
function autoRaise(g) {
  const p = cur(g), { amount, to } = g.debt;
  while (p.cash < amount) {
    const mine = owned(g, p.id);
    const built = mine.filter(i => g.props[i].houses).sort((a, b) => g.props[b].houses - g.props[a].houses)[0];
    const land = mine.filter(i => !g.props[i].mort).sort((a, b) => BOARD[a].price - BOARD[b].price)[0];
    if (built !== undefined) sellHouse(g, p, built);
    else if (land !== undefined) dropLand(g, p, land);
    else return bankrupt(g, p, to);
  }
  tryDebt(g);
}

export function timeout(g) {
  if (g.phase === 'over') return;
  if (g.phase === 'auction') { closeAuction(g); return pruneTrades(g); } // người thắng có thể không còn đủ tiền cho đề nghị cũ
  const p = cur(g);
  if (!p.away) say(g, `${p.name} hết giờ, máy đi thay`);
  p.away = true;
  if (g.phase === 'roll') applyRoll(g, rollDice());
  else if (g.phase === 'buy') ACTIONS.pass(g, p);
  else if (g.phase === 'debt') autoRaise(g);
  else if (g.phase === 'festival') settle(g);
  else nextTurn(g);
  pruneTrades(g);
}

const rollDice = () => [randomInt(1, 7), randomInt(1, 7)];

function need(g, p, ...phases) {
  if (cur(g) !== p) no('Chưa tới lượt bạn');
  if (!phases.includes(g.phase)) no('Lúc này chưa làm được');
}
function needOwn(g, p, pos) {
  if (!Number.isInteger(pos) || g.props[pos]?.owner !== p.id) no('Đây không phải đất của bạn');
}

const goodList = l => Array.isArray(l) && l.length <= BOARD.length && new Set(l).size === l.length && l.every(Number.isInteger);
const goodCash = n => Number.isInteger(n) && n >= 0;

function tradeError(g, t) {
  const from = byId(g, t.from), to = byId(g, t.to);
  if (!from || !to || from === to || from.dead || to.dead) return 'Người chơi không hợp lệ';
  for (const [p, list, cash] of [[from, t.give, t.giveCash], [to, t.get, t.getCash]]) {
    if (list.some(i => g.props[i]?.owner !== p.id)) return 'Đất đã đổi chủ';
    if (list.some(i => hasHouses(g, i))) return 'Phải bán hết nhà trước khi trao đổi';
    if (p.cash < cash) return `${p.name} không đủ tiền`;
  }
  return null;
}
const pruneTrades = g => { g.trades = g.trades.filter(t => !tradeError(g, t)); };

const ACTIONS = {
  roll(g, p) { need(g, p, 'roll'); applyRoll(g, rollDice()); },
  bail(g, p) {
    need(g, p, 'roll');
    if (!p.jail) no('Bạn không ở trong tù');
    if (p.cash < JAIL_FEE) no('Không đủ tiền nộp phạt');
    pay(g, p, JAIL_FEE, null);
    p.jail = 0;
  },
  useFree(g, p) {
    need(g, p, 'roll');
    if (!p.jail || !p.free) no('Không dùng được giấy bảo lãnh');
    p.free--;
    p.jail = 0;
    say(g, `${p.name} dùng giấy bảo lãnh`);
  },
  travel(g, p, { pos }) {
    need(g, p, 'roll');
    if (!p.bus || p.jail) no('Bạn chưa có vé xe');
    if (!Number.isInteger(pos) || !BOARD[pos] || pos === p.pos) no('Chọn một ô khác');
    p.bus = false;
    Object.assign(g, { again: false, card: null });
    go(g, pos);
  },
  buy(g, p) {
    need(g, p, 'buy');
    const s = BOARD[p.pos];
    if (p.cash < s.price) no('Không đủ tiền mua');
    p.cash -= s.price;
    g.props[p.pos].owner = p.id;
    say(g, `${p.name} mua ${s.name} giá ${s.price} tr`);
    checkWin(g);
    settle(g);
  },
  pass(g, p) {
    need(g, p, 'buy');
    if (!g.settings.auction) return settle(g);
    g.auction = { pos: p.pos, bid: 0, bidder: null };
    say(g, `Đấu giá ${BOARD[p.pos].name}`);
    setPhase(g, 'auction');
  },
  bid(g, p, { amount }) {
    if (g.phase !== 'auction') no('Không có đấu giá');
    if (!Number.isInteger(amount) || amount <= g.auction.bid) no('Phải trả cao hơn giá hiện tại');
    if (amount > p.cash) no('Không đủ tiền');
    Object.assign(g.auction, { bid: amount, bidder: p.id });
    touch(g);
  },
  build(g, p, { pos }) {
    need(g, p, 'roll', 'end');
    needOwn(g, p, pos);
    const error = buildError(g, p, pos);
    if (error) no(error);
    p.cash -= BOARD[pos].house;
    g.builds--;
    const n = ++g.props[pos].houses;
    if (n === 5) p.hotels++;
    say(g, `${p.name} xây ${n === 5 ? 'khách sạn' : `nhà cấp ${n}`} ở ${BOARD[pos].name}`);
  },
  sellHouse(g, p, { pos }) {
    need(g, p, 'roll', 'buy', 'end', 'debt');
    needOwn(g, p, pos);
    const n = g.props[pos].houses;
    if (!n) no('Ô này không có nhà');
    if (g.settings.build === 'set' && groupOf(pos).some(i => g.props[i].houses > n)) no('Phải bán đều các ô trong bộ');
    sellHouse(g, p, pos);
    tryDebt(g);
  },
  dropLand(g, p, { pos }) {
    if (g.settings.mortgage) need(g, p, 'roll', 'buy', 'end', 'debt'); else need(g, p, 'debt');
    needOwn(g, p, pos);
    if (g.props[pos].mort) no('Đất này đã cầm cố');
    if (hasHouses(g, pos)) no('Phải bán hết nhà trước');
    dropLand(g, p, pos);
    tryDebt(g);
  },
  redeem(g, p, { pos }) {
    need(g, p, 'roll', 'end');
    needOwn(g, p, pos);
    const cost = Math.ceil(BOARD[pos].price * 0.55);
    if (!g.props[pos].mort) no('Đất này không bị cầm cố');
    if (p.cash < cost) no('Không đủ tiền chuộc');
    p.cash -= cost;
    g.props[pos].mort = false;
    say(g, `${p.name} chuộc ${BOARD[pos].name}`);
  },
  festival(g, p, { pos }) {
    need(g, p, 'festival');
    needOwn(g, p, pos);
    g.festival = pos;
    say(g, `${p.name} mở lễ hội ở ${BOARD[pos].name}, tiền thuê gấp đôi`);
    settle(g);
  },
  end(g, p) { need(g, p, 'end'); nextTurn(g); },
  offer(g, p, { to, give, get, giveCash, getCash }) {
    if (!g.settings.trade) no('Phòng này không cho trao đổi');
    if (!goodList(give) || !goodList(get) || !goodCash(giveCash) || !goodCash(getCash)) no('Đề nghị không hợp lệ');
    if (!give.length && !get.length) no('Chọn ít nhất một ô đất');
    const t = { id: ++g.tradeId, from: p.id, to, give, get, giveCash, getCash };
    const error = tradeError(g, t);
    if (error) no(error);
    p.asked = g.round;
    g.trades = [...g.trades.filter(x => x.from !== p.id), t]; // mỗi người chỉ có một đề nghị đang chờ
  },
  answer(g, p, { id, yes }) {
    const t = g.trades.find(x => x.id === id && (x.to === p.id || (x.from === p.id && !yes)));
    if (!t) no('Đề nghị không còn nữa');
    if (yes && g.phase === 'auction') no('Chờ đấu giá xong đã');
    g.trades = g.trades.filter(x => x !== t);
    if (!yes) return;
    const from = byId(g, t.from);
    from.cash += t.getCash - t.giveCash;
    p.cash += t.giveCash - t.getCash;
    for (const i of t.give) g.props[i].owner = p.id;
    for (const i of t.get) g.props[i].owner = from.id;
    say(g, `${from.name} và ${p.name} trao đổi xong`);
    checkWin(g);
    tryDebt(g);
    if (g.phase === 'festival' && !owned(g, cur(g).id).length) settle(g); // vừa đổi hết đất, không còn chỗ mở lễ hội
  },
  quit(g, p) { bankrupt(g, p, cur(g) === p && g.phase === 'debt' ? g.debt.to : null); },
  back() {}, // chỉ để báo "tôi còn đây", act() lo phần còn lại
};

export function act(g, id, type, data) {
  if (g.phase === 'over') no('Ván đã kết thúc');
  const p = byId(g, id);
  if (!p || p.dead) no('Bạn không còn trong ván');
  if (!Object.hasOwn(ACTIONS, type)) no('Thao tác không hợp lệ');
  if (p.away) {
    p.away = false;
    if (cur(g) === p) touch(g);
  }
  ACTIONS[type](g, p, data && typeof data === 'object' ? data : {});
  pruneTrades(g);
}
