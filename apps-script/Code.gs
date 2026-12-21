const CONFIG = {
  GALLERY_FOLDER_ID: "1vsFFIDcnpN1vvbA4TloZQN0dQXXLjFik"
};

/**
 * Public read-only API for the photography website.
 * No passwords, tokens, shared secrets, or admin configuration are used.
 */
function doGet(e) {
  try {
    const action = e && e.parameter ? e.parameter.action : "";
    if (action === "folders") return jsonResponse(getGalleryFolders());
    if (action === "images") return jsonResponse(getGalleryImages(e.parameter.folderId));
    return ContentService.createTextOutput("ArtsyBySam Google Drive gallery API is running.")
      .setMimeType(ContentService.MimeType.TEXT);
  } catch (error) {
    return jsonResponse({ error: error.message });
  }
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Return direct child folders inside MyGallery (for example Events and Home). */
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
  if (!folderId) throw new Error("Folder ID is required.");
  const folders = DriveApp.getFolderById(CONFIG.GALLERY_FOLDER_ID).getFolders();
  while (folders.hasNext()) {
    const folder = folders.next();
    if (folder.getId() === folderId) return folder;
  }
  throw new Error("Gallery folder was not found directly inside MyGallery.");
}

/** Return image metadata and Google Drive thumbnail URLs for one gallery. */
function getGalleryImages(folderId) {
  const files = getGalleryFolderById(folderId).getFiles();
  const result = [];
  while (files.hasNext()) {
    const file = files.next();
    if (!file.getMimeType().startsWith("image/")) continue;
    const id = file.getId();
    result.push({
      id: id,
      name: file.getName(),
      mimeType: file.getMimeType(),
      imageUrl: "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w1600"
    });
  }
  return result;
}

/** Run this from the Apps Script editor to verify that Drive folders are visible. */
function testGalleryFolders() {
  console.log(JSON.stringify(getGalleryFolders(), null, 2));
}

/** Run this from the Apps Script editor to verify image metadata in each folder. */
function testGalleryImages() {
  getGalleryFolders().forEach(function(folder) {
    const images = getGalleryImages(folder.id);
    console.log(folder.name + ": " + images.length + " images");
  });
}
