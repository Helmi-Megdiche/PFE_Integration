-- Phase 1: GrowSafe ↔ PFE identity bridge (PostgreSQL only).
-- DO NOT run until Phase 1 bridge service is implemented.
-- Idempotent: safe to re-run via npm run db:migrate.

CREATE TABLE IF NOT EXISTS growsafe_identity_map (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  growsafe_role   VARCHAR(20) NOT NULL CHECK (growsafe_role IN ('parent', 'child')),
  growsafe_id     INTEGER NOT NULL,
  pfe_user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pfe_child_id    UUID REFERENCES children(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT growsafe_identity_map_role_id_unique UNIQUE (growsafe_role, growsafe_id),
  CONSTRAINT growsafe_identity_map_child_role_check CHECK (
    (growsafe_role = 'child' AND pfe_child_id IS NOT NULL)
    OR (growsafe_role = 'parent' AND pfe_child_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_growsafe_identity_map_pfe_user
  ON growsafe_identity_map (pfe_user_id);

CREATE INDEX IF NOT EXISTS idx_growsafe_identity_map_pfe_child
  ON growsafe_identity_map (pfe_child_id)
  WHERE pfe_child_id IS NOT NULL;

COMMENT ON TABLE growsafe_identity_map IS
  'Maps GrowSafe MySQL integer IDs (idp, idenf) to PFE PostgreSQL UUIDs (users.id, children.id).';
