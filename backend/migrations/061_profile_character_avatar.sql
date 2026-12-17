ALTER TABLE users ADD COLUMN avatar_unit_id text REFERENCES units(id) ON DELETE SET NULL;
CREATE INDEX users_avatar_unit_id_idx ON users (avatar_unit_id) WHERE avatar_unit_id IS NOT NULL;
