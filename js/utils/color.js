export function toGrayscaleValue(r, g, b) {
  return Math.round(r * 0.299 + g * 0.587 + b * 0.114);
}

export function toHexColor(r, g, b) {
  const toHex = (value) => value.toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function normalizedColorDistanceSq(color, group, rTolerance, gTolerance, bTolerance) {
  const dr = (color.r - group.r) / rTolerance;
  const dg = (color.g - group.g) / gTolerance;
  const db = (color.b - group.b) / bTolerance;
  return dr * dr + dg * dg + db * db;
}
