// Vercel Function: /api/track (POST). Anonymous play / install / card events -> Supabase. See _track-core.js.
import { supabaseRpc } from './_save-core.js';
import { createTrackHandler } from './_track-core.js';

const { SUPABASE_URL, SUPABASE_ANON_KEY, SAVE_SECRET } = process.env;
const handle = SUPABASE_URL && SUPABASE_ANON_KEY && SAVE_SECRET
  ? createTrackHandler({ rpc: supabaseRpc({ url: SUPABASE_URL, key: SUPABASE_ANON_KEY, secret: SAVE_SECRET }) })
  : async () => new Response(null, { status: 204 });

export const GET = req => handle(req);
export const POST = req => handle(req);
export const PUT = req => handle(req);
export const DELETE = req => handle(req);
