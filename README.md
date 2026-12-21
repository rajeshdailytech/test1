# ArtsyBySam — Photography Portfolio & Google Drive Gallery CMS

A responsive photography portfolio for ArtsyBySam. The website is served by **Cloudflare Workers**, gallery images are read through **Google Apps Script**, and the original photos remain in **Google Drive**.

This README is a step-by-step setup guide for local development, Cloudflare configuration, admin use and deployment.

---

## 1. What this project includes

- Editorial-style, responsive photography portfolio.
- Gallery collections loaded dynamically from Google Drive.
- Full-screen photo preview with previous/next and keyboard navigation.
- Admin dashboard at `/admin/`.
- Add, edit, test, reorder, hide and remove gallery folder configurations.
- Admin sessions signed with Web Crypto and stored in HttpOnly cookies.
- Gallery configuration stored in Cloudflare KV.

### Architecture

```text
Visitor's browser
      |
      v
Cloudflare Worker  ---- serves ----> public website files
      |
      +---- /api/folders and /api/images
      |               |
      |               v
      |        Google Apps Script
      |               |
      |               v
      |           Google Drive
      |
      +---- /api/admin/*
                      |
                      v
              Cloudflare KV
              (gallery settings)
```

The existing Apps Script continues to read the Drive folders and images. Cloudflare KV stores the gallery names, descriptions, visibility and display order configured in the admin dashboard.

---

## 2. Requirements

Before starting, make sure you have:

1. A Google account with access to the Drive folders containing your photos.
2. A deployed Google Apps Script web app that can list folders and images.
3. A Cloudflare account with Workers access.
4. Node.js and npm installed.
5. Git installed.
6. Access to this GitHub repository.

Check your local tools:

```bash
node --version
npm --version
git --version
```

Install a current supported Node.js LTS release if Node.js or npm is missing.

---

## 3. Clone the repository and open the feature branch

Clone the repository:

```bash
git clone https://github.com/rajeshdailytech/test1.git
cd test1
```

Switch to the feature branch containing the website and admin CMS:

```bash
git fetch origin
git checkout feature/photography-cms-admin
```

Install the project dependencies:

```bash
npm install
```

---

## 4. Verify the Google Apps Script connection

The Worker currently uses the Apps Script deployment URL configured near the top of `src/index.js`:

```js
const GOOGLE_SCRIPT_URL = "YOUR_DEPLOYED_APPS_SCRIPT_WEB_APP_URL";
```

Check that this is the correct deployed web-app URL for your project. If your Apps Script deployment changes, update this value and commit the change to your branch.

The Apps Script integration must support these requests:

| Request | Expected response |
| --- | --- |
| `?action=folders` | JSON array of folders. Each folder must contain `id` and `name`. |
| `?action=images&folderId=FOLDER_ID` | JSON array of images. Each image must contain `imageUrl` and preferably `name`. |

Example response shapes:

```json
[
  { "id": "GOOGLE_DRIVE_FOLDER_ID", "name": "Events" },
  { "id": "ANOTHER_FOLDER_ID", "name": "Home" }
]
```

```json
[
  {
    "name": "photo-01.jpg",
    "imageUrl": "https://example.com/image-url"
  }
]
```

The examples show the expected structure; use the real responses from your Apps Script deployment.

### Important: Drive permissions

A Google Drive folder URL or ID does **not** grant access by itself. The Google account used by the Apps Script deployment must already have permission to read each folder.

This release supports multiple folders accessible to the **same Apps Script Google account**. Connecting unrelated private Google accounts requires a separate Google OAuth implementation and is not included in this version.

---

## 5. Create a Cloudflare KV namespace

The admin dashboard stores gallery configuration in Cloudflare KV.

1. Sign in to the Cloudflare dashboard.
2. Open **Workers & Pages**.
3. Open **KV** (Workers KV).
4. Create a namespace named `GALLERY_CONFIG`.
5. Copy the namespace ID.

You can also create it using Wrangler:

```bash
npx wrangler kv namespace create GALLERY_CONFIG
```

Open `wrangler.toml` and replace the placeholder value:

```toml
[[kv_namespaces]]
binding = "GALLERY_CONFIG"
id = "REPLACE_WITH_YOUR_KV_NAMESPACE_ID"
```

Use the namespace ID returned by Cloudflare. Do not leave the placeholder in place.

> Keep the production namespace ID in your deployment configuration. For local development, Wrangler uses its local KV simulation unless remote bindings are explicitly enabled.

---

## 6. Configure admin credentials

The Worker requires two secrets:

- `ADMIN_PASSWORD`: the password you will enter on the admin login page.
- `SESSION_SECRET`: a long, random secret used to sign the admin session cookie. Use at least 32 random bytes.

Generate a session secret on macOS or Linux:

```bash
openssl rand -base64 48
```

### Local development secrets

Create a file named `.dev.vars` in the project root:

```dotenv
ADMIN_PASSWORD="replace-with-a-long-unique-password"
SESSION_SECRET="paste-your-generated-random-secret-here"
```

Do not commit this file. Add it to `.gitignore` if it is not already ignored:

```gitignore
.dev.vars
.env
.env.*
!.env.example
```

### Production Worker secrets

After authenticating Wrangler with your Cloudflare account, set the production secrets:

```bash
npx wrangler login
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
```

Wrangler prompts you to enter each secret. Do not put secret values directly in source files, `wrangler.toml`, Git commits or screenshots.

---

## 7. Run the website locally

Start the local Worker:

```bash
npm run dev
```

Wrangler prints a local development address, usually:

```text
http://localhost:8787
```

Open the website:

- Public website: `http://localhost:8787/`
- Admin dashboard: `http://localhost:8787/admin/`

Use the local admin password configured in `.dev.vars`.

### First local test

1. Confirm the home page loads.
2. Confirm the existing gallery categories load.
3. Open a category and check that its images appear.
4. Open a photo and test previous/next navigation.
5. Open `/admin/` and sign in.
6. Test a Drive folder before saving it.
7. Save a gallery and confirm it appears on the public website.
8. Sign out and confirm the admin API is no longer accessible.

The local KV store is separate from your production KV data. A gallery you save locally will not automatically appear in production.

---

## 8. Configure galleries in the admin dashboard

Open:

```text
/admin/
```

Then follow these steps:

1. Enter the `ADMIN_PASSWORD` configured for the Worker.
2. Enter a **Collection name**, such as `Weddings`, `Events` or `Home`.
3. Paste the Google Drive folder URL or folder ID.
4. Optionally enter a short description.
5. Set the display order. Smaller numbers appear first.
6. Leave **Visible on website** checked to publish the collection.
7. Select **Test connection**.
8. Confirm that the connection succeeds and the expected image count is returned.
9. Select **Save collection**.
10. Refresh the public website and verify the collection and photos.

### Edit, hide or remove a collection

- Select **Edit** to change a collection's name, description, order or visibility.
- Uncheck **Visible on website** and save to hide a collection without removing its configuration.
- Select **Remove** to remove the gallery configuration from the website.

Removing a collection does **not** delete the Google Drive folder or its photos.

---

## 9. Deploy to Cloudflare

Only deploy after local testing is successful and the production KV namespace and secrets are configured.

Check that `wrangler.toml` contains the correct production KV namespace ID, then run:

```bash
npx wrangler whoami
npm run deploy
```

Wrangler will build and publish the Worker and static assets. Open the deployment URL printed by Wrangler and verify:

1. The public home page loads.
2. Gallery folders and photos load.
3. `/admin/` opens.
4. Admin login works.
5. A Drive folder can be tested and saved.
6. The saved gallery appears publicly.
7. Logout works.

If the project is connected to Cloudflare Workers Builds / Git integration, confirm which branch is configured for production before pushing or merging. This README does not trigger a deployment.

---

## 10. API reference

### Public endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/folders` | Return active configured galleries. |
| GET | `/api/images?folderId=...` | Return images for an active gallery. |

### Admin endpoints

These endpoints require a valid admin session except login and logout.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/admin/login` | Validate the admin password and create a signed session cookie. |
| POST | `/api/admin/logout` | Clear the admin session cookie. |
| GET | `/api/admin/galleries` | List configured galleries. |
| POST | `/api/admin/galleries` | Create or update a gallery configuration. |
| DELETE | `/api/admin/galleries/:id` | Remove a gallery configuration. |
| POST | `/api/admin/test-connection` | Check folder access and return the image count. |

---

## 11. Troubleshooting

### Admin login says secrets are not configured

- For local development, check that `.dev.vars` exists in the project root.
- Confirm it contains both `ADMIN_PASSWORD` and `SESSION_SECRET`.
- For production, set both using `npx wrangler secret put ...`.

### Admin API returns Unauthorized

- Sign in again at `/admin/`.
- Check that cookies are enabled in your browser.
- Confirm that the Worker is using the same `SESSION_SECRET` for the session that was created.
- A session expires after eight hours.

### Admin API says the KV namespace is not configured

- Check that `wrangler.toml` contains the `GALLERY_CONFIG` binding.
- Replace the placeholder namespace ID with the real ID.
- Restart `npm run dev` after changing the configuration.

### Test connection fails or returns zero images

- Verify that the folder ID was copied correctly.
- Make sure the Apps Script Google account has access to that folder.
- Confirm that the Apps Script web app is deployed and accessible.
- Confirm that `action=images&folderId=...` returns a JSON array.
- Check that the folder contains supported image files and that the Apps Script includes them.

### Galleries do not appear on the public website

- Confirm that the gallery is marked **Visible on website**.
- Check the browser developer tools Network tab for errors from `/api/folders` or `/api/images`.
- Confirm the Apps Script URL and response format.
- Check Cloudflare Worker logs for runtime errors.

---

## 12. Security and production checklist

Before using this for a public production website:

- [ ] Replace the KV namespace placeholder with the production namespace ID.
- [ ] Set a strong, unique `ADMIN_PASSWORD`.
- [ ] Set a random `SESSION_SECRET` of at least 32 bytes.
- [ ] Keep `.dev.vars` and all secret files out of Git.
- [ ] Verify Drive folder permissions and Apps Script access rules.
- [ ] Add Cloudflare rate limiting or WAF protection to the admin login endpoint.
- [ ] Test admin login, logout, gallery save, edit, hide and remove.
- [ ] Review Cloudflare Workers and KV quotas for your account.
- [ ] Review Google Apps Script quotas and execution limits.
- [ ] Test on mobile and desktop before announcing the website.

The Apps Script source is maintained separately and is not included in this repository. Its authorization, data validation and quota behavior should be reviewed independently. The admin password/session implementation is a starter single-admin setup; add rate limiting and perform a security review before relying on it for sensitive content.

---

## 13. Current limitations and future enhancements

- Multiple Drive folders are supported when the existing Apps Script account can access them.
- Separate private Google accounts are not supported yet; this needs Google OAuth and per-account token handling.
- The dashboard manages gallery configuration; it does not upload, edit or delete photo files in Drive.
- There is currently one admin password rather than user accounts and roles.
- Rate limiting and additional audit logging should be added before a wider public rollout.

## Technology stack

- HTML, CSS and JavaScript
- Cloudflare Workers and Workers KV
- Google Apps Script
- Google Drive
- Wrangler

## License

Add your preferred license before distributing or reusing this project.
