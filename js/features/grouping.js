import { normalizedColorDistanceSq } from "../utils/color.js";

function findOrCreateColorGroup(color, groups, rTolerance, gTolerance, bTolerance) {
  let bestIndex = -1;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let i = 0; i < groups.length; i += 1) {
    const distance = normalizedColorDistanceSq(color, groups[i], rTolerance, gTolerance, bTolerance);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }

  if (bestIndex !== -1 && bestDistance <= 1) {
    const group = groups[bestIndex];
    group.count += 1;
    const mix = 1 / group.count;
    group.r += (color.r - group.r) * mix;
    group.g += (color.g - group.g) * mix;
    group.b += (color.b - group.b) * mix;
    return bestIndex;
  }

  groups.push({ r: color.r, g: color.g, b: color.b, count: 1 });
  return groups.length - 1;
}

export function buildColorGroups(sampleData, gridWidth, gridHeight, rStep, gStep, bStep) {
  const groupIds = new Array(gridWidth * gridHeight);
  const groups = [];

  for (let y = 0; y < gridHeight; y += 1) {
    for (let x = 0; x < gridWidth; x += 1) {
      const idx = (y * gridWidth + x) * 4;
      const color = { r: sampleData[idx], g: sampleData[idx + 1], b: sampleData[idx + 2] };
      const groupId = findOrCreateColorGroup(color, groups, rStep, gStep, bStep);
      groupIds[y * gridWidth + x] = groupId;
    }
  }

  return { groupIds, groups };
}
