const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwSDau2iV3H6Mqdd2h5wzEvp-6s8yiMgpULILWjg1DBNkMzJXe98GzTdQNbIYx14Cwomg/exec";
const SESSION_COOKIE = "sam_admin_session";
const SESSION_TTL = 60 * 60 * 8;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });
        if (url.pathname === "/api/folders" || url.pathname === "/api/galleries") return publicGalleries(env);
        if (url.pathname === "/api/images" && request.method === "GET") return publicImages(url, env);
        if (url.pathname === "/api/admin/login" && request.method === "POST") return login(request, env);
        if (url.pathname === "/api/admin/logout" && request.method === "POST") return logout();
        if (url.pathname.startsWith("/api/admin/")) {
          if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
          if (url.pathname === "/api/admin/galleries" && request.method === "GET") return adminGalleries(env);
          if (url.pathname === "/api/admin/galleries" && request.method === "POST") return saveGallery(request, env);
          if (url.pathname.startsWith("/api/admin/galleries/") && request.method === "DELETE") return deleteGallery(url, env);
          if (url.pathname === "/api/admin/test-connection" && request.method === "POST") return testConnection(request);
        }
        return json({ error: "Not found" }, 404);
      } catch (error) { return json({ error: error.message || "Unexpected server error" }, 500); }
    }
    if (url.pathname === "/admin") return Response.redirect(new URL("/admin/", url), 302);
    return env.ASSETS.fetch(request);
  }
};

async function publicGalleries(env) {
  const result = await fetchGoogleAPI("adminGetGalleries", {}, env);
  if (!result.ok) return result;
  const galleries = await result.json();
  if (!Array.isArray(galleries)) return json({ error: "Unexpected gallery configuration response." }, 502);
  return json(galleries.filter(x => x.active).sort((a,b) => a.order - b.order));
}
async function publicImages(url, env) {
  const folderId = url.searchParams.get("folderId");
  if (!folderId) return json({ error: "Folder ID is required" }, 400);
  const configured = await fetchGoogleAPI("adminGetGalleries", {}, env);
  if (!configured.ok) return configured;
  const galleries = await configured.json();
  if (!Array.isArray(galleries) || !galleries.some(x => x.id === folderId && x.active)) return json({ error: "Gallery not found" }, 404);
  return fetchGoogleRead("images", { folderId });
}
async function login(request, env) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({ error: "Admin secrets are not configured. Set ADMIN_PASSWORD and SESSION_SECRET." }, 503);
  const body = await request.json();
  if (!constantTimeEqual(String(body.password || ""), env.ADMIN_PASSWORD)) return json({ error: "Invalid password" }, 401);
  const expires = Math.floor(Date.now()/1000) + SESSION_TTL;
  const payload = btoa(JSON.stringify({ exp: expires, role: "admin" })).replace(/=/g,"");
  const signature = await sign(payload, env.SESSION_SECRET);
  const cookie = SESSION_COOKIE + "=" + payload + "." + signature + "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=" + SESSION_TTL;
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
async function logout() {
  return json({ ok: true }, 200, { "Set-Cookie": SESSION_COOKIE + "=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0" });
}
async function isAdmin(request, env) {
  if (!env.SESSION_SECRET) return false;
  const cookie = request.headers.get("Cookie") || "";
  const token = cookie.split(";").map(x=>x.trim()).find(x=>x.startsWith(SESSION_COOKIE+"="))?.slice(SESSION_COOKIE.length+1);
  if (!token || !token.includes(".")) return false;
  const [payload, signature] = token.split(".");
  if (!constantTimeEqual(await sign(payload, env.SESSION_SECRET), signature)) return false;
  try { const data = JSON.parse(atob(payload)); return data.role === "admin" && data.exp > Date.now()/1000; } catch { return false; }
}
async function adminGalleries(env) { return fetchGoogleAPI("adminGetGalleries", {}, env); }
async function saveGallery(request, env) {
  const body = await request.json();
  const id = String(body.id || "").trim();
  const name = String(body.name || "").trim();
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(id)) return json({ error: "Enter a valid Google Drive folder ID." }, 400);
  if (!name || name.length > 80) return json({ error: "Gallery name is required (max 80 characters)." }, 400);
  return fetchGoogleAPI("adminSaveGallery", { gallery: {
    id, name, description: String(body.description || "").slice(0,240),
    active: body.active !== false,
    order: Number.isFinite(Number(body.order)) ? Number(body.order) : 1
  }}, env);
}
async function deleteGallery(url, env) {
  return fetchGoogleAPI("adminDeleteGallery", { id: decodeURIComponent(url.pathname.split("/").pop()) }, env);
}
async function testConnection(request) {
  const { id } = await request.json();
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(String(id || ""))) return json({ error: "Invalid folder ID." }, 400);
  const result = await fetchGoogleRead("images", { folderId:id });
  if (!result.ok) return result;
  const images = await result.json();
  if (!Array.isArray(images)) return json({ error: images.error || "The Drive API returned an unexpected response." }, 502);
  return json({ ok:true, imageCount:images.length });
}
async function fetchGoogleAPI(action, params, env) {
  if (!env.APPS_SCRIPT_SHARED_SECRET) return json({ error: "Set the APPS_SCRIPT_SHARED_SECRET Worker secret." }, 503);
  const response = await fetch(GOOGLE_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8", Accept:"application/json" },
    body: JSON.stringify({ action, ...params, secret: env.APPS_SCRIPT_SHARED_SECRET })
  });
  return responseJSON(response, "no-store");
}
async function fetchGoogleRead(action, params={}) {
  const apiURL = new URL(GOOGLE_SCRIPT_URL);
  apiURL.searchParams.set("action",action);
  Object.entries(params).forEach(([k,v])=>apiURL.searchParams.set(k,v));
  return responseJSON(await fetch(apiURL, { headers:{ Accept:"application/json" } }), "public, max-age=60");
}
async function responseJSON(response, cache) {
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { return json({ error: "Google Apps Script returned an invalid JSON response." }, 502); }
  if (data && !Array.isArray(data) && typeof data === "object" && data.error) {
    return json({ error: String(data.error) }, 502);
  }
  return json(data, response.status, { "Cache-Control":cache });
}
function json(data,status=200,extra={}) { return new Response(JSON.stringify(data), { status, headers:{ "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...corsHeaders(), ...extra } }); }
function corsHeaders() { return { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Methods":"GET,POST,DELETE,OPTIONS", "Access-Control-Allow-Headers":"Content-Type" }; }
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function constantTimeEqual(a,b) {
  if (a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
