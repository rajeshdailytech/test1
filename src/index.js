const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwSDau2iV3H6Mqdd2h5wzEvp-6s8yiMgpULILWjg1DBNkMzJXe98GzTdQNbIYx14Cwomg/exec";
const COOKIE_NAME = "artsy_admin_session";
const SESSION_SECONDS = 60 * 60 * 8;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/folders" && request.method === "GET") return fetchGoogleRead("folders");
    if (url.pathname === "/api/images" && request.method === "GET") {
      const folderId = url.searchParams.get("folderId");
      if (!folderId) return json({ error: "Folder ID is required." }, 400);
      return fetchGoogleRead("images", { folderId });
    }
    if (url.pathname === "/api/settings" && request.method === "GET") return fetchGoogleRead("settings");
    if (url.pathname === "/api/contact" && request.method === "POST") {
      const body = await readJson(request);
      if (!body) return json({ error: "Invalid request." }, 400);
      if (body.website) return json({ success: true });
      const required = ["name", "email", "service", "message"];
      if (required.some(k => typeof body[k] !== "string" || !body[k].trim())) return json({ error: "Please complete all required fields." }, 400);
      if (body.name.length > 120 || body.email.length > 180 || body.message.length > 5000) return json({ error: "One or more fields are too long." }, 400);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) return json({ error: "Please enter a valid email address." }, 400);
      const result = await callGoogle(env, { action: "saveContact", contact: {
        name: body.name.trim(), email: body.email.trim(), phone: String(body.phone || "").trim().slice(0,40),
        service: body.service.trim().slice(0,120), eventDate: String(body.eventDate || "").slice(0,30),
        location: String(body.location || "").trim().slice(0,180), message: body.message.trim()
      }});
      return result.ok ? json({ success: true }) : json({ error: result.error || "Unable to save your enquiry." }, 502);
    }
    if (url.pathname === "/api/admin/login" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || !env.ADMIN_USERNAME || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({ error: "Admin authentication is not configured." }, 503);
      if (body.username !== env.ADMIN_USERNAME || body.password !== env.ADMIN_PASSWORD) return json({ error: "Invalid username or password." }, 401);
      const expires = Math.floor(Date.now()/1000) + SESSION_SECONDS;
      const payload = btoa(JSON.stringify({ sub: env.ADMIN_USERNAME, exp: expires })).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
      const signature = await sign(payload, env.SESSION_SECRET);
      return json({ success: true }, 200, { "Set-Cookie": COOKIE_NAME+"="+payload+"."+signature+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age="+SESSION_SECONDS });
    }
    if (url.pathname === "/api/admin/logout" && request.method === "POST") {
      return json({ success: true }, 200, { "Set-Cookie": COOKIE_NAME+"=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0" });
    }
    if (url.pathname.startsWith("/api/admin/")) {
      if (!await isAdmin(request, env)) return json({ error: "Please sign in again." }, 401);
      if (url.pathname === "/api/admin/me" && request.method === "GET") return json({ authenticated: true });
      if (url.pathname === "/api/admin/settings" && request.method === "POST") {
        const body = await readJson(request);
        if (!body || !body.settings) return json({ error: "Settings are required." }, 400);
        const result = await callGoogle(env, { action: "saveSettings", settings: sanitizeSettings(body.settings) });
        return result.ok ? json({ success: true }) : json({ error: result.error || "Could not save settings." }, 502);
      }
      if (url.pathname === "/api/admin/contacts" && request.method === "GET") {
        const result = await callGoogle(env, { action: "listContacts" });
        return result.ok ? json(result.data) : json({ error: result.error || "Could not load enquiries." }, 502);
      }
      return json({ error: "Not found." }, 404);
    }
    if (url.pathname === "/admin") return Response.redirect(new URL("/admin.html", request.url), 302);
    return env.ASSETS.fetch(request);
  }
};

async function isAdmin(request, env) {
  if (!env.SESSION_SECRET) return false;
  const cookie = request.headers.get("Cookie") || "";
  const raw = cookie.split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE_NAME+"="));
  if (!raw) return false;
  const token = raw.slice(COOKIE_NAME.length+1), parts = token.split(".");
  if (parts.length !== 2 || !constantTime(parts[1], await sign(parts[0], env.SESSION_SECRET))) return false;
  try { const data=JSON.parse(atob(parts[0].replace(/-/g,"+").replace(/_/g,"/"))); return data.sub===env.ADMIN_USERNAME && data.exp>Math.floor(Date.now()/1000); } catch { return false; }
}
async function sign(value, secret) {
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
}
function constantTime(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
async function readJson(request){try{return await request.json()}catch{return null}}
function sanitizeSettings(s) {
  const allowed=["theme","colors","font","carouselInterval","autoplay","showImageNames","homeTitle","homeSubtitle","aboutText","servicesText"];
  const out={}; for(const k of allowed) if(s[k]!==undefined) out[k]=s[k];
  if(out.carouselInterval!==undefined) out.carouselInterval=Math.max(2,Math.min(30,Number(out.carouselInterval)||5));
  return out;
}
async function callGoogle(env, payload) {
  if (!env.GOOGLE_SCRIPT_TOKEN) return {ok:false,error:"Google integration is not configured. Add GOOGLE_SCRIPT_TOKEN to Worker secrets."};
  try {
    const response=await fetch(GOOGLE_SCRIPT_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...payload,token:env.GOOGLE_SCRIPT_TOKEN})});
    const text=await response.text(); let data; try{data=JSON.parse(text)}catch{return {ok:false,error:"Google Apps Script returned an invalid response."}}
    return response.ok && data.success!==false ? {ok:true,data} : {ok:false,error:data.error||"Google Apps Script request failed."};
  } catch(e){return {ok:false,error:"Unable to reach Google Apps Script."}}
}
async function fetchGoogleRead(action, params={}) {
  const u=new URL(GOOGLE_SCRIPT_URL);u.searchParams.set("action",action);
  for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
  try {const r=await fetch(u.toString(),{headers:{Accept:"application/json"}});const t=await r.text();let d;try{d=JSON.parse(t)}catch{return json({error:"Google Apps Script returned invalid JSON."},502)}if(!r.ok||(d&&!Array.isArray(d)&&d.error))return json({error:d.error||"Google Drive request failed."},502);return json(d,200,{"Cache-Control":"public, max-age=60"})}catch{return json({error:"Unable to connect to Google Apps Script."},502)}
}
function json(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}})}
