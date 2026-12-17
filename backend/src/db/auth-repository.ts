import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { createInitialProgress, type PlayerProgress, type User } from '@game/contracts.js';
import { EmailAlreadyUsedError, type AuthRepository, type Credentials, type SessionInput } from '../auth/repository.js';
import { readTeam } from './game-repository.js';
import { synchronizeCharacterUnlocks } from './character-unlocks.js';
import { readRosterDiscovery } from './roster-discovery.js';

const avatarProjection = `CASE WHEN a.id IS NULL THEN NULL ELSE
  jsonb_build_object('id', a.id, 'name', a.name, 'portrait', a.portrait_path) END AS avatar`;

export class PostgresAuthRepository implements AuthRepository {
  constructor(private readonly pool: Pool) {}

  async register(email: string, passwordHash: string, session: SessionInput): Promise<User> {
    const client = await this.pool.connect();
    const user: User = { id: randomUUID(), email, name: 'Aventureiro', avatar: null };
    try {
      await client.query('BEGIN');
      await client.query('INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)', [user.id, email, passwordHash]);
      const { selectedTeam: _team, ...progress } = createInitialProgress();
      const starters = await client.query<{ id: string }>("SELECT id FROM units WHERE enabled AND unlock_condition->>'kind'='starter' ORDER BY roster_order NULLS LAST, id");
      progress.unlockedUnitIds = starters.rows.map((unit) => unit.id);
      await client.query('INSERT INTO player_progress (user_id, data) VALUES ($1, $2)', [user.id, JSON.stringify(progress)]);
      await client.query('INSERT INTO player_team_slots (user_id, slot_index) SELECT $1, generate_series(0, 2)', [user.id]);
      await client.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [session.tokenHash, user.id, session.expiresAt]);
      await client.query('COMMIT');
      return user;
    } catch (error) {
      await client.query('ROLLBACK');
      if ((error as { code?: string; constraint?: string }).code === '23505'
        && (error as { constraint?: string }).constraint === 'users_email_key') {
        throw new EmailAlreadyUsedError();
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async findCredentials(email: string): Promise<Credentials | null> {
    const result = await this.pool.query<Credentials>(`SELECT u.id, u.email, u.name, u.password_hash AS "passwordHash", ${avatarProjection}
      FROM users u LEFT JOIN units a ON a.id = u.avatar_unit_id AND a.enabled WHERE u.email = $1`, [email]);
    return result.rows[0] ?? null;
  }

  async createSession(userId: string, session: SessionInput): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE user_id = $1 AND expires_at <= now()', [userId]);
    await this.pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [session.tokenHash, userId, session.expiresAt]);
  }

  async findSession(tokenHash: string): Promise<User | null> {
    const result = await this.pool.query<User>(
      `SELECT u.id, u.email, u.name, ${avatarProjection},
        to_char(s.expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "sessionExpiresAt"
        FROM sessions s JOIN users u ON u.id = s.user_id
        LEFT JOIN units a ON a.id = u.avatar_unit_id AND a.enabled
        WHERE s.token_hash = $1 AND s.expires_at > now()`, [tokenHash],
    );
    return result.rows[0] ?? null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }

  async updateName(userId: string, name: string): Promise<User> {
    return this.updateProfile(userId, { name });
  }

  async updateProfile(userId: string, updates: { name?: string; avatarUnitId?: string }): Promise<User> {
    const result = await this.pool.query<User>(`WITH updated AS (
      UPDATE users SET name = COALESCE($2, name), avatar_unit_id = COALESCE($3, avatar_unit_id)
      WHERE id = $1 RETURNING id, email, name, avatar_unit_id
    ) SELECT u.id, u.email, u.name, ${avatarProjection}
      FROM updated u LEFT JOIN units a ON a.id = u.avatar_unit_id AND a.enabled`,
    [userId, updates.name ?? null, updates.avatarUnitId ?? null]);
    return result.rows[0];
  }

  async getProgress(userId: string): Promise<PlayerProgress | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query<{ data: PlayerProgress }>('SELECT data FROM player_progress WHERE user_id=$1 FOR UPDATE', [userId]);
      if (!found.rows[0]) { await client.query('COMMIT'); return null; }
      await synchronizeCharacterUnlocks(client, userId, found.rows[0].data);
      const result = await client.query<{ data: PlayerProgress }>('SELECT data FROM player_progress WHERE user_id=$1', [userId]);
      const selectedTeam = await readTeam(client, userId);
      const { revealedUnitIds } = await readRosterDiscovery(client, userId, result.rows[0].data);
      await client.query('COMMIT');
      return { ...result.rows[0].data, selectedTeam, revealedUnitIds };
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
}
