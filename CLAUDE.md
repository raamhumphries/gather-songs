# CLAUDE.md — gather-songs

Read first: the newest `CONTINUATION_PROMPT_v*.md` in the repo root, then
`docs/operational/status-board.md`.

## Rules from the operator (always)

- **Always answer in Hebrew**, in simple language. The operator is not a
  developer — explain any technical word in one line.
- **Hebrew summary — every time** (Convention #26, asked four times): when a round of work
  is done, and whenever you ask "למזג את 0.11.NN?", write a FULL summary in
  Hebrew in the chat:
  1. what changed — numbered, in plain words;
  2. what the operator needs to do (usually "כלום");
  3. what's next;
  4. the question ("**למזג את 0.11.NN?**").
  Short replies to bot / CI events still end with a one-line Hebrew note of
  what is waiting. Never English only, never a status line only.
- Merge only after an explicit "yes" from the operator, one PR at a time.
- Don't push the operator to do operator tasks (OT-*); they are deferred.
- Don't show a feature to someone who can't use it.
