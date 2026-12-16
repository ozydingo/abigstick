## Project

A Big Stick (`www.abigstick.com`) is a personal coding blog built with [Astro](https://astro.build) v5, Tailwind CSS v4, and React v19. It deploys as a static site to Firebase Hosting (GCP project `enhanced-optics-219215`).

## Commands

```bash
npm run dev      # Start local dev server
npm run build    # Build static site into dist/
npm run preview  # Preview built site
make publish     # Build + firebase deploy (deploys to production)
```

## Architecture

**Content** lives in `src/content/blog/` as Markdown files named `YYYY-MM-DD-slug.md`. The schema is defined in `src/content.config.ts` (title, description, date, tags — all required).

**Routing** is fully static — all pages use `getStaticPaths()` at build time:

- `src/pages/[year]/[month]/[day]/[slug].astro` — individual posts (slug strips the date prefix from the filename)
- `src/pages/tags/[tag].astro` — tag-filtered listings
- `src/pages/page/[page].astro` — paginated home (page 2+)
- `src/pages/feed.xml.ts` — RSS feed

**Layouts**: `BaseLayout.astro` wraps all pages (header, nav, footer). `PostLayout.astro` extends it with prose styling for blog posts.

## Writing style

The voice and style guide for posts is `.claude/skills/new-post/SKILL.md`. Follow it for any post you draft or edit, including its "Things to avoid" list: no engagement-bait teasers, and get to the point.

## Reviewing a draft

Andrew reviews drafts by editing a Claude Doc directly; he usually knows the exact wording he wants. **Never run `make publish` for a review**; it deploys to production.

1. Write the post in `src/content/blog/YYYY-MM-DD-slug.md`.
2. Create a Claude Doc with the docs connector, named `Draft: <post title>`. Its markdown is the post's `# <title>`, the byline, a `**Description:** <description>` line, then the post body as-is. The date and tags stay in the frontmatter only. Give Andrew the link.
3. Keep the doc's `rev` from the create ack as your bookmark.
4. When Andrew says he's done editing, read only what changed: `read` the doc body with `{"kind":"view","sinceRev":<bookmark>}`. Copy his edits into the markdown word for word, and update the bookmark. Don't re-export or re-read the whole doc.
5. Answer comments he sends to Claude in the doc's own comment thread, as the docs connector describes.
6. Rebuild (`npm run build`), commit, and push the post branch.

Gotcha: the doc's Markdown export escapes `~` in headings as `\~`; drop the backslash.

To see the post rendered with the site's styles, only when asked: run `npm run preview-post -- <slug-or-markdown-path> [out.html]` (`scripts/preview-post.mjs`). It writes the post page as one self-contained HTML file to the OS temp dir: CSS inlined, favicon and local images as data URIs, other links pointed at `https://www.abigstick.com`. Publish that file as a private claude.ai artifact with the claude-artifacts `publish_files` tool, served as `index.html`. Republish revisions to the same artifact using its `slug` and `base_version`.
