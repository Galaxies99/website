import {themes, readPublications} from './catalog.js';
import {createResearchTimeline} from './timeline.js';

export function mountResearch(root, publications) {
  const papers = readPublications(publications);
  const byId = id => root.getElementById(id);
  const palette = root.host;
  const timeline = byId('timeline');
  const chart = byId('chart');
  const screen = byId('media');
  const otherToggle = byId('other-publications');
  const otherList = byId('other');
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

  function hoverDirection(event) {
    if (event.pointerType !== 'mouse') return;
    const control = event.target.closest('[data-theme], [data-label]');
    if (!control) return;
    const id = control.dataset.theme || control.dataset.label;
    if (id === currentTheme.id) return;
    const theme = themes.find(item => item.id === id);
    const chartTop = chart.getBoundingClientRect().top;
    choose(theme, theme.featured, {preserveYear: true});

    // Keep the hovered row in the same viewport position when the surrounding content reflows.
    const shift = chart.getBoundingClientRect().top - chartTop;
    if (Math.abs(shift) < 1) return;
    const targetY = window.scrollY + shift;
    if (targetY + window.innerHeight > document.documentElement.scrollHeight) {
      document.body.style.minHeight = Math.ceil(targetY + window.innerHeight) + 'px';
    }
    window.scrollTo({top: Math.max(0, targetY), behavior: 'instant'});
  }

  function expandOther(expanded) {
    otherList.hidden = !expanded;
    otherToggle.setAttribute('aria-expanded', String(expanded));
  }
  otherToggle.addEventListener('click', () => expandOther(otherList.hidden));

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

  function showLists(theme) {
    expandOther(false);
    otherToggle.hidden = !theme.other.length;
    byId('other-count').textContent = '(' + theme.other.length + ')';
    byId('selected').replaceChildren(...theme.selected.map(id => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = papers[id].name;
      button.addEventListener('click', () => choose(theme, id));
      button.dataset.paper = id;
      return button;
    }));
    otherList.replaceChildren(...theme.other.map(id => {
      const paper = papers[id];
      const item = document.createElement('li');
      item.id = 'card-' + id;
      item.className = 'publication-card';
      const frame = document.createElement('span');
      frame.className = 'publication-teaser';
      const teaser = document.createElement('img');
      if (paper.teaserType === 'photo') teaser.className = 'photo';
      teaser.alt = '';
      teaser.loading = 'lazy';
      teaser.decoding = 'async';
      teaser.src = new URL(paper.teaser, import.meta.url);
      frame.append(teaser);
      const text = document.createElement('div');
      text.className = 'publication-info';
      const venue = document.createElement('small');
      venue.className = 'venue-line';
      renderVenue(venue, paper);
      const title = document.createElement('a');
      title.className = 'publication-title';
      title.href = paper.titleUrl;
      title.textContent = paper.title;
      const resources = document.createElement('div');
      resources.className = 'resource-links';
      renderResources(resources, paper);
      text.append(venue, title, paper.authors.cloneNode(true), resources);
      item.append(frame, text);
      return item;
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

  function showMedia(paper) {
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video = null;
    }
    screen.replaceChildren();
    const isVideo = paper.media.endsWith('.mp4');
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
      media.alt = paper.name + ' project figure — ' + paper.title;
    }
    media.addEventListener('error', () => {
      if (!screen.contains(media)) return;
      const message = document.createElement('p');
      message.className = 'media-error';
      message.textContent = 'Preview unavailable. Open the publication below to view the work.';
      screen.replaceChildren(message);
      byId('transport').hidden = true;
    }, {once: true});
    media.src = new URL(paper.media, import.meta.url);
    screen.append(media);
    updateTransport();
    syncPlayback();
  }

  function choose(theme, id, {reveal = false, preserveYear = false} = {}) {
    if (currentTheme !== theme) {
      currentTheme = theme;
      currentPaper = null;
      palette.style.setProperty('--accent', 'var(--' + theme.id + ')');
      byId('direction-name').textContent = theme.name;
      showLists(theme);
    }
    const card = byId('card-' + id);
    otherList.querySelector('[aria-current]')?.removeAttribute('aria-current');
    card?.setAttribute('aria-current', 'true');
    const exhibitPaper = card ? (currentPaper || theme.featured) : id;
    if (exhibitPaper !== currentPaper) {
      currentPaper = exhibitPaper;
      const paper = papers[exhibitPaper];
      const list = byId('selected');
      for (const button of list.children) {
        const active = button.dataset.paper === exhibitPaper;
        button.setAttribute('aria-pressed', active);
        if (active && list.scrollWidth > list.clientWidth) {
          const bounds = list.getBoundingClientRect();
          const {left, right} = button.getBoundingClientRect();
          list.scrollLeft += Math.min(0, left - bounds.left) + Math.max(0, right - bounds.right);
        }
      }
      byId('paper-name').closest('.paper-summary').scrollTop = 0;
      renderVenue(byId('venue'), paper);
      byId('paper-name').textContent = paper.name;
      const prefix = paper.name + ': ';
      byId('paper-title').textContent = paper.title.startsWith(prefix) ? paper.title.slice(prefix.length) : paper.title;
      byId('byline').replaceChildren(paper.authors.cloneNode(true));
      renderResources(byId('paper-resources'), paper);
      showMedia(paper);
    }
    selectOnTimeline(theme, id, preserveYear);
    byId('announcement').textContent = theme.name + '. ' + papers[id].name + '.';
    if (reveal) {
      if (card) expandOther(true);
      const target = card ? card.querySelector('.publication-title') : byId('paper-name');
      target.focus({preventScroll: true});
      (card || byId('exhibit')).scrollIntoView({block: card ? 'nearest' : 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
    }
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

  chart.addEventListener('pointermove', hoverDirection);
  const selectOnTimeline = createResearchTimeline(papers, byId, choose, yearOf, ownerOf);
  choose(themes[0], themes[0].featured, {preserveYear: true});
  timeline.addEventListener('pointerleave', () => {
    document.body.style.removeProperty('min-height');
  });
}
