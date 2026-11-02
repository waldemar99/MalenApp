import { createTemplate } from './js/features/template.js?v=3';
import { drawGame, hitTest } from './js/features/gameRenderer.js';
import { loadGame, saveGame } from './js/features/storage.js';
import { MOTIFS, renderMotifGallery, markSelectedMotif } from './js/features/motifs.js';

const canvas = document.querySelector('#canvas');
const ctx = canvas.getContext('2d');
const paletteElement = document.querySelector('#palette');
const message = document.querySelector('#message');
const counter = document.querySelector('#cursorCounter');
const colorCount = document.querySelector('#colorCount');
const detail = document.querySelector('#detail');
const preview = document.querySelector('#preview');
const progress = document.querySelector('#progress');
const saveStatus = document.querySelector('#saveStatus');
let template = null;
let filled = new Set();
let selectedColor = 0;
let sourceImage = null;
let sourceMotifId = null;
const motifGallery = document.querySelector('#motifGallery');
const motifName = document.querySelector('#motifName');
let generation = 0;
let revision = 0;
let saveQueue = Promise.resolve();
let view = { zoom: 1, x: 0, y: 0 };
let gesture = null;
const pointers = new Map();
canvas.width = 1024; canvas.height = 1024;

function persist() {
  const game = { template, filled: [...filled], selectedColor, colorCount: colorCount.value, detail: detail.value, motifId: sourceMotifId };
  const currentRevision = ++revision;
  saveStatus.textContent = 'Wird gespeichert ...';
  saveQueue = saveQueue.catch(() => {}).then(() => saveGame(game)).then(() => {
    if (currentRevision === revision) saveStatus.textContent = 'Auf diesem Geraet gespeichert';
  }).catch(() => { saveStatus.textContent = 'Speichern nicht moeglich. Fortschritt bleibt nur in dieser Sitzung.'; });
}

function render() {
  if (!template) return;
  drawGame(ctx, template, filled, selectedColor, preview.checked, view);
  const remaining = template.fields.length - filled.size;
  progress.textContent = `${filled.size} / ${template.fields.length} Felder · ${Math.round(filled.size / template.fields.length * 100)} %`;
  document.querySelector('#progressBar').value = filled.size / template.fields.length;
  counter.textContent = remaining;
  const counts = new Array(template.palette.length).fill(0);
  for (const field of template.fields) if (!filled.has(field.id)) counts[field.colorId]++;
  paletteElement.replaceChildren(...template.palette.map((rgb, id) => {
    const button = document.createElement('button');
    button.className = 'swatch';
    button.style.setProperty('--color', `rgb(${rgb.join(',')})`);
    button.textContent = `${id + 1}${counts[id] === 0 ? ' ✓' : ''}`;
    button.setAttribute('aria-label', `Farbe ${id + 1}, ${counts[id]} Felder offen`);
    button.setAttribute('aria-pressed', String(selectedColor === id));
    button.addEventListener('click', () => { selectedColor = id; render(); persist(); });
    return button;
  }));
  if (!remaining) message.textContent = 'Fertig! Alle Felder sind ausgemalt.';
}

function build() {
  if (!sourceImage) return;
  template = createTemplate(sourceImage, Number(colorCount.value), Number(detail.value));
  filled = new Set(); selectedColor = 0; view = { zoom: 1, x: 0, y: 0 };
  preview.checked = false;
  message.textContent = 'Farbe waehlen und ein Feld mit derselben Zahl antippen.';
  render(); persist();
}

async function loadImage(url) {
  const image = new Image(); image.src = url;
  await image.decode();
  return image;
}

function updateMotifSelection() {
  markSelectedMotif(motifGallery, sourceMotifId);
  motifName.textContent = MOTIFS.find((motif) => motif.id === sourceMotifId)?.title || 'Eigenes Bild';
}

async function selectMotif(motif) {
  if (filled.size && !confirm('Motiv wechseln? Dein aktueller Spielstand wird durch eine neue Vorlage ersetzt.')) return;
  const token = ++generation;
  message.textContent = `${motif.title} wird geladen ...`;
  motifGallery.setAttribute('aria-busy', 'true');
  try {
    const image = await loadImage(motif.src);
    if (token !== generation) return;
    sourceImage = image; sourceMotifId = motif.id;
    document.querySelector('#generate').disabled = false;
    updateMotifSelection();
    build();
    document.querySelector('#motifLibrary').open = false;
  } catch {
    if (token === generation) message.textContent = 'Das Motiv konnte nicht geladen werden. Bitte erneut versuchen.';
  } finally {
    if (token === generation) motifGallery.removeAttribute('aria-busy');
  }
}

renderMotifGallery(motifGallery, selectMotif);

document.querySelector('#imageUpload').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (filled.size && !confirm('Eigenes Bild laden? Dein aktueller Spielstand wird ersetzt.')) { event.target.value = ''; return; }
  const token = ++generation;
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    if (token !== generation) return;
    sourceImage = image;
    sourceMotifId = null;
    updateMotifSelection();
    document.querySelector('#motifLibrary').open = false;
    motifGallery.removeAttribute('aria-busy');
    document.querySelector('#generate').disabled = false;
    build();
  } catch { message.textContent = 'Das Bild konnte nicht geladen werden.'; }
  finally {
    URL.revokeObjectURL(url);
    if (token === generation) motifGallery.removeAttribute('aria-busy');
  }
});
document.querySelector('#generate').addEventListener('click', () => {
  if (filled.size && !confirm('Neue Vorlage erstellen? Dein aktueller Fortschritt wird ersetzt.')) return;
  build();
});
document.querySelector('#reset').addEventListener('click', () => {
  if (!template || !filled.size || !confirm('Alle ausgemalten Felder dieser Vorlage zuruecksetzen?')) return;
  filled.clear(); message.textContent = 'Fortschritt zurueckgesetzt.'; render(); persist();
});
preview.addEventListener('change', render);
document.querySelector('#zoomIn').addEventListener('click', () => { view.zoom = Math.min(8, view.zoom * 1.4); render(); });
document.querySelector('#zoomOut').addEventListener('click', () => { view.zoom = Math.max(1, view.zoom / 1.4); render(); });
document.querySelector('#fit').addEventListener('click', () => { view = { zoom: 1, x: 0, y: 0 }; render(); });

function position(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
}
function startGesture() {
  if (pointers.size !== 2) return;
  const [a, b] = [...pointers.values()];
  gesture = { distance: Math.hypot(a.x - b.x, a.y - b.y), center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, view: { ...view } };
  for (const pointer of pointers.values()) pointer.moved = true;
}
canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  const point = position(event);
  pointers.set(event.pointerId, { ...point, start: point, moved: false });
  startGesture();
});
canvas.addEventListener('pointermove', (event) => {
  counter.style.left = `${event.clientX + 12}px`; counter.style.top = `${event.clientY - 22}px`;
  counter.hidden = !template || preview.checked || event.pointerType !== 'mouse';
  const pointer = pointers.get(event.pointerId);
  if (!pointer) return;
  const point = position(event);
  if (Math.hypot(point.x - pointer.start.x, point.y - pointer.start.y) > 8) pointer.moved = true;
  Object.assign(pointer, point);
  if (gesture && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const zoom = Math.max(1, Math.min(8, gesture.view.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, gesture.distance)));
    const ratio = zoom / gesture.view.zoom;
    const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    view = { zoom, x: center.x - 512 - (gesture.center.x - 512 - gesture.view.x) * ratio, y: center.y - 512 - (gesture.center.y - 512 - gesture.view.y) * ratio };
    render();
  }
});
canvas.addEventListener('pointerup', (event) => {
  const pointer = pointers.get(event.pointerId);
  pointers.delete(event.pointerId);
  if (pointers.size < 2) gesture = null;
  if (!pointer || pointer.moved || !template || preview.checked) return;
  const field = hitTest(template, position(event), view);
  if (!field || filled.has(field.id)) return;
  if (field.colorId !== selectedColor) { message.textContent = `Dieses Feld braucht Farbe ${field.colorId + 1}.`; return; }
  filled.add(field.id);
  message.textContent = `Feld mit Farbe ${selectedColor + 1} ausgemalt.`;
  render(); persist();
});
canvas.addEventListener('pointercancel', (event) => { pointers.delete(event.pointerId); gesture = null; });
canvas.addEventListener('pointerleave', () => { counter.hidden = true; });

async function initialize() {
  const token = generation;
  try {
    const saved = await loadGame();
    if (token !== generation) return;
    if (saved?.template?.version === 2) {
      template = saved.template;
      filled = new Set(saved.filled.filter((id) => Number.isInteger(id) && id >= 0 && id < template.fields.length));
      selectedColor = saved.selectedColor >= 0 && saved.selectedColor < template.palette.length ? saved.selectedColor : 0;
      colorCount.value = saved.colorCount; detail.value = saved.detail;
      sourceMotifId = MOTIFS.some((motif) => motif.id === saved.motifId) ? saved.motifId : null;
      updateMotifSelection();
      document.querySelector('#motifLibrary').open = false;
      message.textContent = 'Gespeicherten Spielstand geladen.';
      saveStatus.textContent = 'Spielstand wiederhergestellt';
      render();
      const restoredMotif = MOTIFS.find((motif) => motif.id === sourceMotifId);
      if (restoredMotif) {
        try {
          const image = await loadImage(restoredMotif.src);
          if (token !== generation) return;
          sourceImage = image; document.querySelector('#generate').disabled = false;
        } catch { message.textContent = 'Spielstand geladen. Das Quellmotiv ist gerade nicht verfügbar.'; }
      }
      return;
    }
  } catch { saveStatus.textContent = 'Lokaler Speicher ist nicht verfuegbar.'; }
  try {
    const image = await loadImage(MOTIFS[0].src);
    if (token !== generation) return;
    sourceImage = image; sourceMotifId = MOTIFS[0].id; updateMotifSelection();
    document.querySelector('#generate').disabled = false; build();
  } catch { message.textContent = 'Bitte ein Bild auswaehlen.'; }
}
initialize();
