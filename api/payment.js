import {createPool} from '../server/db.js';
import {getUser} from '../server/auth.js';

const pool = process.env.DATABASE_URL ? createPool() : null;

export default async function payment(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({error:'Database belum dikonfigurasi.'});
  try {
    if (req.method === 'GET') {
      const r = await pool.query('SELECT id, type, label, account_number, account_name, image FROM zathi.payment_methods ORDER BY id');
      return res.status(200).json({methods:r.rows});
    }
    const user = await getUser(req);
    if (!user) return res.status(401).json({error:'Silakan login.'});
    const check = await pool.query('SELECT 1 FROM zathi.admins WHERE user_id = $1', [user.id]);
    if (!check.rowCount) return res.status(403).json({error:'Akun ini bukan admin.'});
    const id = String(req.body?.id || '');
    if (id && !/^[0-9]{1,15}$/.test(id)) return res.status(400).json({error:'Data tidak valid.'});

    if (req.method === 'DELETE') {
      await pool.query('DELETE FROM zathi.payment_methods WHERE id = $1', [id || null]);
      return res.status(200).json({ok:true});
    }
    if (req.method !== 'POST') return res.status(405).json({error:'Method not allowed.'});

    const type = req.body?.type;
    const label = String(req.body?.label || '').trim();
    const number = String(req.body?.account_number || '').trim();
    const name = String(req.body?.account_name || '').trim();
    let image = String(req.body?.image || '');
    if (!['bank','qris'].includes(type) || !label || label.length > 60) return res.status(400).json({error:'Nama wajib diisi.'});
    if (type === 'bank' && (!/^[0-9 -]{5,40}$/.test(number) || !name || name.length > 80)) return res.status(400).json({error:'Nomor rekening dan atas nama wajib diisi.'});
    if (image && (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 700000)) return res.status(400).json({error:'Gambar harus PNG atau JPG, maksimal 500 KB.'});
    if (type === 'qris' && !image && id) {
      const old = await pool.query('SELECT image FROM zathi.payment_methods WHERE id = $1', [id]);
      image = old.rows[0]?.image || '';
    }
    if (type === 'qris' && !image) return res.status(400).json({error:'Unggah gambar barcode QRIS.'});
    const values = [type, label, type === 'bank' ? number : null, type === 'bank' ? name : null, type === 'qris' ? image : null];
    if (id) await pool.query('UPDATE zathi.payment_methods SET type=$1, label=$2, account_number=$3, account_name=$4, image=$5 WHERE id=$6', [...values, id]);
    else await pool.query('INSERT INTO zathi.payment_methods (type, label, account_number, account_name, image) VALUES ($1,$2,$3,$4,$5)', values);
    return res.status(200).json({ok:true});
  } catch (error) {
    console.error(error);
    return res.status(500).json({error:'Metode pembayaran belum bisa diproses.'});
  }
}
