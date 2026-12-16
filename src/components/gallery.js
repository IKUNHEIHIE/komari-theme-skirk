import { reduce, $, ASSET, $$ } from '../core/ui.js';
import { ic } from './icons.js';
import { state } from '../core/store.js';

const slides = ['banner.webp', 'skirk-varhan-1920.webp', 'skirk-mareboshi-1200.webp'];
let slide = 0,
  playing = !reduce.matches,
  timer;
function showSlide(index) {
  slide = (index + slides.length) % slides.length;
  const hero = $('.sky');
  if (!hero) return;
  hero.dataset.slide = slide;
  $('.sky-picture').style.backgroundImage = `url("${ASSET + slides[slide]}")`;
  $$('[data-scene]').forEach((b, i) => b.setAttribute('aria-pressed', String(slide === i)));
  $('#sky-toggle').innerHTML = ic(playing ? 'pause' : 'play');
  $('#sky-toggle').setAttribute('aria-label', playing ? '暂停轮播' : '开始轮播');
  clearInterval(timer);
  if (playing && state.route.name === 'list')
    timer = setInterval(() => {
      if (!document.hidden && hero.getBoundingClientRect().bottom > 0) showSlide(slide + 1);
    }, 18000);
}
function bindSky() {
  showSlide(slide);
  $('#sky-toggle').onclick = () => {
    playing = !playing;
    showSlide(slide);
  };
  $('#sky-prev').onclick = () => showSlide(slide - 1);
  $('#sky-next').onclick = () => showSlide(slide + 1);
  $$('[data-scene]').forEach((b) => (b.onclick = () => showSlide(Number(b.dataset.scene))));
}
reduce.addEventListener('change', () => {
  if (reduce.matches) {
    playing = false;
    showSlide(slide);
  }
});
function heroMarkup() {
  return `<section class="sky" aria-label="星渊画廊">
    <div class="sky-picture"></div><div class="sky-mist"></div><div class="sky-dust"></div>
    <div class="sky-text">
      <div class="kicker">${ic('crystal')} SKIRK MONITOR <i></i></div>
      <h1>星海无声，<em>万物有讯。</em></h1>
      <p>深渊之上，守望每一次心跳。</p>
      <div class="gallery">
        <button id="sky-prev" aria-label="上一张">${ic('back')}</button>
        ${slides.map((_, i) => `<button data-scene="${i}" aria-label="第 ${i + 1} 张"></button>`).join('')}
        <button id="sky-next" aria-label="下一张">${ic('chevron')}</button>
        <button id="sky-toggle" aria-label="暂停轮播"></button>
      </div>
    </div>
  </section>`;
}

function stopGallery() {
  clearInterval(timer);
}
function resumeGallery() {
  showSlide(slide);
}

export { stopGallery, heroMarkup, bindSky, resumeGallery };
