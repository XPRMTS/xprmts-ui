import { promptField } from '../preview-field.js';
import * as kit from '../../pieces/library.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, state, reveal, icons } from '../studio.js';
import { action } from '../studio-action.js';
import { key, mark } from '../specimen.js';

export const id = 'agent-plan',
  name = 'Agent plan',
  about = 'Review proposed steps';
export const use =
  'Edit the proposed steps, change their order and approve the plan. Your app receives the ordered steps. Approval does not run tools.';
export const keys = [
  ['Enter', 'Add a step from the last field or activate a focused button.'],
  ['Escape', 'Close the step options.'],
];
const modes = ['Audit', 'Fix', 'Verify'];
const plans = [
  ['Read the issue', 'Inspect the failing test', 'List possible causes'],
  ['Reproduce the failure', 'Patch the component', 'Add a regression test'],
  ['Run the tests', 'Compare the screenshots', 'Write a summary'],
];
export const settings = (t) => [select(t, 'mode', 'Plan', 'audit', modes, 'Choose a proposed plan.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `document.querySelector('#agent-plan').addEventListener('agentplanchange', e => {
  if (e.detail.approved) reviewSteps(e.detail.steps);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'agentplanchange');
  const mode = modes.findIndex((m) => m.toLowerCase() === options.mode);
  const steps = [...(options.steps ?? plans[Math.max(0, mode)])];
  if (!steps.length) steps.push('');
  const editors = [];
  const resize = (field) => {
    field.style.height = 'auto';
    field.style.height = Math.ceil(field.scrollHeight + 2) + 'px';
  };
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const field = entry.target.querySelector('textarea');
      if (entry.target.isConnected && field && field._width !== entry.contentRect.width) {
        field._width = entry.contentRect.width;
        // A height write inside this observer would resize its own target.
        requestAnimationFrame(() => {
          if (field.isConnected) resize(field);
        });
      }
    }
  });
  const clear = () => {
    observer.disconnect();
    editors.splice(0).forEach((api) => api.destroy());
  };
  onClose(clear);
  const list = h('ol'),
    status = state('');
  let approved = options.approved === true;
  const tasks = steps.map((text, i) => ({ text, done: !!options.checked?.[i], tool: options.tools?.[i] }));
  const heading = h('strong', {}, options.title || 'Plan');
  let title = heading;
  if (options.preview) {
    const { image, view } = options.preview;
    const thumb = h('canvas', { width: 96, height: 76, 'aria-hidden': true });
    const scale = Math.max(thumb.width / image.width, thumb.height / image.height);
    const w = image.width * scale,
      hgt = image.height * scale;
    thumb.getContext('2d').drawImage(image, (thumb.width - w) / 2, (thumb.height - hgt) / 2, w, hgt);
    title = key('View ' + heading.textContent, [thumb, heading], view, 'plan-proof');
    title.title = title.getAttribute('aria-label');
  }
  const meter = h('progress', { class: 'plan-progress', 'aria-label': 'Completed steps' });
  const update = () => {
    const done = tasks.filter((t) => t.done).length;
    meter.max = tasks.length;
    meter.value = done;
    status.textContent = approved ? done + ' of ' + tasks.length + ' done' : tasks.length + ' proposed';
  };
  function download() {
    const lines = tasks.map(
      ({ done, text }) => (done ? '[x] ' : '[ ] ') + text.trim().replaceAll('\n', '\n    '),
    );
    const notes = options.notes?.() || [];
    const info = tasks.map((t) => options.toolFor?.(t.tool)?.info).filter(Boolean);
    const text = [heading.textContent, lines.join('\n'), ...info, notes.join('\n')]
      .filter(Boolean)
      .join('\n\n');
    const file = new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    h('a', { href: url, download: options.project + '-checklist.txt' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  const snapshot = () => ({
    steps: tasks.map((t) => t.text),
    checked: tasks.map((t) => t.done),
    tools: tasks.map((t) => t.tool),
    approved,
  });
  options.bindPlan?.(snapshot, (i) => {
    const entry = list.children[i];
    entry.querySelector('input,textarea')?.focus({ preventScroll: true });
    entry.scrollIntoView({ block: 'center' });
    reveal(entry);
  });
  function focusStep(i) {
    paint();
    const item = list.children[i];
    item.querySelector('textarea').focus();
    reveal(item);
  }
  const add = key(
    'Add step',
    [mark(icons.plus), 'Add step'],
    () => {
      tasks.push({ text: '', done: false });
      focusStep(tasks.length - 1);
    },
    'plan-add',
  );
  const after = options.project ? 'Save checklist' : 'Edit plan';
  const submit = action(onClose, ['Approve plan', after], () => {
    if (approved && options.project) download();
    else toggleApproval();
  });
  const edit = key(
    'Edit plan',
    [mark('M14 5l5 5M4 20l5-1L21 7l-4-4L5 15Z'), 'Edit plan'],
    () => {
      toggleApproval();
      list.querySelector('textarea')?.focus();
    },
    'plan-reopen',
  );
  function toggleApproval() {
    const missing = tasks.findIndex((t) => !t.text.trim());
    if (missing >= 0) {
      const field = list.children[missing].querySelector('textarea');
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      status.textContent = 'Name each step';
      return;
    }
    approved = !approved;
    paint();
    reveal(list);
    emit({ approved, steps: tasks.map((t) => t.text.trim()) });
  }
  function taskAction(detail) {
    const tool =
      detail.info ||
      key(detail.label, [detail.thumb, detail.label, mark('M5 19 19 5M6 5h13v13')], detail.run);
    return h('div', { class: 'plan-tool' }, tool);
  }
  function checklist(task) {
    const item = h('li', {
      html: String(kit.checkbox.checkboxRow({ words: task.text.trim(), checked: task.done })),
    });
    const check = item.querySelector('input');
    check.onchange = () => {
      task.done = check.checked;
      update();
    };
    const detail = options.toolFor?.(task.tool);
    if (detail) item.append(taskAction(detail));
    return item;
  }
  let closePanel;
  function editable(task, i, index) {
    const editor = promptField('Step ' + (i + 1), 1, task.text);
    editors.push(editor.api);
    const field = editor.input;
    field.placeholder = 'Describe the step';
    observer.observe(editor.root);
    field.oninput = () => {
      resize(field);
      task.text = field.value;
      task.done = false;
      if (!task.tool?.startsWith('pin:')) task.tool = undefined;
      field.removeAttribute('aria-invalid');
      status.textContent = 'Editing';
    };
    field.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing && !e.shiftKey && i === tasks.length - 1) {
        e.preventDefault();
        add.click();
      }
    };
    const move = (to) => {
      [tasks[to], tasks[i]] = [task, tasks[to]];
      focusStep(to);
    };
    const up = key('Move step ' + (i + 1) + ' up', mark(icons.up), () => move(i - 1));
    const down = key('Move step ' + (i + 1) + ' down', mark('M5 13l7 7 7-7M12 20V4'), () => move(i + 1));
    const remove = key(
      'Remove step ' + (i + 1),
      [
        mark('M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13m-8 4v5m4-5v5'),
        h('span', { class: 'plan-remove-text' }, 'Remove'),
      ],
      () => {
        tasks.splice(i, 1);
        focusStep(Math.min(i, tasks.length - 1));
      },
    );
    up.disabled = i === 0;
    down.disabled = i === tasks.length - 1;
    remove.disabled = tasks.length === 1;
    up.title = 'Move up';
    down.title = 'Move down';
    remove.title = 'Remove step';
    const panel = h(
      'div',
      { class: 'plan-options', hidden: true, role: 'group', 'aria-label': 'Edit step ' + (i + 1) },
      up,
      down,
      remove,
    );
    const toggle = key(
      'Step ' + (i + 1) + ' options',
      mark('M5 12h1m5.5 0h1m5.5 0h1'),
      () => {
        const open = panel.hidden;
        closePanel?.();
        if (!open) return;
        toggle.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
        reveal(panel);
        closePanel = () => {
          toggle.setAttribute('aria-expanded', 'false');
          panel.hidden = true;
          closePanel = undefined;
        };
      },
      'plan-more',
    );
    toggle.setAttribute('aria-expanded', 'false');
    toggle.title = 'Move or remove step';
    const item = h('li', { class: 'plan-edit' }, index, editor.root, toggle, panel);
    if (task.tool?.startsWith('pin:')) {
      const detail = options.toolFor?.(task.tool);
      if (detail) item.append(taskAction(detail));
    }
    item.onkeydown = (e) => {
      if (e.key === 'Escape' && !panel.hidden) {
        e.stopPropagation();
        closePanel();
        toggle.focus();
      }
    };
    return item;
  }
  function paint() {
    closePanel = undefined;
    clear();
    list.replaceChildren(
      ...tasks.map((task, i) => {
        if (approved && options.project) return checklist(task);
        const index = h('span', { class: 'plan-index', 'aria-hidden': true }, String(i + 1).padStart(2, '0'));
        return approved
          ? h('li', { class: 'plan-reviewed' }, index, task.text.trim())
          : editable(task, i, index);
      }),
    );
    const tracking = approved && !!options.project;
    list.classList.toggle('xpui-checkbox', tracking);
    if (tracking) editors.push(kit.checkbox.mount(list));
    add.hidden = approved;
    meter.hidden = edit.hidden = !tracking;
    submit.button.classList.toggle('plan-save', tracking);
    submit.say(approved ? after : 'Approve plan');
    update();
    if (approved && !options.project) status.textContent = 'Approved';
    options.onTasks?.(tasks.map((task) => task.tool));
  }
  host.replaceChildren(
    row(title, status),
    options.project ? meter : '',
    list,
    add,
    submit,
    options.project ? edit : '',
  );
  paint();
  return { destroy: dispose };
}
