// Deliberately NOT localStorage/sessionStorage - the access token only
// ever lives in memory, matching the backend's security design (the
// refresh token is an httpOnly cookie the browser handles automatically;
// there is no token of any kind in browser storage at any point).
let accessToken = null;
let unauthorizedHandler = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token;
}

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function notifyUnauthorized() {
  if (unauthorizedHandler) unauthorizedHandler();
}
