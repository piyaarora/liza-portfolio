import { getUserClient, methodGuard, parseBody, reply, fail } from './_shared.mjs';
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
      const allowed = {}; for (const k of ['title','alt_text','category','folder_id','sort_order','published']) if (k in body) allowed[k]=body[k];
      if ('title' in allowed) allowed.title=String(allowed.title).slice(0,160);
      const { data,error } = await db.from('portfolio_media').update(allowed).eq('id',body.id).select().single(); if(error)throw error; return reply(200,{item:data});
    }
    if (!body.id) throw Object.assign(new Error('Media id is required'),{statusCode:400});
    const { data: item,error: readError } = await db.from('portfolio_media').select('storage_path').eq('id',body.id).single(); if(readError)throw readError;
    const { error: deleteError } = await db.from('portfolio_media').delete().eq('id',body.id); if(deleteError)throw deleteError;
    const { error: storageError } = await db.storage.from('portfolio-media').remove([item.storage_path]);
    if(storageError) return reply(200,{message:'Media record removed; storage cleanup needs attention.'});
    return reply(200,{message:'Media deleted'});
  } catch(e) { return fail(e); }
}
