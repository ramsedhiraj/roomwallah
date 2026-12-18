# RoomWallah

RoomWallah is a full-stack PropTech platform connecting property owners directly with tenants and buyers without brokerage fees. It is built with a modular Spring Boot 3.2 backend, PostgreSQL + Flyway persistence, Redis caching, JWT + Google OAuth 2.0 authentication, and a React + TypeScript + Vite + Tailwind CSS frontend.

---

## 1. Project Architecture

```mermaid
flowchart LR
    U[Browser / React SPA] -->|HTTPS REST API| B[Spring Boot 3.2 API]
    U -->|Google Identity Services| G[Google OAuth / OIDC]
    G -->|ID Token| U
    U -->|ID Token -> /api/v1/auth/google| B
    B -->|Validate ID Token| G2[Google tokeninfo]
    B -->|JPA / Flyway| P[(PostgreSQL)]
    B -->|Rate Limiting & Search Cache| R[(Redis)]
    B -->|Persistent Blobs: media_blobs| P
```

### Key Modules
- **Identity & Auth (`com.roomwallah.identity`, `com.roomwallah.security`, `com.roomwallah.user`)**:
  - Email/password registration and login with BCrypt password hashing.
  - Stateless JWT access tokens (`HS256`) + rotating refresh tokens (`user_sessions`).
  - Google OAuth 2.0 / OpenID Connect ID token verification (`POST /api/v1/auth/google`) with automatic account creation and secure email-based account linking.
  - Password reset and optional email verification (`REQUIRE_EMAIL_VERIFICATION`).
- **Property Management (`com.roomwallah.property`)**:
  - Owners/authenticated users can create, publish immediately (`ACTIVE` by default, no admin approval gate), edit, pause, archive, and soft-delete properties.
  - Strict ownership enforcement on edit, publish, pause, archive, delete, and media operations.
- **Media Storage (`com.roomwallah.media`)**:
  - Multi-image upload with MIME type, extension, file-size, and magic-byte validation.
  - Persistent PostgreSQL blob storage (`media_blobs` table via `V32__persistent_media_blobs.sql`) so uploaded images survive ephemeral container restarts (e.g. Render/Docker) without external paid storage, plus CDN prefix support if configured.
- **Search & Discovery (`com.roomwallah.search`)**:
  - Public PostgreSQL search across title, description, city, locality, price range, property type, listing purpose (`RENT`/`SALE`), bedrooms, furnishing status, amenities, trust score, and cursor pagination.
  - Automatic `search_documents` re-indexing on property create/update/publish/delete and media updates.
- **Frontend (`frontend/`)**:
  - React 18, TypeScript, Vite, Tailwind CSS, Zustand (`roomwallah-auth` persistence), Axios with 20s timeout and refresh-token rotation, React Router v6, and Google Identity Services button.

---

## 2. Environment Variables

Copy `.env.example` to `.env` before running locally or in Docker:

```bash
cp .env.example .env
```

### Backend Environment Variables
| Variable | Default / Example | Purpose |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `dev` / `prod` | Active Spring profile (`prod` enforces `ddl-auto: validate` and production CORS) |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:5432/roomwallah` | PostgreSQL JDBC URL (used in `prod` profile) |
| `SPRING_DATASOURCE_USERNAME` | `roomwallah_user` | PostgreSQL username |
| `SPRING_DATASOURCE_PASSWORD` | `roomwallah_secure_pass` | PostgreSQL password |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | `localhost`, `5432`, `roomwallah` | Used by `application.yml` in `dev` profile |
| `REDIS_HOST`, `REDIS_PORT` | `localhost`, `6379` | Redis host and port (caches/rate limits degrade gracefully if Redis is unavailable) |
| `JWT_SECRET` | *(32+ byte secret)* | HMAC-SHA256 signing secret for JWT access tokens |
| `JWT_EXPIRATION_MS` | `86400000` | JWT expiration setting |
| `GOOGLE_CLIENT_ID` | *(Google OAuth Web Client ID)* | Required to validate Google ID token `aud` claim on `/api/v1/auth/google` |
| `ALLOW_MOCK_GOOGLE` | `false` | Must remain `false` in production (enabled only in `test` profile) |
| `REQUIRE_EMAIL_VERIFICATION` | `false` | When `false`, newly registered users can log in immediately; set `true` when SMTP is configured |
| `DEFAULT_LISTING_LIMIT` | `100` | Max active listings per user |
| `CORS_ALLOWED_ORIGINS` | `https://www.roomwallah.co.in,https://roomwallah.co.in` | Comma-separated allowed browser origins |
| `FRONTEND_URL` | `https://www.roomwallah.co.in` | Base URL used in verification/reset emails |
| `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `SPRING_MAIL_USERNAME`, `SPRING_MAIL_PASSWORD` | *(Optional)* | SMTP credentials for transactional emails |

### Frontend Environment Variables (Vercel / Vite Build-Time)
| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_URL` | `https://roomwallah-84hk.onrender.com/api/v1` | Backend API base URL (baked at build time by Vite) |
| `VITE_GOOGLE_CLIENT_ID` | `<client-id>.apps.googleusercontent.com` | Google OAuth 2.0 Web Client ID for Google Identity Services |

> Never commit `.env` files or client secrets. `VITE_GOOGLE_CLIENT_ID` is a public OAuth Client ID; no OAuth Client Secret is ever placed in the frontend.

---

## 3. Google OAuth 2.0 / OpenID Connect Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) -> **APIs & Services** -> **Credentials**.
2. Create (or select) an **OAuth 2.0 Client ID** of type **Web application**.
3. Under **Authorized JavaScript origins**, add:
   - `https://www.roomwallah.co.in`
   - `https://roomwallah.co.in`
   - `http://localhost:5173` (for local development)
4. Under **Authorized redirect URIs**, add (if using redirect mode):
   - `https://www.roomwallah.co.in`
   - `https://roomwallah.co.in`
   - `http://localhost:5173`
5. Copy the **Client ID** (e.g. `123456789-abc.apps.googleusercontent.com`) and set:
   - `VITE_GOOGLE_CLIENT_ID` in Vercel (frontend) and `.env`
   - `GOOGLE_CLIENT_ID` in Render (backend) and `.env`
6. Redeploy both Vercel (so Vite bakes `VITE_GOOGLE_CLIENT_ID`) and Render (so the backend validates the token `aud` claim against `GOOGLE_CLIENT_ID`).

---

## 4. Database & Migrations

- **Database**: PostgreSQL 15+ (`roomwallah` for dev/prod, `roomwallah_test` for integration tests).
- **Migrations**: Managed automatically on startup by Flyway (`backend/src/main/resources/db/migration/V1__...` through `V32__persistent_media_blobs.sql`).
- `V32__persistent_media_blobs.sql` creates the `media_blobs` table so property images and user avatars persist inside PostgreSQL across container restarts.

---

## 5. Local Setup

### Option A: Docker Compose
```bash
cp .env.example .env
docker-compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8080/api/v1`
- Actuator Health: `http://localhost:8080/actuator/health`

### Option B: Run Backend & Frontend Locally
1. Start PostgreSQL and Redis:
   ```bash
   docker-compose up -d db redis
   ```
2. Run the Spring Boot backend:
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```
3. Run the React frontend:
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

---

## 6. Key REST APIs

### Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Register with `fullName`, `email`, `password`, optional `phone`, and `role` (`TENANT` | `OWNER`). Returns profile and tokens when auto-verified.
- `POST /api/v1/auth/login` — Authenticate with `identity` (email or phone) and `password`. Returns `accessToken` + `refreshToken`.
- `POST /api/v1/auth/google` — Verify Google OIDC `idToken`, auto-provision or link account by verified email, and return RoomWallah JWT + refresh token.
- `POST /api/v1/auth/refresh` — Rotate refresh token and issue a new access token.
- `POST /api/v1/auth/logout` — Revoke session refresh token.
- `GET /api/v1/auth/me` — Get current authenticated user profile.

### Properties & Media (`/api/v1/properties`, `/api/v1/media`)
- `GET /api/v1/properties` — List active public properties.
- `GET /api/v1/properties/{id}` — Get property details (public).
- `GET /api/v1/properties/me` — Get authenticated user's properties.
- `POST /api/v1/properties` — Create and immediately publish (`ACTIVE`) a property (or pass `publishImmediately: false` for `DRAFT`).
- `PUT /api/v1/properties/{id}` — Update own property (ownership enforced).
- `POST /api/v1/properties/{id}/publish` — Publish a draft/paused property (owner or admin).
- `DELETE /api/v1/properties/{id}` — Soft-delete own property and remove from search index.
- `POST /api/v1/media/properties/{propertyId}` — Upload image/video/floor plan (`multipart/form-data`: `file`, `mediaType`).
- `GET /api/v1/media/properties/{propertyId}` — List active media for a property.
- `GET /api/v1/media/properties/{propertyId}/thumbnail` — Serve property cover/first image.
- `GET /api/v1/media/files/**` — Serve stored media binary.

### Search (`/api/v1/search`)
- `GET /api/v1/search` — Filter by `q`, `city`, `locality`, `propertyType`, `listingPurpose`, `minPrice`, `maxPrice`, `bedrooms`, `bathrooms`, `furnishingStatus`, `amenities`, `petFriendly`, `ownerVerified`, `minTrustScore`, `sortBy`, `sortDir`, `cursor`, `size`.
- `GET /api/v1/search/autocomplete` — Autocomplete suggestions.
- `GET /api/v1/search/trending` — Trending queries by city.

---

## 7. Production Deployment (Vercel + Render)

1. **Frontend (Vercel)**:
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - `frontend/vercel.json` handles SPA client-side route rewrites (`/(.*) -> /index.html`).
   - Required env vars: `VITE_API_URL=https://roomwallah-84hk.onrender.com/api/v1`, `VITE_GOOGLE_CLIENT_ID=<your-google-client-id>`.
2. **Backend (Render Docker Web Service)**:
   - Dockerfile: `backend/Dockerfile`
   - Required env vars: `SPRING_PROFILES_ACTIVE=prod`, `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS=https://www.roomwallah.co.in,https://roomwallah.co.in`, `FRONTEND_URL=https://www.roomwallah.co.in`, `GOOGLE_CLIENT_ID=<your-google-client-id>`, `REQUIRE_EMAIL_VERIFICATION=false`.
   - Note on Render free tier: Render spins down idle free instances (`hibernate-pending-wake` / HTTP `503` for 30–60s on cold start). Keep-alive health checks or a paid always-on instance prevents cold-start delays.

---

## 8. Testing

### Backend Unit & Integration Tests
```bash
cd backend
./mvnw test
```
*(Requires PostgreSQL running with `roomwallah_test` database for `@SpringBootTest` integration specs.)*

### Frontend Lint & Production Build
```bash
cd frontend
npm ci
npm run lint
npm run build
```

### Playwright End-to-End Tests
```bash
cd playwright
npm ci
npx playwright test
```
