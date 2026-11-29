# DockerGuard

DockerGuard is a beginner-friendly, full-stack **Docker image vulnerability scanner and security dashboard**. It uses Trivy to scan images **locally on your machine**, then uploads the parsed results to a Next.js API where they are validated and saved in a standard PostgreSQL database.

> **Important:** Trivy is never executed on Vercel. Vercel hosts the dashboard and the upload API only. The dashboard is protected with **Better Auth** when a database is connected.

---

## 1. Project overview

DockerGuard gives a small security team one place to:

- See how many images and vulnerabilities have been scanned.
- Review critical, high, medium and low findings.
- Browse a vulnerability distribution chart.
- Open a detailed report for any saved scan.
- Run a local scan and upload results with a secret bearer token.
- Sign up/sign in with Better Auth when PostgreSQL is configured.
- Explore the UI immediately using **clearly labelled demo data**, even before a real scan exists.

Sample results are never stored in the database and are always shown with a **DEMO** badge and a warning banner.

---

## 2. Problem statement

Trivy needs access to a Docker daemon/image cache and a scanner binary. Serverless platforms such as Vercel do not provide that environment. Copying Trivy into a serverless function would be slow, fragile and insecure.

DockerGuard solves this by separating responsibilities:

- **Local Python script:** runs Trivy safely, with a timeout, and exports JSON.
- **Next.js API:** authenticates dashboard requests with Better Auth, and authenticates CLI uploads with a bearer token.
- **Dashboard:** reads saved reports from PostgreSQL with Prisma.

---

## 3. Objectives

1. Provide a professional dark-themed security dashboard.
2. Keep the architecture deployable on Vercel without a Docker daemon.
3. Store real scan reports in ordinary PostgreSQL with Prisma.
4. Protect the dashboard and API with Better Auth sessions.
5. Never allow unauthenticated or unvalidated uploads.
6. Never present sample data as a real scan.
7. Only scan Docker images the user is explicitly authorized to assess.
8. Keep the project small enough to finish in four days.

---

## 4. Architecture

```text
PowerShell on your computer
  |
  |  1. python scanner/scan_image.py --image IMAGE --allow IMAGE
  |  2. safe subprocess list -> trivy image --format json --output ...
  |  3. parse JSON -> severity counts and vulnerability rows
  |  4. HTTP POST + Authorization: Bearer <token>
  v
Vercel / Next.js App Router
  /api/auth/*    -> Better Auth sign-up, sign-in, session and sign-out
  /api/scans     -> session/bearer read check, bearer upload, zod validation, Prisma
  /              -> dashboard (requires session when DB is configured)
  /scanner       -> local scan instructions and generated command
  /history       -> saved reports
  /scans/[id]    -> detailed report
  v
PostgreSQL
  user, session, account, verification  (Better Auth)
  Scan, Vulnerability                  (DockerGuard)
```

### Safety rules used in this project

- Trivy is launched with `subprocess.run([...])`; `shell=True` is never used.
- User input is validated with an allowlist regex and an explicit authorization prefix list.
- Trivy and the HTTP upload both use timeouts.
- The CLI upload token is compared with `crypto.timingSafeEqual`.
- Dashboard sessions are validated server-side with Better Auth on every protected page and API read.
- Upload counts are recomputed by the server; client-supplied counts are ignored.
- Request bodies are limited to 2 MB and at most 1,000 findings.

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
| Scanner | Trivy, invoked from a local Python 3 script |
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
│  └─ scanner-workbench.tsx      Image form, command generator and polling
├─ lib/
│  ├─ auth.ts                    Better Auth server instance
│  ├─ auth-client.ts             Better Auth React client
│  ├─ session.ts                 Server-side session helpers
│  ├─ types.ts                   Shared TypeScript types
│  ├─ demo-data.ts               Clearly labelled sample reports
│  ├─ db.ts                      Prisma client singleton and config checks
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
├─ package.json                  Scripts and dependencies
├─ tailwind.config.ts            Tailwind theme
├─ tsconfig.json                 TypeScript configuration
└─ README.md                     This guide
```

---

## 7. Local installation (Windows PowerShell)

### 7.1 Prerequisites

Install:

- Node.js 20.9 or newer: <https://nodejs.org/>
- Python 3.10 or newer: <https://www.python.org/downloads/>
- PostgreSQL 14 or newer: <https://www.postgresql.org/download/windows/>
- Trivy: check the available package name first, then install it.

```powershell
python --version
node --version
npm --version
winget search trivy
winget install --id AquaSecurity.Trivy -e
trivy --version
```

If `winget` does not find Trivy, use the official installation instructions at <https://trivy.dev/latest/getting-started/installation/>.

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
| `DATABASE_URL` | Prisma, Better Auth, dashboard | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Better Auth | Secret used to sign/encrypt session data; at least 32 characters |
| `BETTER_AUTH_URL` | Better Auth | Public base URL of the app |
| `SCAN_UPLOAD_TOKEN` | API and Python script | Secret bearer token for CLI uploads |
| `NEXT_PUBLIC_APP_URL` | Scanner page | Public app URL used in the generated command |
| `DOCKERGUARD_API_URL` | Python script | Base URL or full endpoint; `http://localhost:3000` is automatically resolved to `/api/scans` |
| `DOCKERGUARD_ALLOWED_PREFIXES` | Python script | Comma-separated list of images you are authorized to scan |

Never commit `.env`. It is already listed in `.gitignore`.

Generate a strong auth secret and upload token in PowerShell:

```powershell
$bytes = [byte[]](1..32 | ForEach-Object { Get-Random -Max 256 })
[Convert]::ToBase64String($bytes)

$token = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
$token
```

Paste the base64 value into `BETTER_AUTH_SECRET` and the GUID value into `SCAN_UPLOAD_TOKEN`.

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

The repository already contains both migrations:

1. `init` — `Scan` and `Vulnerability` tables
2. `add_better_auth` — `user`, `session`, `account` and `verification` tables

Apply them with:

```powershell
npx prisma migrate deploy
npm run db:generate
```

Optional: inspect the tables with Prisma Studio.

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

- image name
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

### 8.5 Optional: Neon hosted PostgreSQL setup

DockerGuard has no Neon-specific code. If you choose Neon as your PostgreSQL provider, create a Neon project and paste its pooled PostgreSQL connection string into the same `DATABASE_URL` variable in `.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
```

Then run the normal Prisma commands:

```powershell
npx prisma migrate deploy
npm run db:generate
```

Do not commit the real connection string. Local PostgreSQL and any other PostgreSQL provider use exactly the same steps.

---

## 9. How to scan an image

### 9.1 Authorize the image first

DockerGuard refuses to scan an image unless it matches an explicit allow prefix. This is the authorization boundary of the tool.

In `.env`:

```env
DOCKERGUARD_ALLOWED_PREFIXES="nginx,alpine,ghcr.io/my-org/"
```

Or use the generated `--allow` flag, which authorizes exactly that one image:

```powershell
python .\scanner\scan_image.py --image 'nginx:latest' --allow 'nginx:latest' --api-url 'http://localhost:3000/api/scans'
```

Only scan images you own or are otherwise authorized to assess.

### 9.2 Real scan against the local app

Sign in to the dashboard first, then run:

```powershell
python .\scanner\scan_image.py --image 'nginx:latest' --allow 'nginx:latest' --api-url 'http://localhost:3000/api/scans'
```

Successful output includes the severity counts and a saved scan ID. Open the printed report URL in your signed-in browser.

### 9.3 Save the raw Trivy JSON

```powershell
python .\scanner\scan_image.py --image 'alpine:3.19.1' --allow 'alpine' --save-json '.\trivy-report.json'
```

The raw file is exported by Trivy itself. The script copies it out of its temporary directory before cleanup.

### 9.4 Test the parser without Trivy

`scanner/example-trivy.json` is a **sample file for parser testing only**. It is not a real scan result.

```powershell
python .\scanner\scan_image.py --image 'alpine:3.19.1' --allow 'alpine' --from-json '.\scanner\example-trivy.json' --dry-run
```

Remove `--dry-run` only when you intentionally want to upload that test data to your own database.

### 9.5 Useful script options

```text
--image           Docker image to assess (required)
--allow           Authorized image/prefix; repeatable
--api-url         DockerGuard upload endpoint
--token           Upload token (prefer SCAN_UPLOAD_TOKEN in .env)
--timeout         Trivy timeout in seconds, default 300
--trivy-binary    Full path to Trivy if it is not on PATH
--save-json       Copy raw Trivy JSON to a file
--from-json       Parse an existing Trivy JSON file
--dry-run         Parse and summarize, but do not upload
--env-file        Use a different .env file
```

### 9.6 How the web scanner works

The **Start scan** button on `/scanner` does not run Trivy. It:

1. validates the image name in the browser;
2. generates a safe PowerShell command;
3. waits for the local script to upload a report;
4. polls `/api/scans` with your Better Auth session cookie every 15 seconds;
5. shows the uploaded counts and links to the report.

This keeps the deployed site honest: no browser or server component pretends to perform a scan it cannot perform.

---

## 10. API contract

### `GET /api/scans`

Requires either:

- a valid Better Auth session cookie, or
- a valid `Authorization: Bearer <SCAN_UPLOAD_TOKEN>` header.

When no database is configured, this endpoint returns demo data without authentication.

Returns the current mode (`database` or `demo`), counts and the latest 50 reports. Used by the scanner page for polling.

### `POST /api/scans`

Requires:

```text
Authorization: Bearer <SCAN_UPLOAD_TOKEN>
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

The server ignores any client-supplied severity counts and recomputes them from the validated findings.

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
curl.exe -i -H "Authorization: Bearer $env:SCAN_UPLOAD_TOKEN" "$env:NEXT_PUBLIC_APP_URL/api/scans"

# Missing authentication on upload -> expect 401
curl.exe -i -X POST "$env:NEXT_PUBLIC_APP_URL/api/scans" -H "Content-Type: application/json" -d '{}'

# Invalid input with a valid token -> expect 400
curl.exe -i -X POST "$env:NEXT_PUBLIC_APP_URL/api/scans" `
  -H "Authorization: Bearer $env:SCAN_UPLOAD_TOKEN" `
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

## 12. Vercel deployment

1. Push the project to GitHub. Confirm `.env` is **not** committed.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Set these environment variables in Vercel for Production (and Preview if desired):

```text
DATABASE_URL=<your PostgreSQL connection string with SSL>
BETTER_AUTH_SECRET=<same long random base64 secret used locally>
BETTER_AUTH_URL=https://<your-project>.vercel.app
SCAN_UPLOAD_TOKEN=<same long random token used by the local scanner>
NEXT_PUBLIC_APP_URL=https://<your-project>.vercel.app
```

4. Apply migrations from your local machine before the first real deployment:

```powershell
$env:DATABASE_URL="<your production PostgreSQL connection string>"
npx prisma migrate deploy
```

5. Build settings can use the defaults detected by Vercel. If asked, use:

```text
Build command: npm run build
Output directory: .next
```

6. Deploy:

```powershell
npm install -g vercel
vercel login
vercel link
vercel --prod
```

7. Create your first account at `https://<your-project>.vercel.app/login`.
8. Update your local `.env` so the script uploads to the deployed API:

```env
DOCKERGUARD_API_URL="https://<your-project>.vercel.app/api/scans"
```

9. Run a real local scan. The deployed dashboard should show the new report.

> Any PostgreSQL provider works: self-hosted PostgreSQL, RDS, Supabase, Railway, or another hosted database. Use an SSL-enabled connection string in production.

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

Then open the login and dashboard pages. Next, configure PostgreSQL, apply migrations and create an account. Finally, run the parser dry-run, then a real scan upload.

### Verification performed in this workspace

On 2026-11-29 the following were actually run and passed:

- `npm install`
- `npm run typecheck`
- `npm run lint`
- `npm run build`
- Demo `GET /api/scans` returned five clearly labelled sample reports
- Unauthenticated `POST /api/scans` returned `401`
- Unauthenticated `GET /api/scans` returned `401` when PostgreSQL was configured
- Sign-up through `/api/auth/sign-up/email` created a Better Auth user and session cookie
- Dashboard with the session cookie rendered; dashboard without it redirected to `/login`
- Python parser dry-run on `scanner/example-trivy.json` succeeded
- An upload to a temporary **local PostgreSQL** database succeeded and its report page loaded

Not verified here: any Vercel deployment, because no deployed project or hosted database was provided.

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
- Fill in `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.
- Run `npx prisma migrate deploy`.
- Create your first account on `/login`.
- Confirm protected pages redirect when signed out.

### Day 3 — Local scanner

- Install Trivy.
- Generate the upload token.
- Run the parser dry-run.
- Scan an authorized image and upload to the local app.
- Open the generated report page.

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
| Denial of service | Untrusted Docker images or oversized uploads | Authorization prefixes, Trivy timeout, 2 MB body limit, 1,000-finding limit |
| Elevation of privilege | Untrusted image runs with host privileges | Local Trivy only reads images; non-root and resource-limit demos above document safe container execution |

---

## 15. Assignment Evidence Checklist

Capture only what you actually executed. Do not create fake screenshots, edit Trivy JSON, or relabel DEMO results as REAL.

- [ ] **Dashboard** — signed-in dashboard with all six summary cards.
- [ ] **Dashboard chart** — vulnerability distribution chart from real uploaded data.
- [ ] **Real Trivy scan** — PowerShell output from `scan_image.py` while Trivy runs.
- [ ] **Vulnerability counts** — the severity summary printed by the scanner and the matching dashboard cards.
- [ ] **Scanner upload** — PowerShell output containing "Upload complete" and the saved scan ID.
- [ ] **Database persistence** — Prisma Studio or `psql` showing the same saved scan and findings.
- [ ] **Scan history** — `/history` showing the uploaded report marked `REAL`.
- [ ] **Detailed report** — `/scans/[id]` with ID, package, installed version, fixed version and severity columns.
- [ ] **Non-root container** — output of `id -u` and `id -g` from the `--user 10001:10001` command.
- [ ] **CPU/memory limits** — `docker inspect` or cgroup output from the limit command.
- [ ] **Before scan** — Trivy output from the initial authorized image scan.
- [ ] **After scan** — Trivy output from the updated/hardened image scan.
- [ ] **Authentication rejection** — `401` response from a missing or incorrect bearer token.
- [ ] **Invalid input rejection** — `400` response from the invalid-input test.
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
| Report page says "Report not found" | Wrong ID or DB fallback | Open the link printed by the script; check database connection |
| Chart is blank | No findings in the selected reports | Upload a scan with findings or inspect the demo data |
| Prisma migration fails | Database URL points to the wrong server/database | Check `DATABASE_URL`, run `npx prisma migrate status` |
| Missing auth tables | `add_better_auth` migration not applied | Run `npx prisma migrate deploy` |
| Better Auth schema warning | Auth config changed after schema generation | Run `npx auth@latest generate --yes`, then create a migration |

### Debugging commands

```powershell
npm run lint
npm run typecheck
npx prisma validate
npx prisma migrate status
trivy --version
python .\scanner\scan_image.py --help
```

---

## 17. Limitations

- Email/password sign-up is currently open to anyone who can reach the deployed app. Add an invite allowlist or disable public registration before exposing sensitive internal data.
- Uploads use a shared bearer token, not a per-user identity.
- Vercel cannot run Trivy; scanning requires a local machine with Docker/registry access.
- Trivy findings depend on the current vulnerability database; re-scan images regularly.
- The scanner handles container OS/package vulnerabilities by default. It does not perform runtime behavioural analysis.
- Demo findings are illustrative examples and must not be used for compliance evidence.
- A very large image can produce more than 1,000 findings; the API currently rejects such payloads.

---

## 18. Future improvements

- Add an invite-only sign-up flow or admin approval for new accounts.
- Add per-user API tokens with rotation and scope.
- Add OAuth providers through Better Auth.
- Add severity filters and image trend charts over time.
- Add webhook notifications for new critical findings.
- Add a GitHub Action that scans images in CI and uploads reports.
- Add SBOM generation and license scanning.
- Add automatic re-scan scheduling on a trusted runner.
- Add remediation guidance and ignore rules for accepted risks.

---

## 19. Final reminders

- Keep sample data labelled **DEMO** everywhere it appears.
- Do not commit `.env`, tokens or raw customer scan data.
- Do not run Trivy on Vercel.
- Never concatenate user input into a shell command.
- Scan only images you are authorized to assess.
