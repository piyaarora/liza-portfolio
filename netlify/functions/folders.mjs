import { getUserClient, methodGuard, parseBody, reply, fail } from './_shared.mjs';
const slugify = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export async function handler(event) {
  const guard = methodGuard(event, ['GET','POST','PATCH','DELETE']); if (guard) return guard;
  try {
    const db = await getUserClient(event);
    if (event.httpMethod === 'GET') {
      const { data, error } = await db.from('media_folders').select('*').order('name'); if (error) throw error; return reply(200,{folders:data});
    }
    const body = parseBody(event);
    if (event.httpMethod === 'POST') {
      const name = String(body.name || '').trim(); if (!name || name.length > 80) throw Object.assign(new Error('Folder name must be 1–80 characters'),{statusCode:400});
      const { data, error } = await db.from('media_folders').insert({name,slug:slugify(name)+'-'+Date.now().toString(36)}).select().single(); if (error) throw error; return reply(201,{folder:data});
    }
    if (!body.id) throw Object.assign(new Error('Folder id is required'),{statusCode:400});
    if (event.httpMethod === 'PATCH') {
      const name = String(body.name || '').trim(); if (!name || name.length > 80) throw Object.assign(new Error('Invalid folder name'),{statusCode:400});
      const { data,error } = await db.from('media_folders').update({name}).eq('id',body.id).select().single(); if(error)throw error; return reply(200,{folder:data});
    }
    const { error } = await db.from('media_folders').delete().eq('id',body.id); if(error)throw error; return reply(200,{message:'Folder deleted; its media moved to Unfiled.'});
  } catch(e) { return fail(e); }
}
