// Fail closed until a real identity verifier and signed licenses are available.
// This project has no spreadsheet scope, administrative RPCs or shared secrets.
function doGet() {
  return accessDenied_();
}

function doPost() {
  return accessDenied_();
}

function accessDenied_() {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: false, code: "ACCESS_NOT_CONFIGURED" })
  ).setMimeType(ContentService.MimeType.JSON);
}
