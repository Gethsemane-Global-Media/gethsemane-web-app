/// Link to the latest Android app package (APK), hosted as a GitHub Release
/// asset on this repo so the file is not stored in git.
/// `releases/latest/download/...` always points to the newest release asset
/// named `gethsemane-app.apk`. Set `VITE_APP_DOWNLOAD_URL` to override it.
export const APP_DOWNLOAD_URL =
  import.meta.env.VITE_APP_DOWNLOAD_URL ||
  'https://github.com/Gethsemane-Global-Media/gethsemane-web-app/releases/latest/download/gethsemane-app.apk';
