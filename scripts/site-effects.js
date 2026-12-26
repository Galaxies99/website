(function() {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var compactViewport = window.matchMedia('(max-width: 767px)');
  var stage = document.querySelector('.profile-stage');
  var nav = document.querySelector('.site-nav');
  var animations = new Set();

  // Animate only after intersection. Content stays readable before JS runs.
  function reveal(element, delay) {
    if (reducedMotion.matches || !element.animate) return;
    var animation = element.animate([
      { opacity: 0, transform: compactViewport.matches ? 'translateY(10px)' : 'translateY(18px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], {
      duration: compactViewport.matches ? 420 : 650,
      delay: compactViewport.matches ? Math.min(delay || 0, 120) : delay || 0,
      easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
      fill: 'backwards'
    });
    animations.add(animation);
    animation.onfinish = function() { animations.delete(animation); };
  }

  if ('IntersectionObserver' in window) {
    var reveals = new IntersectionObserver(function(entries, observer) {
      entries.forEach(function(entry) {
        if (!entry.isIntersecting) return;
        reveal(entry.target, Number(entry.target.dataset.revealDelay));
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.06 });

    document.querySelectorAll('.profile-name-row, .profile-intro, .profile-portrait, #profileCaption, .profile-link').forEach(function(element, index) {
      element.dataset.revealDelay = Math.min(index * 55, 330);
      reveals.observe(element);
    });
    document.querySelectorAll('.site-section .section-title, .news-list > li, .publications-table tr:not(.publications-head-row), .mentoring-group, .misc-subsection').forEach(function(element) {
      reveals.observe(element);
    });

    if (stage) {
      new IntersectionObserver(function(entries) {
        stage.classList.toggle('hero-in-view', entries[0].isIntersecting);
      }).observe(stage);
    }
  }

  // One scheduled update per frame for pointer and scroll feedback.
  var pointerFrame = 0;
  function resetPointer() {
    cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    if (!stage) return;
    ['--pointer-x', '--pointer-y', '--portrait-x', '--portrait-y'].forEach(function(property) {
      stage.style.removeProperty(property);
    });
  }

  if (stage) {
    stage.addEventListener('pointermove', function(event) {
      if (reducedMotion.matches || compactViewport.matches || !finePointer.matches || event.pointerType === 'touch') return;
      cancelAnimationFrame(pointerFrame);
      pointerFrame = requestAnimationFrame(function() {
        var bounds = stage.getBoundingClientRect();
        var x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
        var y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
        stage.style.setProperty('--pointer-x', (x * 100).toFixed(1) + '%');
        stage.style.setProperty('--pointer-y', (y * 100).toFixed(1) + '%');
        stage.style.setProperty('--portrait-x', ((0.5 - y) * 7).toFixed(2) + 'deg');
        stage.style.setProperty('--portrait-y', ((x - 0.5) * 9).toFixed(2) + 'deg');
        pointerFrame = 0;
      });
    }, { passive: true });
    stage.addEventListener('pointerleave', resetPointer);
    window.addEventListener('blur', resetPointer);
  }

  reducedMotion.addEventListener('change', function() {
    resetPointer();
    if (reducedMotion.matches) {
      animations.forEach(function(animation) { animation.cancel(); });
      animations.clear();
    }
  });
  finePointer.addEventListener('change', resetPointer);
  compactViewport.addEventListener('change', resetPointer);

  document.addEventListener('visibilitychange', function() {
    document.documentElement.classList.toggle('effects-paused', document.hidden);
    if (document.hidden) resetPointer();
  });

  if (!nav) return;
  var links = Array.from(nav.querySelectorAll('a[href^="#"]'));
  var sections = links.map(function(link) {
    return document.querySelector(link.getAttribute('href'));
  });
  var more = nav.querySelector('.site-nav-more');
  var primary = nav.querySelector('.site-nav-links');
  var scrollFrame = 0;
  function updateScroll() {
    scrollFrame = 0;
    var height = document.documentElement.scrollHeight - window.innerHeight;
    var progress = height > 0 ? Math.max(0, Math.min(1, window.scrollY / height)) : 0;
    nav.style.setProperty('--reading-progress', progress.toFixed(4));
    var current = 0;
    var currentTop = -Infinity;
    var navBottom = nav.getBoundingClientRect().bottom + 100;
    sections.forEach(function(section, index) {
      if (!section) return;
      var top = section.getBoundingClientRect().top;
      if (top <= navBottom && top > currentTop) {
        current = index;
        currentTop = top;
      }
    });
    if (progress >= 0.999) current = links.length - 1;
    // Reveal a newly active section on narrow screens, without overriding manual swipes.
    var active = links[current];
    if (primary && active.parentElement === primary && !active.hasAttribute('aria-current') &&
        primary.scrollWidth > primary.clientWidth) {
      primary.scrollLeft = active.offsetLeft - (primary.clientWidth - active.offsetWidth) / 2;
    }
    links.forEach(function(link, index) {
      if (index === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (more) more.classList.toggle('is-current', more.contains(links[current]));
  }
  function scheduleScroll() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  }
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', scheduleScroll);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleScroll).observe(document.body);
  if (document.fonts) document.fonts.ready.then(scheduleScroll);
  updateScroll();
})();

(function() {
  'use strict';

  const viewport = document.getElementById('talks-viewport');
  if (!viewport) return;
  const talks = Array.from(viewport.querySelectorAll('li'));
  const newer = document.getElementById('newer-talk');
  const older = document.getElementById('older-talk');
  const controls = newer.parentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function updateControls() {
    const end = viewport.scrollWidth - viewport.clientWidth;
    controls.hidden = end <= 1;
    newer.disabled = viewport.scrollLeft <= 1;
    older.disabled = viewport.scrollLeft >= end - 1;
  }

  function scrollToPosition(left) {
    viewport.scrollTo({left, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }

  function step(direction) {
    const edge = viewport.getBoundingClientRect().left;
    const order = direction > 0 ? talks : talks.slice().reverse();
    const next = order.find(talk => direction * (talk.getBoundingClientRect().left - edge) > 2);
    if (next) scrollToPosition(viewport.scrollLeft + next.getBoundingClientRect().left - edge);
  }

  newer.addEventListener('click', () => step(-1));
  older.addEventListener('click', () => step(1));
  viewport.addEventListener('scroll', updateControls, {passive: true});
  new ResizeObserver(updateControls).observe(viewport);
  updateControls();

  viewport.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    switch (event.key) {
      case 'ArrowLeft': step(-1); break;
      case 'ArrowRight': step(1); break;
      case 'Home': scrollToPosition(0); break;
      case 'End': scrollToPosition(viewport.scrollWidth); break;
      default: return;
    }
    event.preventDefault();
  });

  // Touch and trackpads scroll natively. Capture a mouse drag only once it moves,
  // so an ordinary click on a host, speaker or replay link keeps working.
  let drag;
  let dragged = false;
  viewport.addEventListener('pointerdown', event => {
    dragged = false;
    if (event.pointerType === 'mouse' && event.button === 0) {
      drag = {id: event.pointerId, x: event.clientX, left: viewport.scrollLeft};
    }
  });
  viewport.addEventListener('dragstart', event => event.preventDefault());
  viewport.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const distance = event.clientX - drag.x;
    if (!dragged) {
      if (Math.abs(distance) < 6) return;
      dragged = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    event.preventDefault();
    viewport.scrollLeft = drag.left - distance;
  });
  function finishDrag(event) {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    viewport.classList.remove('is-dragging');
  }
  viewport.addEventListener('pointerleave', event => { if (!dragged) finishDrag(event); });
  viewport.addEventListener('pointerup', finishDrag);
  viewport.addEventListener('pointercancel', finishDrag);
  viewport.addEventListener('lostpointercapture', finishDrag);
  viewport.addEventListener('click', event => {
    if (dragged && event.detail) event.preventDefault();
  }, true);
})();
