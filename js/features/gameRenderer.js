import { drawRasterContours } from './contours.js';

function geometry(template) {
  const scale = Math.min(1024 / template.width, 1024 / template.height);
  return { scale, x: (1024 - template.width * scale) / 2, y: (1024 - template.height * scale) / 2 };
}

export function hitTest(template, point, view) {
  const { scale, x, y } = geometry(template);
  const px = (point.x - 512 - view.x) / view.zoom + 512;
  const py = (point.y - 512 - view.y) / view.zoom + 512;
  const column = Math.floor((px - x) / scale);
  const row = Math.floor((py - y) / scale);
  if (column < 0 || row < 0 || column >= template.width || row >= template.height) return null;
  return template.fields[template.fieldIds[row * template.width + column]];
}

export function drawGame(ctx, template, filled, selectedColor, preview, view) {
  const { scale, x, y } = geometry(template);
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.save();
  ctx.translate(512 + view.x, 512 + view.y);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-512, -512);
  for (const field of template.fields) {
    const rgb = template.palette[field.colorId];
    ctx.fillStyle = preview || filled.has(field.id) ? `rgb(${rgb.join(',')})` : field.colorId === selectedColor ? '#e9f0e5' : '#fffef9';
    for (const cell of field.cells) {
      const left = x + (cell % template.width) * scale;
      const top = y + Math.floor(cell / template.width) * scale;
      ctx.fillRect(left, top, scale + 0.1, scale + 0.1);
    }
  }
  // Contours are always drawn after fills, using the same cells as hit testing.
  drawRasterContours(ctx, template.fieldIds, template.width, template.height, x, y, scale, scale);
  if (!preview) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.min(18, scale * 0.75)}px sans-serif`;
    for (const field of template.fields) {
      if (filled.has(field.id)) continue;
      const cell = field.labelCell;
      ctx.fillStyle = '#273529';
      ctx.fillText(String(field.colorId + 1), x + (cell % template.width + 0.5) * scale, y + (Math.floor(cell / template.width) + 0.5) * scale, scale * 0.9);
    }
  }
  ctx.restore();
}
