# ArtsyBySam — Photography Portfolio

A public photography portfolio that loads gallery folders and photos directly from Google Drive through Google Apps Script. Cloudflare Workers serves the website and forwards the public gallery API requests.

## Current scope

The priority is a working public website with the existing portfolio UI and Google Drive images. Admin login, gallery editing, secrets, Cloudflare KV, and other configuration features are intentionally deferred.

## Google Apps Script setup

The read-only API source is in `apps-script/Code.gs`.

1. Open the existing Google Apps Script project.
2. Replace its code with `apps-script/Code.gs`.
3. Confirm `CONFIG.GALLERY_FOLDER_ID` is the ID of the parent `MyGallery` folder containing `Events` and `Home`.
4. Deploy the script as a Web app. Set **Execute as** to the account that can access the Drive folders. Set **Who has access** to **Anyone** so the public website can read the API.
5. Copy the deployed Web app URL into `GOOGLE_SCRIPT_URL` in `src/index.js` if it differs from the existing deployment URL.

The Apps Script account must have access to the parent folder and its gallery folders.

## Google Drive image access

The Apps Script returns Google Drive thumbnail URLs for image files. For visitors to see the photos, the image files (or the containing folders, with permission inherited) must be shared as **Anyone with the link — Viewer**. Do not publish private photos.

## Run and deploy

```bash
npm install
npm run dev
```

Open the local URL shown by Wrangler. For production:

```bash
npx wrangler login
npm run deploy
```

No Cloudflare KV namespace or Worker secrets are required for this public read-only version.

## Public API

- `GET /api/folders` — lists direct child folders under `MyGallery`.
- `GET /api/images?folderId=FOLDER_ID` — lists image files in the selected gallery.

After changing Apps Script code, deploy a new Web app version. The existing deployment URL can be retained by updating that deployment.

## Troubleshooting

- If categories do not appear, open the Apps Script Web app URL with `?action=folders` and confirm it returns JSON containing `Events` and `Home`.
- If categories appear but photos do not, open the Web app URL with `?action=images&folderId=YOUR_FOLDER_ID` and confirm it returns image records.
- If image records are returned but thumbnails are blank, check the Drive sharing permissions for those image files.
- Confirm the Apps Script deployment is accessible to anyone and executes as the Drive-owning account.

## Technology

HTML, CSS, JavaScript, Cloudflare Workers, Google Apps Script and Google Drive.
