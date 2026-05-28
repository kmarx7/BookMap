/* radial.js — BookMap radial diagram engine */
(function () {
  'use strict';

  function buildHeroNodeInner(n) {
    const dot = document.createElement('span');
    dot.className = 'rn-dot';
    const label = document.createElement('span');
    label.className = 'rn-label';
    label.textContent = n.label;
    const frag = document.createDocumentFragment();
    frag.appendChild(dot);
    frag.appendChild(label);
    if (n.dir === 'A' && n.tag) {
      const tag = document.createElement('span');
      tag.className = 'rn-tag';
      tag.textContent = n.tag;
      frag.appendChild(tag);
    }
    return frag;
  }

  function buildDemoNodeInner(n) {
    const frag = document.createDocumentFragment();
    if (n.dir === 'A') {
      const head = document.createElement('div');
      head.className = 'rn-head';
      const level = document.createElement('span');
      level.className = 'rn-level';
      level.textContent = n.level;
      const branch = document.createElement('span');
      branch.className = 'rn-branch';
      branch.textContent = n.branch;
      head.appendChild(level);
      head.appendChild(branch);
      frag.appendChild(head);
      const title = document.createElement('div');
      title.className = 'rn-title';
      title.textContent = n.label;
      frag.appendChild(title);
      const ul = document.createElement('ul');
      ul.className = 'rn-books';
      (n.books || []).forEach(function (book, bi) {
        const li = document.createElement('li');
        const num = document.createElement('span');
        num.className = 'rn-num';
        num.textContent = bi + 1;
        li.appendChild(num);
        li.appendChild(document.createTextNode(book));
        li.addEventListener('click', function (e) {
          e.stopPropagation();
          if (window.openBookModal) window.openBookModal(book, '', n.label);
        });
        ul.appendChild(li);
      });
      frag.appendChild(ul);
    } else {
      const genre = document.createElement('div');
      genre.className = 'rn-genre';
      const swatch = document.createElement('i');
      genre.appendChild(swatch);
      genre.appendChild(document.createTextNode(n.label.toUpperCase()));
      frag.appendChild(genre);
      const book = document.createElement('div');
      book.className = 'rn-book';
      book.textContent = n.book;
      book.addEventListener('click', function (e) {
        e.stopPropagation();
        if (window.openBookModal) window.openBookModal(n.book, n.author, n.label);
      });
      frag.appendChild(book);
      const author = document.createElement('div');
      author.className = 'rn-author';
      author.textContent = n.author;
      frag.appendChild(author);
    }
    return frag;
  }

  function buildRadial(container, config) {
    if (!container) return { play: function () {}, reset: function () {} };

    var mode        = config.mode;
    var center      = config.center;
    var nodes       = config.nodes;
    var enableHover = !!config.hover;
    var isHero      = mode === 'hero';

    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('radial-svg');
    svg.setAttribute('aria-hidden', 'true');

    var centerWrap = document.createElement('div');
    centerWrap.className = 'radial-center';
    var pulse1 = document.createElement('div');
    pulse1.className = 'rc-pulse';
    var pulse2 = document.createElement('div');
    pulse2.className = 'rc-pulse rc-pulse-2';
    var pill = document.createElement('div');
    pill.className = 'rc-pill';
    if (!isHero && center.sub) {
      var sub = document.createElement('span');
      sub.className = 'rc-sub';
      sub.textContent = center.sub;
      pill.appendChild(sub);
    }
    pill.appendChild(document.createTextNode(center.label));
    centerWrap.appendChild(pulse1);
    centerWrap.appendChild(pulse2);
    centerWrap.appendChild(pill);

    var nodeEls = [];
    var lineEls = [];

    nodes.forEach(function (n, i) {
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.classList.add('radial-line', n.dir === 'A' ? 'rl-A' : 'rl-B');
      if (n.genre) path.classList.add('g-' + n.genre);
      path.dataset.i = i;
      svg.appendChild(path);
      lineEls.push(path);

      var el = document.createElement('div');
      el.className = 'radial-node rn-' + n.dir;
      if (n.genre) el.classList.add('g-' + n.genre);
      el.dataset.i = i;
      el.appendChild(isHero ? buildHeroNodeInner(n) : buildDemoNodeInner(n));
      container.appendChild(el);
      nodeEls.push(el);
    });

    container.insertBefore(centerWrap, container.firstChild);
    container.insertBefore(svg, container.firstChild);

    var R_RATIO = isHero ? 0.70 : 0.60;

    function positionNodes() {
      var w = container.offsetWidth;
      var h = container.offsetHeight;
      if (!w || !h) return;
      var cx = w / 2, cy = h / 2;
      var r = Math.min(cx, cy) * R_RATIO;
      nodes.forEach(function (n, i) {
        var rad = n.angle * Math.PI / 180;
        var nx = cx + r * Math.cos(rad);
        var ny = cy - r * Math.sin(rad);
        nodeEls[i].style.left = nx + 'px';
        nodeEls[i].style.top  = ny + 'px';
        var dx = nx - cx, dy = ny - cy;
        var len = Math.sqrt(dx * dx + dy * dy);
        var path = lineEls[i];
        path.setAttribute('d', 'M ' + cx + ',' + cy + ' L ' + nx + ',' + ny);
        path.style.strokeDasharray = len + ' ' + len;
        if (!path._played) path.style.strokeDashoffset = len;
      });
    }

    requestAnimationFrame(positionNodes);
    var ro = new ResizeObserver(positionNodes);
    ro.observe(container);

    /* Hover + touch */
    if (enableHover) {
      function activate(el, line) {
        container.classList.add('hovering');
        el.classList.add('is-active');
        line.classList.add('is-active');
      }
      function deactivate(el, line) {
        container.classList.remove('hovering');
        el.classList.remove('is-active');
        line.classList.remove('is-active');
      }
      nodeEls.forEach(function (el, i) {
        var line = lineEls[i];
        el.addEventListener('mouseenter', function () { activate(el, line); });
        el.addEventListener('mouseleave', function () { deactivate(el, line); });
        el.addEventListener('touchstart', function (e) {
          e.preventDefault();
          var isActive = el.classList.contains('is-active');
          nodeEls.forEach(function (n, j) { deactivate(n, lineEls[j]); });
          if (!isActive) activate(el, line);
        }, { passive: false });
      });
      document.addEventListener('touchstart', function (e) {
        var inside = nodeEls.some(function (n) { return n.contains(e.target); });
        if (!inside) nodeEls.forEach(function (n, j) { deactivate(n, lineEls[j]); });
      }, { passive: true });
    }

    var played = false;

    function play() {
      if (played) return;
      played = true;
      positionNodes();
      container.classList.add('in-1');
      setTimeout(function () {
        container.classList.add('in-2');
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            lineEls.forEach(function (path, i) {
              if (nodes[i].dir === 'A') { path._played = true; path.style.strokeDashoffset = 0; }
            });
          });
        });
      }, 520);
      setTimeout(function () {
        container.classList.add('in-3');
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            lineEls.forEach(function (path, i) {
              if (nodes[i].dir === 'B') { path._played = true; path.style.strokeDashoffset = 0; }
            });
          });
        });
      }, 1150);
    }

    function reset() {
      played = false;
      container.classList.remove('in-1', 'in-2', 'in-3');
      lineEls.forEach(function (path) {
        path._played = false;
        var len = parseFloat(path.style.strokeDasharray) || 0;
        path.style.strokeDashoffset = len;
      });
      setTimeout(play, 80);
    }

    return { play: play, reset: reset };
  }

  window.buildRadial = buildRadial;
})();
