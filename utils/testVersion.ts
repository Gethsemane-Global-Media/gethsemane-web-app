/**
 * True only on the preview addresses Netlify makes for a pull request, never on the live app.
 * Used for the sample subtitles, for entering without an account (Google sign-in only accepts
 * the live address) and for reading audio files through the test site. Remove before going live.
 */
export const isTestVersion = window.location.hostname.startsWith('deploy-preview-');

/** The audio store only lets the live app read whole files, so test versions pass them through their own address. */
export const downloadAddress = (url: string): string =>
  isTestVersion ? url.replace('https://audio.gethsemaneglobal.org/', '/test-audio/') : url;
