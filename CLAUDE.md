# CLAUDE.md — Gather Songs

@AGENTS.md

## The product

**Gather Songs** (gather-songs.com) is a social network for Israeli music
creators: singers, songwriters, composers, producers, musicians. Members
upload songs (a file or a Suno / YouTube / Spotify link), react with
suggestions that can carry audio or video, rate, chat in real time, find
partners on a map and in a partner search, and record what they agreed on a
song. Hebrew first (RTL), English under `/en`. It is live, with real members.

- Product spec: [`specs/product.md`](./specs/product.md) · screens and
  navigation: [`specs/stage-1.md`](./specs/stage-1.md) · checks run:
  [`specs/stage-1-checks.md`](./specs/stage-1-checks.md)
- Where everything else lives: [`.ai-context.md`](./.ai-context.md) →
  [`docs/INDEX.md`](./docs/INDEX.md). Current state and what's next:
  [`docs/operational/status-board.md`](./docs/operational/status-board.md) and
  the newest `CONTINUATION_PROMPT_v*.md`.

## Run it

```bash
cp .env.local.example .env.local   # fill in the Supabase URL + anon key
npm install
npm run dev                         # http://localhost:3000
```

Checks: `npx tsc --noEmit` · `npm run lint` · `npm test` · `npm run build`.
`npm run build:cloudflare` cannot run on the owner's machine (a Hebrew
character in the path breaks the copy step); production is built by
Cloudflare Workers Builds when `main` changes. **Merging to `main` publishes.**

## How we work — every feature or fix

1. **Branch.** One branch per feature or fix, named for the change
   (`claude/<what-it-does>`). Never commit straight to `main`.
2. **Spec first.** Before code, write what is being built: goal, in scope /
   out of scope, user scenarios including the error case, technical
   requirements, and acceptance criteria that can be answered yes / no, each
   with the action that checks it. A small change: in the PR description. A
   feature: `docs/design/<feature>.md`. A course stage: `specs/stage-N.md`.
   When a requirement changes, update the spec first, then the code.
3. **Plan, then wait.** Read the files involved and propose a plan: which
   files change and how. Ask the owner when a decision is theirs (product
   behaviour, anything that costs money, anything on the map — Convention
   #27). Do not start implementing an unapproved plan for a feature.
4. **Implement** the approved plan, nothing beyond it. Before splitting or
   rewriting a large file, write a test that locks its current behaviour and
   keep it passing unchanged.
5. **Verify against the acceptance criteria** yourself: tsc, lint (0 errors),
   tests, `npm run build`, and for UI a real browser at phone (390 px) and
   desktop width, in Hebrew and English. Say what you could not check.
6. **Review** with the `code-reviewer` subagent
   (`.claude/agents/code-reviewer.md`) on the branch's diff. Fix every
   finding or answer why not; after a significant fix, review again.
7. **Document** per Convention #23 (`docs/conventions/documentation.md`):
   the changelog entry, the status board, deferred work, a root-cause entry
   for a bug, a new convention if a pattern emerged.
8. **Commit, PR, merge.** Clear commit messages. Open a Pull Request; merge
   it into `main` only after the checks pass and the owner said yes. The
   project squash-merges **on purpose** (Convention #33) with the PR number in
   the subject (`v0.11.NNN — <item>: <summary> (#NN)`): each PR is one commit
   on `main` — one release, one deploy — and the PR keeps the branch's history.
   Never merge with a merge commit.

## Rules that are easy to break

- **Talk to the owner in Hebrew.** Code, commit messages and most docs stay
  in English.
- **Product principles — don't change them without the owner** (reasons in
  `specs/product.md` §6). Every song has one owner, and every collaboration is
  one-to-one: the agreement and the credit are between the owner and one
  professional. So: no community groups, no group agreements, no group chat.
  Songs are rated 1–5 stars, not Liked — most are works in progress, and a
  rating can move as the song improves.
- **Database changes are run by the owner, never from a session.** Each one is
  a new `db/mNNN_*.sql` (re-runnable and in one transaction —
  `src/test/migration-idempotency.test.ts` checks the first) plus a
  step-by-step guide in `docs/operator-tasks/`, and the app must keep working
  before it runs. The guide number is not the file number.
- **RLS is the authorisation layer** (the browser talks to Supabase with the
  anon key). Every new table gets policies; anything that writes another
  member's row runs in a `SECURITY DEFINER` function with a fixed
  `search_path` (Convention #25). A stored file is exactly as private as the
  row it belongs to (Convention #32).
- **No end-to-end test suite — on purpose.** Test what matters: logic, the
  render of complex components, permissions, migrations; walk whole flows in
  a real browser before merging. Don't add an E2E framework.
- **Don't trust a status line in the docs** — check the data or the code
  before repeating it (Convention #30).
- No secrets in the repo: keys live in `.env.local` (git-ignored) and in the
  Cloudflare / Supabase dashboards.
