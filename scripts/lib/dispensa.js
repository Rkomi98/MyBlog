import path from 'path';
import fs from 'fs-extra';
import { renderBrand, renderSectionLinks } from './templates.js';

// The sheets come from `npm run dispensa:import`; here they are only copied.
export async function buildHandout({ rootDir, distDir }) {
  const target = path.join(distDir, 'dispensa');
  await fs.copy(path.join(rootDir, 'dispensa'), target);
  const page = path.join(target, 'index.html');
  const slots = {
    marca: renderBrand('..', '../index.html'),
    sezioni: renderSectionLinks('..', 'dispensa', 'it'),
  };
  const html = await fs.readFile(page, 'utf8');
  await fs.writeFile(page, html.replace(/<!-- (marca|sezioni) -->/g, (_, name) => slots[name]), 'utf8');
}
