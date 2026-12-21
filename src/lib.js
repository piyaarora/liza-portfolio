import { createClient } from '@supabase/supabase-js';
import { apiBase, localMode } from './api-base';
import { localClient, uploadLocal } from './local-client';
const url = __SUPABASE_URL__, key = __SUPABASE_ANON_KEY__;
export { localMode };
export const configured = localMode || Boolean(url && key);
// createClient throws on an empty URL, which would leave the admin page blank.
export const supabase = localMode ? localClient : configured ? createClient(url, key) : null;
export function checkImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) throw Error(`${file.name}: unsupported image format`);
  if (file.size > 10 * 1024 * 1024) throw Error(`${file.name}: maximum file size is 10 MB`);
}
export async function uploadImage(file) {
  if (localMode) return uploadLocal(file);
  const path = `uploads/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
  const bucket = supabase.storage.from('portfolio-media');
  const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return { path, url: bucket.getPublicUrl(path).data.publicUrl };
}
export async function api(path, method='GET', body) {
  const { data:{session} } = await supabase.auth.getSession();
  const headers = {'Content-Type':'application/json'};
  if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
  const response = await fetch(`${apiBase}/${path}`, {method,headers,...(body ? {body:JSON.stringify(body)} : {})});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
