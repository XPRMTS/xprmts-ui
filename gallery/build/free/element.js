import { spaces, times } from '../../js/public-kit.js';
import { settingAttribute } from '../../js/element-markup.js';

function theme({ xpuiCorners, xpuiSpacing, xpuiSpeed }) {
  const rules = [];
  if (xpuiCorners >= 0 && xpuiCorners <= 28) rules.push('--xpui-radius:' + Number(xpuiCorners) + 'px');
  if (xpuiSpacing >= 60 && xpuiSpacing <= 140) {
    spaces.forEach((n, i) => rules.push('--xpui-space-' + (i + 1) + ':' + (n * xpuiSpacing) / 100 + 'px'));
  }
  let sheet = rules.length ? ':host{' + rules.join(';') + '}' : '';
  if (xpuiSpeed >= 0.5 && xpuiSpeed <= 2) {
    const motion = Object.entries(times).map(([key, ms]) => key + ':' + Math.round(ms / xpuiSpeed) + 'ms');
    sheet += '@media(prefers-reduced-motion:no-preference){:host{' + motion.join(';') + '}}';
  }
  return sheet;
}

export function defineElement(
  id,
  mount,
  settings,
  pictures,
  event,
  css,
  className = 'sample xpui-tool',
  input,
) {
  const tag = 'xpui-' + id;
  if (customElements.get(tag)) return;

  const fields = settings({
    B: (key) => [key, ['true', 'false']],
    E: (key, label, initial, options) => [key, options.map(([value]) => value)],
  });
  const controls = new Map(fields.map(([key, values]) => [settingAttribute(key), { key, values }]));
  customElements.define(
    tag,
    class extends HTMLElement {
      static observedAttributes = [
        ...controls.keys(),
        'data-xpui-corners',
        'data-xpui-spacing',
        'data-xpui-speed',
      ];

      #tuning = document.createElement('style');
      #view;
      #host;
      #options = {};

      constructor() {
        super();
        const style = document.createElement('style');
        style.textContent = css;
        this.attachShadow({ mode: 'open' }).append(style, this.#tuning);
        // Events sent to a custom element never travel down into its shadow root.
        if (input)
          this.addEventListener(input, (e) => {
            if (e.target === this) this.#host?.dispatchEvent(new CustomEvent(input, { detail: e.detail }));
          });
      }

      connectedCallback() {
        if (this.#host && this.hasAttribute('data-canvas')) return;
        this.#tuning.textContent = theme(this.dataset);
        this.configure(this.#options);
      }

      attributeChangedCallback(name, before, after) {
        const current = this.#host;
        if (!current || before === after) return;
        const field = controls.get(name);
        if (!field) {
          this.#tuning.textContent = theme(this.dataset);
          return;
        }
        if (Object.hasOwn(this.#options, field.key)) return;
        if (!field.values.includes(before) && !field.values.includes(after)) return;
        // A framework can update several fields in one render. Only the first callback replaces the view.
        queueMicrotask(() => {
          if (this.#host === current) {
            this.#clear();
            this.configure(this.#options);
          }
        });
      }

      disconnectedCallback() {
        // During an in-document reorder the element already has its new parent.
        if (this.hasAttribute('data-canvas') && this.isConnected) return;
        this.#clear();
      }

      #clear() {
        this.#view?.destroy?.();
        this.#view = undefined;
        this.#host?.remove();
        this.#host = undefined;
      }

      configure(options = {}) {
        this.#options = options;
        if (!this.isConnected) return;
        const settings = {};
        for (const [key, values] of fields) {
          const value = this.dataset[key];
          if (!values.includes(value)) continue;
          settings[key] = value === 'true' ? true : value === 'false' ? false : value;
        }
        if (this.#view?.updateOptions) {
          this.#view.updateOptions({ ...settings, ...options });
          return this.#view;
        }
        this.#clear();
        const host = (this.#host = document.createElement('div'));
        host.className = className;
        host.id = id;
        this.shadowRoot.append(host);
        host.addEventListener(event, (e) => {
          if (host !== this.#host || e.composed) return;
          this.dispatchEvent(new CustomEvent(event, { detail: e.detail, bubbles: true, composed: true }));
        });
        this.#view = mount(host, options.pictures ?? pictures, { ...settings, ...options });
        return this.#view;
      }
    },
  );
}
