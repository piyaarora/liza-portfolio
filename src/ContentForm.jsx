import React, { useState } from 'react';
import { uploadImage, checkImage } from './lib';

const text = (path, label, extra) => ({ path, label, ...extra });
const area = (path, label, extra) => text(path, label, { type: 'area', ...extra });
const image = (path, label) => text(path, label, { type: 'image' });
const note = message => ({ type: 'note', text: message });
const bold = 'Put **double stars** around words to make them bold. Press Enter for a new paragraph.';
const newSlug = () => `gallery-${crypto.randomUUID().slice(0, 8)}`;
const gallery = {
  path: 'galleries', label: 'Galleries in this section', add: 'Add gallery',
  create: () => ({ slug: newSlug(), caption: '' }),
  list: [text('caption', 'Gallery name (optional, e.g. Travel Influencer)')]
};

// What each editor tab shows. `path` is where the value lives in the content.
export const sections = [
  { key: 'hero', label: 'Home', fields: [
    image('hero.profileImage', 'Profile photo'), text('hero.eyebrow', 'Small heading'), text('hero.name', 'Name'), text('hero.role', 'Role'),
    area('hero.intro', 'Short introduction'), text('hero.buttonText', 'Button text')
  ] },
  { key: 'about', label: 'About me', fields: [
    text('about.eyebrow', 'Small heading'), text('about.heading', 'Heading'), area('about.quote', 'Quote'),
    area('about.bio', 'Text', { help: bold, rows: 7 }), area('about.secondBio', 'More text', { help: bold }),
    { path: 'about.stats', label: 'Statistics', add: 'Add statistic', list: [text('number', 'Number (e.g. 3+)'), text('label', 'Description')] }
  ] },
  { key: 'experience', label: 'Experience', fields: [
    text('experienceText.eyebrow', 'Small heading'), text('experienceText.heading', 'Heading'),
    { path: 'experience', label: 'Jobs', add: 'Add job', list: [
      image('logo', 'Company logo'), text('company', 'Company'), text('role', 'Role'), text('period', 'Dates'), text('location', 'Location'),
      area('description', 'Achievements', { help: 'One point per line.', rows: 6 })
    ] }
  ] },
  { key: 'growth', label: 'Growth highlights', fields: [
    text('growthText.eyebrow', 'Growth: small heading'), text('growthText.heading', 'Growth: heading'),
    note('Add account screenshots in the Media library, gallery "Growth highlights".'),
    { path: 'growthHighlights', label: 'Growth text cards (optional)', add: 'Add card', list: [text('title', 'Title'), area('description', 'Description')] }
  ] },
  { key: 'results', label: 'Performance results', fields: [
    text('growthText.resultsEyebrow', 'Results: small heading'), text('growthText.resultsHeading', 'Results: heading'),
    note('Add reel screenshots in the Media library, gallery "Performance results".'),
    { path: 'performanceResults', label: 'Result numbers (optional)', add: 'Add result', list: [text('number', 'Number'), text('label', 'Description')] }
  ] },
  { key: 'services', label: 'Services', fields: [
    text('servicesText.eyebrow', 'Small heading'), text('servicesText.heading', 'Heading'),
    { path: 'services', label: 'Services', add: 'Add service', list: [image('image', 'Picture (optional)'), text('title', 'Name'), area('description', 'Description (optional)')] },
    text('servicesText.note', 'Note under the services')
  ] },
  { key: 'work', label: 'Work galleries', fields: [
    text('workText.eyebrow', 'Small heading'), text('workText.heading', 'Heading'),
    note('Each section has a heading and one or more galleries side by side. Add images to a gallery in the Media library. If you remove a gallery, its images stay in the library but no longer show on the website.'),
    { path: 'workSections', label: 'Sections', add: 'Add section', list: [text('title', 'Section heading'), gallery],
      create: () => ({ title: '', galleries: [gallery.create()] }) },
    text('workText.emptyText', 'Message when nothing is published yet'), note('Galleries and sections with no published photos or videos are hidden on the website.')
  ] },
  { key: 'contact', label: 'Contact', fields: [
    text('contact.eyebrow', 'Small heading'), text('contact.heading', 'Heading'), area('contact.text', 'Text'), text('contact.email', 'Email'),
    text('contact.linkedin', 'LinkedIn link'), text('contact.upwork', 'Upwork link'), text('contact.etsy', 'Etsy link'), text('contact.instagram', 'Instagram link'),
    { path: 'contact.links', label: 'Other links', add: 'Add link', list: [text('label', 'Name'), text('url', 'Link')] }
  ] },
  { key: 'site', label: 'Site settings', fields: [
    text('site.pageTitle', 'Browser tab title'),
    text('site.navAbout', 'Menu: About'), text('site.navExperience', 'Menu: Experience'), text('site.navGrowth', 'Menu: Growth'), text('site.navResults', 'Menu: Results'),
    text('site.navServices', 'Menu: Services'), text('site.navWork', 'Menu: Work'), text('site.navContact', 'Menu: Contact'), text('site.footer', 'Footer text')
  ] }
];

const getAt = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
const setAt = (object, path, value) => {
  const [key, ...rest] = path.split('.');
  return { ...object, [key]: rest.length ? setAt(object[key] || {}, rest.join('.'), value) : value };
};
// Changes may be functions of the latest value, so a slow upload can't undo typing done meanwhile.
const apply = (change, old) => typeof change === 'function' ? change(old) : change;

function ImageField({ label, value, onChange, onError }) {
  const [busy, setBusy] = useState(false);
  async function choose(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try { checkImage(file); onChange((await uploadImage(file)).url); }
    catch (e) { onError(`Could not upload image: ${e.message}`); }
    finally { setBusy(false); }
  }
  return <div className="imageField">
    {value ? <img src={value} alt=""/> : <div className="imageEmpty">No image</div>}
    <div><b>{label}</b><p className="help">JPG, PNG, WEBP or GIF, up to 10 MB.</p>
      <label className="btn uploadBtn">{busy ? 'Uploading…' : value ? 'Change' : 'Upload'}
        <input type="file" aria-label={label} accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={choose}/></label>
      {value && <button type="button" className="smallBtn danger" onClick={() => onChange('')}>Remove</button>}
    </div>
  </div>;
}

function ListField({ field, items, onChange, onError }) {
  const move = (from, to) => onChange(old => { const next = [...old]; next.splice(to, 0, next.splice(from, 1)[0]); return next; });
  const create = field.create || (() => Object.fromEntries(field.list.filter(f => f.path).map(f => [f.path, ''])));
  return <fieldset className="listField"><legend>{field.label}</legend>
    {items.map((item, i) => <div className="listItem" key={i}>
      {field.list.map((f, k) => <Field key={k} field={f} value={item[f.path]} onError={onError}
        onChange={change => onChange(old => old.map((x, n) => n === i ? { ...x, [f.path]: apply(change, x[f.path]) } : x))}/>)}
      <div className="listActions">
        <button type="button" className="smallBtn" disabled={i === 0} aria-label="Move up" onClick={() => move(i, i - 1)}>↑</button>
        <button type="button" className="smallBtn" disabled={i === items.length - 1} aria-label="Move down" onClick={() => move(i, i + 1)}>↓</button>
        <button type="button" className="smallBtn danger" onClick={() => onChange(old => old.filter((_, n) => n !== i))}>Remove</button>
      </div>
    </div>)}
    <button type="button" className="btn light" onClick={() => onChange(old => [...(old || []), create()])}>+ {field.add}</button>
  </fieldset>;
}

function Field({ field, value, onChange, onError }) {
  if (field.type === 'note') return <p className="formNote">{field.text}</p>;
  if (field.list) return <ListField field={field} items={value || []} onChange={onChange} onError={onError}/>;
  if (field.type === 'image') return <ImageField label={field.label} value={value} onChange={onChange} onError={onError}/>;
  const props = { value: value ?? '', onChange: e => onChange(e.target.value) };
  const input = field.type === 'select'
    ? <select {...props} value={value || field.options[0][0]}>{field.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    : field.type === 'area' ? <textarea rows={field.rows || 3} {...props}/> : <input type="text" {...props}/>;
  return <label>{field.label}{field.help && <small>{field.help}</small>}{input}</label>;
}

export function ContentForm({ section, draft, update, onError }) {
  return <div className="contentForm">{section.fields.map((field, i) =>
    <Field key={i} field={field} value={field.path && getAt(draft, field.path)} onError={onError}
      onChange={change => update(current => setAt(current, field.path, apply(change, getAt(current, field.path))))}/>
  )}</div>;
}
