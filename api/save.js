// Vercel Function: /api/save (GET / PUT). Cloud saves for logged-in players. See _save-core.js.
import { createRemoteJWKSet } from 'jose';
import { createSaveHandler, supabaseRpc } from './_save-core.js';

const APP_ID = 'cmx8g2yzx020b0hjyrwff0enc';
const jwks = createRemoteJWKSet(new URL(`https://auth.privy.io/api/v1/apps/${APP_ID}/jwks.json`), { cooldownDuration: 30_000, cacheMaxAge: 600_000 });
const { SUPABASE_URL, SUPABASE_ANON_KEY, SAVE_SECRET } = process.env;
const handle = SUPABASE_URL && SUPABASE_ANON_KEY && SAVE_SECRET
  ? createSaveHandler({ appId: APP_ID, jwks, rpc: supabaseRpc({ url: SUPABASE_URL, key: SUPABASE_ANON_KEY, secret: SAVE_SECRET }) })
  : async () => new Response(JSON.stringify({ error: 'not_configured' }), { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const GET = req => handle(req);
export const PUT = req => handle(req);
export const POST = req => handle(req);
export const DELETE = req => handle(req);
