import { authUser, secondsRemaining, setCookie, privateHeaders } from '../shared/xr-auth.mjs';

export default async function handler(request) {
  const origin = request.headers.get('Origin');
  if ((origin && origin !== new URL(request.url).origin) ||
    request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    return new Response(null,{status:403,headers:privateHeaders});
  }
  if (request.method === 'DELETE') {
    return new Response(null,{status:204,headers:{...privateHeaders,'Set-Cookie':setCookie('',0)}});
  }
  if (request.method !== 'POST') return new Response(null,{status:405,headers:privateHeaders});
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  const verified = await authUser(token);
  if (verified.status !== 200) return new Response(null,{status:verified.status,headers:privateHeaders});
  const seconds = secondsRemaining(token);
  if (!seconds) return new Response(null,{status:401,headers:privateHeaders});
  return new Response(null,{status:204,headers:{...privateHeaders,'Set-Cookie':setCookie(token,seconds)}});
}
