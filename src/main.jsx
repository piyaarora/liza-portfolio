import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, ChevronLeft, ChevronRight, Menu, Play, X } from 'lucide-react';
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
// onRatio reports the picture's width/height once known; onOpen shows it large (videos play there).
// A video tile shows its thumbnail, or else its first frame ("#t=0.1" makes Safari show it too).
const Shot = ({ item, onRatio, onOpen }) => {
  const label = item.alt_text || item.title;
  if (!isVideo(item.image_url)) return <img src={item.image_url} alt={label} title={item.title} loading="lazy"
    onLoad={e => onRatio?.(item.id, e.target.naturalWidth / e.target.naturalHeight)} onClick={onOpen} className={onOpen ? 'zoomable' : undefined}/>;
  return <button type="button" className="videoTile" onClick={onOpen} aria-label={`Play video${label ? `: ${label}` : ''}`}>
    {item.poster_url
      ? <img src={item.poster_url} alt="" loading="lazy" onLoad={e => onRatio?.(item.id, e.target.naturalWidth / e.target.naturalHeight)}/>
      : <video src={`${item.image_url}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1}
          onLoadedMetadata={e => onRatio?.(item.id, e.target.videoWidth / e.target.videoHeight)}/>}
    <span className="playIcon"><Play size={26} fill="currentColor"/></span>
  </button>;
};

// Two galleries side by side: widths chosen so both end at the same height.
// A gallery of width w is rows·(w − (cols−1)·gap)/(cols·ratio) + (rows−1)·gap tall, which is a·w + b.
const TILE_GAP = 14, ROW_GAP = 36;
function equalHeightColumns([one, two]) {
  if (!one.ratio || !two.ratio) return '1fr 1fr';
  const line = ({ items, ratio }) => { const rows = Math.ceil(items.length / 2); return { a: rows / (2 * ratio), b: (rows - 1) * TILE_GAP - rows * TILE_GAP / (2 * ratio) }; };
  const g1 = line(one), g2 = line(two), share = g2.a / (g1.a + g2.a), shift = (g2.b - g1.b) / (g1.a + g2.a);
  if (share < 0.3 || share > 0.7) return '1fr 1fr'; // very different galleries: keep them readable instead
  return `calc((100% - ${ROW_GAP}px) * ${share.toFixed(4)} + ${shift.toFixed(1)}px) 1fr`;
}

const median = list => { const v = list.filter(Boolean).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : 0; };
// Wide collages (e.g. 2:1 screenshots of many designs) need the full width to be readable.
const WIDE = 1.9;

// Full-screen viewer for photos and videos: arrows / keyboard to move, Esc or backdrop click to close.
function Lightbox({ list, index, setIndex, close }) {
  const item = list[index], go = step => setIndex((index + step + list.length) % list.length);
  useEffect(() => {
    const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    document.addEventListener('keydown', key); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  });
  return <div className="lightbox" role="dialog" aria-modal="true" onClick={close}>
    <button className="lbClose" aria-label="Close" onClick={close}><X/></button>
    {list.length > 1 && <button className="lbNav prev" aria-label="Previous" onClick={e => { e.stopPropagation(); go(-1); }}><ChevronLeft/></button>}
    <figure onClick={e => e.stopPropagation()}>{isVideo(item.image_url)
      ? <video key={item.id} src={item.image_url} poster={item.poster_url || undefined} controls autoPlay playsInline/>
      : <img src={item.image_url} alt={item.alt_text || item.title}/>}
      <figcaption>{item.title?.trim() && <span>{item.title}</span>}{list.length > 1 && <small>{index + 1} / {list.length}</small>}</figcaption></figure>
    {list.length > 1 && <button className="lbNav next" aria-label="Next" onClick={e => { e.stopPropagation(); go(1); }}><ChevronRight/></button>}
  </div>;
}

// Fades content in as it scrolls into view. Runs after every render and only picks up
// elements it has not seen yet, so newly loaded galleries animate too.
const REVEAL = 'main section .eyebrow, main section h2, .galleryBlock>h3, .galleryRow h4, .stat, .prose p, .timeline article, .cards article, .gallery figure, .reels>*, .shots>*, .results article, .note, .contactLinks a';
function useReveal() {
  const seen = React.useRef(null);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    seen.current ||= new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('in'); seen.current.unobserve(el);
      // Once shown, drop the classes so hover effects keep their own quick transitions.
      setTimeout(() => el.classList.remove('reveal', 'in'), 800 + parseFloat(el.style.getPropertyValue('--delay')) * 1000);
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll(REVEAL).forEach(el => {
      if (el.dataset.reveal) return;
      el.dataset.reveal = '1';
      // Neighbours appear one after another, a little apart.
      const index = [...el.parentElement.children].indexOf(el);
      el.style.setProperty('--delay', `${Math.min(index, 6) * 0.07}s`);
      el.classList.add('reveal');
      seen.current.observe(el);
    });
  });
}

function App() {
  const [ratios, setRatios] = useState({}), [zoom, setZoom] = useState(null);
  const [site, setSite] = useState(null), [media, setMedia] = useState([]), [menu, setMenu] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    fetch(`${apiBase}/get-content`).then(r => r.json()).then(d => {
      if (d.error) throw Error(d.error);
      setSite(withDefaults(d.content));
      setMedia(d.media || []);
    }).catch(e => setError(e.message));
  }, []);
  useReveal();
  useEffect(() => { if (site?.site.pageTitle) document.title = site.site.pageTitle; }, [site]);

  if (error) return <main className="container"><p>Portfolio couldn't load: {error}</p></main>;
  if (!site) return <main className="container"><p>Loading portfolio…</p></main>;

  const { site: s, hero: h, about: a, contact: c, experienceText: ex, growthText: g, servicesText: sv, workText: w } = site;
  const images = slug => media.filter(x => x.category === slug).sort((x, y) => x.sort_order - y.sort_order);
  const growthShots = images('growth-highlights'), reelShots = images('performance-results');
  const onRatio = (id, r) => r > 0 && setRatios(old => old[id] === r ? old : { ...old, [id]: r });
  // Opens the viewer on one item of a list; the arrows then move through the rest of it.
  const opener = list => item => () => setZoom({ list, index: list.indexOf(item) });
  const shotProps = list => { const open = opener(list); return item => ({ item, onRatio, onOpen: open(item) }); };
  const nav = [['about', s.navAbout], ['services', s.navServices], ['experience', s.navExperience], ['growth', s.navGrowth], ['results', s.navResults], ['work', s.navWork], ['contact', s.navContact]].filter(x => x[1]);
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

      <section className="dark" id="services"><div className="container"><Eyebrow>{sv.eyebrow}</Eyebrow><h2>{sv.heading}</h2>
        <div className="cards">{site.services.map((x, i) => <article key={i}>{x.image && <img src={x.image} alt="" loading="lazy"/>}<h3>{x.title}</h3>{x.description && <p>{x.description}</p>}</article>)}</div>
        {sv.note && <p className="note">{sv.note}</p>}
      </div></section>

      <section className="tint" id="experience"><div className="container"><Eyebrow>{ex.eyebrow}</Eyebrow><h2>{ex.heading}</h2>
        <div className="timeline">{site.experience.map((x, i) => <article key={i}>
          <div className="jobHead">{x.logo && <img src={x.logo} alt=""/>}
            <div><small>{[x.period, x.location].filter(Boolean).join(' · ')}</small><h3>{[x.role, x.company].filter(Boolean).join(' — ')}</h3></div></div>
          <ul>{(x.description || '').split('\n').filter(l => l.trim()).map((l, k) => <li key={k}>{l.replace(/^\s*[-•]\s*/, '')}</li>)}</ul>
        </article>)}</div>
      </div></section>

      <section className="dark" id="growth"><div className="container"><Eyebrow>{g.eyebrow}</Eyebrow><h2>{g.heading}</h2>
        {growthShots.length > 0 && <div className="shots">{growthShots.map(x => <Shot key={x.id} {...shotProps(growthShots)(x)}/>)}</div>}
        {site.growthHighlights.length > 0 && <div className="cards">{site.growthHighlights.map((x, i) => <article key={i}><h3>{x.title}</h3><p>{x.description}</p></article>)}</div>}
      </div></section>

      <section id="results"><div className="container resultsSection"><Eyebrow>{g.resultsEyebrow}</Eyebrow><h2>{g.resultsHeading}</h2>
        {reelShots.length > 0 && <div className="reels">{reelShots.map(x => <Shot key={x.id} {...shotProps(reelShots)(x)}/>)}</div>}
        {site.performanceResults.length > 0 && <div className="results">{site.performanceResults.map((x, i) => <article key={i}><strong>{x.number}</strong><span>{x.label}</span></article>)}</div>}
      </div></section>

      <section className="dark" id="work"><div className="container work"><Eyebrow>{w.eyebrow}</Eyebrow><h2>{w.heading}</h2>
        {!site.workSections.some(sec => (sec.galleries || []).some(gal => images(gal.slug).length)) && w.emptyText && <p className="muted">{w.emptyText}</p>}
        {site.workSections.map((section, i) => {
          // Each gallery's tiles share one shape: the typical shape of its own pictures.
          const galleries = (section.galleries || []).map(gal => { const items = images(gal.slug); return { ...gal, items, ratio: median(items.map(x => ratios[x.id])) }; })
            .filter(gal => gal.items.length > 0); // empty galleries stay hidden until something is published in them
          const stacked = galleries.length < 2 || galleries.some(gal => gal.ratio >= WIDE);
          if (galleries.length === 0) return null; // nothing published in this section yet
          return <div className="galleryBlock" key={i}>
            {section.title && <h3>{section.title}</h3>}
            <div className={`galleryRow ${stacked ? '' : 'two'}`} style={stacked ? undefined : { gridTemplateColumns: equalHeightColumns(galleries) }}>{galleries.map(gal => {
              const r = gal.ratio || 4 / 3, wide = r >= WIDE, props = shotProps(gal.items);
              const cols = wide ? Math.min(2, gal.items.length) : stacked ? (r < 1.2 ? 4 : 3) : 2;
              return <div key={gal.slug}>
                {gal.caption && <h4>{gal.caption}</h4>}
                <div className={`gallery ${wide ? 'wide' : ''}`} style={{ '--cols': cols, '--ratio': r }}>{gal.items.map(item => <figure key={item.id}><Shot {...props(item)}/>{item.title?.trim() && <figcaption>{item.title}</figcaption>}</figure>)}
</div>
              </div>; })}</div>
          </div>; })}
      </div></section>

      <section className="contact" id="contact"><div className="container"><Eyebrow>{c.eyebrow}</Eyebrow><h2>{c.heading}</h2><p>{c.text}</p>
        <div className="contactLinks">{c.email && <a href={`mailto:${c.email}`}>Email ↗</a>}{links.map(([label, url], i) => <a key={i} href={href(url)} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
      </div></section>
    </main>
    {zoom && zoom.index >= 0 && <Lightbox list={zoom.list} index={zoom.index} setIndex={index => setZoom({ ...zoom, index })} close={() => setZoom(null)}/>}
    <footer>© {new Date().getFullYear()} {h.name || 'Portfolio'}. {s.footer}</footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
