const find = (selector) => document.querySelector(selector);
const root = document.documentElement;
const sheets = find('#sheets');
const NOTES = 'dispensaEvidenziazioni';
const PLACE = 'dispensaPosizione';
const ZOOM = 'dispensaZoom';
const COLOR = 'dispensaColore';
const steps = [1, 1.25, 1.5, 1.8, 2.2, 2.8];

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

let data;
let notes = load(NOTES, []);
let zoom = steps.includes(load(ZOOM, 1)) ? load(ZOOM, 1) : 1;
let color = load(COLOR, 'giallo');
let selected = null;
let stroke = null;
const byNumber = new Map();

const percent = (value) => value / 100 + '%';
const textOf = (page, a, b) =>
  page.words.slice(a, b + 1).map((word) => word[4]).join(' ');

// One rectangle per printed line, rather than one per word.
function linesOf(page, a, b) {
  const lines = [];
  for (const [x, y, w, h] of page.words.slice(a, b + 1)) {
    const last = lines.at(-1);
    const overlap = last && Math.min(last.b, y + h) - Math.max(last.t, y);
    if (last && x >= last.l - 50 && overlap > 0.4 * Math.min(h, last.b - last.t)) {
      last.r = Math.max(last.r, x + w);
      last.t = Math.min(last.t, y);
      last.b = Math.max(last.b, y + h);
    } else {
      lines.push({ l: x, r: x + w, t: y, b: y + h });
    }
  }
  return lines;
}

function paint(number) {
  const page = byNumber.get(number);
  page.paper.querySelectorAll('.hl').forEach((node) => node.remove());
  const own = notes.filter((note) => note.p === number && !note.lost);
  if (stroke?.page === page) {
    own.push({ a: Math.min(stroke.from, stroke.to), b: Math.max(stroke.from, stroke.to), c: color });
  }
  for (const note of own) {
    for (const line of linesOf(page, note.a, note.b)) {
      const { l, r } = line;
      // Word boxes include line spacing: trim it so neighbouring lines do not overlap.
      const trim = (line.b - line.t) * 0.07;
      const t = line.t + trim;
      const b = line.b - trim;
      const node = document.createElement('div');
      node.className = 'hl ' + note.c;
      node.style.cssText =
        `left:${percent(l)};top:${percent(t)};width:${percent(r - l)};height:${percent(b - t)}`;
      page.paper.append(node);
    }
  }
}

function keep() {
  if (!save(NOTES, notes)) say('Questo browser non permette di salvare: le evidenziazioni andranno perse.');
  find('#count').textContent = notes.length;
}

// After an update of the handout, look each passage up again in the new text.
function reanchor() {
  if (notes.every((note) => note.v === data.version)) return;
  const words = data.pages.flatMap((page) => page.words.map((word, i) => ({ t: word[4], p: page.n, i })));
  for (const note of notes) {
    if (note.v === data.version) continue;
    const quote = note.t.split(' ');
    let best = null;
    for (let i = 0; i + quote.length <= words.length; i += 1) {
      const end = words[i + quote.length - 1];
      if (words[i].p !== end.p || !quote.every((word, j) => words[i + j].t === word)) continue;
      const distance = Math.abs(words[i].p - note.p) * 1e4 + Math.abs(words[i].i - note.a);
      if (!best || distance < best.distance) best = { distance, p: end.p, a: words[i].i, b: end.i };
    }
    note.v = data.version;
    note.lost = !best;
    if (best) Object.assign(note, { p: best.p, a: best.a, b: best.b });
  }
  keep();
}

function build() {
  sheets.style.setProperty('--w', data.size[0]);
  sheets.style.setProperty('--h', data.size[1]);
  const all = document.createDocumentFragment();
  data.pages.forEach((page, i) => {
    const sheet = document.createElement('section');
    sheet.className = 'sheet';
    sheet.dataset.n = page.n;
    sheet.setAttribute('aria-label', `Foglio ${page.n}`);
    page.paper = document.createElement('div');
    page.paper.className = 'paper';
    const img = new Image();
    img.loading = i < 2 ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    img.alt = textOf(page, 0, page.words.length);
    img.src = `fogli/${page.n}.webp?v=${page.v}`;
    page.paper.append(img);
    for (const [x, y, w, h, to] of page.links) {
      const link = document.createElement('a');
      link.href = `#foglio-${to}`;
      link.setAttribute('aria-label', `Vai al foglio ${to}`);
      link.style.cssText = `left:${percent(x)};top:${percent(y)};width:${percent(w)};height:${percent(h)}`;
      link.onclick = (event) => {
        event.preventDefault();
        go(to);
      };
      page.paper.append(link);
    }
    sheet.append(page.paper);
    page.sheet = sheet;
    byNumber.set(page.n, page);
    all.append(sheet);
  });
  sheets.replaceChildren(all);
}

function go(number, share = 0) {
  const page = byNumber.get(number) ?? data.pages.find((item) => item.n >= number) ?? data.pages[0];
  const box = page.sheet.getBoundingClientRect();
  window.scrollTo(0, window.scrollY + box.top + share * box.height);
}

function place() {
  let current = data.pages[0];
  for (const page of data.pages) {
    if (page.sheet.getBoundingClientRect().top > 2) break;
    current = page;
  }
  const box = current.sheet.getBoundingClientRect();
  return { p: current.n, f: Math.max(0, -box.top / box.height) };
}

function setZoom(value) {
  const at = data && place();
  const desk = find('#desk');
  const middle = (desk.scrollLeft + desk.clientWidth / 2) / desk.scrollWidth;
  zoom = value;
  sheets.style.setProperty('--zoom', zoom);
  find('#smaller').disabled = zoom === steps[0];
  find('#bigger').disabled = zoom === steps.at(-1);
  save(ZOOM, zoom);
  if (at && window.scrollY > 0) go(at.p, at.f);
  desk.scrollLeft = middle * desk.scrollWidth - desk.clientWidth / 2;
}

function wordAt(page, event, near) {
  const box = page.paper.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * 1e4;
  const y = ((event.clientY - box.top) / box.height) * 1e4;
  let best = -1;
  let least = near;
  page.words.forEach(([l, t, w, h], i) => {
    const dx = Math.max(l - x, 0, x - l - w);
    const dy = Math.max(t - y, 0, y - t - h);
    // Prefer the line under the finger over a closer word on another line.
    const distance = dx + dy * 6;
    if (distance < least) {
      least = distance;
      best = i;
    }
  });
  return best;
}

let hintTimer;
function say(message) {
  const hint = find('#hint');
  hint.textContent = message;
  hint.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => (hint.hidden = true), 5000);
}

function select(note) {
  selected = note;
  find('#colors').hidden = !note;
  if (note) find('#hint').hidden = true;
}

function remove(note) {
  notes = notes.filter((item) => item !== note);
  keep();
  if (byNumber.has(note.p)) paint(note.p);
}

const pageOf = (event) => {
  const sheet = event.target.closest?.('.sheet');
  return sheet && byNumber.get(Number(sheet.dataset.n));
};

sheets.addEventListener('pointerdown', (event) => {
  if (!root.classList.contains('marking') || !event.isPrimary || event.button) return;
  const page = pageOf(event);
  const from = page ? wordAt(page, event, 2500) : -1;
  if (from < 0) return;
  stroke = { page, from, to: from, x: event.clientX, y: event.clientY, id: event.pointerId, moved: false };
});
window.addEventListener('pointermove', (event) => {
  if (!stroke || event.pointerId !== stroke.id) return;
  if (!stroke.moved && Math.hypot(event.clientX - stroke.x, event.clientY - stroke.y) < 6) return;
  stroke.moved = true;
  const to = wordAt(stroke.page, event, Infinity);
  if (to >= 0) stroke.to = to;
  paint(stroke.page.n);
});
window.addEventListener('pointerup', (event) => {
  if (!stroke || event.pointerId !== stroke.id) return;
  const { page, from, to, moved } = stroke;
  stroke = null;
  if (!moved) return;
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  const note = { p: page.n, a, b, t: textOf(page, a, b), c: color, v: data.version };
  notes.push(note);
  keep();
  paint(page.n);
  select(note);
  justDrawn = true;
  setTimeout(() => (justDrawn = false), 50);
});
// The browser took the gesture over to scroll or zoom.
window.addEventListener('pointercancel', () => {
  if (!stroke) return;
  const { page } = stroke;
  stroke = null;
  paint(page.n);
});
let justDrawn = false;
sheets.addEventListener('click', (event) => {
  if (justDrawn) return;
  const page = pageOf(event);
  const word = page ? wordAt(page, event, 120) : -1;
  select(
    word < 0 ? null : notes.findLast((n) => n.p === page.n && !n.lost && n.a <= word && word <= n.b),
  );
});

find('#colors').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || !selected) return;
  if (button.dataset.c) {
    color = selected.c = button.dataset.c;
    save(COLOR, color);
    keep();
    paint(selected.p);
  } else {
    remove(selected);
  }
  select(null);
});

find('#mark').onclick = () => {
  const on = root.classList.toggle('marking');
  find('#mark').setAttribute('aria-pressed', on);
  select(null);
  if (on) say('Striscia di lato sul testo per evidenziare. In verticale scorri come sempre.');
  else find('#hint').hidden = true;
};
find('#smaller').onclick = () => setZoom(steps[Math.max(0, steps.indexOf(zoom) - 1)]);
find('#bigger').onclick = () => setZoom(steps[Math.min(steps.length - 1, steps.indexOf(zoom) + 1)]);
find('#theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('blogTheme', root.dataset.theme);
  } catch {}
};

// Few phone fonts can draw the vector arrow, so lists show the bare letter.
const readable = (text) => text.replace(/\u20d7\s*/g, '');

function listNotes() {
  const list = find('#list');
  list.replaceChildren();
  find('#export').hidden = !notes.length;
  if (!notes.length) list.textContent = 'Non hai ancora evidenziato nulla.';
  const sorted = [...notes].sort((x, y) => x.p - y.p || x.a - y.a);
  for (const note of sorted) {
    const row = document.createElement('div');
    row.className = 'note';
    row.style.setProperty('--c', { giallo: '#ffe45c', verde: '#a5ecb0', rosa: '#ffb9d2' }[note.c]);
    const open = document.createElement('button');
    const label = document.createElement('small');
    label.textContent = note.lost
      ? `Era al foglio ${note.p}: il testo è cambiato`
      : `Foglio ${note.p}`;
    open.append(label, readable(note.t));
    open.disabled = Boolean(note.lost);
    open.onclick = () => {
      find('#saved').close();
      const [, y] = byNumber.get(note.p).words[note.a];
      go(note.p, Math.max(0, y / 1e4 - 0.15));
    };
    const drop = document.createElement('button');
    drop.className = 'remove';
    drop.textContent = 'Elimina';
    drop.onclick = () => {
      remove(note);
      listNotes();
    };
    row.append(open, drop);
    list.append(row);
  }
}
find('#notes').onclick = () => {
  listNotes();
  find('#saved').showModal();
};
find('#export').onclick = () => {
  const text = [...notes]
    .sort((x, y) => x.p - y.p || x.a - y.a)
    .map((note) => `Foglio ${note.p}\n${readable(note.t)}\n`)
    .join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  link.download = 'evidenziazioni-geoai.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
find('#index').onclick = () => find('#contents').showModal();
document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('.close')) dialog.close();
  });
});

function listContents() {
  for (const [depth, number, title] of data.outline) {
    const entry = document.createElement('button');
    entry.style.setProperty('--d', depth);
    if (depth < 2) entry.className = 'top';
    const name = document.createElement('span');
    name.textContent = title;
    const at = document.createElement('span');
    at.textContent = number;
    entry.append(name, at);
    entry.onclick = () => {
      find('#contents').close();
      go(number);
    };
    find('#entries').append(entry);
  }
}

let frame;
let saveTimer;
function track() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const at = place();
    find('#where').textContent = `${at.p} / ${data.pages.at(-1).n}`;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => save(PLACE, at), 300);
  });
}

async function start() {
  try {
    const response = await fetch('dati.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(response.status);
    data = await response.json();
  } catch {
    find('#loading').textContent = 'Non riesco a caricare la dispensa. Controlla la connessione e ricarica.';
    return;
  }
  const date = new Date(data.date + 'T12:00:00');
  find('#version').textContent =
    'Versione del ' + date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  build();
  listContents();
  reanchor();
  find('#count').textContent = notes.length;
  new Set(notes.filter((note) => !note.lost).map((note) => note.p)).forEach(paint);
  setZoom(zoom);
  const at = load(PLACE, null);
  if (at && (at.p > data.pages[0].n || at.f > 0)) go(at.p, at.f);
  track();
  window.addEventListener('scroll', track, { passive: true });
}
history.scrollRestoration = 'manual';
start();
