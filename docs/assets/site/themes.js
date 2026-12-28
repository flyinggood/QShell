import {classics, official, validate} from './theme-format.js';
import {setupComposer} from './theme-composer.js?v=1.5.98';

async function init() {
  const api = document.querySelector('meta[name=theme-api]').content;
  const cacheBust = url => {
    const u = new URL(url, location.href);
    u.searchParams.set('_', Date.now().toString(36));
    return u.href;
  };
  const ansi = ['black','red','green','yellow','blue','magenta','cyan','white'];
  const gallery = document.querySelector('#gallery');
  const dialog = document.querySelector('#detail');
  const search = document.querySelector('#search');
  const status = document.querySelector('#status');
  const communityStatus = document.querySelector('#community-status');
  const more = document.querySelector('#more');
  let curated = [], submissions = [], limit = 24, loaded = false, loading = false;
  let mode = location.hash === '#classic' ? 'classic' : 'all';
  const response = await fetch('theme-v1.schema.json');
  if (!response.ok) throw Error('schema');
  const schema = await response.json();

  async function load(id) {
    const url = new URL('themes/' + id + '.qs-theme', document.baseURI);
    const response = await fetch(url);
    if (!response.ok) throw new Error(id);
    const theme = await response.json();
    if (theme.id !== id) throw Error('主题 ID 不匹配');
    // Classic exports include three derived values ignored by the client.
    if (classics.has(id)) {
      for (const key of ['accent2', 'accentDeep', 'accentContrast']) delete theme.ui[key];
    }
    validate(theme, schema, true);
    return {...theme, url: url.href};
  }

  function communityTheme(theme) {
    validate(theme, schema);
    return {...theme, community: true, url: api + '/' + theme.id + '.qs-theme'};
  }

  function card(theme, large = false) {
    const node = document.querySelector('#card').content.firstElementChild.cloneNode(true);
    const get = selector => node.querySelector(selector);
    const {name, tag, term, ui, url} = theme;
    get('h2').textContent = name;
    get('.tag').textContent = tag || '';
    get('.author').textContent = (theme.community ? '用户作品  /  ' : '') + theme.author +
      '  /  ' + (theme.mode === 'dark' ? '深色' : '浅色') + (classics.has(theme.id) ? '  /  经典回归' : '');
    const preview = get('.preview');
    const colors = {terminal:term.bg, title:ui.bgTitlebar, label:ui.text2, fg:term.fg, cursor:term.cursor};
    for (const key of ansi) colors[key] = term[key];
    for (const [key, color] of Object.entries(colors)) preview.style.setProperty('--' + key, color);
    if (large) {
      preview.disabled = true;
      if (url) get('h2').id = 'selected-title';
      get('.description').textContent = theme.description || '';
      get('.palette').setAttribute('aria-label', 'ANSI 标准色与高亮色');
      for (const key of [...ansi, ...ansi.map(k => 'bright' + k[0].toUpperCase() + k.slice(1))]) {
        const chip = document.createElement('span');
        chip.style.background = term[key];
        chip.title = key + ' ' + term[key];
        get('.palette').append(chip);
      }
    } else {
      preview.setAttribute('aria-label', '预览' + name);
      preview.onclick = () => {
        showDetail(theme);
      };
    }
    if (!url) {
      get('.actions').remove();
      return node;
    }
    if (large) {
      const hint = document.createElement('p');
      hint.className = 'import-hint';
      hint.textContent = 'ID · ' + theme.id + (theme.community ? '　v1.5.94 起可复制链接导入，v1.5.93 请下载文件。' : '');
      get('.info').append(hint);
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

  function showDetail(theme, published = false) {
    const detail = card(theme, true);
    if (published) {
      const message = document.createElement('p');
      message.className = 'published';
      message.textContent = '已通过审核并公开。现在可以复制链接或下载主题包。';
      detail.querySelector('.info').prepend(message);
    }
    document.querySelector('#selected').replaceChildren(detail);
    dialog.showModal();
  }

  function render() {
    const query = search.value.trim().toLowerCase();
    const shown = [...curated, ...submissions].filter(t => (mode === 'all' || t.mode === mode ||
      (mode === 'community' && t.community) || (mode === 'classic' && classics.has(t.id))) &&
      [t.name,t.id,t.tag,t.author,t.description].join(' ').toLowerCase().includes(query));
    gallery.replaceChildren(...shown.slice(0, limit).map(t => card(t)));
    more.hidden = shown.length <= limit;
    if (loaded) {
      const count = loading || communityStatus.textContent ? '' : ' · 用户作品 ' + submissions.length + ' 套';
      document.querySelector('#summary').textContent = '官方精选 ' + curated.length + ' 套' + count + '。点击终端预览完整色板。';
    }
    let message = '';
    if (!loaded) message = '正在读取主题包…';
    else if (curated.length < official.length) message = '部分官方主题加载失败，请刷新页面重试。';
    else if (!shown.length && loading) message = '正在读取用户作品…';
    else if (mode === 'community' && !submissions.length) {
      if (!communityStatus.textContent) message = '还没有用户作品，欢迎上传你的第一套配色。';
    } else if (!shown.length) message = '没有匹配的主题，请更换关键词或筛选条件。';
    status.textContent = message;
  }
  more.onclick = () => { limit += 24; render(); };
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  const filters = document.querySelectorAll('[data-mode]');
  function syncFilter() {
    for (const f of filters) f.setAttribute('aria-pressed', String(f.dataset.mode === mode));
  }
  syncFilter();
  for (const b of filters) b.onclick = () => {
    mode = b.dataset.mode;
    limit = 24;
    if (mode === 'classic' || location.hash === '#classic') {
      history.replaceState(null, '', location.pathname + location.search + (mode === 'classic' ? '#classic' : ''));
    }
    syncFilter();
    render();
  };
  search.addEventListener('input', () => { limit = 24; render(); });
  Promise.allSettled(official.map(load)).then(results => {
    curated = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    loaded = true;
    render();
  });

  async function loadCommunity() {
    loading = true;
    communityStatus.replaceChildren();
    try {
      const res = await fetch(cacheBust(api), {cache: 'no-store', signal: AbortSignal.timeout(10000)});
      if (!res.ok) throw Error('社区不可用');
      const {themes} = await res.json();
      if (!Array.isArray(themes)) throw Error('无法读取用户作品');
      setOnline(true);
      // An upload can finish while this request is still in flight.
      const known = new Set(submissions.map(t => t.id));
      for (const item of themes) {
        try {
          const theme = communityTheme(item);
          if (!known.has(theme.id)) submissions.push(theme);
          known.add(theme.id);
        } catch {
          // Keep valid submissions visible even if an older record no longer passes.
          communityStatus.textContent = '部分用户作品格式不兼容，已跳过。';
        }
      }
    } catch {
      setOnline(false);
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn sm';
      retry.textContent = '重试';
      retry.onclick = loadCommunity;
      communityStatus.replaceChildren('在线投稿暂不可用。可浏览官方主题、编辑配色并保存到本机。', retry);
    } finally {
      loading = false;
      render();
    }
  }
  const setOnline = setupComposer({
    api, schema, preview: t => card(t, true),
    onPublished(data, pending) {
      if (pending) {
        communityStatus.textContent = '已提交审核，管理员通过后公开。';
        return;
      }
      const theme = communityTheme(data);
      const reload = Boolean(communityStatus.textContent);
      submissions = [theme, ...submissions.filter(t => t.id !== theme.id)];
      mode = 'community';
      limit = 24;
      search.value = '';
      syncFilter();
      render();
      showDetail(theme, true);
      if (reload) loadCommunity();
    }
  });
  loadCommunity();
}

init().catch(() => {
  document.querySelector('#status').textContent = '无法读取主题规范，请刷新页面重试。';
});
