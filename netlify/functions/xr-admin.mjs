const response = (status, data) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const supabaseUrl = 'https://ttzjqkhwktdcenbwybkm.supabase.co';
const apikey = 'sb_publishable__qNu0f4JiEhp6XvkHkmfJA_w4DPVeJN';

export default async function handler(request) {
  if (request.method !== 'GET') return response(405, { ok: false });
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || token.length > 12000) return response(401, { ok: false });
  const owner = process.env.XR_ADMIN_USER_ID?.trim().toLowerCase();
  if (!owner || !uuid.test(owner)) return response(503, { ok: false, code: 'ADMIN_NOT_CONFIGURED' });
  try {
    const auth = await fetch(supabaseUrl + '/auth/v1/user', {
      headers: { apikey, Authorization: 'Bearer ' + token },
      redirect: 'error', signal: AbortSignal.timeout(7000)
    });
    if (auth.status === 401 || auth.status === 403) return response(401, { ok: false });
    if (!auth.ok) return response(502, { ok: false });
    const user = await auth.json();
    if (user.id?.toLowerCase() !== owner || !user.email_confirmed_at) return response(403, { ok: false });
    return response(200, { ok: true, title: 'Painel do administrador', detail: 'Acesso de proprietário confirmado.' });
  } catch {
    return response(502, { ok: false });
  }
}
