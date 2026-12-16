// Elastic interactions from the storefront. The button remains the hit target.
import {createSpring, reducedMotion} from './liquid-glass.js';

export function elasticButton(button, surface) {
  const events = new AbortController();
  const on = (type, callback) => button.addEventListener(type, callback, {signal: events.signal});
  let frame = 0, releasePending = false;
  const paint = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  // The faster pressure spring deliberately crosses the rest position on release.
  const pressure = createSpring(0, paint, {stiffness: 560, damping: 15});
  const hover = createSpring(0, paint, {stiffness: 370, damping: 23});
  const horizontal = createSpring(0, paint, {stiffness: 310, damping: 23});
  const vertical = createSpring(0, paint, {stiffness: 310, damping: 23});
  const springs = [pressure, hover, horizontal, vertical];

  function draw() {
    frame = 0;
    const width = button.offsetWidth, height = button.offsetHeight;
    const p = pressure.value, lift = hover.value;
    // Let even a one-frame tap reach visible compression on a busy browser.
    // The native click is independent and never waits for animation.
    if (releasePending && p >= .85) {
      releasePending = false;
      pressure.set(0);
    }
    const dx = horizontal.value, dy = vertical.value;
    const grow = Math.min(12, width * .095) * p + Math.min(5, width * .045) * lift;
    const stretch = height * (.078 * lift - .17 * p);
    // The optical map, tint and shadow move together. Never scale the sampled image.
    surface.setDelta({
      x: dx * 2.7 - grow / 2, y: dy * 2 - stretch / 2,
      w: grow, h: stretch,
    });
    surface.glass?.update({refraction: surface.optics.refraction * (1 + .12 * lift - .22 * p)});
    // draw() already runs inside rAF. Apply the new clipping path in this frame too.
    surface.glass?.flush();
    surface.tint.style.setProperty("--reflection", (63 - dx * 32) + "%");
    surface.tint.style.setProperty("--intensity", .55 + .28 * lift + .12 * p);
    button.style.setProperty("--label-offset", `translate(${dx * 1.6}px, ${dy + p}px) scale(${1 + .02 * lift - .05 * p})`);
  }

  function follow(event) {
    if (reducedMotion.matches || button.disabled) return;
    const rect = button.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const unit = n => Math.max(-1, Math.min(1, n * 2 - 1));
    horizontal.set(unit((event.clientX - rect.left) / rect.width));
    vertical.set(unit((event.clientY - rect.top) / rect.height));
  }
  function press() {
    if (reducedMotion.matches || button.disabled) return;
    releasePending = false;
    pressure.set(1);
  }
  function release() {
    if (pressure.target !== 1) return;
    releasePending = pressure.value < .85;
    if (!releasePending) pressure.set(0);
  }
  function leave() {
    release();
    hover.set(0);
    horizontal.set(0);
    vertical.set(0);
  }
  on("pointerenter", e => {
    if (!reducedMotion.matches && e.pointerType !== "touch" && !button.disabled) {
      hover.set(1);
      follow(e);
    }
  });
  on("pointermove", follow);
  on("pointerdown", e => {
    if (e.isPrimary && e.button === 0) {
      follow(e);
      press();
    }
  });
  on("pointerup", release);
  on("pointercancel", leave);
  on("pointerleave", leave);
  on("blur", leave);
  on("keydown", e => {
    if (!e.repeat && (e.key === " " || e.key === "Enter")) press();
  });
  on("keyup", e => {
    if (e.key === " " || e.key === "Enter") release();
  });

  return () => {
    events.abort();
    springs.forEach(spring => spring.stop());
    cancelAnimationFrame(frame);
  };
}
