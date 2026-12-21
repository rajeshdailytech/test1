# ArtsyBySam — Photography Portfolio & Google Drive Gallery CMS

Cloudflare Workers serves the website. Google Apps Script reads photos from Google Drive and stores gallery display settings in Script Properties. This version does not require Cloudflare KV.

## Google Apps Script setup

The complete script is in apps-script/Code.gs.

1. Open your existing Apps Script project and replace its source with apps-script/Code.gs.
2. Confirm CONFIG.GALLERY_FOLDER_ID matches your existing MyGallery folder ID.
3. In Project Settings → Script Properties, add WORKER_SHARED_SECRET with a long random value. Generate one with: openssl rand -hex 32
4. Deploy a new web-app version. Keep the deployed URL configured in src/index.js.
5. The Apps Script account must have access to every gallery folder.

The first authenticated admin read initializes settings from the folders currently inside MyGallery, preserving folders such as Events and Home. Removing a gallery from the admin page does not delete its Drive folder or photos.

## Cloudflare secrets

Set the same shared secret in Cloudflare and Apps Script. Also configure the existing admin credentials:

- npx wrangler secret put APPS_SCRIPT_SHARED_SECRET
- npx wrangler secret put ADMIN_PASSWORD
- npx wrangler secret put SESSION_SECRET

There is no KV namespace binding in wrangler.toml. Do not create a KV namespace or add a KV ID.

## Run and deploy

Run npm install, then npm run dev. Open / for the public site and /admin/ for the admin dashboard. For production, run npx wrangler login, npx wrangler whoami and npm run deploy after setting the Worker secrets.

## Apps Script API

Public GET actions remain compatible: action=folders and action=images&folderId=FOLDER_ID. Authenticated POST actions used by the Worker are adminGetGalleries, adminSaveGallery and adminDeleteGallery. The Worker sends the shared secret in the POST JSON body; Apps Script validates it against Script Properties before accessing or changing gallery configuration.

Only direct child folders of MyGallery can be configured. The dashboard supports adding, editing, hiding, ordering and removing gallery entries. Photo files remain in Google Drive.

## Troubleshooting and security

- Unauthorized from Apps Script: verify WORKER_SHARED_SECRET matches exactly in Script Properties and Cloudflare.
- Missing Worker secrets: configure APPS_SCRIPT_SHARED_SECRET, ADMIN_PASSWORD and SESSION_SECRET.
- Empty gallery list: check the Apps Script deployment, folder ID and Drive permissions.
- After editing Apps Script, deploy a new version.
- Keep secrets out of Git. Consider Cloudflare rate limiting on admin login before broad public launch.

## Technology

HTML, CSS, JavaScript, Cloudflare Workers, Google Apps Script and Google Drive.
