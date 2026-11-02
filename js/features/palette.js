// Weighted median cut keeps palette generation deterministic and bounded.
export function buildPalette(data, limit) {
  const histogram = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255;
    const rgb = [0, 1, 2].map((c) => Math.round(data[i + c] * alpha + 255 * (1 - alpha)));
    const key = rgb.map((v) => v >> 3).join(',');
    const entry = histogram.get(key);
    if (entry) { entry.count++; rgb.forEach((v, c) => { entry.sum[c] += v; }); }
    else histogram.set(key, { sum: rgb, count: 1 });
  }
  const colors = [...histogram.values()].map(({ sum, count }) => ({ rgb: sum.map((v) => v / count), count }));
  const describe = (items) => {
    const ranges = [0, 1, 2].map((c) => {
      let lo = 255; let hi = 0;
      for (const item of items) { lo = Math.min(lo, item.rgb[c]); hi = Math.max(hi, item.rgb[c]); }
      return hi - lo;
    });
    const axis = ranges.indexOf(Math.max(...ranges));
    return { items, axis, score: items.length > 1 ? ranges[axis] * items.reduce((n, v) => n + v.count, 0) : -1 };
  };
  const boxes = [describe(colors)];
  while (boxes.length < limit) {
    boxes.sort((a, b) => b.score - a.score);
    if (boxes[0].score <= 0) break;
    const { items, axis } = boxes.shift();
    items.sort((a, b) => a.rgb[axis] - b.rgb[axis]);
    const half = items.reduce((n, v) => n + v.count, 0) / 2;
    let sum = 0; let split = 0;
    while (split < items.length - 1 && sum < half) sum += items[split++].count;
    boxes.push(describe(items.slice(0, split)), describe(items.slice(split)));
  }
  return boxes.map(({ items }) => {
    const count = items.reduce((n, v) => n + v.count, 0);
    return items.reduce((sum, v) => sum.map((n, c) => n + v.rgb[c] * v.count), [0, 0, 0]).map((v) => Math.round(v / count));
  }).sort((a, b) => a.reduce((n, v) => n + v, 0) - b.reduce((n, v) => n + v, 0));
}

export function assignPalette(data, palette) {
  const ids = new Uint16Array(data.length / 4);
  for (let i = 0; i < ids.length; i++) {
    const alpha = data[i * 4 + 3] / 255;
    const rgb = [0, 1, 2].map((c) => data[i * 4 + c] * alpha + 255 * (1 - alpha));
    let best = Infinity;
    palette.forEach((color, id) => {
      const distance = color.reduce((n, v, c) => n + (v - rgb[c]) ** 2, 0);
      if (distance < best) { best = distance; ids[i] = id; }
    });
  }
  return ids;
}
