export function simplifySmallRegions(colorIds, width, height, minimumSize = 8) {
  const result = new Uint16Array(colorIds);
  for (let pass = 0; pass < 4; pass++) {
    const { fields, fieldIds } = buildRegions(result, width, height);
    let changes = 0;
    for (const field of fields) {
      if (field.cells.length >= minimumSize) continue;
      const votes = new Map();
      for (const cell of field.cells) {
        const x = cell % width; const y = Math.floor(cell / width);
        const neighbors = [];
        if (x > 0) neighbors.push(cell - 1);
        if (x + 1 < width) neighbors.push(cell + 1);
        if (y > 0) neighbors.push(cell - width);
        if (y + 1 < height) neighbors.push(cell + width);
        for (const next of neighbors) {
          const neighbor = fields[fieldIds[next]];
          // Strictly larger destinations avoid swapping equal-sized islands.
          if (neighbor.cells.length > field.cells.length) votes.set(neighbor.colorId, (votes.get(neighbor.colorId) || 0) + 1);
        }
      }
      const target = [...votes].sort((a, b) => b[1] - a[1])[0];
      if (target) { for (const cell of field.cells) result[cell] = target[0]; changes++; }
    }
    if (!changes) break;
  }
  return result;
}

export function buildRegions(colorIds, width, height) {
  const fieldIds = new Int32Array(colorIds.length).fill(-1);
  const fields = [];
  for (let start = 0; start < colorIds.length; start++) {
    if (fieldIds[start] !== -1) continue;
    const id = fields.length;
    const colorId = colorIds[start];
    const cells = [start];
    fieldIds[start] = id;
    let sumX = 0; let sumY = 0;
    for (let head = 0; head < cells.length; head++) {
      const cell = cells[head];
      const x = cell % width; const y = Math.floor(cell / width);
      sumX += x; sumY += y;
      const neighbors = [];
      if (x > 0) neighbors.push(cell - 1);
      if (x + 1 < width) neighbors.push(cell + 1);
      if (y > 0) neighbors.push(cell - width);
      if (y + 1 < height) neighbors.push(cell + width);
      for (const next of neighbors) {
        if (fieldIds[next] === -1 && colorIds[next] === colorId) {
          fieldIds[next] = id;
          cells.push(next);
        }
      }
    }
    // Snap the centroid to an actual member cell, including concave fields.
    const cx = sumX / cells.length; const cy = sumY / cells.length;
    let labelCell = start; let best = Infinity;
    for (const cell of cells) {
      const distance = (cell % width - cx) ** 2 + (Math.floor(cell / width) - cy) ** 2;
      if (distance < best) { best = distance; labelCell = cell; }
    }
    fields.push({ id, colorId, cells, labelCell });
  }
  return { fieldIds, fields };
}
