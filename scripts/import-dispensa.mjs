// Turns the compiled handout into page images plus word positions.
// Usage: npm run dispensa:import -- /path/to/main.pdf
// Needs poppler (pdftoppm, pdftotext, pdftohtml) and cwebp. The PDF itself is never copied here.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import fs from 'fs-extra';

const run = promisify(execFile);
const big = { maxBuffer: 256 * 1024 * 1024 };
const rootDir = fileURLToPath(new URL('../', import.meta.url));
const target = path.join(rootDir, 'dispensa');
const pdf = process.argv[2] && path.resolve(process.argv[2]);

if (!pdf || !(await fs.pathExists(pdf))) {
  console.error('Uso: npm run dispensa:import -- /percorso/di/main.pdf');
  process.exit(1);
}

const decode = (text) =>
  text
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();

const work = await fs.mkdtemp(path.join(os.tmpdir(), 'dispensa-'));
try {
  const [info, tsv, xml] = await Promise.all([
    run('pdfinfo', ['-isodates', pdf], big).then((r) => r.stdout),
    run('pdftotext', ['-tsv', pdf, '-'], big).then((r) => r.stdout),
    run('pdftohtml', ['-xml', '-i', '-stdout', pdf], big).then((r) => r.stdout),
  ]);
  const count = Number(info.match(/^Pages:\s+(\d+)/m)[1]);
  const date = info.match(/^CreationDate:\s+(\d{4}-\d{2}-\d{2})/m)?.[1] ?? '';

  // Word boxes, in ten-thousandths of the page.
  const pages = Array.from({ length: count }, (_, i) => ({ n: i + 1, words: [], links: [] }));
  const sizes = [];
  for (const row of tsv.split('\n').slice(1)) {
    const cell = row.split('\t');
    const page = Number(cell[1]) - 1;
    const box = cell.slice(6, 10).map(Number);
    if (cell[0] === '1') sizes[page] = [box[2], box[3]];
    if (cell[0] !== '5' || !cell[11]?.trim()) continue;
    const [w, h] = sizes[page];
    const scaled = [box[0] / w, box[1] / h, box[2] / w, box[3] / h];
    pages[page].words.push([...scaled.map((v) => Math.round(v * 1e4)), cell[11].trim()]);
  }

  // Whole-line links are the table of contents; links inside a sentence have no box of their own.
  for (const block of xml.matchAll(/<page number="(\d+)"[^>]*height="(\d+)" width="(\d+)">([\s\S]*?)<\/page>/g)) {
    const [, number, height, width, body] = block;
    for (const [, top, left, w, h, inner] of body.matchAll(
      /<text top="(\d+)" left="(\d+)" width="(\d+)" height="(\d+)"[^>]*>(.*?)<\/text>/g,
    )) {
      const link = inner.match(/^\s*<a href="[^"]*#(\d+)">(.*)<\/a>[\s.\d]*$/);
      if (!link || decode(link[2]).length < 5) continue;
      const box = [left / width, top / height, w / width, h / height].map((v) => Math.round(v * 1e4));
      pages[number - 1].links.push([...box, Number(link[1])]);
    }
  }

  const outline = [];
  let depth = -1;
  const tree = xml.slice(xml.indexOf('<outline>'));
  for (const [tag, page, title] of tree.matchAll(/<outline>|<\/outline>|<item page="(\d+)">(.*?)<\/item>/g)) {
    if (tag === '<outline>') depth += 1;
    else if (tag === '</outline>') depth -= 1;
    else outline.push([depth, Number(page), decode(title)]);
  }

  // Blank sheets only matter in print.
  const visible = pages.filter((page) => page.words.length);
  const sheets = path.join(work, 'fogli');
  await fs.ensureDir(sheets);
  const queue = [...visible];
  const worker = async () => {
    for (let page = queue.shift(); page; page = queue.shift()) {
      const base = path.join(work, String(page.n));
      await run('pdftoppm', ['-r', '220', '-f', page.n, '-l', page.n, '-singlefile', '-png', pdf, base].map(String));
      const out = path.join(sheets, `${page.n}.webp`);
      await run('cwebp', ['-quiet', '-near_lossless', '40', '-z', '6', `${base}.png`, '-o', out]);
      page.v = createHash('sha1').update(await fs.readFile(out)).digest('hex').slice(0, 8);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));

  const version = createHash('sha1').update(JSON.stringify(visible)).digest('hex').slice(0, 10);
  // Swap the images only once every sheet has been produced.
  await fs.remove(path.join(target, 'fogli'));
  await fs.copy(sheets, path.join(target, 'fogli'));
  await fs.writeFile(
    path.join(target, 'dati.json'),
    JSON.stringify({ version, date, size: sizes[0], outline, pages: visible }),
  );
  console.log(`✔️  ${visible.length} fogli importati, versione del ${date}`);
} finally {
  await fs.remove(work);
}
