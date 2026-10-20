-- ============================================================
-- GATHER SONGS - SUPABASE DATABASE SCHEMA
-- פלטפורמת יוצרי מוזיקה ישראלית
-- Version 1.0.0
-- ============================================================
-- Run this entire file in Supabase SQL Editor (once)
-- ============================================================

-- ============================================================
-- EXTENSIONS
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS (Type definitions)
-- ============================================================

CREATE TYPE song_type_enum AS ENUM (
  'complete_song',
  'lyrics_only',
  'melody_only'
);

CREATE TYPE readiness_enum AS ENUM (
  'draft',
  'in_progress',
  'demo',
  'ready'
);

CREATE TYPE contract_type_enum AS ENUM (
  'A', 'B', 'C', 'D', 'E'
);

CREATE TYPE suggestion_type_enum AS ENUM (
  'text',
  'audio',
  'video',
  'link',
  'file'
);

CREATE TYPE notification_type_enum AS ENUM (
  'new_suggestion',
  'new_rating',
  'new_message',
  'song_saved',
  'new_follower',
  'new_creator_review'   -- 0.11.42: someone reviewed your creator profile
);

-- 0.11.43 — Song production checklist item states.
-- See db/m014_song_production_checklist.sql for full rationale.
CREATE TYPE checklist_status_enum AS ENUM (
  'pending',
  'in_progress',
  'done'
);

-- ============================================================
-- TABLE: profiles
-- Extends auth.users — one row per registered user.
--
-- v0.11.74 — sensitive columns (phone, email_public, phone_public,
-- map_lat, map_lng, map_location_label) moved to `profile_private`.
-- The SELECT policy `profiles_select_public USING (true)` is safe
-- on THIS table because every remaining column is public-by-design.
-- ============================================================
CREATE TABLE profiles (
  id                  UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username            TEXT UNIQUE NOT NULL,
  display_name        TEXT,
  bio                 TEXT,
  avatar_url          TEXT,
  city                TEXT,
  website_url         TEXT,
  youtube_url         TEXT,
  spotify_url         TEXT,
  instagram_url       TEXT,
  soundcloud_url      TEXT,
  -- Map opt-in FLAG only. The actual coordinates live in
  -- `profile_private.map_lat` / `map_lng` and are exposed publicly
  -- ONLY via the `public_map_creators` view (see m018).
  show_on_map         BOOLEAN NOT NULL DEFAULT FALSE,
  -- Creator review aggregates (0.11.42) — cached for fast profile-page
  -- rendering. Maintained by update_creator_review_stats() trigger on
  -- creator_reviews INSERT/UPDATE/DELETE.
  average_review      DECIMAL(3, 2),
  review_count        INTEGER NOT NULL DEFAULT 0,
  -- Timestamps — immutable creation timestamp for proof
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: profile_private  (v0.11.74)
-- Owner-only mirror of sensitive columns. 1:1 with profiles.id.
-- RLS restricts every operation to auth.uid() = id.
-- See db/m018_profiles_rls_hardening.sql for the architectural
-- rationale (privacy regression closure).
-- ============================================================
CREATE TABLE profile_private (
  id                  UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  -- Personal contact
  phone               TEXT,
  email_public        BOOLEAN NOT NULL DEFAULT FALSE,
  phone_public        BOOLEAN NOT NULL DEFAULT FALSE,
  -- Map opt-in coordinates (only meaningful when profiles.show_on_map = true)
  map_lat             DECIMAL(10, 8),
  map_lng             DECIMAL(11, 8),
  map_location_label  TEXT,
  -- Timestamps
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: profile_expertise_tags
-- What the creator can do (e.g., "Singer", "Producer")
-- ============================================================
CREATE TABLE profile_expertise_tags (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tag         TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(profile_id, tag)
);

-- ============================================================
-- TABLE: profile_looking_for_tags
-- What the creator is seeking (e.g., "Lyricist", "Drummer")
-- ============================================================
CREATE TABLE profile_looking_for_tags (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tag         TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(profile_id, tag)
);

-- ============================================================
-- TABLE: songs
-- Core content entity — every song/track/lyrics item
-- ============================================================
CREATE TABLE songs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  description      TEXT,
  song_type        song_type_enum NOT NULL DEFAULT 'complete_song',
  readiness        readiness_enum NOT NULL DEFAULT 'draft',
  genre            TEXT,
  duration_seconds INTEGER,
  lyrics           TEXT,
  -- BCP-47 language tag for the lyric body, e.g. 'he', 'en', 'ar'.
  -- 0.11.63 (m017) — drives the `<pre lang="…">` attribute on the
  -- song detail page so SR voices pronounce the lyric correctly.
  -- NULL = unknown (falls back to <html lang> inheritance).
  lyrics_lang      TEXT
                   CONSTRAINT songs_lyrics_lang_len_chk
                   CHECK (lyrics_lang IS NULL OR length(lyrics_lang) BETWEEN 2 AND 16),
  -- CONTRACT: Immutable ownership fields — only owner can change
  contract_type    contract_type_enum NOT NULL DEFAULT 'A',
  -- EXTERNAL LINKS
  youtube_url      TEXT,
  spotify_url      TEXT,
  -- Suno needs TWO URLs (0.11.50): suno_url is the song-page URL
  -- (drives the "פתח ב-Suno" link), suno_embed_url is the iframe
  -- src copied from Suno's Share → Embed dialog (drives the
  -- in-page player). Either or both may be null; see m016.
  suno_url         TEXT,
  suno_embed_url   TEXT,
  -- MEDIA
  cover_url        TEXT,
  -- VISIBILITY
  is_public        BOOLEAN NOT NULL DEFAULT TRUE,
  -- STATS (auto-updated by triggers)
  play_count       INTEGER NOT NULL DEFAULT 0,  -- written only by record_song_play() (m020)
  average_rating   DECIMAL(3, 2),
  rating_count     INTEGER NOT NULL DEFAULT 0,
  -- TIMESTAMPS (immutable created_at for copyright proof)
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: song_files
-- Actual media files attached to a song (in Supabase Storage)
-- ============================================================
CREATE TABLE song_files (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id          UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  owner_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  file_path        TEXT NOT NULL,     -- Storage path: {owner_id}/{song_id}/{filename}
  file_name        TEXT NOT NULL,
  file_type        TEXT NOT NULL,     -- MIME type
  file_size_bytes  BIGINT NOT NULL,
  is_primary       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: song_tags
-- Searchable tags per song (genre, style, mood, etc.)
-- ============================================================
CREATE TABLE song_tags (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id    UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  tag        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(song_id, tag)
);

-- ============================================================
-- TABLE: song_ratings
-- 1-5 star rating per user per song
-- ============================================================
CREATE TABLE song_ratings (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id    UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  rater_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating     INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(song_id, rater_id)
);

-- ============================================================
-- TABLE: song_saves
-- Favorites / bookmarks per user
-- ============================================================
CREATE TABLE song_saves (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id    UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(song_id, user_id)
);

-- ============================================================
-- TABLE: song_suggestions
-- Reactions / feedback attached to a song
-- Supports: text comment, link, or file attachment
-- ============================================================
CREATE TABLE song_suggestions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id          UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  author_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  suggestion_type  suggestion_type_enum NOT NULL DEFAULT 'text',
  content          TEXT,          -- text or URL
  file_path        TEXT,          -- storage path if file
  file_name        TEXT,
  file_type        TEXT,          -- MIME type
  file_size_bytes  BIGINT,
  is_deleted       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: messages
-- Direct messages between users
-- ============================================================
CREATE TABLE messages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  recipient_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content           TEXT NOT NULL,
  is_read           BOOLEAN NOT NULL DEFAULT FALSE,
  read_at           TIMESTAMPTZ,
  sender_deleted    BOOLEAN NOT NULL DEFAULT FALSE,
  recipient_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: notifications
-- In-app notifications per user
-- ============================================================
CREATE TABLE notifications (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type           notification_type_enum NOT NULL,
  title          TEXT NOT NULL,
  body           TEXT,
  reference_id   UUID,    -- e.g., song_id, message_id
  reference_type TEXT,    -- 'song', 'message', 'profile'
  is_read        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: creator_teams (0.11.41)
-- Private, per-user collections of map creators. Each user can have
-- many teams; each team is owned by exactly one user and is invisible
-- to everyone else (RLS enforced below). Teams have an optional accent
-- color from a fixed palette and a client-controlled position for
-- stable ordering. See db/m010_creator_teams.sql for the full rationale.
-- ============================================================
CREATE TABLE creator_teams (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  color       TEXT CHECK (color IS NULL OR color IN ('cyan', 'violet', 'lime', 'amber', 'pink')),
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: creator_team_members (0.11.41)
-- Junction between a team and the creators in it. Composite PK
-- prevents duplicate (team, creator) pairs. `note` is a short free-text
-- the team owner can use as a per-member reminder.
-- ============================================================
CREATE TABLE creator_team_members (
  team_id     UUID NOT NULL REFERENCES creator_teams(id) ON DELETE CASCADE,
  creator_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note        TEXT CHECK (note IS NULL OR char_length(note) <= 200),
  PRIMARY KEY (team_id, creator_id)
);

-- ============================================================
-- TABLE: creator_reviews (0.11.42)
-- Public 1–5 star reviews of a creator's profile, with optional text.
-- Each reviewer has exactly ONE review per reviewee (updates overwrite
-- it via the (reviewee_id, reviewer_id) UNIQUE constraint). Aggregate
-- stats are cached on `profiles.average_review` / `review_count` and
-- maintained by `update_creator_review_stats()`.
-- See db/m013_creator_reviews.sql for the full rationale.
-- ============================================================
CREATE TABLE creator_reviews (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewee_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reviewer_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text  TEXT CHECK (review_text IS NULL OR char_length(review_text) <= 1000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT creator_reviews_no_self_review CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT creator_reviews_unique_per_reviewer UNIQUE (reviewee_id, reviewer_id)
);

-- ============================================================
-- TABLE: song_production_checklist (0.11.43)
-- Owner-managed list of professionals + production steps needed
-- to turn the song into a release-ready, finished product.
-- Each row carries a title (required, 1–200 chars), an optional
-- description (≤500), an optional role hint, an optional
-- free-text assignee name AND/OR a link to a platform profile,
-- an optional due date, a status (pending/in_progress/done), a
-- client-controlled position for ordering, and optional notes.
-- RLS: visible iff parent song is visible; only the SONG owner
-- can INSERT/UPDATE/DELETE rows. See db/m014_song_production_checklist.sql
-- for the full rationale and verification queries.
-- ============================================================
CREATE TABLE song_production_checklist (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id               UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  title                 TEXT NOT NULL
                        CHECK (char_length(title) BETWEEN 1 AND 200),
  description           TEXT
                        CHECK (description IS NULL OR char_length(description) <= 500),
  role                  TEXT
                        CHECK (role IS NULL OR char_length(role) <= 80),
  status                checklist_status_enum NOT NULL DEFAULT 'pending',
  assignee_name         TEXT
                        CHECK (assignee_name IS NULL OR char_length(assignee_name) <= 100),
  assignee_profile_id   UUID REFERENCES profiles(id) ON DELETE SET NULL,
  due_date              DATE,
  position              INTEGER NOT NULL DEFAULT 0,
  notes                 TEXT
                        CHECK (notes IS NULL OR char_length(notes) <= 500),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES (Performance optimization)
-- ============================================================

-- Songs — most frequent query patterns
CREATE INDEX idx_songs_owner_id       ON songs(owner_id);
CREATE INDEX idx_songs_song_type      ON songs(song_type);
CREATE INDEX idx_songs_readiness      ON songs(readiness);
CREATE INDEX idx_songs_genre          ON songs(genre);
CREATE INDEX idx_songs_is_public      ON songs(is_public);
CREATE INDEX idx_songs_contract_type  ON songs(contract_type);
CREATE INDEX idx_songs_created_at     ON songs(created_at DESC);
CREATE INDEX idx_songs_average_rating ON songs(average_rating DESC NULLS LAST);

-- Song files
CREATE INDEX idx_song_files_song_id   ON song_files(song_id);
CREATE INDEX idx_song_files_owner_id  ON song_files(owner_id);

-- Song tags — for tag-based filtering
CREATE INDEX idx_song_tags_song_id    ON song_tags(song_id);
CREATE INDEX idx_song_tags_tag        ON song_tags(tag);

-- Ratings
CREATE INDEX idx_song_ratings_song_id   ON song_ratings(song_id);
CREATE INDEX idx_song_ratings_rater_id  ON song_ratings(rater_id);

-- Saves / favorites
CREATE INDEX idx_song_saves_song_id  ON song_saves(song_id);
CREATE INDEX idx_song_saves_user_id  ON song_saves(user_id);

-- Suggestions / reactions
CREATE INDEX idx_song_suggestions_song_id   ON song_suggestions(song_id);
CREATE INDEX idx_song_suggestions_author_id ON song_suggestions(author_id);

-- Profiles
CREATE INDEX idx_profiles_username      ON profiles(username);
CREATE INDEX idx_profiles_show_on_map   ON profiles(show_on_map);
CREATE INDEX idx_profiles_city          ON profiles(city);

-- Profile tags
CREATE INDEX idx_profile_expertise_profile    ON profile_expertise_tags(profile_id);
CREATE INDEX idx_profile_expertise_tag        ON profile_expertise_tags(tag);
CREATE INDEX idx_profile_looking_for_profile  ON profile_looking_for_tags(profile_id);
CREATE INDEX idx_profile_looking_for_tag      ON profile_looking_for_tags(tag);

-- Messages
CREATE INDEX idx_messages_sender_id     ON messages(sender_id);
CREATE INDEX idx_messages_recipient_id  ON messages(recipient_id);
CREATE INDEX idx_messages_created_at    ON messages(created_at DESC);

-- Notifications
CREATE INDEX idx_notifications_user_id   ON notifications(user_id);
CREATE INDEX idx_notifications_is_read   ON notifications(is_read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);

-- Creator Teams (0.11.41)
CREATE INDEX idx_creator_teams_owner          ON creator_teams(owner_id, position);
CREATE INDEX idx_creator_team_members_team    ON creator_team_members(team_id);
CREATE INDEX idx_creator_team_members_creator ON creator_team_members(creator_id);

-- Creator Reviews (0.11.42)
CREATE INDEX idx_creator_reviews_reviewee  ON creator_reviews(reviewee_id, created_at DESC);
CREATE INDEX idx_creator_reviews_reviewer  ON creator_reviews(reviewer_id);

-- Song Production Checklist (0.11.43)
CREATE INDEX idx_song_production_checklist_song_position
  ON song_production_checklist(song_id, position);
CREATE INDEX idx_song_production_checklist_assignee
  ON song_production_checklist(assignee_profile_id)
  WHERE assignee_profile_id IS NOT NULL;
CREATE INDEX idx_song_production_checklist_open
  ON song_production_checklist(song_id, status)
  WHERE status <> 'done';

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

-- Auto-update updated_at column
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- profile_private updated_at (v0.11.74)
CREATE TRIGGER trg_profile_private_updated_at
  BEFORE UPDATE ON profile_private
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_songs_updated_at
  BEFORE UPDATE ON songs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_song_ratings_updated_at
  BEFORE UPDATE ON song_ratings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_song_suggestions_updated_at
  BEFORE UPDATE ON song_suggestions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 0.11.43 — song production checklist
CREATE TRIGGER trg_song_production_checklist_updated_at
  BEFORE UPDATE ON song_production_checklist
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- Lock immutable fields on songs (created_at, owner_id)
-- ============================================================
-- The upload date and ownership of a song are part of the
-- copyright-proof record and MUST NEVER change after creation.
-- The owner-only RLS update policy allows the row to be UPDATE-d,
-- and the project's `as never` cast convention skips compile-time
-- field-level checks — so a buggy or malicious client could PATCH
-- `created_at` or `owner_id` without this DB-level guard.
--
-- This trigger silently restores the original values rather than
-- raising — so generic full-row updates from the app keep working;
-- only the protected columns refuse to move. A diagnostic NOTICE
-- is logged when an attempted change is reverted.
-- See db/m009_lock_song_immutable_fields.sql for the standalone
-- migration that retrofits this onto an existing environment.
CREATE OR REPLACE FUNCTION lock_song_immutable_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE NOTICE 'songs.created_at is immutable; ignoring change attempt for song %', OLD.id;
    NEW.created_at := OLD.created_at;
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE NOTICE 'songs.owner_id is immutable; ignoring change attempt for song %', OLD.id;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_songs_lock_immutable
  BEFORE UPDATE ON songs
  FOR EACH ROW EXECUTE FUNCTION lock_song_immutable_fields();

-- ============================================================
-- Lock owner_id on creator_teams (0.11.41)
-- ============================================================
-- Same pattern as lock_song_immutable_fields above: ownership of a
-- team is never silently transferred via UPDATE. The trigger silently
-- restores OLD.owner_id rather than RAISE EXCEPTION so generic
-- full-row updates from the app keep working; only owner_id refuses
-- to move. See db/m010_creator_teams.sql for the standalone migration.
CREATE OR REPLACE FUNCTION lock_creator_team_owner()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE NOTICE 'creator_teams.owner_id is immutable; ignoring change attempt for team %', OLD.id;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_creator_teams_updated_at
  BEFORE UPDATE ON creator_teams
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_creator_teams_lock_owner
  BEFORE UPDATE ON creator_teams
  FOR EACH ROW EXECUTE FUNCTION lock_creator_team_owner();

-- ============================================================
-- Creator Reviews (0.11.42) — updated_at + stats aggregation triggers
-- ============================================================
-- Same shape as song_ratings: an aggregator function that recomputes
-- profiles.average_review + profiles.review_count from the source rows,
-- fired on every INSERT/UPDATE(rating)/DELETE. Notification trigger is
-- defined in the "Notification triggers" block below alongside the
-- message + suggestion + rating notification functions.
CREATE TRIGGER trg_creator_reviews_updated_at
  BEFORE UPDATE ON creator_reviews
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION update_creator_review_stats()
RETURNS TRIGGER AS $$
DECLARE
  target_reviewee_id UUID;
BEGIN
  target_reviewee_id := COALESCE(NEW.reviewee_id, OLD.reviewee_id);
  UPDATE profiles
  SET
    average_review = (
      SELECT ROUND(AVG(rating)::NUMERIC, 2)
      FROM creator_reviews
      WHERE reviewee_id = target_reviewee_id
    ),
    review_count = (
      SELECT COUNT(*)
      FROM creator_reviews
      WHERE reviewee_id = target_reviewee_id
    )
  WHERE id = target_reviewee_id;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_creator_review_stats_insert
  AFTER INSERT ON creator_reviews
  FOR EACH ROW EXECUTE FUNCTION update_creator_review_stats();

CREATE TRIGGER trg_creator_review_stats_update
  AFTER UPDATE OF rating ON creator_reviews
  FOR EACH ROW EXECUTE FUNCTION update_creator_review_stats();

CREATE TRIGGER trg_creator_review_stats_delete
  AFTER DELETE ON creator_reviews
  FOR EACH ROW EXECUTE FUNCTION update_creator_review_stats();

-- ============================================================
-- Auto-create profile when a new user registers
-- ============================================================
-- NOTE: SECURITY DEFINER functions MUST set search_path explicitly.
-- Without it the function runs with the definer's search_path (which
-- excludes `public`), `profiles` fails to resolve, the trigger raises,
-- and the AFTER INSERT rolls back the whole auth.users insert — i.e.
-- every new signup silently fails. See db/m003_fix_handle_new_user.sql.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_email     TEXT := COALESCE(NEW.email, '');
  base_username  TEXT;
  final_username TEXT;
  counter        INT := 0;
BEGIN
  -- Generate username from email prefix ('i' flag preserves letters)
  base_username := LOWER(
    REGEXP_REPLACE(SPLIT_PART(user_email, '@', 1), '[^a-z0-9_]', '_', 'gi')
  );

  -- Fallback when the local-part yielded nothing usable
  IF base_username IS NULL OR LENGTH(base_username) = 0 THEN
    base_username := 'user_' || SUBSTRING(NEW.id::TEXT, 1, 8);
  END IF;

  final_username := base_username;

  -- Ensure uniqueness
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username) LOOP
    counter := counter + 1;
    final_username := base_username || counter::TEXT;
  END LOOP;

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (
    NEW.id,
    final_username,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NULLIF(SPLIT_PART(user_email, '@', 1), ''),
      'משתמש'
    )
  )
  ON CONFLICT (id) DO NOTHING;

  -- v0.11.74 — also seed the owner-only mirror row so future
  -- updates can UPDATE in place. Empty defaults are safe; the
  -- user fills phone / map_* via the editor once signed in.
  INSERT INTO public.profile_private (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    -- A failed profile insert must never block auth user creation.
    RAISE WARNING 'handle_new_user() failed for user % : %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- Auto-update song rating stats when ratings change
-- ============================================================
CREATE OR REPLACE FUNCTION update_song_rating_stats()
RETURNS TRIGGER AS $$
DECLARE
  target_song_id UUID;
BEGIN
  target_song_id := COALESCE(NEW.song_id, OLD.song_id);

  UPDATE songs
  SET
    average_rating = (
      SELECT ROUND(AVG(rating)::NUMERIC, 2)
      FROM song_ratings
      WHERE song_id = target_song_id
    ),
    rating_count = (
      SELECT COUNT(*)
      FROM song_ratings
      WHERE song_id = target_song_id
    )
  WHERE id = target_song_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_song_rating_insert
  AFTER INSERT ON song_ratings
  FOR EACH ROW EXECUTE FUNCTION update_song_rating_stats();

CREATE TRIGGER trg_song_rating_update
  AFTER UPDATE ON song_ratings
  FOR EACH ROW EXECUTE FUNCTION update_song_rating_stats();

CREATE TRIGGER trg_song_rating_delete
  AFTER DELETE ON song_ratings
  FOR EACH ROW EXECUTE FUNCTION update_song_rating_stats();

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- Enable on all tables with user content
-- ============================================================

ALTER TABLE profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_private        ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_expertise_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_looking_for_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE songs                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_files             ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_tags              ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_ratings           ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_saves             ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_suggestions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages               ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications          ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_teams          ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_team_members   ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_reviews        ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_production_checklist ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS POLICIES: profiles
-- ============================================================

-- Anyone (including guests) can read profiles.
-- v0.11.74 — USING (true) is SAFE on this table because every
-- column it now holds is public-by-design (display_name, bio,
-- avatar_url, social URLs, opt-in flag, review aggregates).
-- All sensitive columns moved to `profile_private`, which has
-- strict owner-only RLS. See db/m018_profiles_rls_hardening.sql
-- AND the §0.11.74-A Root-Cause Log entry in .ai-context.md.
CREATE POLICY "profiles_select_public"
  ON profiles FOR SELECT
  USING (true);

-- Authenticated users can insert their own profile
CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Only the owner can update their own profile
CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Only the owner can delete their own profile
CREATE POLICY "profiles_delete_own"
  ON profiles FOR DELETE
  USING (auth.uid() = id);

-- ============================================================
-- RLS POLICIES: profile_private  (v0.11.74)
-- All four are auth.uid() = id. NO public read at all — the
-- public read surface is the `public_map_creators` view, which
-- joins through and filters by show_on_map.
-- ============================================================

CREATE POLICY "profile_private_select_own"
  ON profile_private FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profile_private_insert_own"
  ON profile_private FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profile_private_update_own"
  ON profile_private FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profile_private_delete_own"
  ON profile_private FOR DELETE
  USING (auth.uid() = id);

-- ============================================================
-- RLS POLICIES: profile tags
-- ============================================================

CREATE POLICY "expertise_tags_select_public"
  ON profile_expertise_tags FOR SELECT
  USING (true);

CREATE POLICY "expertise_tags_insert_own"
  ON profile_expertise_tags FOR INSERT
  WITH CHECK (auth.uid() = profile_id);

CREATE POLICY "expertise_tags_delete_own"
  ON profile_expertise_tags FOR DELETE
  USING (auth.uid() = profile_id);

CREATE POLICY "looking_for_tags_select_public"
  ON profile_looking_for_tags FOR SELECT
  USING (true);

CREATE POLICY "looking_for_tags_insert_own"
  ON profile_looking_for_tags FOR INSERT
  WITH CHECK (auth.uid() = profile_id);

CREATE POLICY "looking_for_tags_delete_own"
  ON profile_looking_for_tags FOR DELETE
  USING (auth.uid() = profile_id);

-- ============================================================
-- RLS POLICIES: songs
-- ============================================================

-- Public songs visible to everyone; private songs only to owner
CREATE POLICY "songs_select"
  ON songs FOR SELECT
  USING (is_public = true OR auth.uid() = owner_id);

-- Authenticated users can insert their own songs
CREATE POLICY "songs_insert_own"
  ON songs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = owner_id);

-- Only owner can update their songs
CREATE POLICY "songs_update_own"
  ON songs FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Only owner can delete their songs
CREATE POLICY "songs_delete_own"
  ON songs FOR DELETE
  USING (auth.uid() = owner_id);

-- ============================================================
-- RLS POLICIES: song_files
-- ============================================================

-- Authenticated users can read files of accessible songs
CREATE POLICY "song_files_select"
  ON song_files FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_files.song_id
        AND (songs.is_public = true OR songs.owner_id = auth.uid())
    )
  );

-- Only owner can insert
CREATE POLICY "song_files_insert_own"
  ON song_files FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = owner_id);

-- Only owner can delete
CREATE POLICY "song_files_delete_own"
  ON song_files FOR DELETE
  USING (auth.uid() = owner_id);

-- ============================================================
-- RLS POLICIES: song_tags
-- ============================================================

CREATE POLICY "song_tags_select"
  ON song_tags FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_tags.song_id
        AND (songs.is_public = true OR songs.owner_id = auth.uid())
    )
  );

CREATE POLICY "song_tags_insert_own"
  ON song_tags FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_tags.song_id
        AND songs.owner_id = auth.uid()
    )
  );

CREATE POLICY "song_tags_delete_own"
  ON song_tags FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_tags.song_id
        AND songs.owner_id = auth.uid()
    )
  );

-- ============================================================
-- RLS POLICIES: song_ratings
-- ============================================================

CREATE POLICY "song_ratings_select"
  ON song_ratings FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_ratings.song_id
        AND (songs.is_public = true OR songs.owner_id = auth.uid())
    )
  );

-- Authenticated users can rate songs they don't own
CREATE POLICY "song_ratings_insert"
  ON song_ratings FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = rater_id
    AND NOT EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_ratings.song_id
        AND songs.owner_id = auth.uid()
    )
  );

CREATE POLICY "song_ratings_update_own"
  ON song_ratings FOR UPDATE
  USING (auth.uid() = rater_id);

CREATE POLICY "song_ratings_delete_own"
  ON song_ratings FOR DELETE
  USING (auth.uid() = rater_id);

-- ============================================================
-- RLS POLICIES: song_saves
-- ============================================================

-- Users can only see their own saves
CREATE POLICY "song_saves_select_own"
  ON song_saves FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "song_saves_insert"
  ON song_saves FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "song_saves_delete_own"
  ON song_saves FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: song_suggestions
-- ============================================================

CREATE POLICY "song_suggestions_select"
  ON song_suggestions FOR SELECT
  USING (
    is_deleted = false
    AND EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_suggestions.song_id
        AND (songs.is_public = true OR songs.owner_id = auth.uid())
    )
  );

CREATE POLICY "song_suggestions_insert"
  ON song_suggestions FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = author_id
  );

-- Author can soft-delete their suggestion
CREATE POLICY "song_suggestions_update_own"
  ON song_suggestions FOR UPDATE
  USING (auth.uid() = author_id);

-- ============================================================
-- RLS POLICIES: messages
-- ============================================================

-- Only sender and recipient can read messages
CREATE POLICY "messages_select"
  ON messages FOR SELECT
  USING (
    auth.uid() = sender_id OR auth.uid() = recipient_id
  );

CREATE POLICY "messages_insert"
  ON messages FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = sender_id
  );

-- Both participants can mark messages or soft-delete
CREATE POLICY "messages_update"
  ON messages FOR UPDATE
  USING (
    auth.uid() = sender_id OR auth.uid() = recipient_id
  );

-- ============================================================
-- RLS POLICIES: notifications
-- ============================================================

CREATE POLICY "notifications_select_own"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "notifications_update_own"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "notifications_delete_own"
  ON notifications FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: creator_teams (0.11.41)
-- Owner-only. A team is invisible to everyone except its creator.
-- ============================================================

CREATE POLICY "creator_teams_select_own"
  ON creator_teams FOR SELECT
  USING (auth.uid() = owner_id);

CREATE POLICY "creator_teams_insert_own"
  ON creator_teams FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = owner_id);

CREATE POLICY "creator_teams_update_own"
  ON creator_teams FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "creator_teams_delete_own"
  ON creator_teams FOR DELETE
  USING (auth.uid() = owner_id);

-- ============================================================
-- RLS POLICIES: creator_team_members (0.11.41)
-- Child rows gated via JOIN to the parent team's owner_id.
-- ============================================================

CREATE POLICY "creator_team_members_select_own"
  ON creator_team_members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

CREATE POLICY "creator_team_members_insert_own"
  ON creator_team_members FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

CREATE POLICY "creator_team_members_update_own"
  ON creator_team_members FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

CREATE POLICY "creator_team_members_delete_own"
  ON creator_team_members FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

-- ============================================================
-- RLS POLICIES: creator_reviews (0.11.42)
-- Public-readable reviews; only the reviewer can write/edit/delete
-- their own review. Reviewee CANNOT edit or delete reviews of
-- themselves — by design (peer signal, not self-curated).
-- The CHECK constraint creator_reviews_no_self_review provides a
-- second layer of defence against self-reviewing.
-- ============================================================

CREATE POLICY "creator_reviews_select_public"
  ON creator_reviews FOR SELECT
  USING (true);

CREATE POLICY "creator_reviews_insert_own"
  ON creator_reviews FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = reviewer_id
    AND reviewer_id <> reviewee_id
  );

CREATE POLICY "creator_reviews_update_own"
  ON creator_reviews FOR UPDATE
  USING (auth.uid() = reviewer_id)
  WITH CHECK (auth.uid() = reviewer_id);

CREATE POLICY "creator_reviews_delete_own"
  ON creator_reviews FOR DELETE
  USING (auth.uid() = reviewer_id);

-- ============================================================
-- RLS POLICIES: song_production_checklist (0.11.43)
-- Visible iff the parent song is visible to the current viewer
-- (public song → anyone, private song → owner only).
-- Only the SONG owner can INSERT/UPDATE/DELETE rows. JOIN-through
-- pattern on songs.owner_id is identical to song_tags + creator_
-- team_members. See db/m014_song_production_checklist.sql for
-- the full rationale.
-- ============================================================

CREATE POLICY "song_production_checklist_select"
  ON song_production_checklist FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM songs s
      WHERE s.id = song_production_checklist.song_id
        AND (s.is_public = true OR s.owner_id = auth.uid())
    )
  );

CREATE POLICY "song_production_checklist_insert_own"
  ON song_production_checklist FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY "song_production_checklist_update_own"
  ON song_production_checklist FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY "song_production_checklist_delete_own"
  ON song_production_checklist FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  );

-- ============================================================
-- VIEW: public_map_creators  (v0.11.74)
-- Public read surface for the /map page. Joins profiles +
-- profile_private and exposes lat/lng ONLY for opt-in users
-- (show_on_map = true). Replaces the old anon-readable
-- `select(map_lat, map_lng).eq(show_on_map, true)` pattern that
-- depended on application-side WHERE filtering.
--
-- security_invoker=false (default, stated explicitly) means the
-- view runs with the rights of the view OWNER (postgres super-
-- user under Supabase), which bypasses profile_private's
-- owner-only RLS. The view's own WHERE clause enforces the
-- privacy gate. anon + authenticated get SELECT via the GRANTs
-- below.
--
-- Expertise + looking-for tags are aggregated inline via
-- subqueries (TEXT[] arrays) because PostgREST embed joins
-- need FK constraints on the target, which views can't carry.
-- ============================================================
CREATE OR REPLACE VIEW public_map_creators
WITH (security_invoker = false) AS
SELECT
  p.id,
  p.username,
  p.display_name,
  p.avatar_url,
  p.bio,
  p.city,
  pp.map_lat,
  pp.map_lng,
  pp.map_location_label,
  COALESCE(
    (SELECT array_agg(tag ORDER BY tag)
       FROM profile_expertise_tags
       WHERE profile_id = p.id),
    ARRAY[]::TEXT[]
  ) AS expertise_tags,
  COALESCE(
    (SELECT array_agg(tag ORDER BY tag)
       FROM profile_looking_for_tags
       WHERE profile_id = p.id),
    ARRAY[]::TEXT[]
  ) AS looking_for_tags
FROM profiles p
JOIN profile_private pp ON pp.id = p.id
WHERE p.show_on_map = TRUE
  AND pp.map_lat   IS NOT NULL
  AND pp.map_lng   IS NOT NULL;

GRANT SELECT ON public_map_creators TO anon;
GRANT SELECT ON public_map_creators TO authenticated;

-- ============================================================
-- FUNCTION: update_my_map_location  (v0.11.74)
-- Atomic two-table UPDATE for the caller's map opt-in state +
-- coordinates. PL/pgSQL implicit transaction means either both
-- UPDATEs commit or both roll back. SECURITY INVOKER keeps the
-- caller's RLS in force inside the function — the function
-- cannot touch another user's row.
-- Called by ProfileEditForm (geocode-on-save), SetLocationModal,
-- and CreatorMap removeFromMap().
-- ============================================================
CREATE OR REPLACE FUNCTION update_my_map_location(
  p_show_on_map         BOOLEAN,
  p_map_lat             NUMERIC,
  p_map_lng             NUMERIC,
  p_map_location_label  TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  my_id UUID := auth.uid();
BEGIN
  IF my_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF (p_map_lat IS NULL) <> (p_map_lng IS NULL) THEN
    RAISE EXCEPTION 'map_lat and map_lng must both be set or both be null'
      USING ERRCODE = '22023';
  END IF;

  IF p_map_lat IS NOT NULL THEN
    IF p_map_lat < 29.4 OR p_map_lat > 33.4
       OR p_map_lng < 34.2 OR p_map_lng > 35.95 THEN
      RAISE EXCEPTION 'Coordinates outside Israel bounding box: lat=%, lng=%',
        p_map_lat, p_map_lng
        USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_map_location_label IS NOT NULL AND LENGTH(p_map_location_label) > 500 THEN
    RAISE EXCEPTION 'map_location_label too long (max 500 chars)'
      USING ERRCODE = '22001';
  END IF;

  UPDATE profiles
  SET show_on_map = p_show_on_map,
      updated_at  = NOW()
  WHERE id = my_id;

  INSERT INTO profile_private (id, map_lat, map_lng, map_location_label)
  VALUES (my_id, p_map_lat, p_map_lng, p_map_location_label)
  ON CONFLICT (id) DO UPDATE
    SET map_lat            = EXCLUDED.map_lat,
        map_lng            = EXCLUDED.map_lng,
        map_location_label = EXCLUDED.map_location_label;
END;
$$;

REVOKE EXECUTE ON FUNCTION update_my_map_location(BOOLEAN, NUMERIC, NUMERIC, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION update_my_map_location(BOOLEAN, NUMERIC, NUMERIC, TEXT) FROM anon;
GRANT  EXECUTE ON FUNCTION update_my_map_location(BOOLEAN, NUMERIC, NUMERIC, TEXT) TO authenticated;

-- ============================================================
-- DATA API GRANTS (v0.11.100)
-- ============================================================
-- From 2026-10-30 Supabase no longer grants API access to new
-- tables in "public" by itself (this file builds a NEW project,
-- e.g. the OT-3 test project). Without these lines supabase-js
-- gets "permission denied". RLS still decides which rows each
-- user can see or change. Private tables (profile_private,
-- messages, notifications) get no anon grant: guests never read
-- them, and the map view runs with its owner's rights.
GRANT SELECT ON profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON profile_private TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON profile_private TO service_role;
GRANT SELECT ON profile_expertise_tags TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON profile_expertise_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON profile_expertise_tags TO service_role;
GRANT SELECT ON profile_looking_for_tags TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON profile_looking_for_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON profile_looking_for_tags TO service_role;
GRANT SELECT ON songs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON songs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON songs TO service_role;
GRANT SELECT ON song_files TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_files TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_files TO service_role;
GRANT SELECT ON song_tags TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_tags TO service_role;
GRANT SELECT ON song_ratings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_ratings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_ratings TO service_role;
GRANT SELECT ON song_saves TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_saves TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_saves TO service_role;
GRANT SELECT ON song_suggestions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_suggestions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_suggestions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON messages TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO service_role;
GRANT SELECT ON creator_teams TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON creator_teams TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON creator_teams TO service_role;
GRANT SELECT ON creator_team_members TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON creator_team_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON creator_team_members TO service_role;
GRANT SELECT ON creator_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON creator_reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON creator_reviews TO service_role;
GRANT SELECT ON song_production_checklist TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_production_checklist TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON song_production_checklist TO service_role;


-- ============================================================
-- END OF SCHEMA
-- ============================================================
