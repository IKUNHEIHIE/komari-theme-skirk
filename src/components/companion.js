import { ic } from './icons.js';
import { $, clamp, ASSET, reduce } from '../core/ui.js';
import { state, historyPoints } from '../core/store.js';
import { pct } from '../core/format.js';

let updateCompanion = () => {},
  onPresence = () => {};
function setupCompanion() {
  const key = 'skirk-monitor-companion';
  const prefs = {};
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
      prefs.x = saved.x;
      prefs.y = saved.y;
    }
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {}
  };
  document.body.insertAdjacentHTML(
    'beforeend',
    `<aside id="companion" aria-label="丝柯克">
    <button id="pet" aria-label="查看节点状态，可拖动" aria-controls="pet-menu" aria-expanded="false"><span class="pet-motion"><span class="companion-art"></span></span><span class="sleep-mark" aria-hidden="true">Z<span>z</span></span><i></i></button>
    <div id="pet-menu" hidden>
      <strong>丝柯克</strong><span id="pet-greeting"></span><p id="pet-line"></p><div id="pet-summary"></div>
      <div class="pet-actions"><button id="pet-face">换表情</button><button id="pet-top">${ic('up')}回到顶部</button></div>
    </div>
    <div id="pet-speech" hidden></div></aside>`,
  );
  const panel = $('#companion'),
    pet = $('#pet'),
    menu = $('#pet-menu'),
    speech = $('#pet-speech');
  let drag = null,
    manual = 0,
    timeout,
    suppress = false;
  function dock() {
    const sky = document.querySelector('.hero-track:not([inert]) .sky');
    const r = sky?.getBoundingClientRect();
    const active = !Number.isFinite(prefs.x) && r && r.bottom > 190;
    panel.classList.toggle('docked', Boolean(active));
    if (active) {
      panel.style.setProperty('--dock-x', document.documentElement.clientWidth - r.right + 16 + 'px');
      panel.style.setProperty('--dock-y', scrollY + r.bottom - panel.offsetWidth - 10 + 'px');
    }
  }
  function place(x, y) {
    panel.classList.remove('docked');
    panel.style.left = clamp(x, 4, document.documentElement.clientWidth - panel.offsetWidth - 4) + 'px';
    panel.style.top = clamp(y, 4, innerHeight - panel.offsetHeight - 4) + 'px';
  }
  function align() {
    dock();
    if (Number.isFinite(prefs.x) && Number.isFinite(prefs.y)) place(prefs.x, prefs.y);
    else {
      panel.style.left = '';
      panel.style.top = '';
    }
    const r = pet.getBoundingClientRect();
    if (!menu.hidden) {
      menu.style.left = clamp(r.right - menu.offsetWidth, 8, innerWidth - menu.offsetWidth - 8) + 'px';
      menu.style.top =
        clamp(
          r.top > menu.offsetHeight + 16 ? r.top - menu.offsetHeight - 8 : r.bottom + 8,
          8,
          innerHeight - menu.offsetHeight - 8,
        ) + 'px';
    }
    if (!speech.hidden) {
      const w = speech.offsetWidth,
        h = speech.offsetHeight,
        center = r.left + r.width / 2;
      const left = clamp(center - w / 2, 8, document.documentElement.clientWidth - w - 8);
      const below = r.top < h + 22;
      speech.classList.toggle('below', below);
      speech.style.left = left + 'px';
      speech.style.top = clamp(below ? r.bottom + 14 : r.top - h - 14, 8, innerHeight - h - 8) + 'px';
      speech.style.setProperty('--tip', clamp(center - left, 18, w - 18) + 'px');
    }
  }
  function toggle(open) {
    menu.hidden = !open;
    dismissSpeech();
    restartRest();
    pet.setAttribute('aria-expanded', String(open));
    align();
  }
  // Adapted from the novel CMS companion: retain the last image until the
  // requested face has loaded and dismiss stale callbacks after a fast change.
  const artwork = $('.companion-art', pet);
  const pictures = new Map();
  let shownFace = 0;
  function showFace(number) {
    if (shownFace === number) return;
    shownFace = number;
    function reveal() {
      if (number !== shownFace) return;
      for (const [id, picture] of pictures) picture.classList.toggle('is-current', id === number);
      pet.dataset.face = number;
    }
    const existing = pictures.get(number);
    if (existing) {
      if (existing.naturalWidth) reveal();
      else existing.onload = reveal;
      return;
    }
    const picture = new Image();
    picture.alt = '';
    picture.draggable = false;
    picture.onload = reveal;
    picture.onerror = () => {
      pictures.delete(number);
      picture.remove();
      if (shownFace === number) shownFace = 0;
    };
    pictures.set(number, picture);
    artwork.append(picture);
    picture.src = ASSET + 'skirk-' + number + '.webp';
  }
  const greetings = {
    dawn: ['早安，晨光已经落在星海上了。', '早安，今天也一起守望吧。'],
    day: ['日安，今天想看看哪台节点？', '日安，记得让眼睛休息一下。'],
    dusk: ['傍晚好，窗外的晚霞也这么美吗？', '晚霞来了，今天辛苦了。'],
    night: ['夜深了，记得早点休息。', '晚上好，今夜的星海很安静。'],
  };
  const baseFace = () => manual || (panel.dataset.mood === 'warn' ? 2 : 1);
  let sleepTimer,
    expressionTimer,
    lastGreeting = 0,
    lastActivity = 0;
  function dismissSpeech() {
    clearTimeout(timeout);
    speech.hidden = true;
  }
  function speak(text) {
    if (!menu.hidden || document.hidden || drag || !$('#phase-picker').hidden) return;
    clearTimeout(timeout);
    speech.textContent = text;
    speech.hidden = false;
    align();
    timeout = setTimeout(dismissSpeech, 3600);
  }
  function syncMotion() {
    panel.classList.toggle('idle', !document.hidden && !drag && menu.hidden && !reduce.matches);
  }
  function temporaryFace(id) {
    clearTimeout(expressionTimer);
    showFace(id);
    expressionTimer = setTimeout(() => {
      expressionTimer = 0;
      if (!panel.classList.contains('sleeping')) showFace(baseFace());
    }, 3600);
  }
  function rest() {
    sleepTimer = 0;
    if (document.hidden || drag || !menu.hidden || reduce.matches) return;
    const remaining = 90000 - (Date.now() - lastActivity);
    if (remaining > 0) {
      sleepTimer = setTimeout(rest, remaining);
      return;
    }
    dismissSpeech();
    panel.classList.add('sleeping');
    showFace(3);
  }
  function wake() {
    lastActivity = Date.now();
    if (panel.classList.contains('sleeping')) {
      panel.classList.remove('sleeping');
      showFace(baseFace());
    }
    if (!sleepTimer && !reduce.matches && !document.hidden) sleepTimer = setTimeout(rest, 90000);
  }
  function restartRest() {
    clearTimeout(sleepTimer);
    sleepTimer = 0;
    syncMotion();
    wake();
  }
  function greet() {
    if (
      document.hidden ||
      drag ||
      !menu.hidden ||
      Date.now() - lastGreeting < 6000 ||
      !speech.hidden ||
      !$('#phase-picker').hidden
    )
      return;
    lastGreeting = Date.now();
    wake();
    const lines = greetings[skirkDaylight.localPhase().id];
    const choices = lines.filter((line) => line !== speech.textContent);
    speak(choices[Math.floor(Math.random() * choices.length)]);
    if (!reduce.matches) {
      temporaryFace(shownFace === 1 ? 4 : 1);
      artwork.animate(
        [
          { rotate: '0deg' },
          { rotate: '-7deg' },
          { rotate: '5deg' },
          { rotate: '-2deg' },
          { rotate: '0deg' },
        ],
        { duration: 740, easing: 'ease-in-out' },
      );
    }
  }
  pet.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch' && !e.buttons) greet();
  });
  pet.addEventListener('focus', () => {
    if (pet.matches(':focus-visible')) greet();
  });
  pet.addEventListener('blur', dismissSpeech);
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel']) {
    document.addEventListener(type, wake, { passive: true, capture: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) dismissSpeech();
    restartRest();
  });
  reduce.addEventListener('change', restartRest);
  // Only compare consecutive live samples. A reconnect or a first visit
  // establishes a baseline and must not look like a recovery.
  let lastOnline = null;
  onPresence = (online) => {
    const before = lastOnline;
    lastOnline = online;
    if (!before || !online || document.hidden || drag || !menu.hidden) return;
    let restored = 0,
      lost = 0;
    for (const { uuid } of state.nodes) {
      if (online.has(uuid) && !before.has(uuid)) restored++;
      if (!online.has(uuid) && before.has(uuid)) lost++;
    }
    if (!restored && !lost) return;
    wake();
    if (restored) {
      speak(lost ? `${restored} 台恢复在线，${lost} 台离线。` : `有 ${restored} 台节点恢复在线了！`);
      if (!reduce.matches) {
        temporaryFace(4);
        $('.pet-motion', pet).animate(
          [
            { transform: 'translateY(0)', offset: 0, easing: 'ease-out' },
            { transform: 'translateY(-17%)', offset: 0.38, easing: 'ease-in' },
            { transform: 'translateY(0)', offset: 0.73, easing: 'ease-out' },
            { transform: 'translateY(-4%)', offset: 0.85, easing: 'ease-in' },
            { transform: 'translateY(0)' },
          ],
          { duration: 660 },
        );
      }
    } else speak(`有 ${lost} 台节点离线了，去看看吧。`);
  };
  updateCompanion = () => {
    const s = historyPoints.at(-1);
    const count = state.nodes.length;
    const live = state.connection === 'live' || state.connection === 'demo';
    const missing = count - (s?.count ?? 0);
    const mood = !live || !s || !count ? 'wait' : missing ? 'warn' : 'fine';
    if (mood !== panel.dataset.mood) panel.dataset.mood = mood;
    if (!expressionTimer && !panel.classList.contains('sleeping')) showFace(baseFace());
    if (menu.hidden) return;
    const phase = skirkDaylight.localPhase().id;
    $('#pet-greeting').textContent = { dawn: '早安', day: '日安', dusk: '傍晚好', night: '晚上好' }[phase];
    $('#pet-line').textContent =
      mood === 'wait'
        ? '等待新的监控数据。'
        : missing
          ? `${missing} 台节点离线了，去检查一下吧。`
          : '今日的深渊格外平静。';
    $('#pet-summary').textContent = s
      ? `${live ? '' : '上次采样 · '}${s.count}/${count} 在线 · CPU ${pct(s.cpu)}`
      : '尚未收到采样';
    align();
  };
  pet.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const r = pet.getBoundingClientRect();
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      fx: (e.clientX - r.left) / r.width,
      fy: (e.clientY - r.top) / r.height,
    };
    dismissSpeech();
    syncMotion();
    suppress = false;
    pet.setPointerCapture(e.pointerId);
  };
  pet.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!suppress && Math.hypot(dx, dy) < 6) return;
    if (!suppress) toggle(false);
    suppress = true;
    panel.classList.remove('docked');
    place(e.clientX - drag.fx * panel.offsetWidth, e.clientY - drag.fy * panel.offsetHeight);
  };
  pet.onlostpointercapture = () => {
    if (drag && suppress) {
      prefs.x = panel.offsetLeft;
      prefs.y = panel.offsetTop;
      save();
    }
    drag = null;
    restartRest();
  };
  pet.onclick = (e) => {
    if (suppress && e.detail) {
      suppress = false;
      return;
    }
    toggle(menu.hidden);
    updateCompanion();
  };
  $('#pet-face').onclick = () => {
    clearTimeout(expressionTimer);
    expressionTimer = 0;
    manual = (shownFace % 4) + 1;
    updateCompanion();
  };
  $('#pet-top').onclick = () => {
    toggle(false);
    pet.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: reduce.matches ? 'instant' : 'smooth' });
  };
  document.addEventListener('pointerdown', (e) => {
    if (!panel.contains(e.target) && (!menu.hidden || !speech.hidden)) toggle(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      toggle(false);
      pet.focus();
    }
  });
  addEventListener('resize', align);
  addEventListener(
    'scroll',
    () => {
      if (!drag) align();
    },
    { passive: true },
  );
  new ResizeObserver(align).observe(document.querySelector('#view'));
  new MutationObserver(align).observe(document.querySelector('#view'), {
    childList: true,
    attributes: true,
    attributeFilter: ['data-mode'],
  });
  align();
  updateCompanion();
  restartRest();
}

export { onPresence, setupCompanion, updateCompanion };
