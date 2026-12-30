import {readFile} from 'node:fs/promises';
import {createPool} from '../server/db.js';
import {saveProduct, updateOrderStatus} from '../server/management.js';

const [action, value, status] = process.argv.slice(2);
if (!['product','status'].includes(action) || !value || (action === 'status' && !status)) {
  console.error('Gunakan: node --env-file-if-exists=.env scripts/manage.js product produk.json');
  console.error('Atau: node --env-file-if-exists=.env scripts/manage.js status ID_ORDER STATUS');
  process.exit(1);
}
const pool = createPool();
try {
  if (action === 'product') await saveProduct(pool, JSON.parse(await readFile(value,'utf8')));
  else await updateOrderStatus(pool,value,status);
  console.log('Data berhasil diperbarui.');
} finally {
  await pool.end();
}
