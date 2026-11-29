# DockerGuard

DockerGuard is a beginner-friendly, full-stack **Docker image vulnerability scanner and security dashboard**. It uses Trivy to scan images **locally on your machine**, then uploads the parsed results to a deployed Next.js API where they are validated and saved in Neon PostgreSQL.

> **Important:** Trivy is never executed on Vercel. Vercel hosts the dashboard and the upload API only.

---

## 1. Project overview

DockerGuard gives a small security team one place to:

- See how many images and vulnerabilities have been scanned.
- Review critical, high, medium and low findings.
- Browse a vulnerability distribution chart.
- Open a detailed report for any saved scan.
- Run a local scan and upload the results with a secret bearer token.
- Explore the UI immediately using **clearly labelled demo data**, even before a real scan exists.

Sample results are never stored in the database and are always shown with a **DEMO** badge and a warning banner.

---

## 2. Problem statement

Trivy needs access to a Docker daemon/image cache and a scanner binary. Serverless platforms such as Vercel do not provide that environment. Copying Trivy into a serverless function would be slow, fragile and insecure.

DockerGuard solves this by separating responsibilities:

- **Local Python script:** runs Trivy safely, with a timeout, and exports JSON.
- **Next.js API:** authenticates, validates and stores the already-parsed JSON.
- **Dashboard:** reads saved reports from Neon PostgreSQL and displays them.

---

## 3. Objectives

1. Provide a professional dark-themed security dashboard.
2. Keep the architecture deployable on Vercel without a Docker daemon.
3. Store real scan reports in Neon PostgreSQL with Prisma.
4. Never allow unauthenticated or unvalidated uploads.
5. Never present sample data as a real scan.
6. Only scan Docker images the user is explicitly authorized to assess.
7. Keep the project small enough to finish in four days.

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
  /api/scans  -> zod validation -> Prisma -> Neon PostgreSQL
  /           -> dashboard
  /scanner    -> local scan instructions and generated command
  /history    -> saved reports
  /scans/[id] -> detailed report
```

### Safety rules used in this project

- Trivy is launched with `subprocess.run([...])`; `shell=True` is never used.
- User input is validated with an allowlist regex and an explicit authorization prefix list.
- Trivy and the HTTP upload both use timeouts.
- The bearer token is compared with `crypto.timingSafeEqual`.
- Upload counts are recomputed by the server; client-supplied counts are ignored.
- Request bodies are limited to 2 MB and at most 1,000 findings.

---

## 5. Technologies used

| Area | Technology |
| --- | --- |
| Frontend | Next.js 15 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 3 |
| Charts | Recharts |
| Database | Neon PostgreSQL |
| ORM | Prisma 6 |
| Scanner | Trivy, invoked from a local Python 3 script |
| Validation | Zod |
| Hosting | Vercel |
| Icons | lucide-react |

---

## 6. Project structure and where each file goes

```text
dockerguard/
├─ app/
│  ├─ layout.tsx                 Root layout, sidebar and global shell
│  ├─ globals.css                Tailwind directives and shared styles
│  ├─ page.tsx                   "/" dashboard
│  ├─ loading.tsx                Route loading indicator
│  ├─ error.tsx                  Route error UI
│  ├─ not-found.tsx              Missing report UI
│  ├─ api/scans/route.ts         GET history / POST upload endpoint
│  ├─ scanner/page.tsx           "/scanner" page
│  ├─ history/page.tsx           "/history" page
│  └─ scans/[id]/page.tsx        "/scans/[id]" detailed report
├─ components/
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
│  ├─ types.ts                   Shared TypeScript types
│  ├─ demo-data.ts               Clearly labelled sample reports
│  ├─ db.ts                      Prisma client singleton and config checks
│  ├─ scans.ts                   Database reads and demo fallback
│  └─ format.ts                  Date, number and severity formatting
├─ prisma/
│  ├─ schema.prisma              Scan and Vulnerability models
│  └─ migrations/                Generated SQL migration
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

- <http://localhost:3000/>
- <http://localhost:3000/scanner>
- <http://localhost:3000/history>

At this point, if `DATABASE_URL` is still the placeholder, the dashboard shows a warning banner: **Demo data — not a real scan**.

### 7.3 Environment variables

| Variable | Used by | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Next.js / Prisma | Neon **pooled** connection string for runtime queries |
| `DIRECT_URL` | Prisma migrations | Neon **direct** connection string for migrations |
| `SCAN_UPLOAD_TOKEN` | API and Python script | Secret bearer token for uploads |
| `NEXT_PUBLIC_APP_URL` | Scanner page | Public app URL used in the generated command |
| `DOCKERGUARD_API_URL` | Python script | Upload endpoint, usually `http://localhost:3000/api/scans` |
| `DOCKERGUARD_ALLOWED_PREFIXES` | Python script | Comma-separated list of images you are authorized to scan |

Never commit `.env`. It is already listed in `.gitignore`.

Generate a strong token in PowerShell:

```powershell
$token = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
$token
```

Paste that value into `.env` as `SCAN_UPLOAD_TOKEN`. The same value must be added to Vercel later.

---

## 8. Neon database setup

1. Create a free Neon project at <https://neon.com/>.
2. Create a database (for example `dockerguard`).
3. In the Neon dashboard, copy the **pooled** connection string and the **direct** connection string.
4. Open `.env` and replace the placeholders:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/DBNAME?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/DBNAME?sslmode=require"
```

5. Apply the migration from PowerShell:

```powershell
npx prisma migrate deploy
npm run db:generate
```

6. Optional: inspect the tables with Prisma Studio.

```powershell
npm run db:studio
```

7. Restart the development server:

```powershell
npm run dev
```

The dashboard should now report `mode=database` and show "No real scans have been uploaded yet" until the first upload arrives.

### What the schema stores

The `Scan` model stores:

- image name
- scan timestamp
- scan duration and tool version
- total vulnerabilities
- critical, high, medium and low counts
- source (`scan`; demo rows are never stored)

The `Vulnerability` model stores:

- vulnerability ID
- package name
- installed version
- fixed version
- severity
- title, description and reference URL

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

With `npm run dev` running:

```powershell
python .\scanner\scan_image.py --image 'nginx:latest' --allow 'nginx:latest' --api-url 'http://localhost:3000/api/scans'
```

Successful output includes the severity counts and a saved scan ID. Open the printed report URL in the browser.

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
4. polls `/api/scans` every 15 seconds;
5. shows the uploaded counts and links to the report.

This keeps the deployed site honest: no browser or server component pretends to perform a scan it cannot perform.

---

## 10. API contract

### `GET /api/scans`

Returns the current mode (`database` or `demo`), counts and the latest 50 reports. Used by the scanner page for polling.

### `POST /api/scans`

Headers:

```text
Authorization: Bearer <SCAN_UPLOAD_TOKEN>
Content-Type: application/json
```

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
- `401`: missing or incorrect bearer token.
- `413`: request body too large.
- `503`: server token or database not configured.
- `500`: database write failed.

The server ignores any client-supplied severity counts and recomputes them from the validated findings.

---

## 11. Demo mode

If `DATABASE_URL` is missing or a database read fails, the dashboard automatically falls back to `lib/demo-data.ts`.

Demo mode rules:

- A yellow banner says **Demo data — not a real scan**.
- Every demo row has a **DEMO** badge.
- Demo detail pages show a warning banner.
- Demo reports use IDs beginning with `demo-`.
- Demo data is never written to Neon.
- If the database works but has no uploads, the dashboard is empty with an informational message instead of showing fake results.

---

## 12. Vercel deployment

1. Push the project to GitHub. Confirm `.env` is **not** committed.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Set these environment variables in Vercel for Production (and Preview if desired):

```text
DATABASE_URL=<Neon pooled connection string>
DIRECT_URL=<Neon direct connection string>
SCAN_UPLOAD_TOKEN=<same long random token used by the local scanner>
NEXT_PUBLIC_APP_URL=https://<your-project>.vercel.app
```

4. Apply migrations once before/during deployment:

```powershell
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

7. Update your local `.env` so the script uploads to the deployed API:

```env
DOCKERGUARD_API_URL="https://<your-project>.vercel.app/api/scans"
```

8. Run a real local scan. The deployed dashboard should show the new report.

> Use the Neon pooled URL for `DATABASE_URL` and the direct URL for `DIRECT_URL`/migrations. This avoids exhausting pooled connections during schema changes.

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

Then open the three main pages. Next, configure Neon and run `npx prisma migrate deploy`. Finally, run the parser dry-run, then a real scan upload.

### Verification performed in this workspace

On 2026-11-29 the following were actually run and passed:

- `npm install`
- `npm run typecheck`
- `npm run lint`
- `npm run build`
- Demo `GET /api/scans` returned five clearly labelled sample reports
- Unauthenticated `POST /api/scans` returned `401`
- Python parser dry-run on `scanner/example-trivy.json` succeeded
- An upload to a temporary **local PostgreSQL** database succeeded and its report page loaded

Not verified here: the Neon project and Vercel deployment, because no credentials or deployed project were provided.

---

## 14. Four-day beginner plan

### Day 1 — Understand and run the UI

- Read the architecture section.
- Install Node and Python.
- Run `npm install`, `npm run dev`.
- Open dashboard, scanner and history pages.
- Confirm the demo warning banner is visible.

### Day 2 — Database

- Create the Neon project.
- Fill in `DATABASE_URL` and `DIRECT_URL`.
- Run `npx prisma migrate deploy`.
- Open Prisma Studio and inspect the two tables.
- Confirm the dashboard no longer uses demo fallback.

### Day 3 — Local scanner

- Install Trivy.
- Generate a bearer token.
- Run the parser dry-run.
- Scan an authorized image and upload to the local app.
- Open the generated report page.

### Day 4 — Deploy and document

- Push code to GitHub without `.env`.
- Deploy to Vercel and set environment variables.
- Upload from your machine to the deployed URL.
- Capture screenshots from the checklist below.
- Write down any issues and fixes in your project log.

---

## 15. Screenshot checklist for project evidence

Capture these images for your submission or portfolio:

- [ ] Dashboard with all six summary cards.
- [ ] Dashboard vulnerability distribution pie chart.
- [ ] Dashboard recent scan history table.
- [ ] Demo warning banner and `DEMO` badges before the database is connected.
- [ ] `/scanner` page with image name entered and generated PowerShell command.
- [ ] `/scanner` page showing "Waiting for local upload...".
- [ ] PowerShell output showing `trivy` running from the Python script.
- [ ] PowerShell output showing "Upload complete" and the scan ID.
- [ ] Uploaded report marked `REAL` on `/scans/[id]`.
- [ ] Detailed vulnerability table with ID, package, installed version, fixed version and severity.
- [ ] `/history` page with search filter and multiple reports.
- [ ] Neon dashboard showing the `Scan` and `Vulnerability` tables.
- [ ] Prisma Studio showing a saved scan and its findings.
- [ ] Vercel project environment variables page (hide secret values).
- [ ] Vercel deployment success page.
- [ ] Deployed dashboard showing a real uploaded scan.

---

## 16. Troubleshooting

| Problem | Likely cause | Fix |
| --- | --- | --- |
| Dashboard always shows demo data | `DATABASE_URL` missing, placeholder, or DB unreachable | Check `.env`, Neon status, SSL mode and that `npm run dev` was restarted |
| `GET /api/scans` returns `503` | Token too short/placeholder or DB not configured | Set `SCAN_UPLOAD_TOKEN` to a long random value; set `DATABASE_URL` |
| Upload returns `401` | Token mismatch | Use the exact same token in `.env` and Vercel; do not add quotes inside the header value |
| Upload returns `413` | More than 2 MB of JSON | Scan a smaller image or reduce the finding count |
| Upload returns `400` | A field failed Zod validation | Check the server error message; update Trivy/script versions |
| `Trivy was not found` | Not installed or not on `PATH` | Run `trivy --version`; pass `--trivy-binary "C:\path\to\trivy.exe"` |
| `Trivy exited with code ...` | Image not found, auth failure or registry issue | Verify the image name and Docker/registry access |
| `Trivy timed out` | Slow network or large image | Re-run with `--timeout 600` |
| `Refusing to scan ...` | Image not authorized | Add the image/prefix to `DOCKERGUARD_ALLOWED_PREFIXES` or use the generated `--allow` flag |
| Report page says "Report not found" | Wrong ID or DB fallback | Open the link printed by the script; check database connection |
| Chart is blank | No findings in the selected reports | Upload a scan with findings or inspect the demo data |
| Prisma migration fails | Using pooled URL for migrations | Use the direct Neon URL in `DIRECT_URL` |
| NixOS Prisma engine error | Prisma has no prebuilt engine for that platform | Use a supported OS/container, or set Prisma custom engine environment variables |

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

- The dashboard has no user accounts; the read API is intentionally public. Add authentication before exposing sensitive internal scan data to the internet.
- Vercel cannot run Trivy; scanning requires a local machine with Docker/registry access.
- The upload token is a shared secret, not a per-user identity.
- Trivy findings depend on the current vulnerability database; re-scan images regularly.
- The scanner handles container OS/package vulnerabilities by default. It does not perform runtime behavioural analysis.
- Demo findings are illustrative examples and must not be used for compliance evidence.
- A very large image can produce more than 1,000 findings; the API currently rejects such payloads.

---

## 18. Future improvements

- Add NextAuth/Auth.js login and per-team scan isolation.
- Add per-user API tokens with rotation and scope.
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
