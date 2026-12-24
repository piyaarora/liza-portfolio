// Development-only helpers for `npm run dev`. Nothing here is deployed.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, '.local-data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const LOCAL_USER = { email: 'admin@local.test', password: 'admin123' };
const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const VIDEO_TYPES = { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov' };
const MEDIA_TYPES = { ...IMAGE_TYPES, ...VIDEO_TYPES };
const MB = 1024 * 1024;

const httpError = (status, message) => Object.assign(new Error(message), { status });
function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

// Same /admin redirect that netlify.toml provides in production.
export function adminRoute() {
  const rewrite = server => {
    server.middlewares.use((req, _res, next) => {
      if (/^\/admin\/?(\?|$)/.test(req.url)) req.url = req.url.replace(/^\/admin\/?/, '/admin.html');
      next();
    });
  };
  return { name: 'admin-route', configureServer: rewrite, configurePreviewServer: rewrite };
}

// With Supabase configured: run the real Netlify functions inside the dev server.
export function netlifyFunctions({ url, key }) {
  return {
    name: 'netlify-functions-dev',
    configureServer(server) {
      process.env.SUPABASE_URL ||= url;
      process.env.SUPABASE_ANON_KEY ||= key;
      server.middlewares.use('/.netlify/functions', async (req, res) => {
        try {
          const name = req.url.split('?')[0].slice(1);
          const file = path.join(ROOT, 'netlify/functions', `${name}.mjs`);
          if (!/^[a-z][a-z-]*$/.test(name) || !fs.existsSync(file)) return send(res, 404, { error: 'Function not found' });
          const { handler } = await server.ssrLoadModule(file);
          const result = await handler({ httpMethod: req.method, headers: req.headers, body: (await readBody(req)).toString() });
          res.writeHead(result.statusCode, result.headers);
          res.end(result.body);
        } catch (e) { send(res, 500, { error: e.message }); }
      });
    }
  };
}

// Without Supabase: a small file-backed stand-in, stored in .local-data/.
function loadDb() {
  if (fs.existsSync(DB_FILE)) return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  // Reuse the starter content from the SQL file so there is a single source for it.
  const sql = fs.readFileSync(path.join(ROOT, 'database/supabase-setup.sql'), 'utf8');
  const content = JSON.parse(sql.match(/values \(1,\s*'(\{[\s\S]*?\})'::jsonb/)[1].replaceAll("''", "'"));
  const folder = (name, slug) => ({ id: randomUUID(), name, slug });
  return {
    token: randomUUID(),
    draft: content,
    published: structuredClone(content),
    folders: [folder('AI Influencers', 'ai-influencers'), folder('AI Product Photography & Thumbnails', 'product-photography'), folder('Mocha Content Designs', 'mocha-designs')],
    media: []
  };
}

export function localBackend() {
  return {
    name: 'local-backend',
    configureServer(server) {
      const db = loadDb();
      const save = () => {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(`${DB_FILE}.tmp`, JSON.stringify(db, null, 2));
        fs.renameSync(`${DB_FILE}.tmp`, DB_FILE);
      };
      save();

      const bySort = (a, b) => a.sort_order - b.sort_order;
      const byName = (a, b) => a.name.localeCompare(b.name);
      const find = (list, id) => list.find(x => x.id === id) || (() => { throw httpError(404, 'Item not found'); })();
      const folderName = value => {
        const name = String(value || '').trim();
        if (!name || name.length > 80) throw httpError(400, 'Folder name must be 1–80 characters');
        return name;
      };
      const uploadFile = name => path.join(DATA_DIR, 'uploads', path.basename(name));

      const routes = {
        'GET content': () => ({ draft: db.draft, published: db.published }),
        'PUT content': ({ draft }) => {
          if (!draft || typeof draft !== 'object' || Array.isArray(draft)) throw httpError(400, 'Draft must be a JSON object');
          db.draft = draft;
          return { draft };
        },
        'POST content': () => { db.published = structuredClone(db.draft); return { message: 'Published' }; },
        'GET folders': () => ({ folders: [...db.folders].sort(byName) }),
        'POST folders': body => {
          const folder = { id: randomUUID(), name: folderName(body.name), slug: randomUUID() };
          db.folders.push(folder);
          return { folder };
        },
        'PATCH folders': body => {
          const folder = find(db.folders, body.id);
          folder.name = folderName(body.name);
          return { folder };
        },
        'DELETE folders': ({ id }) => {
          db.folders = db.folders.filter(f => f.id !== id);
          db.media.forEach(m => { if (m.folder_id === id) m.folder_id = null; });
          return { message: 'Folder deleted' };
        },
        'GET media': () => ({ media: [...db.media].sort(bySort) }),
        'POST media': ({ title, alt_text, category, folder_id, storage_path, image_url }) => {
          const item = { id: randomUUID(), title, alt_text, category, folder_id, storage_path, image_url, sort_order: 0, published: false };
          db.media.unshift(item);
          return { item };
        },
        'PATCH media': body => {
          const item = find(db.media, body.id);
          if ('poster_url' in body && body.poster_url !== item.poster_url && item.poster_url) fs.rmSync(uploadFile(item.poster_url), { force: true });
          for (const k of ['title', 'alt_text', 'category', 'folder_id', 'sort_order', 'published', 'poster_url']) if (k in body) item[k] = body[k];
          return { item };
        },
        'DELETE media': ({ id }) => {
          const item = find(db.media, id);
          db.media = db.media.filter(m => m !== item);
          fs.rmSync(uploadFile(item.storage_path), { force: true });
          if (item.poster_url) fs.rmSync(uploadFile(item.poster_url), { force: true });
          return { message: 'Media deleted' };
        }
      };

      server.middlewares.use('/__local', async (req, res) => {
        try {
          const { pathname } = new URL(req.url, 'http://localhost');
          const [, area, name] = pathname.split('/');

          if (req.method === 'GET' && area === 'uploads') {
            const file = uploadFile(decodeURIComponent(name || ''));
            const type = Object.keys(MEDIA_TYPES).find(t => MEDIA_TYPES[t] === path.extname(file));
            if (!type || !fs.existsSync(file)) return send(res, 404, { error: 'File not found' });
            res.setHeader('Content-Type', type);
            res.setHeader('Accept-Ranges', 'bytes');
            // Browsers fetch video in byte ranges (Safari requires it to play at all).
            const size = fs.statSync(file).size, range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
            if (range && (range[1] || range[2])) {
              const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
              const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
              if (start >= size || start > end) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${size}`); return res.end(); }
              res.statusCode = 206;
              res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
              res.setHeader('Content-Length', end - start + 1);
              return fs.createReadStream(file, { start, end }).pipe(res);
            }
            res.setHeader('Content-Length', size);
            return fs.createReadStream(file).pipe(res);
          }
          if (req.method === 'GET' && name === 'get-content') {
            return send(res, 200, { content: db.published, media: db.media.filter(m => m.published).sort(bySort), folders: db.folders });
          }
          if (req.method === 'POST' && area === 'login') {
            const { email, password } = JSON.parse(await readBody(req));
            if (email !== LOCAL_USER.email || password !== LOCAL_USER.password) throw httpError(401, 'Invalid login credentials');
            return send(res, 200, { token: db.token });
          }

          if (req.headers.authorization !== `Bearer ${db.token}`) throw httpError(401, 'Sign in required');
          if (req.method === 'POST' && area === 'upload') {
            const contentType = req.headers['content-type'], ext = MEDIA_TYPES[contentType];
            if (!ext) throw httpError(400, 'Unsupported file format');
            const limit = VIDEO_TYPES[contentType] ? 50 : 10;
            const bytes = await readBody(req);
            if (bytes.length > limit * MB) throw httpError(413, `Maximum file size is ${limit} MB`);
            const filename = randomUUID() + ext;
            fs.mkdirSync(path.join(DATA_DIR, 'uploads'), { recursive: true });
            fs.writeFileSync(uploadFile(filename), bytes);
            return send(res, 201, { path: `uploads/${filename}`, url: `/__local/uploads/${filename}` });
          }
          const route = area === 'api' && routes[`${req.method} ${name}`];
          if (!route) throw httpError(404, 'Not found');
          const result = route(JSON.parse((await readBody(req)).toString() || '{}'));
          if (req.method !== 'GET') save();
          send(res, 200, result);
        } catch (e) { send(res, e.status || 400, { error: e.message }); }
      });

      server.httpServer?.once('listening', () => setTimeout(() => server.config.logger.info(
        `\n  Local mode (no Supabase keys found). Data is saved in .local-data/\n  Admin: /admin   login: ${LOCAL_USER.email} / ${LOCAL_USER.password}\n`), 200));
    }
  };
}
