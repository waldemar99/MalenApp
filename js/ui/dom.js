export function getDom() {
  const dom = {
    canvas: document.getElementById("canvas"),
    imageUpload: document.getElementById("imageUpload"),
    pixelSizeInput: document.getElementById("pixelSize"),
    rgbStepInput: document.getElementById("rgbStep"),
    rStepInput: document.getElementById("rStep"),
    gStepInput: document.getElementById("gStep"),
    bStepInput: document.getElementById("bStep"),
    contourModeInput: document.getElementById("contourMode"),
    grayscaleToggleInput: document.getElementById("grayscaleToggle"),
    pixelSizeValue: document.getElementById("pixelSizeValue"),
    rgbStepValue: document.getElementById("rgbStepValue"),
    rStepValue: document.getElementById("rStepValue"),
    gStepValue: document.getElementById("gStepValue"),
    bStepValue: document.getElementById("bStepValue"),
    groupInfo: document.getElementById("groupInfo"),
    clickInfo: document.getElementById("clickInfo"),
    cursorCounter: document.getElementById("cursorCounter"),
  };

  const missing = Object.entries(dom)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    throw new Error(`Benoetigte DOM-Elemente fehlen: ${missing.join(", ")}`);
  }

  return dom;
}
