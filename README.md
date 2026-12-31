# MyBlog

Static site generator that converts the markdown files in `files/` into a blog ready for GitHub Pages.  
The generator keeps the existing landing page (`index.html`) as the home page and publishes a blog
index plus per-language article pages under `blog/`.

## Prerequisites

- Node.js 18 or newer (Node 18+ provides the native `fetch` API used for translations).
- A `.env` or `env` file with `GOOGLE_API_KEY` pointing to a Gemini Flash API key.  
  Optional overrides:
  - `GEMINI_MODEL` (default `gemini-3.1-flash-lite`)
  - `GEMINI_API_VERSION` (default `v1` when the model starts with `gemini-2`, otherwise `v1beta`)
  - `GEMINI_SAFETY_THRESHOLD` (default `BLOCK_ONLY_HIGH`)
  - `GEMINI_SAFETY_CATEGORIES` (comma-separated; default `HARM_CATEGORY_DANGEROUS_CONTENT,HARM_CATEGORY_HARASSMENT,HARM_CATEGORY_HATE_SPEECH,HARM_CATEGORY_CIVIC_INTEGRITY`)

## Install

```bash
npm install
```

## Commands

- `npm run build` – generate the static site into `dist/`. The script copies `index.html`, assets and PDFs,
  creates the blog listing, and emits one page per article per available language.
- `npm run translate` – scan every Italian markdown file and create a matching `_en.md` file if it is missing.
  Translations are made via Gemini Flash and saved under `files/`.
- `npm run deploy` – run the build and publish the contents of `dist/` to the `gh-pages` branch using the
  `gh-pages` package.
- `npm run clean` – remove `dist/`.

## Automatic translation

During `npm run build` the generator checks Italian sources for a missing English counterpart:

- If `SKIP_TRANSLATION=true` is set in the environment, the build skips the API call and keeps only the
  languages already available on disk.  
- Otherwise it calls Gemini Flash once, persists the translated markdown as `*_en.md`, and uses it for the
  English blog section.

Translations are cached as regular files, so subsequent builds do not hit the API again unless the English
file is removed.

## Adding a new Markdown article

1. **Create the source file** under `files/<topic>/`. Keep the Italian version as the primary source (e.g. `files/AI Engineering/NomeArticolo.md`). Add or reuse folders to group posts by topic.
2. **Add the English version** by either writing `*_en.md` manually or running `npm run translate`. If you do not plan to translate immediately, set `SKIP_TRANSLATION=true` when building to avoid API calls.
3. **Register the post metadata** in `data/blog-posts.json`: choose a unique `slug`, set `category`/`categoryLabels`, pick an icon and read time (≈ word count ÷ 200), and point `markdownPaths.it`/`.en` to the files you just created.
4. **Store supporting assets** (SVG, PNG, etc.) inside `Assets/` and reference them relatively (e.g. `![Alt](../Assets/my-graphic.svg)`).
5. **Regenerate the site** with `npm run build` (or `npm run translate && npm run build`) and open `dist/blog/index.html` to verify the article card and detail page.

## Sezione Interventi (slide Slidev)

Le slide dei miei interventi vivono in `talks/<slug>/` (build Slidev già compilata) e sono elencate in
`/talks/index.html`, generata da `data/talks.json`.

Per aggiungere un nuovo intervento:

1. **Importa il deck** (serve `npm install` già fatto nella cartella del deck Slidev):
   ```bash
   npm run talk:import -- "/percorso/al/deck" nome-slug-dell-intervento
   ```
   Lo script ricompila il deck con base `/MyBlog/talks/<slug>/` e `routerMode: hash` (necessario su GitHub Pages,
   che non gestisce le URL "pulite" di Slidev) usando una copia temporanea dell'entry: il deck originale non viene toccato.
2. **Registra i metadati** aggiungendo una voce a `data/talks.json` (stesso `slug`, `date`, `titles`, `summaries`,
   `event`, `venue`, `type`, `slides`; testi in `it` e `en`). Con `"draft": true` la voce resta nascosta.
3. **Rigenera il sito** con `npm run build`: la build copia `talks/` in `dist/`, crea `talks/index.html` e
   aggiunge le URL a `sitemap.xml`. Una voce senza deck in `talks/<slug>/` viene saltata con un avviso.

Nota: le note del relatore e la vista presentatore (`#/presenter/1`) sono incluse nella build di Slidev e quindi
raggiungibili da chiunque. I quiz AULA live funzionano solo mentre la stanza è attiva.

## Sezione Dispensa (GeoAI)

`/dispensa/` mostra i fogli della dispensa compilata in LaTeX, da scorrere ed evidenziare. Non è nel menu né nella
sitemap: ci arriva solo chi ha il link. Il PDF non viene pubblicato, ma le immagini dei fogli e il loro testo sì.

Per caricare una nuova versione (servono `poppler` e `cwebp`):

```bash
npm run dispensa:import -- /percorso/di/main.pdf
npm run build
```

Le evidenziazioni stanno nel `localStorage` del lettore. Dopo un aggiornamento vengono ricercate nel nuovo testo.

## GitHub Pages

After running `npm run build` locally, the generated site lives in `dist/`.  
Run `npm run deploy` to push the folder to the `gh-pages` branch. Configure the GitHub Pages settings to
serve from that branch (root) to make the site public.
