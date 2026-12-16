import 'dotenv/config';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import bcrypt from 'bcryptjs';
import { pool } from '../src/database/pool.js';

const rl = readline.createInterface({ input: stdin, output: stdout });
try {
  const username = (await rl.question('Admin username: ')).trim().toLowerCase();
  const password = await rl.question('Admin password (12+ characters): ');
  if (password.length < 12) throw new Error('Password must have at least 12 characters.');
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    'INSERT INTO app_users (username, password_hash, role) VALUES ($1, $2, $3)',
    [username, hash, 'admin']
  );
  console.log('Admin account created.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await pool.end();
}
