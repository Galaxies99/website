'use strict';

// Horizontal distance is time. The two edges of each band expand around
// publication years, while its first diamond records the research start.
researchGallery.createResearchTimeline = function(papers, byId, choose, yearOf, ownerOf) {
  const {themes, connections} = researchGallery;
  const chart = byId('chart');
  const slider = byId('timeline-year');
  const yearLabel = byId('year-label');
  const hint = byId('chart-hint');
  const firstYear = Number(slider.min), lastYear = Number(slider.max);
  const groups = new Map(themes.map(theme => [theme.id, new Map()]));
  for (const id of Object.keys(papers)) {
    const byYear = groups.get(ownerOf(id).id);
    const year = yearOf(id);
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(id);
  }

  let selectedTheme = themes[0], selectedPaper = selectedTheme.featured;
  let footerYear = yearOf(selectedPaper);
  let through = lastYear;
  let clip, scan, probe, plotLeft, plotRight, rowHeight, footerKey, shownYear;
  let inspectedTheme, inspectedYear;
  const x = year => plotLeft + (year - firstYear) / (lastYear - firstYear) * (plotRight - plotLeft);
  const yearAt = px => Math.round(firstYear + (px - plotLeft) / (plotRight - plotLeft) * (lastYear - firstYear));
  const y = theme => rowHeight * (themes.indexOf(theme) + .5);

  function element(parent, tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  function action(node, label, run) {
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', label);
    node.classList.add('chart-action');
    node.addEventListener('click', run);
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        run(event);
      }
    });
  }

  function chooseDirection(theme) {
    choose(theme, theme.featured, {preserveYear: true});
  }

  function chooseFooterPaper(list, theme, id) {
    const hadFocus = list.matches(':focus-within');
    choose(theme, id);
    // Selecting a paper can rebuild the footer, including the activated button.
    if (hadFocus) list.querySelector('[data-paper="' + id + '"]')?.focus({preventScroll: true});
  }

  // Interpolate horizontally through yearly samples without overshooting a peak.
  function curve(points) {
    return points.slice(1).reduce((path, [bx, by], i) => {
      const [ax, ay] = points[i];
      const mid = (ax + bx) / 2;
      return path + ' C ' + mid + ' ' + ay + ' ' + mid + ' ' + by + ' ' + bx + ' ' + by;
    }, '');
  }

  function draw() {
    const width = Math.round(chart.getBoundingClientRect().width);
    if (width <= 0) return;
    const height = chart.clientHeight;
    const plotBottom = height - 20;
    rowHeight = plotBottom / themes.length;
    const compact = width < 600;
    const splitLabels = width < 300;
    plotLeft = splitLabels ? 88 : compact ? 120 : 170;
    plotRight = width - (compact ? 18 : 30);
    chart.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    chart.replaceChildren();
    hint.hidden = true;
    shownYear = null;
    const defs = element(chart, 'defs', {});
    clip = element(element(defs, 'clipPath', {id: 'chronology-window'}), 'rect', {x: 0, y: 0, height: plotBottom});
    for (let year = firstYear; year <= lastYear; year++) {
      element(chart, 'line', {x1: x(year), x2: x(year), y1: 3, y2: plotBottom, class: 'chart-grid'});
      element(chart, 'text', {x: x(year), y: height - 5, 'text-anchor': 'middle', class: 'chart-axis'}, String(year));
    }
    const strands = element(chart, 'g', {'clip-path': 'url(#chronology-window)'});
    for (const {paper, related} of connections) {
      const owner = ownerOf(paper), neighbor = themes.find(theme => theme.id === related);
      const year = yearOf(paper);
      const prior = Math.max(neighbor.since, ...[...groups.get(related).keys()].filter(date => date < year));
      const a = x(prior), b = x(year), mid = (a + b) / 2;
      element(strands, 'path', {d: 'M '+a+' '+y(neighbor)+' C '+mid+' '+y(neighbor)+' '+mid+' '+y(owner)+' '+b+' '+y(owner),
        class: 'bridge-path', 'data-connection': paper});
    }
    for (const theme of themes) {
      const row = y(theme), releases = groups.get(theme.id);
      const lane = element(strands, 'g', {class: 'rail-group', 'data-theme': theme.id, color: 'var(--'+theme.id+')'});
      const years = Array.from({length: lastYear - theme.since + 1}, (_, i) => theme.since + i);
      const widths = years.map(year => 1.7 + Math.sqrt(releases.get(year)?.length || 0) * 3);
      const top = years.map((year, i) => [x(year), row - widths[i]]);
      const bottom = years.map((year, i) => [x(year), row + widths[i]]).reverse();
      const cap = 'M '+top[0].join(' ') + curve(top);
      const ribbon = element(lane, 'path', {d: cap + ' L '+bottom[0].join(' ') + curve(bottom) + ' Z', class: 'ribbon'});
      ribbon.addEventListener('click', event => {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(chart.getScreenCTM().inverse());
        chooseDirection(theme);
        updateFooter(Math.min(shownYear, yearAt(point.x)));
      });
      element(lane, 'path', {d: cap, class: 'crest'});
      element(lane, 'path', {d: cap, pathLength: 100, class: 'wave-tracer'});
      element(lane, 'line', {x1: x(theme.since), x2: plotRight, y1: row, y2: row, class: 'rail'});
      // The outer diamond also remains visible when a first paper shares the start year.
      const start = x(theme.since);
      const birth = element(lane, 'g', {'data-start': theme.since});
      element(birth, 'path', {d:'M '+start+' '+(row-9)+' l 9 9 -9 9 -9 -9 Z',class:'birth'});
      if (!releases.has(theme.since)) action(birth, theme.name+' began in '+theme.since, () => {
        chooseDirection(theme);
        setYear(theme.since);
      });
      for (const year of years) {
        const ids = releases.get(year);
        if (!ids) continue;
        const kinds = ['selected', 'other'].filter(kind => ids.some(id => papers[id].kind === kind));
        for (const [index, kind] of kinds.entries()) {
          const members = ids.filter(id => papers[id].kind === kind);
          const offset = (index - (kinds.length - 1) / 2) * 15;
          const marker = element(lane, 'g', {'data-kind': kind, 'data-year': year});
          element(marker, 'circle', {cx: x(year) + offset, cy: row, r: kinds.length === 1 ? 11 : 7.5, fill: 'transparent'});
          element(marker, 'circle', {cx: x(year) + offset, cy: row, r: 4.5, class: 'junction'});
          const names = members.map(id => papers[id].shortName || papers[id].name);
          action(marker, theme.name + ' · ' + year + ' · ' + kind + ' · ' + names.join(', '), event => {
            const id = members.includes(selectedPaper) ? selectedPaper : members[0];
            choose(theme, id);
            if (event.detail === 0) byId('year-papers').querySelector('[data-paper="' + id + '"]')?.focus({preventScroll:true});
          });
        }
      }
      const label = element(chart, 'g', {'data-label': theme.id});
      const lines = splitLabels && theme.name.length > 12 ? theme.name.split(' ') : [theme.name];
      const labelText = element(label, 'text', {'dominant-baseline': 'central', class:'lane-label'});
      lines.forEach((line, i) => element(labelText, 'tspan', {x: 0, y: row + (i - (lines.length - 1)/2) * 12}, line));
      const labelHit = element(label, 'rect', {x: 0, y: row-rowHeight/2, width: Math.min(plotLeft-10, labelText.getBBox().width + 4), height: rowHeight, fill: 'transparent'});
      label.prepend(labelHit);
      action(label, theme.name+' since '+theme.since, () => chooseDirection(theme));
      element(label, 'title', {}, theme.name+' since '+theme.since);
    }
    scan = element(chart, 'line', {y1: 3, y2: plotBottom, class:'scan'});
    probe = element(chart, 'line', {y1: 3, y2: plotBottom, class:'probe', visibility:'hidden'});
    footerKey = null;
    setYear(through, footerYear);
  }

  function hideHint() {
    hint.hidden = true;
    probe?.setAttribute('visibility', 'hidden');
  }
  function inspect(theme, year) {
    if (!probe || year > through || year < theme.since) return hideHint();
    if (!hint.hidden && inspectedTheme === theme && inspectedYear === year) return;
    const ids = groups.get(theme.id).get(year) || [];
    if (!ids.length && year !== theme.since) return hideHint();
    inspectedTheme = theme;
    inspectedYear = year;
    if (ids.length) {
      hint.replaceChildren(...ids.map(id => {
        const paper = papers[id];
        const row = document.createElement('div');
        row.className = 'hint-paper kind-key';
        row.dataset.kind = paper.kind;
        const venue = document.createElement('span');
        venue.textContent = paper.venue.replace(/\s+\d{4}$/, '');
        const date = document.createElement('span');
        date.textContent = year;
        const name = document.createElement('strong');
        name.textContent = paper.shortName || paper.name;
        row.append(venue, date, name);
        return row;
      }));
    } else {
      hint.textContent = theme.name + ' began in ' + year;
    }
    const point = new DOMPoint(x(year), y(theme)).matrixTransform(chart.getScreenCTM());
    const box = chart.parentElement.getBoundingClientRect();
    hint.hidden = false;
    const px = point.x - box.left, py = point.y - box.top;
    const left = px + hint.offsetWidth + 10 <= box.width ? px + 10 : px - hint.offsetWidth - 10;
    hint.style.left = Math.max(2, left) + 'px';
    const top = py >= hint.offsetHeight + 10 ? py - hint.offsetHeight - 10 : py + 10;
    hint.style.top = Math.max(0, Math.min(top, box.height - hint.offsetHeight)) + 'px';
    probe.setAttribute('x1', x(year));
    probe.setAttribute('x2', x(year));
    probe.setAttribute('visibility', 'visible');
  }
  chart.addEventListener('pointermove', event => {
    if (!probe || event.pointerType === 'touch') return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(chart.getScreenCTM().inverse());
    const theme = themes[Math.floor(point.y / rowHeight)];
    if (!theme || point.x < plotLeft-8 || point.x > plotRight+8) return hideHint();
    inspect(theme, yearAt(point.x));
  });
  chart.addEventListener('focusin', event => {
    if (!event.target.matches(':focus-visible')) return;
    const theme = themes.find(item => item.id === event.target.closest('.rail-group')?.dataset.theme);
    if (theme) inspect(theme, Number(event.target.dataset.year || event.target.dataset.start));
  });
  chart.addEventListener('pointerleave', hideHint);
  chart.addEventListener('focusout', hideHint);
  chart.addEventListener('keydown', event => {
    const id = event.target.closest('[data-label]')?.dataset.label;
    if (!id) return;
    const index = themes.findIndex(theme => theme.id === id);
    const next = {ArrowLeft: index - 1, ArrowUp: index - 1, ArrowRight: index + 1, ArrowDown: index + 1, Home: 0, End: themes.length - 1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const theme = themes[(next + themes.length) % themes.length];
    chart.querySelector('[data-label="' + theme.id + '"]').focus({preventScroll: true});
    chooseDirection(theme);
  });

  function highlight() {
    chart.querySelectorAll('[data-label]').forEach(label => {
      label.setAttribute('aria-pressed', String(label.dataset.label === selectedTheme.id));
    });
    chart.querySelectorAll('.rail-group').forEach(lane => {
      const active = lane.dataset.theme === selectedTheme.id;
      lane.classList.toggle('active', active);
      lane.querySelectorAll('.junction').forEach(dot => {
        dot.classList.toggle('here', active && +dot.parentNode.dataset.year === footerYear && dot.parentNode.dataset.kind === papers[selectedPaper].kind);
      });
    });
  }

  function updateFooter(year) {
    const releases = groups.get(selectedTheme.id);
    const key = [selectedTheme.id, year, selectedPaper].join('-');
    if (key === footerKey) return;
    footerKey = key;
    footerYear = year;
    highlight();
    const bridges = byId('bridges');
    bridges.replaceChildren();
    for (const {paper, related} of connections) {
      const owner = ownerOf(paper);
      const matches = yearOf(paper) === year && (owner === selectedTheme || related === selectedTheme.id);
      const path = chart.querySelector('[data-connection="' + paper + '"]');
      if (path) {
        path.style.display = yearOf(paper) > year ? 'none' : '';
        path.classList.toggle('active', matches);
      }
      if (!matches) continue;
      const neighbor = owner === selectedTheme ? themes.find(theme => theme.id === related) : owner;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bridge kind-key';
      button.dataset.kind = papers[paper].kind;
      button.dataset.paper = paper;
      button.textContent = papers[paper].name;
      button.title = papers[paper].name + ' · ' + neighbor.name;
      button.setAttribute('aria-label', button.title + ' · ' + papers[paper].kind);
      button.addEventListener('click', () => chooseFooterPaper(bridges, owner, paper));
      bridges.append(button);
    }
    bridges.parentElement.hidden = !bridges.childElementCount;
    const list = byId('year-papers');
    list.replaceChildren();
    const ids = releases.get(year) || [];
    const title = byId('year-papers-title');
    title.textContent = year;
    title.setAttribute('aria-label', selectedTheme.name + ' publications in ' + year);
    for (const id of ids) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.paper = id;
      button.className = 'kind-key';
      button.dataset.kind = papers[id].kind;
      button.textContent = papers[id].shortName || papers[id].name;
      button.setAttribute('aria-label', papers[id].name + ' · ' + papers[id].kind);
      button.setAttribute('aria-pressed', String(id === selectedPaper));
      button.addEventListener('click', () => chooseFooterPaper(list, selectedTheme, id));
      list.append(button);
    }
  }

  function setYear(year, paperYear) {
    through = year;
    if (clip) {
      const pos = x(through);
      clip.setAttribute('width', pos + 16);
      scan.setAttribute('x1', pos);
      scan.setAttribute('x2', pos);
      scan.style.display = through === lastYear ? 'none' : '';
    }
    if (year !== shownYear) {
      shownYear = year;
      slider.value = year;
      yearLabel.value = year;
      hideHint();
      chart.querySelectorAll('.chart-action[data-year], .chart-action[data-start]').forEach(marker => {
        const visible = Number(marker.dataset.year || marker.dataset.start) <= year;
        marker.setAttribute('tabindex', visible ? '0' : '-1');
        marker.setAttribute('aria-hidden', String(!visible));
        marker.style.pointerEvents = visible ? '' : 'none';
      });
    }
    updateFooter(Math.min(year, paperYear ?? year));
  }

  slider.addEventListener('input', () => setYear(+slider.value));
  new ResizeObserver(draw).observe(chart);

  return (theme, id, preserveYear) => {
    selectedTheme = theme;
    selectedPaper = id;
    byId('timeline').style.setProperty('--accent', 'var(--'+theme.id+')');
    if (preserveYear) {
      setYear(through, footerYear);
    } else {
      setYear(Math.max(through, yearOf(id)), yearOf(id));
    }
  };
};
