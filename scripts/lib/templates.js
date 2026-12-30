import { readFileSync } from 'fs';
import path from 'path';
import { markdownToHtml } from './markdown.js';

function toPosix(input) {
  return input.split(path.sep).join('/');
}

export function joinUrl(base, ...parts) {
  const normalisedBase = base ? toPosix(base) : '.';
  return toPosix(path.posix.join(normalisedBase, ...parts.filter(Boolean)));
}

function formatDate(date) {
  if (!date) {
    return '';
  }
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toISOString().split('T')[0];
}

export function serializeForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function escapeHtml(value) {
  if (value == null) {
    return '';
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildTocTree(headings = []) {
  const filtered = headings.filter((heading) => heading.level >= 2 && heading.level <= 4);
  if (!filtered.length) {
    return [];
  }

  const root = { level: 1, children: [] };
  const stack = [root];

  for (const heading of filtered) {
    const node = { ...heading, children: [] };
    while (stack.length && stack[stack.length - 1].level >= heading.level) {
      stack.pop();
    }
    const parent = stack[stack.length - 1] ?? root;
    parent.children.push(node);
    stack.push(node);
  }

  assignTocNumbers(root.children, []);
  return root.children;
}

function assignTocNumbers(nodes, prefix) {
  nodes.forEach((node, index) => {
    const parts = [...prefix, index + 1];
    node.number = parts.join('.');
    if (node.children?.length) {
      assignTocNumbers(node.children, parts);
    }
  });
}

function renderTocList(nodes, isRoot = true, showNumbers = true) {
  if (!nodes?.length) {
    return '';
  }

  const listClass = isRoot ? 'post-toc__list' : 'post-toc__list post-toc__sublist';
  return `<ul class="${listClass}">
    ${nodes
      .map((node) => {
        const childHtml = renderTocList(node.children, false, showNumbers);
        const depth = Math.max(0, node.level - 2);
        return `<li class="post-toc__item" data-depth="${depth}">
          <a class="post-toc__link" href="#${node.id}">
            ${showNumbers ? `<span class="post-toc__number">${escapeHtml(node.number ?? '')}</span>` : ''}
            <span class="post-toc__text">${escapeHtml(node.text)}</span>
          </a>
          ${childHtml}
        </li>`;
      })
      .join('')}
  </ul>`;
}

const SOCIAL_LINKS = [
  { href: 'https://www.instagram.com/quasi.evidente/', it: 'Q.E.D. su Instagram', en: 'Q.E.D. on Instagram' },
  { href: 'https://www.linkedin.com/in/mirko-calcaterra-30029519b/', it: 'LinkedIn', en: 'LinkedIn' },
  { href: 'https://github.com/Rkomi98', it: 'GitHub', en: 'GitHub' },
  { href: 'https://www.youtube.com/@mirkocalcaterra983', it: 'YouTube', en: 'YouTube' },
];

export function renderSiteFooter({ currentYear, language = null }) {
  const links = SOCIAL_LINKS.map((link) => {
    const label = language ? link[language] : link.it;
    const i18nAttrs = language ? '' : ` data-it="${link.it}" data-en="${link.en}"`;
    return `<a href="${link.href}" target="_blank" rel="noopener noreferrer"${i18nAttrs}>${label}</a>`;
  }).join('\n        ');
  return `<footer>
    <div class="footer-inner">
      <span>© ${currentYear} Mirko Calcaterra</span>
      <nav class="footer-links" aria-label="Social">
        ${links}
      </nav>
    </div>
  </footer>`;
}

export function renderSectionLinks(relativeRoot, current, language = null) {
  const home = joinUrl(relativeRoot, 'index.html');
  const links = [
    { key: 'blog', href: joinUrl(relativeRoot, 'blog', 'index.html'), it: 'Blog', en: 'Blog' },
    { key: 'talks', href: joinUrl(relativeRoot, 'talks', 'index.html'), it: 'Interventi', en: 'Talks' },
    { key: 'romanzo', href: joinUrl(relativeRoot, 'romanzo', 'index.html'), it: 'Il romanzo', en: 'The novel' },
    { key: 'about', href: `${home}#chi-sono`, it: 'Chi sono?', en: 'Who am I?' },
    { key: 'contact', href: `${home}#contatti`, it: 'Scrivimi!', en: 'Get in touch!' },
  ];
  // With a fixed page language the label is final; otherwise the page script swaps it.
  const items = links.map((link) => {
    const active = link.key === current ? ' aria-current="page"' : '';
    const i18n = language ? '' : ` data-it="${link.it}" data-en="${link.en}"`;
    return `<a href="${link.href}"${active}${i18n}>${link[language ?? 'it']}</a>`;
  });
  return `<nav id="section-links" class="site-nav" aria-label="${language === 'en' ? 'Sections' : 'Sezioni'}">
        ${items.join('\n        ')}
      </nav>`;
}

export const INDEX_PAGE_CSS = `
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      position: relative;
      font-family: 'Charter', 'Source Serif 4', Georgia, serif;
      color: var(--text-primary);
      transition: background 0.3s ease, color 0.3s ease;
      --shadow-lg: 0 24px 45px -32px rgba(2, 6, 23, 0.85);
    }
    body > * {
      position: relative;
      z-index: 1;
    }
    body[data-theme="light"] {
      --bg-card-strong: #fff;
      --shadow-lg: 0 24px 45px -30px rgba(15, 23, 42, 0.14);
    }
    .site-header__inner,
    .header-controls,
    .lang-btn,
    .theme-toggle,
    .filters,
    .filter label,
    .filter select,
    .post-item__meta,
    footer {
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .hero h1,
    .post-item__title {
      font-family: 'JetBrains Mono', 'Fira Code', monospace;
    }
    a {
      color: inherit;
      text-decoration: none;
    }
    header.site-header {
      position: sticky;
      top: 0;
      z-index: 10;
      backdrop-filter: blur(14px);
      background: rgba(15, 23, 42, 0.85);
      border-bottom: 1px solid var(--border);
      transition: background 0.3s ease;
    }
    body[data-theme="light"] header.site-header {
      background: rgba(248, 250, 252, 0.9);
    }
    .site-header__inner {
      max-width: 1100px;
      margin: 0 auto;
      padding: 0.75rem 2rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
    }
    .header-controls {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .lang-btn {
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--text-primary);
      min-width: 40px;
      height: 40px;
      padding: 0 0.75rem;
      font-size: 0.85rem;
      letter-spacing: 0.04em;
      border-radius: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s ease, color 0.2s ease, border 0.2s ease, transform 0.2s ease;
    }
    .lang-btn:hover {
      color: var(--accent-strong);
      border-color: var(--accent);
    }
    .theme-toggle {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--text-secondary);
      cursor: pointer;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: color 0.2s ease, border-color 0.2s ease;
    }
    .theme-toggle:hover {
      color: var(--accent-strong);
      border-color: var(--accent);
    }
    .theme-toggle svg {
      width: 18px;
      height: 18px;
    }
    .theme-toggle .icon-moon,
    body[data-theme="dark"] .theme-toggle .icon-sun {
      display: block;
    }
    .theme-toggle .icon-sun,
    body[data-theme="dark"] .theme-toggle .icon-moon {
      display: none;
    }
    ::selection {
      background: rgba(16, 185, 129, 0.32);
      color: var(--text-primary);
    }
    :focus-visible {
      outline: 2px solid var(--accent-strong);
      outline-offset: 3px;
      border-radius: 4px;
    }
    main.page {
      max-width: 46rem;
      margin: 0 auto;
      padding: clamp(2rem, 6vw, 4rem) clamp(1.25rem, 4vw, 2rem) 4rem;
    }
    .hero {
      margin-bottom: 2rem;
    }
    .hero h1 {
      font-size: clamp(1.9rem, 1.3rem + 2.6vw, 2.8rem);
      line-height: 1.15;
      margin: 0 0 0.85rem;
      letter-spacing: -0.03em;
    }
    .hero p {
      margin: 0;
      color: var(--text-secondary);
      font-size: 1.1rem;
      line-height: 1.6;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding-bottom: 1.25rem;
      border-bottom: 1px solid var(--border);
    }
    .filter {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      flex: 1 1 9rem;
    }
    .filter label {
      font-size: 0.78rem;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--text-muted);
    }
    .filter select {
      appearance: none;
      -webkit-appearance: none;
      width: 100%;
      min-height: 44px;
      background: var(--bg-card) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 0.85rem center;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 0.55rem 2.25rem 0.55rem 0.85rem;
      color: var(--text-primary);
      font: inherit;
      font-size: 0.95rem;
      transition: border-color 0.2s ease;
    }
    .filter select:hover,
    .filter select:focus {
      border-color: var(--accent);
    }
    .post-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .post-item {
      position: relative;
      padding: 1.6rem 0;
      border-bottom: 1px solid var(--border);
    }
    .post-item__title {
      margin: 0 0 0.5rem;
      font-size: clamp(1.15rem, 1rem + 0.6vw, 1.35rem);
      line-height: 1.3;
      letter-spacing: -0.01em;
      text-wrap: balance;
    }
    .post-item__title a {
      color: var(--text-primary);
      transition: color 0.15s ease;
    }
    .post-item__title a::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .post-item:hover .post-item__title a {
      color: var(--accent-strong);
    }
    .post-item__summary {
      margin: 0 0 0.75rem;
      color: var(--text-secondary);
      font-size: 1.02rem;
      line-height: 1.6;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .post-item__meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.2rem 0.75rem;
      margin: 0;
      color: var(--text-muted);
      font-size: 0.85rem;
    }
    .post-item__meta span + span::before {
      content: '·';
      margin-right: 0.5rem;
    }
    .post-item__category {
      color: var(--accent);
      font-weight: 500;
    }
    .post-item__meta .post-item__category::before {
      content: none;
    }
    .no-results {
      margin: 3rem 0;
      color: var(--text-muted);
      font-size: 1rem;
      display: none;
    }
    footer {
      margin-top: 2rem;
      padding: 2rem 1.25rem;
      color: var(--text-muted);
      font-size: 0.88rem;
      border-top: 1px solid var(--border);
    }
    .footer-inner {
      max-width: 46rem;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem 1.5rem;
      justify-content: space-between;
      align-items: center;
    }
    .footer-links {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1.25rem;
    }
    .footer-links a {
      padding: 0.35rem 0;
      color: var(--text-secondary);
    }
    .footer-links a:hover {
      color: var(--accent-strong);
    }
    @media (max-width: 768px) {
      .site-header__inner {
        padding: 0.6rem 1rem;
      }
    }
    .site-nav {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      margin-left: auto;
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .site-nav a {
      padding: 0.45rem 0.8rem;
      border-radius: 10px;
      font-size: 0.92rem;
      font-weight: 500;
      color: var(--text-secondary);
      transition: color 0.2s ease, background 0.2s ease;
    }
    .site-nav a:hover,
    .site-nav a[aria-current="page"] {
      color: var(--accent-strong);
    }
    .site-nav a[aria-current="page"] {
      background: rgba(16, 185, 129, 0.1);
    }
    .talk-item__links {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1.25rem;
      margin: 0.9rem 0 0;
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 0.9rem;
      font-weight: 600;
      position: relative;
      z-index: 2;
    }
    .talk-item__links a {
      color: var(--accent-strong);
    }
    .talk-item__links a:hover {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
`;

export const RADAR_THEME_CSS = `
    body[data-theme] {
        background: var(--bg-primary);
        --radar: #10B981;
        --code-block-bg: #121820;
    }
    body[data-theme=dark] {
        --bg-primary: #121820;
        --bg-secondary: #19232e;
        --bg-card: #19232e;
        --bg-card-strong: #19232e;
        --border: #334155;
        --surface: #334155;
        --text-primary: #edf1f5;
        --text-secondary: #cbd5e1;
        --text-muted: #a4b2c4;
        --accent: var(--radar);
        --accent-strong: var(--radar);
    }
    body[data-theme=light] {
        --bg-primary: #f8fafb;
        --bg-secondary: #fff;
        --bg-card: #fff;
        --surface: #f1f5f9;
        --text-primary: #121820;
        --text-secondary: #334155;
        --text-muted: #566579;
        --border: #d6dee6;
        --accent: #047857;
        --accent-strong: #046649;
    }
    body[data-theme] header.site-header {
        background: color-mix(in srgb,var(--bg-primary) 92%,transparent);
    }
    .contours {
        position: fixed;
        inset: 0;
        pointer-events: none;
        overflow: hidden;
        z-index: 0;
        mask-image: linear-gradient(to right,#000,transparent 35%,transparent 67%,#000);
    }
    .contours svg {
        position: absolute;
        height: 106vh;
        width: 106vh;
        top: -25vh;
        left: -51vh;
        stroke: #607b92;
        fill: none;
    }
    .contours svg+svg {
        left: auto;
        right: -53vh;
        top: 3vh;
        transform: rotate(155deg);
    }
    .contours .trace {
        stroke: var(--radar);
        stroke-width: 2.4;
        stroke-dasharray: 3 97;
        animation: travel 22s linear infinite;
    }
    @keyframes travel {
        to {
            stroke-dashoffset: -100;
        }
    }
    @media(prefers-reduced-motion:reduce) {
        .contours .trace {
            animation: none;
            display: none;
        }
    }
    @media(max-width:760px) {
        .site-header__inner,.header-controls,.site-header__left {
            gap: 6px;
        }
        .site-nav a {
            padding: .45rem .4rem;
        }
        .site-nav {
            margin: auto;
        }
        .contours {
            position: absolute;
            height: 490px;
            mask-image: linear-gradient(#000 0%,transparent 98%);
        }
        .contours svg:first-child {
            display: none;
        }
        .contours svg+svg {
            width: 630px;
            height: 630px;
            right: -370px;
            top: -160px;
            opacity: .95;
            mask-image: linear-gradient(90deg,transparent 45%,black 77%);
        }
        .post-hero__title {
            font-size: clamp(1.54rem,7.6vw,2.1rem);
        }
    }
    @media(max-width:389px) {
        .site-header__inner {
            padding-inline: 8px;
        }
        .site-header__inner, .site-nav {
            gap: 2px;
        }
        .site-nav a {
            font-size: .82rem;
            padding-inline: 3px;
        }
        .header-controls {
            gap: 3px;
        }
        .lang-btn {
            padding-inline: 8px;
        }
    }
    body[data-theme=light] .contours svg {
        stroke: #334155;
    }
    body[data-theme=light] .contours {
        opacity: .59;
    }
    body[data-theme] .reading-progress__bar {
        background: var(--radar);
    }
    body[data-theme] .post-body blockquote {
        border-left-color: var(--radar);
        background: rgba(51,65,85,.09);
    }
    body[data-theme=dark] .post-body blockquote {
        background: #33415552;
    }
    body[data-theme] .post-body a {
        text-decoration-color: var(--radar);
    }
`;

export function logoMarkPath(relativeRoot) {
  return joinUrl(relativeRoot, 'Assets', 'geoai-favicon.svg');
}

// Inlined rather than linked, so its colours can follow the page theme.
// index.html is static and carries its own copy, without the role line (the hero already states it).
const LOGO_SVG = readFileSync(new URL('./geoai-logo.html', import.meta.url), 'utf8').trim();

export function renderBrand(relativeRoot, homeLink, lang = 'it') {
  const logo = lang === 'en'
    ? LOGO_SVG.replace(/data-en="([^"]*)">[^<]*</g, 'data-en="$1">$1<')
    : LOGO_SVG;
  return `<a class="geoai" href="${homeLink}">
${logo}
      </a>`;
}

export const CONTOURS_SCRIPT = `
    (function () {
      const host = document.querySelector('.contours');
      function drawContours() {
        for (let side = 0; side < 2; side++) {
          let paths = '';
          for (let i = 0; i < 34; i++) {
            const r = 43 + i * 13;
            let d = '';
            for (let j = 0; j < 320; j++) {
              const t = j * Math.PI / 160;
              const a = t + .16 * Math.sin(2*t + r/87);
              const radius = r * (1 + .14*Math.cos(3*t + side) + .065*Math.cos(5*t + r/160) + .035*Math.sin(7*t));
              const x = 500 + radius * Math.cos(a) + 60 * Math.sin(r/120);
              const y = 500 + radius * Math.sin(a) * .85;
              d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
            }
            const major = i % 5 === 0;
            paths += '<path d="' + d + 'Z" opacity="' + (major ? .34 : .17) + '" stroke-width=".9"/>';
            if (major) {
              paths += '<path class="trace" pathLength="100" d="' + d + 'Z" opacity=".8" style="animation-delay:-' + (i*1.72 + side*7) + 's"/>';
            }
          }
          host.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 1000 1000">' + paths + '</svg>');
        }
      }
      drawContours();
    })();`;

export function renderBlogIndex({ posts, relativeRoot }) {
  const logoPath = logoMarkPath(relativeRoot);
  const visiblePosts = posts.filter((post) => !post.meta?.hiddenFromIndex);
  const postsPayload = visiblePosts.map((post) => {
    const languages = {};
    for (const [lang, langData] of Object.entries(post.languages)) {
      languages[lang] = {
        title: langData.title,
        summary: langData.summary,
        link: joinUrl('.', lang, post.slug, 'index.html'),
      };
    }

    const publishedAt = post.meta?.publishedAt ?? post.updatedAt;
    return {
      slug: post.slug,
      category: post.meta?.category ?? 'General',
      categoryLabels: post.meta?.categoryLabels ?? { it: 'Generale', en: 'General' },
      readTime: post.meta?.readTime ?? 1,
      readTimes: post.meta?.readTimes ?? {},
      publishedAt: publishedAt.toISOString(),
      timestamp: publishedAt.getTime(),
      languages,
    };
  });

  const serializedPosts = serializeForScript(postsPayload);
  const themeLabel = 'Cambia tema';
  const homeLink = joinUrl(relativeRoot, 'index.html');
  const currentYear = new Date().getFullYear();
  const baseUrl = 'https://rkomi98.github.io/MyBlog';
  const canonicalUrl = `${baseUrl}/blog/index.html`;

  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="${joinUrl(relativeRoot, 'Assets', 'geoai.css')}">
  <link rel="icon" type="image/svg+xml" href="${logoPath}">
  <title>Blog | Mirko Calcaterra</title>
  <meta name="description" content="Blog tecnico di Mirko Calcaterra: approfondimenti su AI, Data Engineering, Geoinformatica e sviluppo software.">
  <meta name="keywords" content="Mirko Calcaterra, Blog, AI, Data Engineering, Geoinformatica, GeoAI, FRIA, AI Act, Python, Deep Learning">
  <link rel="canonical" href="${canonicalUrl}">

  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-9EVQ8G9W48"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());

    gtag('config', 'G-9EVQ8G9W48');
  </script>
  
  <!-- Open Graph -->
  <meta property="og:type" content="blog">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:title" content="Blog | Mirko Calcaterra">
  <meta property="og:description" content="Approfondimenti e tutorial su AI, Geoinformatica e tecnologia.">
  <meta property="og:image" content="${baseUrl}/Assets/social-card.png">
  
  <!-- Twitter -->
  <meta property="twitter:card" content="summary">
  <meta property="twitter:title" content="Blog | Mirko Calcaterra">
  <meta property="twitter:description" content="Approfondimenti e tutorial su AI, Geoinformatica e tecnologia.">
  <meta property="twitter:image" content="${baseUrl}/Assets/social-card.png">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Blog",
    "name": "Mirko Calcaterra Blog",
    "url": "${canonicalUrl}",
    "description": "Blog tecnico su AI e Geoinformatica",
    "publisher": {
      "@type": "Person",
      "name": "Mirko Calcaterra"
    }
  }
  </script>

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
  <style>${INDEX_PAGE_CSS}${RADAR_THEME_CSS}</style>
  <link rel="stylesheet" href="${joinUrl(relativeRoot, 'Assets', 'mobile-menu.css')}">
  <script defer src="${joinUrl(relativeRoot, 'Assets', 'mobile-menu.js')}"></script>
</head>
<body data-theme="dark">
  <div class="contours" aria-hidden="true"></div>
  <header class="site-header">
    <div class="site-header__inner">
      ${renderBrand(relativeRoot, homeLink)}
      ${renderSectionLinks(relativeRoot, 'blog')}
      <div class="header-controls">
        <button class="lang-btn" type="button">EN</button>
        <button class="theme-toggle" type="button" aria-label="${themeLabel}" title="${themeLabel}">
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </button>
      </div>
    </div>
  </header>
  <main class="page">
    <section class="hero">
      <h1 data-it="Il mio blog tecnico" data-en="My technical blog">Il mio blog tecnico</h1>
      <p data-it="Approfondimenti, casi studio e sperimentazioni su AI, Data Engineering e sviluppo software."
         data-en="Deep dives, case studies, and experiments on AI, Data Engineering, and modern software development.">
         Approfondimenti, casi studio e sperimentazioni su AI, Data Engineering e sviluppo software.
      </p>
    </section>
    <section class="filters" aria-label="Blog controls">
      <div class="filter">
        <label for="category-filter" data-it="Categoria" data-en="Category">Categoria</label>
        <select id="category-filter">
          <option value="all" data-it="Tutte" data-en="All">Tutte</option>
        </select>
      </div>
      <div class="filter">
        <label for="sort-order" data-it="Ordine" data-en="Order">Ordine</label>
        <select id="sort-order">
          <option value="desc" data-it="Più recenti" data-en="Newest first">Più recenti</option>
          <option value="asc" data-it="Meno recenti" data-en="Oldest first">Meno recenti</option>
        </select>
      </div>
    </section>
    <section aria-live="polite">
      <ol id="posts-grid" class="post-list"></ol>
      <p id="no-results" class="no-results" data-it="Nessun articolo trovato." data-en="No articles found.">Nessun articolo trovato.</p>
    </section>
  </main>
  ${renderSiteFooter({ currentYear })}
  <script>
${CONTOURS_SCRIPT}
    const POSTS_DATA = ${serializedPosts};
    (function() {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const storedTheme = (localStorage.getItem('blogTheme') || '').toLowerCase();
      const storedLang = (localStorage.getItem('blogLang') || '').toLowerCase();
      const browserLang = ((navigator.language || 'it').slice(0, 2)).toLowerCase();
      const state = {
        lang: storedLang === 'en' || storedLang === 'it' ? storedLang : (browserLang === 'it' ? 'it' : 'en'),
        theme: storedTheme === 'light' ? 'light' : (storedTheme === 'dark' ? 'dark' : (prefersDark ? 'dark' : 'light')),
        category: 'all',
        sort: 'desc'
      };
      const elements = {
        body: document.body,
        langBtn: document.querySelector('.lang-btn'),
        themeToggle: document.querySelector('.theme-toggle'),
        categorySelect: document.getElementById('category-filter'),
        sortSelect: document.getElementById('sort-order'),
        postsGrid: document.getElementById('posts-grid'),
        noResults: document.getElementById('no-results')
      };
      const categoryEntries = Array.from(
        POSTS_DATA.reduce((acc, post) => {
          if (!acc.has(post.category)) {
            acc.set(post.category, post.categoryLabels || {});
          }
          return acc;
        }, new Map())
      );
      function formatDate(isoString) {
        const date = new Date(isoString);
        if (Number.isNaN(date.valueOf())) {
          return '';
        }
        const formatter = state.lang === 'it'
          ? new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
          : new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
        return formatter.format(date);
      }
      function applyTheme(theme) {
        state.theme = theme === 'dark' ? 'dark' : 'light';
        elements.body.setAttribute('data-theme', state.theme);
        if (elements.themeToggle) {
          elements.themeToggle.classList.toggle('active', state.theme === 'dark');
        }
        localStorage.setItem('blogTheme', state.theme);
      }
      function updateTexts() {
        document.querySelectorAll('[data-it][data-en]').forEach((node) => {
          const value = node.getAttribute(state.lang === 'it' ? 'data-it' : 'data-en');
          if (value !== null) {
            node.textContent = value;
          }
        });
        if (elements.langBtn) {
          elements.langBtn.textContent = state.lang === 'it' ? 'EN' : 'IT';
          elements.langBtn.setAttribute('aria-label', state.lang === 'it' ? 'Read in English' : 'Leggi in italiano');
        }
        if (elements.themeToggle) {
          const themeLabel = state.lang === 'it' ? 'Cambia tema' : 'Toggle theme';
          elements.themeToggle.setAttribute('aria-label', themeLabel);
          elements.themeToggle.setAttribute('title', themeLabel);
        }
      }
      function populateCategoryOptions() {
        if (!elements.categorySelect) {
          return;
        }
        const currentValue = state.category;
        elements.categorySelect.innerHTML = '';
        const allOption = document.createElement('option');
        allOption.value = 'all';
        allOption.setAttribute('data-it', 'Tutte');
        allOption.setAttribute('data-en', 'All');
        elements.categorySelect.appendChild(allOption);
        categoryEntries.forEach(([value, labels]) => {
          const option = document.createElement('option');
          option.value = value;
          option.setAttribute('data-it', labels.it || value);
          option.setAttribute('data-en', labels.en || value);
          elements.categorySelect.appendChild(option);
        });
        const availableValues = new Set(['all', ...categoryEntries.map(([value]) => value)]);
        if (availableValues.has(currentValue)) {
          elements.categorySelect.value = currentValue;
        } else {
          elements.categorySelect.value = 'all';
          state.category = 'all';
        }
      }
      function renderPosts() {
        if (!elements.postsGrid) {
          return;
        }
        const posts = POSTS_DATA.filter((post) => state.category === 'all' || post.category === state.category)
          .sort((a, b) => {
            if (state.sort === 'asc') {
              return a.timestamp - b.timestamp;
            }
            return b.timestamp - a.timestamp;
          });
        elements.postsGrid.innerHTML = '';
        if (!posts.length) {
          if (elements.noResults) {
            elements.noResults.style.display = 'block';
          }
          return;
        }
        if (elements.noResults) {
          elements.noResults.style.display = 'none';
        }
        const fragment = document.createDocumentFragment();
        const pick = (post, key) =>
          (post.languages[state.lang] && post.languages[state.lang][key]) ||
          (post.languages.it && post.languages.it[key]) ||
          (post.languages.en && post.languages.en[key]) ||
          '';
        posts.forEach((post) => {
          const item = document.createElement('li');
          item.className = 'post-item';
          item.setAttribute('data-category', post.category);
          const titleEl = document.createElement('h2');
          titleEl.className = 'post-item__title';
          const linkEl = document.createElement('a');
          linkEl.href = pick(post, 'link') || '#';
          linkEl.textContent = pick(post, 'title');
          titleEl.appendChild(linkEl);
          item.appendChild(titleEl);
          const summary = pick(post, 'summary');
          if (summary) {
            const summaryEl = document.createElement('p');
            summaryEl.className = 'post-item__summary';
            summaryEl.textContent = summary;
            item.appendChild(summaryEl);
          }
          const meta = document.createElement('p');
          meta.className = 'post-item__meta';
          const dateEl = document.createElement('time');
          dateEl.dateTime = post.publishedAt.slice(0, 10);
          dateEl.textContent = formatDate(post.publishedAt);
          const dateWrap = document.createElement('span');
          dateWrap.appendChild(dateEl);
          const readTime = (post.readTimes && post.readTimes[state.lang]) || post.readTime;
          const readEl = document.createElement('span');
          readEl.textContent = readTime + ' min';
          const categoryEl = document.createElement('span');
          categoryEl.className = 'post-item__category';
          categoryEl.textContent = (post.categoryLabels && post.categoryLabels[state.lang]) || post.category;
          meta.append(dateWrap, readEl, categoryEl);
          item.appendChild(meta);
          fragment.appendChild(item);
        });
        elements.postsGrid.appendChild(fragment);
      }
      function applyLanguage(lang) {
        state.lang = lang === 'en' ? 'en' : 'it';
        document.documentElement.setAttribute('lang', state.lang);
        localStorage.setItem('blogLang', state.lang);
        updateTexts();
        renderPosts();
      }
      function init() {
        document.documentElement.setAttribute('lang', state.lang);
        populateCategoryOptions();
        updateTexts();
        applyTheme(state.theme);
        if (elements.categorySelect) {
          elements.categorySelect.addEventListener('change', (event) => {
            state.category = event.target.value;
            renderPosts();
          });
        }
        if (elements.sortSelect) {
          elements.sortSelect.value = state.sort;
          elements.sortSelect.addEventListener('change', (event) => {
            state.sort = event.target.value === 'asc' ? 'asc' : 'desc';
            renderPosts();
          });
        }
        if (elements.langBtn) {
          elements.langBtn.addEventListener('click', () => {
            applyLanguage(state.lang === 'it' ? 'en' : 'it');
          });
        }
        if (elements.themeToggle) {
          elements.themeToggle.addEventListener('click', () => {
            applyTheme(state.theme === 'dark' ? 'light' : 'dark');
          });
        }
        renderPosts();
      }
      init();
    })();
  </script>
</body>
</html>`;
}

export function renderArticleContent(markdown, relativeRoot) {
  const { html, headings } = markdownToHtml(markdown, { relativeRoot });
  const contentHtml = html.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>/i, '').trim();
  return { contentHtml: contentHtml || html, headings };
}

function renderRecapMap(groups, list, language) {
  const it = language === 'it';
  const label = it ? 'Mappa delle aziende' : 'Company map';
  const help = it ? 'Globo 3D. Trascina in orizzontale o usa i pulsanti delle aree.' :
    '3D globe. Drag horizontally or use the region buttons.';
  return `<aside id="atlas" aria-label="${label}">
          <div class="panel">
            <div class="areas">${groups.map(group =>
              `<button type="button" data-region="${group.id}">${escapeHtml(group.text)}</button>`
            ).join('')}</div>
            <canvas width="900" height="786" aria-label="${help}"></canvas>
            <nav class="post-toc__content" aria-label="${it ? 'Indice per area' : 'Contents by region'}">
              ${list}
            </nav>
          </div>
          <button type="button" class="toggle" hidden>${it ? 'Mappa' : 'Map'}</button>
        </aside>`;
}

export function renderBlogDetail({
  post,
  language,
  relativeRoot,
  preview = false,
  articleContent,
}) {
  const langData = post.languages[language];
  if (!langData) {
    throw new Error(`Language ${language} is not available for ${post.slug}`);
  }

  const otherLang = language === 'it' ? 'en' : 'it';
  const otherLangData = post.languages[otherLang];
  const blogHome = joinUrl(relativeRoot, 'blog', 'index.html');
  const homeLink = joinUrl(relativeRoot, 'index.html');

  const otherLangLink = otherLangData
    ? joinUrl(relativeRoot, 'blog', otherLang, post.slug, 'index.html')
    : null;

  const { contentHtml, headings } = articleContent ?? renderArticleContent(langData.markdown, relativeRoot);

  const publishedRaw = post.meta?.publishedAt ?? langData.modifiedTime ?? post.updatedAt;
  const publishedAt = new Date(publishedRaw);
  const formattedDate = Number.isNaN(publishedAt.valueOf())
    ? ''
    : publishedAt.toLocaleDateString(language === 'it' ? 'it-IT' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

  const readTime =
    post.meta?.readTimes?.[language] ??
    post.meta?.readTime ??
    Math.max(1, Math.round(langData.markdown.split(/\s+/).length / 200));
  const categoryLabel =
    post.meta?.categoryLabels?.[language] ??
    post.meta?.category ??
    (language === 'it' ? 'Generale' : 'General');

  const tocTree = buildTocTree(headings);
  const showTocNumbers = post.meta?.showTocNumbers !== false;
  const tocListHtml = renderTocList(tocTree, true, showTocNumbers);
  const tocLabels =
    language === 'it'
      ? { title: 'Indice', open: 'Mostra indice', close: 'Nascondi indice' }
      : { title: 'Table of contents', open: 'Show table of contents', close: 'Hide table of contents' };
  const regions = tocTree.filter(node => node.children.length);
  const useMap = post.slug === 'il-2026-recap-ai' && regions.length === 3;
  const tocHtml = useMap ? renderRecapMap(regions, tocListHtml, language) : tocListHtml
    ? `<aside class="post-toc" data-collapsed="false">
        <div class="post-toc__header">
          <div class="post-toc__title" data-it="Indice" data-en="Table of contents">${tocLabels.title}</div>
          <button class="post-toc__toggle" type="button" aria-expanded="true" aria-label="${tocLabels.close}">
            <span class="post-toc__toggle-text">${tocLabels.title}</span>
            <svg class="post-toc__toggle-icon" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
          </button>
        </div>
        <div class="post-toc__content">
          ${tocListHtml}
        </div>
      </aside>`
    : '';
  const layoutClass = tocHtml ? 'post-layout' : 'post-layout post-layout--single';
  const pageTitle = escapeHtml(langData.title);
  const formattedCategory = escapeHtml(categoryLabel);
  const formattedDateHtml = escapeHtml(formattedDate);
  const themeLabel = language === 'it' ? 'Cambia tema' : 'Toggle theme';
  const currentYear = new Date().getFullYear();
  const logoPath = logoMarkPath(relativeRoot);
  const authorAvatarPath = joinUrl(relativeRoot, 'Assets', 'profile.webp');
  
  const baseUrl = 'https://rkomi98.github.io/MyBlog';
  // Construct the absolute URL for the current page
  // We assume the structure: blog/{lang}/{slug}/index.html
  const pageUrl = `${baseUrl}/blog/${language}/${post.slug}/`;
  const summary = langData.summary || `Articolo su ${formattedCategory} di Mirko Calcaterra.`;
  const imageUrl = post.meta?.image ? (post.meta.image.startsWith('http') ? post.meta.image : `${baseUrl}/${post.meta.image}`) : `${baseUrl}/Assets/social-card.png`;
  const keywords = post.meta?.keywords ? post.meta.keywords : '';
  const pageScripts = (post.meta?.pageScripts ?? [])
    .map((scriptPath) => joinUrl(relativeRoot, scriptPath.replace(/^[/]+/, '')))
    .map((scriptPath) => `<script defer src="${escapeHtml(scriptPath)}"></script>`)
    .join('\n  ');
  const pageScriptTags = pageScripts ? `\n  ${pageScripts}` : '';

  return `<!DOCTYPE html>
<html lang="${language}" ${language === 'en' ? '' : 'translate="no"'}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="${joinUrl(relativeRoot, 'Assets', 'geoai.css')}">
  <link rel="icon" type="image/svg+xml" href="${logoPath}">
  <title>${pageTitle} | Mirko Calcaterra</title>
  <meta name="description" content="${escapeHtml(summary)}">
  <meta name="keywords" content="${escapeHtml(keywords)}">
  <meta name="author" content="Mirko Calcaterra">
  <link rel="canonical" href="\${pageUrl}">

  ${preview ? '<meta name="robots" content="noindex">' : `<!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-9EVQ8G9W48"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());

    gtag('config', 'G-9EVQ8G9W48');
  </script>`}

  <!-- Open Graph -->
  <meta property="og:type" content="article">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:title" content="${pageTitle}">
  <meta property="og:description" content="${escapeHtml(summary)}">
  <meta property="og:image" content="${imageUrl}">
  <meta property="article:published_time" content="${publishedAt.toISOString()}">
  <meta property="article:author" content="Mirko Calcaterra">
  <meta property="article:section" content="${formattedCategory}">

  <!-- Twitter -->
  <meta property="twitter:card" content="summary_large_image">
  <meta property="twitter:title" content="${pageTitle}">
  <meta property="twitter:description" content="${escapeHtml(summary)}">
  <meta property="twitter:image" content="${imageUrl}">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": "${pageTitle}",
    "image": "${imageUrl}",
    "datePublished": "${publishedAt.toISOString()}",
    "dateModified": "${(langData.modifiedTime || publishedAt).toISOString()}",
    "author": {
      "@type": "Person",
      "name": "Mirko Calcaterra",
      "url": "${baseUrl}/"
    },
    "publisher": {
      "@type": "Person",
      "name": "Mirko Calcaterra"
    },
    "description": "${escapeHtml(summary)}"
  }
  </script>${pageScriptTags}

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
  <style>
    * {
      box-sizing: border-box;
    }
    html {
      scroll-behavior: smooth;
    }
    body {
      margin: 0;
      position: relative;
      font-family: 'Charter', 'Source Serif 4', Georgia, serif;
      color: var(--text-primary);
      transition: background 0.3s ease, color 0.3s ease;
      --shadow-lg: 0 28px 60px -36px rgba(2, 6, 23, 0.9);
      --code-inline-bg: rgba(30, 41, 59, 0.88);
      --code-border: rgba(148, 163, 184, 0.2);
      --code-shadow: 0 12px 32px rgba(2, 6, 23, 0.45);
      --code-text: #cbd5e1;
    }
    body > * {
      position: relative;
      z-index: 1;
    }
    body[data-theme="light"] {
      --bg-card-strong: #fff;
      --shadow-lg: 0 28px 50px -38px rgba(15, 23, 42, 0.16);
      --code-inline-bg: rgba(226, 232, 240, 0.9);
      --code-border: rgba(148, 163, 184, 0.24);
      --code-shadow: 0 10px 30px rgba(15, 23, 42, 0.18);
    }
    .reading-progress {
      position: fixed;
      top: 0;
      left: 0;
      z-index: 16;
      width: 100%;
      height: 2px;
      background: rgba(148, 163, 184, 0.25);
    }
    .reading-progress__bar {
      height: 100%;
      width: 0%;
      background: var(--accent);
      transition: width 0.1s ease-out;
    }
    ::selection {
      background: rgba(16, 185, 129, 0.32);
      color: var(--text-primary);
    }
    :focus-visible {
      outline: 2px solid var(--accent-strong);
      outline-offset: 3px;
      border-radius: 4px;
    }
    .site-header__inner,
    .site-nav,
    .lang-btn,
    .theme-toggle,
    .post-toc,
    footer {
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .post-hero__title,
    .post-body h2,
    .post-body h3,
    .post-body h4,
    .post-body .post-warning summary,
    .post-toc__number {
      font-family: 'JetBrains Mono', 'Fira Code', monospace;
    }
    body[data-theme="light"] .post-body blockquote {
      background: rgba(5, 150, 105, 0.08);
      color: var(--text-primary);
    }
    a {
      color: inherit;
      text-decoration: none;
    }
    header.site-header {
      position: sticky;
      top: 0;
      z-index: 12;
      backdrop-filter: blur(14px);
      background: rgba(15, 23, 42, 0.85);
      border-bottom: 1px solid var(--border);
      transition: background 0.3s ease;
    }
    body[data-theme="light"] header.site-header {
      background: rgba(248, 250, 252, 0.9);
    }
    .site-header__inner {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0.75rem clamp(1rem, 3vw, 3rem);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
    }
    .site-header__left {
      display: flex;
      align-items: center;
      gap: 1.75rem;
    }
    .site-nav {
      display: flex;
      gap: 1.1rem;
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--text-muted);
    }
    .site-nav a {
      padding: 0.5rem 0.25rem;
    }
    .site-nav a:hover {
      color: var(--accent-strong);
    }
    .header-controls {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .lang-btn {
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--text-primary);
      min-width: 40px;
      height: 40px;
      padding: 0 0.75rem;
      font-size: 0.85rem;
      letter-spacing: 0.04em;
      border-radius: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s ease, color 0.2s ease, border 0.2s ease, transform 0.2s ease;
    }
    .lang-btn:hover:not(.lang-btn--disabled) {
      color: var(--accent-strong);
      border-color: var(--accent);
    }
    .lang-btn--disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .theme-toggle {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--text-secondary);
      cursor: pointer;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: color 0.2s ease, border-color 0.2s ease;
    }
    .theme-toggle:hover {
      color: var(--accent-strong);
      border-color: var(--accent);
    }
    .theme-toggle svg {
      width: 18px;
      height: 18px;
    }
    .theme-toggle .icon-moon,
    body[data-theme="dark"] .theme-toggle .icon-sun {
      display: block;
    }
    .theme-toggle .icon-sun,
    body[data-theme="dark"] .theme-toggle .icon-moon {
      display: none;
    }
    main.page {
      max-width: 1200px;
      margin: 0 auto;
      padding: 3.5rem clamp(1.5rem, 3vw, 3rem) 4.5rem;
    }
    .post-hero {
      max-width: 52rem;
      margin: 0 0 clamp(2rem, 5vw, 3.5rem);
    }
    .post-hero__title {
      margin: 0 0 1.5rem;
      font-size: clamp(1.85rem, 1.2rem + 2.8vw, 3rem);
      letter-spacing: -0.03em;
      line-height: 1.15;
      color: var(--text-primary);
      text-wrap: balance;
    }
    .post-hero__author {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .post-hero__avatar {
      width: 40px;
      height: 40px;
      flex: 0 0 auto;
      border-radius: 999px;
      border: 1px solid var(--border);
      object-fit: cover;
      background: var(--surface);
    }
    .post-hero__author-text {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .post-hero__author-name {
      color: var(--text-primary);
      font-size: 0.92rem;
      font-weight: 600;
    }
    .post-hero__author-meta {
      color: var(--text-muted);
      font-size: 0.85rem;
    }
    .post-layout {
      display: grid;
      grid-template-columns: 15rem minmax(0, 1fr);
      gap: clamp(2.5rem, 5vw, 4.5rem);
      align-items: start;
    }
    .post-layout--single {
      grid-template-columns: minmax(0, 1fr);
    }
    .post-toc {
      position: sticky;
      top: 96px;
      max-height: calc(100vh - 128px);
      display: flex;
      flex-direction: column;
      padding-top: 0.35rem;
      font-size: 0.9rem;
    }
    .post-toc__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .post-toc__title {
      text-transform: uppercase;
      font-size: 0.72rem;
      letter-spacing: 0.14em;
      font-weight: 600;
      color: var(--text-muted);
    }
    .post-toc__toggle {
      display: none;
      width: 100%;
      border: 0;
      background: transparent;
      color: var(--text-primary);
      padding: 0;
      min-height: 48px;
      font: inherit;
      font-size: 0.95rem;
      font-weight: 600;
      cursor: pointer;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .post-toc__toggle-icon {
      color: var(--text-muted);
      transition: transform 0.2s ease;
    }
    .post-toc--collapsed .post-toc__toggle-icon {
      transform: rotate(-90deg);
    }
    .post-toc__content {
      margin-top: 0.85rem;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--border) transparent;
    }
    .post-toc--collapsed .post-toc__content {
      display: none;
    }
    .post-toc__list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }
    .post-toc__sublist {
      margin: 0.15rem 0 0.35rem 0.75rem;
      padding-left: 0.75rem;
      border-left: 1px solid var(--border);
    }
    .post-toc__item {
      margin: 0;
    }
    .post-toc__link {
      color: var(--text-muted);
      line-height: 1.4;
      display: flex;
      align-items: baseline;
      gap: 0.5rem;
      padding: 0.3rem 0;
      transition: color 0.15s ease;
    }
    .post-toc__link:hover {
      color: var(--text-primary);
    }
    .post-toc__link--active {
      color: var(--accent-strong);
    }
    .post-toc__number {
      font-variant-numeric: tabular-nums;
      font-size: 0.78rem;
      color: var(--text-muted);
      min-width: 2.5ch;
      opacity: 0.8;
    }
    .post-toc__text {
      flex: 1;
    }
    .post-body {
      max-width: 42rem;
      font-size: 1.15rem;
      line-height: 1.75;
      color: var(--text-secondary);
      overflow-wrap: break-word;
    }
    .post-body > :first-child {
      margin-top: 0;
    }
    .post-body h2,
    .post-body h3,
    .post-body h4 {
      color: var(--text-primary);
      text-wrap: balance;
      scroll-margin-top: 88px;
    }
    .post-body h2 {
      margin: 3.25rem 0 1rem;
      font-size: clamp(1.4rem, 1.1rem + 1.2vw, 1.85rem);
      line-height: 1.25;
      letter-spacing: -0.02em;
    }
    .post-body h3 {
      margin: 2.5rem 0 0.75rem;
      font-size: clamp(1.15rem, 1rem + 0.6vw, 1.35rem);
      line-height: 1.3;
    }
    .post-body h4 {
      margin: 2rem 0 0.5rem;
      font-size: 1.05rem;
      line-height: 1.35;
    }
    .post-body p {
      margin: 0 0 1.35rem;
    }
    .post-body strong {
      color: var(--text-primary);
    }
    .post-body .post-warning {
      margin: 2rem 0;
      border-radius: 18px;
      border: 1px solid rgba(250, 204, 21, 0.35);
      background: rgba(254, 243, 199, 0.9);
      color: #4a3b0a;
      padding: 0 1.25rem 1rem;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
    }
    body[data-theme="dark"] .post-body .post-warning {
      background: rgba(253, 230, 138, 0.12);
      border-color: rgba(251, 191, 36, 0.5);
      color: #f6e6b2;
      box-shadow: inset 0 0 0 1px rgba(250, 200, 88, 0.3);
    }
    .post-body .post-warning summary {
      list-style: none;
      cursor: pointer;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 1rem 0;
      color: inherit;
    }
    .post-body .post-warning summary::-webkit-details-marker {
      display: none;
    }
    .post-body .post-warning summary::before {
      content: '⚠️';
      font-size: 1rem;
    }
    .post-body .post-warning[open] {
      padding-bottom: 1.25rem;
    }
    .post-body .post-warning p:last-child {
      margin-bottom: 0;
    }
    .post-body ul,
    .post-body ol {
      margin: 1.4rem 0 1.4rem 1.4rem;
      padding: 0;
    }
    .post-body li {
      margin-bottom: 0.8rem;
    }
    .post-body ul li::marker,
    .post-body ol li::marker {
      color: var(--accent);
    }
    .post-body a {
      color: var(--accent);
      text-decoration: none;
      border-bottom: 1px solid rgba(16, 185, 129, 0.35);
      transition: color 0.2s ease, border-bottom 0.2s ease;
    }
    .post-body a:hover {
      color: var(--accent-strong);
      border-bottom-color: var(--accent-strong);
    }
    .post-body a.citation-link {
      display: inline-flex;
      align-items: baseline;
      gap: 0.28rem;
      margin: 0 0.08rem;
      padding: 0.08rem 0.4rem;
      border: 1px solid rgba(16, 185, 129, 0.35);
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.08);
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 0.78em;
      font-weight: 600;
      line-height: 1.35;
      white-space: nowrap;
      vertical-align: baseline;
    }
    .post-body a.citation-link:hover {
      border-color: var(--accent-strong);
    }
    .post-body .citation-link__number {
      font-family: 'JetBrains Mono', 'Fira Code', monospace;
      color: var(--accent-strong);
      font-variant-numeric: tabular-nums;
    }
    .post-body .citation-link__source {
      color: var(--text-secondary);
    }
    .post-body .citation-link__icon {
      color: var(--accent);
      font-size: 0.9em;
    }
    .post-body .inline-note {
      position: relative;
      display: inline-flex;
      align-items: baseline;
      gap: 0.15rem;
    }
    .post-body .inline-note__trigger {
      border: 0;
      background: transparent;
      color: var(--accent);
      font: inherit;
      font-weight: 700;
      line-height: 1;
      cursor: pointer;
      padding: 0;
      margin: 0 0 0 0.08rem;
      vertical-align: super;
      font-size: 0.92em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 0.9em;
      min-height: 0.9em;
      transform: translateY(-0.18em);
      text-decoration: none;
    }
    .post-body .inline-note__trigger:hover {
      color: var(--accent-strong);
    }
    .post-body .inline-note__trigger span[aria-hidden="true"] {
      display: inline-block;
      line-height: 1;
    }
    .post-body .inline-note__popup {
      position: absolute;
      left: 0;
      top: calc(100% + 0.6rem);
      width: min(360px, 80vw);
      padding: 0.9rem 1rem;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: var(--bg-card-strong);
      color: var(--text-secondary);
      box-shadow: var(--shadow-lg);
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 0.92rem;
      line-height: 1.55;
      z-index: 8;
      display: none;
    }
    .post-body .inline-note__popup strong {
      color: var(--text-primary);
    }
    .post-body .inline-note--open .inline-note__popup {
      display: block;
    }
    body[data-theme="light"] .post-body .inline-note__popup {
      background: rgba(255, 255, 255, 0.98);
    }
    .post-body blockquote {
      margin: 2rem 0;
      padding: 0.75rem 1.2rem;
      border-left: 2px solid var(--accent);
      border-radius: 0 12px 12px 0;
      background: rgba(30, 41, 59, 0.45);
      color: var(--text-primary);
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 0.98rem;
      font-style: italic;
    }
    .post-body code {
      background: var(--code-inline-bg);
      color: var(--accent-strong);
      padding: 0.15rem 0.42rem;
      border-radius: 4px;
      font-family: 'JetBrains Mono', 'Fira Code', monospace;
      font-size: 0.82em;
    }
    .post-code-card pre code {
      background: transparent;
      padding: 0;
      display: block;
      font-size: inherit;
      line-height: inherit;
      color: var(--code-text);
    }
    .post-body pre {
      margin: 0;
      background: transparent;
      border: 0;
      padding: 0;
      box-shadow: none;
      border-radius: 0;
      overflow: visible;
    }
    .post-body pre.mermaid {
      margin: 2rem 0;
      padding: 1.25rem;
      border-radius: 18px;
      border: 1px solid var(--border);
      background: rgba(15, 23, 42, 0.45);
      overflow-x: auto;
    }
    body[data-theme="light"] .post-body pre.mermaid {
      background: rgba(241, 245, 249, 0.96);
    }
    .post-body .mermaid-diagram {
      position: relative;
      margin: 2rem 0;
      isolation: isolate;
    }
    .post-body .mermaid-diagram pre.mermaid {
      margin: 0;
    }
    .post-body .mermaid-diagram__expand {
      position: absolute;
      top: 0.75rem;
      right: 0.75rem;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.3);
      color: var(--accent);
      border-radius: 999px;
      padding: 0.35rem 0.9rem;
      font-size: 0.85rem;
      font-weight: 600;
      min-height: 2.75rem;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      cursor: pointer;
      transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
      z-index: 2;
    }
    .post-body .mermaid-diagram__expand:hover {
      background: rgba(16, 185, 129, 0.35);
      color: #ffffff;
      transform: translateY(-1px);
      border-color: transparent;
    }
    .mermaid-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.88);
      backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 2rem;
      z-index: 1000;
    }
    .mermaid-overlay--visible {
      display: flex;
    }
    .mermaid-overlay__content {
      background: var(--bg-card-strong);
      border: 1px solid var(--border);
      border-radius: 24px;
      max-width: min(1280px, 94vw);
      max-height: 88vh;
      width: 100%;
      box-shadow: 0 32px 80px -40px rgba(15, 23, 42, 0.9);
      position: relative;
      overflow: hidden;
    }
    .mermaid-overlay__close {
      position: absolute;
      top: 0.85rem;
      right: 0.85rem;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(148, 163, 184, 0.35);
      color: var(--text-primary);
      border-radius: 999px;
      padding: 0.4rem 1rem;
      font-size: 0.9rem;
      font-weight: 600;
      min-height: 2.75rem;
      cursor: pointer;
      transition: background 0.2s ease, color 0.2s ease;
      z-index: 2;
    }
    .mermaid-overlay__close:hover {
      background: rgba(16, 185, 129, 0.4);
      color: #ffffff;
      border-color: transparent;
    }
    .mermaid-overlay__scroll {
      overflow: auto;
      max-height: 88vh;
      padding: 2rem;
      display: flex;
      justify-content: flex-start;
      align-items: flex-start;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
    }
    .mermaid-overlay__scroll > pre.mermaid {
      flex: 0 0 auto;
      margin: 0 auto;
    }
    .mermaid-overlay__scroll svg {
      max-width: none;
      height: auto;
    }
    body[data-theme="light"] .post-body .mermaid-diagram__expand {
      background: rgba(248, 250, 252, 0.92);
    }
    body[data-theme="light"] .mermaid-overlay {
      background: rgba(15, 23, 42, 0.25);
    }
    body[data-theme="light"] .mermaid-overlay__content {
      background: rgba(255, 255, 255, 0.98);
    }
    .post-code-card pre {
      font-family: 'JetBrains Mono', 'Fira Code', monospace;
      font-size: 0.82rem;
      line-height: 1.6;
      white-space: pre;
      color: var(--code-text);
    }
    .post-code-card {
      position: relative;
      margin: 2rem 0;
    }
    .post-code-card__language {
      font-family: 'JetBrains Mono', 'Fira Code', monospace;
      font-size: 0.68rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      color: var(--accent-strong);
      text-transform: uppercase;
      margin-left: auto;
    }
    .post-code-card__frame {
      background: var(--code-block-bg);
      border-radius: 10px;
      border: 1px solid var(--code-border);
      overflow: hidden;
    }
    .post-code-card__header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.48rem 0.78rem;
      background: rgba(255, 255, 255, 0.04);
      border-bottom: 1px solid rgba(148, 163, 184, 0.15);
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .post-code-card__filename {
      color: var(--text-muted);
      font-size: 0.72rem;
      font-family: 'JetBrains Mono', 'Fira Code', monospace;
      letter-spacing: 0.015em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .post-code-card__body {
      padding: 0.95rem 1rem;
      overflow-x: auto;
    }
    .post-code-card__body::-webkit-scrollbar {
      height: 6px;
    }
    .post-code-card__body::-webkit-scrollbar-track {
      background: #0f172a;
    }
    .post-code-card__body::-webkit-scrollbar-thumb {
      background: #334155;
      border-radius: 999px;
    }
    .post-code-card__body::-webkit-scrollbar-thumb:hover {
      background: #475569;
    }
    .hljs {
      color: #e2e8f0;
      background: transparent;
    }
    .hljs-comment,
    .hljs-quote {
      color: #94a3b8;
      font-style: italic;
    }
    .hljs-keyword,
    .hljs-selector-tag,
    .hljs-literal,
    .hljs-name,
    .hljs-strong,
    .hljs-built_in {
      color: #c084fc;
      font-weight: 600;
    }
    .hljs-title,
    .hljs-section,
    .hljs-function,
    .hljs-meta .hljs-keyword {
      color: #60a5fa;
      font-weight: 600;
    }
    .hljs-string,
    .hljs-doctag,
    .hljs-addition,
    .hljs-attribute,
    .hljs-template-tag,
    .hljs-template-variable {
      color: #4ade80;
    }
    .hljs-number,
    .hljs-symbol,
    .hljs-bullet,
    .hljs-link,
    .hljs-meta,
    .hljs-type {
      color: #fb923c;
    }
    .hljs-variable,
    .hljs-params {
      color: #cbd5f5;
    }
    .code-copy-btn {
      background: transparent;
      color: var(--text-muted);
      border: 0;
      border-radius: 999px;
      min-height: 32px;
      padding: 0.25rem 0.5rem;
      font-size: 0.74rem;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      cursor: pointer;
      transition: color 0.2s ease, transform 0.2s ease;
    }
    .code-copy-btn:hover {
      color: #ffffff;
      transform: translateY(-1px);
    }
    .code-copy-btn--copied {
      color: var(--accent-strong);
    }
    .code-copy-btn__icon {
      flex: 0 0 auto;
    }
    .code-copy-btn__text {
      display: inline-block;
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    body[data-theme="light"] .code-copy-btn {
      color: var(--text-muted);
    }
    body[data-theme="light"] .code-copy-btn--copied {
      color: var(--accent-strong);
    }
    .post-body img {
      max-width: 100%;
      border-radius: 12px;
      margin: 2.2rem 0;
      border: 1px solid rgba(148, 163, 184, 0.2);
      background: var(--surface);
      height: auto;
    }
    .post-body .article-figure {
      margin: 2.4rem 0;
    }
    .post-body .article-figure img {
      width: 100%;
      display: block;
      margin: 0;
    }
    .post-body .article-figure figcaption {
      margin-top: 0.8rem;
      color: var(--text-muted);
      font-family: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 0.92rem;
      line-height: 1.55;
    }
    .post-body .article-figure figcaption strong {
      color: var(--text-primary);
    }
    .post-body .article-figure--wide {
      position: relative;
      left: 50%;
      transform: translateX(-50%);
      width: min(1500px, calc(100vw - 4rem));
      max-width: none;
    }
    body[data-theme="light"] .post-body .article-figure figcaption {
      color: var(--text-muted);
    }
    .post-body .table-wrapper {
      margin: 2rem 0;
      border-radius: 18px;
      border: 1px solid var(--border);
      background: rgba(15, 23, 42, 0.55);
      box-shadow: inset 0 0 0 1px rgba(148, 163, 184, 0.12);
      position: relative;
      overflow: hidden;
    }
    .post-body .table-wrapper__scroll {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }
    .post-body .table-wrapper__scroll::-webkit-scrollbar {
      height: 10px;
    }
    .post-body .table-wrapper__scroll::-webkit-scrollbar-thumb {
      background: rgba(16, 185, 129, 0.4);
      border-radius: 999px;
    }
    .post-body .table-wrapper table {
      width: 100%;
      border-collapse: collapse;
      background: transparent;
    }
    .post-body .table-wrapper[data-table-size="medium"] table {
      min-width: 720px;
    }
    .post-body .table-wrapper[data-table-size="wide"] table {
      min-width: 960px;
    }
    .post-body .table-wrapper thead th {
      background: rgba(16, 185, 129, 0.12);
      color: var(--text-primary);
      font-weight: 600;
    }
    .post-body .table-wrapper th,
    .post-body .table-wrapper td {
      padding: 0.9rem 1rem;
      text-align: left;
      border-bottom: 1px solid rgba(148, 163, 184, 0.18);
      white-space: nowrap;
    }
    .post-body .table-wrapper td {
      white-space: normal;
    }
    .post-body .table-wrapper tr:last-child td {
      border-bottom: none;
    }
    .post-body .table-wrapper__expand {
      position: absolute;
      top: 0.75rem;
      right: 0.75rem;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.3);
      color: var(--accent);
      border-radius: 999px;
      padding: 0.35rem 0.9rem;
      font-size: 0.85rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      cursor: pointer;
      transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
      z-index: 2;
    }
    .post-body .table-wrapper__expand:hover {
      background: rgba(16, 185, 129, 0.35);
      color: #ffffff;
      transform: translateY(-1px);
      border-color: transparent;
    }
    .table-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.85);
      backdrop-filter: blur(6px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 2rem;
      z-index: 999;
    }
    .table-overlay--visible {
      display: flex;
    }
    .table-overlay__content {
      background: var(--bg-card-strong);
      border: 1px solid var(--border);
      border-radius: 24px;
      max-width: min(1080px, 92vw);
      max-height: 85vh;
      width: 100%;
      box-shadow: 0 32px 80px -40px rgba(15, 23, 42, 0.9);
      position: relative;
      overflow: hidden;
    }
    .table-overlay__close {
      position: absolute;
      top: 0.85rem;
      right: 0.85rem;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(148, 163, 184, 0.35);
      color: var(--text-primary);
      border-radius: 999px;
      padding: 0.4rem 1rem;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s ease, color 0.2s ease;
    }
    .table-overlay__close:hover {
      background: rgba(16, 185, 129, 0.4);
      color: #ffffff;
      border-color: transparent;
    }
    .table-overlay__scroll {
      overflow: auto;
      max-height: 85vh;
      padding: 2.5rem 2rem 2rem;
    }
    .table-overlay__scroll table {
      width: 100%;
      border-collapse: collapse;
      background: transparent;
    }
    .table-overlay__scroll table[data-table-size="medium"] {
      min-width: 720px;
    }
    .table-overlay__scroll table[data-table-size="wide"] {
      min-width: 960px;
    }
    .table-overlay__scroll thead th {
      background: rgba(16, 185, 129, 0.12);
      color: var(--text-primary);
      font-weight: 600;
    }
    .table-overlay__scroll th,
    .table-overlay__scroll td {
      padding: 0.9rem 1rem;
      text-align: left;
      border-bottom: 1px solid rgba(148, 163, 184, 0.18);
      white-space: nowrap;
    }
    .table-overlay__scroll td {
      white-space: normal;
    }
    .table-overlay__scroll tr:last-child td {
      border-bottom: none;
    }
    body[data-theme="light"] .post-body .table-wrapper {
      background: rgba(255, 255, 255, 0.96);
      box-shadow: inset 0 0 0 1px rgba(148, 163, 184, 0.16);
    }
    body[data-theme="light"] .post-body .table-wrapper__expand {
      background: rgba(248, 250, 252, 0.9);
    }
    body[data-theme="light"] .table-overlay {
      background: rgba(15, 23, 42, 0.25);
    }
    body[data-theme="light"] .table-overlay__content {
      background: rgba(255, 255, 255, 0.98);
    }
    body.no-scroll {
      overflow: hidden;
    }
    footer {
      margin-top: 2rem;
      padding: 2rem clamp(1.25rem, 3vw, 3rem);
      color: var(--text-muted);
      font-size: 0.88rem;
      border-top: 1px solid var(--border);
    }
    .footer-inner {
      max-width: 1200px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem 1.5rem;
      justify-content: space-between;
      align-items: center;
    }
    .footer-links {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1.25rem;
    }
    .footer-links a {
      padding: 0.35rem 0;
      color: var(--text-secondary);
    }
    .footer-links a:hover {
      color: var(--accent-strong);
    }
    @media (max-width: 1024px) {
      .site-header__inner {
        padding: 0.6rem clamp(1rem, 4vw, 2rem);
      }
      main.page {
        padding: 2rem clamp(1.25rem, 4vw, 2rem) 3.5rem;
      }
      .post-layout {
        grid-template-columns: minmax(0, 1fr);
        gap: 0;
      }
      .post-body {
        margin: 0 auto;
        width: 100%;
      }
      .post-hero {
        max-width: 42rem;
        margin-left: auto;
        margin-right: auto;
      }
      .post-toc {
        position: static;
        max-height: none;
        max-width: 42rem;
        width: 100%;
        margin: 0 auto 2.5rem;
        padding: 0 1rem;
        border: 1px solid var(--border);
        border-radius: 12px;
        background: var(--bg-card);
      }
      .post-toc__title {
        display: none;
      }
      .post-toc__toggle {
        display: flex;
      }
      .post-toc__content {
        margin: 0 0 0.85rem;
        overflow: visible;
      }
    }
    @media (max-width: 720px) {
      .post-body {
        font-size: 1.0625rem;
        line-height: 1.7;
      }
      .post-body h2 {
        margin-top: 2.75rem;
      }
      .post-body .article-figure--wide {
        left: auto;
        transform: none;
        width: 100%;
      }
      .site-header__left {
        gap: 1rem;
      }
      .post-hero__author-meta {
        font-size: 0.8rem;
      }
      .post-code-card__header {
        padding: 0.45rem 0.6rem;
      }
      .post-code-card__filename {
        max-width: 36vw;
      }
      .code-copy-btn__text {
        display: none;
      }
      .post-body .table-wrapper {
        margin: 1.6rem 0;
      }
      .post-body .table-wrapper__expand {
        top: 0.6rem;
        right: 0.6rem;
        font-size: 0.78rem;
        padding: 0.25rem 0.75rem;
      }
      .post-body .mermaid-diagram__expand {
        top: auto;
        right: 0.55rem;
        bottom: 0.55rem;
        min-height: 2.75rem;
        padding: 0.35rem 0.8rem;
        font-size: 0.82rem;
      }
      .post-body .mermaid-diagram pre.mermaid {
        padding: 1rem 0.85rem 4.25rem;
        -webkit-overflow-scrolling: touch;
      }
      .mermaid-overlay {
        padding: 0.5rem;
      }
      .mermaid-overlay__content {
        max-width: 100%;
        max-height: 100dvh;
        border-radius: 18px;
      }
      .mermaid-overlay__close {
        min-width: 2.75rem;
        min-height: 2.75rem;
      }
      .mermaid-overlay__scroll {
        max-height: 100dvh;
        padding: 4rem 1rem 1.5rem;
      }
      .table-overlay__scroll {
        padding: 1.8rem 1.25rem 1.5rem;
      }
      .mermaid-overlay__scroll {
        padding: 1.8rem 1.25rem 1.5rem;
      }
    }
${RADAR_THEME_CSS}
  </style>
  <script>
    window.MathJax = {
      tex: {
        inlineMath: [['$', '$'], ['\\\\(', '\\\\)']],
        displayMath: [['$$', '$$'], ['\\\\[', '\\\\]']],
        processEscapes: true,
      },
      options: {
        skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
      },
    };
  </script>
  <script id="mathjax-script" async src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js"></script>
  <script type="module">
    import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';

    const hasMermaid = document.querySelector('.mermaid');
    if (hasMermaid) {
      const labels = document.documentElement.lang === 'it'
        ? { expand: 'Apri diagramma', close: 'Chiudi', dialog: 'Diagramma ingrandito' }
        : { expand: 'Open diagram', close: 'Close', dialog: 'Expanded diagram' };
      let overlay = null;
      let overlayScroll = null;
      let lastTrigger = null;

      const closeOverlay = () => {
        if (!overlay) {
          return;
        }
        overlay.classList.remove('mermaid-overlay--visible');
        document.body.classList.remove('no-scroll');
        if (overlayScroll) {
          overlayScroll.innerHTML = '';
        }
        lastTrigger?.focus();
        lastTrigger = null;
      };

      const ensureOverlay = () => {
        if (overlay) {
          return;
        }
        overlay = document.createElement('div');
        overlay.className = 'mermaid-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', labels.dialog);
        overlay.innerHTML =
          '<div class="mermaid-overlay__content">' +
            '<button type="button" class="mermaid-overlay__close">' + labels.close + '</button>' +
            '<div class="mermaid-overlay__scroll"></div>' +
          '</div>';
        document.body.appendChild(overlay);
        overlayScroll = overlay.querySelector('.mermaid-overlay__scroll');
        const closeButton = overlay.querySelector('.mermaid-overlay__close');
        closeButton?.addEventListener('click', () => {
          closeOverlay();
        });
        overlay.addEventListener('click', (event) => {
          if (event.target === overlay) {
            closeOverlay();
          }
        });
        document.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && overlay?.classList.contains('mermaid-overlay--visible')) {
            closeOverlay();
          }
        });
      };

      mermaid.initialize({
        startOnLoad: false,
        theme: document.body?.getAttribute('data-theme') === 'dark' ? 'dark' : 'default',
      });
      const diagrams = Array.from(document.querySelectorAll('.post-body pre.mermaid'));
      for (const diagram of diagrams) {
        try {
          await mermaid.run({ nodes: [diagram] });
        } catch (error) {
          console.error('Unable to render Mermaid diagram', error);
          diagram.classList.add('mermaid--failed');
        }
      }

      diagrams.forEach((diagram) => {
        if (diagram.parentElement?.classList.contains('mermaid-diagram')) {
          return;
        }
        const wrapper = document.createElement('div');
        wrapper.className = 'mermaid-diagram';
        diagram.parentNode.insertBefore(wrapper, diagram);
        wrapper.appendChild(diagram);

        const expandButton = document.createElement('button');
        expandButton.type = 'button';
        expandButton.className = 'mermaid-diagram__expand';
        expandButton.innerHTML = '<span aria-hidden="true">⤢</span> ' + labels.expand;
        expandButton.setAttribute('aria-label', labels.expand);
        const openDiagram = (trigger) => {
          ensureOverlay();
          if (!overlay || !overlayScroll) {
            return;
          }
          lastTrigger = trigger;
          overlayScroll.innerHTML = '';
          const clone = diagram.cloneNode(true);
          overlayScroll.appendChild(clone);
          overlay.classList.add('mermaid-overlay--visible');
          document.body.classList.add('no-scroll');

          const cloneSvg = clone.querySelector('svg');
          const viewBox = cloneSvg?.viewBox?.baseVal;
          if (cloneSvg && viewBox?.width > 0 && viewBox?.height > 0) {
            const scrollStyles = window.getComputedStyle(overlayScroll);
            const horizontalPadding =
              (Number.parseFloat(scrollStyles.paddingLeft) || 0) +
              (Number.parseFloat(scrollStyles.paddingRight) || 0);
            const availableWidth = Math.max(320, overlayScroll.clientWidth - horizontalPadding);
            const availableHeight = Math.max(320, window.innerHeight - 140);
            const widthAtAvailableHeight = availableHeight * (viewBox.width / viewBox.height);
            const targetWidth = Math.max(
              viewBox.width,
              Math.min(availableWidth, widthAtAvailableHeight),
            );

            clone.style.width = Math.ceil(targetWidth) + 'px';
            clone.style.maxWidth = 'none';
            cloneSvg.style.width = '100%';
            cloneSvg.style.maxWidth = 'none';
            cloneSvg.style.height = 'auto';
          }

          overlay.querySelector('.mermaid-overlay__close')?.focus();
        };
        expandButton.addEventListener('click', () => openDiagram(expandButton));
        diagram.addEventListener('click', (event) => {
          if (window.matchMedia('(max-width: 720px)').matches && !event.target.closest('a, button')) {
            openDiagram(expandButton);
          }
        });
        wrapper.appendChild(expandButton);
      });
    }
  </script>
  <link rel="stylesheet" href="${joinUrl(relativeRoot, 'Assets', 'mobile-menu.css')}">
  <script defer src="${joinUrl(relativeRoot, 'Assets', 'mobile-menu.js')}"></script>${useMap ? `
  <link rel="stylesheet" href="${joinUrl(relativeRoot, 'Assets', 'recap-2026.css')}">
  <script defer src="${joinUrl(relativeRoot, 'Assets', 'recap-2026.js')}"></script>` : ''}
</head>
<body data-theme="dark">
  <div class="contours" aria-hidden="true"></div>
  <div class="reading-progress" aria-hidden="true">
    <div class="reading-progress__bar" id="reading-progress-bar"></div>
  </div>
  <header class="site-header">
    <div class="site-header__inner">
      ${renderBrand(relativeRoot, homeLink, language)}
      ${renderSectionLinks(relativeRoot, 'blog', language)}
      <div class="header-controls">
        <button class="lang-btn" type="button">EN</button>
        <button class="theme-toggle" type="button" aria-label="${themeLabel}" title="${themeLabel}">
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </button>
      </div>
    </div>
  </header>
  <main class="page">
    <article class="post">
      <header class="post-hero">
        <h1 class="post-hero__title">${pageTitle}</h1>
        <div class="post-hero__author">
          <img class="post-hero__avatar" src="${authorAvatarPath}" alt="" width="40" height="40">
          <div class="post-hero__author-text">
            <span class="post-hero__author-name">Mirko Calcaterra</span>
            <span class="post-hero__author-meta"><time datetime="${publishedAt.toISOString().slice(0, 10)}">${formattedDateHtml}</time> · ${readTime} min · ${formattedCategory}</span>
          </div>
        </div>
      </header>
      <section class="${layoutClass}">
        ${tocHtml}
        <div class="post-body">
          ${contentHtml}
        </div>
      </section>
    </article>
  </main>
  ${renderSiteFooter({ currentYear, language })}
  <script>
${CONTOURS_SCRIPT}
    const BLOG_LANG_KEY = 'blogLang';
    const BLOG_THEME_KEY = 'blogTheme';
    const CURRENT_LANG = ${serializeForScript(language)};
    const OTHER_LANG = ${serializeForScript(otherLang)};
    const OTHER_LANG_LINK = ${serializeForScript(otherLangLink)};
    (function() {
      const body = document.body;
      const readingProgressBar = document.getElementById('reading-progress-bar');
      const themeToggle = document.querySelector('.theme-toggle');
      const langBtn = document.querySelector('.lang-btn');
      const tocElement = document.querySelector('.post-toc');
      const tocToggle = tocElement ? tocElement.querySelector('.post-toc__toggle') : null;
      const tocToggleText = tocElement ? tocElement.querySelector('.post-toc__toggle-text') : null;
      const tocTitle = tocElement ? tocElement.querySelector('.post-toc__title') : null;
      const tocLinks = tocElement ? Array.from(tocElement.querySelectorAll('.post-toc__link')) : [];
      const headingEntries = tocLinks
        .map((link) => {
          const id = link.getAttribute('href').slice(1);
          const target = document.getElementById(id);
          return target ? { link, target } : null;
        })
        .filter(Boolean);
      const tocLabels = CURRENT_LANG === 'it'
        ? { title: 'Indice', show: 'Mostra indice', hide: 'Nascondi indice' }
        : { title: 'Table of contents', show: 'Show table of contents', hide: 'Hide table of contents' };
      const tableWrappers = Array.from(document.querySelectorAll('.table-wrapper[data-enhanced-table]'));
      const tableLabels = CURRENT_LANG === 'it'
        ? { expand: 'Apri a schermo intero', close: 'Chiudi' }
        : { expand: 'Open full view', close: 'Close' };
      const codeBlocks = Array.from(document.querySelectorAll('.post-body pre:not(.mermaid)'));
      const inlineNotes = Array.from(document.querySelectorAll('.post-body .inline-note'));
      const codeCopyLabels = {
        it: { copy: 'Copia', copied: 'Copiato!' },
        en: { copy: 'Copy', copied: 'Copied!' },
      };
      const codeFileExtensions = {
        bash: 'sh',
        shell: 'sh',
        sh: 'sh',
        zsh: 'zsh',
        powershell: 'ps1',
        python: 'py',
        py: 'py',
        javascript: 'js',
        js: 'js',
        typescript: 'ts',
        ts: 'ts',
        json: 'json',
        html: 'html',
        css: 'css',
        scss: 'scss',
        sass: 'sass',
        markdown: 'md',
        md: 'md',
        yaml: 'yml',
        yml: 'yml',
        toml: 'toml',
        dockerfile: 'dockerfile',
        sql: 'sql',
        c: 'c',
        cpp: 'cpp',
        csharp: 'cs',
        java: 'java',
        go: 'go',
        rust: 'rs',
        r: 'r',
        swift: 'swift',
      };
      let tableOverlay = null;
      let tableOverlayScroll = null;
      let tableOverlayClose = null;
      if (tocTitle) {
        tocTitle.textContent = tocLabels.title;
      }
      if (tocToggleText) {
        tocToggleText.textContent = tocLabels.title;
      }
      let tocCollapsed = false;
      let tocManualOverride = false;
      const tocMediaQuery = window.matchMedia ? window.matchMedia('(max-width: 1024px)') : null;
      function ensureTableOverlay() {
        if (tableOverlay) {
          return;
        }
        tableOverlay = document.createElement('div');
        tableOverlay.className = 'table-overlay';
        tableOverlay.innerHTML =
          '<div class="table-overlay__content">' +
          '<button type="button" class="table-overlay__close">' + tableLabels.close + '</button>' +
          '<div class="table-overlay__scroll"></div>' +
          '</div>';
        body.appendChild(tableOverlay);
        tableOverlayScroll = tableOverlay.querySelector('.table-overlay__scroll');
        tableOverlayClose = tableOverlay.querySelector('.table-overlay__close');
        if (tableOverlayClose) {
          tableOverlayClose.setAttribute('aria-label', tableLabels.close);
          tableOverlayClose.addEventListener('click', closeTableOverlay);
        }
        tableOverlay.addEventListener('click', (event) => {
          if (event.target === tableOverlay) {
            closeTableOverlay();
          }
        });
      }
      function closeTableOverlay() {
        if (!tableOverlay) {
          return;
        }
        tableOverlay.classList.remove('table-overlay--visible');
        body.classList.remove('no-scroll');
        if (tableOverlayScroll) {
          tableOverlayScroll.innerHTML = '';
        }
      }
      function openTableOverlay(wrapper) {
        ensureTableOverlay();
        if (!tableOverlay || !tableOverlayScroll) {
          return;
        }
        tableOverlayScroll.innerHTML = '';
        const table = wrapper.querySelector('table');
        if (table) {
          const clone = table.cloneNode(true);
          const tableSize = table.dataset.tableSize;
          if (tableSize) {
            clone.dataset.tableSize = tableSize;
          }
          tableOverlayScroll.appendChild(clone);
        }
        tableOverlay.classList.add('table-overlay--visible');
        body.classList.add('no-scroll');
        if (tableOverlayClose) {
          tableOverlayClose.focus();
        }
      }
      function enhanceTables() {
        if (!tableWrappers.length) {
          return;
        }
        tableWrappers.forEach((wrapper) => {
          if (wrapper.dataset.enhanced === 'true') {
            return;
          }
          const table = wrapper.querySelector('table');
          if (!table) {
            return;
          }
          const headerCells = table.querySelectorAll('thead th');
          const referenceCells = headerCells.length ? headerCells : table.querySelectorAll('tr:first-child > *');
          const columnCount = referenceCells.length;
          let tableSize = '';
          if (columnCount >= 6) {
            tableSize = 'wide';
          } else if (columnCount >= 4) {
            tableSize = 'medium';
          }
          if (tableSize) {
            wrapper.setAttribute('data-table-size', tableSize);
            table.dataset.tableSize = tableSize;
          }
          const expandBtn = document.createElement('button');
          expandBtn.type = 'button';
          expandBtn.className = 'table-wrapper__expand';
          expandBtn.innerHTML = '<span aria-hidden="true">🔍</span> ' + tableLabels.expand;
          expandBtn.setAttribute('aria-label', tableLabels.expand);
          expandBtn.addEventListener('click', () => openTableOverlay(wrapper));
          wrapper.appendChild(expandBtn);
          wrapper.dataset.enhanced = 'true';
        });
      }
      function fallbackCopy(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        let successful = false;
        try {
          successful = document.execCommand('copy');
        } catch (error) {
          successful = false;
        }
        textarea.remove();
        return successful;
      }
      function showCopyFeedback(button, labels) {
        if (button._copyTimeout) {
          clearTimeout(button._copyTimeout);
        }
        const labelEl = button.querySelector('.code-copy-btn__text');
        button.classList.add('code-copy-btn--copied');
        if (labelEl) {
          labelEl.textContent = labels.copied;
        }
        button._copyTimeout = window.setTimeout(() => {
          button.classList.remove('code-copy-btn--copied');
          if (labelEl) {
            labelEl.textContent = labels.copy;
          }
        }, 2000);
      }
      function normaliseCodeLanguage(codeElement) {
        if (!codeElement || !codeElement.classList) {
          return '';
        }
        const languageClass = Array.from(codeElement.classList).find((className) => className.startsWith('language-'));
        if (!languageClass) {
          return '';
        }
        return languageClass.replace(/^language-/, '').trim().toLowerCase();
      }
      function formatCodeLanguageLabel(language) {
        if (!language) {
          return 'TEXT';
        }
        if (language.length <= 4) {
          return language.toUpperCase();
        }
        return language.charAt(0).toUpperCase() + language.slice(1);
      }
      function buildCodeFilename(language) {
        const extension = codeFileExtensions[language] || (language ? language : 'txt');
        return 'snippet.' + extension;
      }
      function updateReadingProgress() {
        if (!readingProgressBar) {
          return;
        }
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        const documentHeight = Math.max(
          document.body.scrollHeight,
          document.documentElement.scrollHeight,
        );
        const maxScrollable = Math.max(1, documentHeight - viewportHeight);
        const progress = Math.min(100, Math.max(0, (scrollTop / maxScrollable) * 100));
        readingProgressBar.style.width = progress.toFixed(2) + '%';
      }
      function closeInlineNotes() {
        inlineNotes.forEach((note) => {
          note.classList.remove('inline-note--open');
          const trigger = note.querySelector('.inline-note__trigger');
          if (trigger) {
            trigger.setAttribute('aria-expanded', 'false');
          }
        });
      }
      function initInlineNotes() {
        if (!inlineNotes.length) {
          return;
        }
        inlineNotes.forEach((note, index) => {
          const trigger = note.querySelector('.inline-note__trigger');
          const popup = note.querySelector('.inline-note__popup');
          if (!trigger || !popup) {
            return;
          }
          const popupId = popup.id || ('inline-note-popup-' + index);
          popup.id = popupId;
          trigger.setAttribute('aria-controls', popupId);
          trigger.setAttribute('aria-expanded', 'false');
          trigger.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const isOpen = note.classList.contains('inline-note--open');
            closeInlineNotes();
            if (!isOpen) {
              note.classList.add('inline-note--open');
              trigger.setAttribute('aria-expanded', 'true');
            }
          });
          popup.addEventListener('click', (event) => {
            event.stopPropagation();
          });
        });
        document.addEventListener('click', closeInlineNotes);
      }
      function enhanceCodeBlocks() {
        if (!codeBlocks.length) {
          return;
        }
        const labels = codeCopyLabels[CURRENT_LANG] || codeCopyLabels.en;
        codeBlocks.forEach((pre) => {
          if (pre.dataset.copyEnhanced === 'true' || pre.closest('.post-code-card')) {
            return;
          }
          const code = pre.querySelector('code');
          if (!code) {
            return;
          }
          const language = normaliseCodeLanguage(code);
          const languageLabel = formatCodeLanguageLabel(language);
          const filenameLabel = buildCodeFilename(language);
          const wrapper = document.createElement('div');
          wrapper.className = 'post-code-card';
          wrapper.innerHTML =
            '<div class="post-code-card__frame">' +
              '<div class="post-code-card__header">' +
                '<span class="post-code-card__filename">' + filenameLabel + '</span>' +
                '<span class="post-code-card__language">' + languageLabel + '</span>' +
              '</div>' +
              '<div class="post-code-card__body"></div>' +
            '</div>';
          const frame = wrapper.querySelector('.post-code-card__frame');
          const header = wrapper.querySelector('.post-code-card__header');
          const codeBody = wrapper.querySelector('.post-code-card__body');
          if (!frame || !header || !codeBody) {
            return;
          }
          pre.parentNode.insertBefore(wrapper, pre);
          codeBody.appendChild(pre);
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'code-copy-btn';
          button.setAttribute('aria-label', labels.copy);
          button.innerHTML =
            '<svg class="code-copy-btn__icon" aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>' +
            '<span class="code-copy-btn__text">' + labels.copy + '</span>';
          button.addEventListener('click', async () => {
            const text = (code.textContent || '').replace(/\s+$/, '');
            if (!text) {
              return;
            }
            let copied = false;
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              try {
                await navigator.clipboard.writeText(text);
                copied = true;
              } catch (error) {
                copied = false;
              }
            }
            if (!copied) {
              copied = fallbackCopy(text);
            }
            if (copied) {
              showCopyFeedback(button, labels);
            }
          });
          header.appendChild(button);
          pre.dataset.copyEnhanced = 'true';
        });
      }
      function setTocCollapsed(collapsed, { manual = false } = {}) {
        if (!tocElement) {
          return;
        }
        tocCollapsed = Boolean(collapsed);
        if (manual) {
          tocManualOverride = true;
        }
        tocElement.classList.toggle('post-toc--collapsed', tocCollapsed);
        tocElement.setAttribute('data-collapsed', tocCollapsed ? 'true' : 'false');
        if (tocToggle) {
          tocToggle.setAttribute('aria-expanded', tocCollapsed ? 'false' : 'true');
          tocToggle.setAttribute('aria-label', tocCollapsed ? tocLabels.show : tocLabels.hide);
        }
      }
      function initToc() {
        if (!tocElement) {
          return;
        }
        if (tocToggle) {
          tocToggle.addEventListener('click', () => {
            setTocCollapsed(!tocCollapsed, { manual: true });
          });
        }
        if (tocMediaQuery) {
          const handleMediaChange = (event) => {
            if (tocManualOverride) {
              return;
            }
            setTocCollapsed(event.matches);
          };
          if (typeof tocMediaQuery.addEventListener === 'function') {
            tocMediaQuery.addEventListener('change', handleMediaChange);
          } else if (typeof tocMediaQuery.addListener === 'function') {
            tocMediaQuery.addListener(handleMediaChange);
          }
          setTocCollapsed(tocMediaQuery.matches);
        } else {
          setTocCollapsed(false);
        }
      }
      const storedTheme = (localStorage.getItem(BLOG_THEME_KEY) || '').toLowerCase();
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initialTheme = storedTheme === 'light' ? 'light' : (storedTheme === 'dark' ? 'dark' : (prefersDark ? 'dark' : 'light'));
      let activeLink = null;
      let ticking = false;
      function syncEmbeddedThemes(theme) {
        document.querySelectorAll('iframe[data-sync-theme]').forEach((frame) => {
          if (frame.contentWindow) {
            frame.contentWindow.postMessage({ type: 'blog-theme', theme }, window.location.origin);
          }
        });
      }
      function applyTheme(theme) {
        const resolved = theme === 'dark' ? 'dark' : 'light';
        body.setAttribute('data-theme', resolved);
        if (themeToggle) {
          themeToggle.classList.toggle('active', resolved === 'dark');
        }
        localStorage.setItem(BLOG_THEME_KEY, resolved);
        syncEmbeddedThemes(resolved);
      }
      function setActive(link) {
        if (activeLink === link) {
          return;
        }
        if (activeLink) {
          activeLink.classList.remove('post-toc__link--active');
        }
        if (link) {
          link.classList.add('post-toc__link--active');
        }
        activeLink = link;
      }
      function updateActiveHeading() {
        if (!headingEntries.length) {
          return;
        }
        const scrollPosition = window.scrollY + 160;
        let current = headingEntries[0];
        for (const item of headingEntries) {
          if (item.target.offsetTop <= scrollPosition) {
            current = item;
          } else {
            break;
          }
        }
        setActive(current.link);
      }
      function onScroll() {
        if (ticking) {
          return;
        }
        ticking = true;
        window.requestAnimationFrame(() => {
          updateActiveHeading();
          updateReadingProgress();
          ticking = false;
        });
      }
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          closeTableOverlay();
          closeInlineNotes();
        }
      });
      enhanceTables();
      initInlineNotes();
      enhanceCodeBlocks();
      initToc();
      document.querySelectorAll('iframe[data-sync-theme]').forEach((frame) => {
        frame.addEventListener('load', () => {
          syncEmbeddedThemes(body.getAttribute('data-theme') || initialTheme);
        });
      });
      applyTheme(initialTheme);
      updateReadingProgress();
      if (themeToggle) {
        themeToggle.addEventListener('click', () => {
          applyTheme(body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
        });
      }
      if (langBtn) {
        langBtn.textContent = CURRENT_LANG === 'it' ? 'EN' : 'IT';
        if (OTHER_LANG_LINK) {
          langBtn.addEventListener('click', () => {
            localStorage.setItem(BLOG_LANG_KEY, OTHER_LANG);
            window.location.href = OTHER_LANG_LINK;
          });
        } else {
          langBtn.disabled = true;
          langBtn.classList.add('lang-btn--disabled');
        }
      }
      localStorage.setItem(BLOG_LANG_KEY, CURRENT_LANG);
      if (headingEntries.length) {
        headingEntries.sort((a, b) => a.target.offsetTop - b.target.offsetTop);
        updateActiveHeading();
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', updateReadingProgress, { passive: true });
    })();
  </script>
</body>
</html>`;
}
