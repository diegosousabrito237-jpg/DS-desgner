export const supabaseUrl = 'https://ttzjqkhwktdcenbwybkm.supabase.co';
export const apikey = 'sb_publishable__qNu0f4JiEhp6XvkHkmfJA_w4DPVeJN';

export const cookie = '__Host-xr_portal';
export const privateHeaders = {
  'Cache-Control':'private, no-store, max-age=0',
  'Netlify-CDN-Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'strict-origin-when-cross-origin',
  'X-Robots-Tag':'noindex, nofollow'
};
const jwtFormat = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export const validFormat = value => typeof value === 'string' && value.length <= 3600 && jwtFormat.test(value);
export const cookieValue = request => {
  const entries = (request.headers.get('Cookie') ?? '').split(';').map(x=>x.trim());
  const found = entries.find(x => x.startsWith(cookie+'='));
  return found?.slice(cookie.length+1);
};
export const setCookie = (value,maxAge) =>
  cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge;
export const authUser = async token => {
  if (!validFormat(token)) return {status:401};
  try {
    const result = await fetch(supabaseUrl+'/auth/v1/user', {
      headers:{apikey,Authorization:'Bearer '+token},
      signal:AbortSignal.timeout(6500),redirect:'error'
    });
    if ([401,403].includes(result.status)) return {status:401};
    if (!result.ok) return {status:503};
    const user = await result.json();
    return { status: user?.id && user.email_confirmed_at && !user.is_anonymous ? 200 : 401 };
  } catch { return {status:503}; }
};
export const secondsRemaining = token => {
  try {
    const parsed = JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));
    if (!Number.isSafeInteger(parsed.exp)) return 0;
    return Math.max(0,Math.min(3600,parsed.exp - Math.floor(Date.now()/1000)));
  } catch {return 0;}
};
