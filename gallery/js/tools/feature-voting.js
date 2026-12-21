import { loadRequests, releaseSession, requestLimit } from '../board-session.js';
import { h } from '../../pieces/core.js';
import { mark, key, press } from '../specimen.js';
import { studio, select, stack, icons, row, pile, code } from '../studio.js';
import { label } from '../workshop.js';

export const id = 'feature-voting',
  name = 'Feature voting',
  about = 'Vote on features';
export const use = 'Vote for features. Press a selected row again to withdraw your vote.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Studio', 'Store', 'App'];
export const settings = (t) => [select(t, 'mode', 'List', 'studio', modes, 'Choose the starting list.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#feature-voting');
mount(demo, [], demo.dataset);
demo.addEventListener('featurevotingchange', e => {
  console.log(e.detail);
});`;

function tally(score) {
  return h('span', { class:'request-tally', 'aria-hidden':true },
    h('span', {class:'request-symbol'}, mark('M5 15.5 12 8.5 19 15.5'), mark(icons.check)),
    score,
  );
}

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose, onClose } = studio(host, id, 'featurevotingchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const sets = [
      ['Batch export', 'Soft proofs', 'Layer names'],
      ['Gift notes', 'Local pickup', 'Wish lists'],
      ['Offline mode', 'Widgets', 'Dark icons'],
    ],
    voted = new Set(),
    total = code('');
  const session = releaseSession(host, onClose);
  if (session) {
    priorities(host, session, {emit, number, pop}, options);
    return { destroy:dispose };
  }
  const names = sets[index];
  const features = options.features ?? names.map((name,i)=>({name,votes:[43,38,21][i]}));
  const limit = options.budget ?? 2;
  const remaining = code('');
  function draw() {
    total.textContent = voted.size + ' selected';
    remaining.textContent = voted.size === limit ? 'Remove a vote to choose another.' : (limit - voted.size) + ' of ' + limit + ' votes left';
    list.forEach((button,i) => button.disabled = voted.size === limit && !voted.has(i));
  }
  function vote({name, votes:base}, i) {
    const value = h('strong');
    const details = stack(name,'Vote');
    const b = key(null,
      [tally(value), details],
      () => {
        voted.has(i) ? voted.delete(i) : voted.add(i);
        paint();
        draw();
        pop(value);
        emit({ voted: [...voted], names:[...voted].map(i=>features[i].name), remaining:limit - voted.size });
      },
      'st-wide',
    );
    function paint() {
      const votes = base + Number(voted.has(i));
      number(value, votes);
      press(b, voted.has(i));
      details.lastElementChild.textContent = voted.has(i) ? 'Voted' : 'Vote';
      b.setAttribute('aria-description', votes + (votes === 1 ? ' vote' : ' votes'));
    }
    paint();
    return b;
  }
  const list = features.map(vote);
  const ballot = pile(list);
  draw();
  host.replaceChildren(row(label(modes[index]), total), ballot, remaining);
  return { destroy: dispose };
}

function priorities(host, {data,watch,update}, {emit,number,pop}, options) {
  const limit = options.budget ?? 2;
  const left = h('span',{class:'st-sub',role:'status'});
  const list = h('div',{class:'request-list'});
  const none = h('span',{class:'st-sub'},'No match. Post this as a new request.');
  const rows = new Map();
  loadRequests({data,update}, id, options.features?.map(f => ({...f,days:1})));
  function publish() {
    update();
    emit({
      voted:data.picks.map(p => data.requests.indexOf(p)),
      names:data.picks.map(p => p.name),
      remaining:limit-data.picks.length,
    });
  }
  function bestSwap(used) {
    if (!data.capacity || used <= data.capacity) return null;
    let best = null;
    for (const out of data.picks) {
      for (const into of data.requests) {
        if (data.picks.includes(into) || used - out.days + into.days > data.capacity) continue;
        const gain = into.votes - out.votes;
        if (!best || gain > best.gain) best = {out,into,gain};
      }
    }
    return best;
  }
  let undo, suggestion;
  const proposal = h('span');
  const confirmation = h('span',{},'Your picks fit the original dates.');
  const explanation = h('span',{class:'st-sub',role:'status'},proposal,confirmation);
  const swap = key(null,'Swap requests',() => {
    if (undo) {
      data.picks = undo.picks;
      undo = null;
    } else if (suggestion) {
      undo = {picks:data.picks,capacity:data.capacity};
      data.picks = data.picks.map(p => p === suggestion.out ? suggestion.into : p);
    }
    publish();
  },'request-swap');
  const alternative = h('div',{class:'request-alternative'},explanation,swap);
  function offerSwap(used) {
    if (undo && (undo.capacity !== data.capacity || !undo.picks.every(p => data.requests.includes(p)))) undo = null;
    suggestion = bestSwap(used);
    alternative.hidden = !undo && !suggestion;
    if (alternative.hidden) return;
    if (suggestion) {
      const message = 'Keep the dates. Replace “' + suggestion.out.name + '” with “' + suggestion.into.name + '”.';
      if (proposal.textContent !== message) proposal.textContent = message;
    }
    proposal.setAttribute('aria-hidden',String(Boolean(undo)));
    confirmation.setAttribute('aria-hidden',String(!undo));
    swap.textContent = undo ? 'Undo swap' : 'Swap requests';
  }
  function make(item) {
    const score = h('strong');
    const effect = h('span',{class:'st-sub request-effect'});
    const duration = item.days + (item.days === 1 ? ' day' : ' days');
    const b = key(null, [
      tally(score),
      h('span',{class:'request-info'},h('strong',{},item.name),effect),
    ], () => {
      const i = data.picks.indexOf(item);
      if (i >= 0) data.picks.splice(i,1);
      else if (data.picks.length < limit) data.picks.push(item);
      undo = null;
      publish();
      pop(score);
    },'request-vote');
    b.onpointerenter = e => { if (e.pointerType === 'mouse' && !b.disabled) data.preview?.(item); };
    b.onfocus = () => { if (b.matches(':focus-visible')) data.preview?.(item); };
    b.onpointerleave = b.onblur = () => data.preview?.(null);
    return {b,score,effect,duration};
  }
  host.classList.add('request-priority');
  host.replaceChildren(row(label('Vote for changes'),left),list,none,alternative);
  watch(() => {
    const full = data.picks.length >= limit;
    const remainingVotes = limit - data.picks.length;
    left.textContent = full ? 'No votes left' : remainingVotes + (remainingVotes === 1 ? ' vote left' : ' votes left');
    for (const [item,{b}] of rows) {
      if (!data.requests.includes(item)) {b.remove();rows.delete(item);}
    }
    const used = data.picks.reduce((days,p) => days + p.days,0);
    let matches = 0;
    data.requests.forEach((item,i) => {
      if (!rows.has(item)) {
        rows.set(item,make(item));
        list.insertBefore(rows.get(item).b,list.children[i] || null);
      }
      const {b,score,effect,duration} = rows.get(item);
      const chosen = data.picks.includes(item);
      const matchesQuery = item.name.toLowerCase().includes(data.query);
      b.hidden = !chosen && !matchesQuery;
      if (matchesQuery) matches++;
      b.disabled = full && !chosen;
      press(b,chosen);
      const votes = item.votes + Number(chosen);
      const remaining = data.capacity - used - (chosen ? 0 : item.days);
      let impact = '';
      if (chosen) impact = 'Selected';
      else if (!full && data.capacity > 0) {
        if (remaining < 0) impact = -remaining + (remaining === -1 ? ' day over' : ' days over');
        else if (remaining === 0) impact = 'Exact fit';
      }
      const detail = duration + (impact ? ' · ' + impact : '');
      if (effect.textContent !== detail) effect.textContent = detail;
      effect.toggleAttribute('data-highlight', chosen || impact === 'Exact fit');
      b.setAttribute('aria-description', votes + (votes === 1 ? ' vote' : ' votes'));
      number(score,votes);
    });
    none.hidden = matches > 0;
    if (!matches) {
      if (!data.requests.length) none.textContent = 'Post the first idea to start voting.';
      else if (data.requests.length >= requestLimit) none.textContent = 'No match. Try a different search.';
      else none.textContent = 'No match. Post this as a new request.';
    }
    offerSwap(used);
  });
}
