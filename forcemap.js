(function () {
  'use strict';

  var C = {
    accent:   '#c9a84c',
    accentGlow:'rgba(201,168,76,.45)',
    nodeA:    '#5a93b8',
    nodeADim: 'rgba(90,147,184,.2)',
    novel:    '#c97a5c',
    essay:    '#7a9676',
    human:    '#6f93b3',
    social:   '#c9a84c',
    phil:     '#9b87b8',
  };
  function gc(genre) { return C[genre] || C.nodeA; }

  function buildForceMap(container, config) {
    if (!container) return { stop: function () {}, restart: function () {} };
    if (typeof d3 === 'undefined') { console.error('D3.js not loaded'); return { stop: function(){}, restart: function(){} }; }

    container.innerHTML = '';

    var W = container.offsetWidth  || 720;
    var H = container.offsetHeight || 500;
    var keyword = config.center.label;

    /* ── SVG (links layer) ────────────────────────────── */
    var svg = d3.select(container).append('svg')
      .attr('class', 'fm-svg')
      .attr('aria-hidden', 'true')
      .style('position', 'absolute').style('inset', '0')
      .style('width', '100%').style('height', '100%')
      .style('overflow', 'visible').style('pointer-events', 'none').style('z-index', '1');

    var defs = svg.append('defs');
    // Glow filter
    var filt = defs.append('filter').attr('id', 'fm-glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    filt.append('feGaussianBlur').attr('stdDeviation', '3').attr('result', 'blur');
    filt.append('feMerge').selectAll('feMergeNode').data(['blur', 'SourceGraphic']).enter().append('feMergeNode').attr('in', function(d){ return d; });

    var linesG = svg.append('g');

    /* ── Build nodes & links ──────────────────────────── */
    var simNodes = [{ id: 'center', type: 'center', label: keyword, x: W / 2, y: H / 2, fx: null, fy: null }];
    var simLinks = [];

    config.nodes.forEach(function (n, i) {
      var id = (n.dir || 'N') + i;
      var angle = (i / config.nodes.length) * 2 * Math.PI;
      var r = n.dir === 'A' ? 200 : 165;
      simNodes.push(Object.assign({ id: id, x: W/2 + r * Math.cos(angle), y: H/2 + r * Math.sin(angle) }, n));
      simLinks.push({ source: 'center', target: id, dir: n.dir, genre: n.genre });
    });

    /* ── SVG lines ────────────────────────────────────── */
    var lineEls = simLinks.map(function (l) {
      return linesG.append('line')
        .attr('stroke', l.dir === 'A' ? C.nodeA : gc(l.genre))
        .attr('stroke-width', l.dir === 'A' ? 1.4 : 1.1)
        .attr('stroke-dasharray', l.dir === 'B' ? '5 5' : null)
        .attr('opacity', 0)
        .style('transition', 'opacity .4s ease');
    });

    /* ── HTML node elements ───────────────────────────── */
    var nodeEls = {};

    simNodes.forEach(function (n) {
      var el = document.createElement('div');
      el.className = 'fm-node fm-node--' + n.type + (n.genre ? ' g-' + n.genre : '');

      if (n.type === 'center') {
        el.innerHTML =
          '<div class="fm-center">' +
            '<span class="fm-center-sub">KEYWORD</span>' +
            '<span class="fm-center-kw">' + n.label + '</span>' +
          '</div>';
      } else if (n.dir === 'A') {
        var books = (n.books || []).map(function (b, bi) {
          return '<li data-title="' + escAttr(b) + '" data-genre="' + escAttr(n.label) + '">' +
            '<span class="fm-num">' + (bi + 1) + '</span>' + b + '</li>';
        }).join('');
        el.innerHTML =
          '<div class="fm-depth-card">' +
            '<div class="fm-depth-head">' +
              '<span class="fm-level-badge">' + n.level + '</span>' +
              '<span class="fm-branch-code">' + n.branch + '</span>' +
            '</div>' +
            '<div class="fm-depth-title">' + n.label + '</div>' +
            '<ul class="fm-book-list">' + books + '</ul>' +
          '</div>';
      } else {
        el.innerHTML =
          '<div class="fm-genre-card">' +
            '<div class="fm-genre-label"><i></i>' + (n.label || '').toUpperCase() + '</div>' +
            '<div class="fm-genre-book" data-title="' + escAttr(n.book) + '" data-author="' + escAttr(n.author||'') + '" data-genre="' + escAttr(n.label) + '">' + n.book + '</div>' +
            '<div class="fm-genre-author">' + (n.author || '') + '</div>' +
          '</div>';
      }

      el.style.cssText = 'position:absolute;transform:translate(-50%,-50%);z-index:3;opacity:0;transition:opacity .5s ease,filter .25s ease;';
      container.appendChild(el);
      nodeEls[n.id] = { el: el, node: n };
    });

    /* ── Click handlers ───────────────────────────────── */
    container.addEventListener('click', function (e) {
      var li   = e.target.closest('.fm-book-list li');
      var book = e.target.closest('.fm-genre-book');
      if (li)   window.openBookModal && window.openBookModal(li.dataset.title,   '',                  li.dataset.genre);
      if (book) window.openBookModal && window.openBookModal(book.dataset.title, book.dataset.author, book.dataset.genre);
    });

    /* ── Hover dimming ────────────────────────────────── */
    Object.keys(nodeEls).forEach(function (id) {
      var item = nodeEls[id];
      item.el.addEventListener('mouseenter', function () {
        container.classList.add('fm-hovering');
        Object.keys(nodeEls).forEach(function (oid) {
          nodeEls[oid].el.style.filter = oid === id ? '' : 'opacity(.28) saturate(.5)';
        });
        lineEls.forEach(function (line, i) {
          var tgtId = typeof simLinks[i].target === 'object' ? simLinks[i].target.id : simLinks[i].target;
          line.attr('opacity', tgtId === id ? '1' : '0.05').attr('stroke-width', tgtId === id ? '2' : '0.8');
        });
      });
      item.el.addEventListener('mouseleave', function () {
        container.classList.remove('fm-hovering');
        Object.keys(nodeEls).forEach(function (oid) { nodeEls[oid].el.style.filter = ''; });
        lineEls.forEach(function (line, i) {
          line.attr('opacity', '0.55').attr('stroke-width', simLinks[i].dir === 'A' ? '1.4' : '1.1');
        });
      });
    });

    /* ── D3 simulation ────────────────────────────────── */
    var sim = d3.forceSimulation(simNodes)
      .force('link', d3.forceLink(simLinks).id(function (d) { return d.id; })
        .distance(function (l) { return l.dir === 'A' ? 215 : 180; }).strength(0.65))
      .force('charge', d3.forceManyBody().strength(-750))
      .force('center', d3.forceCenter(W / 2, H / 2).strength(0.04))
      .force('collide', d3.forceCollide().radius(function (d) {
        return d.type === 'center' ? 80 : (d.dir === 'A' ? 120 : 90);
      }).iterations(4).strength(0.8))
      .alphaDecay(0.025)
      .on('tick', tick);

    function tick() {
      simNodes.forEach(function (n) {
        n.x = Math.max(20, Math.min(W - 20, n.x));
        n.y = Math.max(20, Math.min(H - 20, n.y));
        var item = nodeEls[n.id];
        if (item) { item.el.style.left = n.x + 'px'; item.el.style.top = n.y + 'px'; }
      });
      simLinks.forEach(function (l, i) {
        var s = l.source, t = l.target;
        lineEls[i].attr('x1', s.x).attr('y1', s.y).attr('x2', t.x).attr('y2', t.y);
      });
    }

    /* ── Drag ─────────────────────────────────────────── */
    var drag = d3.drag()
      .on('start', function (event, d) {
        if (!event.active) sim.alphaTarget(0.25).restart();
        d.fx = d.x; d.fy = d.y;
      })
      .on('drag', function (event, d) { d.fx = event.x; d.fy = event.y; })
      .on('end', function (event, d) {
        if (!event.active) sim.alphaTarget(0);
        d.fx = null; d.fy = null;
      });

    simNodes.forEach(function (n) {
      var item = nodeEls[n.id];
      if (item) d3.select(item.el).datum(n).call(drag);
    });

    /* ── Entrance animation ───────────────────────────── */
    function play() {
      // Center node appears first
      var centerEl = nodeEls['center'];
      if (centerEl) setTimeout(function () { centerEl.el.style.opacity = '1'; }, 100);
      // A-nodes
      simNodes.forEach(function (n, i) {
        if (n.dir !== 'A') return;
        var item = nodeEls[n.id];
        if (item) setTimeout(function () { item.el.style.opacity = '1'; }, 350 + i * 120);
      });
      // Lines A
      lineEls.forEach(function (line, i) {
        if (simLinks[i].dir !== 'A') return;
        setTimeout(function () { line.attr('opacity', '0.55'); }, 500);
      });
      // B-nodes + lines
      simNodes.forEach(function (n, i) {
        if (n.dir !== 'B') return;
        var item = nodeEls[n.id];
        if (item) setTimeout(function () { item.el.style.opacity = '1'; }, 900 + i * 100);
      });
      lineEls.forEach(function (line, i) {
        if (simLinks[i].dir !== 'B') return;
        setTimeout(function () { line.attr('opacity', '0.5'); }, 950);
      });
    }

    /* ── ResizeObserver ───────────────────────────────── */
    var ro = new ResizeObserver(function () {
      var w = container.offsetWidth, h = container.offsetHeight;
      W = w; H = h;
      sim.force('center', d3.forceCenter(w / 2, h / 2));
      sim.alpha(0.25).restart();
    });
    ro.observe(container);

    return {
      play: play,
      stop: function () { sim.stop(); ro.disconnect(); },
      restart: function () {
        Object.keys(nodeEls).forEach(function (id) { nodeEls[id].el.style.opacity = '0'; });
        lineEls.forEach(function (l) { l.attr('opacity', 0); });
        sim.alpha(1).restart();
        setTimeout(play, 200);
      }
    };
  }

  function escAttr(str) {
    return (str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  window.buildForceMap = buildForceMap;
})();
