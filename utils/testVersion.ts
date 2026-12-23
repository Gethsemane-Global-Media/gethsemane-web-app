/**
 * True only on the preview addresses Netlify makes for a pull request, never on the live app.
 * Used for the sample subtitles and for entering without an account, because Google sign-in
 * only accepts the live address. Remove both before the player goes live.
 */
export const isTestVersion = window.location.hostname.startsWith('deploy-preview-');
