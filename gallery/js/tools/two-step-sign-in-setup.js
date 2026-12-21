import { accessSession } from '../board-session.js';
import {h} from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'two-step-sign-in-setup',
  name = 'Two-step sign-in setup',
  about = 'Try verification';
export const use = 'Enter the displayed demo code. This local example does not enroll your device.';
export const keys = [['Keyboard', 'Press Enter to submit the field.']];
const modes = ['App', 'Email', 'SMS'];
export const settings = (t) => [select(t, 'mode', 'Method', 'app', modes, 'Choose the starting method.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#two-step-sign-in-setup');
mount(demo, [], demo.dataset);
demo.addEventListener('twostepsigninsetupchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'twostepsigninsetupchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  const field = captionField('Sample code'),
    input = field.input;
  onClose(() => field.api.destroy());
  const session = accessSession(host, onClose);
  if (session) {
    checkPass(host, session, field, emit, onClose);
    return { destroy:dispose };
  }
  const digits=Array.from({length:6},()=>h('span'));
  const codeStrip=h('div',{class:'sample-digits','aria-label':'Demo code · 246810'},digits);
  const instruction=state('');
  function reset(){
    input.value='';
    digits.forEach((el,i)=>{el.textContent='246810'[i];el.removeAttribute('data-match')});
    instruction.textContent=['From the authenticator','From your inbox','From a text message'][index];
    reply.textContent='';
    action.button.disabled=false;
  }
  const title = label('Two-step setup'),
    reply = state(''),
    tabs = tabbed('Method', modes, index, (i) => {
      index = i;
      reset();
    });
  const action = primary(onClose, ['Verify'], submit);
  const copy=key('Use code from demo','Use code',()=>{
    input.value='246810';
    input.dispatchEvent(new Event('input'));
    input.focus();
  },'ai-command');
  input.oninput=()=>{
    input.value=input.value.replace(/[^0-9]/g,'').slice(0,6);
    digits.forEach((el,i)=>el.toggleAttribute('data-match',input.value[i]===el.textContent));
    reply.textContent='';
    action.button.disabled=false;
  };
  function submit() {
    if(action.button.disabled)return;
    const text = input.value.trim(),
      mode = modes[index];
    if (!text) {
      reply.textContent = 'Enter sample code';
      input.focus();
      return;
    }
    reply.textContent = text === '246810' ? 'Verified · ' + mode : 'Try the sample code again';
    action.button.disabled=text==='246810';
    reveal(reply);
    emit({ text, mode });
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };
  input.inputMode = 'numeric';
  input.maxLength = 6;
  host.replaceChildren(title,tabs,row(instruction,copy),codeStrip,field.root,action,reply);
  reset();
  return { destroy: dispose };
}

function checkPass(host, {data, watch, update}, {root, input}, emit, onClose) {
  const sample = '246810';
  const status = state('');
  status.tabIndex = -1;
  const fill = key('Use code from demo','Use ' + sample, () => {
    input.value = sample;
    input.dispatchEvent(new Event('input'));
    input.focus();
  });
  const verify = primary(onClose,['Verify'],() => {
    if (!data.pending) return;
    if (input.value !== sample) {
      status.textContent = 'Try the six digits shown above.';
      input.select();
      return;
    }
    const member = data.pending;
    data.members.push(member);
    data.pending = null;
    update();
    status.textContent = 'Added ' + member.name;
    emit({verified:true,mode:'Studio pass'});
    status.focus({preventScroll:true});
  });
  input.inputMode = 'numeric';
  input.maxLength = 6;
  input.oninput = () => {
    if (data.pending) status.textContent = 'Demo code for ' + data.pending.name;
  };
  input.onkeydown = e => {if (e.key === 'Enter' && !e.isComposing) verify.button.click();};
  host.classList.add('pass-check');
  const controls = row(root,verify);
  host.replaceChildren(row(label('Verify guest'),fill),controls,status);
  let last;
  watch(() => {
    if (last === data.pending) return;
    last = data.pending;
    input.value = '';
    input.dispatchEvent(new Event('input'));
    fill.hidden = controls.hidden = !last;
    status.textContent = last ? 'Demo code for ' + last.name : 'Create a pass to try the guest sign-in.';
    if (last) input.focus();
  });
}
