const canvas = document.getElementById("canvas");
const imageUpload = document.getElementById("imageUpload");
const pixelSizeInput = document.getElementById("pixelSize");
const rgbStepInput = document.getElementById("rgbStep");
const rStepInput = document.getElementById("rStep");
const gStepInput = document.getElementById("gStep");
const bStepInput = document.getElementById("bStep");
const contourModeInput = document.getElementById("contourMode");
const grayscaleToggleInput = document.getElementById("grayscaleToggle");
const pixelSizeValue = document.getElementById("pixelSizeValue");
const rgbStepValue = document.getElementById("rgbStepValue");
const rStepValue = document.getElementById("rStepValue");
const gStepValue = document.getElementById("gStepValue");
const bStepValue = document.getElementById("bStepValue");
const groupInfo = document.getElementById("groupInfo");
const clickInfo = document.getElementById("clickInfo");
const cursorCounter = document.getElementById("cursorCounter");

if (
  !canvas ||
  !imageUpload ||
  !pixelSizeInput ||
  !rgbStepInput ||
  !rStepInput ||
  !gStepInput ||
  !bStepInput ||
  !contourModeInput ||
  !grayscaleToggleInput ||
  !pixelSizeValue ||
  !rgbStepValue ||
  !rStepValue ||
  !gStepValue ||
  !bStepValue ||
  !groupInfo ||
  !clickInfo ||
  !cursorCounter
) {
  throw new Error("Benötigte DOM-Elemente fehlen. Bitte index.html prüfen.");
}

const ctx = canvas.getContext("2d", { willReadFrequently: true });
if (!ctx) {
  throw new Error("2D-Context konnte nicht erstellt werden.");
}

canvas.width = 1024;
canvas.height = 1024;
canvas.style.width = "640px";
canvas.style.height = "640px";
ctx.imageSmoothingEnabled = false;

let currentImage = null;
let currentObjectUrl = null;
let lastRenderState = null;
const selectedGroupIds = new Set();
let remainingGrayFields = 0;
let isPointerOverCanvas = false;

function updateCursorCounterVisibility() {
  const shouldShow = isPointerOverCanvas && grayscaleToggleInput.checked && Boolean(currentImage);
  cursorCounter.style.display = shouldShow ? "block" : "none";
}

function setCursorCounterPosition(clientX, clientY) {
  cursorCounter.style.left = `${clientX + 12}px`;
  cursorCounter.style.top = `${clientY - 18}px`;
}

function updateCursorCounterValue() {
  cursorCounter.textContent = String(remainingGrayFields);
}

function asStep(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function updateSliderLabels() {
  pixelSizeValue.textContent = String(asStep(pixelSizeInput.value, 10));
  rgbStepValue.textContent = String(asStep(rgbStepInput.value, 32));
  rStepValue.textContent = String(asStep(rStepInput.value, 32));
  gStepValue.textContent = String(asStep(gStepInput.value, 32));
  bStepValue.textContent = String(asStep(bStepInput.value, 32));
}

function syncCommonRgbSliderFromSingleSliders() {
  const r = asStep(rStepInput.value, 32);
  const g = asStep(gStepInput.value, 32);
  const b = asStep(bStepInput.value, 32);
  if (r === g && g === b) {
    rgbStepInput.value = String(r);
  }
}

function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function toGrayscaleValue(r, g, b) {
  return Math.round(r * 0.299 + g * 0.587 + b * 0.114);
}

function toHexColor(r, g, b) {
  const toHex = (value) => value.toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function normalizedColorDistanceSq(color, group, rTolerance, gTolerance, bTolerance) {
  const dr = (color.r - group.r) / rTolerance;
  const dg = (color.g - group.g) / gTolerance;
  const db = (color.b - group.b) / bTolerance;
  return dr * dr + dg * dg + db * db;
}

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

function drawMarchingSquaresContours(groupIds, groupCount, gridWidth, gridHeight, offsetX, offsetY, cellW, cellH) {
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

function drawRasterContours(groupIds, gridWidth, gridHeight, offsetX, offsetY, cellW, cellH) {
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

function drawGroupedPixelFields(img) {
  const pixelSize = asStep(pixelSizeInput.value, 10);
  const rStep = asStep(rStepInput.value, 32);
  const gStep = asStep(gStepInput.value, 32);
  const bStep = asStep(bStepInput.value, 32);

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

  const groupIds = new Array(gridWidth * gridHeight);
  const groups = [];
  const isGrayscale = grayscaleToggleInput.checked;

  for (let y = 0; y < gridHeight; y += 1) {
    for (let x = 0; x < gridWidth; x += 1) {
      const idx = (y * gridWidth + x) * 4;
      const color = { r: sampleData[idx], g: sampleData[idx + 1], b: sampleData[idx + 2] };
      const groupId = findOrCreateColorGroup(color, groups, rStep, gStep, bStep);
      groupIds[y * gridWidth + x] = groupId;
    }
  }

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

  if (contourModeInput.value === "raster") {
    drawRasterContours(groupIds, gridWidth, gridHeight, offsetX, offsetY, cellW, cellH);
  } else {
    drawMarchingSquaresContours(groupIds, groups.length, gridWidth, gridHeight, offsetX, offsetY, cellW, cellH);
  }

  if (selectedGroupIds.size > 0) {
    for (let selectedGroupId = 0; selectedGroupId < groups.length; selectedGroupId += 1) {
      if (!selectedGroupIds.has(selectedGroupId)) {
        continue;
      }
      const selectedGroup = groups[selectedGroupId];
      const sr = Math.round(selectedGroup.r);
      const sg = Math.round(selectedGroup.g);
      const sb = Math.round(selectedGroup.b);
      ctx.fillStyle = `rgb(${sr},${sg},${sb})`;

      for (let y = 0; y < gridHeight; y += 1) {
        for (let x = 0; x < gridWidth; x += 1) {
          if (groupIds[y * gridWidth + x] !== selectedGroupId) {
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

  groupInfo.textContent = `Gruppen: ${groups.length}${preview ? ` | Top: ${preview}` : ""}`;

  let revealedCount = 0;
  selectedGroupIds.forEach((groupId) => {
    if (groupId >= 0 && groupId < groups.length) {
      revealedCount += 1;
    }
  });
  remainingGrayFields = isGrayscale ? Math.max(0, groups.length - revealedCount) : 0;
  updateCursorCounterValue();
  updateCursorCounterVisibility();

  lastRenderState = {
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
  };
}

function render() {
  updateSliderLabels();
  if (!currentImage) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    groupInfo.textContent = "Gruppen: 0";
    clickInfo.textContent = "Feldfarbe: -";
    remainingGrayFields = 0;
    updateCursorCounterValue();
    updateCursorCounterVisibility();
    lastRenderState = null;
    selectedGroupIds.clear();
    return;
  }
  drawGroupedPixelFields(currentImage);
}

imageUpload.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  const nextObjectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(nextObjectUrl);
    currentImage = img;

    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
    }
    currentObjectUrl = nextObjectUrl;

    render();
  } catch (error) {
    URL.revokeObjectURL(nextObjectUrl);
    console.error("Bild konnte nicht geladen oder verarbeitet werden:", error);
  }
});

rgbStepInput.addEventListener("input", () => {
  const value = String(asStep(rgbStepInput.value, 32));
  rStepInput.value = value;
  gStepInput.value = value;
  bStepInput.value = value;
  render();
});

[pixelSizeInput, rStepInput, gStepInput, bStepInput, contourModeInput].forEach((input) => {
  input.addEventListener("input", () => {
    syncCommonRgbSliderFromSingleSliders();
    render();
  });
});

contourModeInput.addEventListener("change", render);
grayscaleToggleInput.addEventListener("change", render);

canvas.addEventListener("click", (event) => {
  if (!lastRenderState) {
    clickInfo.textContent = "Feldfarbe: -";
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const canvasX = (event.clientX - rect.left) * scaleX;
  const canvasY = (event.clientY - rect.top) * scaleY;

  const insideX =
    canvasX >= lastRenderState.offsetX && canvasX < lastRenderState.offsetX + lastRenderState.drawWidth;
  const insideY =
    canvasY >= lastRenderState.offsetY && canvasY < lastRenderState.offsetY + lastRenderState.drawHeight;
  if (!insideX || !insideY) {
    clickInfo.textContent = "Feldfarbe: -";
    selectedGroupIds.clear();
    render();
    return;
  }

  const cellX = Math.floor((canvasX - lastRenderState.offsetX) / lastRenderState.cellW);
  const cellY = Math.floor((canvasY - lastRenderState.offsetY) / lastRenderState.cellH);
  if (
    cellX < 0 ||
    cellY < 0 ||
    cellX >= lastRenderState.gridWidth ||
    cellY >= lastRenderState.gridHeight
  ) {
    clickInfo.textContent = "Feldfarbe: -";
    selectedGroupIds.clear();
    render();
    return;
  }

  const selectedGroupId = lastRenderState.groupIds[cellY * lastRenderState.gridWidth + cellX];
  selectedGroupIds.add(selectedGroupId);
  const color = lastRenderState.groupColors[selectedGroupId];
  const hex = toHexColor(color.r, color.g, color.b);
  clickInfo.textContent = `Feldfarbe (Original): rgb(${color.r}, ${color.g}, ${color.b}) | ${hex}`;
  render();
});

canvas.addEventListener("mouseenter", () => {
  isPointerOverCanvas = true;
  updateCursorCounterVisibility();
});

canvas.addEventListener("mouseleave", () => {
  isPointerOverCanvas = false;
  updateCursorCounterVisibility();
});

canvas.addEventListener("mousemove", (event) => {
  setCursorCounterPosition(event.clientX, event.clientY);
  updateCursorCounterVisibility();
});

window.addEventListener("beforeunload", () => {
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
  }
});

loadImageFromUrl("./dalle256.png")
  .then((img) => {
    currentImage = img;
    syncCommonRgbSliderFromSingleSliders();
    render();
  })
  .catch(() => {
    updateSliderLabels();
    groupInfo.textContent = "Gruppen: 0";
  });

