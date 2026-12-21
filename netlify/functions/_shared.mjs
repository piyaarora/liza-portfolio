import { createClient } from '@supabase/supabase-js';
import WebSocket from 'ws';

// supabase-js needs a WebSocket class, which Node only has built in from version 22.
// The functions never use realtime; this just lets them start on any Node version.
export const serverOptions = { realtime: { transport: WebSocket } };

export function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Content-Type': 'application/json'
  };
}
export function reply(statusCode, body) {
  return { statusCode, headers: corsHeaders(), body: JSON.stringify(body) };
}
export function methodGuard(event, methods) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: corsHeaders(), body: '' };
  if (!methods.includes(event.httpMethod)) return reply(405, { error: 'Method not allowed' });
  return null;
}
export async function getUserClient(event) {
  const auth = event.headers.authorization || event.headers.Authorization;
  if (!auth?.startsWith('Bearer ')) throw Object.assign(new Error('Sign in required'), { statusCode: 401 });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw Object.assign(new Error('Server Supabase environment variables are missing'), { statusCode: 500 });
  const client = createClient(url, key, { ...serverOptions, global: { headers: { Authorization: auth } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw Object.assign(new Error('Invalid or expired session'), { statusCode: 401 });
  return client;
}
export function parseBody(event) {
  try { return JSON.parse(event.body || '{}'); }
  catch { throw Object.assign(new Error('Invalid JSON body'), { statusCode: 400 }); }
}
export function fail(error) { return reply(error.statusCode || 400, { error: error.message || 'Request failed' }); }
