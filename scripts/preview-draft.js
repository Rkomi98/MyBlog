import { watchFile } from 'node:fs';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractSummary, extractTitle } from './lib/markdown.js';
import { loadBlogMetadata } from './lib/postMetadata.js';
import { renderBlogDetail } from './lib/templates.js';

async function previewDraft(slug) {
  const rootDir = fileURLToPath(new URL('../', import.meta.url));
  const { bySlug } = await loadBlogMetadata({ rootDir });
  const metadata = bySlug.get(slug);
  if (!metadata?.draft || !metadata.markdownPaths?.it) {
    throw new Error('Provide the slug of an Italian draft from data/blog-posts.json.');
  }

  const source = path.resolve(rootDir, metadata.markdownPaths.it);
  const previewDir = path.join(rootDir, 'tmp', 'anteprima', slug);
  const output = path.join(previewDir, 'index.html');
  await mkdir(previewDir, { recursive: true });

  async function renderPreview() {
    const markdown = await readFile(source, 'utf8');
    const { mtime: modifiedTime } = await stat(source);
    const post = {
      slug,
      meta: metadata,
      languages: {
        it: {
          markdown,
          title: metadata.titles?.it || extractTitle(markdown, slug),
          summary: extractSummary(markdown),
          modifiedTime,
        },
      },
    };
    const html = renderBlogDetail({
      post,
      language: 'it',
      relativeRoot: path.relative(previewDir, rootDir),
      preview: true,
    });
    const pending = path.join(previewDir, `index.${process.pid}.tmp`);
    await writeFile(pending, html, 'utf8');
    await rename(pending, output);
  }

  await renderPreview();
  let rendering = Promise.resolve();
  watchFile(source, { interval: 300 }, () => {
    rendering = rendering
      .then(renderPreview)
      .then(() => console.log('Draft preview updated.'))
      .catch((error) => console.error(`Could not update draft preview: ${error.message}`));
  });
  console.log(`Draft preview: ${output}`);
}

previewDraft(process.argv[2]).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
