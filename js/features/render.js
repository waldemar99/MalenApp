import { buildColorGroups } from "./grouping.js";
import { drawMarchingSquaresContours, drawRasterContours } from "./contours.js";
import { toGrayscaleValue } from "../utils/color.js";

export function drawGroupedPixelFields({
  ctx,
  canvas,
  img,
  pixelSize,
  rStep,
  gStep,
  bStep,
  contourMode,
  isGrayscale,
  selectedGroupIds,
}) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const fitScale = Math.min(canvas.width / img.width, canvas.height / img.height);
  const drawWidth = Math.max(1, Math.floor(img.width * fitScale));
  const drawHeight = Math.max(1, Math.floor(img.height * fitScale));
  const offsetX = Math.floor((canvas.width - drawWidth) / 2);
  const offsetY = Math.floor((canvas.height - drawHeight) / 2);

  const gridWidth = Math.max(1, Math.floor(drawWidth / pixelSize));
  const gridHeight = Math.max(1, Math.floor(drawHeight / pixelSize));
  const cellW = drawWidth / gridWidth;
  const cellH = drawHeight / gridHeight;

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = gridWidth;
  sampleCanvas.height = gridHeight;
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (!sampleCtx) {
    throw new Error("Sampling-Context konnte nicht erstellt werden.");
  }

  sampleCtx.imageSmoothingEnabled = false;
  sampleCtx.drawImage(img, 0, 0, gridWidth, gridHeight);
  const sampleData = sampleCtx.getImageData(0, 0, gridWidth, gridHeight).data;

  const { groupIds, groups } = buildColorGroups(sampleData, gridWidth, gridHeight, rStep, gStep, bStep);

  for (let y = 0; y < gridHeight; y += 1) {
    for (let x = 0; x < gridWidth; x += 1) {
      const group = groups[groupIds[y * gridWidth + x]];
      const originalR = Math.round(group.r);
      const originalG = Math.round(group.g);
      const originalB = Math.round(group.b);
      const gray = toGrayscaleValue(originalR, originalG, originalB);
      const displayR = isGrayscale ? gray : originalR;
      const displayG = isGrayscale ? gray : originalG;
      const displayB = isGrayscale ? gray : originalB;
      ctx.fillStyle = `rgb(${displayR},${displayG},${displayB})`;
      ctx.fillRect(offsetX + x * cellW, offsetY + y * cellH, Math.ceil(cellW), Math.ceil(cellH));
    }
  }

  if (contourMode === "raster") {
    drawRasterContours(ctx, groupIds, gridWidth, gridHeight, offsetX, offsetY, cellW, cellH);
  } else {
    drawMarchingSquaresContours(
      ctx,
      groupIds,
      groups.length,
      gridWidth,
      gridHeight,
      offsetX,
      offsetY,
      cellW,
      cellH
    );
  }

  if (selectedGroupIds.size > 0) {
    for (let groupId = 0; groupId < groups.length; groupId += 1) {
      if (!selectedGroupIds.has(groupId)) {
        continue;
      }
      const group = groups[groupId];
      const r = Math.round(group.r);
      const g = Math.round(group.g);
      const b = Math.round(group.b);
      ctx.fillStyle = `rgb(${r},${g},${b})`;

      for (let y = 0; y < gridHeight; y += 1) {
        for (let x = 0; x < gridWidth; x += 1) {
          if (groupIds[y * gridWidth + x] !== groupId) {
            continue;
          }
          const px = offsetX + x * cellW;
          const py = offsetY + y * cellH;
          ctx.fillRect(px, py, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }
  }

  const sortedGroups = groups
    .map((group) => ({
      r: Math.round(group.r),
      g: Math.round(group.g),
      b: Math.round(group.b),
      count: group.count,
    }))
    .sort((a, b) => b.count - a.count);

  const preview = sortedGroups
    .slice(0, 6)
    .map((group) => `${group.r},${group.g},${group.b}: ${group.count}`)
    .join(" | ");

  let revealedCount = 0;
  selectedGroupIds.forEach((groupId) => {
    if (groupId >= 0 && groupId < groups.length) {
      revealedCount += 1;
    }
  });

  const remainingGrayFields = isGrayscale ? Math.max(0, groups.length - revealedCount) : 0;

  return {
    groupInfoText: `Gruppen: ${groups.length}${preview ? ` | Top: ${preview}` : ""}`,
    remainingGrayFields,
    lastRenderState: {
      offsetX,
      offsetY,
      drawWidth,
      drawHeight,
      gridWidth,
      gridHeight,
      cellW,
      cellH,
      groupIds,
      groupColors: groups.map((group) => ({
        r: Math.round(group.r),
        g: Math.round(group.g),
        b: Math.round(group.b),
      })),
    },
  };
}
