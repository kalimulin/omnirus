# омни.рус — Project Guide

> Платформа рассылок на все каналы. Первый сценарий: страница создания уведомления и отправка через Synora.

---

## 1. Purpose & scope

- **Product**: omnichannel notification platform (email, push, and other channels via Synora).
- **First scenario**: a page to compose a notification and send it through Synora.
- **Repo**: `D:\code\omnirus` (React 18 + TypeScript + Vite + Chakra UI).
- **Backend contract**: `D:\code\shortcut-php`; external base URL is environment-specific and must be read from env at runtime.

---

## 2. Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build
npm run preview
```

---

## 3. Environment variables

Copy `.env.example` → `.env`. Values below are resolved in `src/api/shortenerConfig.ts`.

| Variable | Purpose | Fallback |
|---|---|---|
| `VITE_API_BASE_URL` | Primary API base URL | `/api` |
| `VITE_SHORTENER_CORE_API_URL` | Legacy alias for core API | falls back to `VITE_API_BASE_URL` |
| `VITE_SHORTENER_API_URL` | Legacy alias for shortener API | falls back to above |
| `VITE_SHORT_ORIGIN` | Public origin for redirect URLs (`/s/{code}`) | derived from API base or `window.location.origin` |
| `VITE_SHORTENER_DEMO_TOKEN` | Demo access token (when no session cookie) | empty |

Resolution order (trim trailing slashes):
1. `VITE_API_BASE_URL`
2. `VITE_SHORTENER_CORE_API_URL`
3. `VITE_SHORTENER_API_URL`
4. `/api`

`getShortenerOrigin()` uses `VITE_SHORT_ORIGIN` if set; otherwise the origin of the resolved API base when it is absolute; otherwise `window.location.origin`.

Auth is considered configured when either a demo token is present **or** an auth session cookie exists (`hasAuthSessionCookie()`).

---

## 4. Backend contract (authoritative)

- **Base URL**: `https://shortcut-external.fenimore.skroy.ru` (env-specific; do not hardcode).
- **Health check**: `GET /info` → `{"version":"0.1.0"}`.
- **Swagger**: `https://shortcut-external.fenimore.skroy.ru/docs`.
- **Source of truth**: `D:\code\shortcut-php` for controllers, routes, validation, DTOs, entities.

### Frontend → API mapping (from `src/api/shortener.ts`)

| Frontend method | HTTP | Path | Swagger status | Notes |
|---|---|---|---|---|
| `fetchLinks` | GET | `/shortcuts?campaignId=&page=&perPage=` | ⚠️ not in `/openapi.json` (only `/public/*` exposed) | paginated; `allowNotFound` |
| `fetchLink` | GET | `/shortcuts/{id}` | ⚠️ not exposed in public spec | throws if missing id |
| `createLink` | POST | `/shortcuts` | ⚠️ not exposed in public spec | body: title, target, description?, tags?, campaignId? |
| `updateLink` | PATCH | `/shortcuts/{id}` | ⚠️ not exposed in public spec | partial body |
| `setLinkStatus` | PATCH | `/shortcuts/{id}/status` | ⚠️ not exposed in public spec | body `{status:'active'|'inactive'}` |
| `fetchLinkStatistics` | GET | `/stats/shortcuts/{id}?dateFrom&dateTo&granularity` | ⚠️ not exposed in public spec | `allowNotFound` |
| `exportLinkStatistics` | GET | `/stats/shortcuts/{id}/export?...&format=csv|xlsx` | ⚠️ not exposed in public spec | returns blob + filename |
| `fetchCampaignStatistics` | GET | `/stats/campaigns/{id}?...` | ⚠️ not exposed in public spec | `allowNotFound` |
| `fetchCampaigns` | GET | `/campaigns?page=&perPage=` | ⚠️ not exposed in public spec | paginated |
| `fetchCampaign` | GET | `/campaigns/{id}` | ⚠️ not exposed in public spec | |
| `createCampaign` | POST | `/campaigns` | ⚠️ not exposed in public spec | body: name, description?, tags? |
| `updateCampaign` | PATCH | `/campaigns/{id}` | ⚠️ not exposed in public spec | partial |
| `deleteCampaign` | DELETE | `/campaigns/{id}` | ⚠️ not exposed in public spec | |
| `fetchTags` | GET | `/tags` | ⚠️ not exposed in public spec | `allowNotFound`; returns `{name,count}` |
| `fetchCampaignLinksSummary` | GET | `/shortcuts?campaignId=&perPage=50` | ⚠️ not exposed in public spec | client-side aggregation |

Public endpoints (from `src/api/shortenerPublic.ts` and confirmed in Swagger `/openapi.json`):

| Frontend method | HTTP | Swagger path | Status | Notes |
|---|---|---|---|---|
| `createShortcut` | POST | `/public/shortcut/` | ✅ exact match | body `{url}`; 201; response `ResponsePublicShortcut` |
| `checkUrlSafety` | POST | `/public/check-url/` | ✅ exact match | body `{url}`; 200; `ResponseUrlCheck` |
| `getQrCode` | GET | `/public/qr/{shortcut_code}` | ✅ exact match | 200; `ResponseQrCode` |
| (QR image) | GET | `/public/qr/{shortcut_code}/image` | ✅ in Swagger, no frontend method | returns image |
| `claimShortcut` | POST | `/shortcuts/{code}/claim` | ⚠️ not in public spec | credentials include |

### Swagger discrepancies (authoritative, from `/openapi.json`)

1. **Path shape**: Swagger uses trailing slashes for public collection endpoints (`/public/shortcut/`, `/public/check-url/`). Frontend `shortenerPublic.ts` must send exactly these shapes; relative paths without the slash will 404.
2. **QR endpoints**: Swagger exposes **two** GET endpoints (`/public/qr/{shortcut_code}` and `/public/qr/{shortcut_code}/image`). The frontend only calls the first; the image endpoint is available but unused.
3. **Auth**: public endpoints in Swagger have **no security scheme** (no `security` requirement, no bearer, no cookie). The frontend's `credentials: 'include'` on `claimShortcut` is therefore not represented in the public spec — confirm with `shortcut-php` whether the cookie is expected on `/shortcuts/{code}/claim` or if it is truly public.
4. **Response envelope**: Swagger `ResponsePublicShortcut` / `ResponseQrCode` / `ResponseUrlCheck` all use the same envelope as `src/api/types.ts` (`detail`/`data`/`info`), but `ResponseInfo.api_version` has `default: "0.1.0"` and `additionalProperties: true`. The frontend's `ResponseInfo` type is compatible but looser (no default).
5. **Missing in public spec**: every authenticated endpoint (`/shortcuts`, `/campaigns`, `/stats/*`, `/tags`, `/shortcuts/{id}/status`) is absent from `/openapi.json`. This is expected (internal API), but it means **no contract validation** exists for them from Swagger — the source of truth for those is `D:\code\shortcut-php`, not `/docs`.
6. **Status codes**: public spec declares `422` for validation errors (FastAPI style). The frontend `request()` wrapper only special-cases 404 and 204; 422 will fall into the generic `'Ошибка сервера'` path. If the PHP backend returns 422 with `{detail:[{msg,loc}]}`, the current wrapper will surface the wrong message.
7. **`/public/check-url/` response**: `UrlCheckResult.threatLevel` enum is `safe|suspicious|blocked|invalid`; frontend `urlSafety.ts` must map to these exact strings, not free text.

### Request envelope

- Headers: `Content-Type: application/json`; credentials `include` **only** when base URL is absolute (`/^https?:\/\//i`). For relative bases (e.g. `/api`) no credentials flag is set.
- 404 with `allowNotFound` → `{items: []}`.
- 204 → `undefined`.
- Errors: parse `error.message` / `error.code` from JSON body; default message `'Ошибка сервера'`.
- **Swagger adds**: 422 with `{detail:[{loc,msg,type}]}` — not currently handled; see discrepancy 6.

### Response envelopes (from `src/api/types.ts`)

- `SuccessfulResponse`: `{ detail: ResponseDetail, data: DispatchData[], info: ResponseInfo }`
- `ResponseDetail`: `{ code: 'OK'|'ALREADY_APPLIED'|null, message: string|null }`
- `ResponseInfo`: `{ api_version, count?, total?, page?, page_size?, ... }`
- `DispatchData`: `{ request_id, status:'accepted'|'replayed'|'failed', already_applied, author_user_id, created_at }`
- `DispatchRequest`: `{ request_id, delegated_token, account_id, application_id, channels: 'in_app'|'tg', title, body, recipients, created_at, action?, description?, picture? }`

---

## 5. Frontend architecture

### Stack
- React 18, TypeScript, Vite, Chakra UI.

### Routing (`src/routing/routes.ts`)

| Route | Purpose |
|---|---|
| `/` | home |
| `/links-landing` | links landing |
| `/dashboard` | dashboard |
| `/links` | links registry |
| `/links/:id` | link details |
| `/campaigns` | campaigns list |
| `/campaigns/:id` | campaign details |
| `/campaigns/:id/add-link` | add link to campaign |
| `/campaigns/:id/edit-link/:linkId` | edit campaign link |
| `/profile` | profile settings |
| `/login`, `/registration`, `/forgot-password` | auth |
| `/about-yourself` | onboarding |
| `/links/errors/:type` | link error states |
| `/links/errors/not-found` | not found |
| `/links/errors/inactive` | inactive |
| `/links/errors/blocked` | blocked |
| `/s/:code` | short redirect |
| `/terms`, `/privacy`, `/feedback` | legal/feedback |

Page titles and breadcrumbs are resolved via `resolvePageHeaderMeta(pathname)` using exact match first, then `matchPath` patterns.

### API layer
- `src/api/shortenerConfig.ts` — base URL, origin, token, config check.
- `src/api/shortener.ts` — links, campaigns, stats, tags, redirect builder.
- `src/api/shortenerPublic.ts` — guest endpoints (`/public/shortcuts`, `/public/url-check`, `/public/qr/{code}`, `/shortcuts/{code}/claim`).
- `src/api/profile.ts` — profile CRUD, limits, password, account deletion (Bearer token).
- `src/api/userCenter.ts` — auth (login/register/verify/reset), project users.
- `src/api/feedback.ts`, `improveText.ts` — feedback and external text-improvement oracle.
- `src/api/types.ts` — shared DTOs and envelopes.

### Auth & state
- `src/auth/AuthContext.tsx` + `AuthProvider.provider.tsx`; cookies (`omni_user_id`, `omni_login`, `omni_account_id`, `omni_session=1`, `omni_first_name`, `omni_last_name`), `SameSite=Strict`, `Secure` on https.
- `isShortenerApiConfigured()` = demo token **or** `omni_session=1` cookie.
- Core shortener uses `credentials: 'include'` (no `Authorization` header); profile/user-center use `Authorization: Bearer <token>`.
- Profile cache: `sessionStorage` key `profile_data`; mock fallback when no token/cookie.
- `ProtectedRoute` redirects to `/login` with `state.from`; `authRedirect.ts` sanitizes return path (blocks auth routes, `//`, `?`/`#`).

### UI layer (by folder)
- `src/components/atoms/` — primitives (`Badge`, `Button`, `Input`, `Icons`, `Loaders`, `StatusToast`, `TextArea`, `MetrikaTracker`).
- `src/components/molecules/` — composed widgets (`PageHeader`, `SidebarMenu`, `CookieBanner`, `DropdownSelect`, `EditableTextWithVariables`, `ErrorState`, `FilterMenu`, `Form`, `ImproveTextButton`, `IncludeServices`, `OnboardingTour`, `RightSidebar`, `TariffCardFeature`, `TelegramMessageEditor`, `TemplateCard`, `TemplateSelector`).
- `src/components/organisms/` — page-level (`Forms`, `Modals`, `Pagination`, `Sidebar`, `Tables`).
- `src/components/shortener/` — domain (`QrModal`, `EditLinkModal`, `DeactivateLinkModal`, `RedirectModal`, `ProgressModal`, `LinkShortener`, `LinksRegistryTable`, `ShortenModal`, `ShortenSuccessModal`, `ClaimGuestShortcutsModal`, `DatePicker`, `DateRangeSelector`, `LinkErrorScreen`, `LinkTagsField`, `LimitExceededModal`, `ActivateLinkModal`).
- `src/components/layouts/` — `SidebarLayout`, `AuthPageLayout`, `NotificationLayout`, `PageHeaderContext`.

### Design tokens
- `src/styles/variables.css` — `:root` custom properties (`--primary:#3b6ea0`, `--secondary:#00c497`, bg/text/buttons/status/slate/blue/indigo/violet, widget/sidebar).
- `src/styles/colors.ts` + `src/theme.ts` — Chakra `extendTheme` (breakpoints sm–2xl, DM Sans, component tokens for `Button`/`Input`/`Textarea`/`Modal`/`Alert`).
- Rule: no hardcoded colors/styles; reuse tokens and existing components.

### Utilities & services
- `src/utils/*` (14 files): `apiRequest`, `color`, `dateRange`, `exportStatsCsv`, `formatters`, `getUniqueKey`, `guestShortcuts`, `meaningfulLength`, `phoneMask`, `recipient`, `sanitizeSubmitValue`, `templateUtils`, `urlSafety`, `validators`.
- `src/services/metrika.ts` — Yandex Metrika (`reachHit`, `reachGoal`, `setUserParams`, `setUserId`), gated by `omni_cookie_consent`.
- `src/services/profile/index.ts` — `profileService` façade with mock fallback + sessionStorage cache.
- `src/hooks/useTemplateForm.ts` — single custom hook.

### Tests (existing only)
- Vitest (`vite.config.ts` `test` block): `globals: true`, `environment: 'jsdom'`, `setupFiles: ['./src/test/setup.ts']`, v8 coverage.
- `src/test/setup.ts` — jest-dom, `matchMedia`/`ResizeObserver` mocks, storage mocks, cleanup.
- Locations: `src/__tests__/{api,pages,shortener,atoms,auth,components,layouts,molecules,organisms,routing,styles,theme}` + snapshots.
- Scripts: `npm test` (watch), `npm run test:run`, `npm run test:coverage`, `npm run test:ui`.
- No e2e. `tsconfig` excludes `**/*.test.*`, `**/__tests__/**`, `src/test/**` from type-checking build; `back-up` folders excluded from coverage and build.

### Build tooling
- Vite: port 5173, proxy `/api` → `VITE_PROXY_TARGET` (default `https://омни.рус`), `base: VITE_BASE_URL`, manualChunks `react-vendor`/`router-vendor`, alias `@ → src`, `optimizeDeps.include: ['omni-notice-sigma-notification-widget']`.
- `package.json`: `dev`, `build` (`tsc -b && vite build`), `lint`/`lint:fix`, `format`/`format:check`, `test:*`, `preview`.
- TypeScript: strict, `noUnusedLocals`/`noUnusedParameters`, `paths @/* → ./src/*`, `noEmit`.
- Docker/GitLab CI: `Dockerfile`, `entrypoint.sh`, `.gitlab-ci.yml`, `deploy/compose.yml`, `deploy/nginx-template.conf`; `.env.production` gitignored, populated by CI from `ENV_FILE`.

### Cross-cut facts
- Backend contract per `AGENTS.md`: PHP API at `D:\code\shortcut-php`, base URL `https://shortcut-external.fenimore.skroy.ru`, Swagger `/docs`, health `GET /info → {"version":"0.1.0"}`.
- Dev uses `/api` proxy; prod uses `VITE_API_BASE_URL`; auth/profile may target `VITE_USERCENTER_BASE_URL`.
- `improveText.ts` calls an external Oracle (`https://oracle.trends.skroy.ru/analysis/`) with `Project-ID` header, bypassing the PHP API.

---

## 6. Synora send flow (first scenario)

UI action: «Отправить».

```
POST {VITE_SYNORA_BASE_URL}/event/send/{VITE_SYNORA_EVENT_TOPIC}
Content-Type: application/json

{
  "send_to": "email@example.com",
  "data": {
    "subject": "заголовок",
    "body": "текст",
    "textColor": "#10f48a",
    "fontSize": "16px"
  }
}
```

Synora must have:
1. Event configuration with `topic` = `VITE_SYNORA_EVENT_TOPIC` and actions (e.g., `prepare_mail` → `mail_send`).
2. Message template if `template_name` is used.
3. Sender email configuration (`event.sender.email`).

### OmniNotice auto-shorten flow (scenario 5, binding)

- Endpoint: `POST /api/v1/links/shorten` (internal REST; called by OmniNotice when saving newsletter templates).
- Request: original URL, `campaign_id`, SSO token.
- Success path: server returns short ID (≤20 chars); constructor auto-replaces long URL; character counter recalculates SMS segments (3 → 1); all original UTM tags preserved.
- Latency: auto-substitution < 800 ms without page reload; API timeout threshold 1.5 s; Fast Track redirect < 200 ms.
- Fallback: on API timeout/5xx the original long URL is kept, soft toast shown, newsletter sending is never blocked.
- Analytics: OmniNotice рассылка card shows synchronized real click counter with CTR; `CLICK_EVENT` logged (time, device type, OS); 404 text for deleted/deactivated: "Срок действия акции по ссылке завершен".

---

## 7. Product documentation sources (in `/docs`)

- Product Vision v2/v3, B2B+B2C.
- Lean Canvas.
- JTBD Framework.
- User Flows: key scenario, scenario 3 (campaign + links), scenario 3 extended, scenario 4 (profile), scenario 5 (auto-shorten in constructor).
- Feature backlog (prioritized).
- Roadmap / internship plan.
- Target Product Image.
- Business architecture diagrams.

These are the authoritative product narratives; the engineering guide above binds them to the current frontend and backend contracts.

### Cross-document decisions (resolved in this guide)

- **Performance target**: Fast Track redirect is **< 200 ms** (the 500 ms figure in Vision/JTBD is superseded by the Roadmap and Scenario 5 contracts).
- **Ad pause**: **2.5 seconds** for the Free Ad-Supported Track (the 2–3 s range is tightened to 2.5 s to match the Target Product Image and Key Scenario).
- **Platform spelling**: **OmniNotice** (the newsletter platform). The backend folder is `shortcut-php`; the external base URL is env-specific and never hardcoded.
- **Role model**: the 5-role matrix from the Target Product Image is the reference (Анонимный B2C, Зарегистрированный B2C, B2B-Маркетолог/Перформанс-менеджер, Администратор компании, Суперадмин). The earlier 2/3-role variants are superseded.
- **Open questions from the design brief** (newsletter integration mechanics, MVP stats depth, link lifecycle on campaign deletion, load expectations) remain **unresolved** and are tracked as product gaps, not engineering tasks.

### Known gaps (noted, not invented)

- No test specifications exist in `/docs`; QA responsibilities are described but no test cases are documented.
- No non-functional requirements (SLA, Redis TTL, DDL, rate limits) are fixed in the docs; they are deferred to implementation.
- Duplicate files: `Схема_бизнес_архитектуры_продукта.docx` / `...1.docx` and the ` (2)` roadmap copy are overlapping versions.

---

## 8. Working rules (from `AGENTS.md`)

1. Verify backend via `/info`; сверяйте контракты со Swagger (`/docs`) или `D:\code\shortcut-php`.
2. Add missing API methods with correct typings; fix changed methods; remove unused mocks (keep unit-test mocks).
3. UI must reuse existing components and design tokens; no arbitrary styles.
4. No new tests by default; validate with `npm run build` and `npm test -- --run`.

---

## 9. Glossary (exact terms)

- **Shortcut** — короткая ссылка; entity behind `/shortcuts`.
- **Campaign** — папка/группа ссылок; entity behind `/campaigns`.
- **Dispatch** — отправка уведомления через Synora; envelope `DispatchRequest`/`DispatchData`.
- **Origin** — публичный origin для редиректа (`/s/{code}`), отделён от API base.
- **allowNotFound** — флаг, при котором 404 превращается в пустой список вместо ошибки.
- **Fast Track** — чистый редирект < 200 ms (B2B); распознавание статуса за ~50 ms.
- **Free Ad-Supported Track** — B2C-редирект через Interstitial с паузой 2.5 c.
- **Interstitial Page** — промежуточный смарт-экран с рекламным баннером и обратным отсчётом.
- **TARGET_URL_HISTORY** — архив изменённых целевых URL при динамическом редиректе.
- **CLICK_EVENT** — событие клика (время, device type, OS), источник для аналитики.
- **TRAFFIC_METADATA** — метаданные клика (UTM, device/OS, country/city), 1:1 к `CLICK_EVENT`.
- **OmniNotice** — платформа рассылок; вызывает наш внутренний REST endpoint при сохранении шаблонов; предоставляет sidebar-слот и SSO.
- **short_code** — уникальный код короткой ссылки; часть пути `/s/{short_code}`.
- **claim** — `POST /shortcuts/{code}/claim`; привязка гостевой короткой ссылки к аккаунту.
- **Public shortcut** — `POST /public/shortcut/` (trailing slash обязателен в Swagger); тело `{url}`; 201.
- **URL check** — `POST /public/check-url/` (trailing slash обязателен); тело `{url}`; ответ `threatLevel: safe|suspicious|blocked|invalid`.
- **Public QR** — `GET /public/qr/{shortcut_code}` (JSON) и `GET /public/qr/{shortcut_code}/image` (изображение; в Swagger, не вызывается фронтендом).

### Backend entities (ER, from architecture scheme)

- `USER` (user_id PK, email, role Marketer/TeamLead/Admin, created_at).
- `CAMPAIGN` (campaign_id PK, user_id FK, name, status Active/Archived, created_at).
- `SHORT_LINK` (link_id PK, campaign_id FK nullable, user_id FK, short_code unique, active_target_url, is_dynamic boolean, qr_code_id, status Active/Paused/Banned, created_at).
- `TARGET_URL_HISTORY` (history_id PK, link_id FK, target_url, utm_tags json, changed_by_user FK, changed_at).
- `CLICK_EVENT` (click_id PK, link_id FK, clicked_at, redirect_type FastTrack/Direct).
- `TRAFFIC_METADATA` (metadata_id PK, click_id FK 1:1, utm_source/utm_medium/utm_campaign, device_type/os, country/city).

### Data flows (4, from architecture scheme)

1. **Link creation & OmniNotice** — validate URL → generate short_code → save SHORT_LINK → create vector QR → return link.
2. **Dynamic redirect** — new URL → validate → archive old in TARGET_URL_HISTORY → update active_target_url → сброс Redis cache → new clicks go to new address.
3. **Click interception & Fast Track** — click → CLICK_EVENT → HTTP 302 (<200 ms) → async parse User-Agent/IP/UTM into TRAFFIC_METADATA.
4. **Analytics aggregation** — group by days/hours/utm_source/OS/cities → dashboard or CSV/Excel export.

### Feature ↔ entity matrix (from architecture scheme)

- F-01 → USER, SHORT_LINK (Поток 1)
- F-02 → USER, CAMPAIGN, SHORT_LINK
- F-03 → SHORT_LINK, TARGET_URL_HISTORY (Поток 2)
- F-04 → CAMPAIGN, SHORT_LINK, TRAFFIC_METADATA (Поток 1)
- F-05 → CLICK_EVENT, TRAFFIC_METADATA (Поток 4)
- F-06 → USER, SHORT_LINK, CLICK_EVENT (Потоки 1,3)

### Backend env (from `shortcut-php/.env.example`, authoritative)

- `APP_ENV`, `APP_DEBUG`, `APP_VERSION`, `APP_URL`.
- `SHORTCUT_BASE_HOST`, `SHORTCUT_BASE_SCHEME`, `SHORTCUT_REDIRECT_PREFIX=s`.
- `DB_HOST/DB_PORT/DB_NAME=shortcut_db/DB_USER/DB_PASS/DB_CHARSET=utf8mb4`.
- `JWT_SECRET`, `JWT_TTL_SECONDS=604800`.
- `SHORTCUT_MAX_URL_LENGTH=2048`, `SHORTCUT_CREATE_MAX_ATTEMPTS=5`, `PUBLIC_SHORTCUT_TTL_HOURS=48`.
- `URL_CHECK_SUSPICIOUS_DOMAINS` (bit.ly,tinyurl.com,goo.gl,…).
- `URL_SECURITY_ENABLED`, `URL_CACHE_TTL_SECONDS=86400`, `URL_HTTP_TIMEOUT_SECONDS=3`.
- `GOOGLE_SAFE_BROWSING_KEY`, `VIRUSTOTAL_API_KEY`, `URLHAUS_AUTH_KEY`, `URLHAUS_ENABLED`.
- `RF_REGISTRY_SYNC_ENABLED`, `RF_REGISTRY_MIRROR_URL=https://blockedin.org/api/v3/domains/`.
- `REPORT_TIMEZONE=+03:00`, `CLICK_STATS_DEFAULT_DAYS=30`.
- `RATE_LIMIT_PUBLIC_SHORTCUT_PER_MIN=20`, `RATE_LIMIT_LOGIN_PER_MIN=15`.
- `CORS_ALLOWED_ORIGIN`.
- `EMAIL_VERIFICATION_REQUIRED`, `MAIL_DRIVER`, `MAIL_FROM_ADDRESS`, `MAIL_SUPPORT_ADDRESS`, `MAIL_FROM_NAME=Омни Ссылки`.
- `SMTP_*`.
- `CRON_SECRET_KEY`.

### Frontend env (authoritative chain from `src/api/shortenerConfig.ts`)

1. `VITE_API_BASE_URL`
2. `VITE_SHORTENER_CORE_API_URL`
3. `VITE_SHORTENER_API_URL`
4. `/api`

`VITE_SHORT_ORIGIN` — публичный origin для `/s/{code}` (fallback: origin из API base или `window.location.origin`).
`VITE_SHORTENER_DEMO_TOKEN` — demo token; `isShortenerApiConfigured()` = token **or** `omni_session=1` cookie.

### Redirect URL builder (exact)

`buildRedirectUrl(shortcut)` → `origin ? \`${origin}/s/${shortcut}\` : \`/s/${shortcut}\``; route `shortRedirect: '/s/:code'`.

### Link status mapping (exact, `src/api/shortener.ts:89`)

- `inactive` / `неактивна` → `'неактивна'`
- `blocked` / `заблокирована` → `'заблокирована'`
- otherwise → `'активна'`

LinkRow status type: `активна | неактивна | заблокирована`.

### Backend endpoints (from `shortcut-php`, authoritative)

- `GET /info` → `{"version":"0.1.0"}` (health).
- `GET /docs` → Swagger UI 5.18.0.
- `GET /docs/openapi.yaml` → spec file.
- Public (confirmed in `/openapi.json`): `POST /public/shortcut/`, `POST /public/check-url/`, `GET /public/qr/{shortcut_code}`, `GET /public/qr/{shortcut_code}/image`.
- Internal (frontend client, not in public spec): `GET/POST /shortcuts`, `GET/PATCH/DELETE /shortcuts/{id}`, `PATCH /shortcuts/{id}/status`, `GET /campaigns`, `POST /campaigns`, `PATCH/DELETE /campaigns/{id}`, `GET /tags`, `GET /stats/shortcuts/{id}`, `GET /stats/campaigns/{id}`, `GET /stats/shortcuts/{id}/export?format=csv|xlsx`.
- OmniNotice scenario 5: `POST /api/v1/links/shorten` (separate documented endpoint, not in frontend client).

### Performance targets (resolved across docs)

- **Fast Track redirect: < 200 ms** (Roadmap F-01.3, Поток 3, Scenario 5; supersedes 500 ms in Vision/JTBD).
- **Premium status recognition: ~50 ms** (Scenario 3, Variant B).
- **Free Ad-Supported pause: 2.5 s** (Target Product Image, Key Scenario; Vision/JTBD say 2–3 s).
- **OmniNotice auto-substitution: < 800 ms** without page reload; **API timeout 1.5 s**; **short ID ≤ 20 chars**.
- **URL validation: 200 ms** (Scenario 1, Key Scenario).

### Known gaps (noted, not invented)

- No test specifications in `/docs`; QA responsibilities described, no test cases.
- No NFRs fixed (SLA, Redis TTL, DDL, rate limits beyond env vars) — deferred to implementation.
- Duplicate files: `Схема_бизнес_архитектуры_продукта.docx` / `...1.docx`; `План_работ_... (2).docx`.
- Open product questions (newsletter integration mechanics, MVP stats depth, link lifecycle on campaign deletion, load expectations) — unresolved, tracked as product gaps.
- Public Swagger exposes only 4 endpoints; internal contract lives in `D:\code\shortcut-php`, not `/docs`.
- 422 validation errors (FastAPI style `{detail:[{loc,msg,type}]}`) are not handled by the frontend `request()` wrapper — will surface wrong message.

---

*End of guide.*
