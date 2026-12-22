// Default page text, used when a saved portfolio doesn't have a value yet.
// An empty string is kept as-is, so clearing a field in the CMS hides that text.
export const defaults = {
  site: {
    pageTitle: 'Laxmi Arora | Portfolio', navAbout: 'About', navExperience: 'Experience', navGrowth: 'Growth', navResults: 'Results',
    navServices: 'Services', navWork: 'Work', navContact: 'Contact', footer: 'All rights reserved.'
  },
  hero: { eyebrow: 'Creative portfolio', name: '', role: '', intro: '', profileImage: '', buttonText: 'Explore my work' },
  about: { eyebrow: 'A little about me', heading: 'About me', quote: '', bio: '', secondBio: '', stats: [] },
  experienceText: { eyebrow: 'My journey', heading: 'Corporate Experience' },
  experience: [],
  growthText: {
    eyebrow: 'Making an impact', heading: 'Growth Highlights',
    resultsEyebrow: '', resultsHeading: 'Performance Results'
  },
  growthHighlights: [],
  performanceResults: [],
  servicesText: { eyebrow: 'What I do', heading: 'My Services', note: 'available for custom projects on Upwork & ready-to-use digital products on Etsy' },
  services: [],
  workText: { eyebrow: 'Selected work', heading: 'Creative Portfolio', emptyText: 'Projects will appear here soon.' },
  workSections: [
    { title: 'AI Influencers', galleries: [
      { slug: 'ai-influencers', caption: 'Travel Influencer' },
      { slug: 'ai-fitness-influencers', caption: 'Fitness Influencer' }
    ] },
    { title: 'AI Product Photography & Thumbnails', galleries: [
      { slug: 'product-photography', caption: 'AI Product Photography' },
      { slug: 'youtube-thumbnails', caption: 'YouTube Thumbnails' }
    ] },
    { title: 'Mocha Content Designs', galleries: [{ slug: 'mocha-designs', caption: '' }] }
  ],
  contact: {
    eyebrow: "Let's connect", heading: 'Let us create something meaningful.', text: 'Have a project or collaboration in mind? Get in touch.',
    email: '', linkedin: '', upwork: '', etsy: '', instagram: '', links: []
  }
};

// Image groups that aren't part of a gallery section.
export const fixedGalleries = [
  { slug: 'growth-highlights', title: 'Growth highlights' },
  { slug: 'performance-results', title: 'Performance results' }
];

export function withDefaults(content) {
  const result = { ...(content || {}) };
  // Earlier versions stored a flat `galleries` list; each becomes its own section.
  if (!Array.isArray(result.workSections) && Array.isArray(result.galleries)) {
    result.workSections = result.galleries.map(g => ({ title: g.title, galleries: [{ slug: g.slug, caption: '' }] }));
  }
  delete result.galleries;
  for (const [key, value] of Object.entries(defaults)) {
    result[key] = Array.isArray(value) ? (Array.isArray(result[key]) ? result[key] : value) : { ...value, ...result[key] };
  }
  return result;
}

// Every place an uploaded image can be shown, for the Media library's gallery menus.
export const mediaGalleries = content => [
  ...content.workSections.flatMap(s => (s.galleries || []).map(g => ({
    slug: g.slug, title: [s.title?.replace(/:\s*$/, ''), g.caption].filter(Boolean).join(' › ') || 'Untitled gallery'
  }))),
  ...fixedGalleries
];
