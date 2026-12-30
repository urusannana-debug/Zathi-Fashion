import express from 'express';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createPool, getCatalog} from './db.js';
import {placeOrder} from './orders.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = express();
let pool = null;
if (process.env.DATABASE_URL) pool = createPool();
app.use(express.json({limit:'32kb'}));
app.get('/api/catalog', async (_req, res) => {
  if (!pool) return res.json({demo:true});
  try { res.json(await getCatalog(pool)); }
  catch { res.status(503).json({error:'Katalog belum tersedia.'}); }
});
app.post('/api/checkout', async (req, res) => {
  if (!pool) return res.status(503).json({error:'Database belum dikonfigurasi.'});
  try { res.status(201).json(await placeOrder(pool, req.body)); }
  catch (error) { res.status(400).json({error:error.message || 'Pesanan gagal dibuat.'}); }
});
app.get('/', (_req, res) => res.sendFile(path.join(root,'index.html')));
for (const dir of ['assets','css','js','vendor']) app.use('/'+dir, express.static(path.join(root,dir)));
app.get('/style.css', (_req,res) => res.sendFile(path.join(root,'style.css')));
const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => console.log('Zathi lokal di http://127.0.0.1:'+port+(pool?'':' (mode demo lokal)')));
