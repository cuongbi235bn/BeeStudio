// Dữ liệu bàn cờ và các phép tính chỉ đọc, dùng chung cho server và trình duyệt.

const city = (name, group, price, house, region) => ({ type: 'city', name, group, price, house, region });
const spot = (name, region) => ({ type: 'spot', name, group: 'spot', price: 200, region });
const util = name => ({ type: 'util', name, group: 'util', price: 150 });
const chance = { type: 'card', deck: 'coHoi', name: 'Cơ hội' };
const fate = { type: 'card', deck: 'khiVan', name: 'Khí vận' };

export const BOARD = [
  { type: 'go', name: 'Xuất phát' },
  city('Cà Mau', 0, 60, 50, 'nam'), fate, city('Bạc Liêu', 0, 60, 50, 'nam'),
  { type: 'tax', name: 'Thuế thu nhập', amount: 200 },
  spot('Phú Quốc', 'nam'),
  city('Bến Tre', 1, 100, 50, 'nam'), chance, city('Mỹ Tho', 1, 100, 50, 'nam'), city('Cần Thơ', 1, 120, 50, 'nam'),
  { type: 'jail', name: 'Trại giam' },
  city('Kon Tum', 2, 140, 100, 'trung'), util('Điện lực'), city('Pleiku', 2, 140, 100, 'trung'), city('Đà Lạt', 2, 160, 100, 'trung'),
  spot('Côn Đảo', 'nam'),
  city('Tuy Hòa', 3, 180, 100, 'trung'), fate, city('Quy Nhơn', 3, 180, 100, 'trung'), city('Nha Trang', 3, 200, 100, 'trung'),
  { type: 'rest', name: 'Nghỉ mát', festivalName: 'Lễ hội' },
  city('Hà Giang', 4, 220, 150, 'bac'), chance, city('Sa Pa', 4, 220, 150, 'bac'), city('Ninh Bình', 4, 240, 150, 'bac'),
  spot('Phong Nha', 'trung'),
  city('Huế', 5, 260, 150, 'trung'), city('Hội An', 5, 260, 150, 'trung'), util('Cấp nước'), city('Đà Nẵng', 5, 280, 150, 'trung'),
  { type: 'arrest', name: 'Vào tù', festivalName: 'Bến xe' },
  city('Bắc Ninh', 6, 300, 200, 'bac'), city('Hải Phòng', 6, 300, 200, 'bac'), fate, city('Hạ Long', 6, 320, 200, 'bac'),
  spot('Fansipan', 'bac'), chance,
  city('Sài Gòn', 7, 350, 200, 'nam'), { type: 'tax', name: 'Thuế xa xỉ', amount: 100 }, city('Hà Nội', 7, 400, 200, 'bac'),
];

export const REGIONS = { bac: 'Miền Bắc', trung: 'Miền Trung', nam: 'Miền Nam' };
export const JAIL = 10;
export const JAIL_FEE = 50;
export const GO_MONEY = 200;
export const MAX_PLAYERS = 4;
const SPOTS = [5, 15, 25, 35];

// Mỗi thẻ có đúng một hiệu ứng: cash, to, back, nextSpot, jail, free, each, repair.
export const CARDS = {
  coHoi: [
    { text: 'Chèn ơi, trúng vé số chiều thứ Bảy! Nhận 150 tr', cash: 150 },
    { text: 'Sầu riêng trúng mùa, thương lái cân hết vườn. Nhận 100 tr', cash: 100 },
    { text: 'Mô rứa hè? Đi Hội An thả đèn hoa đăng', to: 27 },
    { text: 'Bão vô, nhà bay mất mái tôn. Sửa mỗi nhà 25 tr, mỗi khách sạn 100 tr', repair: true },
    { text: 'Vượt đèn đỏ ngã tư, nộp phạt 50 tr', cash: -50 },
    { text: 'Quên ví ở nhà, quay lại 3 ô', back: 3 },
    { text: 'Rủ nhau đi phượt tới điểm du lịch kế tiếp', nextSpot: true },
    { text: 'Có giấy bảo lãnh. Giữ lại, dùng để ra tù một lần', free: true },
    { text: 'Buôn hàng lậu bị bắt quả tang. Vào trại giam', jail: true },
    { text: 'Tàu Thống Nhất vừa vào ga. Về Xuất phát', to: 0 },
    { text: 'Có việc gấp, bay ra Hà Nội ngay', to: 39 },
  ],
  khiVan: [
    { text: 'Tết đến, mỗi người lì xì cho bạn 30 tr', each: 30 },
    { text: 'Gói bánh chưng bán Tết, khách đặt kín lịch. Nhận 100 tr', cash: 100 },
    { text: 'Quán bún bò của mệ lên truyền hình. Nhận 80 tr', cash: 80 },
    { text: 'Ghe chở trái cây cập chợ nổi, bán sạch trong buổi sáng. Nhận 60 tr', cash: 60 },
    { text: 'Đám cưới liên miên cả tháng, tiền mừng hết 100 tr', cash: -100 },
    { text: 'Triều cường ngập xe, sửa máy hết 60 tr', cash: -60 },
    { text: 'Họ hàng ngoài quê gửi biếu. Nhận 40 tr', cash: 40 },
    { text: 'Có giấy bảo lãnh. Giữ lại, dùng để ra tù một lần', free: true },
    { text: 'Đánh bạc bị bắt. Vào trại giam', jail: true },
    { text: 'Về Xuất phát, làm lại từ đầu', to: 0 },
    { text: 'Đóng học phí cho con hết 80 tr', cash: -80 },
  ],
};

const yesNo = [[true, 'Bật'], [false, 'Tắt']];
export const SETTINGS = {
  build: { label: 'Xây nhà', opts: [['land', 'Khi ghé đất mình'], ['set', 'Khi đủ bộ màu']] },
  minutes: { label: 'Thời gian ván', opts: [[0, 'Không giới hạn'], [25, '25 phút'], [45, '45 phút'], [90, '90 phút']] },
  rounds: { label: 'Số vòng', opts: [[0, 'Không giới hạn'], [20, '20 vòng'], [30, '30 vòng'], [50, '50 vòng']] },
  turn: { label: 'Giờ mỗi lượt', opts: [[20, '20 giây'], [30, '30 giây'], [45, '45 giây'], [90, '90 giây']] },
  cash: { label: 'Tiền ban đầu', opts: [[1000, '1.000 tr'], [1500, '1.500 tr'], [2000, '2.000 tr'], [3000, '3.000 tr']] },
  special: { label: 'Thắng nhanh', hint: 'Đủ 3 bộ màu, đủ 4 điểm du lịch, hoặc đủ thành phố một cạnh', opts: yesNo },
  festival: { label: 'Lễ hội và Bến xe', hint: 'Thay cho ô Nghỉ mát và Vào tù', opts: yesNo },
  auction: { label: 'Đấu giá', hint: 'Đất không ai mua sẽ được đem đấu giá', opts: yesNo },
  trade: { label: 'Trao đổi', hint: 'Đổi đất và tiền giữa người chơi', opts: yesNo },
  mortgage: { label: 'Cầm cố', hint: 'Cầm đất lấy tiền rồi chuộc lại', opts: yesNo },
};
export const PRESETS = {
  nhanh: { name: 'Nhanh', build: 'land', minutes: 25, rounds: 30, turn: 30, cash: 1500, special: true, festival: true, auction: false, trade: false, mortgage: false },
  coDien: { name: 'Cổ điển', build: 'set', minutes: 0, rounds: 0, turn: 45, cash: 1500, special: false, festival: false, auction: true, trade: true, mortgage: true },
};

export const squareName = (pos, settings) => (settings.festival && BOARD[pos].festivalName) || BOARD[pos].name;
export const groupOf = pos => BOARD.flatMap((s, i) => (s.price && s.group === BOARD[pos].group ? [i] : []));
export const owned = (g, id) => Object.keys(g.props).map(Number).filter(i => g.props[i].owner === id);
const hasAll = (g, id, list) => list.every(i => g.props[i].owner === id);

// Tiền thuê nhà = giá gốc nhân hệ số theo số nhà, 5 là khách sạn.
const HOUSE_RENT = [1, 5, 14, 36, 48, 60];
export const cityRent = (pos, houses) => (BOARD[pos].price / 10 - 4) * HOUSE_RENT[houses];

export function rent(g, pos) {
  const { owner, houses } = g.props[pos];
  const group = groupOf(pos);
  const count = group.filter(i => g.props[i].owner === owner).length;
  let r;
  if (BOARD[pos].type === 'spot') r = 25 * 2 ** (count - 1);
  else if (BOARD[pos].type === 'util') r = (g.dice[0] + g.dice[1]) * (count === 2 ? 10 : 4);
  else r = cityRent(pos, houses) * (houses === 0 && count === group.length ? 2 : 1);
  return g.festival === pos ? r * 2 : r;
}

export const worth = (g, p) => owned(g, p.id).reduce((sum, i) => {
  const { houses, mort } = g.props[i];
  return sum + houses * (BOARD[i].house ?? 0) + BOARD[i].price / (mort ? 2 : 1);
}, p.cash);

// Đất còn nhà (hoặc cùng bộ còn nhà, khi xây theo bộ) thì chưa được bán, cầm hay đổi.
export const hasHouses = (g, pos) =>
  (g.settings.build === 'set' ? groupOf(pos) : [pos]).some(i => g.props[i].houses > 0);

// Trả về lý do không xây được, hoặc null nếu xây được.
export function buildError(g, p, pos) {
  const s = BOARD[pos], q = g.props[pos];
  if (!s?.house || q.owner !== p.id) return 'Chỉ xây được trên thành phố của mình';
  if (q.houses === 5) return 'Ô này đã có khách sạn';
  if (q.mort) return 'Phải chuộc đất này trước khi xây';
  if (g.settings.build === 'land') {
    if (g.landed !== pos) return 'Phải ghé vào ô này mới được xây';
    if (g.builds === 0) return 'Mỗi lần ghé chỉ xây tối đa 3 cấp';
  } else {
    const group = groupOf(pos);
    if (!hasAll(g, p.id, group)) return 'Cần đủ bộ màu mới được xây';
    if (group.some(i => g.props[i].mort)) return 'Phải chuộc hết đất trong bộ mới được xây';
    if (group.some(i => g.props[i].houses < q.houses)) return 'Phải xây đều các ô trong bộ';
  }
  return p.cash < s.house ? 'Không đủ tiền xây' : null;
}

export function specialWin(g, id) {
  if (hasAll(g, id, SPOTS)) return 'Sở hữu đủ 4 điểm du lịch';
  for (let side = 0; side < 4; side++) {
    const cities = BOARD.flatMap((s, i) => (s.type === 'city' && Math.floor(i / 10) === side ? [i] : []));
    if (hasAll(g, id, cities)) return 'Sở hữu đủ thành phố trên một cạnh';
  }
  const sets = [...Array(8).keys()].filter(n => hasAll(g, id, BOARD.flatMap((s, i) => (s.group === n ? [i] : []))));
  return sets.length >= 3 ? 'Sở hữu đủ 3 bộ màu' : null;
}

export const nextSpot = pos => SPOTS.find(i => i > pos) ?? SPOTS[0];
