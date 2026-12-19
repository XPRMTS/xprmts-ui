// Free gallery examples. Each instance owns its selection.
export const printTools = [
  'color-palette',
  'preview-rail',
  'image-gallery',
  'pin-button',
  'bulk-actions-bar',
];

export function palette(pixels, limit = 5) {
  const bins = new Map();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [r, g, b, a] = pixels.subarray(i, i + 4);
    if (a < 128) continue;
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bin = bins.get(key) ?? { count: 0, rgb: [0, 0, 0] };
    bin.count++;
    bin.rgb[0] += r;
    bin.rgb[1] += g;
    bin.rgb[2] += b;
    bins.set(key, bin);
  }
  const colors = [...bins.values()]
    .sort((a, b) => b.count - a.count)
    .map(({ count, rgb }) => rgb.map((x) => Math.round(x / count)));
  // Keep a common dark background from taking all five places.
  const chosen = [];
  for (const gap of [76, 38, 1]) {
    for (const c of colors) {
      if (chosen.length >= limit) break;
      if (chosen.every((other) => Math.hypot(...c.map((x, i) => x - other[i])) >= gap)) chosen.push(c);
    }
  }
  return chosen.map(
    (c) =>
      '#' +
      c
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase(),
  );
}

export function movePrints(works, picked) {
  return [...works.filter((w) => picked.has(w)), ...works.filter((w) => !picked.has(w))];
}

function saveStudy(doc, img, colors, title, motion) {
  const paper = doc.createElement('canvas');
  const width = (paper.width = 1200);
  const photo = Math.round((width * img.naturalHeight) / img.naturalWidth);
  paper.height = photo + 292;
  const ctx = paper.getContext('2d');
  ctx.fillStyle = '#f6f4ef';
  ctx.fillRect(0, 0, width, paper.height);
  ctx.drawImage(img, 0, 0, width, photo);
  const cell = width / colors.length;
  ctx.textAlign = 'center';
  ctx.font = '500 24px monospace';
  colors.forEach((hex, i) => {
    ctx.fillStyle = hex;
    ctx.fillRect(i * cell, photo, Math.ceil(cell), 98);
    ctx.fillStyle = '#131315';
    ctx.fillText(hex, (i + 0.5) * cell, photo + 143);
  });
  ctx.fillRect(36, photo + 178, width - 72, 1);
  ctx.textAlign = 'left';
  ctx.font = '600 48px system-ui';
  ctx.fillText(title, 36, photo + 250, width - 400);
  ctx.textAlign = 'right';
  ctx.font = '500 22px monospace';
  ctx.fillText('COLOR STUDY    /    ' + String(colors.length).padStart(2, '0'), width - 36, photo + 246);
  paper.toBlob((blob) => {
    if (!blob) return motion.fail();
    const link = doc.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'color-study.png';
    link.click();
    motion.done();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
}

export function showPrints(host, kind, works, options = {}) {
  if (!printTools.includes(kind) || !works.length) throw Error('Choose a print tool and supply artwork');
  const doc = host.ownerDocument;
  const send = (name, detail) => host.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
  const original = (work) => works.indexOf(work);
  const motion = matchMedia('(prefers-reduced-motion:no-preference)');
  const hover = matchMedia('(any-hover:hover)');
  const node = (tag, cls, text) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const button = (cls, text, action) => {
    const b = node('button', cls, text);
    b.type = 'button';
    b.onclick = action;
    return b;
  };
  const actions = [];
  function action(className, content, invoke, done) {
    const slice = className.includes('pr-clear') ? 'none' : 'end';
    const control = options.actionKey(null, content, invoke, { className, slice, done });
    actions.push(control);
    return control;
  }
  function destroyActions() {
    for (const control of actions) control.destroy();
  }
  const image = (work, decorative = false) => {
    const img = node('img', 'pr-image');
    img.src = work.src;
    img.alt = decorative ? '' : work.alt;
    return img;
  };
  const status = node('span', 'pr-status');
  status.setAttribute('role', 'status');
  host.classList.add('pr-tool');
  host.dataset.tool = kind;
  host.replaceChildren();
  const head = node('div', 'pr-head');
  const title = node('strong', 'pr-title');
  head.append(title, status);
  let index = 0;
  const next = () => (index + 1) % works.length;

  if (kind === 'pin-button' || kind === 'bulk-actions-bar') {
    const pin = kind === 'pin-button';
    const rows = node('ul', 'pr-list');
    const selected = new Set();
    const elements = new Map();
    let order = [...works];
    const number = node('span', 'pr-number');
    const digit = node('span', 'pr-digit', '0');
    const suffix = doc.createTextNode('');
    number.append(digit);
    status.append(number, suffix);
    function report(n, label) {
      const previous = Number(digit.textContent);
      suffix.data = ' ' + label;
      if (n === previous) return;
      digit.textContent = String(n);
      if (!motion.matches) return;
      digit.getAnimations().forEach((animation) => animation.cancel());
      digit.dataset.previous = String(previous);
      digit.style.setProperty('--from', n > previous ? '100%' : '-100%');
      digit.animate([{ translate: '0 var(--from)' }, { translate: '0 0' }], {
        duration: 260,
        easing: 'cubic-bezier(.22,1,.36,1)',
      });
    }
    const toolbar = node('div', 'pr-bar');
    const move =
      !pin &&
      action('pr-action', 'Move to top', () => {
        const lifted = new Set(selected);
        order = movePrints(order, lifted);
        selected.clear();
        update(lifted, true);
        elements.get(order[0]).querySelector('button').focus({ preventScroll: true });
      });
    const clear =
      !pin &&
      action('pr-clear', 'Clear', () => {
        selected.clear();
        update();
        rows.querySelector('button').focus({ preventScroll: true });
      });
    function update(lifted = new Set(), moved = false, initial = false) {
      const oldY = new Map();
      if (motion.matches && rows.isConnected) {
        for (const li of rows.children) {
          oldY.set(li, li.getBoundingClientRect().top);
          li.getAnimations().forEach((animation) => animation.cancel());
        }
      }
      const shown = pin ? movePrints(order, selected) : order;
      for (const [i, w] of shown.entries()) {
        const row = elements.get(w);
        if (row !== rows.children[i]) rows.insertBefore(row, rows.children[i] ?? null);
        const b = row.querySelector('button');
        b.setAttribute('aria-pressed', String(selected.has(w)));
        if (!pin) b.setAttribute('aria-label', 'Select ' + w.title);
        if (pin) b.lastChild.lastChild.textContent = selected.has(w) ? 'Pinned' : 'Pin';
      }
      // Read every resting position before starting any new motion. The
      // activated print travels above its neighbours in either direction.
      const shifts = shown.map((w) => {
        const li = elements.get(w);
        return [li, oldY.has(li) ? oldY.get(li) - li.getBoundingClientRect().top : 0, lifted.has(w)];
      });
      for (const [li, dy, active] of shifts) {
        if (!dy) continue;
        const layer = { zIndex: active ? 2 : 1 };
        li.animate(
          [
            { ...layer, translate: '0 ' + dy + 'px' },
            { ...layer, translate: '0 0' },
          ],
          { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' },
        );
      }
      if (moved) report(lifted.size, 'moved');
      else report(selected.size, pin ? 'pinned' : 'selected');
      if (!pin) move.disabled = clear.disabled = !selected.size;
      if (!initial)
        send('orderchange', { order: shown.map(original), selected: [...selected].map(original) });
    }
    for (const w of works) {
      const item = node('li', '');
      const b = button('pr-row', '', () => {
        if (selected.has(w)) selected.delete(w);
        else selected.add(w);
        const focused = b.getRootNode().activeElement === b;
        update(new Set([w]));
        if (focused) b.focus({ preventScroll: true });
      });
      const flag = node('span', 'pr-flag');
      if (!pin) flag.setAttribute('aria-hidden', 'true');
      if (pin) {
        flag.innerHTML =
          '<svg aria-hidden="true" class="pr-tack" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 2.25h7l-1 1.5v4l2.5 2.5v1H4v-1l2.5-2.5v-4z"/><path d="M9 11.25v4.5"/></svg>';
        flag.append(node('span', 'pr-label'));
      } else {
        flag.innerHTML =
          '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path class="pr-plus" d="M4 9h10M9 4v10"/><path class="pr-check" d="m3.5 9 3.5 3.5 7.5-7"/></svg>';
      }
      const thumb = node('span', 'pr-cover');
      thumb.append(image(w, true));
      b.append(thumb, node('span', 'pr-title', w.title), flag);
      item.append(b);
      elements.set(w, item);
    }
    title.textContent = pin ? 'Print queue' : 'Print order';
    update(new Set(), false, true);
    host.append(head, rows);
    if (!pin) {
      toolbar.append(clear, move);
      host.append(toolbar);
    }
    return { destroy: destroyActions };
  }

  const stage = node('div', 'pr-art');
  const nav = node('div', 'pr-strip');
  const gallery = kind === 'image-gallery';
  const colors = kind === 'color-palette';
  const filter = gallery ? options.captionField('Find a print') : null;
  const search = filter?.input;
  if (gallery) {
    search.type = 'search';
    search.oninput = () => {
      const query = search.value.toLowerCase().trim();
      let matches = 0;
      for (const [i, b] of Array.from(nav.children).entries()) {
        b.hidden = !works[i].title.toLowerCase().includes(query);
        if (!b.hidden) matches++;
      }
      status.textContent = query ? (matches ? matches + ' / ' + works.length : 'No matches') : '';
    };
  }
  if (gallery) nav.classList.add('pr-grid');
  const chips = node('div', 'pr-chips');
  const back =
    gallery &&
    action('pr-action', 'All prints', () => {
      stage.hidden = true;
      nav.hidden = false;
      title.textContent = 'Print archive';
      status.replaceChildren();
      filter.root.hidden = false;
      search.oninput();
      nav.children[index].focus({ preventScroll: true });
    });
  const single = colors && works.length === 1;
  function sign(name, path) {
    const glyph = node('span', 'pr-sign pr-' + name);
    glyph.setAttribute('aria-hidden', 'true');
    if (path)
      glyph.innerHTML =
        '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        path +
        '"/></svg>';
    return glyph;
  }
  const advance =
    colors &&
    (single
      ? action(
          'pr-action pr-clear',
          [sign('code-icon', 'M6 5l-5 5 5 5M14 5l5 5-5 5M12 3 8 17'), 'Copy CSS'],
          null,
          'Copied',
        )
      : action('pr-action', 'Next print', () => select(next())));
  const study =
    single &&
    action(
      'pr-clear pr-study',
      [sign('download', 'M10 2v11m-4-4 4 4 4-4M3 13v4h14v-4'), 'Save color study · PNG'],
      null,
      'Saved',
    );
  const paper = single && sign('paper');
  const make = single && options.onPoster && action('pr-action pr-poster', [paper, 'Make a poster']);
  if (single) {
    advance.onclick = async () => {
      const declarations = Array.from(
        chips.children,
        (chip, i) => '  --color-' + (i + 1) + ': ' + chip.getAttribute('aria-label') + ';',
      );
      const css = [':root {', ...declarations, '}'].join('\n');
      try {
        await navigator.clipboard.writeText(css);
        advance.motion.done();
      } catch {
        const text = node('textarea', 'pr-code');
        text.readOnly = true;
        text.value = css;
        text.rows = declarations.length + 2;
        text.style.width = '100%';
        text.setAttribute('aria-label', 'Palette CSS');
        host.append(text);
        text.focus();
        text.select();
        text.onblur = () => text.remove();
      }
    };
  }
  let frame = 0,
    feedback,
    revision = 0;
  const copy =
    colors &&
    action(
      'pr-clear pr-copy',
      'Copy hex',
      async () => {
        const hex = status.textContent;
        const version = ++revision;
        try {
          await navigator.clipboard.writeText(hex);
          if (version === revision) copy.motion.done();
        } catch {
          if (version !== revision) return;
          copy.say('Select hex');
          const range = doc.createRange();
          range.selectNodeContents(status);
          const selection = doc.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          clearTimeout(feedback);
          feedback = setTimeout(() => copy.say('Copy hex'), 1500);
        }
      },
      'Copied',
    );
  function resetCopy() {
    if (copy.dataset.xpuiState) copy.motion.reset();
    copy.say('Copy hex');
  }
  function sample(img) {
    cancelAnimationFrame(frame);
    clearTimeout(feedback);
    revision++;
    copy.disabled = true;
    if (make) make.disabled = true;
    if (single) study.disabled = advance.disabled = true;
    resetCopy();
    chips.replaceChildren();
    status.textContent = 'Sampling…';
    img
      .decode()
      .then(() => {
        if (!stage.contains(img)) return;
        const canvas = doc.createElement('canvas');
        const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
        const w = (canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)));
        const h = (canvas.height = Math.max(1, Math.round(img.naturalHeight * scale)));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        // Read once. Keep the sampler and palette on the same decoded image.
        const pixels = ctx.getImageData(0, 0, w, h).data;
        const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 4096)));
        const samples = new Uint8ClampedArray(4 * Math.ceil(w / step) * Math.ceil(h / step));
        let offset = 0;
        for (let y = 0; y < h; y += step)
          for (let x = 0; x < w; x += step) {
            const at = 4 * (y * w + x);
            samples.set(pixels.subarray(at, at + 4), offset);
            offset += 4;
          }
        const list = palette(samples);
        if (!list.length) throw Error('No opaque pixels');
        const loupe = node('span', 'pr-loupe');
        loupe.setAttribute('aria-hidden', 'true');
        stage.append(loupe);
        stage.tabIndex = 0;
        stage.setAttribute('role', 'button');
        stage.setAttribute(
          'aria-label',
          'Sample a color from ' + works[index].title + '. Use arrow keys, then Enter to keep it.',
        );
        let kept, cursor;
        const setStatus = (hex) => {
          if (status.textContent === hex) return;
          revision++;
          status.textContent = hex;
          resetCopy();
          host.style.setProperty('--swatch', hex);
        };
        const show = (point) => {
          cancelAnimationFrame(frame);
          frame = 0;
          cursor = point;
          loupe.hidden = !point;
          if (!point) return;
          const [u, v] = point;
          const width = img.clientWidth,
            height = img.clientHeight;
          const fit = Math.max(width / w, height / h);
          const read = (f, display, size) =>
            Math.max(0, Math.min(size - 1, Math.floor(size / 2 + ((f - 0.5) * display) / fit)));
          const at = 4 * (read(u, width, w) + w * read(v, height, h));
          setStatus(
            '#' +
              [...pixels.subarray(at, at + 3)]
                .map((n) => n.toString(16).padStart(2, '0'))
                .join('')
                .toUpperCase(),
          );
          loupe.style.transform = 'translate3d(' + u * width + 'px,' + v * height + 'px,0)';
        };
        const restore = () => {
          if (Array.isArray(kept)) show(kept);
          else {
            show(null);
            setStatus(kept);
          }
        };
        const inspect = (e) => {
          const box = img.getBoundingClientRect();
          show(
            [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height].map((x) =>
              Math.max(0, Math.min(1, x)),
            ),
          );
        };
        const keep = () => {
          kept = cursor;
          for (const chip of chips.children) chip.setAttribute('aria-pressed', 'false');
          announce();
          send('colorchange', { index, hex: status.textContent });
        };
        let last;
        stage.onpointermove = (e) => {
          if (!(hover.matches && e.pointerType === 'mouse') && !e.buttons) return;
          last = e;
          if (!frame)
            frame = requestAnimationFrame(() => {
              if (stage.contains(img)) inspect(last);
            });
        };
        stage.onpointerleave = stage.onpointercancel = stage.onblur = restore;
        stage.onclick = (e) => {
          if (e.detail) inspect(e);
          else show(cursor ?? [0.5, 0.5]);
          keep();
        };
        stage.onkeydown = (e) => {
          if (e.key === 'Escape') {
            restore();
            return;
          }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            stage.click();
            return;
          }
          const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (!step) return;
          e.preventDefault();
          show((cursor ?? [0.5, 0.5]).map((v, k) => Math.max(0, Math.min(1, v + step[k] / 50))));
        };
        const announce = () => copy.setAttribute('aria-label', 'Copy hex ' + status.textContent);
        for (const hex of list) {
          const chip = button('pr-color', '', () => {
            for (const sibling of chips.children)
              sibling.setAttribute('aria-pressed', String(sibling === chip));
            kept = hex;
            restore();
            announce();
            send('colorchange', { index, hex });
          });
          chip.onpointerenter = (e) => {
            if (hover.matches && e.pointerType === 'mouse') {
              show(null);
              setStatus(hex);
            }
          };
          chip.onfocus = () => {
            show(null);
            setStatus(hex);
          };
          chip.onpointerleave = chip.onblur = restore;
          chip.style.backgroundColor = hex;
          const [r, g, b] = hex
            .slice(1)
            .match(/../g)
            .map((v) => parseInt(v, 16));
          chip.style.color = r * 0.299 + g * 0.587 + b * 0.114 > 140 ? '#111' : 'white';
          chip.setAttribute('aria-label', hex);
          if (single) {
            const luminance = [r, g, b]
              .map((x) => x / 255)
              .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
            chip.style.color =
              0.2126 * luminance[0] + 0.7152 * luminance[1] + 0.0722 * luminance[2] > 0.179
                ? 'black'
                : 'white';
            chip.append(node('span', 'pr-hex', hex));
          }
          chips.append(chip);
        }
        kept = list[0];
        for (const chip of chips.children)
          chip.setAttribute('aria-pressed', String(chip === chips.firstChild));
        restore();
        announce();
        copy.disabled = false;
        if (single) {
          study.disabled = advance.disabled = false;
          study.onclick = () => saveStudy(doc, img, list, works[index].title, study.motion);
          if (make) {
            paper.style.background =
              'linear-gradient(150deg,' +
              list.map((c, i) => c + ' ' + i * 20 + '% ' + (i + 1) * 20 + '%').join(',') +
              ')';
            make.disabled = false;
            make.onclick = () => options.onPoster(list, kept);
          }
        }
      })
      .catch(() => {
        if (stage.contains(img)) status.textContent = 'Cannot read colors';
      });
  }
  function select(i, preview = false, commit = false) {
    const changed = !colors && !preview && (i !== index || gallery);
    if (!preview) index = i;
    const w = works[i];
    const img = image(w);
    stage.replaceChildren(img);
    title.textContent = w.title;
    if (colors) {
      stage.onpointermove =
        stage.onpointerleave =
        stage.onpointercancel =
        stage.onblur =
        stage.onclick =
        stage.onkeydown =
          null;
      return sample(img);
    }
    if (gallery) {
      filter.root.hidden = true;
      nav.hidden = true;
      stage.hidden = false;
      status.replaceChildren(back);
      back.focus({ preventScroll: true });
    } else {
      status.textContent = i + 1 + ' / ' + works.length;
      for (const b of nav.children) b.setAttribute('aria-pressed', String(b === nav.children[index]));
      stage.classList.toggle('peeking', preview && i !== index);
    }
    if (kind === 'preview-rail' && (changed || commit)) options.onPrint?.(w, index);
    if (changed) send('printchange', { index, title: w.title });
  }
  if (kind === 'preview-rail') head.prepend(node('strong', 'pr-library', 'Prints'));
  host.append(head, stage);
  if (colors) {
    status.removeAttribute('role');
    const controls = node('div', 'pr-actions');
    controls.append(copy, advance);
    if (single) controls.append(study);
    if (make) controls.append(make);
    host.append(chips, controls);
  } else {
    for (const [i, w] of works.entries()) {
      const key = button('pr-thumb', '', () => select(i, false, true));
      key.setAttribute('aria-label', w.title);
      if (kind === 'preview-rail') key.title = w.title;
      key.append(image(w, true));
      if (gallery) key.append(node('span', 'pr-label', w.title));
      else {
        key.onpointerenter = (e) => {
          if (hover.matches && e.pointerType === 'mouse') select(i, true);
        };
        key.onfocus = () => {
          if (key.matches(':focus-visible')) select(i, true);
        };
        key.onblur = () => {
          if (stage.classList.contains('peeking')) select(index);
        };
      }
      key.onkeydown = (e) => {
        const visible = Array.from(nav.children).flatMap((item, j) => (item.hidden ? [] : [j]));
        const position = visible.indexOf(i),
          n = visible.length;
        const at = {
          ArrowLeft: visible[(position + n - 1) % n],
          ArrowRight: visible[(position + 1) % n],
          Home: visible[0],
          End: visible[n - 1],
        }[e.key];
        if (typeof at !== 'number') return;
        e.preventDefault();
        nav.children[at].focus({ preventScroll: true });
        if (!gallery) {
          select(at);
          const thumb = nav.children[at];
          const offset = thumb.getBoundingClientRect().left - nav.getBoundingClientRect().left;
          if (offset < 5 || offset + thumb.offsetWidth > nav.clientWidth - 5)
            nav.scrollBy({ left: offset - (nav.clientWidth - thumb.offsetWidth) / 2 });
        }
      };
      nav.append(key);
    }
    nav.onpointerleave = () => {
      if (stage.classList.contains('peeking')) select(index);
    };
    if (gallery) host.append(filter.root);
    else nav.classList.toggle('pr-scroll', works.length > 4);
    host.append(nav);
  }
  if (gallery) {
    title.textContent = 'Print archive';
    stage.hidden = true;
    back.onkeydown = (e) => {
      if (e.key === 'Escape') back.click();
    };
  } else {
    if (kind === 'preview-rail' && Number.isInteger(options.start) && works[options.start])
      index = options.start;
    select(index, false, true);
  }
  return {
    destroy() {
      filter?.api.destroy();
      destroyActions();
      revision++;
      cancelAnimationFrame(frame);
      clearTimeout(feedback);
      stage.replaceChildren();
    },
  };
}
