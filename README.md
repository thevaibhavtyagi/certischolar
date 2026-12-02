# CertiScholar

> **Enterprise OCR-Based Academic Document Intake, Verification & Explainable Scholarship Allocation Platform**  
> *Monorepo Architecture: Next.js 15 (App Router) + React 18 + Node.js / Express + TypeScript + MongoDB (GridFS) + Redis + BullMQ + Python FastAPI (RapidOCR & PyMuPDF)*

---

## 1. Executive System Overview

CertiScholar is an institutional credential verification, mathematical consistency auditing, and explainable scholarship allocation platform built for higher-education directorates, university review desks, and institutional scholarship committees.

It unifies multi-layer Role-Based Access Control (RBAC), quarantined malware intake, spatial OCR extraction, human-in-the-loop inline correction, automated percentage and credit-weighted SGPA verification, pluggable issuing-authority verification adapters, deterministic AST scholarship rule evaluation, explainable multi-factor recommendations, direct staff & officer provisioning, and transactional onboarding/security email delivery.

```text
Student Document Intake (M1) ──► Malware Scan & Quarantine (M1) ──► OCR & Raster Engine (M2)
                                                                             │
                                                                             ▼
Consistency Ledger (M6) ◄── 3-Pane Review & Corrections (M5) ◄── Classification Engine (M3/M4)
          │                                                                  │
          ▼                                                                  ▼
Authority Adapters (M7) ──► AST Rule Engine (M8) ──► Explainable Ranking (M9) ──► Audit, Staff & Governance (M10)
```

### Architectural Boundary & Verification Constraint
> [!IMPORTANT]
> **OCR extraction and internal consistency checks do NOT establish document authenticity.**  
> Only an affirmative verification response from an authorised issuing authority registry (e.g., DigiLocker NAD, CBSE Examination Records, or State Revenue e-District Registry) supports an authenticity claim. Automated OCR and arithmetic reconciliation operate strictly as **extraction and consistency assessment**, never as definitive proof of authenticity.

---

## 2. Design System & UI/UX Standards

CertiScholar implements a bespoke **Ink & Seal** editorial GovTech visual system defined in `apps/web/src/styles/tokens.css`:

- **Color Palette & Semantic Tokens:**
  - **Ink Charcoal (`#18181B` / `#0F0F11`):** High-contrast structural shell, dark editorial hero surfaces, navigation rail, and primary headings.
  - **Lens Orange (`#E27335` / `#CC6328`):** Primary interactive actions, focus rings, optical evidence callouts, and bounding highlights.
  - **Indigo (`#3D54C4` / `#2E3F9E`):** Human-in-the-loop verification markers and audited field corrections (`TrustRail: Checked`).
  - **Seal Green (`#0F7A4F` / `#0A6340`):** Reserved strictly for authority-confirmed verification states, successful auth/onboarding confirmation banners, and scholarship award confirmations.
  - **Amber (`#A15F00` / `#8A5300`):** Pending password setup, low extraction confidence (`< 0.80`), SLA warnings, and arithmetic discrepancies.
  - **Crimson (`#C21F3A` / `#A3182E`):** Rejected documents, suspended accounts, quota exhaustion, and destructive actions.
- **Typography Pairing:** **Newsreader** (editorial serif headings), **Inter** (dense high-legibility operational UI), and **JetBrains Mono** (SHA-256 checksums, invite/token codes, scores, and ledger telemetry).
- **Signature Domain Experience:** Includes `TrustRail` provenance ladder, split-screen 3-pane review workspace with 150 DPI PDF previews and bounding boxes, `CalibratedConfidenceMeter` (0.80 human-review threshold), optical magnifying-glass hero simulation (`MarksheetReadingScene`), vertical 10-stage Student Journey Spine (`/timeline`), Command Palette (`⌘K` / `Ctrl+K`), and unified branded authentication shells (`AuthBrandShell`).

---

## 3. Technology Stack & Monorepo Architecture

| Tier | Verified Stack & Dependencies |
| :--- | :--- |
| **Frontend Web (`apps/web`)** | Next.js 15 (`App Router`), React 18.3, TypeScript, Tailwind CSS, Radix UI (`dialog`, `dropdown-menu`, `select`, `tabs`, `tooltip`), Framer Motion, TanStack Query v5, React Hook Form, Zod, `cmdk`, Lucide React, Sonner |
| **Backend REST API (`apps/api`)** | Node.js 20+, Express 4, TypeScript, Mongoose 8, Zod, BullMQ 5, IORedis 5, Winston, Helmet, `express-rate-limit`, CORS, Multer, `file-type`, AWS SDK S3, `bcryptjs`, `jsonwebtoken` |
| **Background Worker (`apps/worker`)** | Node.js, BullMQ 5, Redis (IORedis), Mongoose 8, Winston, Zod |
| **OCR Microservice (`apps/ocr-service`)** | Python 3.10+, FastAPI, Uvicorn, Pydantic, RapidOCR (`rapidocr-onnxruntime` + `onnxruntime`), PyMuPDF (`fitz`), `pypdfium2`, Tesseract OCR (`pytesseract`), `pypdf`, OpenCV, Pillow |
| **Shared Packages (`packages/*`)** | `@certischolar/shared` (TypeScript contracts, Zod validation schemas, OCR wake-retry client & unified extraction/pipeline utilities), `@certischolar/config` |
| **Database, Storage & Queue** | MongoDB / Atlas with GridFS durability + Local / S3 adapters + Redis BullMQ async job queues with inline pipeline fallback |
| **Transactional Email Delivery** | Google Apps Script HTTPS Mail Relay (`EMAIL_RELAY_URL`) + Brevo Transactional Email REST API (`v3/smtp/email`) fallback with branded HTML/plain-text templates |

```text
certischolar/
├── .github/workflows/       # Automated frontend CI/CD (Vercel Hobby deployment)
├── apps/
│   ├── web/                 # Next.js 15 frontend (:3000) — 28 App Router pages
│   ├── api/                 # Express REST API gateway (:4000) — 13 domain route modules
│   ├── worker/              # BullMQ async pipeline worker & health check server
│   └── ocr-service/         # Python FastAPI RapidOCR + PyMuPDF microservice (:8000)
├── packages/
│   ├── shared/              # Shared TypeScript contracts, schemas, RBAC helpers & OCR pipeline utils
│   └── config/              # Shared TypeScript & ESLint configuration
├── infra/redis/             # Local Windows Redis configuration & binaries
├── sample_documents/        # Synthetic sample PDF fixtures for testing
├── .env.example             # Complete environment template (API, Storage, OCR, Relay/Brevo)
├── docker-compose.yml       # Multi-container orchestration setup
├── package.json             # pnpm workspaces + Turborepo orchestration
└── turbo.json
```

---

## 4. Core Functional Modules (M1–M10) & Governance Suite

### Pipeline Modules (M1–M10)
- **M1 — Document Intake & Quarantine:** Magic-byte spoofing check (`file-type`), isolated quarantine staging, ClamAV TCP streaming scanner (`zINSTREAM`) with explicit `ALLOW_MOCK_SCANNER` production guard, GridFS durable storage + HMAC-signed document access URLs.
- **M2 — OCR & Spatial Rendering Engine:** FastAPI microservice on port `8000` with lazy-loaded RapidOCR ONNX runtime, thread/memory bounding for 512MB hosts, EXIF orientation normalization, dark-background inversion handling, Otsu thresholding/deskewing, PyMuPDF 150 DPI preview rendering, and cold-start wake-retry across API & worker.
- **M3 & M4 — Document Classification & Structured Extraction:** Multi-signal classification (`academic_marksheet`, `income_certificate`, `identity_proof`, etc.) plus specialized field extractors (`marksheet`, `income`, `identity`, `admission`, `caste`, `domicile`) with spatial coordinate matching, universal state-board/worded-numeral support, calibrated confidence scoring (`< 0.80` flags human review), and zero-field self-healing.
- **M5 — 3-Pane Human Review Desk:** FIFO triage queue, full-bleed 3-pane workspace (`/documents/:id/review`) with inline PDF iframe/canvas preview, **Human Precedence `1.0`** audited corrections, mandatory justification, and three-way decisions (`REVIEWED`, `REJECTED`, `RETURNED_FOR_CORRECTION`).
- **M6 — Academic Calculation & Consistency Engine:** Independent marks ratio verification rounded to 2 decimals ($\Delta \le 0.05\%$ pass, $\le 0.50\%$ warning, $> 0.50\%$ discrepancy), multi-page university transcript parsing, and credit-weighted SGPA/CGPA reconciliation.
- **M7 — Authorised Verification Adapters:** Pluggable adapters for DigiLocker NAD, CBSE Central Registry, and State Revenue e-District portals, with startup guardrail prohibiting simulated providers in production.
- **M8 — Scholarship Rule Engine & Awards Desk:** Deterministic AST evaluator (`GTE`, `LTE`, `EQ`, `IN`, `NOT_IN`, `BOOLEAN_TRUE`, `BETWEEN`) enforcing precedence (`Human Correction 1.0 > Academic Math 0.98 > Field Extraction 0.80 > Raw OCR`) and Scholarship Officer committee triage (`/scholarships/triage`).
- **M9 — Explainable Recommendations Engine:** Composite ranking across Tier Priority (40%), Rule Match (30%), Document Readiness (15%), Financial Need (10%), and Deadline Urgency (5%) with pass/fail factor breakdown and gap analysis (`/recommendations`).
- **M10 — Journey Timeline, Audit Ledger & Admin Governance:** 10-stage vertical student journey (`/timeline`), immutable append-only Audit Trail Explorer (`/admin/audit`), Rule Builder & Applicant Test Harness (`/admin/rules`), System Health (`/admin/health`), Operational Reports (`/admin/reports`), and 6-surface Admin Configuration (`/admin/configuration`).

### Institutional Staff Governance, Onboarding & Security Email Architecture
- **Direct Officer Provisioning (`/admin/staff` & Configuration -> `Users and access`):** Administrators can directly provision `Verification Officer`, `Scholarship Officer`, and `System Administrator` accounts with Web Crypto CSPRNG 20-character temporary passwords, automatic welcome emails, one-time copyable credential cards, and configurable `mustChangePassword` enforcement.
- **Lifecycle & Session Governance:** Admins can search/filter the live staff directory (`Staff Directory` + KPI summary strip), update roles/departments, issue forced temporary credential resets, suspend/reactivate accounts with immediate refresh-token/session revocation, and self-lockout protection.
- **Single-Use Institutional Invitations (`/register?invite=`):** Admins issue role-scoped invites (`Verification Officer`, `Scholarship Officer` — public `ADMIN` invite escalation blocked) with optional recipient name/email pre-fill, locked email verification on `/register`, atomic single-use redemption, and instant revocation.
- **Forced First-Login Password Rotation (`/force-password-change`):** Edge middleware + auth provider intercept provisioned staff with `mustChangePassword=true` and enforce setting a permanent password before workspace entry.
- **OWASP Password Reset & Transactional Email Service:**
  - `/forgot-password`, `/verify-reset-token`, and `/reset-password` implement cryptographically random 15-minute SHA-256-hashed single-use tokens, uniform anti-enumeration responses, URL token scrubbing into session state, `Referrer-Policy: no-referrer` headers, strict password complexity validation, rate limiting, and full session invalidation upon reset.
  - Reusable server-side mail abstraction supports Google Apps Script HTTPS Relay (`EMAIL_RELAY_URL` + `EMAIL_RELAY_SECRET`) and Brevo REST API (`https://api.brevo.com/v3/smtp/email`) with responsive Charcoal (`#18181B`), Warm Orange (`#E27335`), and White branded templates.

---

## 5. Multi-Layer RBAC & Route Authorization Matrix

CertiScholar enforces **4-tier defense-in-depth**:
1. **Next.js Edge Middleware (`middleware.ts`)** — JWT verification, forced password rotation redirect, and route role checks.
2. **Dashboard Layout Shell (`dashboard-layout.tsx`)** — Immediate client suppression and redirect to `/403` on unauthorized navigation.
3. **Component `<RoleGuard>`** — Fail-closed page wrappers across restricted workspaces.
4. **Express Backend RBAC (`authenticate` + `authorize(...)`)** — Server-side verification on every `/api/v1/*` route.

| Surface / Route Group | Path(s) | Student | Verification Officer | Scholarship Officer | Admin |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Public & Auth Recovery** | `/`, `/trust`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/403` | Public | Public | Public | Public |
| **Mandatory Rotation** | `/force-password-change` | Authenticated | Authenticated | Authenticated | Authenticated |
| **Dashboard & Profile** | `/dashboard`, `/profile` | ✅ | ✅ | ✅ | ✅ |
| **Student Documents & Applications** | `/documents`, `/documents/upload`, `/documents/:id`, `/scholarships`, `/applications`, `/applications/:id`, `/recommendations`, `/timeline` | ✅ | Partial* | Partial* | ✅ |
| **3-Pane Review Desk** | `/documents/:id/review` | ❌ | ✅ | ❌ | ✅ |
| **Awards Desk & Triage** | `/scholarships/triage` | ❌ | ❌ | ✅ | ✅ |
| **Operational Reports** | `/admin/reports` | ❌ | ✅ | ✅ | ✅ |
| **Audit Trail Explorer** | `/admin/audit` | ❌ | ✅ | ❌ | ✅ |
| **Staff Governance & Admin Suite** | `/admin`, `/admin/staff`, `/admin/rules`, `/admin/scholarships`, `/admin/configuration`, `/admin/health` | ❌ | ❌ | ❌ | ✅ |

*\*Verification Officers access document queues (`/documents`); Scholarship Officers view scholarship catalogs and application records.*

### Backend API Endpoint Modules (`/api/v1`)
Mounted in `apps/api/src/routes/index.ts`:
- `/auth` (login, register, refresh, logout, profile, change-password, forgot-password, verify-reset-token, reset-password, invitations)
- `/admin/staff` (staff directory, direct officer provisioning, status suspension/reactivation, role/department update, temp credential reset)
- `/documents`, `/reviews`, `/academic`, `/verification`
- `/scholarships`, `/applications`, `/recommendations`
- `/timeline`, `/audit`, `/reports`, `/notifications`

---

## 6. Getting Started & Local Setup

### Prerequisites
- **Node.js**: `>= 20.x`
- **pnpm**: `10.x` (`packageManager: pnpm@10.15.1`)
- **Python**: `>= 3.10` with `pip`
- **MongoDB**: Local (`127.0.0.1:27017`) or MongoDB Atlas URI
- **Redis**: Local Redis server (`127.0.0.1:6379`) or `REDIS_URL`

### 1. Environment Configuration
Copy `.env.example` to `.env` (and configure `apps/api/.env` + `apps/web/.env.local` for workspace dev if needed):

```env
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/certischolar
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
API_PORT=4000
WEB_URL=http://localhost:3000
API_URL=http://localhost:4000/api/v1
JWT_ACCESS_SECRET=<generate-32plus-char-secret>
JWT_REFRESH_SECRET=<generate-32plus-char-secret>
STORAGE_PROVIDER=local
STORAGE_LOCAL_PATH=./storage
SCANNER_PROVIDER=mock
OCR_SERVICE_URL=http://127.0.0.1:8000
FRONTEND_URL=http://localhost:3000

# Transactional Email (Google Apps Script HTTPS Relay or Brevo REST API)
EMAIL_RELAY_URL=<apps-script-web-app-exec-url>
EMAIL_RELAY_SECRET=<shared-relay-secret>
BREVO_API_KEY=<optional-brevo-v3-api-key>
BREVO_SENDER_NAME=CertiScholar
BREVO_SENDER_EMAIL=your-verified-sender@example.com
```

### 2. Install & Build

```bash
pnpm install
pip install -r apps/ocr-service/requirements.txt
pnpm run build
pnpm --filter @certischolar/api seed
```

### 3. Run All Services

```bash
# Terminal 1: Redis
redis-server

# Terminal 2: Python OCR Microservice (Port 8000)
python -m uvicorn app.main:app --app-dir apps/ocr-service --host 127.0.0.1 --port 8000

# Terminal 3: API + Worker + Web Dev
pnpm run dev:all
```

### 4. Seeded Development Personas (`apps/api/src/scripts/seed.ts`)

| Role | Email | Default Seed Password |
| :--- | :--- | :--- |
| **Student** | `student@certischolar.com` | `Student@123` |
| **Verification Officer** | `officer@certischolar.com` | `Officer@123` |
| **Scholarship Officer** | `scholarship@certischolar.com` | `Scholarship@123` |
| **Administrator** | `admin@certischolar.com` | `Admin@123` |

---

## 7. Automated Test Verification Suite (256 / 256 Tests Passing)

Every test suite across the Node/TypeScript monorepo (`pnpm test`) and the Python FastAPI OCR microservice (`pytest`) passes at **100%** with zero skipped or failing assertions:

```bash
# Run full JavaScript/TypeScript monorepo test suite (Vitest via Turborepo)
pnpm test

# Run Python OCR microservice test suite (Pytest)
python -m pytest apps/ocr-service/tests -v

# Run frontend TypeScript typecheck
pnpm --filter @certischolar/web typecheck
```

### Verified Automated Test Breakdown

| Workspace / Service | Runner | Suites / Files | Verified Test Cases | Status |
| :--- | :--- | :---: | :---: | :---: |
| `@certischolar/api` | Vitest 2.1 | **14 files** (`m1`–`m10`, `notifications`, `scanner-config`, `email-password-reset`, `staff-onboarding`) | **130 passed** | ✅ 100% Pass |
| `@certischolar/worker` | Vitest 2.1 | **10 files** (scanners, local storage, classifier, normalizers, field extractor, BullMQ processors) | **64 passed** | ✅ 100% Pass |
| `@certischolar/web` | Vitest 2.1 | **3 files** (`rbac.test.ts`: 16, `presentation.test.ts`: 21, `format.test.ts`: 12) | **49 passed** | ✅ 100% Pass |
| **`pnpm test` (Vitest Subtotal)** | **Turborepo** | **27 files** | **243 tests passed** | **✅ 100% Pass** |
| `apps/ocr-service` | Pytest 9.2 | **3 files** (`test_health.py`: 1, `test_ocr_api.py`: 10, `test_preprocessor.py`: 2) | **13 passed** | ✅ 100% Pass |
| **Platform Total** | **All Services** | **30 Test Suites** | **256 / 256 Tests** | **✅ 100% Pass** |

---

## 8. Contributors

- **Vaibhav Tyagi** (`thevaibhavtyagi`) — Platform Architecture, Core Pipeline Modules, Staff Governance, OWASP Auth/Reset & Email Infrastructure, UI/UX Engineering
- **Parmeet Kaur** (`parmeetkxur`) — Document Pipeline Resilience, Extractors & Scanners, Inline Fallbacks, Theme & UX Refinements, OCR Memory/Thread Tuning
- **Meetr** — Storage Adapter Durability, Render/Vercel Deployment Tooling, Worker Health Endpoints, Package Resolution & CI Automation

---

## 9. License

This project is licensed under the MIT License.
