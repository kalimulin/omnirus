export interface UrlSafetyOptions {
  allowHttp?: boolean;
  requireHttps?: boolean;
}

const ALLOWED_PROTOCOLS = ['http:', 'https:'];
const HTTPS_ONLY = ['https:'];

function parseUrl(input: string): URL | null {
  if (typeof input !== 'string' || !input.trim()) return null;
  try {
    return new URL(input.trim());
  } catch {
    return null;
  }
}

function hasUserinfo(parsed: URL): boolean {
  return Boolean(parsed.username) || Boolean(parsed.password);
}

export function isSafeWebUrl(
  input: string,
  options: UrlSafetyOptions = {}
): boolean {
  const parsed = parseUrl(input);
  if (!parsed) return false;

  const allowedProtocols = options.requireHttps
    ? HTTPS_ONLY
    : options.allowHttp === false
      ? HTTPS_ONLY
      : ALLOWED_PROTOCOLS;

  if (!allowedProtocols.includes(parsed.protocol)) return false;
  if (!parsed.host) return false;
  if (hasUserinfo(parsed)) return false;
  if (/[\s<>]/.test(input.trim())) return false;

  return true;
}

export function isHttpsUrl(input: string): boolean {
  return isSafeWebUrl(input, { requireHttps: true });
}

export function sanitizeFilename(input: string, maxLength = 120): string {
  const safe = String(input)
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[^a-zA-Z0-9.\-_()[\]{}]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength);

  return safe || 'download';
}
