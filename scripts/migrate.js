import {readFile} from 'node:fs/promises';
import {createPool} from '../server/db.js';

const pool = createPool();
try {
  const sql = await readFile(new URL('../database/001_demo.sql', import.meta.url), 'utf8');
  await pool.query(sql);
  console.log('Tabel dan data demo Zathi siap.');
} finally {
  await pool.end();
}
