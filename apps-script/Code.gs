const CONFIG = {
  GALLERY_FOLDER_ID: "1vsFFIDcnpN1vvbA4TloZQN0dQXXLjFik",
  TOKEN_PROPERTY: "API_TOKEN",
  SHEET_ID_PROPERTY: "DATA_SPREADSHEET_ID"
};

function doGet(e) {
  try {
    const action=e && e.parameter ? e.parameter.action : "";
    if(action==="folders") return jsonResponse(getGalleryFolders());
    if(action==="images") return jsonResponse(getGalleryImages(e.parameter.folderId));
    if(action==="settings") return jsonResponse(getSettings());
    return ContentService.createTextOutput("ArtsyBySam API is running.").setMimeType(ContentService.MimeType.TEXT);
  } catch(error) { return jsonResponse({error:error.message}); }
}

function doPost(e) {
  try {
    const body=JSON.parse(e.postData.contents || "{}");
    const expected=PropertiesService.getScriptProperties().getProperty(CONFIG.TOKEN_PROPERTY);
    if(!expected || !body.token || body.token!==expected) return jsonResponse({success:false,error:"Unauthorized."});
    if(body.action==="saveContact") return jsonResponse(saveContact(body.contact || {}));
    if(body.action==="saveSettings") return jsonResponse(saveSettings(body.settings || {}));
    if(body.action==="listContacts") return jsonResponse({success:true,contacts:listContacts()});
    return jsonResponse({success:false,error:"Unknown action."});
  } catch(error) { return jsonResponse({success:false,error:error.message}); }
}
function jsonResponse(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function getGalleryFolders(){
  const folders=DriveApp.getFolderById(CONFIG.GALLERY_FOLDER_ID).getFolders(),result=[];
  while(folders.hasNext()){const f=folders.next();result.push({id:f.getId(),name:f.getName()});}
  return result;
}
function getGalleryFolderById(id){
  if(!id)throw new Error("Folder ID is required.");
  const folders=DriveApp.getFolderById(CONFIG.GALLERY_FOLDER_ID).getFolders();
  while(folders.hasNext()){const f=folders.next();if(f.getId()===id)return f;}
  throw new Error("Gallery folder was not found.");
}
function getGalleryImages(folderId){
  const files=getGalleryFolderById(folderId).getFiles(),result=[];
  while(files.hasNext()){const f=files.next();if(!f.getMimeType().startsWith("image/"))continue;const id=f.getId();result.push({id:id,name:f.getName(),mimeType:f.getMimeType(),imageUrl:"https://drive.google.com/thumbnail?id="+encodeURIComponent(id)+"&sz=w1600"});}
  return result;
}
function getOrCreateSpreadsheet(){
  const props=PropertiesService.getScriptProperties(),id=props.getProperty(CONFIG.SHEET_ID_PROPERTY);
  if(id){try{return SpreadsheetApp.openById(id)}catch(e){}}
  const ss=SpreadsheetApp.create("ArtsyBySam Website Data");
  const contacts=ss.getSheets()[0];contacts.setName("Contact Enquiries");
  contacts.appendRow(["Submitted At","Name","Email","Phone","Service","Event Date","Location","Message"]);
  const settings=ss.insertSheet("Website Settings");
  settings.appendRow(["Key","Value"]);settings.appendRow(["settings",JSON.stringify(defaultSettings())]);
  props.setProperty(CONFIG.SHEET_ID_PROPERTY,ss.getId());
  return ss;
}
function defaultSettings(){return {theme:"warm",colors:{background:"#f6f5f1",text:"#20201d",accent:"#b78c6d",dark:"#171714"},font:"classic",carouselInterval:5,autoplay:true,showImageNames:true,homeTitle:"Some moments deserve to stay.",homeSubtitle:"Real emotions. Beautiful details. Stories you will want to relive, again and again.",aboutText:"We believe the best photographs bring back how a moment felt.",servicesText:"Portraits, celebrations and creative photography."};}
function getSettings(){
  const ss=getOrCreateSpreadsheet(),sheet=ss.getSheetByName("Website Settings"),raw=sheet.getRange(2,2).getValue();
  try{return Object.assign(defaultSettings(),JSON.parse(raw||"{}"))}catch(e){return defaultSettings()}
}
function saveSettings(settings){
  const ss=getOrCreateSpreadsheet(),sheet=ss.getSheetByName("Website Settings");
  sheet.getRange(2,2).setValue(JSON.stringify(settings));
  return {success:true};
}
function saveContact(c){
  ["name","email","service","message"].forEach(k=>{if(!String(c[k]||"").trim())throw new Error("Missing required field: "+k)});
  const ss=getOrCreateSpreadsheet(),sheet=ss.getSheetByName("Contact Enquiries");
  sheet.appendRow([new Date(),c.name,c.email,c.phone||"",c.service,c.eventDate||"",c.location||"",c.message]);
  return {success:true};
}
function listContacts(){
  const ss=getOrCreateSpreadsheet(),sheet=ss.getSheetByName("Contact Enquiries"),values=sheet.getDataRange().getValues();
  if(values.length<2)return [];
  return values.slice(1).reverse().map(r=>({submittedAt:r[0] instanceof Date?r[0].toISOString():String(r[0]),name:r[1],email:r[2],phone:r[3],service:r[4],eventDate:r[5],location:r[6],message:r[7]}));
}
function testGalleryFolders(){console.log(JSON.stringify(getGalleryFolders(),null,2));}
function testGalleryImages(){getGalleryFolders().forEach(f=>console.log(f.name+": "+getGalleryImages(f.id).length+" images"));}

/** Run once from the Apps Script editor to authorize access and create the data spreadsheet. */
function initializeWebsiteData(){const ss=getOrCreateSpreadsheet();Logger.log("Website data spreadsheet: "+ss.getUrl());}
