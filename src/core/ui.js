const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));

// Phones, including landscape, share a compositor-friendly glass treatment.
export const mobile = matchMedia('(max-width: 820px), (pointer: coarse)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pages = { list: '总览', stats: '统计', network: '网络' };

const ASSET = new URL('./', import.meta.url).href;
const preview = document.documentElement.hasAttribute('data-preview');
function setText(el, value) {
  const text = String(value);
  if (el.textContent !== text) el.textContent = text;
}
function setAttr(el, name, value) {
  if (el.getAttribute(name) !== String(value)) el.setAttribute(name, value);
}
function frameHandler(callback) {
  let frame = 0,
    last;
  function run() {
    frame = 0;
    callback(last);
    last = null;
  }
  function handler(event) {
    last = event;
    if (!frame) frame = requestAnimationFrame(run);
  }
  handler.cancel = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = null;
  };
  return handler;
}

export { preview, $, clamp, ASSET, $$, frameHandler, reduce, setAttr, setText, pages };
