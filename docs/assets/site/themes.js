(() => {
  const classics = new Set(['aurora', 'evergreen', 'sandstone', 'graphite', 'dawn', 'catppuccin', 'nord', 'rose-pine', 'paper', 'dracula']);
  const ids = ['tidal', 'sunset', 'jade', 'iris', 'rice-paper', 'glacier', ...classics];
  const ansi = ['black','red','green','yellow','blue','magenta','cyan','white'];
  const gallery = document.querySelector('#gallery');
  const dialog = document.querySelector('#detail');
  const search = document.querySelector('#search');
  const status = document.querySelector('#status');
  let themes = [], mode = location.hash === '#classic' ? 'classic' : 'all';

  async function load(id) {
    const url = new URL('themes/' + id + '.qs-theme', document.baseURI);
    const response = await fetch(url);
    if (!response.ok) throw new Error(id);
    const theme = await response.json();
    if (theme.id !== id || !Object.values({...theme.ui, ...theme.term}).every(v => /^#[a-f0-9]{6}$/i.test(v))) throw new Error(id);
    return {...theme, url: url.href};
  }

  function card(theme, large = false) {
    const node = document.querySelector('#card').content.firstElementChild.cloneNode(true);
    const get = selector => node.querySelector(selector);
    const {name, tag, term, ui, url} = theme;
    get('h2').textContent = name;
    get('.tag').textContent = tag;
    get('.author').textContent = theme.author + '  /  ' + (theme.mode === 'dark' ? '深色' : '浅色') +
      (classics.has(theme.id) ? '  /  经典回归' : '');
    const preview = get('.preview');
    const colors = {terminal:term.bg, title:ui.bgTitlebar, label:ui.text2, fg:term.fg, cursor:term.cursor};
    for (const key of ansi) colors[key] = term[key];
    for (const [key, color] of Object.entries(colors)) preview.style.setProperty('--' + key, color);
    if (large) {
      preview.disabled = true;
      get('h2').id = 'selected-title';
      get('.description').textContent = theme.description + '  ANSI 标准色与高亮色';
      for (const key of [...ansi, ...ansi.map(k => 'bright' + k[0].toUpperCase() + k.slice(1))]) {
        const chip = document.createElement('span');
        chip.style.background = term[key];
        chip.title = key + ' ' + term[key];
        get('.palette').append(chip);
      }
    } else {
      preview.setAttribute('aria-label', '预览' + name);
      preview.onclick = () => {
        document.querySelector('#selected').replaceChildren(card(theme, true));
        dialog.showModal();
      };
    }
    get('a').href = url;
    get('a').download = theme.id + '.qs-theme';
    get('.copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url);
        get('.copy span').textContent = '已复制';
        setTimeout(() => { get('.copy span').textContent = '复制链接'; }, 2200);
      } catch {
        window.prompt('复制主题链接，粘贴到 Qshell 的「从官网链接导入」', url);
      }
    };
    return node;
  }

  function render() {
    const query = search.value.trim().toLowerCase();
    const shown = themes.filter(t => (mode === 'all' || t.mode === mode || (mode === 'classic' && classics.has(t.id))) &&
      [t.name,t.id,t.tag,t.author,t.description].join(' ').toLowerCase().includes(query));
    gallery.replaceChildren(...shown.map(t => card(t)));
    status.textContent = themes.length < ids.length ? '部分主题加载失败，请刷新页面重试。' :
      shown.length ? '' : '没有匹配的主题，请更换关键词或筛选条件。';
  }
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  const filters = document.querySelectorAll('[data-mode]');
  function syncFilter() {
    for (const f of filters) f.setAttribute('aria-pressed', String(f.dataset.mode === mode));
  }
  syncFilter();
  for (const b of filters) b.onclick = () => {
    mode = b.dataset.mode;
    if (mode === 'classic' || location.hash === '#classic') {
      history.replaceState(null, '', location.pathname + location.search + (mode === 'classic' ? '#classic' : ''));
    }
    syncFilter();
    render();
  };
  search.addEventListener('input', render);
  Promise.allSettled(ids.map(load)).then(results => {
    themes = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    render();
  });
})();
