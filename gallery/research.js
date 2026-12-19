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
  const autoNext = byId('auto-next');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const allPapers = theme => [...theme.selected, ...theme.other];
  const yearOf = id => Number(papers[id].venue.match(/\d{4}/)[0]);
  const ownerOf = id => themes.find(theme => allPapers(theme).includes(id));
  // Keep the homepage order for papers published in the same year.
  const playlist = Object.keys(papers)
    .filter(id => papers[id].kind === 'selected')
    .sort((a, b) => yearOf(b) - yearOf(a));

  let currentTheme;
  let currentPaper;
  let video;
  let onScreen = false;
  let wantsPlayback = !reducedMotion.matches;
  autoNext.checked = !reducedMotion.matches;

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

  function revealSelection(list) {
    if (list.scrollWidth <= list.clientWidth) return;
    const active = list.querySelector('[aria-pressed="true"]');
    if (!active) return;
    const bounds = list.getBoundingClientRect();
    const {left, right} = active.getBoundingClientRect();
    list.scrollLeft += Math.min(0, left - bounds.left) + Math.max(0, right - bounds.right);
  }

  function stopRotation() {
    autoNext.checked = false;
    if (video) video.loop = true;
  }

  function syncPlayback() {
    if (!video) return;
    video.loop = !autoNext.checked;
    if (!onScreen || document.hidden || !wantsPlayback) {
      video.pause();
      return;
    }
    if (autoNext.checked && video.ended) {
      const next = playlist[(playlist.indexOf(currentPaper) + 1) % playlist.length];
      choose(ownerOf(next), next, {automatic: true});
      return;
    }
    video.play().catch(() => {});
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
      video.playsInline = true;
      video.preload = 'auto';
      video.setAttribute('aria-label', paper.name + ' experiment');
      for (const event of ['play', 'pause', 'timeupdate', 'loadedmetadata']) video.addEventListener(event, updateTransport);
      video.addEventListener('ended', () => {
        if (media === video) syncPlayback();
      });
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

  function choose(theme, id, {preserveYear = false, automatic = false} = {}) {
    if (!automatic) stopRotation();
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
        button.setAttribute('aria-pressed', String(button.dataset.paper === id));
      }
      revealSelection(options);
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
    revealSelection(byId('year-papers'));
    if (!automatic) byId('announcement').textContent = theme.name + '. ' + paper.name + '.';
  }

  autoNext.addEventListener('change', syncPlayback);
  byId('timeline-year').addEventListener('input', stopRotation);
  root.addEventListener('focusin', event => {
    // Keep focused links and timeline controls in place while the visitor browses.
    if (!event.target.closest('.transport')) stopRotation();
  });
  playButton.addEventListener('click', () => {
    if (!video) return;
    wantsPlayback = video.paused;
    syncPlayback();
  });
  reducedMotion.addEventListener('change', () => {
    wantsPlayback = !reducedMotion.matches;
    if (reducedMotion.matches) stopRotation();
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  new IntersectionObserver(entries => {
    onScreen = entries[0].isIntersecting && entries[0].intersectionRatio >= .12;
    syncPlayback();
  }, {threshold: [0, .12]}).observe(screen);

  const selectOnTimeline = createResearchTimeline(papers, byId, choose, yearOf, ownerOf);
  const first = playlist[0];
  choose(ownerOf(first), first, {automatic: true});
};
