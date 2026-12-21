# ArtsyBySam — Photography Portfolio

A multipage photography website powered by Google Drive, Google Apps Script, Google Sheets and Cloudflare Workers.

## Website pages

- `/` — Home page with an automatic, one-photo-at-a-time slideshow using every image in the Google Drive `Home` folder.
- `/galleries.html` — Drive gallery collections and photographs.
- `/about.html` — About page.
- `/services.html` — Services page.
- `/contact.html` — Contact form. Submissions are stored in the Google Sheets workbook.
- `/admin` — Protected admin sign-in and dashboard.

The admin dashboard supports theme presets, custom colours, homepage text, carousel autoplay/interval, image-name preference and viewing contact enquiries.

## Architecture

- Google Drive: public gallery images in the existing `MyGallery` folder.
- Google Sheets: automatically created workbook for website settings and contact enquiries.
- Google Apps Script: Drive and Sheets integration.
- Cloudflare Worker: API, admin authentication and secure forwarding.
- Cloudflare Worker secrets: admin credentials, session signing key and Apps Script shared token.

No credentials or tokens are stored in the repository.

## 1. Google Apps Script setup

1. Open the existing Apps Script project and replace its code with `apps-script/Code.gs`.
2. Confirm `CONFIG.GALLERY_FOLDER_ID` points to the existing `MyGallery` parent folder.
3. In Apps Script **Project Settings → Script Properties**, add:
   - Property: `API_TOKEN`
   - Value: a long random token you generate locally (do not commit it).
4. In the Apps Script editor, run `initializeWebsiteData` once and approve the requested Drive and Sheets permissions. This creates an `ArtsyBySam Website Data` spreadsheet in the script owner's Google Drive, with `Contact Enquiries` and `Website Settings` tabs.
5. Deploy as a **Web app**. Set **Execute as** to the account that owns/has access to the Drive folders, and **Who has access** to **Anyone**. Update the existing deployment or create a new one.
6. If the deployment URL changes, update `GOOGLE_SCRIPT_URL` in `src/index.js`.

The Apps Script deployment URL is public, but write operations require the shared token. Do not put the token in frontend JavaScript or HTML.

## 2. Configure Cloudflare Worker secrets

From the repository root, log in to Wrangler and set these secrets. Wrangler prompts for each value; enter the value privately at the prompt.

```bash
npx wrangler login
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
npx wrangler secret put GOOGLE_SCRIPT_TOKEN
```

Use these values:

- `ADMIN_USERNAME`: `artsybysam-admin`
- `ADMIN_PASSWORD`: create a unique, strong password. Generate one locally, for example `openssl rand -base64 24`.
- `SESSION_SECRET`: generate a separate random value, for example `openssl rand -hex 32`.
- `GOOGLE_SCRIPT_TOKEN`: the exact same random token you saved as the Apps Script `API_TOKEN` property.

Never paste passwords or tokens into GitHub, source files, chat messages, or public issue comments. If a secret is exposed, rotate it in both places where applicable.

## 3. Drive sharing

Share the public gallery photos (or their parent folders with inherited permissions) as **Anyone with the link — Viewer**. Only put photographs on the public website that are intended for public viewing.

## 4. Deploy

```bash
npm install
npm run dev
```

After local verification:

```bash
npm run deploy
```

Set the four Worker secrets on the same Cloudflare Worker that serves this site. If the site is deployed using a different Worker name/environment, use the matching Wrangler environment when setting secrets and deploying.

## 5. First-use verification

1. Open `/api/folders` and verify the Drive folders are returned.
2. Open `/api/settings`; this should return the website settings JSON.
3. Open `/admin`, sign in with the configured username/password and save a theme setting.
4. Submit a test enquiry through `/contact.html`.
5. Check the `Contact Enquiries` tab in the generated Google Sheets workbook.

## Security notes

- Admin APIs require a signed, HttpOnly, Secure, SameSite=Strict session cookie.
- The admin password and session signing key are Cloudflare secrets, not frontend values.
- Apps Script write requests are authenticated using a shared token stored in Apps Script Script Properties and Cloudflare Worker Secrets.
- Contact form input is validated server-side. A hidden honeypot field provides basic bot filtering.
- The public website and gallery APIs remain read-only for anonymous visitors, apart from submitting a contact enquiry.

## Troubleshooting

- If Drive folders/photos do not load, check the Apps Script web app deployment and Drive sharing permissions.
- If the contact form or admin settings cannot save, confirm `API_TOKEN` and `GOOGLE_SCRIPT_TOKEN` are identical and the Apps Script deployment was updated after code changes.
- If admin login reports authentication is not configured, confirm all four Worker secrets were set on the deployed Worker.
- If Apps Script reports authorization errors, run `initializeWebsiteData` from the editor and approve permissions.

## Technology

HTML, CSS, JavaScript, Cloudflare Workers, Google Apps Script, Google Drive and Google Sheets.
