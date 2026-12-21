import { createClient } from '@supabase/supabase-js';
import { apiBase, localMode } from './api-base';
import { localClient, uploadLocal } from './local-client';
export { isVideo } from './media';
const url = __SUPABASE_URL__, key = __SUPABASE_ANON_KEY__;
export { localMode };
export const configured = localMode || Boolean(url && key);
// createClient throws on an empty URL, which would leave the admin page blank.
export const supabase = localMode ? localClient : configured ? createClient(url, key) : null;
const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const VIDEO_TYPES = { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov' };
const MB = 1024 * 1024;
export function checkImage(file) {
  if (!IMAGE_TYPES[file.type]) throw Error(`${file.name}: unsupported image format`);
  if (file.size > 10 * MB) throw Error(`${file.name}: maximum file size is 10 MB`);
}
// Photos (10 MB) or videos (50 MB, the Supabase free plan's per-file limit) for the media library.
export function checkMedia(file) {
  if (VIDEO_TYPES[file.type]) {
    if (file.size > 50 * MB) throw Error(`${file.name}: maximum video size is 50 MB`);
  } else if (IMAGE_TYPES[file.type]) checkImage(file);
  else throw Error(`${file.name}: unsupported file type. Use JPG, PNG, WEBP, GIF, MP4, WEBM or MOV.`);
}
export async function uploadImage(file) {
  if (localMode) return uploadLocal(file);
  const ext = IMAGE_TYPES[file.type] || VIDEO_TYPES[file.type] || '';
  const base = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
  const path = `uploads/${crypto.randomUUID()}-${base}${ext}`;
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
