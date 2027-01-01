import {createPool} from '../server/db.js';
import {getUser} from '../server/auth.js';

const pool = process.env.DATABASE_URL ? createPool() : null;

export default async function orders(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({error:'Method not allowed.'});
  if (!pool) return res.status(503).json({error:'Database belum dikonfigurasi.'});
  try {
    const user = await getUser(req);
    if (!user) return res.status(401).json({error:'Silakan login dulu.'});
    const result = await pool.query(
      `SELECT o.id, o.total, o.status, o.payment, o.created_at,
         COALESCE(json_agg(json_build_object('name', i.name, 'qty', i.quantity)) FILTER (WHERE i.id IS NOT NULL), '[]') AS items
       FROM zathi.orders o LEFT JOIN zathi.order_items i ON i.order_id = o.id
       WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 100`,
      [user.id]
    );
    return res.status(200).json({orders:result.rows});
  } catch (error) {
    console.error(error);
    return res.status(500).json({error:'Riwayat order belum tersedia.'});
  }
}
