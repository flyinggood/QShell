const $ = sel => document.querySelector(sel);
const api = $('meta[name="background-api"]').content;
const cacheBust = url => {
  const u = new URL(url, location.href);
  u.searchParams.set('_', Date.now().toString(36));
  return u.href;
};
const upload = $('#upload'), detail = $('#detail'), form = $('#submission');
const official = 'backgrounds/';
let items = [], mode = 'all', limit = 12, ready = false, submitting = false;
let previewURL = '', chosenFile = null;
const meta = item => item.width + ' × ' + item.height + ' · ' + (item.mode === 'dark' ? '深色' : '浅色');
const attribution = item => item.source === 'official' ? 'Qshell 官方' : item.author;
const downloadURL = item => (item.source === 'official' ? official : api + '/') + item.id + '.jpg';

function readEntry(raw, source) {
  if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(raw.id) || (source === 'user' && !/^user-[a-f0-9]{24}$/.test(raw.id)) ||
      !['dark', 'light'].includes(raw.mode) || !raw.name || !raw.preview) throw Error('无效的图库数据');
  return { ...raw, source };
}

function linkActions(root, item) {
  const anchor = root.querySelector('a[download]');
  anchor.href = downloadURL(item);
  anchor.download = item.id + '.jpg';
  const copy = root.querySelector('.copy');
  copy.textContent = '复制分享链接';
  copy.onclick = async () => {
    const url = new URL(location.href);
    url.hash = item.id;
    try {
      await navigator.clipboard.writeText(url.href);
      copy.textContent = '已复制';
      setTimeout(() => { copy.textContent = '复制分享链接'; }, 1800);
    } catch { window.prompt('复制作品链接', url.href); }
  };
}

function showDetail(item) {
  $('#selected-title').textContent = item.name;
  $('#byline').textContent = attribution(item) + ' · ' + meta(item);
  const img = $('#detail img');
  img.onerror = () => {
    img.onerror = null;
    img.src = 'data:image/jpeg;base64,' + item.preview;
    $('#byline').textContent += ' · 原图加载失败，当前显示缩略图';
  };
  img.src = downloadURL(item);
  $('#detail .terminal-view').classList.toggle('light', item.mode === 'light');
  linkActions(detail, item);
  detail.showModal();
}
$('.opacity input').oninput = e => {
  $('#detail img').style.opacity = e.target.value / 100;
  $('.opacity output').textContent = e.target.value + '%';
};

function render() {
  const term = $('#search').value.trim().toLowerCase();
  const visible = items.filter(b => (mode === 'all' || b.mode === mode || b.source === mode) &&
    (b.name + ' ' + attribution(b)).toLowerCase().includes(term));
  $('#gallery').replaceChildren();
  for (const b of visible.slice(0, limit)) {
    const card = $('#card').content.firstElementChild.cloneNode(true);
    card.querySelector('h2').textContent = b.name;
    card.querySelector('.tag').textContent = meta(b);
    card.querySelector('.author').textContent = attribution(b);
    card.querySelector('.art span').textContent = b.source === 'user' ? '用户作品' : '官方精选';
    card.querySelector('img').src = 'data:image/jpeg;base64,' + b.preview;
    card.querySelector('.art').setAttribute('aria-label', '预览 ' + b.name);
    card.querySelector('.art').onclick = () => showDetail(b);
    linkActions(card, b);
    $('#gallery').append(card);
  }
  $('#more').hidden = visible.length <= limit;
  $('#status').textContent = visible.length ? '' : term ? '没有匹配的作品' : '暂无此类作品';
}
function filter(next) {
  mode = next;
  for (const btn of document.querySelectorAll('[data-mode]')) btn.setAttribute('aria-pressed', String(mode === btn.dataset.mode));
  limit = 12;
  render();
}
for (const btn of document.querySelectorAll('[data-mode]')) btn.onclick = () => filter(btn.dataset.mode);
$('#search').oninput = () => filter(mode);
$('#more').onclick = () => { limit += 12; render(); };

async function read(url, source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(source === 'user' ? cacheBust(url) : url, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const data = await response.json();
    if (data.schemaVersion !== 1 || !Array.isArray(data.images)) throw Error('无效的图库数据');
    return data.images.map(b => readEntry(b, source));
  } finally { clearTimeout(timeout); }
}

function syncForm() {
  form.querySelector('fieldset').disabled = submitting;
  form.querySelector('button[type=submit]').disabled = submitting || !ready || !chosenFile;
  $('#reload').disabled = submitting || loading;
  if (!ready) $('#publish-status').textContent = loading ? '正在连接社区…' : '投稿服务暂未开放，请稍后刷新图库。';
}

let loading = false;
async function load() {
  if (loading || submitting) return;
  loading = true;
  ready = false;
  syncForm();
  const errors = [];
  await Promise.all([['official', official + 'catalog.json'], ['user', api]].map(async ([source, url]) => {
    try {
      const list = await read(url, source);
      items = items.filter(b => b.source !== source).concat(list);
      items.sort((a,b) => Number(b.source === 'user') - Number(a.source === 'user'));
      render();
      if (source === 'user') ready = true;
    } catch { errors.push(source === 'user' ? '用户作品和投稿服务暂不可用' : '官方图库加载失败'); }
  }));
  loading = false;
  $('#community-status').textContent = errors.length ? errors.join('，') + '。请稍后刷新图库。' : '';
  $('#publish-status').textContent = '';
  render();
  syncForm();
  route();
}
function route() {
  if (location.hash === '#upload') {
    if (!upload.open) upload.showModal();
  } else if (!loading && location.hash) {
    const item = items.find(b => b.id === location.hash.slice(1));
    if (item) showDetail(item);
    else $('#status').textContent = '未找到该作品，可能已下架或图库尚未加载。';
  }
}
function closeHash() { history.replaceState(null, '', location.pathname + location.search); }
$('#reload').onclick = load;
$('#open-upload').onclick = () => upload.showModal();
window.addEventListener('hashchange', route);
detail.onclose = closeHash;
upload.oncancel = e => { if (submitting) e.preventDefault(); else closeHash(); };
upload.onclose = () => { closeHash(); };
form.elements.mode.onchange = () => $('#upload .terminal-view').classList.toggle('light', form.elements.mode.value === 'light');
form.elements.image.onchange = async e => {
  chosenFile = null;
  const file = e.target.files[0];
  const view = $('#upload .terminal-view');
  view.hidden = true;
  if (previewURL) URL.revokeObjectURL(previewURL);
  $('#publish-status').textContent = '';
  syncForm();
  if (!file) return;
  if (!['image/jpeg','image/png'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    $('#publish-status').textContent = '请选择不超过 8 MB 的 JPEG 或 PNG。';
    return;
  }
  const img = view.querySelector('img');
  img.src = previewURL = URL.createObjectURL(file);
  try {
    await img.decode();
    if (form.elements.image.files[0] !== file) return;
    const w = img.naturalWidth, h = img.naturalHeight;
    if (w < 640 || h < 360 || w > 4096 || h > 4096 || w*h > 10000000) throw Error();
    chosenFile = file;
    view.hidden = false;
    syncForm();
  } catch {
    if (form.elements.image.files[0] === file) $('#publish-status').textContent = '请检查图片格式和尺寸。';
  }
};
form.onsubmit = async e => {
  e.preventDefault();
  if (!ready || submitting || !chosenFile || chosenFile !== form.elements.image.files[0]) return;
  const data = new FormData(form);
  submitting = true;
  $('#upload .icon-btn').disabled = true;
  syncForm();
  $('#publish-status').textContent = '正在上传…';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch(api, { method:'POST', body:data, signal:controller.signal, redirect:'error' });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(result.error || (res.status === 413 ? '图片超过服务器上传限制' : '投稿失败，请稍后重试'));
    const pending = res.status === 202;
    if (pending) {
      form.reset();
      form.elements.mode.onchange();
      URL.revokeObjectURL(previewURL);
      chosenFile = null;
      $('#upload .terminal-view').hidden = true;
      $('#publish-status').textContent = '';
      $('#status').textContent = '已提交审核，管理员通过后公开。';
      upload.close();
      return;
    }
    const item = readEntry(result, 'user');
    items.unshift(item);
    $('#search').value = '';
    filter('user');
    form.reset();
    form.elements.mode.onchange();
    URL.revokeObjectURL(previewURL);
    chosenFile = null;
    $('#upload .terminal-view').hidden = true;
    $('#publish-status').textContent = '';
    $('#status').textContent = '已通过审核并公开。复制分享链接即可邀请其他人查看和下载。';
    upload.close();
    showDetail(item);
  } catch (e) {
    $('#publish-status').textContent = e.name === 'AbortError' ? '请求超时，请先刷新图库确认提交结果。' : e.message;
  } finally {
    clearTimeout(timeout);
    submitting = false;
    $('#upload .icon-btn').disabled = false;
    syncForm();
  }
};
load();
route();
