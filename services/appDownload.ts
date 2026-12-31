import { getApiBaseUrl } from '../utils/apiConfig';

/// Link to the newest Android app package (APK). Rooted keeps the versions
/// (Community Manager > Android App) and this address always gives the newest.
/// Set `VITE_APP_DOWNLOAD_URL` to override it.
export const APP_DOWNLOAD_URL =
  import.meta.env.VITE_APP_DOWNLOAD_URL || `${getApiBaseUrl()}/android-app/download`;
