// Kept apart from lib.js so the public site doesn't download the Supabase client.
export const localMode = __LOCAL_MODE__;
export const apiBase = localMode ? '/__local/api' : '/.netlify/functions';
