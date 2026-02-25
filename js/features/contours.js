function interpolateIsoPoint(x1, y1, v1, x2, y2, v2, isoValue) {
  if (v1 === v2) {
    return { x: (x1 + x2) * 0.5, y: (y1 + y2) * 0.5 };
  }
  const t = Math.max(0, Math.min(1, (isoValue - v1) / (v2 - v1)));
  return {
    x: x1 + (x2 - x1) * t,
    y: y1 + (y2 - y1) * t,
  };
}

function getMarchingSquareSegments(caseIndex, centerAbove) {
  switch (caseIndex) {
    case 0:
    case 15:
      return [];
    case 1:
      return [[3, 2]];
    case 2:
      return [[2, 1]];
    case 3:
      return [[3, 1]];
    case 4:
      return [[0, 1]];
    case 5:
      return centerAbove ? [[0, 1], [2, 3]] : [[0, 3], [2, 1]];
    case 6:
      return [[0, 2]];
    case 7:
      return [[0, 3]];
    case 8:
      return [[0, 3]];
    case 9:
      return [[0, 2]];
    case 10:
      return centerAbove ? [[0, 3], [1, 2]] : [[0, 1], [2, 3]];
    case 11:
      return [[0, 1]];
    case 12:
      return [[3, 1]];
    case 13:
      return [[2, 1]];
    case 14:
      return [[3, 2]];
    default:
      return [];
  }
}

export function drawRasterContours(ctx, groupIds, gridWidth, gridHeight, offsetX, offsetY, cellW, cellH) {
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 1;
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  ctx.beginPath();

  for (let y = 0; y < gridHeight; y += 1) {
    for (let x = 0; x < gridWidth; x += 1) {
      const current = groupIds[y * gridWidth + x];

      if (x === 0) {
        const x0 = offsetX + x * cellW;
        const y0 = offsetY + y * cellH;
        const y1 = offsetY + (y + 1) * cellH;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0, y1);
      }

      if (y === 0) {
        const y0 = offsetY + y * cellH;
        const x0 = offsetX + x * cellW;
        const x1 = offsetX + (x + 1) * cellW;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y0);
      }

      if (x === gridWidth - 1 || current !== groupIds[y * gridWidth + (x + 1)]) {
        const x1 = offsetX + (x + 1) * cellW;
        const y0 = offsetY + y * cellH;
        const y1 = offsetY + (y + 1) * cellH;
        ctx.moveTo(x1, y0);
        ctx.lineTo(x1, y1);
      }

      if (y === gridHeight - 1 || current !== groupIds[(y + 1) * gridWidth + x]) {
        const y1 = offsetY + (y + 1) * cellH;
        const x0 = offsetX + x * cellW;
        const x1 = offsetX + (x + 1) * cellW;
        ctx.moveTo(x0, y1);
        ctx.lineTo(x1, y1);
      }
    }
  }

  ctx.stroke();
}

export function drawMarchingSquaresContours(
  ctx,
  groupIds,
  groupCount,
  gridWidth,
  gridHeight,
  offsetX,
  offsetY,
  cellW,
  cellH
) {
  const isoValue = 0.5;
  const vertexWidth = gridWidth + 1;
  const vertexHeight = gridHeight + 1;
  const vertexValues = new Float32Array(vertexWidth * vertexHeight);

  ctx.strokeStyle = "#111";
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();

  for (let groupId = 0; groupId < groupCount; groupId += 1) {
    for (let vy = 0; vy < vertexHeight; vy += 1) {
      for (let vx = 0; vx < vertexWidth; vx += 1) {
        let sum = 0;
        let count = 0;

        for (let sy = vy - 1; sy <= vy; sy += 1) {
          if (sy < 0 || sy >= gridHeight) {
            continue;
          }
          for (let sx = vx - 1; sx <= vx; sx += 1) {
            if (sx < 0 || sx >= gridWidth) {
              continue;
            }
            const idx = sy * gridWidth + sx;
            sum += groupIds[idx] === groupId ? 1 : 0;
            count += 1;
          }
        }

        vertexValues[vy * vertexWidth + vx] = count > 0 ? sum / count : 0;
      }
    }

    for (let y = 0; y < gridHeight; y += 1) {
      for (let x = 0; x < gridWidth; x += 1) {
        const tl = vertexValues[y * vertexWidth + x];
        const tr = vertexValues[y * vertexWidth + (x + 1)];
        const br = vertexValues[(y + 1) * vertexWidth + (x + 1)];
        const bl = vertexValues[(y + 1) * vertexWidth + x];

        const caseIndex =
          (tl >= isoValue ? 8 : 0) |
          (tr >= isoValue ? 4 : 0) |
          (br >= isoValue ? 2 : 0) |
          (bl >= isoValue ? 1 : 0);

        if (caseIndex === 0 || caseIndex === 15) {
          continue;
        }

        const x0 = offsetX + x * cellW;
        const x1 = offsetX + (x + 1) * cellW;
        const y0 = offsetY + y * cellH;
        const y1 = offsetY + (y + 1) * cellH;

        const edgePoints = [
          interpolateIsoPoint(x0, y0, tl, x1, y0, tr, isoValue),
          interpolateIsoPoint(x1, y0, tr, x1, y1, br, isoValue),
          interpolateIsoPoint(x1, y1, br, x0, y1, bl, isoValue),
          interpolateIsoPoint(x0, y1, bl, x0, y0, tl, isoValue),
        ];

        const centerAbove = (tl + tr + br + bl) * 0.25 >= isoValue;
        const segments = getMarchingSquareSegments(caseIndex, centerAbove);
        for (let i = 0; i < segments.length; i += 1) {
          const [edgeA, edgeB] = segments[i];
          const p1 = edgePoints[edgeA];
          const p2 = edgePoints[edgeB];
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
        }
      }
    }
  }

  ctx.stroke();
}
