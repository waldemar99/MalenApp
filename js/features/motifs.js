export const MOTIFS = [
  { id: 'fuchs', title: 'Fuchs im Herbstwald', category: 'Tiere' },
  { id: 'katze', title: 'Katze am Fenster', category: 'Tiere' },
  { id: 'schmetterling', title: 'Schmetterling im Garten', category: 'Natur' },
  { id: 'schildkroete', title: 'Meeresschildkröte', category: 'Unterwasser' },
  { id: 'sonnenblumen', title: 'Sonnenblumen', category: 'Blumen' },
  { id: 'leuchtturm', title: 'Leuchtturm am Meer', category: 'Küste' },
  { id: 'bergsee', title: 'Spiegelnder Bergsee', category: 'Landschaft' },
  { id: 'ballon', title: 'Reise im Heißluftballon', category: 'Abenteuer' },
  { id: 'waldhuette', title: 'Gemütliche Waldhütte', category: 'Landschaft' },
  { id: 'zitrus', title: 'Zitronen & Orangen', category: 'Stillleben' },
].map((motif) => ({ ...motif, src: `./assets/motifs/${motif.id}.webp`, thumbnail: `./assets/motifs/${motif.id}-thumb.webp` }));

export function renderMotifGallery(container, onSelect) {
  container.replaceChildren(...MOTIFS.map((motif) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'motif-card';
    button.dataset.motifId = motif.id;
    button.setAttribute('aria-label', `${motif.title} als Malvorlage auswählen`);
    button.setAttribute('aria-pressed', 'false');
    const image = document.createElement('img');
    image.src = motif.thumbnail;
    image.alt = '';
    image.width = 240; image.height = 240;
    image.loading = 'lazy'; image.decoding = 'async';
    const title = document.createElement('strong');
    title.textContent = motif.title;
    const category = document.createElement('span');
    category.textContent = motif.category;
    button.append(image, category, title);
    button.addEventListener('click', () => onSelect(motif));
    return button;
  }));
}

export function markSelectedMotif(container, id) {
  for (const card of container.querySelectorAll('.motif-card')) {
    card.setAttribute('aria-pressed', String(card.dataset.motifId === id));
  }
}
