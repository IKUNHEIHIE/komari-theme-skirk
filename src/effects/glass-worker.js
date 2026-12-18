import { lensPixels } from './liquid-glass.js';

// A single, slightly downsampled cover image supplies the frost for all visible lenses.
let source, paper;
const shapes = new Map();
function wallpaper(width, height) {
  if (paper?.width === width && paper.height === height) return paper.data;
  const ctx = new OffscreenCanvas(width, height).getContext('2d');
  const ratio = Math.max(width / source.width, height / source.height);
  const w = source.width * ratio, h = source.height * ratio;
  if ('filter' in ctx) ctx.filter = 'blur(1px)';
  ctx.drawImage(source, (width - w) / 2, (height - h) * 0.3, w, h);
  paper = ctx.getImageData(0, 0, width, height);
  return paper.data;
}

function render({ x, y, width, height, radius, kind }, scale, pixels) {
  const card = kind === 'node';
  const key = [width, height, radius, kind, scale].join('/');
  let map = shapes.get(key);
  if (!map) {
    map = lensPixels({
      width, height, radius, curvature: 4, specular: 1, specularWidth: card ? 3.5 : 2,
      bezel: card ? 0.16 : kind === 'panel' ? 0.25 : 0.65,
    }, scale);
    if (shapes.size >= 12) shapes.delete(shapes.keys().next().value);
    shapes.set(key, map);
  }
  const w = map.width, h = map.height;
  const output = new ImageData(w, h);
  const data = output.data, field = map.data;
  const bend = (card ? 49 : kind === 'panel' ? 32 : 28) * scale / 127;
  const left = Math.round(x * scale), top = Math.round(y * scale);
  for (let row = 0, i = 0; row < h; row++) {
    for (let col = 0; col < w; col++, i += 4) {
      if (!field[i + 3]) continue;
      const u = Math.round(left + col + (field[i] - 128) * bend);
      const v = Math.round(top + row + (field[i + 1] - 128) * bend);
      if (u < 0 || u >= paper.width || v < 0 || v >= paper.height) continue;
      const p = (v * paper.width + u) * 4;
      const shine = 2 * (field[i + 2] - 128);
      // Reproduce the node rim mask in the texture. Keep live text and graphs clear.
      const inset = Math.min(col, row, w - col - 1, h - row - 1) / scale;
      const edge = Math.max(0, Math.min(1, (36 - inset) / 28));
      const strength = card ? 0.108 + edge * 0.205 : kind === 'panel' ? 0.135 : 0.1;
      data[i] = pixels[p] + shine;
      data[i + 1] = pixels[p + 1] + shine;
      data[i + 2] = pixels[p + 2] + shine;
      data[i + 3] = field[i + 3] * strength;
    }
  }
  return output;
}

// Encode once off the UI thread. Both sides of a slide can share the same
// decoded image, including WebKit where cloning a canvas loses its pixels.
async function texture(image) {
  const canvas = new OffscreenCanvas(image.width, image.height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.94 });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

self.onmessage = async ({ data }) => {
  if (data.image) {
    source?.close();
    source = data.image;
    paper = null;
    return;
  }
  try {
    const { width, height, scale, lenses } = data;
    const pixels = wallpaper(Math.round(width * scale), Math.round(height * scale));
    const images = lenses.map((box) => texture(render(box, scale, pixels)));
    self.postMessage(await Promise.all(images));
  } catch {
    self.postMessage(null);
  }
};
