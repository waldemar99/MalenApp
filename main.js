import { DEFAULTS } from "./js/config.js";
import { drawGroupedPixelFields } from "./js/features/render.js";
import { getDom } from "./js/ui/dom.js";
import {
  setCursorCounterPosition,
  updateCursorCounterValue,
  updateCursorCounterVisibility,
} from "./js/ui/cursorCounter.js";
import { toHexColor } from "./js/utils/color.js";
import { asStep } from "./js/utils/number.js";

const dom = getDom();

const ctx = dom.canvas.getContext("2d", { willReadFrequently: true });
if (!ctx) {
  throw new Error("2D-Context konnte nicht erstellt werden.");
}

dom.canvas.width = DEFAULTS.canvasSize;
dom.canvas.height = DEFAULTS.canvasSize;
dom.canvas.style.width = `${DEFAULTS.canvasDisplaySize}px`;
dom.canvas.style.height = `${DEFAULTS.canvasDisplaySize}px`;
ctx.imageSmoothingEnabled = false;

let currentImage = null;
let currentObjectUrl = null;
let lastRenderState = null;
const selectedGroupIds = new Set();
let remainingGrayFields = 0;
let isPointerOverCanvas = false;

function shouldShowCursorCounter() {
  return isPointerOverCanvas && dom.grayscaleToggleInput.checked && Boolean(currentImage);
}

function syncCursorCounter() {
  updateCursorCounterValue(dom.cursorCounter, remainingGrayFields);
  updateCursorCounterVisibility(dom.cursorCounter, shouldShowCursorCounter());
}

function updateSliderLabels() {
  dom.pixelSizeValue.textContent = String(asStep(dom.pixelSizeInput.value, DEFAULTS.pixelSize));
  dom.rgbStepValue.textContent = String(asStep(dom.rgbStepInput.value, DEFAULTS.rgbStep));
  dom.rStepValue.textContent = String(asStep(dom.rStepInput.value, DEFAULTS.rgbStep));
  dom.gStepValue.textContent = String(asStep(dom.gStepInput.value, DEFAULTS.rgbStep));
  dom.bStepValue.textContent = String(asStep(dom.bStepInput.value, DEFAULTS.rgbStep));
}

function syncCommonRgbSliderFromSingleSliders() {
  const r = asStep(dom.rStepInput.value, DEFAULTS.rgbStep);
  const g = asStep(dom.gStepInput.value, DEFAULTS.rgbStep);
  const b = asStep(dom.bStepInput.value, DEFAULTS.rgbStep);
  if (r === g && g === b) {
    dom.rgbStepInput.value = String(r);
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

function resetSelection() {
  selectedGroupIds.clear();
}

function render() {
  updateSliderLabels();

  if (!currentImage) {
    ctx.clearRect(0, 0, dom.canvas.width, dom.canvas.height);
    dom.groupInfo.textContent = "Gruppen: 0";
    dom.clickInfo.textContent = "Feldfarbe: -";
    remainingGrayFields = 0;
    lastRenderState = null;
    resetSelection();
    syncCursorCounter();
    return;
  }

  const result = drawGroupedPixelFields({
    ctx,
    canvas: dom.canvas,
    img: currentImage,
    pixelSize: asStep(dom.pixelSizeInput.value, DEFAULTS.pixelSize),
    rStep: asStep(dom.rStepInput.value, DEFAULTS.rgbStep),
    gStep: asStep(dom.gStepInput.value, DEFAULTS.rgbStep),
    bStep: asStep(dom.bStepInput.value, DEFAULTS.rgbStep),
    contourMode: dom.contourModeInput.value,
    isGrayscale: dom.grayscaleToggleInput.checked,
    selectedGroupIds,
  });

  dom.groupInfo.textContent = result.groupInfoText;
  remainingGrayFields = result.remainingGrayFields;
  lastRenderState = result.lastRenderState;
  syncCursorCounter();
}

function handleCanvasClick(event) {
  if (!lastRenderState) {
    dom.clickInfo.textContent = "Feldfarbe: -";
    return;
  }

  const rect = dom.canvas.getBoundingClientRect();
  const scaleX = dom.canvas.width / rect.width;
  const scaleY = dom.canvas.height / rect.height;
  const canvasX = (event.clientX - rect.left) * scaleX;
  const canvasY = (event.clientY - rect.top) * scaleY;

  const insideX = canvasX >= lastRenderState.offsetX && canvasX < lastRenderState.offsetX + lastRenderState.drawWidth;
  const insideY =
    canvasY >= lastRenderState.offsetY && canvasY < lastRenderState.offsetY + lastRenderState.drawHeight;

  if (!insideX || !insideY) {
    dom.clickInfo.textContent = "Feldfarbe: -";
    resetSelection();
    render();
    return;
  }

  const cellX = Math.floor((canvasX - lastRenderState.offsetX) / lastRenderState.cellW);
  const cellY = Math.floor((canvasY - lastRenderState.offsetY) / lastRenderState.cellH);
  if (cellX < 0 || cellY < 0 || cellX >= lastRenderState.gridWidth || cellY >= lastRenderState.gridHeight) {
    dom.clickInfo.textContent = "Feldfarbe: -";
    resetSelection();
    render();
    return;
  }

  const selectedGroupId = lastRenderState.groupIds[cellY * lastRenderState.gridWidth + cellX];
  selectedGroupIds.add(selectedGroupId);
  const color = lastRenderState.groupColors[selectedGroupId];
  dom.clickInfo.textContent = `Feldfarbe (Original): rgb(${color.r}, ${color.g}, ${color.b}) | ${toHexColor(
    color.r,
    color.g,
    color.b
  )}`;
  render();
}

dom.imageUpload.addEventListener("change", async (event) => {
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
    resetSelection();
    dom.clickInfo.textContent = "Feldfarbe: -";
    render();
  } catch (error) {
    URL.revokeObjectURL(nextObjectUrl);
    console.error("Bild konnte nicht geladen oder verarbeitet werden:", error);
  }
});

dom.rgbStepInput.addEventListener("input", () => {
  const value = String(asStep(dom.rgbStepInput.value, DEFAULTS.rgbStep));
  dom.rStepInput.value = value;
  dom.gStepInput.value = value;
  dom.bStepInput.value = value;
  render();
});

[dom.pixelSizeInput, dom.rStepInput, dom.gStepInput, dom.bStepInput, dom.contourModeInput].forEach((input) => {
  input.addEventListener("input", () => {
    syncCommonRgbSliderFromSingleSliders();
    render();
  });
});

dom.contourModeInput.addEventListener("change", render);
dom.grayscaleToggleInput.addEventListener("change", render);

dom.canvas.addEventListener("click", handleCanvasClick);

dom.canvas.addEventListener("mouseenter", () => {
  isPointerOverCanvas = true;
  syncCursorCounter();
});

dom.canvas.addEventListener("mouseleave", () => {
  isPointerOverCanvas = false;
  syncCursorCounter();
});

dom.canvas.addEventListener("mousemove", (event) => {
  setCursorCounterPosition(dom.cursorCounter, event.clientX, event.clientY);
  syncCursorCounter();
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
    dom.groupInfo.textContent = "Gruppen: 0";
    dom.clickInfo.textContent = "Feldfarbe: -";
    syncCursorCounter();
  });
