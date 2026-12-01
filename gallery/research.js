'use strict';

researchGallery.mount = function(root, publications) {
  const {themes, readPublications, createResearchTimeline, assetBase} = researchGallery;
  const papers = readPublications(publications);
  const byId = id => root.getElementById(id);
  const palette = root.host;
  const screen = byId('media');
  const options = byId('paper-options');
  const modes = [...root.querySelectorAll('.gallery-modes button')];
  const lastChoice = new Map();
  const playButton = byId('play');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const allPapers = theme => [...theme.selected, ...theme.other];
  const yearOf = id => Number(papers[id].venue.match(/\d{4}/)[0]);
  const ownerOf = id => themes.find(theme => allPapers(theme).includes(id));

  let currentTheme;
  let currentPaper;
  let video;
  let onScreen = false;
  let wantsPlayback = !reducedMotion.matches;

  for (const button of modes) {
    button.addEventListener('click', () => {
      const kind = button.dataset.kind;
      const previous = lastChoice.get(currentTheme.id + '/' + kind);
      choose(currentTheme, previous || (kind === 'selected' ? currentTheme.featured : currentTheme.other[0]));
    });
  }

  function renderResources(container, paper) {
    container.replaceChildren(...paper.resources.map(([label, url]) => {
      const item = document.createElement(url ? 'a' : 'span');
      item.textContent = label;
      if (url) {
        item.href = url;
        item.setAttribute('aria-label', label + ' — ' + paper.name);
      }
      return item;
    }));
  }

  function renderVenue(container, paper) {
    container.replaceChildren(paper.venues.join(' & '), ...paper.honors.map(badge => badge.cloneNode(true)));
  }

  function showOptions(theme, kind) {
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
      button.disabled = !theme[button.dataset.kind].length;
    }
    options.replaceChildren(...theme[kind].map(id => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.paper = id;
      button.textContent = papers[id].shortName || papers[id].name;
      button.addEventListener('click', () => choose(theme, id));
      return button;
    }));
  }

  function syncPlayback() {
    if (!video) return;
    if (onScreen && !document.hidden && wantsPlayback) video.play().catch(() => {});
    else video.pause();
  }

  function updateTransport() {
    if (!video) return;
    const playing = !video.paused;
    playButton.classList.toggle('playing', playing);
    playButton.setAttribute('aria-label', playing ? 'Pause demonstration' : 'Play demonstration');
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const time = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
    byId('clock').textContent = time(video.currentTime) + ' / ' + time(duration);
    byId('progress').style.transform = 'scaleX(' + (duration ? video.currentTime / duration : 0) + ')';
  }

  function showMedia(paper, id) {
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video = null;
    }
    screen.replaceChildren();
    const isVideo = paper.kind === 'selected';
    byId('transport').hidden = !isVideo;
    const media = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) {
      video = media;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.setAttribute('aria-label', paper.name + ' experiment');
      for (const event of ['play', 'pause', 'timeupdate', 'loadedmetadata']) video.addEventListener(event, updateTransport);
    } else {
      media.alt = paper.name + ' project teaser';
      media.dataset.paper = id;
      if (paper.teaserType === 'photo') media.className = 'photo';
    }
    media.addEventListener('error', () => {
      if (!screen.contains(media)) return;
      const message = document.createElement('p');
      message.className = 'media-error';
      message.textContent = 'Preview unavailable. Open the publication below to view the work.';
      screen.replaceChildren(message);
      byId('transport').hidden = true;
    }, {once: true});
    media.src = new URL(isVideo ? paper.media : paper.teaser, assetBase);
    screen.append(media);
    updateTransport();
    syncPlayback();
  }

  function choose(theme, id, {preserveYear = false} = {}) {
    const paper = papers[id];
    if (currentTheme !== theme || papers[currentPaper]?.kind !== paper.kind) {
      showOptions(theme, paper.kind);
    }
    if (currentPaper !== id) {
      currentTheme = theme;
      currentPaper = id;
      lastChoice.set(theme.id + '/' + paper.kind, id);
      palette.style.setProperty('--accent', 'var(--' + theme.id + ')');
      byId('exhibit').dataset.mode = paper.kind;
      byId('direction-name').textContent = theme.name;
      for (const button of options.children) {
        const active = button.dataset.paper === id;
        button.setAttribute('aria-pressed', String(active));
        if (active && options.scrollWidth > options.clientWidth) {
          const bounds = options.getBoundingClientRect();
          const {left, right} = button.getBoundingClientRect();
          options.scrollLeft += Math.min(0, left - bounds.left) + Math.max(0, right - bounds.right);
        }
      }
      byId('paper-name').closest('.paper-summary').scrollTop = 0;
      renderVenue(byId('venue'), paper);
      byId('paper-name').textContent = paper.shortName || paper.name;
      const prefix = paper.name + ': ';
      const title = paper.title.startsWith(prefix) ? paper.title.slice(prefix.length) : paper.title;
      if (paper.kind === 'other') {
        const link = document.createElement('a');
        link.href = paper.titleUrl;
        link.textContent = title;
        byId('paper-title').replaceChildren(link);
      } else {
        byId('paper-title').textContent = title;
      }
      byId('byline').replaceChildren(paper.authors.cloneNode(true));
      renderResources(byId('paper-resources'), paper);
      showMedia(paper, id);
    }
    selectOnTimeline(theme, id, preserveYear);
    byId('announcement').textContent = theme.name + '. ' + papers[id].name + '.';
  }

  playButton.addEventListener('click', () => {
    if (!video) return;
    wantsPlayback = video.paused;
    syncPlayback();
  });
  reducedMotion.addEventListener('change', () => {
    wantsPlayback = !reducedMotion.matches;
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  new IntersectionObserver(entries => {
    onScreen = entries[0].isIntersecting && entries[0].intersectionRatio >= .12;
    syncPlayback();
  }, {threshold: [0, .12]}).observe(screen);

  const selectOnTimeline = createResearchTimeline(papers, byId, choose, yearOf, ownerOf);
  choose(themes[0], themes[0].featured, {preserveYear: true});
};
