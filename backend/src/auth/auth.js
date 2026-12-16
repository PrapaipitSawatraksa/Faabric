import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { pool } from '../database/pool.js';

// A server restart invalidates cookies issued by the previous process.
const processNonce = randomBytes(32).toString('hex');

function getJwtSecret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  return `${process.env.JWT_SECRET}:${processNonce}`;
}

export async function startSession(user, res) {
  if (!user.active) {
    return res.status(403).json({ error: user.requested_role ? 'บัญชีกำลังรออนุมัติ' : 'บัญชีนี้ไม่พร้อมใช้งาน' });
  }
  await pool.query('UPDATE app_users SET last_seen_at = now() WHERE id = $1 AND active = TRUE', [user.id]);
  const token = jwt.sign({ sub: user.id, role: user.role }, getJwtSecret(), { expiresIn: '8h' });
  res.cookie('dplus_session', token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000, path: '/',
  });
  res.json({ user: { id: user.id, username: user.username, role: user.role } });
}

export async function login(req, res) {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const { rows: [user] } = await pool.query(
    'SELECT id, username, password_hash, role, active, requested_role FROM app_users WHERE username = $1',
    [username],
  );
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
  }
  return startSession(user, res);
}

export async function requireAuth(req, res, next) {
  let id;
  try {
    id = jwt.verify(req.cookies?.dplus_session || '', getJwtSecret()).sub;
  } catch {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
  }
  try {
    const { rows: [user] } = await pool.query(
      'SELECT id, username, role FROM app_users WHERE id = $1 AND active = TRUE', [id],
    );
    if (!user) return res.status(401).json({ error: 'บัญชีนี้ไม่พร้อมใช้งาน' });
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'ไม่มีสิทธิ์ใช้งานส่วนนี้' });
  next();
}
