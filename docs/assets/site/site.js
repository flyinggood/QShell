(function () {
  'use strict';

  // ── Theme ─────────────────────────────────────────────
  const root = document.documentElement;
  const stored = (() => { try { return localStorage.getItem('qshell-site-theme'); } catch (_) { return null; } })();
  const preferred = stored || (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  root.setAttribute('data-theme', preferred);
  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('qshell-site-theme', theme); } catch (_) { /* ignore */ }
    document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
      b.setAttribute('aria-label', theme === 'dark' ? '切换到浅色模式' : '切换到深色模式');
      b.setAttribute('title', theme === 'dark' ? '切换到浅色模式' : '切换到深色模式');
    });
  }
  setTheme(preferred);
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => {
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  }));

  // ── Mobile navigation ─────────────────────────────────
  const navToggle = document.querySelector('[data-nav-toggle]');
  const nav = document.querySelector('[data-site-nav]');
  if (navToggle && nav) {
    navToggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => {
      nav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }));
  }

  // ── Header shadow on scroll ───────────────────────────
  const header = document.querySelector('.site-header');
  const onScroll = () => { if (header) header.classList.toggle('scrolled', window.scrollY > 8); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // ── Reveal on scroll ──────────────────────────────────
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach((el) => io.observe(el));
  }

  // ── Product tour tabs ─────────────────────────────────
  const tourTabs = Array.from(document.querySelectorAll('.tour-tab'));
  const tourImg = document.getElementById('tourImage');
  const tourTitle = document.getElementById('tourTitle');
  const tourDesc = document.getElementById('tourDesc');
  if (tourTabs.length && tourImg) {
    const selectTour = (tab) => {
      tourTabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      const src = tab.getAttribute('data-src');
      if (src) { tourImg.classList.add('switching'); setTimeout(() => { tourImg.src = src; tourImg.alt = tab.getAttribute('data-title') || 'Qshell 界面'; tourImg.classList.remove('switching'); }, reduce ? 0 : 150); }
      if (tourTitle) tourTitle.textContent = tab.getAttribute('data-title') || '';
      if (tourDesc) tourDesc.textContent = tab.getAttribute('data-desc') || '';
    };
    tourTabs.forEach((tab, i) => {
      tab.addEventListener('click', () => selectTour(tab));
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = tourTabs[(i + (e.key === 'ArrowRight' ? 1 : tourTabs.length - 1)) % tourTabs.length];
        next.focus(); selectTour(next);
      });
    });
    selectTour(tourTabs[0]);
  }

  // ── Copy buttons ──────────────────────────────────────
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy') || '';
      try {
        let copied = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try { await navigator.clipboard.writeText(text); copied = true; } catch (_) { /* fall back below */ }
        }
        if (!copied) {
          const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          copied = document.execCommand('copy'); ta.remove();
        }
        if (!copied) throw new Error('copy failed');
        const old = btn.getAttribute('data-label') || btn.textContent;
        btn.setAttribute('data-label', old);
        btn.textContent = '已复制';
        setTimeout(() => { btn.textContent = old; }, 1600);
      } catch (_) { /* ignore */ }
    });
  });

  // ── Manual: TOC search, active heading, progress, print ─
  const article = document.querySelector('.manual-article');
  if (article) {
    const links = Array.from(document.querySelectorAll('.manual-nav a'));
    const navItems = Array.from(document.querySelectorAll('.manual-nav > li'));
    const search = document.getElementById('manualSearch');
    const count = document.getElementById('manualSearchCount');
    const empty = document.getElementById('manualSearchEmpty');
    if (search) {
      const applyFilter = () => {
        const q = search.value.trim().toLowerCase();
        let shown = 0;
        navItems.forEach((li) => {
          const text = li.textContent.toLowerCase();
          const hit = !q || text.includes(q);
          li.style.display = hit ? '' : 'none';
          if (hit) shown += 1;
        });
        if (count) count.textContent = q ? `${shown} 个章节` : '';
        if (empty) empty.hidden = !q || shown > 0;
      };
      search.addEventListener('input', applyFilter);
      search.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const first = links.find((a) => a.offsetParent !== null);
          if (first) { e.preventDefault(); first.click(); }
        }
      });
    }
    // active section highlight
    const headings = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
    if ('IntersectionObserver' in window && headings.length) {
      const setActive = (id) => links.forEach((a) => a.classList.toggle('active', a.hash === '#' + id));
      const hio = new IntersectionObserver((entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setActive(visible[0].target.id);
      }, { rootMargin: '-72px 0px -68% 0px', threshold: 0 });
      headings.forEach((h) => hio.observe(h));
    }
    // reading progress
    const bar = document.getElementById('readProgress');
    const updateProgress = () => {
      if (!bar) return;
      const rect = article.getBoundingClientRect();
      const total = Math.max(1, article.offsetHeight - window.innerHeight * 0.55);
      const passed = Math.max(0, Math.min(total, -rect.top + 120));
      bar.style.transform = `scaleX(${passed / total})`;
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    // print & copy code
    document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));
    article.querySelectorAll('pre').forEach((pre) => {
      const wrap = document.createElement('div'); wrap.className = 'code-wrap';
      pre.parentNode.insertBefore(wrap, pre); wrap.appendChild(pre);
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'code-copy'; btn.textContent = '复制';
      btn.addEventListener('click', async () => {
        const text = pre.innerText;
        try { await navigator.clipboard.writeText(text); btn.textContent = '已复制'; setTimeout(() => { btn.textContent = '复制'; }, 1500); } catch (_) { /* ignore */ }
      });
      wrap.appendChild(btn);
    });
    // mobile sidebar
    const tocBtn = document.querySelector('[data-toc-toggle]');
    const sidebar = document.querySelector('.manual-sidebar');
    if (tocBtn && sidebar) tocBtn.addEventListener('click', () => {
      const open = sidebar.classList.toggle('open');
      tocBtn.setAttribute('aria-expanded', String(open));
      tocBtn.textContent = open ? '收起目录' : '展开目录';
    });
  }

  // ── Back to top ───────────────────────────────────────
  const topBtn = document.getElementById('backTop');
  if (topBtn) {
    const showTop = () => topBtn.classList.toggle('show', window.scrollY > 600);
    showTop();
    window.addEventListener('scroll', showTop, { passive: true });
    topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
  }
})();
