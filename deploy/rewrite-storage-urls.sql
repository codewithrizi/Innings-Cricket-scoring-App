-- ─────────────────────────────────────────────────────────────────────────────
-- Point every stored image url at the self-hosted Supabase.
--
-- lib/storage.ts writes ABSOLUTE urls into the database, so the rows still say
-- "…supabase.co" after the migration. Known columns today are User.image,
-- User.photoUrl/photoCutUrl, Team.logoUrl, TeamPlayer.*, TeamSquadMember.*,
-- Club.logoUrl, ClubMember.photoUrl and TournamentTeam.logoUrl — but this scans
-- every text column in `public` so a new one added later is covered too.
--
-- ⚠️  Run deploy/migrate-storage.mjs FIRST. Rewriting urls to files that were
--     never copied turns every avatar into a 404.
-- ⚠️  Take a dump first:  pg_dump "$DIRECT_URL" -Fc -f before-rewrite.dump
--
--   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f deploy/rewrite-storage-urls.sql
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

-- EDIT THESE TWO LINES ────────────────────────────────────────────────────────
SELECT set_config('innings.old_base', 'https://gektmwpnforejlcgqwav.supabase.co/storage/v1/object/public/media/', false);
SELECT set_config('innings.new_base', 'https://sb.codewithrizi.online/storage/v1/object/public/media/',          false);
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  r          record;
  old_base   text := current_setting('innings.old_base');
  new_base   text := current_setting('innings.new_base');
  n          bigint;
  total      bigint := 0;
BEGIN
  IF old_base = new_base THEN
    RAISE EXCEPTION 'old_base and new_base are identical — nothing to do';
  END IF;

  FOR r IN
    SELECT c.table_name, c.column_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema
     AND t.table_name   = c.table_name
     AND t.table_type   = 'BASE TABLE'
    WHERE c.table_schema = 'public'
      AND c.data_type IN ('text', 'character varying')
      AND c.is_updatable = 'YES'
  LOOP
    EXECUTE format(
      'UPDATE public.%I SET %I = replace(%I, $1, $2) WHERE %I LIKE $3',
      r.table_name, r.column_name, r.column_name, r.column_name
    ) USING old_base, new_base, '%' || old_base || '%';

    GET DIAGNOSTICS n = ROW_COUNT;
    IF n > 0 THEN
      RAISE NOTICE '  %.% → % row(s)', r.table_name, r.column_name, n;
      total := total + n;
    END IF;
  END LOOP;

  RAISE NOTICE 'total rows rewritten: %', total;
END $$;

-- Nothing should come back from this. If it does, those columns are not plain
-- text (jsonb, an array) and need rewriting by hand.
SELECT c.table_name, c.column_name
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.data_type NOT IN ('text', 'character varying')
  AND c.data_type IN ('jsonb', 'json', 'ARRAY');

COMMIT;
