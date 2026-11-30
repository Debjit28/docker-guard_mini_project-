# DockerGuard

DockerGuard is a beginner-friendly, full-stack **Dockerfile security scanner and image vulnerability dashboard**. In local development you upload a Dockerfile, confirm authorization, and DockerGuard analyzes it, builds it locally, scans the image with Trivy, and saves a real report automatically.

> **Important:** Docker builds and Trivy are never executed on Vercel. Vercel hosts the dashboard, scan history, reports and the authenticated upload API. The dashboard is protected with **Better Auth** when a database is connected.

---

## 1. Project overview

DockerGuard gives a small security team one place to:

- Upload a Dockerfile and run the complete local analysis from the website.
- Separate static **configuration findings** from real **image vulnerabilities**.
- See how many images and vulnerabilities have been scanned.
- Review critical, high, medium and low findings and a distribution chart.
- Open a scan-specific report with search, severity filtering, expanded vulnerability details and deterministic recommendations.
- Sign up/sign in with Better Auth when PostgreSQL is configured.
- Explore the UI immediately using **clearly labelled demo data**, even before a real scan exists.

Sample results are never stored in the database and are always shown with a **DEMO** badge and a warning banner.

---

## 2. Problem statement

Docker builds need a local Docker daemon, and Trivy needs access to the local image cache. Serverless platforms such as Vercel do not provide that environment. Running either from a serverless function would be slow, fragile and insecure.

DockerGuard solves this by separating responsibilities:

- **Local-only Next.js route:** validates the uploaded Dockerfile, builds it in a temporary directory, then invokes the existing Python/Trivy pipeline.
- **Python script:** runs Trivy safely, parses real JSON and uploads through the protected API.
- **Next.js API:** authenticates dashboard requests with Better Auth, and authenticates CLI uploads with a bearer token.
- **Dashboard:** reads saved reports from PostgreSQL with Prisma.

---

## 3. Objectives

1. Provide a professional dark-themed security dashboard.
2. Let a normal user go from Dockerfile upload to security report without a terminal.
3. Keep the deployed architecture on Vercel without a Docker daemon or Trivy.
4. Store real scan reports in ordinary PostgreSQL with Prisma.
5. Protect dashboard reads with Better Auth sessions and uploads with a bearer token.
6. Never allow unauthenticated or unvalidated uploads.
7. Never present sample data as a real scan or configuration findings as CVEs.
8. Only build Dockerfiles the user is explicitly authorized to assess.

---

## 4. Architecture

```text
LOCAL MODE (localhost Next.js development)
  Browser -> /scanner -> upload Dockerfile + confirm authorization
          -> POST /api/local-scan (session + local-only check, NDJSON stream)
          -> static Dockerfile analysis -> temporary build directory
          -> docker build with argv array, shell: false, generated image name
          -> execFile(scanner/scan_image.py, argv array, shell: false, timeout)
          -> Trivy JSON -> parsed findings
          -> POST /api/scans with Authorization: Bearer <server token>
          -> PostgreSQL -> dashboard, history and report pages

DEPLOYED MODE (Vercel)
  Vercel hosts: /api/auth/*, /api/scans, dashboard, history and reports
  Authorized local machine: Python + Trivy -> HTTPS POST /api/scans
  Vercel never runs Docker, Docker builds, Trivy or local processes.
```

### Safety rules used in this project

- Static Dockerfile analysis only reads text; it never executes Dockerfile instructions.
- Docker and Python are invoked with `execFile` argv arrays and `shell: false`; no command is assembled from uploaded content or filenames.
- `/api/local-scan` requires a Better Auth session, a loopback host, `NODE_ENV=development`, no Vercel environment and an explicit authorization confirmation.
- Uploads are limited to 320 KB total, Dockerfiles to 256 KB and 500 lines; filenames must match a strict Dockerfile pattern.
- Builds use a fresh temporary directory containing only the uploaded file, a generated image name, a 10-minute timeout and best-effort image/file cleanup.
- Raw Docker and Trivy output is bounded and not exposed verbatim to the browser; ENV/ARG values are not included in findings.
- Trivy and the HTTP upload use timeouts; the CLI upload token is compared with `crypto.timingSafeEqual` and is never passed through the browser.
- Dashboard sessions are validated server-side with Better Auth on every protected page and API read.
- Upload counts are recomputed by the server; client-supplied counts are ignored.
- The upload API limits bodies to 2 MB and at most 1,000 findings.

---

## 5. Technologies used

| Area | Technology |
| --- | --- |
| Frontend | Next.js 15 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 3 |
| Charts | Recharts |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Authentication | Better Auth with the Prisma adapter |
| Scanner | Local Docker build + Trivy, invoked from a local Python 3 script |
| Validation | Zod |
| Hosting | Vercel |
| Icons | lucide-react |

---

## 6. Project structure and where each file goes

```text
dockerguard/
├─ app/
│  ├─ layout.tsx                 Root layout, sidebar and auth controls
│  ├─ globals.css                Tailwind directives and shared styles
│  ├─ page.tsx                   "/" dashboard
│  ├─ login/page.tsx             "/login" sign-up/sign-in page
│  ├─ loading.tsx                Route loading indicator
│  ├─ error.tsx                  Route error UI
│  ├─ not-found.tsx              Missing report UI
│  ├─ api/auth/[...all]/route.ts Better Auth request handler
│  ├─ api/scans/route.ts         GET history / POST upload endpoint
│  ├─ api/local-scan/route.ts    Local-only Dockerfile build/scan pipeline
│  ├─ scanner/page.tsx           "/scanner" page
│  ├─ history/page.tsx           "/history" page
│  └─ scans/[id]/page.tsx        "/scans/[id]" detailed report
├─ components/
│  ├─ auth-form.tsx              Better Auth sign-up/sign-in form
│  ├─ auth-controls.tsx          Sign-in/sign-out controls
│  ├─ sidebar.tsx                Responsive navigation
│  ├─ page-header.tsx            Shared page heading
│  ├─ banners.tsx                Demo and info banners
│  ├─ stat-card.tsx              Summary card
│  ├─ severity-chart.tsx         Recharts pie chart (client component)
│  ├─ severity-badge.tsx         Coloured severity badge
│  ├─ scan-table.tsx             Reusable scan table
│  ├─ history-browser.tsx        Searchable history table
│  ├─ vulnerability-browser.tsx  Scan-only vulnerability search/filter/details
│  └─ scanner-workbench.tsx      Local scan form / deployed-mode notice
├─ lib/
│  ├─ auth.ts                    Better Auth server instance
│  ├─ auth-client.ts             Better Auth React client
│  ├─ session.ts                 Server-side session helpers
│  ├─ types.ts                   Shared TypeScript types
│  ├─ demo-data.ts               Clearly labelled sample reports
│  ├─ db.ts                      Prisma client singleton and config checks
│  ├─ dockerfile-analysis.ts     Deterministic static Dockerfile findings
│  ├─ scans.ts                   Database reads and demo fallback
│  └─ format.ts                  Date, number and severity formatting
├─ prisma/
│  ├─ schema.prisma              Auth, Scan and Vulnerability models
│  └─ migrations/                Generated SQL migrations
├─ scanner/
│  ├─ scan_image.py              Local Trivy scanner and uploader
│  └─ example-trivy.json         Sample JSON for parser testing only
├─ .env.example                  Copy this to .env
├─ .gitignore                    Keeps secrets and build output out of git
├─ scripts/prisma.mjs            Prisma CLI wrapper for NixOS/Vercel
├─ shell.nix                     NixOS Prisma engine paths
├─ package.json                  Scripts and dependencies
├─ next.config.mjs               Next.js configuration
├─ postcss.config.mjs            PostCSS configuration
├─ tailwind.config.ts            Tailwind theme
├─ tsconfig.json                 TypeScript configuration
└─ README.md                     This guide
```

---

## 6.1 Local one-command deployment (Docker Compose, recommended)

This is the intended way to use the **complete** DockerGuard workflow locally. The host only needs Docker Engine/Desktop and Docker Compose; Node.js, npm, Python, Trivy, PostgreSQL and the Prisma CLI are installed inside the images.

### Quick start

1. Clone the repository and enter the project folder.
2. Copy the template: `cp .env.example .env` (PowerShell: `Copy-Item .env.example .env`).
3. Replace **all four** placeholder secrets in `.env`:
   - `BETTER_AUTH_SECRET` — `openssl rand -base64 32`
   - `SCANNER_API_TOKEN` — `openssl rand -hex 32`
   - `SCANNER_SERVICE_TOKEN` — `openssl rand -hex 32` (different from the previous value)
   - `POSTGRES_PASSWORD` — `openssl rand -hex 24` (avoid `@`, `/` and `:` characters)
4. Start the stack:

   ```bash
   docker compose up --build
   ```

5. Open <http://localhost:3000>, create an account. The host port is bound to `127.0.0.1` only.
6. Open **Scanner**, select a `Dockerfile` or `*.dockerfile`, tick the authorization checkbox, and click **Analyze & Scan**. The existing stage flow, report page, dashboard and history work unchanged.

Stop with `docker compose down`. Data is **preserved** in named volumes. `docker compose down -v` deletes the PostgreSQL data and Trivy cache and is intentionally destructive.

### Architecture chosen

```text
Browser (host loopback only)
   |
   v
web        Next.js dev server + Prisma; NO Docker socket, NO Trivy
   |  authenticated Dockerfile + internal service token
   +----> postgres   internal network, named volume, healthcheck
   |
   +----> local-scanner   Python + pinned Trivy + Docker CLI
                            |  sole /var/run/docker.sock mount
                            +-- builds the uploaded Dockerfile (10 min limit)
                            +-- runs existing scanner/scan_image.py
                            +-- uploads via bearer-protected POST /api/scans
```

All three services share an internal bridge network. PostgreSQL and `local-scanner` publish **no host ports**. The application reaches PostgreSQL at `postgres:5432`, and the scanner uploads to `http://web:3000/api/scans`.

Why `next dev` inside the container: the existing local-scan guard requires `NODE_ENV=development`, and a production Next build inlines `NODE_ENV="production"`, which permanently returns 404 from `/api/local-scan`. The Compose web service is therefore a **local-only development server** and must never be exposed beyond the host loopback. Render/Vercel keep their existing production build and deployed-mode guards.

### Docker socket security implications

`local-scanner` mounts `/var/run/docker.sock`. **Docker socket access is equivalent to root access on the host**: any process that can talk to the daemon can start privileged containers, mount host paths and read all images. This is unavoidable if we want the existing `docker build` step to build images with the host daemon without Docker-in-Docker. Mitigations in this stack:

- Only `local-scanner` receives the socket. `web` and `postgres` do not, and none of their APIs accept a socket path, image name to build, or arbitrary command from the browser.
- The scanner service is not published to the host or LAN and requires a separate server-side `SCANNER_SERVICE_TOKEN`; the token is never sent to the browser or baked into an image.
- The web service still requires a Better Auth session and the explicit authorization checkbox before forwarding anything. Both services re-validate the filename/content, size, line count and `FROM` requirement.
- The Dockerfile is the **only** build context, written to a fresh temporary directory with mode `0600`; all subprocess calls use argv arrays with `shell=False`, generated image names, 10-minute timeouts and best-effort temp/image cleanup.
- `SCANNER_API_TOKEN` is used only server-to-server for the existing `/api/scans` upload. The scanner's plain-HTTP allowance is restricted to the internal Compose hostname `web`; hosted deployments must keep HTTPS.
- Production/Render has no Compose stack, no scanner service, no Docker socket and no `DOCKERGUARD_*` scanner variables. `DOCKERGUARD_SCANNER_URL` is what enables the delegation path; without it the original host-development path remains, and production builds still return 404 from the local-scan route.
- **Only build Dockerfiles you own or are authorized to assess.** `RUN` instructions execute during the build with the host daemon's privileges. For additional isolation, run the host Docker daemon in rootless mode; this does not remove the need for authorization.
- A read-only socket bind is not a security boundary (the Docker API is still fully usable). Read/write access is used only for the two technically necessary operations: building an image and removing that generated image. Capabilities are dropped and `no-new-privileges` is enabled, but the socket remains highly privileged by design.

### Persistence and Trivy cache

- `postgres_data` is a named volume mounted at `/var/lib/postgresql/data`; accounts, sessions and real scans survive restarts and `docker compose down`.
- On startup, `web` waits for the PostgreSQL healthcheck and runs `prisma migrate deploy` (pending migrations only — never `migrate reset` or `db push`). A fresh Compose volume applies all four migrations in the correct order.
- `trivy_cache` is a named volume mounted at `TRIVY_CACHE_DIR=/var/lib/dockerguard/trivy`. The first authorized scan downloads the pinned Trivy vulnerability database into that volume; later restarts reuse it and do not start from scratch.
- Trivy is pinned to `TRIVY_VERSION` (default `0.76.2`), downloaded from the official release and verified against its published SHA-256 checksum during the image build. The Docker CLI is also pinned (`27.5.1-cli`).

### Resource limits

| Service | CPUs | Memory | Reason |
| --- | --- | --- | --- |
| `web` | 1.0 | 1G | Next.js dev compilation and Prisma need headroom for first-page builds. |
| `postgres` | 1.0 | 512M | Enough for this project's scan/history volume and indexes. |
| `local-scanner` | 2.0 | 2G | Trivy DB parsing and JSON output can be memory-heavy; image builds run in the host daemon, not this container. |

These are `deploy.resources.limits` values honoured by Docker Compose and can be inspected with `docker stats`. PID limits and short-lived file logging are also set to contain accidental runaway processes/log growth. They limit resource exhaustion, **not** the privilege granted by the Docker socket.

### Local-only versus production

- **Local Compose:** full UI, Better Auth, PostgreSQL, Dockerfile build, real Trivy scans, history and reports.
- **Render/Vercel:** authentication, dashboard, PostgreSQL, history, reports and authenticated report ingestion only. No Docker socket, no arbitrary Dockerfile builds, no Trivy process, no `SCANNER_SERVICE_TOKEN` and no scanner page controls.

---

## 7. Local installation (Windows PowerShell)

### 7.1 Prerequisites

For the recommended Compose workflow (section 6.1) you only need **Docker and Docker Compose**. The manual host-development instructions below are kept for compatibility and require:

- Node.js 20.9 or newer: <https://nodejs.org/>
- Python 3.10 or newer: <https://www.python.org/downloads/>
- PostgreSQL 14 or newer: <https://www.postgresql.org/download/windows/>
- Docker Engine/Desktop with a running local daemon: <https://docs.docker.com/get-docker/>
- Trivy: check the available package name first, then install it.

```powershell
python --version
node --version
npm --version
docker --version
winget search trivy
winget install --id AquaSecurity.Trivy -e
trivy --version
```

If `winget` does not find Trivy, use the official installation instructions at <https://trivy.dev/latest/getting-started/installation/>. Docker and Trivy are needed only for the local one-click workflow; deployed mode remains read-only for scanning.

### 7.2 Install the app

Open PowerShell in the project folder and run these commands one at a time:

```powershell
cd "C:\path\to\dockerguard"
npm install
Copy-Item .env.example .env
notepad .env
```

Fill in `.env` (see the next section), save it, then continue:

```powershell
npm run db:generate
npm run typecheck
npm run lint
npm run dev
```

Open these URLs in your browser:

- <http://localhost:3000/login>
- <http://localhost:3000/>
- <http://localhost:3000/scanner>
- <http://localhost:3000/history>

At this point, if `DATABASE_URL` is still the placeholder, the dashboard shows a warning banner: **Demo data — not a real scan**, and login is optional.

The root `.env` file is shared by Next.js, Prisma, Better Auth and the Python scanner. It is ignored by Git; `.env.example` is the safe template that should remain tracked.

### 7.3 Environment variables

| Variable | Used by | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Prisma Client, Better Auth, dashboard | Pooled PostgreSQL connection string (Neon `-pooler` host in production) |
| `DIRECT_URL` | Prisma CLI | Direct, unpooled PostgreSQL connection used by `prisma migrate` |
| `BETTER_AUTH_SECRET` | Better Auth | Secret used to sign/encrypt session data; at least 32 characters |
| `BETTER_AUTH_URL` | Better Auth | Public base URL of the app |
| `SCANNER_API_TOKEN` | API and Python script | Secret bearer token for `POST /api/scans`; server-side only |
| `NEXT_PUBLIC_APP_URL` | Browser auth client and scanner page | Public app URL; safe to expose |
| `DOCKERGUARD_API_URL` | Python script (local only) | Deployed origin; `/api/scans` is appended automatically |
| `DOCKERGUARD_ALLOWED_PREFIXES` | Python CLI (optional) | Comma-separated images authorized for manual CLI scans; the website uses the authorization checkbox instead |
| `TRIVY_BINARY` | Local scan route (optional) | Full path to Trivy when it is not on `PATH` |
| `PYTHON_BIN` | Local scan route (optional) | Python executable; defaults to `python3` |

`SCAN_UPLOAD_TOKEN` is still accepted as a legacy alias for `SCANNER_API_TOKEN`, but new setups should use `SCANNER_API_TOKEN`. Never prefix a token with `NEXT_PUBLIC_`: anything with that prefix is embedded in the browser bundle. Never commit `.env`; it is already listed in `.gitignore`.

Generate a strong auth secret and upload token in PowerShell:

```powershell
$bytes = [byte[]](1..32 | ForEach-Object { Get-Random -Max 256 })
[Convert]::ToBase64String($bytes)

$token = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
$token
```

Paste the base64 value into `BETTER_AUTH_SECRET` and the GUID value into `SCANNER_API_TOKEN`. On NixOS you can use `openssl rand -base64 32` and `openssl rand -hex 32` instead.

> On NixOS, `npm run ...` commands that invoke Prisma automatically use the engines from `shell.nix`. You can also open the shell explicitly with `nix-shell`.

---

## 8. PostgreSQL database setup

### 8.1 Create the database

After installing PostgreSQL, create a database named `dockerguard`. Use the password you chose during installation.

```powershell
$env:PGPASSWORD="your-postgres-password"
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE dockerguard;"
```

Then set `.env`:

```env
DATABASE_URL="postgresql://postgres:your-postgres-password@localhost:5432/dockerguard?schema=public"
```

### 8.2 Apply migrations

The repository contains four migrations:

1. `init` — `Scan` and `Vulnerability` tables
2. `add_better_auth` — `user`, `session`, `account` and `verification` tables
3. `add_dockerfile_report_fields` — optional `projectName` and `configFindings` columns on `Scan`
4. `add_scan_owner` — nullable `userId` and ownership index for per-user isolation

Apply them with:

```powershell
npm run db:deploy
npm run db:generate
```

`prisma migrate deploy` reads `DIRECT_URL` from the schema's `directUrl`; keep both URLs pointed at the same database. Optional: inspect the tables with Prisma Studio.

```powershell
npm run db:studio
```

### 8.3 Create the first account

Restart the app, open <http://localhost:3000/login>, choose **Create your account**, and sign up. The dashboard, scanner and history pages now require a valid Better Auth session.

If you ever change `lib/auth.ts` or add Better Auth plugins, regenerate the auth models:

```powershell
npx auth@latest generate --yes
npx prisma migrate dev --name update_auth
npm run db:generate
```

### 8.4 What the schema stores

`Scan` stores:

- image name and optional Dockerfile/project name
- static configuration findings as JSON for Dockerfile-originated reports
- scan timestamp
- scan duration and tool version
- total vulnerabilities
- critical, high, medium and low counts
- source (`scan`; demo rows are never stored)

`Vulnerability` stores:

- vulnerability ID
- package name
- installed version
- fixed version
- severity
- title, description and reference URL

Better Auth stores users, sessions, OAuth accounts and verification tokens in its own four tables.

### 8.5 Neon hosted PostgreSQL setup (production database)

Create a Neon project and copy **two** connection strings from the Neon Console → **Connect**:

```env
# Pooled host (contains -pooler): used by the running app and Prisma Client.
DATABASE_URL="postgresql://USER:PASSWORD@HOST-POOLER.REGION.aws.neon.tech/DATABASE?sslmode=require"

# Direct host (no -pooler): used only by Prisma Migrate.
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/DATABASE?sslmode=require"
```

Prisma Migrate needs a direct connection because Neon's pooler runs in transaction mode and cannot hold the migration advisory lock. The app uses the pooled URL to avoid exhausting Neon connections from Vercel functions.

Apply the migrations and validate the schema:

```powershell
npm run db:validate
npm run db:deploy
npm run db:generate
```

For local development against Neon, it is recommended to use a separate Neon **branch** rather than the production branch. Do not commit either real connection string. A local PostgreSQL instance uses the same two variables (both can point at the local server).

---

## 9. Normal workflow: upload a Dockerfile

### 9.1 Complete one-click local scan

This is the normal user experience. No terminal, copied command, manual Python invocation or JSON upload is required.

1. Start the app locally with `npm run dev`, sign in and open `/scanner`.
2. Drag and drop a file named `Dockerfile` or ending in `.dockerfile`, or click to choose one.
3. Tick the confirmation that you own or are authorized to assess the Dockerfile/project.
4. Click **Analyze & Scan**.
5. Watch real stages: validated → configuration analyzed → building image → scanning with Trivy → generating report.
6. Open the generated report from the success card, by clicking a row in `/history`, or from the dashboard.

The UI shows elapsed time but no fake percentage progress. Every report is isolated to a single scan ID and contains:

- **Scan Report** identity: project/image, scanned timestamp, status, Trivy version, source (`Real scan` or `DEMO`) and report ID;
- **Summary** with that scan's total plus critical, high, medium and low counts;
- **Vulnerability distribution** for that scan only, with zero-valued severities still shown in the legend;
- **Dockerfile configuration findings** only when the scan has them, clearly labelled as static findings and not CVEs;
- **Image vulnerabilities** parsed from actual Trivy JSON, with client-side search, severity filters and progressive display in batches of 50;
- expandable vulnerability details from persisted data: CVE ID, severity, package, installed/fixed versions, title, description and advisory URL;
- **Recommendations** derived only from that scan's persisted findings and configuration findings.

Static findings cover missing `USER`, explicit `USER root`, `latest`/unpinned base images, sensitive `ENV`/`ARG` key names without their values, `ADD` versus `COPY`, `chmod 777`, package installation without cache cleanup, remote scripts piped into a shell, and informational `HEALTHCHECK` guidance.

### 9.2 Local mode vs deployed mode

**Local mode** is active only when `NODE_ENV=development`, Vercel is not detected and the request comes from `localhost`, `127.0.0.1` or `::1`. The `/scanner` page then shows the upload form, and `POST /api/local-scan`:

1. requires a Better Auth session and explicit authorization confirmation;
2. validates filename, size, line count and the presence of `FROM`;
3. analyzes the Dockerfile statically without executing its instructions;
4. builds it with `docker build` in a fresh temporary directory using argv arrays, `shell: false`, a generated image name and a 10-minute timeout;
5. invokes `scanner/scan_image.py` with `execFile` and argv arrays to run Trivy and parse real JSON;
6. uploads through the existing protected `POST /api/scans` endpoint;
7. attaches configuration findings to the saved Prisma report and streams stage events back to the browser;
8. removes the temporary files and generated image where possible.

**Deployed mode** is used on Vercel. There is no upload/scan button. Vercel hosts authentication, dashboard, history, reports and the upload API, but never runs Docker builds, Trivy or local processes. Use a local instance for one-click scanning, or the optional Python scanner below to upload reports to a deployed instance.

### 9.3 Optional Python scanner

The script remains available for advanced use and for uploading authorized scans to a deployed DockerGuard instance. It is not part of the normal local website workflow.

Manual CLI scan against the local app:

```powershell
python .\scanner\scan_image.py --image 'nginx:latest' --allow 'nginx:latest' --api-url 'http://localhost:3000/api/scans'
```

Save raw Trivy JSON from a real scan:

```powershell
python .\scanner\scan_image.py --image 'alpine:3.19.1' --allow 'alpine' --save-json '.\trivy-report.json'
```

Test the parser without Trivy or uploading:

```powershell
python .\scanner\scan_image.py --image 'alpine:3.19.1' --allow 'alpine' --from-json '.\scanner\example-trivy.json' --dry-run
```

`scanner/example-trivy.json` is sample data for parser testing only. Do **not** remove `--dry-run` for that file: uploading it would store test data as if it were a real scan.

Useful script options:

```text
--image           Docker image to assess (required)
--allow           Authorized image/prefix; repeatable
--api-url         DockerGuard upload endpoint
--token           Upload token (prefer SCANNER_API_TOKEN in .env)
--timeout         Trivy timeout in seconds, default 300
--trivy-binary    Full path to Trivy if it is not on PATH
--save-json       Copy raw Trivy JSON to a file
--from-json       Parse an existing Trivy JSON file
--dry-run         Parse and summarize, but do not upload
--env-file        Use a different .env file
```

Only assess images you own or are otherwise authorized to assess.

---

## 10. API contract

### `GET /api/scans`

Requires either:

- a valid Better Auth session cookie, or
- a valid `Authorization: Bearer <SCANNER_API_TOKEN>` header.

When no database is configured, this endpoint returns demo data without authentication.

Returns the current mode (`database` or `demo`), counts and the latest 50 reports. Used by dashboard, history and the scanner page.

### `POST /api/scans`

Requires:

```text
Authorization: Bearer <SCANNER_API_TOKEN>
Content-Type: application/json
```

A browser session is intentionally not accepted here; the CLI uses the shared upload token.

Body:

```json
{
  "imageName": "nginx:latest",
  "scannedAt": "2026-11-29T10:00:00+00:00",
  "durationSeconds": 42.8,
  "toolVersion": "Version: 0.58.1",
  "vulnerabilities": [
    {
      "id": "CVE-1234-5678",
      "vulnerabilityId": "CVE-1234-5678",
      "packageName": "openssl",
      "installedVersion": "3.0.11",
      "fixedVersion": "3.0.13",
      "severity": "HIGH",
      "title": "Example title",
      "description": "Example description",
      "primaryUrl": "https://nvd.nist.gov/vuln/detail/CVE-1234-5678"
    }
  ]
}
```

Responses:

- `201`: saved; returns `id`, `imageName`, `totalVulnerabilities` and `reportUrl`.
- `400`: invalid JSON or validation failure.
- `401`: missing/invalid session for GET, or missing/invalid bearer token for POST.
- `413`: request body too large.
- `503`: server token or database not configured.
- `500`: database write failed.

The server ignores any client-supplied severity counts and recomputes them from the validated findings. `imageName`, vulnerability fields and payload size (2 MB / 1,000 findings maximum) are validated before any database write. Duplicate findings are collapsed using the same key as the database unique constraint. `source` is always set to `scan`; demo data is never accepted through this endpoint.

### `POST /api/local-scan`

Local development only. Requires a Better Auth session cookie and a loopback host. The request is `multipart/form-data`:

```text
dockerfile:     file named Dockerfile or *.dockerfile (max 256 KB, max 500 lines)
authorization:  "on" or "true"
projectName:    optional display name
```

Successful validation returns `200 application/x-ndjson`, one JSON event per line:

```text
{"stage":"validated","message":"Dockerfile validated."}
{"stage":"analyzed","message":"Configuration analyzed.","configFindings":[...]}
{"stage":"building","message":"Building container image..."}
{"stage":"built","message":"Container image built."}
{"stage":"scanning","message":"Scanning image with Trivy..."}
{"stage":"scanned","message":"Trivy scan completed."}
{"stage":"generating","message":"Generating security report..."}
{"stage":"complete","message":"Security report generated.","result":{...}}
```

Errors after streaming starts are sent as `{"stage":"error","error":"..."}`. The HTTP status remains `200` because the response is a stream; a `200` does not mean the pipeline succeeded. The browser displays the controlled `error` event, while raw Docker/Trivy output stays server-side. Build failures include one redacted diagnostic line (for example an `E: Failed to fetch ... 404 Not Found` package error), never unrestricted build logs or `[IP: ...]` addresses. Pre-stream JSON errors are:

- `400`: missing/invalid file, invalid filename, invalid Dockerfile content.
- `401`: no Better Auth session.
- `403`: authorization confirmation missing.
- `404`: production/Vercel or non-loopback request; the route refuses to start Docker or Trivy.
- `413`: upload too large.

The route never accepts a token from the browser. It passes the current local origin to the Python script, which reads `SCANNER_API_TOKEN` (or the legacy alias) from the server environment and uses the unchanged upload API.

### 10.1 Security and API testing with PowerShell

Load `.env` values into the current PowerShell session without printing them:

```powershell
Get-Content .env | ForEach-Object {
  if ($_ -match '^\s*([A-Za-z0-9_]+)=(.*)$') {
    [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim('"'))
  }
}
```

Expected result codes (do not claim these passed unless you actually ran them):

```powershell
# Missing authentication on read -> expect 401
curl.exe -i "$env:NEXT_PUBLIC_APP_URL/api/scans"

# Incorrect authentication on read -> expect 401
curl.exe -i -H "Authorization: Bearer wrong-token" "$env:NEXT_PUBLIC_APP_URL/api/scans"

# Valid authentication on read -> expect 200
curl.exe -i -H "Authorization: Bearer $env:SCANNER_API_TOKEN" "$env:NEXT_PUBLIC_APP_URL/api/scans"

# Missing authentication on upload -> expect 401
curl.exe -i -X POST "$env:NEXT_PUBLIC_APP_URL/api/scans" -H "Content-Type: application/json" -d '{}'

# Invalid input with a valid token -> expect 400
curl.exe -i -X POST "$env:NEXT_PUBLIC_APP_URL/api/scans" `
  -H "Authorization: Bearer $env:SCANNER_API_TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"imageName":"bad image","scannedAt":"2026-11-29T10:00:00Z","durationSeconds":1,"toolVersion":"test","vulnerabilities":[]}'
```

The invalid-input request above is an API test only. It is not scan evidence and must never be labelled as a real scan.

Verify database persistence after a real authorized scan:

```powershell
npx prisma studio
psql "$env:DATABASE_URL" -c "SELECT \"imageName\", \"totalVulnerabilities\" FROM \"Scan\" ORDER BY \"scannedAt\" DESC LIMIT 5;"
```

Open the uploaded report URL in a signed-in browser and compare the page with the database row. If a check fails, record the error and the fix in your project log before repeating it.

---

## 11. Demo mode

If `DATABASE_URL` is missing or a database read fails, the dashboard automatically falls back to `lib/demo-data.ts`.

Demo mode rules:

- A yellow banner says **Demo data — not a real scan**.
- Every demo row has a **DEMO** badge.
- Demo detail pages show a warning banner.
- Demo reports use IDs beginning with `demo-`.
- Demo data is never written to PostgreSQL.
- Login is optional in demo mode because no user database is available.
- If the database works but has no uploads, the dashboard is empty with an informational message instead of showing fake results.

---

## 12. Production deployment: Neon + Vercel

### 12.1 Security architecture

- **Next.js App Router on Vercel.** Server routes that use Prisma/Better Auth declare `runtime = "nodejs"`.
- **Neon PostgreSQL.** The app uses the pooled URL; Prisma Migrate uses the direct URL. Both require TLS.
- **Prisma without a Rust query engine.** `engineType = "client"` plus `@prisma/adapter-pg` removes platform-specific engine binaries, so the same generated client works on NixOS and Vercel. `scripts/prisma.mjs` supplies the NixOS engine paths for Prisma CLI commands when needed; on Vercel it calls Prisma directly.
- **Docker and Trivy run only on your own machine.** The local pipeline route refuses to run outside development/loopback. Deployed mode only displays or accepts already-parsed, validated reports through the authenticated upload API; it never exposes a start-scan control.
- **Upload authentication.** `POST /api/scans` requires `Authorization: Bearer <SCANNER_API_TOKEN>`. The comparison uses `timingSafeEqual`, and the token is never prefixed with `NEXT_PUBLIC_`.
- **Input validation.** Zod strict schemas, explicit image/digest checks, a 2 MB body cap and a 1,000-finding cap run before any database write. Counts are recomputed server-side.
- **Honest demo data.** Demo scans live only in `lib/demo-data.ts`, carry `demo-` IDs and a **DEMO** badge, and are never inserted through the API.

### 12.2 Exact Vercel environment variables

Configure these in **Vercel → Project → Settings → Environment Variables** (Production; add Preview separately with a preview Neon branch if needed):

```text
DATABASE_URL
DIRECT_URL
BETTER_AUTH_SECRET
BETTER_AUTH_URL
NEXT_PUBLIC_APP_URL
SCANNER_API_TOKEN
```

| Variable | Environment | Value |
| --- | --- | --- |
| `DATABASE_URL` | Server only | Neon **pooled** connection string with `sslmode=require` |
| `DIRECT_URL` | Server only | Neon **direct** connection string with `sslmode=require` |
| `BETTER_AUTH_SECRET` | Server only | Same random value (32+ characters) as local `.env` |
| `BETTER_AUTH_URL` | Server only | `https://<your-project>.vercel.app` (or custom domain) |
| `NEXT_PUBLIC_APP_URL` | Exposed to browser | Same public HTTPS origin as above |
| `SCANNER_API_TOKEN` | Server only | Same token used by the local scanner; never a `NEXT_PUBLIC_` variable |

Do **not** set `DOCKERGUARD_API_URL` or `DOCKERGUARD_ALLOWED_PREFIXES` on Vercel; those are for the local Python scanner. Do not change `BETTER_AUTH_SECRET` after users have signed in unless you intend to invalidate all sessions.

### 12.3 Deploy step by step

1. Create the Neon project and apply schema migrations from your machine using the **direct** URL (see section 8.5):

   ```powershell
   npm run db:validate
   npm run db:deploy
   ```

2. Push the repository to GitHub. Confirm `.env` is not committed.
3. Import the repository into Vercel and add the six variables above.
4. Build settings:

   ```text
   Framework preset: Next.js
   Build command:    npm run build
   Output directory: .next
   Node.js version:  20.9+ (Node 22 LTS recommended)
   ```

   `npm run build` already runs `prisma generate` before `next build`. Do **not** add Trivy or `prisma migrate deploy` to the Vercel build command; migrations are applied separately so preview builds cannot alter production data.

5. Deploy (CLI optional; a Git push also triggers a deployment):

   ```powershell
   npm install -g vercel
   vercel login
   vercel link
   vercel --prod
   ```

6. Open `https://<your-project>.vercel.app/login`, create the first account and verify the dashboard shows the "no real scans" message rather than the DEMO banner.
7. Make a deliberate invalid upload request with no token: expect `401`. Do not treat this as scan evidence.
8. On your **local** machine, point the scanner at the deployed HTTPS origin and use the same token:

   ```env
   DOCKERGUARD_API_URL="https://<your-project>.vercel.app"
   SCANNER_API_TOKEN="<same value configured in Vercel>"
   DOCKERGUARD_ALLOWED_PREFIXES="nginx,alpine,ghcr.io/example/"
   ```

   `DOCKERGUARD_API_URL` may be either the origin or the full `/api/scans` URL. Non-localhost HTTP URLs are rejected by the scanner so the token is never sent in cleartext.

9. Run a real local scan, then open the uploaded report URL while signed in. Verify the report is labelled **REAL**, not **DEMO**.

Nothing in this repository deploys or tests Vercel automatically. A deployment is successful only after you perform steps 3–9 and observe the expected responses yourself.

### 12.4 Local Trivy scanner setup

Install Python 3.10+, Trivy and access to the images you are authorized to assess. On NixOS, for example:

```bash
nix-shell -p python3 trivy --run 'python3 scanner/scan_image.py --help'
```

Test the parser without scanning or uploading:

```bash
python3 scanner/scan_image.py \
  --image nginx:latest --allow nginx:latest \
  --from-json scanner/example-trivy.json --dry-run
```

Run a real scan (Trivy receives the image only as an argv element; no shell is used):

```bash
python3 scanner/scan_image.py --image nginx:latest --allow nginx:latest
```

Useful flags: `--api-url`, `--token`, `--timeout`, `--trivy-binary`, `--save-json`, `--from-json`, `--env-file`, `--dry-run`. Prefer environment variables over `--token` so the secret does not appear in shell history or process listings.

---

## 13. Build and test one step at a time (PowerShell)

```powershell
# Step 1: dependencies
npm install

# Step 2: generated Prisma client
npm run db:generate

# Step 3: static checks
npm run typecheck
npm run lint

# Step 4: production build
npm run build

# Step 5: demo UI
npm run dev
```

Then open the login and dashboard pages. Next, configure PostgreSQL, apply migrations and create an account. Finally, upload a Dockerfile in local mode and open the generated report. The Python scanner remains an optional path for uploads to a deployed instance.

### Verification performed in this workspace

On 2026-11-29, the following checks were actually run locally and passed:

- `npm run typecheck`
- `npm run lint`
- `npm run db:validate`
- `npm run db:deploy` — applied `20261129_add_dockerfile_report_fields`
- `npm run db:generate`
- `npm run db:status` (earlier in this workspace)
- `npm run build` — compiled successfully (final run: 3.0 s) and included `ƒ /api/local-scan`
- `git diff --check`
- Local `dockerguard` database created and owned by the configured role
- Better Auth signup → `200`; user persisted; `GET /api/auth/get-session` → `200`
- `POST /api/scans` tests: no token → `401`, wrong token → `401`, malformed JSON → `400`, invalid image → `400`, invalid severity → `400`, >2 MB body → `413`
- Python `scanner/scan_image.py --from-json scanner/example-trivy.json --dry-run` succeeded
- The scanner rejected a non-localhost `http://` API URL before uploading

Complete local Dockerfile workflow with a controlled file:

```dockerfile
FROM alpine:3.19
ENV API_TOKEN=dummy-value-not-a-real-secret
RUN apk add --no-cache curl
RUN chmod 777 /tmp
USER root
CMD ["sh", "-c", "sleep 3600"]
```

Actually observed:

- Headless Chrome loaded `/scanner` with an active Better Auth session.
- The file was selected in the browser and the browser sent `POST /api/local-scan` when **Analyze & Scan** was clicked.
- Real stage transitions were observed: validated → configuration analyzed → building → scanning → generating → all stages done.
- Success card displayed `/scans/cmx22a2t80000jshlz9hgawqt`, **3 configuration findings** and **10 image vulnerabilities**.
- The saved report had `projectName: Dockerfile`, `source: scan`, 3 stored configuration findings and Trivy `Version: 0.72.0`.
- Dashboard/history total findings went from `934` to `944` (delta `10`); the report appeared in `/history` and the dashboard.
- `/history`, `/scans/[id]` and `/` all returned `200`.
- The report contained **Configuration findings**, **Image vulnerabilities** and **Recommendations** sections.
- The root-user, `chmod 777` and missing-`HEALTHCHECK` findings were present; the dummy `API_TOKEN` value was not exposed in the report.
- A separate static-analysis check with a dummy `PASSWORD` declaration produced the sensitive-declaration finding without including the value in any finding.
- No `dockerguard-scan:*` images remained after cleanup.

Negative local endpoint tests:

- Unauthenticated `POST /api/local-scan` → `401`
- Missing authorization confirmation → `403`
- Invalid filename (`README.md`) → `400`
- Oversized Dockerfile (320,017 bytes) → `413`

Production guard verification with `npm run start` on the production build:

- `/scanner` → `200`, displayed **Deployed mode**, no local badge, no upload control and no **Analyze & Scan** button
- `POST /api/local-scan` → `404`
- `POST /api/local-scan` with `Host: example.com` → `404`
- Signed-in `/api/scans` and saved report remained readable in `200` responses

Build-failure diagnosis and full retry, also on 2026-11-29:

- A local V1 fixture (`test/v1.dockerfile`, ignored by Git) was reproduced with the same isolated temporary build context used by `/api/local-scan`: generated image name, `cwd: tempDir`, argv array, `shell: false`, 10-minute timeout and captured stdout/stderr.
- Result: `code=1`, `timedOut=false`, empty stdout and raw stderr held only server-side. Docker loaded the `debian:11` metadata and context correctly; the failure was inside the image build.
- Exact failing instruction was `RUN apt-get update && apt-get install -y curl openssl && chmod 777 /tmp`. The `debian:11` `bullseye-security` package index listed versions that now return `404`, so `apt-get install` failed with exit code `100`; `chmod` was never reached. The V1 Dockerfile was not changed.
- The build pipeline change was limited to `app/api/local-scan/route.ts`: build stdout/stderr already captured by `execFile` are now formatted into one controlled, redacted diagnostic line for the NDJSON error event and server log. No raw build output is sent to the browser.
- Headless Chrome upload of V1: stream returned HTTP `200`, the UI showed one controlled `Docker build failed (exit 1). E: Failed to fetch ... 404 Not Found` message, no raw build chunks and no IP address; scanning/report stages did not run.
- Headless Chrome upload of the existing hardened fixture `test/v2.dockerfile`: validated → analyzed → built → scanned → generating all completed, and the success card linked to `/scans/cmx24ak7u0000ivhl3pw2uov2`.
- The persisted V2 report contained `source: scan`, `projectName: v2.dockerfile`, Trivy `Version: 0.76.2`, `443` vulnerabilities (`1` critical, `105` high, `155` medium, `164` low) and `configFindings: []`; the report page returned `200` with the `Real scan` label and scan-only vulnerability table.
- A temporary official Trivy binary was supplied only through `TRIVY_BINARY` for this verification, then removed. No `.env`, auth, database, schema, dashboard, history or report UI change was made for the retry.
- Final checks after the pipeline change: `npm run typecheck`, `npm run lint`, `npm run build` (compiled in `3.0 s`) and `git diff --check` all passed.

Earlier local image scans in this workspace produced 467 findings each for `nginx:latest` with Trivy `Version: 0.72.0`; those reports remain in history with `source: scan`.

**Not verified:** any actual Vercel deployment or cloud-hosted database connection. Do not claim those until you deploy and test them yourself.

---

## 14. Four-day beginner plan

### Day 1 — Understand and run the UI

- Read the architecture section.
- Install Node and Python.
- Run `npm install`, `npm run dev`.
- Open dashboard, scanner and history pages.
- Confirm the demo warning banner is visible.

### Day 2 — PostgreSQL and Better Auth

- Install PostgreSQL and create the `dockerguard` database.
- Fill in `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.
- Run `npm run db:deploy`.
- Create your first account on `/login`.
- Confirm protected pages redirect when signed out.

### Day 3 — Local scanner

- Install Docker and Trivy.
- Generate the upload token.
- Sign in, open `/scanner`, upload an authorized Dockerfile and confirm authorization.
- Watch the real stages and open the generated report.
- Inspect static configuration findings versus actual Trivy vulnerabilities.
- Optionally run the parser dry-run or upload an authorized image from the CLI.

### Day 4 — Deploy and document

- Push code to GitHub without `.env`.
- Deploy to Vercel and set environment variables.
- Upload from your machine to the deployed URL.
- Capture screenshots from the checklist below.
- Write down any issues and fixes in your project log.

### 14.1 Track E: container hardening and before/after comparison

These commands are instructions for **real manual execution**. Replace the placeholder image names with images you are authorized to assess. Do not hand-edit Trivy JSON or claim a vulnerability reduction unless two real scans were executed.

Initial authorized scan:

```powershell
python .\scanner\scan_image.py --image 'myregistry/myapp:v1' --allow 'myregistry/myapp:v1' --save-json '.\scanner\trivy-output-before.json'
```

Updated/hardened image scan:

```powershell
python .\scanner\scan_image.py --image 'myregistry/myapp:v2-hardened' --allow 'myregistry/myapp:v2-hardened' --save-json '.\scanner\trivy-output-after.json'
```

The `scanner/trivy-output*.json` and `scanner/*-results.json` patterns are ignored by Git. Keep the generated files locally and capture screenshots as evidence if required.

Non-root execution demonstration (use a shell-capable image):

```powershell
docker run --rm --user 10001:10001 alpine sh -c 'id -u && id -g'
```

CPU and memory limit demonstration:

```powershell
docker run --rm --cpus="0.5" --memory="256m" --memory-swap="256m" alpine sh -c 'cat /sys/fs/cgroup/cpu.max 2>/dev/null || cat /sys/fs/cgroup/cpu/cpu.cfs_quota_us; cat /sys/fs/cgroup/memory.max 2>/dev/null || cat /sys/fs/cgroup/memory/memory.limit_in_bytes'
```

Inspect the limits directly:

```powershell
docker run -d --name dg-limits --cpus="0.5" --memory="256m" alpine sleep 300
docker inspect dg-limits --format '{{.HostConfig.CpuQuota}} {{.HostConfig.Memory}}'
docker rm -f dg-limits
```

STRIDE analysis support:

| STRIDE area | Risk in DockerGuard | Existing support |
| --- | --- | --- |
| Spoofing | Unauthorized scan uploads | Bearer token with `timingSafeEqual`; Better Auth sessions protect reads |
| Tampering | Modified scan payloads | Zod validation; server recomputes severity counts from findings |
| Repudiation | No reliable upload ownership | Upload token is shared; per-user API tokens are a documented future improvement |
| Information disclosure | Exposed secrets or database access | `.env` is ignored; no secret literals in source; PostgreSQL reads require a session or token |
| Denial of service | Untrusted Dockerfiles, images or oversized uploads | 320 KB upload / 256 KB Dockerfile / 500-line limits, 10-minute build and scan timeouts, temp-directory isolation, 2 MB upload-body limit, 1,000-finding cap |
| Elevation of privilege | `RUN` instructions execute during the local build; exposed Docker socket | Builds are local-only, require explicit authorization, use argv arrays and generated image names; the browser never receives Docker socket access |

---

## 15. Assignment Evidence Checklist

Capture only what you actually executed. Do not create fake screenshots, edit Trivy JSON, or relabel DEMO results as REAL.

- [ ] **Dashboard** — signed-in dashboard with all six summary cards.
- [ ] **Dashboard chart** — vulnerability distribution chart from real uploaded data.
- [ ] **Dockerfile upload** — selected Dockerfile and real stage transitions in `/scanner`.
- [ ] **Configuration findings** — report section labelled as static findings, not CVEs.
- [ ] **Real Trivy scan** — scan stage and report tool version/image findings from an authorized build.
- [ ] **Vulnerability counts** — report severity counts matching the dashboard cards.
- [ ] **Scanner upload** — saved scan ID in the history page or report URL.
- [ ] **Database persistence** — Prisma Studio or `psql` showing the same saved scan and findings.
- [ ] **Scan history** — `/history` showing the uploaded report marked `REAL`.
- [ ] **Detailed report** — `/scans/[id]` with scan ID, package, installed version, fixed version and severity columns.
- [ ] **Scan-only browsing** — report search, severity filter, persisted vulnerability details and progressive display for that scan only.
- [ ] **Non-root container** — output of `id -u` and `id -g` from the `--user 10001:10001` command.
- [ ] **CPU/memory limits** — `docker inspect` or cgroup output from the limit command.
- [ ] **Before scan** — Trivy output from the initial authorized image scan.
- [ ] **After scan** — Trivy output from the updated/hardened image scan.
- [ ] **Authentication rejection** — `401` response from a missing or incorrect bearer token.
- [ ] **Invalid input rejection** — `400` response from the invalid-input test.
- [ ] **Local endpoint rejection** — `401`, `403`, `413` and production `404` responses from the local endpoint tests.
- [ ] **Successful authenticated request** — `200` response from a valid token or signed-in session.
- [ ] **Vercel deployment** — deployment success page and deployed dashboard, only if you actually deployed.

---

## 16. Troubleshooting

| Problem | Likely cause | Fix |
| --- | --- | --- |
| Dashboard always shows demo data | `DATABASE_URL` missing, placeholder, or DB unreachable | Check `.env`, PostgreSQL service, credentials, SSL mode and restart `npm run dev` |
| Redirected to `/login` unexpectedly | No valid Better Auth session | Sign in again; clear old cookies; confirm `BETTER_AUTH_SECRET` has not changed |
| `BETTER_AUTH_SECRET` error | Secret shorter than 32 characters or missing | Generate a new base64 secret with the PowerShell command above |
| Login form is disabled | Database or auth variables are not configured | Set `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL` in `.env` |
| `GET /api/scans` returns `401` | No session cookie and no valid bearer token | Sign in in the browser, or include the bearer token |
| Upload returns `401` | Token mismatch | Use the exact same token in `.env` and Vercel; do not add quotes inside the header value |
| Upload returns `413` | More than 2 MB of JSON | Scan a smaller image or reduce the finding count |
| Upload returns `400` | A field failed Zod validation | Check the server error message; update Trivy/script versions |
| `Trivy was not found` | Not installed or not on `PATH` | Run `trivy --version`; pass `--trivy-binary "C:\path\to\trivy.exe"` |
| `Trivy exited with code ...` | Image not found, auth failure or registry issue | Verify the image name and Docker/registry access |
| `Trivy timed out` | Slow network or large image | Re-run with `--timeout 600` |
| `Refusing to scan ...` | Image not authorized | Add the image/prefix to `DOCKERGUARD_ALLOWED_PREFIXES` or use the generated `--allow` flag |
| **Analyze & Scan** is disabled | No file selected, authorization not ticked, or scan running | Choose a valid Dockerfile, tick the confirmation and wait for the current scan |
| Dockerfile upload rejected | Wrong filename, >256 KB, >500 lines, or no `FROM` | Use `Dockerfile`/`*.dockerfile`, reduce the file and add a `FROM` instruction |
| `Docker build failed` | Docker daemon stopped, the Dockerfile needs files outside the uploaded context, or its base image packages are no longer available | Start Docker; make the Dockerfile self-contained; read the one-line controlled diagnostic; fix or replace the Dockerfile |
| `E: Failed to fetch ... 404 Not Found` during build | The package index references removed `.deb` files, commonly an EOL Debian 11 `bullseye-security` base | Update the Dockerfile to a supported base image; this is not an isolated-context or Trivy bug |
| `POST /api/local-scan` returns `200` after a failure | Expected for an NDJSON stream | Look for the `{"stage":"error","error":"..."}` line; HTTP `200` only means the stream started |
| Scanner page shows deployed mode | Production build, Vercel or non-loopback host | Use `npm run dev` and open `localhost`, `127.0.0.1` or `::1` |
| Report page says "Report not found" | Wrong ID or DB fallback | Open the link printed by the script; check database connection |
| Chart is blank | No findings in the selected reports | Upload a scan with findings or inspect the demo data |
| Prisma migration fails through Neon pooler | `DIRECT_URL` points to a `-pooler` host or is missing | Use the direct (unpooled) Neon URL for `DIRECT_URL`; run `npm run db:deploy` |
| Prisma engine checksum error on NixOS | Prisma CLI ran without `shell.nix` engine paths | Use the npm scripts (`npm run db:validate`, `db:generate`, `build`) or open `nix-shell`; do not download NixOS engines manually |
| `Query engine for runtime ... not found` on Vercel | Stale generated Prisma client or custom output path | Keep `engineType = "client"` and the default output; `npm run build` regenerates the client |
| Scanner rejects deployed `http://` URL | Token would travel unencrypted | Use the `https://` Vercel origin or custom domain |
| Upload returns `401` after renaming token | Local `.env` still uses only the legacy alias | Set `SCANNER_API_TOKEN` locally and in Vercel to the same value |
| Missing auth tables | `add_better_auth` migration not applied | Run `npm run db:deploy` |
| Better Auth schema warning | Auth config changed after schema generation | Run `npx auth@latest generate --yes`, then create a migration |

### Debugging commands

```powershell
npm run lint
npm run typecheck
npm run db:validate
npm run db:status
trivy --version
python .\scanner\scan_image.py --help
```

---

## 17. Limitations

- Email/password sign-up is currently open to anyone who can reach the deployed app. Add an invite allowlist or disable public registration before exposing sensitive internal data.
- Uploads use a shared bearer token, not a per-user identity; there is no explicit rate limiting or token rotation.
- A local Dockerfile build intentionally executes its `RUN` instructions after explicit authorization. Only build files you trust/own; no per-build CPU or memory cap is applied to `docker build`.
- Vercel cannot run Docker or Trivy; one-click scanning requires a local machine with a running Docker daemon and Trivy on `PATH` (or `TRIVY_BINARY` set).
- Static Dockerfile analysis uses simple deterministic rules; it is not a complete linter and does not rewrite files.
- A base image with retired package repositories (for example Debian 11 `bullseye-security`) can fail during `docker build`; the app reports the failing diagnostic but does not silently rewrite the Dockerfile.
- No security score is calculated: an arbitrary formula would not improve the evidence.
- Trivy findings depend on the current vulnerability database; re-scan images regularly.
- The scanner handles container OS/package vulnerabilities by default. It does not perform runtime behavioural analysis.
- Demo findings are illustrative examples and must not be used for compliance evidence.
- A very large image can produce more than 1,000 findings; the API currently rejects such payloads.

---

## 18. Future improvements

- Add an invite-only sign-up flow or admin approval for new accounts.
- Add per-user API tokens with rotation and scope.
- Add OAuth providers through Better Auth.
- Add cross-scan trend charts and historical severity filters over time.
- Add webhook notifications for new critical findings.
- Add a GitHub Action that scans images in CI and uploads reports.
- Add SBOM generation and license scanning.
- Add automatic re-scan scheduling on a trusted runner.
- Add resource quotas for local `docker build` jobs.
- Add ignore rules for accepted risks and richer Dockerfile lint rules.

---

## 19. Final reminders

- Keep sample data labelled **DEMO** everywhere it appears.
- Do not commit `.env`, tokens or raw customer scan data.
- Do not run Docker builds or Trivy on Vercel.
- Never concatenate user input into a shell command.
- Build only Dockerfiles you are authorized to assess.
- Keep static configuration findings separate from CVEs.
