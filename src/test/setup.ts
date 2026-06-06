/**
 * src/test/setup.ts (v0.11.77)
 *
 * Vitest global setup. Runs once per test process before any test file.
 *
 * Current contents are minimal — `happy-dom` already provides window,
 * document, and basic DOM APIs without needing config. As the test
 * suite grows we'll add:
 *   - Supabase client mocks (when we start exercising data layer)
 *   - Next.js router mocks (for `useRouter`-dependent components)
 *   - Realtime channel mocks (for the Navbar subscription tests)
 *
 * For v0.11.77 we don't import any of those because no test
 * currently needs them — adding them eagerly would risk hiding bugs
 * (a stubbed mock that doesn't match the real shape is worse than
 * no mock at all).
 */
import { vi, beforeEach } from 'vitest'

// Reset all vi.fn() mocks between tests so state can't leak across
// boundaries. Inexpensive; pays for itself the first time we add a
// test that touches a shared module.
beforeEach(() => {
  vi.clearAllMocks()
})
