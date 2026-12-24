const $ = id => document.getElementById(id);
const phone = matchMedia('(pointer: coarse), (max-width: 760px)');

const frame = document.createElement('iframe');
frame.title = document.querySelector('h1').textContent;
frame.allow = 'microphone; autoplay; fullscreen; clipboard-write; web-share; accelerometer; gyroscope';
frame.src = $('solo').href + location.hash; // mã phòng trong link mời, ví dụ #phong-ABCDE
frame.onload = () => frame.focus();
$('stage').append(frame);

$('help').onclick = () => {
  const reading = document.body.classList.toggle('reading') && phone.matches;
  $('help').textContent = reading ? 'Về game' : 'Cách chơi';
  if (!phone.matches) $('about').scrollIntoView({ behavior: 'smooth' });
};

$('full').hidden = !document.fullscreenEnabled; // iPhone không hỗ trợ
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('player').requestFullscreen();
document.onfullscreenchange = () => { $('full').textContent = document.fullscreenElement ? 'Thu nhỏ' : 'Phóng to'; };

$('share').onclick = async () => {
  const url = location.origin + location.pathname;
  try {
    if (phone.matches && navigator.share) return await navigator.share({ title: document.title, url });
    await navigator.clipboard.writeText(url);
    $('share').textContent = 'Đã chép link';
  } catch (e) {
    if (e.name !== 'AbortError') prompt('Chép link này gửi cho bạn bè', url);
  }
};
