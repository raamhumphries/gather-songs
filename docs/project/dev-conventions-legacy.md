# Development Conventions (Legacy)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ This is the OLD "development conventions" section (Code Style + Git Commit Format + Testing Checklist). The current authoritative conventions live in [../conventions/](../conventions/) (numbered #1–#22). This file is preserved as history per Convention #22.

---

### Code Style
- **File naming:** PascalCase for components, lowercase for utilities
- **Aliases:** `@/` for src root, `c/` for components, `t/` for types
- **TypeScript:** Strict mode, explicit types, `as never` for Supabase inserts
- **Error handling:** Always log to console, provide user-friendly Hebrew messages

### Git Commit Format
```
[v0.X.Y] Category: Brief description

- Detail 1
- Detail 2
```

### Testing Checklist
- [ ] Build passes: `npm run build`
- [ ] No TypeScript errors
- [ ] Mobile responsive
- [ ] RTL layout correct
- [ ] Hebrew text displays properly
- [ ] Auth flow works (login/logout)
- [ ] Storage uploads functional
- [ ] RLS policies enforced
