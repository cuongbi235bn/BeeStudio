// Dựng trang chủ và trang từng game: node build.js
// Thêm game: thêm một mục vào GAMES, bỏ ảnh 1280×720 vào covers/<cover>.webp và .jpg (ảnh .jpg hiện khi gửi link), rồi chạy lại.
const fs = require('fs'), path = require('path');
const SITE = 'https://choimasoi.io.vn';

const GAMES = [
  { slug: 'ma-soi', cover: 'masoi', name: 'Sói Ơi!', line: 'Ma sói 3D có mic, 3–18 người',
    // shortcut: khác tên miền với SITE nên trình duyệt chặn cookie, game quên hồ sơ; đổi sang https://masoi.choimasoi.io.vn/ khi tên miền chạy.
    src: 'https://masoi-production.up.railway.app/',
    rules: [
      'Tạo phòng rồi bấm Mời bạn · QR để gửi link. Mọi người bấm Sẵn sàng thì chủ phòng mới bắt đầu được.',
      'Ban đêm, đến lượt thì chạm vật phát sáng để dùng kỹ năng của vai.',
      'Ban ngày, cả làng bàn luận qua mic hoặc tin nhắn rồi bỏ phiếu loại người đáng nghi.',
      'Máy tính: WASD để đi, Shift để chạy, Space để nhảy, E để tương tác. Điện thoại: cầm ngang máy, kéo cần trái để đi.',
      'Đăng nhập bằng Google hoặc Facebook thì bấm Mở tab riêng.'] },
  { slug: 'ma-dao', cover: 'madao', name: 'Mã Đáo', line: 'Cờ cá ngựa, 2–4 người hoặc chơi với máy',
    src: 'https://ma-dao-vui.kh-ng-gian-l-7381.chatgpt.site/',
    rules: [
      'Đổ 1 hoặc 6 để xuất chuồng. Đổ 6 được thêm lượt.',
      'Dừng đúng ô có ngựa địch để đá nó về chuồng.',
      'Đưa hết ngựa của mình về đích trước là thắng.',
      'Chế độ Vui nhộn có đồ chơi: trước khi đổ, bấm vào món đồ để dùng. Đổ ba lần 6 liền nhau thì mất lượt.'] },
  { slug: 'case-closed', cover: 'caseclosed', name: 'Case Closed', line: 'Ai là gián điệp? Chơi nhóm 4–12 người',
    src: 'https://caseclosed-eight.vercel.app/',
    rules: [
      'Mỗi người nhận một mật lệnh. Thám Tử có chung một từ, Áo Đen cầm một từ gần giống.',
      'Mỗi vòng, từng người tả mật lệnh của mình bằng một câu ngắn, rồi cả nhóm bỏ phiếu tìm Áo Đen.',
      'Siêu Trộm không có mật lệnh, phải bịa cho khéo. Bị bắt mà đoán trúng từ của Thám Tử thì thắng một mình.',
      'Chơi online mỗi người một máy, hoặc chơi offline chuyền tay một máy.'] },
  { slug: 'co-ty-phu', cover: 'cotyphu', name: 'Cờ Tỷ Phú ba miền', line: 'Cờ tỷ phú 3D, 2–4 người hoặc chơi với máy',
    src: '/co-ty-phu/',
    rules: [
      'Tạo phòng rồi bấm Chép link mời gửi cho bạn bè. Chủ phòng phải mở game suốt ván.',
      'Đổ xúc xắc, mua đất, xây nhà và thu tiền người ghé qua.',
      'Luật Nhanh gói gọn trong 25 phút. Luật Cổ điển có đấu giá, trao đổi và cầm cố.',
      'Bật Thắng nhanh thì ai đủ 3 bộ màu, đủ 4 điểm du lịch hoặc đủ thành phố một cạnh là thắng.'] },
];

const page = ({ up, url, title, text, cover, body }) => `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${text}">
<meta name="theme-color" content="#ffb52e">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:image" content="${SITE}/covers/${cover}.jpg">
<link rel="icon" href="${up}beestudio.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}site.css">
</head>
${body}
</html>
`;

const card = (g, up) => `  <a class="game" href="${up}games/${g.slug}/">
    <img src="${up}covers/${g.cover}.webp" alt="" width="1280" height="720">
    <div class="info">
      <h2>${g.name}</h2>
      <p>${g.line}</p>
      <span class="go">Chơi</span>
    </div>
  </a>`;

const write = (file, html) => {
  fs.mkdirSync(path.dirname(path.join(__dirname, file)), { recursive: true });
  fs.writeFileSync(path.join(__dirname, file), html);
};

for (const g of GAMES) for (const type of ['webp', 'jpg'])
  if (!fs.existsSync(path.join(__dirname, 'covers', `${g.cover}.${type}`))) throw new Error(`Thiếu ảnh covers/${g.cover}.${type}`);

write('index.html', page({
  up: '', url: '/', cover: GAMES[0].cover,
  title: 'BeeStudio | Game chơi cùng bạn bè trên trình duyệt',
  text: 'Ma sói, cờ cá ngựa, cờ tỷ phú và Ai là gián điệp. Mở trình duyệt là chơi, không cần cài đặt.',
  body: `<body class="home">
<header>
  <img src="beestudio.svg" alt="" width="48" height="56">
  <h1>BeeStudio</h1>
</header>
<main class="games">
${GAMES.map(g => card(g, '')).join('\n')}
</main>
</body>`,
}));

for (const g of GAMES) write(`games/${g.slug}/index.html`, page({
  up: '../../', url: `/games/${g.slug}/`, cover: g.cover,
  title: `${g.name} | BeeStudio`,
  text: `${g.line}. Chơi ngay trên trình duyệt, không cần cài đặt.`,
  body: `<body class="play">
<section id="player">
  <div class="bar">
    <a class="logo" href="../../" aria-label="BeeStudio, tất cả game"><img src="../../beestudio.svg" alt=""><span>BeeStudio</span></a>
    <h1>${g.name}</h1>
    <button class="btn" id="help">Cách chơi</button>
    <button class="btn" id="full">Phóng to</button>
  </div>
  <div id="stage"></div>
</section>
<main class="about" id="about">
  <div class="head">
    <p>${g.line}</p>
    <button class="btn" id="share">Chia sẻ</button>
    <a class="btn" id="solo" href="${g.src.replace(/^\//, '../../')}" target="_blank" rel="noopener">Mở tab riêng</a>
  </div>
  <h2>Cách chơi</h2>
  <ul class="rules">
${g.rules.map(r => `    <li>${r}</li>`).join('\n')}
  </ul>
  <h2 class="more">Game khác</h2>
  <div class="games">
${GAMES.filter(o => o !== g).map(o => card(o, '../../')).join('\n')}
  </div>
</main>
<script src="../../play.js"></script>
</body>`,
}));
console.log(`Xong: trang chủ và ${GAMES.length} trang game`);
