# Math Lab

A self-hosted **math practice and teaching site** for contest-style training. Coaches build a course, add or import their own problems, and assign practice. Students drill by topic, take timed mock tests, and track their progress. An optional AI tutor and problem generator run through an OpenAI-compatible API.

> **No question bank is bundled.** A fresh install seeds two made-up sample problems and two sample strategy cards. Coaches add their own content with the editor or the PDF importer.

## Features

- **Practice modes:** topic drills, train modes, and timed mocks with contest-style answer sheets, per-section scoring, and configurable scoring packs (points per correct, wrong, or skipped answer, and "score through last attempted").
- **Contest packs:** Number Sense, Calculator, and Mathematics are on by default. Other subject packs (science, accounting, CS written, current events, literary criticism, social studies, spelling) can be turned on per course.
- **Content Studio:** a rich problem editor (TipTap with KaTeX and MathLive), multiple-choice/number/expression/text answers, tolerances, solutions, and per-topic how-to wikis.
- **PDF import:** upload a practice packet you have rights to use. It extracts pages, renders figures, and drafts problems (with AI) for review, with duplicate detection and image assignment.
- **Classroom tools:** courses with join codes, co-coaches, roster import, assignments, a class board with mastery maps, item analysis, meets and season calendar, team slots, and approvals.
- **Student side:** a dashboard, progress by topic, missed-item review, a shortcut library, and an AI tutor (Socratic, rate-limited).
- **Admin:** users and roles (admin, instructor, student), backup/restore of dynamic data, a feedback inbox, and a usage log.

## Stack

Next.js 15 (App Router), React 19, TypeScript, Prisma with SQLite, Auth.js (credentials), Tailwind CSS 4, KaTeX, MathLive, TipTap, Recharts, unpdf with @napi-rs/canvas for PDF rendering, and the Vercel AI SDK / OpenAI SDK pointed at xAI.

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env            # set AUTH_SECRET at minimum
npx prisma generate             # if your npm blocks install scripts
npx prisma migrate deploy
npm run db:seed                 # demo users + sample course
npm run dev                     # http://127.0.0.1:3000
```

The demo accounts are `admin`, `instructor`, and `student`, all with password `mathlab123`. The sample course join code is `MATH01`. **Change or remove these accounts before exposing the site.**

Production:

```bash
npm run build
npm start                       # binds 127.0.0.1:3000; put a reverse proxy in front
```

Set `NEXT_PUBLIC_BASE_PATH` (for example `/math-lab`) to serve under a sub-path. See `.env.example` for all settings: AI keys and models, public registration, and the feedback directory.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` / `npm start` | Production build / server |
| `npm test` | Unit tests (Node test runner + tsx) for grading, scoring, import parsing, mock assembly, recommendations |
| `npm run lint` | ESLint |
| `npm run db:migrate` / `db:seed` / `db:studio` | Prisma helpers (`db:seed:force` wipes all data first) |

## Content and rights

The app is a tool. It ships no contest problems, answer keys, or publisher content. Only import material you're allowed to use, and keep imported packets inside your own course, since each course bank is private to that course. Not affiliated with or endorsed by any contest organizer.

## Known limitations

- **Raw HTML in rendered Markdown.** `MathText` uses `rehype-raw` without sanitization. Problem text, wikis, and AI tutor replies can carry HTML into the page, so content from imports, AI output, or any staff account should be treated as trusted. Adding `rehype-sanitize` (with a KaTeX-friendly schema) is the fix.
- **No login rate limiting or lockout.** The credentials sign-in has no throttling. AI rate limits are in-memory, per process, and reset on restart.
- **Shared default passwords.** The demo seed, roster import, and "new user" forms default to one known temporary password, and there's no forced password change on first login.
- **Uploads live in `public/uploads`.** Problem images are written under `public/` at runtime. Anyone with the URL can read them, and depending on the host they may not be served until a rebuild or a static-file server is configured. Uploads are restricted to PNG, JPG, GIF, and WebP.
- **SQLite and a single process.** It's built for one school-sized instance. Long PDF imports run in the request process, and there's no job queue.
- **Dependencies need a major-version pass.** Some audit advisories remain that can only be fixed with major upgrades (Next 16, Prisma 7, KaTeX 0.19). `next-auth` is still on a v5 beta.
- **Migration history was rebuilt.** Earlier development partly used `prisma db push`. The final `sync_schema` migration brings a fresh database in line with the schema, but it isn't meant to upgrade an old database that has problems without a course.
- **Thin test coverage.** About 50 unit tests cover the pure logic (grading, scoring, import parsing, mocks). There are no tests for API routes, server actions, or access control, and no end-to-end tests.
- **Large client components.** Several screens (Content Studio, Import, Practice Player, class panels) are single 1,000+ line files with most logic inline, and `globals.css` is about 67 KB.
- **Parked LMS scaffolding.** The `/instructor/lms/*` pages and `lms-roadmap.ts` describe planned features and aren't functional.
- **The build fetches Google Fonts** (`next/font/google`), so offline builds fail.

## License

MIT
