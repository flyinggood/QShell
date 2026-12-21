(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ── Scroll progress ────────────────────────────────────────────────
  var progress = document.getElementById('scrollProgress');
  if (progress) {
    var ticking = false;
    var updateProgress = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(updateProgress); }
    }, { passive: true });
    updateProgress();
  }

  // ── Active nav link ────────────────────────────────────────────────
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.site-nav a[href^="#"]'));
  if (navLinks.length && 'IntersectionObserver' in window) {
    var sectionMap = {};
    navLinks.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var sec = document.getElementById(id);
      if (sec) sectionMap[id] = a;
    });
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove('active'); });
        var link = sectionMap[entry.target.id];
        if (link) link.classList.add('active');
      });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    Object.keys(sectionMap).forEach(function (id) {
      var sec = document.getElementById(id);
      if (sec) navIO.observe(sec);
    });
  }

  // ── Scroll tour: jump links follow the row in view ─────────────────
  var tourJump = Array.prototype.slice.call(document.querySelectorAll('.tour-jump a'));
  var tourRows = Array.prototype.slice.call(document.querySelectorAll('.tour-row'));
  if (tourJump.length && tourRows.length && 'IntersectionObserver' in window) {
    var setTourActive = function (id) {
      tourJump.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + id;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    };
    var tourIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setTourActive(entry.target.id);
      });
    }, { rootMargin: '-28% 0px -58% 0px', threshold: 0 });
    tourRows.forEach(function (row) { tourIO.observe(row); });
  }

  // ── Card spotlight follow ──────────────────────────────────────────
  Array.prototype.forEach.call(document.querySelectorAll('[data-spotlight]'), function (card) {
    card.addEventListener('pointermove', function (e) {
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - rect.left) / rect.width * 100).toFixed(1) + '%');
      card.style.setProperty('--my', ((e.clientY - rect.top) / rect.height * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', function () {
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '0%');
    });
  });

  // ── Hero 3D tilt ───────────────────────────────────────────────────
  var stage = document.querySelector('.hero-stage');
  var rig = document.querySelector('[data-tilt]');
  if (stage && rig && !reduce) {
    var canTilt = function () { return window.innerWidth > 900 && window.matchMedia('(hover: hover)').matches; };
    stage.addEventListener('pointermove', function (e) {
      if (!canTilt()) return;
      var rect = stage.getBoundingClientRect();
      var px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      var py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      var rx = (0.5 - py) * 8 + 1.5;
      var ry = (px - 0.5) * 13 - 5;
      rig.style.setProperty('--rx', rx.toFixed(2) + 'deg');
      rig.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    });
    stage.addEventListener('pointerleave', function () {
      rig.style.setProperty('--rx', '3deg');
      rig.style.setProperty('--ry', '-9deg');
    });
  }

  // ── Hero network canvas ────────────────────────────────────────────
  var hero = document.querySelector('.hero-v2');
  var canvas = document.getElementById('fxCanvas');
  if (hero && canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = 0, H = 0;
    var particles = [];
    var palette = { cyan: '79,228,255', blue: '90,156,255', violet: '167,139,250', light: false };
    var pointer = { x: -9999, y: -9999, active: false };

    var readPalette = function () {
      var cs = getComputedStyle(root);
      var toRgb = function (value, fallback) {
        value = (value || '').trim();
        if (value.charAt(0) === '#') {
          var hex = value.slice(1);
          if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
          var n = parseInt(hex, 16);
          if (!isNaN(n)) return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
        }
        return fallback;
      };
      palette.cyan = toRgb(cs.getPropertyValue('--cool-cyan'), '79,228,255');
      palette.blue = toRgb(cs.getPropertyValue('--cool-blue'), '90,156,255');
      palette.violet = toRgb(cs.getPropertyValue('--cool-violet'), '167,139,250');
      palette.light = root.getAttribute('data-theme') === 'light';
    };

    var seedParticles = function () {
      particles = [];
      var count = Math.max(22, Math.min(64, Math.round(W * H / 19000)));
      for (var i = 0; i < count; i++) {
        var tone = i % 5 === 0 ? palette.violet : (i % 3 === 0 ? palette.blue : palette.cyan);
        particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.34,
          vy: (Math.random() - 0.5) * 0.34,
          r: Math.random() * 1.6 + 0.7,
          tone: tone,
          phase: Math.random() * Math.PI * 2,
          big: i % 9 === 0
        });
      }
    };

    var resize = function () {
      var rect = hero.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
      draw(0);
    };

    var draw = function (dt) {
      ctx.clearRect(0, 0, W, H);
      var k = Math.min(3, dt / 16.67);
      var maxDist = Math.max(96, Math.min(150, W * 0.11));
      var i, j, p, q, dx, dy, d;
      for (i = 0; i < particles.length; i++) {
        p = particles[i];
        if (dt > 0) {
          p.x += p.vx * k;
          p.y += p.vy * k;
          if (pointer.active) {
            dx = p.x - pointer.x; dy = p.y - pointer.y;
            d = Math.sqrt(dx * dx + dy * dy);
            if (d < 130 && d > 0.1) {
              var push = (1 - d / 130) * 0.45 * k;
              p.x += (dx / d) * push;
              p.y += (dy / d) * push;
            }
          }
          if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
          if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
          p.phase += 0.012 * k;
        }
      }
      // links
      ctx.lineWidth = 1;
      for (i = 0; i < particles.length; i++) {
        p = particles[i];
        for (j = i + 1; j < particles.length; j++) {
          q = particles[j];
          dx = p.x - q.x; dy = p.y - q.y;
          if (Math.abs(dx) > maxDist || Math.abs(dy) > maxDist) continue;
          d = Math.sqrt(dx * dx + dy * dy);
          if (d < maxDist) {
            var a = (1 - d / maxDist) * (palette.light ? 0.2 : 0.24);
            ctx.strokeStyle = 'rgba(' + (p.tone === palette.violet ? palette.violet : palette.blue) + ',' + a.toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
      }
      // pointer beams
      if (pointer.active) {
        for (i = 0; i < particles.length; i++) {
          p = particles[i];
          dx = p.x - pointer.x; dy = p.y - pointer.y;
          d = Math.sqrt(dx * dx + dy * dy);
          if (d < 170) {
            var pa = (1 - d / 170) * (palette.light ? 0.3 : 0.34);
            ctx.strokeStyle = 'rgba(' + palette.cyan + ',' + pa.toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(pointer.x, pointer.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
        }
      }
      // nodes
      for (i = 0; i < particles.length; i++) {
        p = particles[i];
        var twinkle = 0.55 + Math.sin(p.phase) * 0.35;
        var alpha = (palette.light ? 0.55 : 0.78) * twinkle;
        ctx.save();
        ctx.shadowColor = 'rgba(' + p.tone + ',' + (palette.light ? 0.5 : 0.9) + ')';
        ctx.shadowBlur = p.big ? 16 : 8;
        ctx.fillStyle = 'rgba(' + p.tone + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.big ? p.r * 1.5 : p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (p.big) {
          ctx.strokeStyle = 'rgba(' + p.tone + ',' + (palette.light ? 0.22 : 0.28) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3.2 + Math.sin(p.phase) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    var rafId = 0;
    var lastTs = 0;
    var visible = true;
    var loop = function (ts) {
      rafId = 0;
      if (!visible || document.hidden) return;
      var dt = lastTs ? Math.min(50, ts - lastTs) : 16;
      lastTs = ts;
      draw(dt);
      rafId = window.requestAnimationFrame(loop);
    };
    var start = function () {
      if (reduce || rafId || !visible || document.hidden) return;
      lastTs = 0;
      rafId = window.requestAnimationFrame(loop);
    };
    var stop = function () {
      if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    };

    readPalette();
    var resizeTimer = 0;
    var scheduleResize = function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () { readPalette(); resize(); start(); }, 120);
    };
    resize();
    window.addEventListener('load', scheduleResize, { once: true });
    window.addEventListener('resize', scheduleResize, { passive: true });
    if ('ResizeObserver' in window) {
      new ResizeObserver(function (entries) {
        var box = entries[0].contentRect;
        if (Math.abs(box.width - W) > 0.5 || Math.abs(box.height - H) > 0.5) scheduleResize();
      }).observe(hero);
    }
    hero.addEventListener('pointermove', function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    });
    hero.addEventListener('pointerleave', function () { pointer.active = false; });
    if ('IntersectionObserver' in window) {
      var heroIO = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.01 });
      heroIO.observe(hero);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    if ('MutationObserver' in window) {
      new MutationObserver(function () {
        readPalette();
        particles.forEach(function (p, idx) { p.tone = idx % 5 === 0 ? palette.violet : (idx % 3 === 0 ? palette.blue : palette.cyan); });
        draw(0);
      }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }
    start();
  }

  // ── Live AWS SSM demo ──────────────────────────────────────────────
  var demo = document.querySelector('[data-ssm-demo]');
  if (demo) {
    var rows = Array.prototype.slice.call(demo.querySelectorAll('[data-demo-row]'));
    var fwdEl = demo.querySelector('[data-demo-fwd]');
    var runEl = demo.querySelector('[data-demo-run]');
    var connEl = demo.querySelector('[data-demo-conn]');
    var connWrap = demo.querySelector('[data-demo-conn-wrap]');
    var stopAllBtn = demo.querySelector('[data-demo-stop-all]');
    var statusEl = demo.querySelector('[data-demo-status]');
    var resetBtn = demo.querySelector('[data-demo-reset]');
    var initialStates = rows.map(function (row) { return row.getAttribute('data-state'); });
    var initialLabels = rows.map(function (row) {
      var btn = row.querySelector('[data-demo-stop]');
      return btn ? btn.textContent : '停止';
    });

    var activeRows = function () {
      return rows.filter(function (row) {
        var st = row.getAttribute('data-state');
        return st === 'running' || st === 'connecting';
      });
    };

    var renderDemo = function () {
      var active = activeRows();
      var running = active.filter(function (row) { return row.getAttribute('data-state') === 'running'; }).length;
      var connecting = active.filter(function (row) { return row.getAttribute('data-state') === 'connecting'; }).length;
      if (fwdEl) fwdEl.textContent = String(active.length);
      if (runEl) runEl.textContent = String(running);
      if (connEl) connEl.textContent = String(connecting);
      if (connWrap) connWrap.classList.toggle('is-off', connecting === 0);
      if (stopAllBtn) {
        stopAllBtn.textContent = '全部停止（' + active.length + '）';
        stopAllBtn.disabled = active.length === 0;
      }
      if (statusEl) {
        if (active.length === 0) {
          statusEl.textContent = '当前没有进行中的 SSM 连接';
          statusEl.classList.add('is-idle');
        } else {
          statusEl.textContent = 'SSM 转发 ' + active.length + (connecting > 0 ? ' · 连接中 ' + connecting : '');
          statusEl.classList.remove('is-idle');
        }
      }
    };

    var stopRow = function (row) {
      var st = row.getAttribute('data-state');
      if (st !== 'running' && st !== 'connecting') return;
      row.setAttribute('data-state', 'stopped');
      var btn = row.querySelector('[data-demo-stop]');
      if (btn) { btn.textContent = '已停止'; btn.disabled = true; }
    };

    rows.forEach(function (row) {
      var btn = row.querySelector('[data-demo-stop]');
      if (!btn) return;
      btn.addEventListener('click', function () {
        stopRow(row);
        renderDemo();
      });
    });

    if (stopAllBtn) {
      stopAllBtn.addEventListener('click', function () {
        rows.forEach(stopRow);
        renderDemo();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        rows.forEach(function (row, i) {
          row.setAttribute('data-state', initialStates[i]);
          var btn = row.querySelector('[data-demo-stop]');
          if (btn) { btn.textContent = initialLabels[i]; btn.disabled = false; }
        });
        renderDemo();
      });
    }

    renderDemo();
  }
})();
