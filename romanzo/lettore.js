const find = (selector) => document.querySelector(selector);
const book = find('#book');
const spread = find('#spread');
const narrow = matchMedia('(max-aspect-ratio: 1/1), (max-width:740px)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');

const turnLayer = find('.turn');
const contents = find('#contents');
const reading = find('#reading');
const flow = find('#flow');
const back = find('#back');
const forward = find('#forward');
const pages = [...flow.querySelectorAll('section')];
const image = '<img src="lecce.webp" alt="Un passante nelle strade bagnate di Lecce">';
const task =
  '<div class="head">Prova d’indagine · Dati simulati</div><h2>Una verità a metà</h2>' +
  '<p>Otto intervistati su dieci sono arrivati a piedi. Li hai incontrati all’uscita del teatro, dopo lo spettacolo.</p>' +
  '<p>Puoi concludere che l’80% di chi si sposta nel quartiere va a piedi?</p>' +
  '<button data-choice="yes">Sì, lo dicono i dati.</button><button data-choice="no">Prima vorrei sapere chi manca.</button>' +
  '<p class="answer" role="status"></p>';
const cover =
  '<button class="leaf cover" data-next aria-label="Apri La misura dell’inganno di Mirko Calcaterra"></button>';
const makeLeaf = (kind, body) => '<section class="leaf ' + kind + '">' + body + '</section>';
const paper = pages.map((page, i) =>
  makeLeaf(
    'text',
    '<div class="head">' +
      (i % 2 ? 'La misura dell’inganno' : 'Il quartiere dei due teatri') +
      '</div>' +
      (i === 0 ? '<h2>I. L’assenza</h2>' : '') +
      '<div class="paragraphs">' +
      page.innerHTML +
      '</div><div class="number">' +
      (i + 1) +
      '</div>',
  ),
);
const scenery = makeLeaf('full', image + '<span class="place">Lecce · Puglia</span>');
const puzzle = makeLeaf('evidence', task);
let position = 0;
let layout = [];
let activeTurn = null;
let gesture;
let answer = '';
let size = 20;

function setGrain() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 180;
  const ctx = tile.getContext('2d');
  const noise = ctx.createImageData(180, 180);
  for (let i = 0; i < noise.data.length; i += 4) {
    const gray = Math.random() * 255;
    noise.data.set([gray, gray, gray, 255], i);
  }
  ctx.putImageData(noise, 0, 0);
  document.body.style.setProperty('--grain', 'url(' + tile.toDataURL() + ')');
}

function arrange() {
  const leaves = narrow.matches ? [...paper, puzzle] : [scenery, ...paper, puzzle];
  const count = narrow.matches ? 1 : 2;
  layout = [[cover]];
  for (let i = 0; i < leaves.length; i += count) layout.push(leaves.slice(i, i + count));
}

function spreadNodes(index) {
  const container = document.createElement('div');
  container.innerHTML = layout[index].join('');
  const nodes = [...container.children];
  if (nodes.length === 2) nodes[0].classList.add('left');
  return nodes;
}

function updateAnswer() {
  const note = find('#spread .answer');
  if (!note || !answer) return;
  note.textContent =
    answer === 'no'
      ? 'Esatto. Hai ascoltato solo il pubblico del teatro. Chi attraversa il quartiere per altri motivi resta fuori dal campione.'
      : 'L’80% descrive le dieci persone intervistate. Dove potresti incontrare anche chi non va a teatro?';
}

function render() {
  book.classList.toggle('closed', position === 0);
  spread.replaceChildren(...spreadNodes(position));
  back.disabled = position === 0;
  forward.disabled = position === layout.length - 1;
  find('#open').hidden = position !== 0;
  const numbers = [...spread.querySelectorAll('.number')].map((node) => node.textContent);
  const state = find('#state');
  state.hidden = position === 0;
  const labels = [];
  if (numbers.length) labels.push('L’assenza · ' + numbers.join('–') + ' / ' + pages.length);
  if (spread.querySelector('.evidence')) labels.push('Prova d’indagine');
  state.textContent = labels.join(' · ');
  updateAnswer();
}

// Keep the stationary pages underneath a single rotating sheet.
function prepareTurn(target) {
  const advance = target > position;
  const single = narrow.matches;
  const hardcover = position === 0 || target === 0;
  const old = [...spread.children];
  const flap = document.createElement('div');
  flap.className = 'flip';
  flap.inert = true;
  const next = spreadNodes(target);
  const earlier = advance ? old : next;
  const later = advance ? next : old;
  flap.append(earlier.at(-1).cloneNode(true));
  if (!single) {
    const reverse = later[0].cloneNode(true);
    reverse.classList.add('reverse');
    flap.append(reverse);
  }
  if (single) {
    spread.replaceChildren(later[0]);
  } else if (hardcover) {
    spread.replaceChildren(later.at(-1));
    spread.style.justifyContent = 'flex-end';
    book.classList.add('opening');
  } else {
    spread.replaceChildren(earlier[0], later[1]);
  }
  turnLayer.append(flap);

  const turn = { target, progress: 0, advance, hardcover, single, flap };
  activeTurn = turn;
  drawTurn(turn, 0);
  return turn;
}

function drawTurn(turn, amount) {
  turn.progress = amount;
  const progress = turn.advance ? amount : 1 - amount;
  const bend = Math.sin(progress * Math.PI);
  const rotation = -progress * (turn.single ? 102 : 180);
  turn.flap.style.setProperty('--shade', bend);
  turn.flap.style.transform =
    'rotateY(' + rotation + 'deg) scaleX(' + (1 - bend * 0.07) + ') skewY(' + -bend * 1.6 + 'deg)';
  if (turn.hardcover && !turn.single) {
    book.style.transform =
      'translateX(' + -25 * (1 - progress) + '%) rotate(' + -5 * (1 - progress) + 'deg)';
    find('.binding').style.left = 50 - 50.6 * progress + '%';
  }
}

function clearTurn() {
  turnLayer.replaceChildren();
  book.style.transform = '';
  find('.binding').style.left = '';
  spread.style.justifyContent = '';
  book.classList.remove('opening');
  activeTurn = null;
}

function settle(turn, commit) {
  const start = performance.now();
  const from = turn.progress;
  const distance = (commit ? 1 : 0) - from;
  const duration = Math.max(130, Math.abs(distance) * (turn.hardcover ? 740 : 565));
  function frame(time) {
    if (activeTurn !== turn) return;
    const linear = Math.min(1, Math.max(0, (time - start) / duration));
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * linear);
    drawTurn(turn, from + distance * eased);
    if (linear < 1) return requestAnimationFrame(frame);
    if (commit && layout[turn.target]) position = turn.target;
    clearTurn();
    render();
  }
  requestAnimationFrame(frame);
}

function go(target) {
  if (activeTurn || target === position || !layout[target]) return;
  if (reduced.matches) {
    position = target;
    render();
  } else {
    settle(prepareTurn(target), true);
  }
}

function showContents() {
  contents.showModal();
}
find('#index').onclick = showContents;
find('#open').onclick = () => go(1);
back.onclick = () => go(position - 1);
forward.onclick = () => go(position + 1);
find('#read').onclick = () => {
  reading.showModal();
  const visible = find('#spread .number');
  const firstPage = visible ? Number(visible.textContent) - 1 : 0;
  reading.scrollTop = firstPage ? flow.children[firstPage + 1].offsetTop - 86 : 0;
};
function changeSize(delta) {
  size = Math.min(32, Math.max(16, size + delta));
  flow.style.fontSize = size + 'px';
}
find('#smaller').onclick = () => changeSize(-2);
find('#bigger').onclick = () => changeSize(2);
document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      const area = dialog.getBoundingClientRect();
      if (
        event.clientX < area.left ||
        event.clientX > area.right ||
        event.clientY < area.top ||
        event.clientY > area.bottom
      )
        dialog.close();
    }
  });
});
document.addEventListener('click', (event) => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.hasAttribute('data-next')) go(position + 1);
  if (target.dataset.id) {
    contents.close();
    const destinations = { cover: 0, chapter: 1, exercise: layout.length - 1 };
    go(destinations[target.dataset.id]);
  }
  if (target.dataset.choice) {
    answer = target.dataset.choice;
    updateAnswer();
  }
});
document.addEventListener('keydown', (event) => {
  if (contents.open || reading.open || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'ArrowRight') go(position + 1);
  if (event.key === 'ArrowLeft') go(position - 1);
});
book.addEventListener('dragstart', (event) => event.preventDefault());
book.addEventListener('pointerdown', (event) => {
  if (activeTurn || !event.isPrimary || event.button || event.target.closest('button:not(.cover)'))
    return;
  gesture = { x: event.clientX, y: event.clientY, id: event.pointerId };
});
window.addEventListener('pointermove', (event) => {
  if (!gesture || event.pointerId !== gesture.id || reduced.matches) return;
  const dx = event.clientX - gesture.x;
  if (!gesture.turn) {
    if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(event.clientY - gesture.y)) return;
    const target = position + (dx < 0 ? 1 : -1);
    if (activeTurn || !layout[target]) return;
    gesture.turn = prepareTurn(target);
  }
  const fraction = (dx * (gesture.turn.advance ? -1 : 1)) / (book.clientWidth * 0.78);
  drawTurn(gesture.turn, Math.min(0.99, Math.max(0, fraction)));
});
function release(event) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  const commit = event.type === 'pointerup' && Math.abs(dx) > Math.max(34, Math.abs(dy) * 1.3);
  if (gesture.turn) settle(gesture.turn, commit && gesture.turn.progress > 0);
  else if (commit) go(position + (dx < 0 ? 1 : -1));
  gesture = null;
}
window.addEventListener('pointercancel', release);
window.addEventListener('pointerup', release);
narrow.addEventListener('change', () => {
  gesture = null;
  clearTurn();
  const current = layout[position];
  const anchor = current.find((leaf) => paper.includes(leaf)) || current[0];
  arrange();
  position = layout.findIndex((pair) => pair.includes(anchor));
  render();
});
setGrain();
arrange();
render();
