import { buildPalette, assignPalette } from './palette.js';
import { buildRegions, simplifySmallRegions } from './regions.js?v=3';

export function createTemplate(img, colorCount, detail) {
  const scale = Math.min(1, 96 / Math.max(img.width, img.height)) * (16 / detail);
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const sample = document.createElement('canvas');
  sample.width = width; sample.height = height;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const palette = buildPalette(data, colorCount);
  const colorIds = simplifySmallRegions(assignPalette(data, palette), width, height);
  return { version: 2, width, height, palette, colorIds, ...buildRegions(colorIds, width, height) };
}
