import { BUNDLED_COVERS } from '../../utils/bundledCovers.ts';

/**
 * Serves the app at /sermon/<code>, a member's share link, with the sermon's
 * title, speaker and cover in the page, so WhatsApp and the like can show them.
 */

const ROOTED = 'https://rooted.gethsemaneglobal.org/api/v1';
const CHURCH_PICTURE = 'https://gethsemaneglobal.org/img/og-church.jpg';

interface Shared {
  id: number;
  title: string;
  speaker?: string;
  date_preached?: string;
  audio_duration_seconds?: number;
  thumbnail_url?: string | null;
}

const escape = (text: string): string => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const about = (sermon: Shared): string => {
  const day = sermon.date_preached ? new Date(sermon.date_preached) : null;
  const minutes = Math.round((sermon.audio_duration_seconds ?? 0) / 60);
  const length = [minutes >= 60 && `${Math.floor(minutes / 60)} hr`, minutes % 60 > 0 && `${minutes % 60} min`].filter(Boolean).join(' ');
  const facts = [
    sermon.speaker,
    day && !Number.isNaN(day.getTime()) && day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    length,
  ].filter(Boolean);
  return `${facts.join(' · ')}. Tap to listen.`;
};

const tags = (sermon: Shared, page: URL): string => {
  const bundled = BUNDLED_COVERS.has(sermon.id);
  const picture = bundled ? new URL(`/images/covers/${sermon.id}.jpg`, page).href : sermon.thumbnail_url || CHURCH_PICTURE;
  const facts: [string, string][] = [
    ['og:type', 'article'],
    ['og:site_name', 'Gethsemane'],
    ['og:title', sermon.title],
    ['og:description', about(sermon)],
    ['og:url', page.origin + page.pathname],
    ['og:image', picture],
    ['twitter:card', bundled ? 'summary' : 'summary_large_image'],
  ];
  return [
    `<title>${escape(sermon.title)} | Gethsemane</title>`,
    `<meta name="description" content="${escape(about(sermon))}">`,
    ...facts.map(([name, value]) => `<meta property="${name}" content="${escape(value)}">`),
  ].join('\n    ');
};

export default async (request: Request): Promise<Response> => {
  const page = new URL(request.url);
  const code = page.pathname.match(/^\/sermon\/(\d+-[0-9a-f]+)/)?.[1];

  const [app, found] = await Promise.all([
    fetch(new URL('/', page)),
    code ? fetch(page.hostname.startsWith('deploy-preview-') ? `${ROOTED}/sermons/${Number.parseInt(code, 10)}` : `${ROOTED}/shared-sermons/${code}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(4000) }).catch(() => null) : null,
  ]);
  let html = await app.text();
  if (found?.ok) {
    const sermon: Shared = await found.json();
    html = html.replace(/<title>[^<]*<\/title>/, () => tags(sermon, page));
  }

  return new Response(html, {
    // The app opens all the same, and tells the person what is wrong with the link.
    status: app.ok && (!code || found?.status === 404) ? 404 : app.status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, must-revalidate',
      // Shared from person to person, not for search engines.
      'x-robots-tag': 'noindex',
    },
  });
};

export const config = { path: '/sermon/*' };
