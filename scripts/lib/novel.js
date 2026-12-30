import { createHash } from 'node:crypto';
import path from 'path';
import fs from 'fs-extra';
import { marked } from 'marked';
import { renderBrand, renderSectionLinks } from './templates.js';
import { ensureEnglishTranslation } from './translation.js';

// Only the public excerpt lives here: the full manuscript in files/Romanzo/ is never read.
const SOURCE = path.join('romanzo', 'estratto.md');
const ENGLISH = path.join('romanzo', 'estratto_en.md');
const HASH = /^<!-- sorgente: ([0-9a-f]{40}) -->\n?/;

const LITERARY_PROMPT = [
  'You are an experienced literary translator working from Italian into English.',
  'This is an excerpt from a mystery novel set in Lecce.',
  'Preserve the narrative voice, rhythm, irony and subtext. Write natural literary English.',
  'Use curly double quotes for dialogue instead of «».',
  'Keep every paragraph break, every "---" page break and the Markdown heading exactly where they are.',
  'Do not add commentary. Return only the translated Markdown.',
].join('\n');

const read = async (file) => (await fs.readFile(file, 'utf8')).replace(/\r\n/g, '\n').trim();
const hash = (text) => createHash('sha1').update(text).digest('hex');

export async function ensureNovelTranslation({ rootDir, force = false, logger = console }) {
  const source = path.join(rootDir, SOURCE);
  const english = path.join(rootDir, ENGLISH);
  const current = hash(await read(source));

  if (!force && (await fs.pathExists(english))) {
    const saved = (await read(english)).match(HASH)?.[1];
    if (saved && saved !== current) {
      logger.warn(
        `[romanzo] ${SOURCE} è cambiato dopo l'ultima traduzione. ` +
          'Rigenera con "npm run dev -- --retranslate" (sovrascrive le correzioni fatte a mano).',
      );
    }
    return;
  }

  const written = await ensureEnglishTranslation(source, {
    logger,
    force,
    systemPrompt: LITERARY_PROMPT,
  });
  if (written) {
    await fs.writeFile(written, `<!-- sorgente: ${current} -->\n${await read(written)}\n`, 'utf8');
  }
}

function parseExcerpt(markdown) {
  const text = markdown.replace(HASH, '').trim();
  const chapter = text.match(/^## (.+)$/m)?.[1] ?? '';
  const blocks = text
    .replace(/^## .+$/m, '')
    .trim()
    .split(/\n{2,}/)
    .map((block) =>
      block === '---'
        ? '<p class="break">* * *</p>'
        : `<p>${marked.parseInline(block)}</p>`,
    );
  return { chapter, blocks };
}

export async function buildNovel({ rootDir, distDir }) {
  const italian = parseExcerpt(await read(path.join(rootDir, SOURCE)));
  const englishPath = path.join(rootDir, ENGLISH);
  const english = (await fs.pathExists(englishPath))
    ? parseExcerpt(await read(englishPath))
    : null;

  const target = path.join(distDir, 'romanzo');
  await fs.copy(path.join(rootDir, 'romanzo'), target, {
    filter: (file) => !file.endsWith('.md'),
  });

  const data = JSON.stringify({ it: italian, en: english }).replace(/</g, '\\u003c');
  await fs.writeFile(path.join(target, 'testo.js'), `window.ROMANZO = ${data};\n`, 'utf8');

  // The Italian text is also written into the page, for search engines and readers without JS.
  const page = path.join(target, 'index.html');
  const slots = {
    testo: `<h2>${italian.chapter}</h2>${italian.blocks.join('')}`,
    marca: renderBrand('..', '../index.html'),
    sezioni: renderSectionLinks('..', 'romanzo'),
  };
  const html = await fs.readFile(page, 'utf8');
  await fs.writeFile(
    page,
    html.replace(/<!-- (testo|marca|sezioni) -->/g, (_, name) => slots[name]),
    'utf8',
  );
}
