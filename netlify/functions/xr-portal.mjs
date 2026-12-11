import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { authUser, cookieValue, privateHeaders } from '../shared/xr-auth.mjs';

const allowed = new Map([['logoxr.png','image/png'], ...Array.from({length:8},(_,i)=>['flyer'+(i+1)+'.jpg','image/jpeg'])]);
export default async function handler(request) {
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:privateHeaders});
  const url = new URL(request.url);
  const asset = url.pathname.startsWith('/img/') ? url.pathname.slice(5) : url.searchParams.get('file');
  const checked = await authUser(cookieValue(request));
  if (checked.status === 401) {
    if (asset) return new Response(null,{status:401,headers:privateHeaders});
    return new Response(null,{status:303,headers:{...privateHeaders,Location:'/conta/'}});
  }
  if (checked.status !== 200) return new Response('Não foi possível verificar o acesso agora. Tente novamente.',{status:503,headers:privateHeaders});
  if (asset !== null && !allowed.has(asset)) return new Response(null,{status:404,headers:privateHeaders});
  const relative = asset ? 'img/'+asset : 'index.html';
  try {
    const buffer = await readFile(resolve('xr-private',relative));
    const contentType = asset ? allowed.get(asset) : 'text/html; charset=utf-8';
    return new Response(request.method === 'HEAD' ? null : buffer,{
      status:200,headers:{...privateHeaders,'Content-Type':contentType}
    });
  } catch {
    return new Response('Conteúdo temporariamente indisponível.',{status:503,headers:privateHeaders});
  }
}
