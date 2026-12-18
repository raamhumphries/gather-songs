# 📚 docs/INDEX.md — Where to look, when to look there

> **Purpose**: this is the entry point for anyone (human or AI) opening
> the project. It tells you which file to open for a given question,
> so you don't have to grep the whole repo. Every file linked below is
> topic-focused and readable on its own; the map here is the glue.
>
> **Last restructured**: v0.11.82 (2026-07-17). Before v0.11.82, most
> of this content lived inside a single ~200 KB `.ai-context.md` at the
> repo root. That file is now a slim redirector — see it if a session
> starts with "read .ai-context.md".

---

## 🚨 Read these FIRST at the start of any session

If you're an AI starting a fresh session, read these files in
this order — they're the smallest and highest-signal:

0. **[operational/status-board.md](./operational/status-board.md)** — v0.11.86: one screen of done / Claude-can-do-next / waiting-on-operator (Convention #24). Start here.
1. **[operational/open-issues.md](./operational/open-issues.md)** — what's currently blocked and why.
2. **[operational/deferred-work.md](./operational/deferred-work.md)** — what's queued for future releases.
3. **[changelog/INDEX.md](./changelog/INDEX.md)** — the last 10 releases in one-liners.

That's ~10 KB of reading and gives you the "state of the project"
without spending your context budget on reference docs you may not
need for the current task.

---

## 🗺️ Find-what-you-need map

### "I'm about to touch auth, RLS, storage, or user data"

Read these before writing any query or policy:

- **[operational/permission-model.md](./operational/permission-model.md)** — the three user tiers + Tier 2.5 (`profile_private`) + how to gate a new action.
- **[operational/storage-buckets.md](./operational/storage-buckets.md)** — which bucket is public/private, who can INSERT/UPDATE/SELECT/DELETE.
- **[project/security.md](./project/security.md)** — the RLS policies at a glance.
- **[root-cause-log/INDEX.md](./root-cause-log/INDEX.md)** — check §0.11.74-A before touching `profiles` RLS specifically.

### "I need to add a new page, component, or route"

- **[operational/component-map.md](./operational/component-map.md)** — which folder holds what (`src/c/sng/`, `src/c/lay/`, etc.).
- **[project/structure.md](./project/structure.md)** — full folder layout.
- **[project/feature-tour.md](./project/feature-tour.md)** — every feature the site has, with its files (split out of `FOR_COURSE_MENTOR.md`, Convention #22).
- **[conventions/INDEX.md](./conventions/INDEX.md)** — the 22 established patterns (naming, RTL, tests, etc.).
- **[project/design-system.md](./project/design-system.md)** — glassmorphic dark tokens, `<LLink>`, spacing, mobile-first.

### "I'm working on SEO / metadata / hreflang / OG images"

- **[conventions/seo-metadata.md](./conventions/seo-metadata.md)** — Conventions #14–#18 cover the full SEO surface.
- **[root-cause-log/INDEX.md](./root-cause-log/INDEX.md)** — §0.11.69-A (openGraph not deep-merged), §0.11.73-A/B (OG File Convention pitfalls), §0.11.72-A (i18n config not supported in App Router).

### "I need to add a database migration"

- **[conventions/deployment-domain.md](./conventions/deployment-domain.md)** — Convention #19 (two-table UPDATE via RPC).
- **[operational/permission-model.md](./operational/permission-model.md)** — check if the new table needs its own tier.
- Look at existing `db/m*.sql` files for the idempotent + atomic pattern.

### "What's planned next, and why?"

- **[design/ui-improvements.md](./design/ui-improvements.md)** — verified findings + plan for the map, profile page, ratings, UI pass.
- **[design/contract-builder.md](./design/contract-builder.md)** — the contract questionnaire design + open questions.
- **[operator-tasks/WORKDAY.md](./operator-tasks/WORKDAY.md)** — the operator's batch day: every pending task and decision in order, Hebrew, with checkboxes.
- **[design/rights-record.md](./design/rights-record.md)** — declared intent (user default + per song), song collaborators, the append-only rights log, and the **free RFC 3161 timestamp decision** (R-0 … R-6).
- **[design/song-behind.md](./design/song-behind.md)** — "Behind the song" (BH-1, v0.11.141): the story of a song + explanations anchored to the text of its lines; how it fits versions, a writer's lyrics (m023) and the roadmap (chords, sing-along).
- **[design/song-covers.md](./design/song-covers.md)** — generated covers for songs without an image: colour family by genre, one of nine music-inspired styles by song id (CV-1, v0.11.132), and the spec for stage 2 where the owner picks the style (CV-2).

### "What does the operator still need to do?"

- **[operational/status-board.md](./operational/status-board.md)** — the 👤 table, with IDs (`OT-N`).
- **[operator-tasks/](./operator-tasks/)** — one permanent step-by-step guide per operator task (Hebrew + English).

### "I'm debugging a specific bug"

- **[root-cause-log/INDEX.md](./root-cause-log/INDEX.md)** — every documented bug has a `§0.11.NN-X` entry with reproducer + fix.
- **[operational/open-issues.md](./operational/open-issues.md)** — check if it's a known non-code issue (like Google OAuth needing consent-screen configuration).

### "I need to understand what a release did"

- **[changelog/INDEX.md](./changelog/INDEX.md)** — quick titles + dates.
- **[changelog/](./changelog/)** — one file per release with full detail.

### "What's the tech stack? Where's Supabase configured?"

- **[project/tech-stack.md](./project/tech-stack.md)** — Next.js 15 + Supabase + Cloudflare Workers via OpenNext.
- **[project/deployment.md](./project/deployment.md)** — how releases actually ship.
- **[project/database.md](./project/database.md)** — schema summary + enums + buckets at a glance.

### "How do I write a new project rule?"

- Add it as a section under **[conventions/](./conventions/)**, pick the topical file (or create a new one).
- Number it as the next in sequence (Conventions are numbered #1–#24 currently).
- Update **[conventions/INDEX.md](./conventions/INDEX.md)** with the one-liner + link.
- Convention #22 (v0.11.82) documents the "history is split, not shortened" rule that shaped this structure.

---

## 📂 Full directory listing

```
docs/
├── INDEX.md                            ← this file, master map
│
├── project/                            ← relatively static reference
│   ├── overview.md                     Product summary + audience
│   ├── tech-stack.md                   Frameworks + versions
│   ├── structure.md                    src/ folder layout
│   ├── database.md                     Schema summary + enums + buckets
│   ├── security.md                     RLS at a glance
│   ├── design-system.md                Glassmorphic dark, tokens, RTL
│   └── deployment.md                   Cloudflare Workers via OpenNext
│
├── operational/                        ← current-state, changes often
│   ├── permission-model.md             Guest / Auth / Owner tiers + Tier 2.5
│   ├── storage-buckets.md              Public/Private matrices
│   ├── component-map.md                Where each folder's files live
│   ├── status-board.md                 Done / next (Claude) / waiting (operator) — v0.11.86
│   ├── open-issues.md                  Non-code blockers
│   └── deferred-work.md                What's queued for future releases
│
├── design/                             ← v0.11.88: plans waiting on decisions
│   ├── ui-improvements.md              Map, profile 2.0, ratings, UI pass (U-1…U-5)
│   ├── contract-builder.md             Toggle questionnaire for contracts (K-0…K-4)
│   └── song-covers.md                  Generated covers for songs without an image (CV-1, CV-2)
│
├── operator-tasks/                     ← v0.11.86: permanent guides for 👤 tasks
│   ├── OT-1-email-delivery-resend.md   Resend + DNS + Supabase SMTP
│   ├── OT-2-google-oauth-publish.md    Google sign-in for everyone
│   └── OT-3-test-supabase-project.md   Test project for the 16 skipped tests
│
├── conventions/                        ← established patterns (24 rules)
│   ├── INDEX.md                        One-liner per convention with link
│   ├── core.md                         Conventions #1–#9 (foundational)
│   ├── ui-a11y-rtl.md                  Conventions #10, #13 (visual + a11y)
│   ├── seo-metadata.md                 Conventions #14–#18 (search surface)
│   ├── deployment-domain.md            Conventions #11, #12, #19, #20
│   ├── monitoring.md                   Convention #21 (Sentry browser-only)
│   └── documentation.md                Conventions #22, #23, #24
│
├── root-cause-log/                     ← every documented incident
│   ├── INDEX.md                        Chronological one-liner per §
│   └── entries.md                      Full case studies, H2 anchors
│
└── changelog/                          ← release history
    ├── INDEX.md                        Version → title + date map
    ├── v0-11-82.md                     THIS release (docs reorg)
    ├── v0-11-81.md                     Profile OG images
    ├── v0-11-80.md                     Error monitoring
    ├── ... (through v0-11-72)
    └── archived/
        ├── README.md                   What's in here + why
        ├── 2026-q2-quick-index.md      Rows 0.11.71 → 0.11.25
        ├── historical-hotfixes.md      Deep case studies pre-0.11.60
        └── pre-0-11-60.md              45 releases, 0.11.15 → 0.11.59
```

---

## 🎯 The rule this structure enforces

Everything is split by TOPIC, not by chronology. A file talks about
ONE thing. When you have a question, the map above points you to
one place, you open one file, and you have a coherent answer.

The corollary — captured formally as **Convention #22** (see
[conventions/documentation.md](./conventions/documentation.md)) — is:
history is never shortened for space; when a file grows too large, it
gets split into topic-focused pieces with a clear index. The archives
under `changelog/archived/` demonstrate this — no historical release
detail was deleted during any restructure; it just moved to a
navigable location.
