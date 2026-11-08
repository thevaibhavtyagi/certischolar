# CertiScholar

> **OCR-Based Academic Document Intake, Verification and Scholarship Allocation Platform.**  
> *Track J Architecture: Next.js 15 (App Router) + Node.js + Express + TypeScript + MongoDB + Redis + BullMQ + Python FastAPI (Tesseract OCR)*

---

## 1. Project Overview

CertiScholar is an enterprise-grade document intake, quarantine, optical character recognition (OCR), classification, structured field extraction, human review, academic consistency, external authority verification, scholarship eligibility evaluation, explainable recommendation, and governance reporting platform designed for educational institutions, state scholarship boards, and government credential verifiers.

The platform provides a complete end-to-end pipeline:
1. **Secure Document Intake (M1):** Ingests files into isolated quarantine holding partitions with magic-byte MIME validation, SHA-256 deduplication, ClamAV antivirus scanning, and time-limited HMAC-signed storage URLs.
2. **OCR & Text Extraction (M2):** Extracts digital and scanned text tokens, spatial bounding boxes, and per-token confidence metrics using a dedicated Python FastAPI microservice.
3. **Document Classification (M3):** Categorizes credentials into Academic Marksheets, Income Certificates, and Identity Proofs using multi-signal evidence scoring with authorized human override capabilities.
4. **Structured Field Extraction (M4):** Normalizes dates, currency amounts, percentages, and marks with calibrated confidence scores and bounding box coordinates.
5. **Human Review & Correction Desk (M5):** Side-by-side interactive verification canvas enabling officers to perform audited inline field corrections and 3-way decisions (Approve, Reject, Return for Correction).
6. **Academic Calculation & Consistency Engine (M6):** Recomputes marks, percentages (2-decimal precision), credit-weighted SGPA/CGPA, tolerance-based discrepancy detection, and cross-record chronological timeline checks.
7. **External Authority Verification Adapter (M7):** Pluggable registry connectors for DigiLocker NAD, CBSE Central Board, and State Revenue Department Tahsildar registries with strict production guardrails.
8. **Scholarship Rule Engine & Eligibility Evaluation (M8):** Deterministic AST rule operators (`GTE`, `LTE`, `EQ`, `IN`, `BOOLEAN_TRUE`, `BETWEEN`), strict authoritative value precedence (`M5 > M6 > M4`), non-fabrication of missing data, student discovery catalog, and scholarship officer award triage desk.
9. **Explainable Scholarship Recommendation Engine (M9):** Multi-factor deterministic scoring (Tier Priority 40%, M8 Criteria 30%, Document Readiness 15%, Financial Need 10%, Deadline Urgency 5%), 8-category match taxonomy, deep explainability factor drawer, side-by-side comparison matrix, and on-demand refresh pipeline.
10. **Application Timeline, Audit Trail & Reporting (M10):** Chronological multi-stage lifecycle timeline (`/timeline`), immutable append-only compliance audit trail explorer (`/admin/audit`), server-side MongoDB operational aggregations and executive analytics dashboard (`/admin/reports`), and official awarded recipient roster CSV export.

### Architectural Boundary & Verification Constraint
> [!IMPORTANT]
> **OCR and internal consistency checks do NOT establish document authenticity.**  
> Only an authentic, affirmative verification response from an authorised issuing authority or trusted credential provider can support an authenticity claim.  
> Document extraction and text analysis operate strictly as **extraction and consistency assessment**, never as proof of authenticity.

---

## 2. Technology Stack (Track J)

| Tier | Technologies |
| :--- | :--- |
| **Frontend Web** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Radix UI, Framer Motion, TanStack Query v5, Lucide React, Sonner |
| **Backend REST API** | Node.js, Express.js, TypeScript, Mongoose, Zod, BullMQ, IORedis, Winston, Helmet, CORS, Multer, `file-type`, bcryptjs, jsonwebtoken |
| **Background Worker** | Node.js, BullMQ, Redis, Winston, Mongoose |
| **OCR Microservice** | Python 3.11, FastAPI, Uvicorn, Tesseract OCR (`pytesseract`), PyMuPDF (`fitz`), Pillow |
| **Database** | MongoDB 6.0+ (Local / Atlas) |
| **Cache & Job Queues** | Redis 7 (BullMQ async processing pipelines with exponential backoff retries) |
| **Security & Storage** | ClamAV TCP streaming socket, isolated quarantine holding area, HMAC-signed private access URLs |

---

## 3. Monorepo Architecture

The platform is structured as a `pnpm` workspace monorepo:

```text
CertiScholar/
├── apps/
│   ├── web/           # Next.js 15 App Router Frontend (:3000)
│   ├── api/           # Express.js REST API Service (:4000)
│   ├── worker/        # BullMQ Background Processing Worker
│   └── ocr-service/   # Python FastAPI OCR Microservice (:8000)
├── packages/
│   ├── shared/        # Shared types, enums, Zod schemas, API contracts
│   └── config/        # Shared tsconfig and ESLint configurations
├── infra/
│   └── redis/         # Redis configuration files
├── sample_documents/  # Synthetic test PDF fixtures
├── docker-compose.yml # Container configurations for Redis and ClamAV
├── package.json       # Root scripts and Turbo pipelines
└── README.md
```

---

## 4. Implemented Modules (M1 — M10)

### Module M1: Secure Document Intake & Antivirus Quarantine
- **Magic-Byte Inspection:** Enforces deep content inspection via `file-type` to detect MIME spoofing and extension discrepancies.
- **Fail-Closed Antivirus Staging:** New uploads are staged in an isolated quarantine partition and scanned via ClamAV streaming TCP socket (`zINSTREAM`).
- **Private Storage:** Clean files transition to private storage partitions with time-limited HMAC-signed URLs.
- **SHA-256 Deduplication:** Prevents duplicate uploads of identical files by the same user.
- **Immutable Audit Logging:** Append-only audit collection records every upload, quarantine transition, access request, and status change.

### Module M2: OCR & Text Extraction Engine
- **Dedicated Python OCR Service:** High-performance FastAPI service running on port `8000`, leveraging `pytesseract` and PyMuPDF (`fitz`).
- **Multi-Scale Image & PDF Preprocessing:** Intelligent preprocessor featuring automatic inversion detection for dark-mode and blue-print credentials, Otsu adaptive thresholding, deskewing, and 300 DPI multi-page rasterization.
- **Multi-Page & Image Processing:** Supports rasterization of digital and scanned multi-page PDF documents as well as image formats (JPEG, PNG).
- **Spatial Token Coordinates:** Extracts page dimensions, line-level and word-level text, confidence ratings, and normalized bounding boxes (`x`, `y`, `width`, `height`).
- **Asynchronous Pipeline Integration:** Clean M1 documents are enqueued into BullMQ `document.ready-for-ocr`. Workers handle extraction with 3-attempt backoff retries.
- **Interactive OCR Viewer:** Frontend modal displaying full extracted text, per-page token views, confidence metrics, and one-click copy/retry capabilities.

### Module M3: Document Classification & Quality Assessment Engine
- **Rule- & Evidence-Based Classifier:** Multi-signal evidence scoring across document headers, institution keywords, layout zones, and user-declared categories.
- **Category Coverage:** Accurately classifies Academic Marksheets/Transcripts, Income Certificates, and Identity Documents (Aadhaar / Voter ID / Passport).
- **Confidence Scoring & Ambiguity Detection:** Assigns deterministic confidence percentages and flags low-confidence or conflicting evidence for manual review.
- **Manual Officer Override:** Role-gated override capability (`VERIFICATION_OFFICER`, `ADMIN`) allowing officers to reclassify documents with mandatory audit justification.
- **Extraction Profile Resolution:** Maps verified categories to structured schema extraction profiles for downstream processing.
- **Classification Modal & UI Badges:** Live status chips and classification detail drawer showing evidence breakdown, alternative predictions, and override workflows.

### Module M4: Structured Field Extraction & Confidence Scoring Engine
- **Profile-Driven Architecture:** Routes documents dynamically to specialized extractors (`MarksheetExtractor`, `IncomeExtractor`, `IdentityExtractor`, `GenericExtractor`) based on the assigned extraction profile.
- **Typed Value Normalizers:** Normalizes dates into ISO `YYYY-MM-DD`, currency amounts into INR numeric values, percentages, and cleaned text.
- **Spatial Bounding Box Mapping:** Computes normalized bounding boxes `(x, y, width, height)` by correlating extracted values with matching OCR word tokens.
- **Calibrated Field Confidence:** Combines OCR token confidences, regex pattern fidelity, and schema type constraints into an explainable confidence score ($0.0 \dots 1.0$).
- **Mathematical Consistency Pre-Check:** Recomputes marks ratios (`total_marks_obtained / maximum_marks * 100`) against printed percentage tokens to detect internal discrepancies.
- **Fail-Closed Escalation:** Automatically routes documents to `REVIEW_PENDING` if mandatory fields are missing, confidence is below profile thresholds, or arithmetic discrepancies are detected.
- **Interactive Field Viewer:** Frontend component rendering extracted fields with bounding box indicators, confidence chips, and direct side-by-side verification.

### Module M5: Human Review & Correction Desk
- **Interactive Review Workspace & Real Document Overlay:** Full side-by-side verification interface rendering the real rasterized document artifact page synchronized with interactive SVG bounding box highlights, hover tooltips, and pan/zoom controls.
- **Audited Inline Field Corrections:** Verification Officers can correct misread optical characters and numbers with mandatory justification; raw OCR values are preserved for complete audit lineage.
- **Structured Three-Way Review Decisions:** Supports Approve (`REVIEWED`), Reject (`REJECTED`) with formal rejection reasons, and Return for Correction (`RETURNED_FOR_CORRECTION`) with detailed student instructions.
- **Student Resubmission Flow:** Returns flagged documents to student applicants for replacement upload, seamlessly restarting the secure quarantine and verification pipeline.
- **Immutable Review Audit Trail:** Emits `DOCUMENT_FIELD_CORRECTED`, `DOCUMENT_REVIEW_APPROVED`, `DOCUMENT_REVIEW_REJECTED`, and `DOCUMENT_REVIEW_RETURNED` events into MongoDB.

### Module M6: Academic Calculation & Consistency Engine
- **Arithmetic Recomputation:** Independently recomputes total marks, maximum marks, and overall percentage rounded strictly to 2 decimal places from individual subject marks.
- **Discrepancy Severity Tiers:** Evaluates variance ($\Delta$) between printed and recomputed marks ($\le 0.05\%$ PASS, $\le 0.50\%$ WARNING, $> 0.50\%$ FAIL/Discrepancy Flagged).
- **Credit-Weighted SGPA/CGPA:** Implements UGC credit-weight aggregation based on validated course credits and grade points without synthesizing unstated values.
- **Subject Reconciliation & Division Alignment:** Reconciles individual subject passing criteria and validates stated 1st/2nd/3rd division classifications.
- **Cross-Document Academic Progression:** Verifies chronological educational timelines ($\text{Year}_{10} < \text{Year}_{12} < \text{Year}_{\text{Degree}}$) and candidate name uniformity across multi-document dossiers.
- **Value Precedence Enforcement:** Feeds M5 human-corrected values into the calculation engine with highest precedence ($1.0$ confidence), falling back to M4 extractions and raw OCR tokens.
- **Academic Calculation Modal:** Production-grade multi-tab modal displaying arithmetic summaries, subject breakdowns, authoritative value lineages, and consistency rule evaluations.

### Module M7: Authorised Document Verification Adapter Layer
- **Pluggable Multi-Provider Architecture:** Centralized `IVerificationAdapter` interface routing verification requests dynamically to DigiLocker NAD, CBSE Examination Board registries, and State Revenue Department portals.
- **Strict Production Security Guardrail:** Prevents startup or execution in production if mock or simulated verification adapters are registered (`FatalGuardrail`).
- **Authoritative Data Lineage:** Verification payloads prioritize M5 human officer corrections over M4 automated extractions and raw M2 OCR tokens.
- **Honest Availability Reporting:** Reports status `UNAVAILABLE` or routes to audited `MANUAL_OFFICER_ATTESTATION` when external registries are unconfigured or offline, eliminating deceptive claims of automated authority verification.
- **Persistent UI Simulation Warning:** Any response originating from simulated test adapters displays an unambiguous warning badge: `SIMULATED TEST DATA - NOT AUTHENTIC`.
- **Claims Comparison Matrix:** Side-by-side discrepancy table comparing document extracted values against authority-returned values with cryptographic signature hashes.

### Module M8: Scholarship Rule Engine & Eligibility Evaluation
- **Deterministic AST Operators:** Controlled rule evaluation supporting `GTE`, `LTE`, `EQ`, `NEQ`, `IN`, `NOT_IN`, `BOOLEAN_TRUE`, `CONTAINS`, and `BETWEEN`.
- **Authoritative Data Precedence:** Ingestion respects strictly: M5 Human Correction ($1.0$) > M6 Recomputed Academic Math ($0.98$) > M4 Field Extraction ($0.80$) > M2 Raw OCR.
- **Strict Missing Data Policy:** Missing household income or marks are never assumed to be 0; they trigger `MISSING_DATA` and `INCOMPLETE` with actionable upload guidance.
- **Full Application Lifecycle:** End-to-end status transitions across `SUBMITTED`, `UNDER_REVIEW`, `ELIGIBLE`, `INELIGIBLE`, `AWARDED`, and `REJECTED`.
- **Student Discovery & Application Tracker:** Searchable catalog (`/scholarships`) with real-time eligibility evaluation chips and application progress tracking.
- **Scholarship Officer Award Desk:** Dedicated triage console (`/scholarships/triage`) with rule evaluation breakdowns, funding cap counters, and award approval workflows.
- **Admin Rule Builder & Sandbox:** Interactive modal allowing administrators to configure rules and test hypothetical candidate profiles before publishing.

### Module M9: Explainable Scholarship Recommendation Engine
- **Multi-Factor Ranking Formula:** Deterministic composite scoring balancing Tier Priority ($40\%$), M8 Rule Match ($30\%$), Document Readiness ($15\%$), Financial Need ($10\%$), and Deadline Urgency ($5\%$).
- **8-Category Taxonomy:** Granular classification into `STRONG_MATCH`, `POTENTIAL_MATCH`, `REQUIRES_DOCUMENT_REVIEW`, `REQUIRES_VERIFICATION`, `INCOMPLETE_DOCUMENTS`, `ALREADY_APPLIED`, `NOT_ELIGIBLE`, and `DEADLINE_CLOSED`.
- **Strict Non-Overriding Policy:** A high match score can never bypass an M8 ineligibility ruling; failed mandatory criteria strictly mark the opportunity as `NOT_ELIGIBLE`.
- **Deep Factor Explainability Drawer:** Multi-tab inspection drawer detailing verified matching factors with data source badges, pending officer/registry checks, and direct 1-click action links.
- **Side-by-Side Comparison Matrix:** Compares up to 3 selected scholarship schemes across 10 operational and financial dimensions.
- **On-Demand Refresh & Caching:** 30-minute Redis/MongoDB cache with manual refresh triggers emitting immutable audit ledger entries.
- **Student AI Recommendations Hub:** Dedicated student surface (`/recommendations`) with dynamic filtering and sorting.

### Module M10: Application Timeline, Audit Trail & Reporting
- **Unified Multi-Stage Application Timeline:** Chronological narrative (`/timeline`) synthesizing events across document intake, antivirus quarantine, OCR extraction, human review, academic verification, authority checks, and scholarship awards.
- **5-Step Visual Progress Bar:** Interactive lifecycle pipeline tracking Intake $\to$ OCR & Review $\to$ Registry Check $\to$ Application Queue $\to$ Award Decision.
- **Role-Based Privacy Masking:** Strips internal officer notes and restricts access strictly to the authenticated student owner (`req.user.id`).
- **Immutable Compliance Audit Trail Explorer:** Append-only governance ledger (`/admin/audit`) guarded by Mongoose hooks blocking updates and deletions, featuring multi-dimensional filtering, metadata inspector, and CSV/JSON compliance exports.
- **Operational Reporting & Analytics Dashboard:** Real-time executive dashboard (`/admin/reports`) powered by server-side MongoDB aggregations for high-level KPIs, application funnel stages, document intake health, registry confidence rates, and officer turnaround.
- **Scholarship Quota & Capacity Table:** Live state budget utilization tracking committed vs. allocated grant caps.
- **Official Awardee Disbursement Roster:** One-click CSV export generating compliant recipient rosters with sanitized string escaping.

---

## 5. Getting Started & Running Locally

### Prerequisites
- **Node.js**: `>= 20.x`
- **pnpm**: `>= 9.x`
- **Python**: `>= 3.10` with `pip`
- **Redis Server**: Running on port `6379`
- **MongoDB**: Running on port `27017`
- **Tesseract OCR**: Installed locally (or via system package manager)

### 1. Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Ensure configuration matches your local environment:
```env
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/certischolar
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

### 2. Install Dependencies
```bash
# Install Node.js workspace dependencies
pnpm install

# Install Python OCR service dependencies
pip install -r apps/ocr-service/requirements.txt
```

### 3. Build Shared Packages
```bash
pnpm run build
```

### 4. Start Development Services
Run each service in separate terminal sessions:

```bash
# Terminal 1: Redis Server
redis-server

# Terminal 2: Python FastAPI OCR Service (Port 8000)
python -m uvicorn app.main:app --app-dir apps/ocr-service --host 127.0.0.1 --port 8000

# Terminal 3: Express API Server (Port 4000)
pnpm --filter @certischolar/api dev

# Terminal 4: BullMQ Background Worker
pnpm --filter @certischolar/worker dev

# Terminal 5: Next.js Frontend (Port 3000)
pnpm --filter @certischolar/web dev
```

---

## 6. Verified Localhost URLs & Test Accounts

### Web Application URLs (Frontend)
- **Enterprise Landing Page:** `http://localhost:3000`
- **Document Management & Desk:** `http://localhost:3000/documents`
- **Secure Document Upload:** `http://localhost:3000/documents/upload`
- **Login Portal:** `http://localhost:3000/login`
- **Registration Page:** `http://localhost:3000/register`
- **Intake & Role Dashboard:** `http://localhost:3000/dashboard`
- **Unified Timeline (M10):** `http://localhost:3000/timeline`
- **Explainable Recommendations (M9):** `http://localhost:3000/recommendations`
- **Scholarship Discovery & Applications (M8):** `http://localhost:3000/scholarships`
- **Scholarship Officer Award Desk (M8):** `http://localhost:3000/scholarships/triage`
- **Audit Trail Explorer (M10):** `http://localhost:3000/admin/audit`
- **Operational Reports & Analytics (M10):** `http://localhost:3000/admin/reports`
- **Admin Rule Builder & Sandbox (M8):** `http://localhost:3000/admin/scholarships`

### Backend REST API Base
- **Base URL:** `http://localhost:4000/api/v1`
- **Health Check:** `http://localhost:4000/health`

### Python OCR Microservice
- **Interactive Swagger UI:** `http://localhost:8000/docs`
- **OpenAPI Schema:** `http://localhost:8000/openapi.json`
- **Health Check:** `http://localhost:8000/health`

### Verified Test Accounts

| Role | Email | Password | Primary Accessible Surfaces |
| :--- | :--- | :--- | :--- |
| **Student** | `student@certischolar.com` | `Student@123` | Application Timeline (`/timeline`) & Recommendations (`/recommendations`) |
| **Verification Officer** | `officer@certischolar.com` | `Officer@123` | Review Desk (`/documents?filter=review`), Audit Explorer (`/admin/audit`) & Reports (`/admin/reports`) |
| **Scholarship Officer** | `scholarship@certischolar.com` | `Scholarship@123` | Award Desk (`/scholarships/triage`), Audit Explorer (`/admin/audit`) & Reports (`/admin/reports`) |
| **Administrator** | `admin@certischolar.com` | `Admin@123` | Audit Explorer (`/admin/audit`), Reports (`/admin/reports`) & Rule Builder (`/admin/scholarships`) |

---

## 7. Automated Testing & Verification

Run the automated test suites across all three monorepo packages and microservices:

```bash
# 1. Run all Node.js unit and integration tests (REST API)
pnpm --filter @certischolar/api test

# 2. Run BullMQ queue and background worker test suite
pnpm --filter @certischolar/worker test

# 3. Run Python FastAPI OCR microservice test suite
pytest apps/ocr-service
```

### Complete Test Coverage Matrix (148 Tests Passing, 100% Pass Rate)

| Test Suite | Package | Modules Covered | Tests |
| :--- | :--- | :--- | :--- |
| `m1.test.ts` | `@certischolar/api` | M1: Secure Intake, Magic Bytes, SHA-256, Signed URLs | 11 |
| `m2-ocr.test.ts` | `@certischolar/api` | M2: OCR Processing, Text Tokens, Retry Retries | 5 |
| `m3-classification.test.ts` | `@certischolar/api` | M3: Document Classification, Officer Overrides | 6 |
| `m4-extraction.test.ts` | `@certischolar/api` | M4: Profile Field Extraction, Calibrated Confidence | 6 |
| `m5-review.test.ts` | `@certischolar/api` | M5: Human Review Desk, Field Corrections, 3-Way Decisions | 7 |
| `m6-academic.test.ts` | `@certischolar/api` | M6: Math Recomputations, 2-Decimal Precision, Discrepancies | 7 |
| `m7-verification.test.ts` | `@certischolar/api` | M7: DigiLocker NAD, CBSE, State Revenue, Production Guard | 10 |
| `m8-scholarship-rule-engine.test.ts` | `@certischolar/api` | M8: AST Rules, Criteria AST, Lifecycle, Officer Awards | 12 |
| `m9-recommendation-engine.test.ts` | `@certischolar/api` | M9: Multi-Factor Scoring, Explainability Drawer, Comparison | 6 |
| `m10-timeline-audit-reporting.test.ts`| `@certischolar/api` | M10: Unified Timeline, Audit Ledger, MongoDB Aggregations | 13 |
| `*.spec.ts` (10 suites) | `@certischolar/worker` | M1–M4: BullMQ Processors, Scanners, Classifiers, Normalizers | 55 |
| `test_health.py` | `apps/ocr-service` | M2: FastAPI Health & Diagnostics | 1 |
| `test_ocr_api.py` | `apps/ocr-service` | M2: Multipage PDF & Image OCR Extraction Endpoints | 7 |
| `test_preprocessor.py` | `apps/ocr-service` | M2: Dark-Mode Inversion, Deskewing, Otsu Thresholding | 2 |
| **Total Test Suite** | **Monorepo** | **Full System Platform Verification** | **148 / 148 Passed** |

---

## 8. License

This project is licensed under the MIT License.
