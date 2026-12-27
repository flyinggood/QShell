// The ID must survive desktop normalization without collisions. Official
// packages and uploaded packages share the same local custom- namespace.
export const classics = new Set(['aurora', 'evergreen', 'sandstone', 'graphite', 'dawn', 'catppuccin', 'nord', 'rose-pine', 'paper', 'dracula']);
export const official = ['tidal', 'sunset', 'jade', 'iris', 'rice-paper', 'glacier', ...classics];
export const maxBytes = 512 * 1024;

// The desktop's v1.5.93 contrast calculation differs slightly from WCAG.
function contrast(a, b) {
  const channel = pair => {
    const x = parseInt(pair, 16) / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow(x + 0.055, 2.4);
  };
  const luminance = c => 0.2126 * channel(c.slice(1, 3)) + 0.7152 * channel(c.slice(3, 5)) + 0.0722 * channel(c.slice(5));
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// Read field names, patterns and length limits from the published schema.
export function validate(theme, schema, isOfficial = false) {
  const fields = schema.properties;
  if (!isObject(theme)) throw Error('主题包应为一个 JSON 对象。');
  for (const key of Object.keys(theme)) {
    if (!Object.hasOwn(fields, key)) throw Error('不支持字段 ' + key + '，请对照模板删除。');
  }
  for (const key of schema.required) {
    if (!Object.hasOwn(theme, key)) throw Error('缺少必填字段 ' + key + '。');
  }
  if (theme.schemaVersion !== fields.schemaVersion.const) throw Error('schemaVersion 应为数字 1。');
  const { id, mode, ui, term } = theme;
  if (typeof id !== 'string' || id.length < fields.id.minLength || id.length > fields.id.maxLength ||
      !new RegExp(fields.id.pattern).test(id)) {
    throw Error('id 需为 3–32 位小写字母或数字，单词间可用单个连字符，不能以 custom- 开头。');
  }
  if (!isOfficial && official.includes(id)) throw Error('id 与官方主题重复，请换一个独有的 id。');
  if (!fields.mode.enum.includes(mode)) throw Error('mode 只能填 dark 或 light。');
  for (const key of ['name', 'author', 'tag', 'description']) {
    if (!Object.hasOwn(theme, key)) continue;
    const rule = fields[key], value = theme[key];
    if (typeof value !== 'string' || (rule.minLength && !value.trim()) || [...value].length > rule.maxLength ||
        !new RegExp(rule.pattern).test(value)) {
      throw Error(key + ' 应为' + (rule.minLength ? '非空' : '') + '单行文字，最多 ' + rule.maxLength + ' 个字符。');
    }
  }
  const color = new RegExp(schema.$defs.color.pattern);
  for (const group of ['ui', 'term']) {
    const colors = theme[group], keys = fields[group].required;
    if (!isObject(colors)) throw Error(group + ' 应为配色对象。');
    for (const key of keys) {
      if (typeof colors[key] !== 'string' || !color.test(colors[key])) {
        throw Error(group + '.' + key + ' 应为 #RRGGBB，例如 #68d9c4。');
      }
    }
    for (const key of Object.keys(colors)) {
      if (!keys.includes(key)) throw Error('多余字段 ' + group + '.' + key + '，请删除后重试。');
    }
  }
  const app = contrast(ui.bgApp, ui.text), terminal = contrast(term.bg, term.fg);
  if (app < 3) throw Error('ui.bgApp 与 ui.text 对比度过低，需达到 3.0。请拉开背景与文字的明暗差。');
  if (terminal < 4.5) throw Error('term.bg 与 term.fg 对比度过低，需达到 4.5。请拉开背景与文字的明暗差。');
  return {app, terminal};
}
