const GOOGLE_SCRIPT_URL =
//  "https://script.google.com/macros/s/AKfycbxU6FreC0HxDBPWxSLw7XWH8hxK8pyAyMs1aj4yegzQTf7e_gw4yhrBjDPLiFYaWj8L/exec";
//  "https://script.google.com/macros/s/AKfycbwSDau2iV3H6Mqdd2h5wzEvp-6s8yiMgpULILWjg1DBNkMzJXe98GzTdQNbIYx14Cwomg/exec";
  "https://script.google.com/macros/s/AKfycbwSDau2iV3H6Mqdd2h5wzEvp-6s8yiMgpULILWjg1DBNkMzJXe98GzTdQNbIYx14Cwomg/exec";

export default {

  async fetch(request, env) {

    const url = new URL(request.url);

    // Gallery folders API
    if (url.pathname === "/api/folders") {

      return fetchGoogleAPI("folders");
    }

    // Gallery images API
    if (url.pathname === "/api/images") {

      const folderId = url.searchParams.get("folderId");

      if (!folderId) {
        return Response.json({
          error: "Folder ID is required"
        }, { status: 400 });
      }

      return fetchGoogleAPI("images", {
        folderId
      });
    }

    // Serve website files
    return env.ASSETS.fetch(request);
  }
};

/**
 * Fetch Google Apps Script API
 */
async function fetchGoogleAPI(action, params = {}) {

  const apiURL = new URL(GOOGLE_SCRIPT_URL);

  apiURL.searchParams.set("action", action);

  Object.entries(params).forEach(([key, value]) => {
    apiURL.searchParams.set(key, value);
  });

  try {

    const response = await fetch(apiURL.toString());

    const data = await response.json();

    return Response.json(data, {
      headers: {
        "Cache-Control": "no-store"
      }
    });

  } catch (error) {

    return Response.json({
      error: error.message
    }, {
      status: 500
    });
  }
}