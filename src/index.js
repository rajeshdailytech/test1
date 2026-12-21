const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwSDau2iV3H6Mqdd2h5wzEvp-6s8yiMgpULILWjg1DBNkMzJXe98GzTdQNbIYx14Cwomg/exec";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/folders" || url.pathname === "/api/galleries") {
      return fetchGoogleRead("folders");
    }

    if (url.pathname === "/api/images" && request.method === "GET") {
      const folderId = url.searchParams.get("folderId");
      if (!folderId) return json({ error: "Folder ID is required." }, 400);
      return fetchGoogleRead("images", { folderId });
    }

    // Admin/configuration is intentionally deferred until the public gallery works.
    if (url.pathname.startsWith("/api/admin/") || url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      return Response.redirect(new URL("/", request.url), 302);
    }

    return env.ASSETS.fetch(request);
  }
};

async function fetchGoogleRead(action, params = {}) {
  const apiURL = new URL(GOOGLE_SCRIPT_URL);
  apiURL.searchParams.set("action", action);
  for (const [key, value] of Object.entries(params)) {
    apiURL.searchParams.set(key, value);
  }

  try {
    const response = await fetch(apiURL.toString(), {
      headers: { Accept: "application/json" }
    });
    const body = await response.text();
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return json({ error: "Google Apps Script did not return JSON. Check that the web app is deployed and accessible." }, 502);
    }
    if (!response.ok || (data && !Array.isArray(data) && data.error)) {
      return json({ error: data.error || "Google Drive request failed." }, 502);
    }
    return json(data, 200, { "Cache-Control": "public, max-age=60" });
  } catch (error) {
    return json({ error: "Unable to connect to Google Apps Script: " + error.message }, 502);
  }
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      ...extraHeaders
    }
  });
}
