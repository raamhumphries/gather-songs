/**
 * src/test/player-button-state.test.ts (v0.11.78)
 *
 * Unit tests for `derivePlayButtonState()` from
 * `src/lib/media/playerButtonState.ts`.
 *
 * # The contract being tested
 *
 * The Listening Mode play/pause button is governed by four
 * controller-state flags: `isPlaying`, `resolving`, `isLoading`,
 * and `hasPlayableNow`. The pure helper turns those four flags
 * into two outputs: which icon to render (`'play' | 'pause' |
 * 'loader'`) and whether the button should be disabled.
 *
 * # Why test this function specifically
 *
 * v0.11.78 fixed a user-reported bug ("PLAY button becomes
 * spinner instead of Pause; can't stop playback") which had two
 * root causes:
 *
 *   1. A state leak in the resolving effect (signing URL flag
 *      could stay true after rapid track switches across
 *      native↔non-native).
 *   2. The button's own logic showed the spinner — and disabled
 *      the click — based purely on `(resolving || isLoading)`,
 *      with no exception for `isPlaying`. That meant ANY upstream
 *      bug producing a stuck loading flag would lock the user
 *      out of pausing.
 *
 * The fix to (2) was to make the button display logic
 * `isPlaying`-first: if the song is audibly playing, the user
 * gets the Pause icon and an enabled click target, period.
 *
 * Pinning this contract with a dedicated test file means future
 * refactors of ListeningMode (planned in v0.11.79 — file splitting)
 * can refactor without accidentally regressing this guarantee.
 * If anyone ever tries to "simplify" the icon expression back to
 * "show spinner when any flag says loading", the test will fail
 * loudly.
 */
import { describe, it, expect } from 'vitest'
import { derivePlayButtonState } from '@/lib/media/playerButtonState'

describe('derivePlayButtonState', () => {
  describe('isPlaying=true ALWAYS shows Pause and is enabled', () => {
    // These tests pin the bug-resilience guarantee: regardless
    // of any upstream loading-flag state, an audibly-playing
    // song can always be paused. This is the user's mental
    // model ("I hear audio → press button → audio stops"); the
    // button must honour that even if the loading flags lie.

    it('shows Pause when playing with no loading flags', () => {
      expect(
        derivePlayButtonState({
          isPlaying: true,
          resolving: false,
          isLoading: false,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'pause', disabled: false })
    })

    it('shows Pause (NOT loader) when playing while resolving is leaked-true', () => {
      // This is the regression test for the v0.11.78 bug.
      // Pre-fix: would return { icon: 'loader', disabled: true }.
      // Post-fix: returns { icon: 'pause', disabled: false }.
      expect(
        derivePlayButtonState({
          isPlaying: true,
          resolving: true,
          isLoading: false,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'pause', disabled: false })
    })

    it('shows Pause (NOT loader) when playing while isLoading is leaked-true', () => {
      // Same regression but for the OTHER stuck flag (YouTube
      // onError firing before onReady, etc).
      expect(
        derivePlayButtonState({
          isPlaying: true,
          resolving: false,
          isLoading: true,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'pause', disabled: false })
    })

    it('shows Pause (NOT loader) when playing with BOTH loading flags stuck true', () => {
      // Belt-and-braces: even if both flags somehow stick true,
      // the user keeps control of audible playback.
      expect(
        derivePlayButtonState({
          isPlaying: true,
          resolving: true,
          isLoading: true,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'pause', disabled: false })
    })
  })

  describe('!isPlaying with loading flags shows Loader and is disabled', () => {
    it('shows Loader when resolving (signing URL)', () => {
      expect(
        derivePlayButtonState({
          isPlaying: false,
          resolving: true,
          isLoading: false,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'loader', disabled: true })
    })

    it('shows Loader when isLoading (driver init)', () => {
      expect(
        derivePlayButtonState({
          isPlaying: false,
          resolving: false,
          isLoading: true,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'loader', disabled: true })
    })

    it('shows Loader when both loading flags are true', () => {
      expect(
        derivePlayButtonState({
          isPlaying: false,
          resolving: true,
          isLoading: true,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'loader', disabled: true })
    })

    it('disables (but still shows Loader) when no source is resolved yet', () => {
      // hasPlayableNow=false during loading shouldn't change the
      // icon — still loading, still spinner. Disabled either way.
      expect(
        derivePlayButtonState({
          isPlaying: false,
          resolving: true,
          isLoading: false,
          hasPlayableNow: false,
        }),
      ).toEqual({ icon: 'loader', disabled: true })
    })
  })

  describe('!isPlaying with no loading shows Play', () => {
    it('shows Play and is enabled when ready', () => {
      expect(
        derivePlayButtonState({
          isPlaying: false,
          resolving: false,
          isLoading: false,
          hasPlayableNow: true,
        }),
      ).toEqual({ icon: 'play', disabled: false })
    })

    it('shows Play but is disabled when no source yet', () => {
      // Empty queue / pre-resolve state. The button is visible
      // (Play icon, dimmed style applied by the JSX layer) but
      // clicking it would do nothing, so disable.
      expect(
        derivePlayButtonState({
          isPlaying: false,
          resolving: false,
          isLoading: false,
          hasPlayableNow: false,
        }),
      ).toEqual({ icon: 'play', disabled: true })
    })
  })
})
