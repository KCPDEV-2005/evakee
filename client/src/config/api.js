// Normalize API base URL from VITE_API_BASE_URL or VITE_API_URL or fallback to relative '/api'
const rawUrl =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  '/api';

const cleanedUrl = rawUrl.replace(/\/+$/, '');

// API_BASE will always end with /api (e.g. 'https://...devtunnels.ms/api')
export const API_BASE = cleanedUrl.endsWith('/api')
  ? cleanedUrl
  : `${cleanedUrl}/api`;

// SERVER_ORIGIN is the host without /api (e.g. 'https://...devtunnels.ms')
export const SERVER_ORIGIN = API_BASE.replace(/\/api$/, '');

// Media base URL (defaults to SERVER_ORIGIN, can be overridden by VITE_MEDIA_BASE_URL for CDNs)
export const MEDIA_BASE_URL = (
  import.meta.env.VITE_MEDIA_BASE_URL || SERVER_ORIGIN
).replace(/\/+$/, '');

const TUNNEL_AND_LOCAL_HOSTS = [
  'devtunnels.ms',
  'ngrok',
  'trycloudflare.com',
  'loca.lt',
  'localhost',
  '127.0.0.1',
];

/**
 * Universal image URL helper.
 * Strips dev tunnels / localhost origins so all images resolve uniformly
 * to VITE_MEDIA_BASE_URL (or SERVER_ORIGIN by default).
 * Real external URLs (like Cloudinary) are kept as-is.
 */
export function imageUrl(path) {
  if (!path) return '';
  if (typeof path !== 'string') return '';

  let cleanPath = path;

  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
    try {
      const parsed = new URL(cleanPath);
      const isTunnelOrLocal = TUNNEL_AND_LOCAL_HOSTS.some((host) =>
        parsed.hostname.includes(host)
      );
      if (isTunnelOrLocal) {
        cleanPath = parsed.pathname + parsed.search;
      } else {
        // True external URL (Cloudinary, external CDN, etc.)
        return cleanPath;
      }
    } catch {
      // If parsing fails, proceed with raw path
    }
  }

  // Ensure leading slash for relative paths
  if (!cleanPath.startsWith('/')) {
    cleanPath = `/${cleanPath}`;
  }

  return MEDIA_BASE_URL ? `${MEDIA_BASE_URL}${cleanPath}` : cleanPath;
}

// Same-origin admin tabs signal successful writes. A restored page may have
// missed a message while suspended, so fetch a fresh snapshot on restoration.
export function watchPublicProjects(lang, receive) {
  let pending;
  const refresh = async () => {
    pending?.abort();
    pending = new AbortController();
    const { signal } = pending;
    try {
      const res = await fetch(`${API_BASE}/projects?lang=${lang}&includeCounts=1`, {
        cache: 'no-store', signal,
      });
      if (!res.ok) throw new Error('Could not load public projects');
      const data = await res.json();
      if (!signal.aborted) receive(data);
    } catch (error) {
      if (!signal.aborted) console.error(error);
    }
  };
  const restored = event => { if (event.persisted) refresh(); };
  const changed = event => { if (event.key === 'public-projects-changed') refresh(); };
  window.addEventListener('pageshow', restored);
  window.addEventListener('storage', changed);
  refresh();
  return () => {
    pending?.abort();
    window.removeEventListener('pageshow', restored);
    window.removeEventListener('storage', changed);
  };
}

export default API_BASE;


