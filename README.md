# Laxmi Arora Portfolio CMS — React + Node.js + Netlify

A responsive public portfolio and private content-management dashboard. React powers the UI; Node.js runs through Netlify Functions; Supabase provides authentication, Postgres and image storage.

## Features

- Public portfolio sections: Home, About, Corporate Experience, Growth Highlights, Performance Results, Services, three creative galleries and Contact.
- Private email/password admin login using Supabase Auth.
- Draft and publish workflow for portfolio content.
- Media library with multi-file photo and video upload, title/alt-text editing, publish/unpublish and deletion.
- Custom folders, folder rename/delete, folder assignment and category filters.
- Drag-and-drop image ordering using dnd-kit.
- Serverless Node.js endpoints validate the logged-in Supabase user and use the user's JWT, so database RLS remains in force.
- Netlify-ready build and redirects.

## Requirements

- Node.js 22 or later and npm (the Supabase library needs it; netlify.toml sets 22 for Netlify).
- A Supabase project.
- A Netlify account.

## 1. Create and configure Supabase

1. Create a project at https://supabase.com/.
2. Open **SQL Editor → New query**.
3. Paste and run `database/supabase-setup.sql`.
4. Open **Project Settings → API** and copy the Project URL and anon/public key.
5. In Supabase **Authentication → Providers / Sign In**, keep email/password enabled.
6. In **Authentication → Users**, create the admin user manually. Use the sister's email and a strong password. Do not enable public sign-ups for this private CMS.

The SQL policies allow authenticated users to manage the CMS. Therefore, only create accounts for trusted administrators. For a larger team, replace the broad authenticated policies with an explicit admin-role table and policies before adding users.

## 2. Configure environment variables

Copy `.env.example` to `.env.local` for local development and fill in your values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
```

The anon/public key is designed to be used by the browser. **Never use or expose the Supabase `service_role` key** in this project, frontend, Git repository or Netlify variables. The functions forward the signed-in user's JWT and rely on RLS.

## 3. Install and run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). The portfolio is at `/` and the CMS is at `/admin`.

**Without Supabase keys** the dev server runs in local mode. Sign in with `admin@local.test` / `admin123`. Content and uploaded images are saved in `.local-data/` on your computer; delete that folder to start over. Local mode is never included in a production build, and its data is not copied to Supabase.

**With Supabase keys** in `.env.local` (restart after adding them), the same command uses your Supabase project and runs the functions in `netlify/functions/`. Sign in with the user you created in step 1.

## 4. Deploy to Netlify

Recommended: deploy from a Git repository.

1. Create a private GitHub repository and push this project (do not commit `.env.local`).
2. In Netlify, choose **Add new site → Import an existing project** and connect the repository.
3. Netlify reads `netlify.toml`. Build command: `npm run build`; publish directory: `dist`.
4. In Netlify **Site configuration → Environment variables**, add all four values from `.env.example`.
5. Trigger a deploy.
6. Your URLs will be similar to:
   - Public: `https://YOUR-SITE.netlify.app/`
   - Admin: `https://YOUR-SITE.netlify.app/admin.html` or `/admin/`

You can also deploy with the Netlify CLI:

```bash
npm install
npm run build
npx netlify deploy --prod
```

For a CLI deploy, first link the local project to your Netlify site and configure the environment variables in Netlify.

## 5. Admin workflow

1. Open `/admin` and sign in with the Supabase user created in step 1.
2. Under **Website content**, choose a section and edit its fields. On **Home** you can upload the profile photo. Lists such as jobs, services and galleries have buttons to add, remove and reorder entries.
3. **Save draft** keeps your changes private. **Publish website** saves them and makes them live.
4. Under **Media library**, upload photos or videos to a gallery. Uploads are drafts until you click **Publish** on each item. Videos show as a cover with a play button and play large when clicked; MP4 plays in every browser. To set a video's cover, click **Edit** on it and upload an image or pick a frame with **Use this frame**. An item whose gallery was removed is marked “Not shown on website”: click **Edit** and choose a gallery.
5. Click **Edit** on an image to change its title, description, gallery or folder. Drag the grip to change its order.

Default text for every field is in `src/content.js`; the form layout is in `src/ContentForm.jsx`.

## Security and operational notes

- The admin URL is not secret; authentication and RLS protect the data.
- The database policies in this starter allow all authenticated Supabase users to administer content. Keep sign-ups disabled and create only trusted users. Add role-based authorization before inviting more users.
- The public portfolio and published images are public by design. Do not upload private or confidential images.
- Storage bucket permits JPG, PNG, WEBP and GIF photos (the admin limits these to 10 MB) and MP4, WEBM and MOV videos up to 50 MB. If your project was set up before video support, run `database/enable-video-uploads.sql` and `database/enable-video-thumbnails.sql` once in the SQL Editor.
- This starter uploads files directly from the authenticated browser to Supabase Storage. Node.js functions manage content, folder and media metadata; this avoids routing large image bodies through serverless functions.
- For production hardening, consider adding rate limits, an explicit admin-role table, image dimension limits, backups and a custom domain.
- If you change the site name, edit the initial content in the dashboard. The starter seed text is placeholder copy and should be replaced with the correct portfolio details.

## Project layout

```text
src/                       React public site and CMS
admin.html                 Admin page entry point
vite.config.js, dev/       Build config and development-only server helpers
netlify/functions/         Node.js serverless API
 database/supabase-setup.sql  Database, RLS and storage setup
netlify.toml               Netlify build, functions and redirects
.env.example               Environment variable template
```
