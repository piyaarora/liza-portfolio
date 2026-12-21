import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { apiBase } from './api-base';
import { withDefaults } from './content';
import { isVideo } from './media';
import './style.css';
import './site.css';

const Eyebrow = ({ children }) => children ? <span className="eyebrow">{children}</span> : null;
// Accept links typed without https://
const href = url => /^https?:\/\//i.test(url) ? url : `https://${url}`;
// Text with **bold** words; each line becomes its own paragraph.
const Rich = ({ text }) => (text || '').split(/\n+/).filter(line => line.trim()).map((line, i) =>
  <p key={i}>{line.split(/\*\*(.+?)\*\*/g).map((part, k) => k % 2 ? <strong key={k}>{part}</strong> : part)}</p>);
// "#t=0.1" makes browsers (Safari included) show the first frame as the cover.
const Shot = ({ item }) => isVideo(item.image_url)
  ? <video src={`${item.image_url}#t=0.1`} controls playsInline preload="metadata" title={item.title} aria-label={item.alt_text || item.title}/>
  : <img src={item.image_url} alt={item.alt_text || item.title} title={item.title} loading="lazy"/>;

function App() {
  const [site, setSite] = useState(null), [media, setMedia] = useState([]), [menu, setMenu] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    fetch(`${apiBase}/get-content`).then(r => r.json()).then(d => {
      if (d.error) throw Error(d.error);
      setSite(withDefaults(d.content));
      setMedia(d.media || []);
    }).catch(e => setError(e.message));
  }, []);
  useEffect(() => { if (site?.site.pageTitle) document.title = site.site.pageTitle; }, [site]);

  if (error) return <main className="container"><p>Portfolio couldn't load: {error}</p></main>;
  if (!site) return <main className="container"><p>Loading portfolio…</p></main>;

  const { site: s, hero: h, about: a, contact: c, experienceText: ex, growthText: g, servicesText: sv, workText: w } = site;
  const images = slug => media.filter(x => x.category === slug).sort((x, y) => x.sort_order - y.sort_order);
  const growthShots = images('growth-highlights'), reelShots = images('performance-results');
  const nav = [['about', s.navAbout], ['experience', s.navExperience], ['growth', s.navGrowth], ['services', s.navServices], ['work', s.navWork], ['contact', s.navContact]].filter(x => x[1]);
  const links = [['LinkedIn', c.linkedin], ['Upwork', c.upwork], ['Etsy', c.etsy], ['Instagram', c.instagram], ...(c.links || []).map(x => [x.label || x.url, x.url])].filter(x => x[1]);

  return <>
    <header className="top"><nav className="container nav">
      <a className="brand" href="#home">{h.name || 'Portfolio'}</a>
      <button className="mobile" aria-label="Menu" onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
      <div className={`links ${menu ? 'show' : ''}`}>{nav.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{label}</a>)}</div>
    </nav></header>
    <main>
      <section className="hero" id="home"><div className="container heroGrid">
        <div><Eyebrow>{h.eyebrow}</Eyebrow><h1>{h.name || 'Your Name'}</h1><h3>{h.role}</h3><p>{h.intro}</p>
          {h.buttonText && <a className="btn" href="#work">{h.buttonText} <ArrowUpRight size={17}/></a>}</div>
        {h.profileImage ? <img className="portrait" src={h.profileImage} alt={h.name}/> : <div className="portrait placeholder">Your portrait</div>}
      </div></section>

      <section id="about" className="container about">
        <div><Eyebrow>{a.eyebrow}</Eyebrow><h2>{a.heading}</h2>{a.quote && <blockquote>{a.quote}</blockquote>}
          {a.stats.length > 0 && <div className="stats">{a.stats.map((x, i) => <div className="stat" key={i}><strong>{x.number}</strong><span>{x.label}</span></div>)}</div>}</div>
        <div className="prose"><Rich text={a.bio}/><Rich text={a.secondBio}/></div>
      </section>

      <section className="tint" id="experience"><div className="container"><Eyebrow>{ex.eyebrow}</Eyebrow><h2>{ex.heading}</h2>
        <div className="timeline">{site.experience.map((x, i) => <article key={i}>
          <div className="jobHead">{x.logo && <img src={x.logo} alt=""/>}
            <div><small>{[x.period, x.location].filter(Boolean).join(' · ')}</small><h3>{[x.role, x.company].filter(Boolean).join(' — ')}</h3></div></div>
          <ul>{(x.description || '').split('\n').filter(l => l.trim()).map((l, k) => <li key={k}>{l.replace(/^\s*[-•]\s*/, '')}</li>)}</ul>
        </article>)}</div>
      </div></section>

      <section className="container" id="growth"><Eyebrow>{g.eyebrow}</Eyebrow><h2>{g.heading}</h2>
        {growthShots.length > 0 && <div className="shots">{growthShots.map(x => <Shot key={x.id} item={x}/>)}</div>}
        {site.growthHighlights.length > 0 && <div className="cards">{site.growthHighlights.map((x, i) => <article key={i}><h3>{x.title}</h3><p>{x.description}</p></article>)}</div>}
        {g.resultsEyebrow && <span className="eyebrow subEyebrow">{g.resultsEyebrow}</span>}
        <h2 className="subhead">{g.resultsHeading}</h2>
        {reelShots.length > 0 && <div className="reels">{reelShots.map(x => <Shot key={x.id} item={x}/>)}</div>}
        <div className="results">{site.performanceResults.map((x, i) => <article key={i}><strong>{x.number}</strong><span>{x.label}</span></article>)}</div>
      </section>

      <section className="tint dark" id="services"><div className="container"><Eyebrow>{sv.eyebrow}</Eyebrow><h2>{sv.heading}</h2>
        <div className="cards">{site.services.map((x, i) => <article key={i}>{x.image && <img src={x.image} alt="" loading="lazy"/>}<h3>{x.title}</h3>{x.description && <p>{x.description}</p>}</article>)}</div>
        {sv.note && <p className="note">{sv.note}</p>}
      </div></section>

      <section id="work" className="dark"><div className="container work"><Eyebrow>{w.eyebrow}</Eyebrow><h2>{w.heading}</h2>
        {site.workSections.map((section, i) => { const galleries = section.galleries || []; return <div className="galleryBlock" key={i}>
          {section.title && <h3>{section.title}</h3>}
          <div className={`galleryRow ${galleries.length > 1 ? 'two' : ''}`}>{galleries.map(gal => { const items = images(gal.slug); return <div key={gal.slug}>
            {gal.caption && <h4>{gal.caption}</h4>}
            <div className="gallery">{items.map(item => <figure key={item.id}><Shot item={item}/><figcaption>{item.title}</figcaption></figure>)}
              {items.length === 0 && <p className="muted">{w.emptyText}</p>}</div>
          </div>; })}</div>
        </div>; })}
      </div></section>

      <section className="contact" id="contact"><div className="container"><Eyebrow>{c.eyebrow}</Eyebrow><h2>{c.heading}</h2><p>{c.text}</p>
        <div className="contactLinks">{c.email && <a href={`mailto:${c.email}`}>Email ↗</a>}{links.map(([label, url], i) => <a key={i} href={href(url)} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
      </div></section>
    </main>
    <footer>© {new Date().getFullYear()} {h.name || 'Portfolio'}. {s.footer}</footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
