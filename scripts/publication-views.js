'use strict';

// Classic scripts also work when the homepage is opened directly from disk.
const researchGallery = {assetBase: new URL('../gallery/', document.currentScript.src)};

(function() {
  const version = new URL(document.currentScript.src).search;
  const tablist = document.getElementById('publication-tabs');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const gallery = document.getElementById('publication-gallery');
  const host = document.getElementById('gallery-host');
  const status = gallery.querySelector('[role="status"]');
  let galleryReady;

  function loadScript(file) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(file + version, researchGallery.assetBase);
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error('Could not load ' + file));
      };
      document.head.append(script);
    });
  }

  async function loadGallery() {
    status.textContent = 'Loading gallery…';
    const root = host.shadowRoot || host.attachShadow({mode: 'open'});
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = new URL('research.css' + version, researchGallery.assetBase);
    const styleReady = new Promise((resolve, reject) => {
      style.onload = resolve;
      style.onerror = reject;
      root.replaceChildren(style);
    });
    await Promise.all([
      styleReady,
      researchGallery.readPublications || loadScript('catalog.js'),
      researchGallery.createResearchTimeline || loadScript('timeline.js'),
      researchGallery.mount || loadScript('research.js')
    ]);
    root.append(document.getElementById('gallery-template').content.cloneNode(true));
    researchGallery.mount(root, document.getElementById('publication-list'));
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
  activate(tabs[0]);
  tablist.hidden = false;
})();
