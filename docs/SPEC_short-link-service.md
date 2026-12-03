# Spec: Short-Link Service (омни.рус) — v1.0

## Problem Statement

B2B-маркетологи и перформанс-команды не могут измерять и управлять трафиком **до** прихода на сайт: внешние площадки (Telegram, Wildberries/Ozon, Avito, App Store) не дают установить Яндекс.Метрику; длинные UTM-ссылки сжигают SMS-бюджет и ломают полиграфию; смена целевого URL после публикации невозможна без потери короткого адреса. B2C-пользователям нужна мгновенная очистка ссылки без регистрации. Существующие Bitly/Rebrandly дороги или заблокированы в РФ. Рекламный движок и автономная авторизация вынесены за MVP (SSO OmniNotice).

## Solution

Гибридный сервис коротких ссылок с двумя треками:
- **Free Ad-Supported Track (B2C)** — 1-секундное сокращение без логина, Interstitial 2.5 c, PNG QR.
- **Premium Fast Track (B2B)** — чистый редирект <200 ms, динамический URL без смены short_code, векторные QR (SVG/EPS), кампании+UTM, дашборды (GEO/устройства/ОС), внутренний REST для OmniNotice.

Один бэкенд-контракт (`D:\code\shortcut-php`), env-only base URL, SSO через OmniNotice, 4 публичных эндпоинта в Swagger, внутренние — только через PHP-исходники.

## User Stories

1. As a B2C guest, I want to paste a long URL and get a short link in 1 s without login, so that I can share a clean address.
2. As a B2C guest, I want a PNG QR for the short link, so that I can print it.
3. As a B2C guest, I want the interstitial to show for exactly 2.5 s on free links, so that ads pay for infra without blocking me.
4. As a B2B marketer, I want Fast Track <200 ms with no interstitial, so that paid traffic lands instantly.
5. As a B2B marketer, I want to change the target URL without changing the short code, so that printed/SMS links never 404.
6. As a B2B marketer, I want TARGET_URL_HISTORY with date+author, so that I can audit redirect changes.
7. As a B2B marketer, I want campaigns with unique names (3–100 chars) and auto slug, so that I can group links.
8. As a B2B marketer, I want a UTM constructor with presets (Telegram, SMS OmniNotice, VK, Wildberries, bloggers) and auto space→underscore, so that tags are valid.
9. As a B2B marketer, I want per-link click totals+uniques and hourly/daily graphs, so that I can compare channels.
10. As a B2B marketer, I want GEO/device/OS/browser breakdowns, so that I can see where traffic comes from.
11. As a B2B marketer, I want CSV/XLSX export (UTF-8) for a campaign or link, so that I can hand reports to clients.
12. As a B2B marketer, I want vector QR (SVG/EPS) download, so that print stays sharp.
13. As a B2B marketer, I want 1-click copy/edit/QR from the registry table, so that I work fast.
14. As a B2B marketer, I want Empty/Fail states with explicit copy, so that I know what to do next.
15. As a B2B marketer, I want campaign master toggle (Active/Paused/Completed) that instantly flips all child links, so that I can pause a whole campaign.
16. As a B2B marketer, I want the OmniNotice constructor to auto-shorten links (<800 ms) and recalculate SMS segments (3→1), so that I save 40–60% budget.
17. As a B2B marketer, I want the auto-shorten fallback to keep the original URL on timeout/5xx and never block sending, so that newsletters always go out.
18. As a B2B marketer, I want all original UTM tags preserved through the shortener, so that attribution survives.
19. As a B2B marketer, I want the 404 page to say «Увы, этой ссылки больше не существует» for deleted links, so that users understand.
20. As a B2B marketer, I want the deleted/deactivated message «Срок действия акции по ссылке завершен» in OmniNotice context, so that recipients see the right reason.
21. As a B2B marketer, I want SSO via OmniNotice (no separate auth DB), so that I use one login.
22. As a B2B marketer, I want role-based access (5-role matrix), so that team members see only their scope.
23. As a B2B marketer, I want rate limits (public 20/min, login 15/min) and suspicious-domain blocking, so that the service stays up.
24. As a B2B marketer, I want URL safety check (threatLevel: safe|suspicious|blocked|invalid) before shortening, so that bad links are rejected early.
25. As a B2B marketer, I want the public API to require exact trailing-slash paths, so that 404s are predictable.
26. As a B2B marketer, I want the frontend to send credentials only when the base URL is absolute, so that cookies don't leak cross-origin.
27. As a B2B marketer, I want 422 validation errors surfaced with the real message, not «Ошибка сервера».
28. As a B2B marketer, I want `VITE_SHORT_ORIGIN` separate from API base, so that `/s/{code}` works on any deployment.
29. As a B2B marketer, I want `buildRedirectUrl` to fall back to relative `/s/{code}` when origin is empty, so that dev works without config.
30. As a B2B marketer, I want link status mapping (inactive→неактивна, blocked→заблокирована, else активна) consistent in UI, so that statuses are unambiguous.
31. As a B2B marketer, I want pagination via meta.total→count→length with perPage default 50, so that lists scale.
32. As a B2B marketer, I want 204 responses to resolve as undefined, so that DELETE is clean.
33. As a B2B marketer, I want allowNotFound to turn 404 into {items:[]}, so that empty states don't crash.
34. As a B2B marketer, I want the OmniNotice sidebar slot «Короткие ссылки», so that I don't leave the newsletter tool.
35. As a B2B marketer, I want the claim endpoint (`POST /shortcuts/{code}/claim`) to bind guest shortcuts to my account, so that I keep history.
36. As a B2B marketer, I want Redis cache invalidation on target URL change, so that redirects are never stale.
37. As a B2B marketer, I want fail-safe direct redirect when DB/Redis is down, so that clicks never hang.
38. As a B2B marketer, I want the interstitial skip button «Пропустить и перейти сразу», so that users aren't trapped.
39. As a B2B marketer, I want validation error copy exactly as specified (http:// required, 3–100 chars, @username, international phone), so that UX matches the flows.
40. As a B2B marketer, I want the 4 public Swagger paths to be the only public contract, so that internal endpoints stay internal.

## Implementation Decisions

- **Single repo, two contracts**: frontend `D:\code\omnirus` (React 18+TS+Vite+Chakra) talks to PHP backend `D:\code\shortcut-php`; base URL **never hardcoded** — resolved at runtime via `VITE_API_BASE_URL` → `VITE_SHORTENER_CORE_API_URL` → `VITE_SHORTENER_API_URL` → `/api`.
- **Origin split**: `VITE_SHORT_ORIGIN` is separate from API base; `buildRedirectUrl` = `origin ? \`${origin}/s/${shortcut}\` : \`/s/${shortcut}\``.
- **Auth**: core shortener uses `credentials:'include'` (cookie `omni_session=1`) **only** when base is absolute; profile/user-center use `Authorization: Bearer <token>`; demo token `VITE_SHORTENER_DEMO_TOKEN` is a fallback flag, not a header.
- **Public vs internal**: 4 public paths in `/openapi.json` (trailing-slash exact); all `/shortcuts`, `/campaigns`, `/stats/*`, `/tags`, `/shortcuts/{id}/status` are internal — contract lives in PHP code, not Swagger.
- **Envelope**: `{detail:{code,message}, data[], info:{api_version,count,total,page,page_size}}`; 204→undefined; 404+allowNotFound→{items:[]}; 422 not handled by wrapper (must be added).
- **Pagination**: `meta.total` → `meta.count` → `items.length`; perPage default 50; loop while `items.length < total`.
- **Status mapping**: inactive/неактивна→«неактивна», blocked/заблокирована→«заблокирована», else «активна».
- **Redirect engine**: Fast Track <200 ms HTTP 302; status recognition ~50 ms; Free track 2.5 s interstitial; fail-safe direct redirect on DB/Redis outage.
- **Dynamic redirect**: new URL → validate → archive old in TARGET_URL_HISTORY → update active_target_url → Redis invalidation.
- **OmniNotice integration**: `POST /api/v1/links/shorten` (separate from frontend client); auto-substitution <800 ms; timeout 1.5 s; fallback keeps original URL; UTM preserved; short ID ≤20 chars.
- **Entities (ER)**: USER, CAMPAIGN, SHORT_LINK, TARGET_URL_HISTORY, CLICK_EVENT, TRAFFIC_METADATA (1:1 to CLICK_EVENT).
- **Data flows**: 1) create+OmniNotice, 2) dynamic redirect, 3) click interception+Fast Track, 4) analytics aggregation.
- **Feature→entity matrix**: F-01→USER,SHORT_LINK; F-02→USER,CAMPAIGN,SHORT_LINK; F-03→SHORT_LINK,TARGET_URL_HISTORY; F-04→CAMPAIGN,SHORT_LINK,TRAFFIC_METADATA; F-05→CLICK_EVENT,TRAFFIC_METADATA; F-06→USER,SHORT_LINK,CLICK_EVENT.
- **Backend env (authoritative)**: `SHORTCUT_REDIRECT_PREFIX=s`, `PUBLIC_SHORTCUT_TTL_HOURS=48`, `URL_CACHE_TTL_SECONDS=86400`, `URL_HTTP_TIMEOUT_SECONDS=3`, `RATE_LIMIT_PUBLIC_SHORTCUT_PER_MIN=20`, `RATE_LIMIT_LOGIN_PER_MIN=15`, `JWT_TTL_SECONDS=604800`, `SHORTCUT_MAX_URL_LENGTH=2048`, `CLICK_STATS_DEFAULT_DAYS=30`, `MAIL_FROM_NAME=Омни Ссылки`.
- **UI**: reuse existing components + design tokens (`variables.css`, `colors.ts`, `theme.ts`); no hardcoded colors; no new components unless missing.
- **Routing**: `ROUTES` const; `resolvePageHeaderMeta` exact-match first, then `matchPath`; `ProtectedRoute` + `authRedirect` sanitizer.
- **No new tests**: existing vitest suite is the gate; fix only broken assertions when behavior legitimately changes.

## Testing Decisions

- **What makes a good test**: only external behavior (API contract, redirect outcome, UI copy, status mapping), never implementation details (no internal helper tests, no mock assertions on private functions).
- **Modules under test**: `src/api/shortener.ts` (contract, pagination, 404/204, status mapping), `src/api/shortenerPublic.ts` (4 public paths, trailing-slash, threatLevel enum), `src/api/shortenerConfig.ts` (env resolution order, origin fallback, auth flag), `src/routing/routes.ts` (route constants, title resolution), auth cookie flow.
- **Prior art**: existing `src/__tests__/api/shortener.test.ts`, `shortenerPublic.test.ts`, `profile.test.ts`, `userCenter.test.ts`; `shortener/*` page/modal tests; `routing/*` tests; `snapshots.test.tsx`.
- **Explicitly out of test scope**: 422 handling (must be added to wrapper, not tested as new suite), OmniNotice `/api/v1/links/shorten` (no frontend client), Redis/DB failover (backend), interstitial timer (visual, not unit).
- **Gate**: `npm run build` + `npm test -- --run` must pass with zero new test files.

## Out of Scope

- Ad engine / Interstitial rendering (2.5 s pause is a contract, not a UI feature in this spec).
- Autonomous registration/auth (SSO OmniNotice only).
- Bulk Creation API (`/api/v1/links/bulk`) — P3, not v1.0.
- Branded short domains (CNAME/SSL) — P3.
- Vector QR export UI (SVG/EPS) — P2, backend generation only in v1.0.
- Digital Footprint dashboards (GEO/device/OS) — P2, backend aggregation only in v1.0.
- E2e tests, load tests, Redis TTL tuning, DDL, NFRs (SLA, rate limits beyond env vars).
- Any new test files or test scenarios.
- V1 config migration; OpenCode plugin/hook changes.

## Further Notes

- Performance targets are now single-source: Fast Track <200 ms (supersedes 500 ms), interstitial 2.5 s (supersedes 2–3 s), OmniNotice substitution <800 ms, API timeout 1.5 s, short ID ≤20 chars, URL validation 200 ms.
- Public Swagger exposes only 4 endpoints; do not look for internal contracts there — use `D:\code\shortcut-php`.
- The frontend `request()` wrapper must be extended to parse 422 `{detail:[{loc,msg,type}]}`; until then, validation errors surface as «Ошибка сервера».
- `improveText.ts` bypasses the PHP API (calls `https://oracle.trends.skroy.ru/analysis/`) — not part of this spec, do not modify.
- Duplicate docx files (`Схема...1.docx`, `План... (2).docx`) are overlapping versions; the guide treats the latest as authoritative.
- Open product questions (newsletter integration mechanics, MVP stats depth, link lifecycle on campaign deletion, load expectations) remain unresolved — tracked as product gaps, not engineering tasks.
