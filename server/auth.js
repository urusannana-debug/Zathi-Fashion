const SUPABASE_URL = 'https://sezcybcpxftqaviyhhzd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_c8OFcQGnT2v2dtdGECdyUw_pnK4JdJr';

export async function getUser(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  const res = await fetch(SUPABASE_URL + '/auth/v1/user', {headers:{apikey:SUPABASE_KEY, Authorization:auth}});
  return res.ok ? res.json() : null;
}
