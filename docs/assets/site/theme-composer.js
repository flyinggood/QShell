import {maxBytes, validate} from './theme-format.js';

export function setupComposer({api, schema, preview, onPublished}) {
  const get = id => document.getElementById(id);
  const composer = get('composer'), spec = get('spec');
  const editor = get('theme-json'), file = get('theme-file');
  const choose = get('choose-file'), save = get('save-local'), publish = get('publish');
  const validation = get('validation'), status = get('publish-status');
  let draft, revision = 0, busy = false, online = false;

  function updateActions() {
    save.disabled = busy || !draft;
    publish.disabled = busy || !draft || !online;
  }

  function setDraft(value, message, error = false) {
    draft = value;
    updateActions();
    validation.textContent = message;
    validation.classList.toggle('invalid', error);
    status.textContent = '';
    get('preview').replaceChildren();
    if (draft) get('preview').append(preview(draft));
  }

  function check() {
    ++revision;
    try {
      const text = editor.value;
      if (!text.trim()) throw Error('请粘贴主题 JSON 或选择文件。');
      if (new Blob([text]).size > maxBytes) throw Error('主题包不能超过 512 KB。');
      const theme = JSON.parse(text);
      const ratios = validate(theme, schema);
      setDraft(theme, '校验通过 · 界面对比度 ' + ratios.app.toFixed(2) + ' · 终端对比度 ' + ratios.terminal.toFixed(2));
    } catch (error) {
      setDraft(null, error instanceof SyntaxError ? 'JSON 格式错误，请检查引号、逗号和括号。' + error.message : error.message, true);
    }
  }

  async function loadSource(source) {
    const ticket = ++revision;
    setDraft(null, '正在读取主题…');
    try {
      const text = await source();
      if (ticket !== revision) return;
      editor.value = text;
      editor.scrollTop = 0;
      check();
    } catch (error) {
      if (ticket === revision) setDraft(null, error.message, true);
    }
  }

  choose.onclick = () => file.click();
  file.onchange = () => {
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    loadSource(async () => {
      if (!/\.(qs-theme|json)$/i.test(selected.name)) throw Error('请选择 .qs-theme 或 .json 文件。');
      if (!selected.size || selected.size > maxBytes) throw Error('请选择非空、最大 512 KB 的文件。');
      try {
        return new TextDecoder('utf-8', {fatal: true}).decode(await selected.arrayBuffer());
      } catch {
        throw Error('文件读取失败，请保存为 UTF-8 后重试。');
      }
    });
  };
  editor.oninput = check;
  save.onclick = () => {
    if (!draft) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2) + '\n'], {type:'application/json'}));
    a.download = draft.id + '.qs-theme';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    status.textContent = '在 Qshell「设置 → 外观 → 导入主题包」选择保存的文件即可试用。';
  };

  publish.onclick = async () => {
    if (!draft || busy || !online) return;
    busy = true;
    choose.disabled = publish.disabled = editor.readOnly = save.disabled = get('open-guide').disabled = true;
    status.textContent = '正在提交审核…';
    try {
      const res = await fetch(api, {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(draft),
        signal: AbortSignal.timeout(15000)
      });
      const data = await res.json();
      if (!res.ok) {
        status.textContent = data.error || '提交失败，请稍后再试。';
        return;
      }
      validate(data, schema);
      const pending = res.status === 202;
      status.textContent = pending
        ? '已提交审核「' + data.name + '」，管理员通过后公开。'
        : '已通过审核「' + data.name + '」。提交其他作品请更换 ID。';
      composer.close();
      onPublished(data, pending);
    } catch {
      status.textContent = '未收到提交确认。请先保存到本机，刷新社区查看是否已进入审核。';
    } finally {
      busy = false;
      choose.disabled = editor.readOnly = get('open-guide').disabled = false;
      updateActions();
    }
  };
  composer.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
  composer.querySelector('form').onsubmit = e => { if (busy) e.preventDefault(); };

  function openComposer() {
    if (!composer.open) composer.showModal();
    if (!revision) loadSource(async () => {
      const response = await fetch('theme-template.qs-theme');
      if (!response.ok) throw Error('模板暂时无法加载，请选择文件或粘贴 JSON。');
      return response.text();
    });
  }
  get('open-guide').onclick = () => spec.showModal();
  get('try-it').onclick = () => {
    spec.close();
    openComposer();
  };
  function openFromHash() {
    if (location.hash === '#upload') openComposer();
    else if (location.hash === '#guide' && !spec.open) spec.showModal();
    else return;
    // Consume the deep link immediately. A dialog's close event fires
    // asynchronously, so a quick reload after closing could reopen it.
    history.replaceState(null, '', location.pathname + location.search);
  }
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
  return available => {
    online = available;
    get('publish-availability').textContent = online ? '点击提交后进入审核，管理员通过后主题及署名才会公开。请使用自己的 ID 和昵称，勿填写个人联系方式。' :
      '在线投稿暂不可用。可先保存到本机，稍后再试。';
    updateActions();
  };
}
