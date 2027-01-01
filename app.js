import express from 'express';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createPool, getCatalog} from './server/db.js';
import checkout from './api/checkout.js';
import orders from './api/orders.js';
import profile from './api/profile.js';
import admin from './api/admin.js';
import payment from './api/payment.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();
let pool = null;
if (process.env.DATABASE_URL) pool = createPool();
app.all('/api/payment', express.json({limit:'1mb'}), payment);
app.use(express.json({limit:'32kb'}));
app.all('/api/admin', admin);
app.get('/api/catalog', async (_req, res) => {
  if (!pool) return res.json({demo:true});
  try { res.json(await getCatalog(pool)); }
  catch { res.status(503).json({error:'Katalog belum tersedia.'}); }
});
app.all('/api/checkout', checkout);
app.all('/api/orders', orders);
app.all('/api/profile', profile);
app.get('/', (_req, res) => res.sendFile(path.join(root,'index.html')));
for (const dir of ['assets','css','js','vendor']) app.use('/'+dir, express.static(path.join(root,dir)));
app.get('/style.css', (_req,res) => res.sendFile(path.join(root,'style.css')));
export default app;
