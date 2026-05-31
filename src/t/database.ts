// ============================================================
// GATHER SONGS — TypeScript Database Types
// Auto-aligned with supabase/schema.sql
// ============================================================

export type SongType = 'complete_song' | 'lyrics_only' | 'melody_only'
export type ReadinessType = 'draft' | 'in_progress' | 'demo' | 'ready'
export type ContractType = 'A' | 'B' | 'C' | 'D' | 'E'
export type SuggestionType = 'text' | 'audio' | 'video' | 'link' | 'file'
export type NotificationType =
  | 'new_suggestion'
  | 'new_rating'
  | 'new_message'
  | 'song_saved'
  | 'new_follower'
  | 'new_creator_review'   // 0.11.42 — someone reviewed your creator profile

// ─── Database shape (matches Supabase tables) ──────────────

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
  phone: string | null
  email_public: boolean
  phone_public: boolean
  show_on_map: boolean
  map_lat: number | null
  map_lng: number | null
  map_location_label: string | null
  // Creator review aggregates (0.11.42) — kept in sync by
  // update_creator_review_stats() trigger on creator_reviews.
  average_review: number | null
  review_count: number
  created_at: string
  updated_at: string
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
  contract_type: ContractType
  youtube_url: string | null
  spotify_url: string | null
  cover_url: string | null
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
    }
    Enums: {
      song_type_enum: SongType
      readiness_enum: ReadinessType
      contract_type_enum: ContractType
      suggestion_type_enum: SuggestionType
      notification_type_enum: NotificationType
    }
  }
}
