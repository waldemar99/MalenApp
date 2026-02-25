export function updateCursorCounterVisibility(cursorCounter, shouldShow) {
  cursorCounter.style.display = shouldShow ? "block" : "none";
}

export function setCursorCounterPosition(cursorCounter, clientX, clientY) {
  cursorCounter.style.left = `${clientX + 12}px`;
  cursorCounter.style.top = `${clientY - 18}px`;
}

export function updateCursorCounterValue(cursorCounter, value) {
  cursorCounter.textContent = String(value);
}
