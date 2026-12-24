/** Test version only: a Netlify preview of a pull request, never the live app. */
export const isTestVersion = window.location.hostname.startsWith('deploy-preview-');
