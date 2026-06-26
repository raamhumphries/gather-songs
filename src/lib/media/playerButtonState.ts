// ============================================================
// playerButtonState (0.11.78)
//
// Pure helper that derives the visible state of the Listening
// Mode play/pause button from the underlying media-controller
// state. Extracted into its own file so the contract can be
// pinned by unit tests in `src/test/player-button-state.test.ts`.
//
// Why this exists:
//
//   Before v0.11.78 the button's icon + disabled state were
//   inlined into `ListeningMode.tsx`'s JSX. A user-reported bug
//   surfaced a class of state-leak failures where `resolving` or
//   `isLoading` could get stuck true (see Root-Cause Log
//   §0.11.78-A for the two specific leaks fixed in the same
//   release). The previous logic then locked the user out of
//   pausing an audibly-playing song because the button was
//   simultaneously (a) showing a spinner instead of the pause
//   icon, and (b) disabled by the loading flags.
//
//   The hardened rule encoded here is straightforward:
//
//     If the song is audibly playing (`isPlaying=true`), the
//     button ALWAYS shows the Pause icon AND is enabled — even
//     if our internal loading flags suggest otherwise. That
//     matches the user's mental model ("I hear audio → pressing
//     the button stops it") and is robust to upstream state
//     glitches.
//
//     Otherwise, the spinner shows iff EITHER `resolving` (we're
//     signing a storage URL for a native uploaded file) or
//     `isLoading` (the media controller hasn't reported a ready
//     player yet) is true, AND we have a source resolved. If we
//     don't have a playable source at all, the button is also
//     disabled and shows the (inert) Play icon as the empty
//     state.
//
// This file is pure — no React, no DOM, no async. Safe to
// import from anywhere, including unit tests.
// ============================================================

export type PlayButtonIcon = 'play' | 'pause' | 'loader'

export interface PlayButtonStateInput {
  /** Is the underlying media driver currently audibly playing? */
  isPlaying: boolean
  /** Is the parent component currently signing a Supabase storage URL? */
  resolving: boolean
  /** Is the media controller hook currently waiting on driver init? */
  isLoading: boolean
  /** Do we have a non-null resolvedSource to play? */
  hasPlayableNow: boolean
}

export interface PlayButtonStateOutput {
  icon: PlayButtonIcon
  disabled: boolean
}

/**
 * Derive the play/pause button's visible state from the
 * controller's state flags.
 *
 * Contract (pinned by tests):
 *
 *   - `isPlaying=true` ALWAYS wins for icon (Pause) and ALWAYS
 *     produces `disabled=false` provided we still have a source.
 *     This is the bug-resilience guarantee — the user must be
 *     able to pause an audibly-playing song regardless of any
 *     loading state.
 *
 *   - `!isPlaying && (resolving || isLoading)` shows the loader
 *     icon AND disables the button. The user has nothing to do
 *     here — wait for the load.
 *
 *   - `!isPlaying && !resolving && !isLoading` shows the Play
 *     icon. Disabled only if no source is resolved yet.
 */
export function derivePlayButtonState(
  input: PlayButtonStateInput,
): PlayButtonStateOutput {
  // Audibly-playing songs are ALWAYS pausable — that's the
  // bug-resilience guarantee. Even if upstream state has a
  // leak (e.g. stuck `resolving` from a race condition),
  // the user retains control of the audio they hear.
  if (input.isPlaying) {
    return {
      icon: 'pause',
      // `hasPlayableNow` should always be true while isPlaying,
      // but we still gate on it for type-safety / future-proofing.
      // If somehow false, disable so the click target stops the
      // (impossible) playback gracefully via the underlying pause().
      disabled: !input.hasPlayableNow,
    }
  }

  // Not playing. Show loader if anything is in flight.
  if (input.resolving || input.isLoading) {
    return {
      icon: 'loader',
      disabled: true,
    }
  }

  // Not playing, nothing loading — show the Play icon. Enabled
  // iff we have a source ready to play.
  return {
    icon: 'play',
    disabled: !input.hasPlayableNow,
  }
}
