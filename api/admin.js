import {createPool} from '../server/db.js';
import {updateOrderStatus} from '../server/management.js';

const SUPABASE_URL = 'https://sezcybcpxftqaviyhhzd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_c8OFcQGnT2v2dtdGECdyUw_pnK4JdJr';
const pool = process.env.DATABASE_URL ? createPool() : null;

export default async function admin(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({error:'DATABASE_URL belum diisi di server.'});
  try {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) return res.status(401).json({error:'Silakan login.'});
    const who = await fetch(SUPABASE_URL + '/auth/v1/user', {headers:{apikey:SUPABASE_KEY, Authorization:auth}});
    if (!who.ok) return res.status(401).json({error:'Sesi habis, silakan login lagi.'});
    const user = await who.json();
    const check = await pool.query('SELECT 1 FROM zathi.admins WHERE user_id = $1', [user.id]);
    if (!check.rowCount) return res.status(403).json({error:'Akun ini bukan admin.'});

    if (req.method === 'GET') {
      const orders = await pool.query(`SELECT o.id, o.recipient, o.phone, o.address_line, o.payment, o.total, o.status,
         COALESCE(json_agg(json_build_object('name', i.name, 'qty', i.quantity)) FILTER (WHERE i.id IS NOT NULL), '[]') AS items
         FROM zathi.orders o LEFT JOIN zathi.order_items i ON i.order_id = o.id
         GROUP BY o.id ORDER BY o.created_at DESC LIMIT 100`);
      return res.status(200).json({orders:orders.rows});
    }
    if (req.method === 'PATCH') {
      await updateOrderStatus(pool, String(req.body?.id || ''), String(req.body?.status || ''));
      return res.status(200).json({ok:true});
    }
    return res.status(405).json({error:'Method not allowed.'});
  } catch (error) {
    console.error(error);
    return res.status(500).json({error:'Server admin bermasalah.'});
  }
}
