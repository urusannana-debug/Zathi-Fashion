import {createPool} from '../server/db.js';
import {getUser} from '../server/auth.js';

const pool = process.env.DATABASE_URL ? createPool() : null;

export default async function profile(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({error:'Database belum dikonfigurasi.'});
  try {
    const user = await getUser(req);
    if (!user) return res.status(401).json({error:'Silakan login dulu.'});
    if (req.method === 'GET') {
      const r = await pool.query('SELECT phone, address FROM zathi.profiles WHERE user_id = $1', [user.id]);
      return res.status(200).json(r.rows[0] || {phone:'', address:''});
    }
    if (req.method === 'POST') {
      const phone = String(req.body?.phone || '').trim();
      const address = String(req.body?.address || '').trim();
      if (!/^\+?[0-9 -]{8,20}$/.test(phone)) return res.status(400).json({error:'Nomor telepon tidak valid.'});
      if (!address || address.length > 300) return res.status(400).json({error:'Alamat wajib diisi, maksimal 300 karakter.'});
      await pool.query(
        `INSERT INTO zathi.profiles (user_id, phone, address) VALUES ($1,$2,$3)
         ON CONFLICT (user_id) DO UPDATE SET phone = $2, address = $3, updated_at = now()`,
        [user.id, phone, address]
      );
      return res.status(200).json({phone, address});
    }
    return res.status(405).json({error:'Method not allowed.'});
  } catch (error) {
    console.error(error);
    return res.status(500).json({error:'Profil belum bisa diproses.'});
  }
}
