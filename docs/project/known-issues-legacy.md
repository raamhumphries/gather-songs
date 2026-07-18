# Known Issues & Fixes (Legacy)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ This section captures legacy issues (from v0.11.15–v0.11.16 era). Current active issues live in [../operational/open-issues.md](../operational/open-issues.md); documented bugs with root cause analysis live in [../root-cause-log/](../root-cause-log/). This file is preserved as history per Convention #22.

---

### Issue #34: Upload Song Error (FIXED v0.11.16)

**Problem:** Users received generic error "An error occurred, please try again" without details.

**Root Causes:**
1. No console logging for debugging
2. Generic error messages
3. No pre-upload validation
4. No graceful degradation if partial upload fails

**Solution:** `UploadSongForm_FIXED.tsx`
- ✅ Detailed console logging at each step
- ✅ Specific error messages per failure type
- ✅ Pre-upload file size/type validation
- ✅ Graceful degradation (continue if audio upload fails after song creation)
- ✅ Better error UI display

**Diagnostic Tools:**
- `DEBUG_GUIDE.md` — Comprehensive troubleshooting guide
- `diagnostic.sql` — Automated SQL health check script

**Common Upload Failures:**
1. Storage buckets not created (40%)
2. RLS policies not run (30%)
3. Profile not created (15%)
4. Environment variables incorrect (10%)
5. File size/type validation (5%)
