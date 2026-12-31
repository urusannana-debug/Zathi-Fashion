import {createPool} from '../server/db.js';
import {placeOrder} from '../server/orders.js';
import {getUser} from '../server/auth.js';

const pool = process.env.DATABASE_URL ? createPool() : null;

export default async function checkout(req, res) {
  if (req.method !== 'POST') return res.status(405).json({error:'Method not allowed.'});
  if (!pool) return res.status(503).json({error:'Database belum dikonfigurasi.'});
  try {
    const user = await getUser(req);
    if (!user) return res.status(401).json({error:'Silakan login dulu.'});
    return res.status(201).json(await placeOrder(pool, req.body, user.id));
  } catch (error) {
    console.error(error);
    return res.status(400).json({error:error.message || 'Pesanan gagal dibuat.'});
  }
}
