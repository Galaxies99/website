const tablist = document.getElementById('publication-tabs');
const tabs = [...tablist.querySelectorAll('[role="tab"]')];
const gallery = document.getElementById('publication-gallery');
const host = document.getElementById('gallery-host');
const status = gallery.querySelector('[role="status"]');
let galleryReady;

async function loadGallery() {
  status.textContent = 'Loading gallery…';
  const {mountResearch} = await import('../gallery/research.js');
  const root = host.shadowRoot || host.attachShadow({mode: 'open'});
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('../gallery/research.css', import.meta.url);
  await new Promise((resolve, reject) => {
    style.onload = resolve;
    style.onerror = reject;
    root.replaceChildren(style);
  });
  root.append(document.getElementById('gallery-template').content.cloneNode(true));
  mountResearch(root, document.getElementById('publication-list'));
  status.textContent = '';
}

function activate(tab) {
  for (const button of tabs) {
    const selected = button === tab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
  }
  if (!gallery.hidden && !galleryReady) {
    galleryReady = loadGallery().catch(() => {
      galleryReady = null;
      status.textContent = 'The gallery could not load. Select List to browse publications.';
    });
  }
}

tabs.forEach(tab => tab.addEventListener('click', () => activate(tab)));
tablist.addEventListener('keydown', event => {
  const index = tabs.indexOf(event.target);
  if (index < 0) return;
  const next = {ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1}[event.key];
  if (next === undefined) return;
  event.preventDefault();
  tabs[next].focus();
  activate(tabs[next]);
});
tablist.hidden = false;
