import { createClient } from '@supabase/supabase-js';
import { reply, methodGuard, serverOptions } from './_shared.mjs';
export async function handler(event) {
  const guard = methodGuard(event, ['GET']); if (guard) return guard;
  try {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return reply(500, { error: 'Server Supabase environment variables are missing' });
    const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, serverOptions);
    const [{ data: row, error }, { data: media, error: mediaError }, { data: folders, error: folderError }] = await Promise.all([
      db.rpc('get_published_portfolio'),
      db.from('portfolio_media').select('id,title,alt_text,category,folder_id,image_url,sort_order').eq('published', true).order('sort_order'),
      db.from('media_folders').select('id,name,slug').order('name')
    ]);
    if (error || mediaError || folderError) throw error || mediaError || folderError;
    return reply(200, { content: row || {}, media: media || [], folders: folders || [] });
  } catch (e) { return reply(500, { error: e.message }); }
}
