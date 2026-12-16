import 'dotenv/config';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import bcrypt from 'bcryptjs';
import { pool } from '../src/database/pool.js';

const rl = readline.createInterface({ input: stdin, output: stdout });

try {
  const username = (await rl.question('User username: '))
    .trim()
    .toLowerCase();
  const password = await rl.question('User password (12+ characters): ');

  if (!username) throw new Error('Username is required.');
  if (password.length < 12) {
    throw new Error('Password must have at least 12 characters.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const { rows } = await pool.query(
    `INSERT INTO app_users (username, password_hash, role)
     VALUES ($1, $2, $3)
     RETURNING username, role`,
    [username, passwordHash, 'user']
  );

  console.log(`User account created: ${rows[0].username} (${rows[0].role})`);
} catch (error) {
  if (error.code === '23505') {
    console.error('This username already exists.');
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
} finally {
  rl.close();
  await pool.end();
}