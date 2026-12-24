import React, { useRef, useState } from 'react';
import { checkImage, isVideo, uploadImage } from './lib';

// Picks a still for a video: upload an image, or capture the frame currently shown in the player.
function ThumbnailPicker({ video, value, onChange, onError }) {
  const player = useRef(null), [busy, setBusy] = useState('');
  async function save(file, label) {
    setBusy(label);
    try { checkImage(file); onChange((await uploadImage(file)).url); }
    catch (e) { onError(e.message); }
    finally { setBusy(''); }
  }
  function chooseFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) save(file, 'upload');
  }
  function useFrame() {
    const v = player.current;
    if (!v?.videoWidth) return onError('Play or move the video to the frame you want first.');
    const canvas = document.createElement('canvas');
    // Keep thumbnails light: at most 1280px on the longer side.
    const scale = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    canvas.width = Math.round(v.videoWidth * scale); canvas.height = Math.round(v.videoHeight * scale);
    try {
      canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => blob ? save(new File([blob], `thumbnail-${Date.now()}.jpg`, { type: 'image/jpeg' }), 'frame') : onError('Could not capture this frame.'), 'image/jpeg', 0.88);
    } catch { onError('This video does not allow frame capture. Upload a thumbnail image instead.'); }
  }
  return <div className="thumbPicker">
    <span className="fieldLabel">Video thumbnail (cover)</span>
    <p className="help">Shown before the video plays. Upload an image, or play the video, pause on a good moment and click “Use this frame”.</p>
    <div className="thumbGrid">
      <div className="thumbPreview">{value ? <img src={value} alt="Current thumbnail"/> : <span>No thumbnail yet: the first frame is shown.</span>}</div>
      <video ref={player} src={video} controls playsInline muted crossOrigin="anonymous" preload="metadata"/>
    </div>
    <div className="listActions">
      <label className="smallBtn uploadBtn">{busy === 'upload' ? 'Uploading…' : 'Upload image'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={!!busy} onChange={chooseFile}/></label>
      <button type="button" className="smallBtn" disabled={!!busy} onClick={useFrame}>{busy === 'frame' ? 'Saving frame…' : 'Use this frame'}</button>
      {value && <button type="button" className="smallBtn danger" disabled={!!busy} onClick={() => onChange(null)}>Remove thumbnail</button>}
    </div>
  </div>;
}

export function MediaEditor({ item, folders, galleries, onSave, onClose, onError }) {
  const [form, setForm] = useState({ title: item.title, alt_text: item.alt_text || '', category: item.category, folder_id: item.folder_id || '', poster_url: item.poster_url || null });
  const bind = k => ({ value: form[k], onChange: e => setForm({ ...form, [k]: e.target.value }) });
  const video = isVideo(item.image_url);
  function submit(e) {
    e.preventDefault();
    const changes = { ...form, folder_id: form.folder_id || null };
    // Only send the thumbnail when it changed, so photos never touch that column.
    if ((item.poster_url || null) === form.poster_url) delete changes.poster_url;
    onSave(changes);
  }
  return <form className="contentForm mediaEditor" onSubmit={submit}>
    <label>Title<input type="text" {...bind('title')}/></label>
    <label>Description (for screen readers)<input type="text" {...bind('alt_text')}/></label>
    <label>Gallery<select {...bind('category')}>
      {!galleries.some(g => g.slug === form.category) && <option value={form.category}>Not shown on website: choose a gallery</option>}
      {galleries.map(g => <option key={g.slug} value={g.slug}>{g.title || 'Untitled gallery'}</option>)}
    </select></label>
    <label>Folder<select {...bind('folder_id')}><option value="">Unfiled</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    {video && <ThumbnailPicker video={item.image_url} value={form.poster_url} onChange={url => setForm(f => ({ ...f, poster_url: url }))} onError={onError}/>}
    <div className="listActions"><button className="btn">Save</button><button type="button" className="btn light" onClick={onClose}>Cancel</button></div>
  </form>;
}
