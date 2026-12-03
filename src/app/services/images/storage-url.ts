import { environment } from 'src/environments/environment';

/**
 * The API server's origin for the active environment, from environment.apiUrl:
 *   development  http://192.168.1.68:8000
 *   production   https://api.nexsuz.com
 */
export const API_ORIGIN: string = (() => {
  try { return new URL(environment.apiUrl).origin; } catch { return ''; }
})();

/**
 * THE way to turn a stored public file reference into an address the browser can load.
 *
 *  - absolute (http/https), data:, blob: and assets/ addresses are returned unchanged
 *    (the API already sends absolute public-storage URLs for the current server: see Laravel App\Helpers\MediaUrl);
 *  - relative public-storage paths get the API origin:  "/storage/uploads/x.jpg", "storage/app/public/uploads/x.jpg"
 *    and "uploads/x.jpg" all become  <API_ORIGIN>/storage/uploads/x.jpg.
 *
 * Only for PUBLIC images and media. CVs and other private files are downloaded through authenticated API
 * endpoints and never through /storage.
 */
export function storageUrl(path: string | null | undefined): string {
  const p = (path || '').replace(/\\/g, '').trim();
  if (!p) { return ''; }
  if (/^(https?:|data:|blob:)/i.test(p) || p.startsWith('assets/')) { return p; }

  const relative = p
    .replace(/^\/+/, '')
    .replace(/^storage\/app\/public\//, '')
    .replace(/^storage\//, '');
  return `${API_ORIGIN}/storage/${relative}`;
}
