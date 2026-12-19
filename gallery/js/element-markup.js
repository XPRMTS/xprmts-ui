export const settingAttribute = (key) => 'data-' + key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

export function elementLines(id, settings = {}) {
  const tag = 'xpui-' + id;
  const lines = [
    ['', '<script src="./' + id + '.js" defer></script>'],
    ['', '<' + tag + ' id="' + id + '"'],
  ];
  for (const [key, value] of Object.entries(settings)) {
    const safe = String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    lines.push([key, '  ' + settingAttribute(key) + '="‹' + safe + '›"']);
  }
  lines.at(-1)[1] += '></' + tag + '>';
  return lines;
}

export function elementMarkup(id, settings) {
  return elementLines(id, settings)
    .map(([, line]) => line.replace(/[‹›]/g, ''))
    .join('\n');
}
