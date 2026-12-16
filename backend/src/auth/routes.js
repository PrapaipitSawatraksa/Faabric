import { randomBytes } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { login, requireAuth, startSession } from './auth.js';
import { pool } from '../database/pool.js';

const router = Router();
const staffRoles = ['user', 'engineering', 'qc'];
const roles = new Set(['admin', 'plant_admin', 'user', 'engineering', 'qc']);

router.post('/login', (req, res, next) => login(req, res).catch(next));

const google = new OAuth2Client();

router.post('/google', async (req, res, next) => {
  const audience = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!audience) return res.status(503).json({ error: 'Google Sign-In is not configured.' });
  if (!req.is('application/json')) return res.sendStatus(415);
  const { credential, register, requestedRole } = req.body ?? {};
  if (typeof credential !== 'string' || credential.length > 8192) return res.sendStatus(400);

  let identity;
  try {
    identity = (await google.verifyIdToken({ idToken: credential, audience })).getPayload();
  } catch {
    return res.status(401).json({ error: 'ยืนยันบัญชี Google ไม่สำเร็จ' });
  }
  if (!identity?.sub || !identity.email_verified) return res.sendStatus(401);

  try {
    const { rows: [user] } = await pool.query(
      'SELECT id, username, role, active, requested_role FROM app_users WHERE google_sub = $1',
      [identity.sub],
    );
    if (user) return await startSession(user, res);
    if (register !== true) return res.status(404).json({ error: 'กรุณาสมัครด้วย Google ก่อนเข้าสู่ระบบ' });

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    if (!/^[a-z0-9_.-]{3,32}$/.test(username) || username === 'faabricadmin' ||
        requestedRole === 'admin' || !roles.has(requestedRole)) {
      return res.status(400).json({ error: 'กรุณาตรวจชื่อผู้ใช้และเลือกตำแหน่ง' });
    }
    const hash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    const result = await pool.query(
      `INSERT INTO app_users (username, password_hash, role, active, requested_role, google_sub)
       VALUES ($1, $2, 'user', FALSE, $3, $4) ON CONFLICT DO NOTHING`,
      [username, hash, requestedRole, identity.sub],
    );
    if (!result.rowCount) return res.status(409).json({ error: 'ชื่อผู้ใช้หรือบัญชี Google นี้ถูกใช้แล้ว' });
    res.status(201).json({ pending: true });
  } catch (error) {
    next(error);
  }
});

router.post('/register', async (req, res, next) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const password = req.body?.password;
  const requestedRole = req.body?.requestedRole;
  if (requestedRole === 'admin' || !roles.has(requestedRole)) return res.status(400).json({ error: 'กรุณาเลือกตำแหน่ง' });
  if (!/^[a-z0-9_.-]{3,32}$/.test(username) ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'กรุณาตรวจชื่อผู้ใช้และรหัสผ่าน' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      "INSERT INTO app_users (username, password_hash, role, active, requested_role) VALUES ($1, $2, 'user', FALSE, $3) ON CONFLICT (username) DO NOTHING",
      [username, hash, requestedRole],
    );
    if (!result.rowCount) return res.status(409).json({ error: 'ชื่อผู้ใช้นี้ถูกใช้แล้ว' });
    res.status(201).json({ username });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE app_users SET last_seen_at = now() WHERE id = $1 AND active = TRUE AND (last_seen_at IS NULL OR last_seen_at < now() - interval '15 seconds')",
      [req.user.id],
    );
    res.json({ user: req.user });
  } catch (error) {
    next(error);
  }
});

router.get('/users', requireAuth, async (req, res, next) => {
  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && req.user.role !== 'plant_admin') return res.status(403).json({ error: 'ไม่มีสิทธิ์ใช้งานส่วนนี้' });
  try {
    const { rows } = await pool.query(
      `SELECT id, username, role, active, requested_role AS "requestedRole", last_seen_at AS "lastSeenAt",
        COALESCE(active AND last_seen_at > now() - interval '45 seconds', FALSE) AS online
       FROM app_users
       WHERE $1 OR (id <> $2 AND lower(username) <> 'faabricadmin' AND role = ANY($3::text[])
         AND (requested_role IS NULL OR requested_role = ANY($3::text[])))
       ORDER BY active, username`,
      [isAdmin, req.user.id, staffRoles],
    );
    res.json({ users: rows });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id/role', requireAuth, async (req, res, next) => {
  if (!['admin', 'plant_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'ไม่มีสิทธิ์ใช้งานส่วนนี้' });
  }
  const { id } = req.params;
  const role = req.body?.role;
  if (role === 'admin' || !roles.has(role) || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
    return res.status(400).json({ error: 'ข้อมูลสิทธิ์ไม่ถูกต้อง' });
  }
  if (id.toLowerCase() === req.user.id) return res.status(400).json({ error: 'เปลี่ยนสิทธิ์ของตัวเองไม่ได้' });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      // Serialize role edits and verify the actor still has permission after acquiring the lock.
      await db.query('SELECT pg_advisory_xact_lock(164652201)');
      const { rows: [actor] } = await db.query('SELECT role FROM app_users WHERE id = $1 AND active = TRUE', [req.user.id]);
      const isAdmin = actor?.role === 'admin';
      const canManageStaff = actor?.role === 'plant_admin' && staffRoles.includes(role);
      if (!isAdmin && !canManageStaff) {
        await db.query('ROLLBACK');
        return res.status(403).json({ error: 'ไม่มีสิทธิ์ใช้งานส่วนนี้' });
      }
      const { rows: [user] } = await db.query(
        `UPDATE app_users SET role = $1, active = TRUE, requested_role = NULL
         WHERE id = $2 AND role <> 'admin' AND lower(username) <> 'faabricadmin' AND (
           $3 OR (role = ANY($4::text[]) AND (active OR requested_role = ANY($4::text[])))
         )
         RETURNING id, username, role, active, NULL::text AS "requestedRole", last_seen_at AS "lastSeenAt",
           COALESCE(last_seen_at > now() - interval '45 seconds', FALSE) AS online`,
        [role, id, isAdmin, staffRoles],
      );
      await db.query('COMMIT');
      if (!user) return res.status(404).json({ error: 'ไม่พบผู้ใช้' });
      res.json({ user });
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id', requireAuth, async (req, res, next) => {
  const { id } = req.params;
  const deactivate = req.query.mode === 'deactivate';
  if (!['admin', 'plant_admin'].includes(req.user.role) || req.user.id === id.toLowerCase()) return res.sendStatus(403);
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      (!deactivate && req.query.mode !== 'permanent')) return res.sendStatus(400);

  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SELECT pg_advisory_xact_lock(164652201)');
      const { rows: [actor] } = await db.query('SELECT role FROM app_users WHERE id = $1 AND active', [req.user.id]);
      if (!['admin', 'plant_admin'].includes(actor?.role)) {
        await db.query('ROLLBACK');
        return res.sendStatus(403);
      }
      const isAdmin = actor.role === 'admin';
      const target = await db.query(
        `SELECT id FROM app_users
         WHERE id = $1 AND lower(username) <> 'faabricadmin' AND role = ANY($2::text[])
           AND ($3 OR requested_role IS NULL OR requested_role = ANY($2::text[]))
         FOR UPDATE`,
        [id, isAdmin ? ['plant_admin', ...staffRoles] : staffRoles, isAdmin],
      );
      if (!target.rowCount) {
        await db.query('ROLLBACK');
        return res.sendStatus(404);
      }
      if (deactivate) {
        await db.query('UPDATE app_users SET active = FALSE, requested_role = NULL WHERE id = $1', [id]);
      } else {
        const projects = await db.query('SELECT 1 FROM design_scenes WHERE owner_id = $1 LIMIT 1', [id]);
        if (projects.rowCount) {
          await db.query('ROLLBACK');
          return res.status(409).json({ error: 'บัญชีนี้ยังมีโปรเจกต์อยู่' });
        }
        await db.query('DELETE FROM app_users WHERE id = $1', [id]);
      }
      await db.query('COMMIT');
      res.status(204).end();
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('dplus_session', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
  res.status(204).end();
});

export default router;