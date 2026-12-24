import { getUserClient, methodGuard, parseBody, reply, fail } from './_shared.mjs';
// Storage path of a file in our bucket, from its public URL (null for anything else).
const storagePath = url => { const m = /\/portfolio-media\/(uploads\/[^?#]+)$/.exec(url || ''); return m ? decodeURIComponent(m[1]) : null; };
// Before database/enable-video-thumbnails.sql has run, the poster_url column does not exist.
const missingPosterColumn = e => /poster_url/.test(e?.message || '') && /column|schema/i.test(e?.message || '');
const posterSetupError = () => Object.assign(new Error('Video thumbnails need one database update: run database/enable-video-thumbnails.sql in the Supabase SQL Editor.'), { statusCode: 400 });
export async function handler(event) {
  const guard = methodGuard(event, ['GET','POST','PATCH','DELETE']); if (guard) return guard;
  try {
    const db = await getUserClient(event);
    if (event.httpMethod === 'GET') {
      const { data,error } = await db.from('portfolio_media').select('*').order('sort_order').order('created_at',{ascending:false}); if(error)throw error; return reply(200,{media:data});
    }
    const body = parseBody(event);
    if (event.httpMethod === 'POST') {
      const required = ['title','category','storage_path','image_url'];
      if (required.some(k => typeof body[k] !== 'string' || !body[k].trim())) throw Object.assign(new Error('Missing media metadata'),{statusCode:400});
      if (!body.storage_path.startsWith('uploads/')) throw Object.assign(new Error('Invalid storage path'),{statusCode:400});
      const { data,error } = await db.from('portfolio_media').insert({title:body.title.slice(0,160),alt_text:String(body.alt_text||'').slice(0,240),category:body.category,folder_id:body.folder_id||null,storage_path:body.storage_path,image_url:body.image_url,sort_order:Number(body.sort_order)||0,published:false}).select().single();
      if(error)throw error; return reply(201,{item:data});
    }
    if (event.httpMethod === 'PATCH') {
      if (!body.id) throw Object.assign(new Error('Media id is required'),{statusCode:400});
      const allowed = {}; for (const k of ['title','alt_text','category','folder_id','sort_order','published','poster_url']) if (k in body) allowed[k]=body[k];
      if ('title' in allowed) allowed.title=String(allowed.title).slice(0,160);
      let oldPoster = null;
      if ('poster_url' in allowed) {
        if (allowed.poster_url !== null && (typeof allowed.poster_url !== 'string' || !/^https?:\/\//.test(allowed.poster_url) || allowed.poster_url.length > 1000)) throw Object.assign(new Error('Invalid thumbnail URL'),{statusCode:400});
        const { data: before, error: readError } = await db.from('portfolio_media').select('poster_url').eq('id',body.id).single();
        if (readError) throw missingPosterColumn(readError) ? posterSetupError() : readError;
        oldPoster = before.poster_url;
      }
      const { data,error } = await db.from('portfolio_media').update(allowed).eq('id',body.id).select().single();
      if(error) throw missingPosterColumn(error) ? posterSetupError() : error;
      // A replaced or removed thumbnail is no longer used anywhere.
      const stale = oldPoster !== allowed.poster_url && storagePath(oldPoster);
      if (stale) await db.storage.from('portfolio-media').remove([stale]);
      return reply(200,{item:data});
    }
    if (!body.id) throw Object.assign(new Error('Media id is required'),{statusCode:400});
    const { data: item,error: readError } = await db.from('portfolio_media').select('*').eq('id',body.id).single(); if(readError)throw readError;
    const { error: deleteError } = await db.from('portfolio_media').delete().eq('id',body.id); if(deleteError)throw deleteError;
    const { error: storageError } = await db.storage.from('portfolio-media').remove([item.storage_path, storagePath(item.poster_url)].filter(Boolean));
    if(storageError) return reply(200,{message:'Media record removed; storage cleanup needs attention.'});
    return reply(200,{message:'Media deleted'});
  } catch(e) { return fail(e); }
}
