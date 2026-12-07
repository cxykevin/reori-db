import { ReoriDB } from '../src/reori-db.js';

export async function onRequest(request) {
  const db = new ReoriDB({
    base: 'https://reori.cn/f/example/.db/',
    token: request.headers.get('authorization')?.replace(/^Bearer\s+/i, ''),
  });
  const result = await db.list('/', { limit: 20 });
  return new Response(JSON.stringify(result), {
    headers: { 'content-type': 'application/json' },
  });
}
