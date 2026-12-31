import {createPool, getCatalog} from '../server/db.js';

const pool = process.env.DATABASE_URL ? createPool() : null;

export default async function catalog(req, res) {
  if (req.method !== 'GET') return res.status(405).json({error:'Method not allowed.'});
  if (!pool) return res.status(200).json({demo:true});
  try {
    return res.status(200).json(await getCatalog(pool));
  } catch {
    return res.status(503).json({error:'Katalog belum tersedia.'});
  }
}

