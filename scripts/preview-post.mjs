#!/usr/bin/env node
// Build the site and write one post's page as a single self-contained HTML
// file, suitable for publishing as a claude.ai artifact for review.
//
// Usage: node scripts/preview-post.mjs <slug-or-markdown-path> [out.html]
//   e.g. node scripts/preview-post.mjs review-tax
//        node scripts/preview-post.mjs src/content/blog/2026-09-24-review-tax.md /tmp/preview.html
//
// Never deploys anything; see AGENTS.md ("Previewing a draft for review").

import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';

const SITE = 'https://www.abigstick.com';
const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
};

const [arg, outArg] = process.argv.slice(2);
if (!arg) {
  console.error('Usage: node scripts/preview-post.mjs <slug-or-markdown-path> [out.html]');
  process.exit(1);
}

// "src/content/blog/2026-09-24-review-tax.md" -> "review-tax"
const slug = basename(arg, extname(arg)).replace(/^\d{4}-\d{2}-\d{2}-/, '');

execSync('npm run build', { cwd: ROOT, stdio: ['ignore', process.stderr, 'inherit'] });

// Post URLs are /<year>/<month>/<day>/<slug>/, with the date taken from
// frontmatter, so look the page up by slug rather than by filename date.
const matches = [];
for (const y of readdirSync(DIST).filter((d) => /^\d{4}$/.test(d)))
  for (const m of readdirSync(join(DIST, y)))
    for (const d of readdirSync(join(DIST, y, m))) {
      const page = join(DIST, y, m, d, slug, 'index.html');
      if (existsSync(page)) matches.push(page);
    }
if (matches.length !== 1) {
  console.error(`Expected one built page for slug "${slug}", found ${matches.length}.`);
  process.exit(1);
}

const dataUri = (file) =>
  `data:${MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'};base64,${readFileSync(file).toString('base64')}`;

let html = readFileSync(matches[0], 'utf8');

// Inline stylesheets. The hashed filename changes per build, so take it from the page.
html = html.replace(/<link\b[^>]*\bhref="(\/_astro\/[^"]+\.css)"[^>]*>/g, (_, href) => {
  const css = readFileSync(join(DIST, href), 'utf8');
  return `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`;
});

// Inline local images and the favicon (href or src) as data URIs.
html = html.replace(/\b(href|src)="(\/[^"]+\.(?:png|jpe?g|gif|svg|webp|avif|ico))"/gi, (match, attr, path) => {
  const file = join(DIST, decodeURI(path));
  return existsSync(file) ? `${attr}="${dataUri(file)}"` : match;
});

// Point remaining root-relative links at the live site.
html = html.replace(/\b(href|src)="\/(?!\/)/g, `$1="${SITE}/`);

const leftover = html.match(/["'(]\/_astro\/[^"')]*/g);
if (leftover) console.error(`Warning: page still references ${leftover.join(', ')}`);

// Default outside dist/ so a preview can never be synced by `make publish`.
const out = resolve(outArg ?? join(tmpdir(), `preview-${slug}.html`));
writeFileSync(out, html);
console.log(out);
