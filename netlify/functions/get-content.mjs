import { createClient } from '@supabase/supabase-js';
import { reply, methodGuard, serverOptions } from './_shared.mjs';
const COLUMNS = 'id,title,alt_text,category,folder_id,image_url,sort_order';
// Includes video thumbnails; falls back to the older columns until enable-video-thumbnails.sql has run.
async function publishedMedia(db) {
  const query = columns => db.from('portfolio_media').select(columns).eq('published', true).order('sort_order');
  const result = await query(`${COLUMNS},poster_url`);
  return result.error && /poster_url/.test(result.error.message) ? query(COLUMNS) : result;
}
export async function handler(event) {
  const guard = methodGuard(event, ['GET']); if (guard) return guard;
  try {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return reply(500, { error: 'Server Supabase environment variables are missing' });
    const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, serverOptions);
    const [{ data: row, error }, { data: media, error: mediaError }, { data: folders, error: folderError }] = await Promise.all([
      db.rpc('get_published_portfolio'),
      publishedMedia(db),
      db.from('media_folders').select('id,name,slug').order('name')
    ]);
    if (error || mediaError || folderError) throw error || mediaError || folderError;
    return reply(200, { content: row || {}, media: media || [], folders: folders || [] });
  } catch (e) { return reply(500, { error: e.message }); }
}
