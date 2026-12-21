import { getUserClient, methodGuard, parseBody, reply, fail } from './_shared.mjs';
export async function handler(event) {
  const guard = methodGuard(event, ['GET','PUT','POST']); if (guard) return guard;
  try {
    const db = await getUserClient(event);
    if (event.httpMethod === 'GET') {
      const { data, error } = await db.from('portfolio_content').select('draft,published,updated_at,published_at').eq('id',1).single();
      if (error) throw error; return reply(200, data);
    }
    const body = parseBody(event);
    if (event.httpMethod === 'PUT') {
      if (!body.draft || typeof body.draft !== 'object' || Array.isArray(body.draft)) throw Object.assign(new Error('Draft must be a JSON object'),{statusCode:400});
      const { data, error } = await db.from('portfolio_content').update({ draft: body.draft, updated_at: new Date().toISOString() }).eq('id',1).select('draft,updated_at').single();
      if (error) throw error; return reply(200, data);
    }
    const { data: current, error: readError } = await db.from('portfolio_content').select('draft').eq('id',1).single();
    if (readError) throw readError;
    const { data, error } = await db.from('portfolio_content').update({ published: current.draft, published_at: new Date().toISOString() }).eq('id',1).select('published,published_at').single();
    if (error) throw error; return reply(200, { message:'Published', ...data });
  } catch (e) { return fail(e); }
}
