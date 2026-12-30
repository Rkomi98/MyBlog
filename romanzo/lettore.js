const find = (selector) => document.querySelector(selector);
const book = find('#book');
const spread = find('#spread');
const narrow = matchMedia('(max-aspect-ratio: 1/1), (max-width:740px), (max-height:500px)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const turnLayer = find('.turn');
const contents = find('#contents');
const reading = find('#reading');
const flow = find('#flow');
const back = find('#back');
const forward = find('#forward');
const strings = {
  it: {
    title: 'La misura dell’inganno · Mirko Calcaterra',
    description:
      'Leggi il primo capitolo di La misura dell’inganno, il romanzo giallo di Mirko Calcaterra tra le strade di Lecce e i dati della Puglia.',
    book: 'La misura dell’inganno',
    bookLabel: 'La misura dell’inganno, libro sfogliabile',
    part: 'Il quartiere dei due teatri',
    short: 'L’assenza',
    index: 'Indice',
    closeIndex: 'Chiudi indice',
    reading: 'Lettura continua',
    readLabel: 'Lettura continua e dimensione testo',
    smaller: 'Riduci testo',
    bigger: 'Ingrandisci testo',
    closeReading: 'Chiudi lettura',
    open: 'Apri il libro',
    openLabel: 'Apri La misura dell’inganno di Mirko Calcaterra',
    back: 'Indietro',
    forward: 'Avanti',
    cover: 'Copertina',
    quiz: 'Quiz di fine capitolo',
    credit: 'Il primo capitolo del romanzo. Le immagini sono di fantasia.',
    alt: 'Un passante nelle strade bagnate di Lecce',
    place: 'Lecce · Puglia',
    switchTo: 'EN',
    switchLabel: 'Read in English',
    endTitle: 'Fine del primo capitolo',
    endText: 'Tre domande sul capitolo, per allenarti a riconoscere una verità che inganna.',
    start: 'Mettiti alla prova',
    write: 'Scrivimi cosa ne pensi',
    closeQuiz: 'Chiudi quiz',
    theme: 'Cambia tema',
    sections: 'Sezioni',
  },
  en: {
    title: 'The Measure of Deceit · Mirko Calcaterra',
    description:
      'Read the first chapter of The Measure of Deceit, a mystery novel by Mirko Calcaterra set among the streets of Lecce and the data of Puglia.',
    book: 'The Measure of Deceit',
    bookLabel: 'The Measure of Deceit, a book you can leaf through',
    part: 'The district of the two theatres',
    short: 'The absence',
    index: 'Contents',
    closeIndex: 'Close contents',
    reading: 'Continuous reading',
    readLabel: 'Continuous reading and text size',
    smaller: 'Smaller text',
    bigger: 'Larger text',
    closeReading: 'Close reading view',
    open: 'Open the book',
    openLabel: 'Open The Measure of Deceit by Mirko Calcaterra',
    back: 'Previous page',
    forward: 'Next page',
    cover: 'Cover',
    quiz: 'End-of-chapter quiz',
    credit: 'The first chapter of the novel. The images are imaginary.',
    alt: 'A passer-by in the wet streets of Lecce',
    place: 'Lecce · Puglia',
    switchTo: 'IT',
    switchLabel: 'Leggi in italiano',
    endTitle: 'End of chapter one',
    endText: 'Three questions about the chapter, to practise spotting a truth that misleads.',
    start: 'Test yourself',
    write: 'Tell me what you think',
    closeQuiz: 'Close quiz',
    theme: 'Change theme',
    sections: 'Sections',
  },
};

function storage(area, key, value) {
  try {
    if (value === undefined) return window[area].getItem(key);
    window[area].setItem(key, value);
  } catch {
    return null;
  }
}
const lang = storage('localStorage', 'blogLang') === 'en' && window.ROMANZO.en ? 'en' : 'it';
const t = strings[lang];
const excerpt = window.ROMANZO[lang];
const quiz = window.QUIZ[lang];

function text(selector, value) {
  find(selector).textContent = value;
}

function translatePage() {
  document.documentElement.lang = lang;
  document.title = t.title;
  find('meta[name="description"]').content = t.description;
  const label = (selector, value) => find(selector).setAttribute('aria-label', value);
  label('#book', t.bookLabel);
  label('.reader-tools', t.reading);
  label('#section-links', t.sections);
  find('#index span').textContent = t.index;
  label('#index', t.index);
  label('#theme', t.theme);
  find('#theme').title = t.theme;
  label('#quiz .close', t.closeQuiz);
  text('main h1', t.book);
  document.querySelectorAll('[data-it][data-en]').forEach((node) => {
    node.textContent = node.dataset[lang];
  });
  label('#read', t.readLabel);
  find('#read').title = t.reading;
  label('#back', t.back);
  label('#forward', t.forward);
  text('#open', t.open);
  label('#contents', t.index);
  text('#contents h2', t.index);
  label('#contents .close', t.closeIndex);
  text('[data-id="cover"]', t.cover);
  text('[data-id="chapter"]', excerpt.chapter);
  text('[data-id="quiz"]', t.quiz);
  text('.credit', t.credit);
  label('#reading', t.reading);
  label('#smaller', t.smaller);
  label('#bigger', t.bigger);
  label('#reading .close', t.closeReading);
  find('#flow').innerHTML =
    '<h2>' + excerpt.chapter + '</h2>' + excerpt.blocks.join('') +
    '<button class="action" data-quiz>' + t.start + '</button>';

  const toggle = find('#lang');
  toggle.hidden = !window.ROMANZO.en;
  toggle.textContent = t.switchTo;
  toggle.setAttribute('aria-label', t.switchLabel);
  toggle.onclick = () => {
    storage('localStorage', 'blogLang', lang === 'it' ? 'en' : 'it');
    storage('sessionStorage', 'romanzoBlock', position ? anchor() : -1);
    location.reload();
  };
}
translatePage();

const image = '<img src="lecce.webp" alt="' + t.alt + '">';
const makeLeaf = (kind, body, start) => ({
  start,
  html: '<section class="leaf ' + kind + '">' + body + '</section>',
});
const cover = {
  start: -1,
  html: '<button class="leaf cover" data-next aria-label="' + t.openLabel + '"></button>',
};
const scenery = makeLeaf('full', image + '<span class="place">' + t.place + '</span>', 0);
const ending = () =>
  makeLeaf(
    'evidence',
    '<h2>' + t.endTitle + '</h2><p>' + t.endText + '</p>' +
      '<button class="action" data-quiz>' + t.start + '</button>' +
      '<a class="write" href="../index.html#contatti">' + t.write + '</a>',
    excerpt.blocks.length,
  );
let position = 0;
let layout = [];
let total = 0;
let activeTurn = null;
let gesture;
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

// Fill real, hidden pages one paragraph at a time, so the type never has to shrink.
function paginate() {
  const pages = [];
  const queue = excerpt.blocks.map((html, index) => ({ html, index }));
  let page;
  let box;
  let number;

  function newPage() {
    const i = pages.length;
    spread.innerHTML = makeLeaf(
      'text',
      '<div class="head">' + (i % 2 ? t.book : t.part) + '</div><div class="paragraphs">' +
        (i === 0 ? '<h2>' + excerpt.chapter + '</h2>' : '') +
        '</div><div class="number">' + (i + 1) + '</div>',
    ).html;
    box = spread.querySelector('.paragraphs');
    number = spread.querySelector('.number');
    page = { start: null, count: 0 };
    pages.push(page);
  }
  const overflows = () => box.offsetTop + box.offsetHeight > number.offsetTop - 6;
  function keep(block) {
    page.start ??= block.index;
    page.count += 1;
    page.html = spread.innerHTML;
  }

  newPage();
  while (queue.length) {
    const block = queue.shift();
    const isBreak = block.html.includes('class="break"');
    if (isBreak && !page.count) continue;
    box.insertAdjacentHTML('beforeend', block.html);
    const node = box.lastElementChild;
    if (!overflows()) {
      keep(block);
    } else if (page.count) {
      node.remove();
      newPage();
      queue.unshift(block);
    } else {
      // A single paragraph taller than a page: carry the last words over.
      const words = node.textContent.split(' ');
      const rest = [];
      while (words.length > 1 && overflows()) {
        rest.unshift(words.pop());
        node.textContent = words.join(' ');
      }
      keep(block);
      if (rest.length) queue.unshift({ html: '<p>' + rest.join(' ') + '</p>', index: block.index });
    }
  }
  return pages;
}

function arrange() {
  book.classList.remove('closed');
  const paper = paginate();
  total = paper.length;
  const leaves = narrow.matches ? [...paper, ending()] : [scenery, ...paper, ending()];
  const count = narrow.matches ? 1 : 2;
  layout = [[cover]];
  for (let i = 0; i < leaves.length; i += count) layout.push(leaves.slice(i, i + count));
}

function spreadNodes(index) {
  const container = document.createElement('div');
  container.innerHTML = layout[index].map((leaf) => leaf.html).join('');
  const nodes = [...container.children];
  if (nodes.length === 2) nodes[0].classList.add('left');
  return nodes;
}

// The first paragraph on screen survives repagination and a language switch.
function anchor() {
  const starts = layout[position].map((leaf) => leaf.start).filter((start) => start !== null);
  return Math.min(...starts);
}

// The last spread that starts at or before the paragraph is the one showing it.
function positionOf(block) {
  if (block < 0) return 0;
  for (let i = layout.length - 1; i > 1; i -= 1) {
    if (Math.min(...layout[i].map((leaf) => leaf.start ?? Infinity)) <= block) return i;
  }
  return 1;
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
  state.textContent = numbers.length
    ? t.short + ' · ' + numbers.join('–') + ' / ' + total
    : t.endTitle;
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
  const focusBook = book.contains(document.activeElement);
  if (reduced.matches) {
    position = target;
    render();
  } else {
    settle(prepareTurn(target), true);
  }
  // The focused page is replaced by the turn: keep keyboard readers on the book.
  if (focusBook) book.focus({ preventScroll: true });
}

function showQuiz() {
  document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
  find('#quiz').showModal();
  find('#quiz').scrollTop = 0;
}

function buildQuiz() {
  text('#quiz-title', quiz.title);
  find('#questions').innerHTML =
    '<p class="intro">' + quiz.intro + '</p>' +
    quiz.questions
      .map(
        (item, q) =>
          '<fieldset><legend>' + item.question + '</legend><p class="context">' + item.context + '</p>' +
          item.options
            .map((option, o) => '<button aria-pressed="false" data-q="' + q + '" data-o="' + o + '">' + option.text + '</button>')
            .join('') +
          '<p class="note" role="status"></p></fieldset>',
      )
      .join('') +
    '<p class="outro" hidden>' + quiz.outro + '</p>';
}

function answer(button) {
  const fieldset = button.closest('fieldset');
  const option = quiz.questions[button.dataset.q].options[button.dataset.o];
  fieldset.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
  fieldset.querySelector('.note').textContent = option.note;
  fieldset.classList.toggle('best', Boolean(option.best));
  const answered = document.querySelectorAll('#questions [aria-pressed="true"]').length;
  find('#questions .outro').hidden = answered < quiz.questions.length;
}

find('#index').onclick = () => contents.showModal();
find('#open').onclick = () => go(1);
back.onclick = () => go(position - 1);
forward.onclick = () => go(position + 1);
find('#theme').onclick = () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  storage('localStorage', 'blogTheme', theme);
};
find('#read').onclick = () => {
  reading.showModal();
  const block = position ? anchor() : 0;
  const paragraphs = flow.querySelectorAll('p');
  reading.scrollTop = block > 0 ? paragraphs[Math.min(block, paragraphs.length - 1)].offsetTop - 86 : 0;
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
  if (target.hasAttribute('data-quiz')) showQuiz();
  if (target.dataset.id) {
    contents.close();
    if (target.dataset.id === 'quiz') showQuiz();
    else go(target.dataset.id === 'cover' ? 0 : 1);
  }
  if (target.dataset.q) answer(target);
});
document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]') || event.altKey || event.metaKey || event.ctrlKey) return;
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
function reflow() {
  gesture = null;
  clearTurn();
  const block = position ? anchor() : -1;
  arrange();
  position = positionOf(block);
  render();
}
let resizeTimer;
let measured = '';
new ResizeObserver(() => {
  if (book.classList.contains('closed')) book.classList.remove('closed');
  const next = book.clientWidth + 'x' + book.clientHeight + narrow.matches;
  book.classList.toggle('closed', position === 0);
  if (next === measured) return;
  measured = next;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(reflow, 120);
}).observe(find('main'));

setGrain();
buildQuiz();
arrange();
position = positionOf(Number(storage('sessionStorage', 'romanzoBlock') ?? -1));
storage('sessionStorage', 'romanzoBlock', -1);
render();
document.fonts.ready.then(reflow);
