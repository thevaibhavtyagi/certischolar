# CertiScholar

> **Enterprise OCR-Based Academic Document Intake, Verification and Explainable Scholarship Allocation Platform**  
> *Architectural Track: Next.js 15 (App Router) + Node.js + Express.js / Fastify + TypeScript + MongoDB + Redis + BullMQ + Python FastAPI (Tesseract OCR & PyMuPDF)*  
> *Built strictly in accordance with the 106-Page CertiScholar UI/UX & Frontend Implementation Blueprint (v1.0, 17 Nov 2026)*

---

## 1. Executive System Overview

CertiScholar is a mission-critical, enterprise-grade educational credential verification and explainable scholarship allocation platform engineered for universities, state scholarship directorates, and institutional verifiers. 

The platform guarantees rigorous data integrity, audited human-in-the-loop review, automated consistency checking, pluggable registry verification, AST rule engine evaluation, and multi-tier role-based access control (RBAC).

```text
Student Document Intake (M1) ──► Antivirus Quarantine (M1) ──► OCR Extraction (M2)
                                                                     │
                                                                     ▼
Consistency Ledger (M6) ◄── Inline Field Corrections (M5) ◄── Document Classification (M3)
          │                                                          │
          ▼                                                          ▼
Authority Adapters (M7) ──► Rule Engine (M8) ──► Explainable AI Ranking (M9) ──► Governance & Audit (M10)
```

### Architectural Boundary & Verification Constraint
> [!IMPORTANT]
> **OCR and internal consistency checks do NOT establish document authenticity.**  
> Only an authentic, affirmative verification response from an authorised issuing authority (e.g., DigiLocker NAD, CBSE Central Registry, or State Revenue Tahsildar Registry) can support an authenticity claim. Document extraction and arithmetic checks operate strictly as **extraction and consistency assessment**, never as definitive proof of authenticity.

---

## 2. Enterprise Design System & UI/UX Standards

CertiScholar features a custom, high-density design system adhering to the *CertiScholar UI/UX Implementation Blueprint*:

- **Color Palette & Semantic Tokens:**
  - **Lens Teal (`#0E7C86` / Lens-600):** Primary brand accent, focus states, interactive highlights.
  - **Ink Navy (`#0E1F38` / Ink-900):** Deep brand shell, navigation rails, high-contrast typography.
  - **Seal Green (`#047857` / Seal-700):** Official affirmative verification and award state tokens.
  - **Amber (`#B45309` / Amber-700):** Review pending, SLA aging, and action-required indicators.
  - **Crimson (`#B91C1C` / Crimson-700):** Hard failure, quota exhaustion, and rejection states.
- **Typography Pairing:**
  - **Display / Editorial:** *Newsreader* (optical size font, warm academic gravitas for headings).
  - **Interface / Body:** *Inter* (high legibility at 11px–14px data density).
  - **Telemetry / Code / Diff:** *JetBrains Mono* (strict monospace alignment for scores, IDs, and SHA-256 hashes).
- **The 12 Signature Blueprint Animations:**
  1. `Scan Beam` — Laser scan raster effect on uploaded credentials.
  2. `Trust Ladder Step-Up` — Dynamic visual progression from unverified to authority-attested.
  3. `Pipeline Strip Progress Pulse` — 4-stage active status indicator with animated glow.
  4. `Match Score Ring` — Radial conic gradient matching score ring ($0 \dots 100\%$).
  5. `Evidence Tether` — SVG cubic bezier curve connecting field cards to canvas bounding boxes.
  6. `Calibrated Confidence Meter` — Color-calibrated gauge with 0.80 review threshold tick.
  7. `Correct & Commit Inline Editor` — Audited correction dialog with mandatory justification.
  8. `Consistency Ledger Row Highlight` — Arithmetic discrepancy reconciliation ledger.
  9. `Authority Seal Press` — Embossed stamp animation upon affirmative registry verification.
  10. `Multi-Segment Quota Gauge` — Awarded, reserved, and remaining budget capacity visualization.
  11. `Application Decision Workspace` — Full-bleed split-screen candidate dossier and decision desk.
  12. `Journey Spine Step Pulse` — 10-stage vertical student journey narrative timeline.

---

## 3. Technology Stack & Monorepo Architecture

| Tier | Technologies |
| :--- | :--- |
| **Frontend Web** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Radix UI, Framer Motion, TanStack Query v5, Lucide React, Sonner |
| **Backend REST API** | Node.js, Express.js / Fastify, TypeScript, Mongoose, Zod, BullMQ, IORedis, Winston, Helmet, CORS, Multer, `file-type`, bcryptjs, jsonwebtoken |
| **Background Processing** | Node.js, BullMQ, Redis 7, Winston, Mongoose |
| **OCR Microservice** | Python 3.11, FastAPI, Uvicorn, Tesseract OCR (`pytesseract`), PyMuPDF (`fitz`), Pillow |
| **Database** | MongoDB 6.0+ (Local / Atlas) with GridFS |
| **Caching & Queues** | Redis 7 (BullMQ async processing pipelines with exponential backoff retries) |
| **Security & Storage** | ClamAV TCP streaming socket, isolated quarantine partitions, HMAC-signed private access URLs |

```text
CertiScholar/
├── apps/
│   ├── web/           # Next.js 15 App Router Frontend (:3000)
│   ├── api/           # REST API Service (:4000)
│   ├── worker/        # BullMQ Background Processing Worker
│   └── ocr-service/   # Python FastAPI OCR Microservice (:8000)
├── packages/
│   ├── shared/        # Shared types, enums, Zod schemas, API contracts
│   └── config/        # Shared tsconfig and ESLint configurations
├── infra/
│   └── redis/         # Redis configuration & Windows binaries
├── sample_documents/  # Synthetic test PDF fixtures
└── README.md
```

---

## 4. Implemented Modules (M1 — M10)

### M1: Secure Document Intake & Antivirus Quarantine
- Deep magic-byte inspection via `file-type` to detect MIME spoofing.
- Staged in isolated quarantine partitions with ClamAV TCP streaming scanning (`zINSTREAM`).
- SHA-256 deduplication and time-limited HMAC-signed URLs (60-minute expiry).

### M2: OCR & Text Extraction Engine
- High-performance FastAPI Python microservice running on port `8000`.
- Automatic dark-mode inversion detection, Otsu adaptive thresholding, deskewing, and 300 DPI rasterization.
- Extracts spatial token bounding boxes `(x, y, width, height)` and word-level confidence ratings.

### M3: Document Classification & Quality Assessment
- Multi-signal evidence scoring across document headers, layouts, and institutional seals.
- Covers Academic Marksheets, Income Certificates, and Identity Proofs (Aadhaar / Voter ID).
- Audited role-gated manual override for Verification Officers.

### M4: Structured Field Extraction & Calibrated Confidence
- Specialized extractors (`MarksheetExtractor`, `IncomeExtractor`, `IdentityExtractor`).
- Normalizes ISO dates, INR currency amounts, and percentages.
- Computes calibrated field confidence ($0.0 \dots 1.0$) and flags values below 0.80 for mandatory human review.

### M5: Human Review Desk & 3-Pane Review Workspace
- Full-bleed 3-pane verification workspace (`/documents/:id/review`) with synchronized pan/zoom canvas.
- Signature Animation 5 Evidence Tether SVG connecting field cards to document bounding boxes.
- Three-way decisions: Approve (`REVIEWED`), Reject (`REJECTED`), and Return for Correction (`RETURNED_FOR_CORRECTION`).

### M6: Academic Calculation & Consistency Engine
- Recomputes total marks, maximum marks, and overall percentage rounded strictly to 2 decimal places.
- Evaluates discrepancy variance ($\Delta \le 0.05\%$ PASS, $\le 0.50\%$ WARNING, $> 0.50\%$ FAIL).
- UGC credit-weighted SGPA/CGPA aggregation and cross-record progression checks.

### M7: Authorised Document Verification Adapters
- Pluggable connectors for DigiLocker NAD, CBSE Central Registry, and State Revenue Department Tahsildar portals.
- Strict production guardrail: blocks startup if simulated adapters are detected in production environments.
- Honest availability reporting: routes to audited manual attestation when external registries are offline.

### M8: Scholarship Rule Engine & Eligibility Evaluation
- Deterministic AST rule engine supporting `GTE`, `LTE`, `EQ`, `IN`, `NOT_IN`, `BOOLEAN_TRUE`, and `BETWEEN`.
- Authoritative value precedence: Human Correction ($1.0$) > Academic Math ($0.98$) > Field Extraction ($0.80$) > Raw OCR.
- Strict missing data handling: unprovided data is never assumed to be 0.
- Scholarship Officer Awards Desk (`/scholarships/triage`) with capacity cards and batch award mode.

### M9: Explainable Scholarship Recommendation Engine
- Deterministic composite scoring: Tier Priority (40%), M8 Rule Match (30%), Document Readiness (15%), Financial Need (10%), Deadline Urgency (5%).
- 8-category match taxonomy (`STRONG_MATCH`, `POTENTIAL_MATCH`, `REQUIRES_DOCUMENT_REVIEW`, `NOT_ELIGIBLE`, etc.).
- Deep Factor Explainability modal detailing criteria pass/fail reasons and gap analysis.

### M10: Application Timeline, Governance & Audit Trail
- 10-stage vertical journey spine (`/timeline`) with role-based privacy masking.
- Read-only append-only Audit Trail Explorer (`/admin/audit`) with expandable before/after diffs and redacted secrets.
- Administrator Governance Dashboard (`/dashboard`, `/admin`) featuring 4 operating numbers, system pulse, throughput curve, and No-Code Rule Builder & Test Harness (`/admin/rules`).
- Unified Configuration Suite (`/admin/configuration`, `/admin/health`) across 6 institutional surfaces.

---

## 5. Multi-Layer RBAC & Security Architecture

CertiScholar implements a 4-tier defense-in-depth model that eliminates client-side URL bypasses:

```text
[Incoming Request]
       │
       ▼
[Layer 1: Edge Middleware] ────────► Cryptographic JWT decoding & route permission check
       │
       ▼
[Layer 2: Dashboard Layout] ───────► Suppresses child mounting & redirects to 403 on client bypass
       │
       ▼
[Layer 3: Page RoleGuard] ─────────► Component-level fail-closed protection
       │
       ▼
[Layer 4: Backend REST API] ───────► Strict Fastify authorize(UserRole...) middleware
```

### Route Authorization Matrix

| Surface | Path | Student | Verification Officer | Scholarship Officer | Admin |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Student Workspace** | `/dashboard`, `/documents`, `/documents/upload` | ✅ | ❌ | ❌ | ✅ |
| **Recommendations & Journey** | `/recommendations`, `/timeline` | ✅ | ❌ | ❌ | ✅ |
| **3-Pane Review Desk** | `/documents/:id/review` | ❌ | ✅ | ❌ | ✅ |
| **Awards Desk & Triage** | `/scholarships/triage`, `/applications/:id` | ❌ | ❌ | ✅ | ✅ |
| **Governance & Rules** | `/admin`, `/admin/rules`, `/admin/configuration` | ❌ | ❌ | ❌ | ✅ |
| **Audit Trail Explorer** | `/admin/audit` | ❌ | ✅ | ❌ | ✅ |
| **Operational Reports** | `/admin/reports` | ❌ | ✅ | ✅ | ✅ |

---

## 6. Getting Started & Running Locally

### Prerequisites
- **Node.js**: `>= 20.x`
- **pnpm**: `>= 9.x`
- **Python**: `>= 3.10` with `pip`
- **Redis Server**: `127.0.0.1:6379`
- **MongoDB**: `127.0.0.1:27017`
- **Tesseract OCR**: Installed locally

### 1. Environment Configuration
Create `.env` in repository root:
```env
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/certischolar
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
API_PORT=4000
WEB_URL=http://localhost:3000
API_URL=http://localhost:4000/api/v1
JWT_ACCESS_SECRET=certischolar-development-access-secret-key-32chars
JWT_REFRESH_SECRET=certischolar-development-refresh-secret-key-32chars
STORAGE_PROVIDER=local
STORAGE_LOCAL_PATH=./storage
SCANNER_PROVIDER=mock
OCR_SERVICE_URL=http://127.0.0.1:8000
```

### 2. Install Dependencies & Build
```bash
# 1. Install Node.js monorepo dependencies
pnpm install

# 2. Install Python OCR microservice dependencies
pip install -r apps/ocr-service/requirements.txt

# 3. Build shared packages
pnpm run build
```

### 3. Launch Development Daemons
```bash
# Terminal 1: Redis Daemon
redis-server

# Terminal 2: Python OCR Microservice (Port 8000)
python -m uvicorn app.main:app --app-dir apps/ocr-service --host 127.0.0.1 --port 8000

# Terminal 3: REST API Server (Port 4000)
pnpm --filter @certischolar/api dev

# Terminal 4: BullMQ Background Worker
pnpm --filter @certischolar/worker dev

# Terminal 5: Next.js Web Frontend (Port 3000)
pnpm --filter @certischolar/web dev
```

---

## 7. Verified Test Accounts & URLs

| Role | Email | Password | Primary Accessible URLs |
| :--- | :--- | :--- | :--- |
| **Student** | `student@certischolar.com` | `Password123!` | `/dashboard`, `/documents`, `/documents/upload`, `/recommendations`, `/timeline` |
| **Verification Officer** | `officer@certischolar.com` | `Password123!` | `/dashboard`, `/documents` (Triage), `/documents/:id/review`, `/admin/reports` |
| **Scholarship Officer** | `scholarship@certischolar.com` | `Password123!` | `/dashboard`, `/scholarships`, `/scholarships/triage`, `/applications/:id` |
| **Administrator** | `admin@certischolar.com` | `Admin@123` | `/dashboard`, `/admin/audit`, `/admin/rules`, `/admin/configuration`, `/admin/health` |

---

## 8. Automated Test Suite (194 / 194 Tests Passing)

Execute the full monorepo test suite across all services:

```bash
# Run tests across all workspace packages via Turbo
pnpm test

# Run TypeScript typechecks
pnpm --filter @certischolar/web typecheck
```

### Monorepo Test Summary

| Package | Test Files | Tests | Status |
| :--- | :--- | :--- | :--- |
| `@certischolar/web` | `rbac.test.ts`, `presentation.test.ts`, `format.test.ts` | **48 passed** | ✅ 100% Pass |
| `@certischolar/api` | `m1` through `m10`, `notifications` (11 test files) | **90 passed** | ✅ 100% Pass |
| `@certischolar/worker` | BullMQ processors, scanners, classifiers, normalizers (10 files) | **56 passed** | ✅ 100% Pass |
| **Total Automated Suite** | **24 Test Suites** | **194 Tests** | **✅ 100% Pass Rate** |

---

## 9. License

This project is licensed under the MIT License.
