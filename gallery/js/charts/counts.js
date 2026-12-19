import { mount } from './rolling.js';

// Mount each initial value at rest, before the first change starts the strips.
// The chart has one live region, so each visual strip stays out of the reading order.
function wheel(previous) {
  const root = document.createElement('span');
  root.className = 'xpui-rolling-number';
  const said = document.createElement('span');
  said.className = 'xpui-rolling-number__said';
  said.textContent = previous.data;
  root.append(said);
  previous.replaceWith(root);
  return mount(root);
}

export function counts() {
  const labels = new Map();
  function set(el, next) {
    const text = String(next);
    let label = labels.get(el);
    if (label?.text === text) return;
    // Large order totals and long denominators must still wrap on a narrow phone.
    const parts = text.split(/(\d+(?:,\d{3})*)/g);
    if (!label) {
      const read = document.createElement('span');
      read.className = 'ec-text ec-sr';
      const face = document.createElement('span');
      face.className = 'ec-face';
      face.setAttribute('aria-hidden', 'true');
      el.append(read, face);
      label = { read, face, parts: [], wheels: new Map() };
      labels.set(el, label);
    }
    const { read, face, wheels } = label;
    if (label.parts.length !== parts.length) {
      for (const api of wheels.values()) api.destroy();
      wheels.clear();
      face.replaceChildren(...parts.map((part) => document.createTextNode(part)));
    }
    parts.forEach((part, i) => {
      if (label.parts.length === parts.length && label.parts[i] === part) return;
      if (i % 2 && part.length <= 8) {
        if (wheels.has(i)) wheels.get(i).set(part);
        else {
          face.childNodes[i].data = part;
          wheels.set(i, wheel(face.childNodes[i]));
        }
      } else if (wheels.has(i)) {
        wheels.get(i).destroy();
        wheels.delete(i);
        face.childNodes[i].replaceWith(document.createTextNode(part));
      } else face.childNodes[i].data = part;
    });
    label.parts = parts;
    read.textContent = label.text = text;
  }
  function destroy() {
    for (const { wheels } of labels.values()) for (const api of wheels.values()) api.destroy();
    labels.clear();
  }
  return { set, destroy, text: (el) => labels.get(el).text };
}
