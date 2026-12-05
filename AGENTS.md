## Project

A Big Stick (`www.abigstick.com`) is a personal coding blog built with [Astro](https://astro.build) v5, Tailwind CSS v4, and React v19. It deploys as a static site to Google Cloud Storage.

## Commands

```bash
npm run dev      # Start local dev server
npm run build    # Build static site into dist/
npm run preview  # Preview built site
make publish     # Build + sync dist/ to GCS (deploys to production)
```

## Architecture

**Content** lives in `src/content/blog/` as Markdown files named `YYYY-MM-DD-slug.md`. The schema is defined in `src/content.config.ts` (title, description, date, tags — all required).

**Routing** is fully static — all pages use `getStaticPaths()` at build time:

- `src/pages/[year]/[month]/[day]/[slug].astro` — individual posts (slug strips the date prefix from the filename)
- `src/pages/tags/[tag].astro` — tag-filtered listings
- `src/pages/page/[page].astro` — paginated home (page 2+)
- `src/pages/feed.xml.ts` — RSS feed

**Layouts**: `BaseLayout.astro` wraps all pages (header, nav, footer). `PostLayout.astro` extends it with prose styling for blog posts.

## Previewing a draft for review

To get Andrew's comments on a draft post, publish it as a private claude.ai artifact instead of deploying it. **Never run `make publish` for a preview**; it deploys to production.

1. Write the post in `src/content/blog/YYYY-MM-DD-slug.md`.
2. Run `npm run preview-post -- <slug-or-markdown-path> [out.html]` (`scripts/preview-post.mjs`). It builds the site and writes the post's page as one self-contained HTML file, since an artifact can't load the site's own files: CSS inlined, favicon and local images as data URIs, other root-relative links pointed at `https://www.abigstick.com`, Google Fonts left as-is. It prints the output path, which defaults to the OS temp dir (never `dist/`).
3. Publish that file with the claude-artifacts `publish_files` tool, served as `index.html`, titled `Preview: <post title>`. Give Andrew the link.
4. Read his feedback with `read_comments` / `read_all_comments` (`reply_comment`, `resolve_comment` as needed). Edit the markdown, rerun step 2, and republish to the **same** artifact with `publish_files` plus its `slug` and `base_version`. Don't create a new artifact per revision.
