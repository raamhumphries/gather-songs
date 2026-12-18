// ============================================================
// GATHER SONGS — TypeScript Database Types
// Auto-aligned with supabase/schema.sql
// ============================================================

export type SongType = 'complete_song' | 'lyrics_only' | 'melody_only'
export type ReadinessType = 'draft' | 'in_progress' | 'demo' | 'ready'
export type ContractType = 'A' | 'B' | 'C' | 'D' | 'E'
export type SuggestionType = 'text' | 'audio' | 'video' | 'link' | 'file'
// 0.11.43 — Song production checklist item status.
export type ChecklistStatus = 'pending' | 'in_progress' | 'done'
export type NotificationType =
  | 'new_suggestion'
  | 'new_rating'
  | 'new_message'
  | 'song_saved'
  | 'new_follower'
  | 'new_creator_review'   // 0.11.42 — someone reviewed your creator profile
  | 'new_lyrics_version'   // 0.11.95 — someone published a version of your lyrics (m023)
  | 'agreement_request'    // 0.11.121 — you were named partner on an agreement (m027)
  | 'agreement_response'   // 0.11.121 — the partner approved / commented (m027)
  | 'storage_warning'      // 0.11.135 — the operator: file space 70% / 90% / full (m032)

// ─── Database shape (matches Supabase tables) ──────────────

/**
 * v0.11.74 — `profiles` now holds ONLY public-by-design columns.
 * Sensitive data (phone, email_public, phone_public, map_lat,
 * map_lng, map_location_label) moved to `profile_private`. The
 * public-readable `public_map_creators` view exposes lat/lng
 * conditionally on `show_on_map`. See db/m018_profiles_rls_hardening.sql.
 */
export interface Profile {
  id: string
  username: string
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  city: string | null
  website_url: string | null
  youtube_url: string | null
  spotify_url: string | null
  instagram_url: string | null
  soundcloud_url: string | null
  // Map opt-in flag (the coords themselves live in profile_private)
  show_on_map: boolean
  // Creator review aggregates (0.11.42) — kept in sync by
  // update_creator_review_stats() trigger on creator_reviews.
  average_review: number | null
  review_count: number
  created_at: string
  updated_at: string
}

/**
 * v0.11.74 — owner-only mirror of sensitive profile data. 1:1 with
 * profiles.id. RLS restricts all reads + writes to auth.uid() = id.
 * Updates that change both `profiles.show_on_map` AND any of these
 * fields must go through the RPC `update_my_map_location` so the
 * two-table UPDATE is atomic.
 */
export interface ProfilePrivate {
  id: string
  phone: string | null
  email_public: boolean
  phone_public: boolean
  map_lat: number | null
  map_lng: number | null
  map_location_label: string | null
  created_at: string
  updated_at: string
}

/**
 * v0.11.74 — public read surface for the /map page. Backed by the
 * `public_map_creators` view which JOINs profiles + profile_private
 * and exposes lat/lng only for opt-in users (show_on_map = true).
 * Expertise + looking-for tags arrive as TEXT[] arrays (aggregated
 * inside the view).
 */
export interface PublicMapCreator {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  // String due to PostgREST DECIMAL → string serialization; coerce
  // to Number() at the call site before passing to Leaflet.
  map_lat: number | string
  map_lng: number | string
  map_location_label: string | null
  expertise_tags: string[]
  looking_for_tags: string[]
}

export interface ProfileExpertiseTag {
  id: string
  profile_id: string
  tag: string
  created_at: string
}

export interface ProfileLookingForTag {
  id: string
  profile_id: string
  tag: string
  created_at: string
}

export interface Song {
  id: string
  owner_id: string
  title: string
  description: string | null
  song_type: SongType
  readiness: ReadinessType
  genre: string | null
  duration_seconds: number | null
  lyrics: string | null
  // 0.11.63 — BCP-47 language tag for the lyric body (e.g. 'he',
  // 'en', 'ar'). NULL = unknown, in which case <pre> inherits
  // <html lang>. See db/m017_song_lyrics_lang.sql.
  lyrics_lang: string | null
  contract_type: ContractType
  youtube_url: string | null
  spotify_url: string | null
  // 0.11.50 — Suno is now TWO columns: suno_url is the song-page
  // URL (used by the "פתח ב-Suno" link), suno_embed_url is the
  // iframe src (used by the in-page player). Both nullable.
  // See db/m016_song_suno_embed_url.sql for the rationale.
  suno_url: string | null
  suno_embed_url: string | null
  // 0.11.95 — the song whose lyrics this song uses (m023); absent
  // until the operator runs it (OT-10).
  lyrics_source_song_id?: string | null
  // 0.11.118 — the open call on the song (m025); absent until the
  // operator runs it (OT-12). See src/lib/openCall.ts.
  open_call_roles?: string[] | null
  open_call_note?: string | null
  open_call_at?: string | null
  cover_url: string | null
  // 0.11.133 — the owner's choice of generated cover (m031); absent until
  // the operator runs it (OT-18). NULL / 0 = automatic. See src/lib/covers.
  cover_style?: string | null
  cover_variant?: number | null
  /** v0.11.149 (A11Y-1, m037) — the uploaded cover's description; absent before m037. */
  cover_alt?: string | null
  is_public: boolean
  play_count: number
  average_rating: number | null
  rating_count: number
  created_at: string
  updated_at: string
}

export interface SongFile {
  id: string
  song_id: string
  owner_id: string
  file_path: string
  file_name: string
  file_type: string
  file_size_bytes: number
  is_primary: boolean
  created_at: string
}

export interface SongTag {
  id: string
  song_id: string
  tag: string
  created_at: string
}

export interface SongRating {
  id: string
  song_id: string
  rater_id: string
  rating: number
  created_at: string
  updated_at: string
}

export interface SongSave {
  id: string
  song_id: string
  user_id: string
  created_at: string
}

export interface SongSuggestion {
  id: string
  song_id: string
  author_id: string
  suggestion_type: SuggestionType
  content: string | null
  file_path: string | null
  file_name: string | null
  file_type: string | null
  file_size_bytes: number | null
  is_deleted: boolean
  created_at: string
  updated_at: string
}

export interface Message {
  id: string
  sender_id: string
  recipient_id: string
  content: string
  is_read: boolean
  read_at: string | null
  sender_deleted: boolean
  recipient_deleted: boolean
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  type: NotificationType
  title: string
  body: string | null
  reference_id: string | null
  reference_type: string | null
  is_read: boolean
  created_at: string
}

// ─── Extended / Joined types ───────────────────────────────

export interface SongWithProfile extends Song {
  profiles: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>
  song_tags: SongTag[]
  song_files: SongFile[]
  /** v0.11.150 (CRS-2) — present only when the query asked for
   *  `SUGGESTION_COUNT_EMBED` (src/lib/songCardStats.ts). */
  suggestion_count?: { count: number }[] | null
}

export interface SongWithDetails extends SongWithProfile {
  song_suggestions: (SongSuggestion & {
    profiles: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>
  })[]
  user_rating?: number | null
  user_saved?: boolean
}

export interface ProfileWithTags extends Profile {
  profile_expertise_tags: ProfileExpertiseTag[]
  profile_looking_for_tags: ProfileLookingForTag[]
}

export interface MapCreator {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  map_lat: number
  map_lng: number
  map_location_label: string | null
  expertise_tags: string[]
  looking_for_tags: string[]
  /** v0.11.119 — open calls on this creator's public songs (m025);
   *  absent before the migration or when there are none. */
  open_calls?: MapOpenCall[]
  /** v0.11.128 — professional details + service codes (m028), for the
   *  map's details filter; absent before the migration. */
  role_details?: import('@/lib/roleDetails').RoleDetails
  services?: string[]
}

/** v0.11.119 — one open call, as the map shows it. */
export interface MapOpenCall {
  songId: string
  title: string
  roles: string[]
}

// ─── Creator Teams (0.11.41) ───────────────────────────────
// Private per-user collections of creators picked off the /map page.
// See db/m010_creator_teams.sql for the full schema, RLS and rationale.

export type TeamColor = 'cyan' | 'violet' | 'lime' | 'amber' | 'pink'

export interface CreatorTeam {
  id: string
  owner_id: string
  name: string
  color: TeamColor | null
  position: number
  created_at: string
  updated_at: string
}

export interface CreatorTeamMember {
  team_id: string
  creator_id: string
  added_at: string
  note: string | null
}

/**
 * A team enriched with its members + the public profile fields needed to
 * render a member chip (avatar + name + a couple of expertise tags). The
 * shape matches the Supabase nested-select used in `/map/page.tsx`:
 *
 *   .from('creator_teams').select(`
 *     *,
 *     members:creator_team_members(
 *       creator_id, added_at, note,
 *       profile:profiles(
 *         id, username, display_name, avatar_url, city,
 *         expertise_tags:profile_expertise_tags(tag)
 *       )
 *     )
 *   `)
 */
export interface CreatorTeamWithMembers extends CreatorTeam {
  members: Array<{
    creator_id: string
    added_at: string
    note: string | null
    profile: {
      id: string
      username: string
      display_name: string | null
      avatar_url: string | null
      city: string | null
      expertise_tags: string[]
    } | null
  }>
}

// ─── Creator Reviews (0.11.42) ─────────────────────────────
// Public 1–5 star reviews of a creator's profile, with optional free
// text up to 1000 chars. Each (reviewee, reviewer) pair is unique —
// updating an existing review rewrites the same row (not a new one).
// The DB trigger `update_creator_review_stats` keeps
// `profiles.average_review` + `profiles.review_count` in sync.
export interface CreatorReview {
  id: string
  reviewee_id: string
  reviewer_id: string
  rating: number          // 1..5 (CHECK constraint)
  review_text: string | null
  created_at: string
  updated_at: string
}

// Joined row used by the profile-page review list — pulls the
// reviewer's display_name + avatar_url so the UI can render the chip
// without a second roundtrip.
export interface CreatorReviewWithReviewer extends CreatorReview {
  reviewer: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>
}

// ─── Song Production Checklist (0.11.43) ───────────────────
// Owner-managed list of professionals + production steps required
// to turn the song into a release-ready, finished product. The
// checklist covers not only creation (writing/recording/mixing)
// but also finishing and promotion (video editing, graphic design,
// marketing, sales, distribution, etc).
//
// PERMISSIONS:
//   - SELECT — inherited from the parent song (public song's
//     checklist is publicly visible; private song's checklist is
//     owner-only).
//   - INSERT / UPDATE / DELETE — strictly the OWNER of the parent
//     song. Enforced by RLS via JOIN to songs.owner_id.
// See db/m014_song_production_checklist.sql for the full
// rationale, RLS policies and verification queries.
export interface SongProductionChecklistItem {
  id: string
  song_id: string
  title: string
  description: string | null
  /** Free-text role; suggestions come from CHECKLIST_ROLE_SUGGESTIONS. */
  role: string | null
  status: ChecklistStatus
  /** Free-text assignee name; survives if assignee_profile_id is later nulled by ON DELETE SET NULL. */
  assignee_name: string | null
  /** Optional FK to a platform profile for the assignee. */
  assignee_profile_id: string | null
  /** ISO date string (YYYY-MM-DD). */
  due_date: string | null
  position: number
  notes: string | null
  created_at: string
  updated_at: string
}

/**
 * Checklist item enriched with the linked assignee's public profile
 * fields (display_name + username + avatar_url + city). Used in the
 * song page client component to render the assignee chip next to the
 * row without a second roundtrip.
 *
 * The shape matches the Supabase nested-select:
 *   .from('song_production_checklist').select(`
 *     *,
 *     assignee:profiles!assignee_profile_id(
 *       id, username, display_name, avatar_url, city
 *     )
 *   `)
 *
 * `assignee` is null when assignee_profile_id is null OR when the
 * referenced profile was deleted (ON DELETE SET NULL).
 */
export interface SongProductionChecklistItemWithAssignee
  extends SongProductionChecklistItem {
  assignee: {
    id: string
    username: string
    display_name: string | null
    avatar_url: string | null
    city: string | null
  } | null
}

// ─── Song versions (v0.11.93, m021) ─────────────────────────

export type SongVersionKind =
  | 'demo' | 'acoustic' | 'full' | 'live' | 'remix' | 'instrumental' | 'cover' | 'other'

export interface SongVersion {
  id: string
  song_id: string
  title: string
  kind: SongVersionKind
  /** ISO date (YYYY-MM-DD). */
  recorded_on: string | null
  about: string | null
  /** A row in song_files (same song) — the version's uploaded audio. */
  file_id: string | null
  youtube_url: string | null
  spotify_url: string | null
  suno_url: string | null
  suno_embed_url: string | null
  position: number
  created_at: string
  updated_at: string
}

export interface SongVersionCredit {
  id: string
  version_id: string
  song_id: string
  profile_id: string | null
  name: string | null
  role: string | null
  position: number
  created_at: string
}

// ─── Database root type (for Supabase generics) ────────────

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'created_at' | 'updated_at'> & {
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Omit<Profile, 'id' | 'created_at'>>
      }
      // v0.11.74 — owner-only mirror of sensitive columns. The
      // narrow Update shape forbids changing `id` (cascade-FK)
      // or timestamps; everything else is editable by the owner.
      // Cross-table updates (this + profiles.show_on_map) must
      // use the `update_my_map_location` RPC for atomicity.
      profile_private: {
        Row: ProfilePrivate
        Insert: Omit<ProfilePrivate, 'created_at' | 'updated_at'> & {
          created_at?: string
          updated_at?: string
        }
        Update: Partial<
          Pick<
            ProfilePrivate,
            | 'phone'
            | 'email_public'
            | 'phone_public'
            | 'map_lat'
            | 'map_lng'
            | 'map_location_label'
          >
        >
      }
      songs: {
        Row: Song
        Insert: Omit<Song, 'id' | 'created_at' | 'updated_at' | 'play_count' | 'average_rating' | 'rating_count'> & {
          id?: string
          play_count?: number
          average_rating?: number | null
          rating_count?: number
        }
        Update: Partial<Omit<Song, 'id' | 'owner_id' | 'created_at'>>
      }
      song_files: {
        Row: SongFile
        Insert: Omit<SongFile, 'id' | 'created_at'> & { id?: string }
        Update: Partial<Omit<SongFile, 'id' | 'song_id' | 'owner_id' | 'created_at'>>
      }
      song_tags: {
        Row: SongTag
        Insert: Omit<SongTag, 'id' | 'created_at'> & { id?: string }
        Update: never
      }
      song_ratings: {
        Row: SongRating
        Insert: Omit<SongRating, 'id' | 'created_at' | 'updated_at'> & { id?: string }
        Update: Pick<SongRating, 'rating'>
      }
      song_saves: {
        Row: SongSave
        Insert: Omit<SongSave, 'id' | 'created_at'> & { id?: string }
        Update: never
      }
      song_suggestions: {
        Row: SongSuggestion
        Insert: Omit<SongSuggestion, 'id' | 'created_at' | 'updated_at' | 'is_deleted'> & {
          id?: string
          is_deleted?: boolean
        }
        Update: Partial<Pick<SongSuggestion, 'is_deleted' | 'content'>>
      }
      profile_expertise_tags: {
        Row: ProfileExpertiseTag
        Insert: Omit<ProfileExpertiseTag, 'id' | 'created_at'> & { id?: string }
        Update: never
      }
      profile_looking_for_tags: {
        Row: ProfileLookingForTag
        Insert: Omit<ProfileLookingForTag, 'id' | 'created_at'> & { id?: string }
        Update: never
      }
      messages: {
        Row: Message
        Insert: Omit<Message, 'id' | 'created_at' | 'is_read' | 'read_at' | 'sender_deleted' | 'recipient_deleted'> & {
          id?: string
        }
        Update: Partial<Pick<Message, 'is_read' | 'read_at' | 'sender_deleted' | 'recipient_deleted'>>
      }
      notifications: {
        Row: Notification
        Insert: Omit<Notification, 'id' | 'created_at' | 'is_read'> & { id?: string }
        Update: Partial<Pick<Notification, 'is_read'>>
      }
      creator_teams: {
        Row: CreatorTeam
        Insert: Omit<CreatorTeam, 'id' | 'created_at' | 'updated_at'> & {
          id?: string
          color?: TeamColor | null
          position?: number
          created_at?: string
          updated_at?: string
        }
        // owner_id is locked by trg_creator_teams_lock_owner.
        Update: Partial<Pick<CreatorTeam, 'name' | 'color' | 'position'>>
      }
      creator_team_members: {
        Row: CreatorTeamMember
        Insert: Omit<CreatorTeamMember, 'added_at'> & {
          added_at?: string
          note?: string | null
        }
        Update: Partial<Pick<CreatorTeamMember, 'note'>>
      }
      creator_reviews: {
        Row: CreatorReview
        // reviewee_id + reviewer_id are required on insert; rating is required;
        // review_text is optional. The DB enforces (reviewer_id <> reviewee_id)
        // via CHECK constraint AND via the RLS insert policy.
        Insert: Omit<CreatorReview, 'id' | 'created_at' | 'updated_at'> & {
          id?: string
          review_text?: string | null
        }
        // reviewee_id + reviewer_id are immutable by design — an "update"
        // semantically means "change my rating/text", not "transfer this
        // review to a different target/author".
        Update: Partial<Pick<CreatorReview, 'rating' | 'review_text'>>
      }
      song_production_checklist: {
        Row: SongProductionChecklistItem
        // song_id is required on insert; title is required; everything else
        // is optional. The DB enforces RLS so only the song owner can
        // insert (auth.uid() must match a song where this song_id lives).
        Insert: Omit<
          SongProductionChecklistItem,
          'id' | 'created_at' | 'updated_at'
        > & {
          id?: string
          description?: string | null
          role?: string | null
          status?: ChecklistStatus
          assignee_name?: string | null
          assignee_profile_id?: string | null
          due_date?: string | null
          position?: number
          notes?: string | null
        }
        // song_id is effectively immutable by convention (the UI never
        // edits it; a checklist row belongs to exactly one song). A
        // future hardening pass could add a BEFORE UPDATE trigger to
        // silently restore it. Everything else is editable by the owner.
        Update: Partial<
          Pick<
            SongProductionChecklistItem,
            | 'title'
            | 'description'
            | 'role'
            | 'status'
            | 'assignee_name'
            | 'assignee_profile_id'
            | 'due_date'
            | 'position'
            | 'notes'
          >
        >
      }
      // v0.11.93 — m021. Owner-only writes (RLS through the parent song).
      song_versions: {
        Row: SongVersion
        Insert: Omit<SongVersion, 'id' | 'created_at' | 'updated_at' | 'kind' | 'position'> & {
          id?: string
          kind?: SongVersionKind
          position?: number
        }
        Update: Partial<Omit<SongVersion, 'id' | 'song_id' | 'created_at' | 'updated_at'>>
      }
      song_version_credits: {
        Row: SongVersionCredit
        Insert: Omit<SongVersionCredit, 'id' | 'created_at' | 'position'> & {
          id?: string
          position?: number
        }
        Update: Partial<Pick<SongVersionCredit, 'profile_id' | 'name' | 'role' | 'position'>>
      }
    }
    Enums: {
      song_type_enum: SongType
      readiness_enum: ReadinessType
      contract_type_enum: ContractType
      suggestion_type_enum: SuggestionType
      notification_type_enum: NotificationType
      checklist_status_enum: ChecklistStatus
    }
    // v0.11.74 — read-only views surfaced via PostgREST.
    Views: {
      public_map_creators: {
        Row: PublicMapCreator
      }
    }
    // v0.11.74 — PL/pgSQL RPC functions callable via .rpc().
    // Registering the signature here is what gives the .rpc() helper
    // its typed Args/Returns; without this, Supabase's generic client
    // narrows the arg parameter to `undefined` (a TS2345 error).
    Functions: {
      update_my_map_location: {
        Args: {
          p_show_on_map: boolean
          p_map_lat: number | null
          p_map_lng: number | null
          p_map_location_label: string | null
        }
        Returns: void
      }
      // v0.11.91 — m020 (SECURITY DEFINER play counter).
      record_song_play: {
        Args: { p_song_id: string }
        Returns: void
      }
    }
  }
}
