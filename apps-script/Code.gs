const CONFIG = {
  GALLERY_FOLDER_ID: "1vsFFIDcnpN1vvbA4TloZQN0dQXXLjFik",
  GALLERIES_PROPERTY: "ARTSY_GALLERIES",
  SECRET_PROPERTY: "WORKER_SHARED_SECRET"
};

function doGet(e) {
  try {
    const action = e && e.parameter ? e.parameter.action : "";
    if (action === "folders") return jsonResponse(getGalleryFolders());
    if (action === "images") return jsonResponse(getGalleryImages(e.parameter.folderId));
    return ContentService.createTextOutput("ArtsyBySam Backend is running!").setMimeType(ContentService.MimeType.TEXT);
  } catch (error) { return jsonResponse({ error: error.message }); }
}

function doPost(e) {
  try {
    const payload = JSON.parse(e && e.postData ? e.postData.contents : "{}");
    assertWorkerSecret(payload.secret);
    switch (payload.action) {
      case "adminGetGalleries": return jsonResponse(getConfiguredGalleries());
      case "adminSaveGallery": return jsonResponse(saveConfiguredGallery(payload.gallery));
      case "adminDeleteGallery": return jsonResponse(deleteConfiguredGallery(payload.id));
      default: throw new Error("Unsupported action");
    }
  } catch (error) { return jsonResponse({ error: error.message }); }
}

function assertWorkerSecret(secret) {
  const expected = PropertiesService.getScriptProperties().getProperty(CONFIG.SECRET_PROPERTY);
  if (!expected || !secret || !constantTimeEqual(String(secret), expected)) throw new Error("Unauthorized Worker request");
}
function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function getGalleryFolders() {
  const folders = DriveApp.getFolderById(CONFIG.GALLERY_FOLDER_ID).getFolders();
  const result = [];
  while (folders.hasNext()) {
    const folder = folders.next();
    result.push({ id: folder.getId(), name: folder.getName() });
  }
  return result;
}
function getGalleryFolderById(folderId) {
  if (!folderId) throw new Error("Folder ID is required");
  const folders = DriveApp.getFolderById(CONFIG.GALLERY_FOLDER_ID).getFolders();
  while (folders.hasNext()) {
    const folder = folders.next();
    if (folder.getId() === folderId) return folder;
  }
  throw new Error("Invalid gallery folder. It must be a direct child of MyGallery.");
}
function getGalleryImages(folderId) {
  const files = getGalleryFolderById(folderId).getFiles();
  const result = [];
  while (files.hasNext()) {
    const file = files.next();
    if (!file.getMimeType().startsWith("image/")) continue;
    const id = file.getId();
    result.push({ id, name: file.getName(), mimeType: file.getMimeType(),
      imageUrl: "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w1600" });
  }
  return result;
}
function getConfiguredGalleries() {
  const properties = PropertiesService.getScriptProperties();
  const raw = properties.getProperty(CONFIG.GALLERIES_PROPERTY);
  if (raw) {
    const saved = JSON.parse(raw);
    if (Array.isArray(saved)) return saved;
  }
  const initial = getGalleryFolders().map(function(folder, index) {
    return { id: folder.id, name: folder.name, description: "", active: true, order: index + 1 };
  });
  properties.setProperty(CONFIG.GALLERIES_PROPERTY, JSON.stringify(initial));
  return initial;
}
function saveConfiguredGallery(gallery) {
  if (!gallery || !/^[a-zA-Z0-9_-]{10,}$/.test(String(gallery.id || ""))) throw new Error("A valid Drive folder ID is required.");
  const folder = getGalleryFolderById(String(gallery.id));
  const name = String(gallery.name || "").trim();
  if (!name || name.length > 80) throw new Error("Gallery name is required (max 80 characters).");
  const galleries = getConfiguredGalleries();
  const item = { id: folder.getId(), name, description: String(gallery.description || "").slice(0,240),
    active: gallery.active !== false, order: Number.isFinite(Number(gallery.order)) ? Number(gallery.order) : galleries.length + 1 };
  const existing = galleries.findIndex(function(entry) { return entry.id === item.id; });
  if (existing >= 0) galleries[existing] = item; else galleries.push(item);
  PropertiesService.getScriptProperties().setProperty(CONFIG.GALLERIES_PROPERTY, JSON.stringify(galleries));
  return { ok: true, galleries };
}
function deleteConfiguredGallery(folderId) {
  getGalleryFolderById(String(folderId || ""));
  const galleries = getConfiguredGalleries().filter(function(entry) { return entry.id !== folderId; });
  PropertiesService.getScriptProperties().setProperty(CONFIG.GALLERIES_PROPERTY, JSON.stringify(galleries));
  return { ok: true, galleries };
}
function testGalleryFolders() { console.log(JSON.stringify(getGalleryFolders(), null, 2)); }
function testGalleryImages() {
  getGalleryFolders().forEach(function(folder) {
    const images = getGalleryImages(folder.id);
    console.log(folder.name + ": " + images.length + " images");
  });
}
