import { ROUTES } from '@/routing/routes';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function getAuthRedirectPath(state: unknown): string {
  if (!isRecord(state) || !isRecord(state.from)) return ROUTES.home;

  const from = state.from;
  const pathname = from.pathname;
  const authRoutes: readonly string[] = [
    ROUTES.login,
    ROUTES.registration,
    ROUTES.about
  ];
  if (typeof pathname !== 'string') return ROUTES.home;

  const normalized = pathname.replace(/\\/g, '/');
  if (
    !normalized.startsWith('/') ||
    normalized.startsWith('//') ||
    /\/\//.test(normalized) ||
    /[?#]/.test(normalized) ||
    authRoutes.includes(normalized)
  ) {
    return ROUTES.home;
  }

  const search = typeof from.search === 'string' ? from.search : '';
  const hash = typeof from.hash === 'string' ? from.hash : '';
  if (search && !search.startsWith('?')) return ROUTES.home;
  if (hash && !hash.startsWith('#')) return ROUTES.home;

  return `${normalized}${search}${hash}`;
}
