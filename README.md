# ArtsyBySam — Photography Portfolio & Gallery CMS

A responsive photography portfolio backed by Cloudflare Workers, Google Apps Script and Google Drive.

## Features

- Editorial-style responsive photography portfolio
- Dynamic galleries backed by Google Drive folders
- Full-screen photo preview with keyboard navigation
- Admin workspace at `/admin/`
- Add, edit, test, hide and remove gallery folder connections
- Admin session cookie signed with Web Crypto (no password stored in browser)
- Gallery configuration stored in Cloudflare KV

## Current Drive scope

This version supports multiple folders that the existing Google Apps Script deployment can access. The folder URL is only an identifier; it does not grant permission. Share each folder with the Google account used by the Apps Script deployment, or ensure that account already has access.

Connecting private folders from unrelated Google accounts requires a separate Google OAuth connection flow and is intentionally not represented as supported in this first version.

## Cloudflare setup

1. Create a KV namespace, for example `wrangler kv namespace create GALLERY_CONFIG`.
2. Replace `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` in `wrangler.toml` with the returned namespace ID.
3. Configure Worker secrets:
   - `npx wrangler secret put ADMIN_PASSWORD` — use a long, unique admin password.
   - `npx wrangler secret put SESSION_SECRET` — use a cryptographically random secret (at least 32 bytes).
4. Confirm the Google Apps Script URL in `src/index.js` is your current deployed web-app URL and that it supports `action=folders` and `action=images&folderId=...`.
5. Run `npm install`, then `npm run dev`.
6. Deploy with `npm run deploy` only after configuring the production KV namespace and secrets.

## Admin usage

Open `/admin/`, sign in with the configured admin password, paste a Drive folder URL or ID, and use **Test connection** before saving. Set the display order and visibility, then save.

## API

- `GET /api/folders` — active public galleries (falls back to the existing Apps Script folder list until configuration is created).
- `GET /api/images?folderId=...` — photos from an active configured gallery.
- `POST /api/admin/login` — admin login.
- `POST /api/admin/logout` — end admin session.
- `GET /api/admin/galleries` — list configured galleries (admin).
- `POST /api/admin/galleries` — create/update a gallery (admin).
- `DELETE /api/admin/galleries/:id` — remove a gallery configuration (admin).
- `POST /api/admin/test-connection` — verify folder access and return image count (admin).

## Security and operational notes

- Never commit admin credentials or session secrets.
- Add Cloudflare rate limiting/WAF rules to the admin login endpoint before public production use.
- Review Cloudflare KV and Workers limits for your account.
- The existing Apps Script remains responsible for Drive access. This repository does not include its source code, so Apps Script-side authorization and quota behavior must be reviewed separately.
- The pull request does not deploy or change the live Worker.
