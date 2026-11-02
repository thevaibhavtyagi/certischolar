# CertiScholar

> **OCR-Based Academic Document Intake and Verification Platform**  
> *Track J Architecture: Next.js 15 + Node.js + Express + TypeScript + MongoDB + Redis + BullMQ + Python FastAPI (Tesseract OCR)*

---

## 1. Project Overview

CertiScholar is an automated document intake, quarantine, optical character recognition (OCR), classification, structured field extraction, human review, academic consistency, and external authority verification platform designed for educational institutions, scholarship boards, and government credential verifiers. The platform automates student document ingestion, executes fail-closed anti-malware quarantine scanning, extracts text with token-level bounding boxes and confidence scores, executes rule-based multi-signal classification, extracts structured profile-driven data, facilitates audited human-in-the-loop review, validates educational arithmetic consistency, and verifies credentials against authoritative repositories.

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

## 4. Implemented Modules

### Module M1: Secure Document Intake & Antivirus Quarantine
- **Magic-Byte Inspection:** Enforces deep content inspection via `file-type` to detect MIME spoofing and extension discrepancies.
- **Fail-Closed Antivirus Staging:** New uploads are staged in an isolated quarantine partition and scanned via ClamAV streaming TCP socket (`zINSTREAM`).
- **Private Storage:** Clean files transition to private storage partitions with time-limited HMAC-signed URLs.
- **SHA-256 Deduplication:** Prevents duplicate uploads of identical files by the same user.
- **Immutable Audit Logging:** Append-only audit collection records every upload, quarantine transition, access request, and status change.

### Module M2: OCR & Text Extraction Engine
- **Dedicated Python OCR Service:** High-performance FastAPI service running on port `8000`, leveraging `pytesseract` and PyMuPDF.
- **Multi-Page Processing:** Supports rasterization of digital and scanned multi-page PDF documents as well as image formats (JPEG, PNG).
- **Spatial Token Coordinates:** Extracts page dimensions, line-level and word-level text, confidence ratings, and bounding boxes (`x`, `y`, `width`, `height`).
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
- **Interactive Review Workspace:** Full side-by-side verification interface combining original document canvas rasterization with SVG bounding box highlights and editable field inputs.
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
API_URL=http://localhost:4000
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

Access the web interface at **`http://localhost:3000`**.

---

## 6. Automated Testing

Run the automated test suites for Modules M1 through M7:

```bash
# Run unit and integration tests
pnpm --filter @certischolar/api test
```

### Test Coverage

| Test Suite | Package | Focus Area |
| :--- | :--- | :--- |
| `m1.test.ts` | `@certischolar/api` | File validation, magic bytes, SHA-256 deduplication, signed URLs, audit logging |
| `m2-ocr.test.ts` | `@certischolar/api` | OCR result retrieval, authorization rules, retry re-enqueueing |
| `m3-classification.test.ts` | `@certischolar/api` | Classification endpoints, authorization rules, officer override flow |
| `m4-extraction.test.ts` | `@certischolar/api` | Field extraction endpoints, confidence thresholds, review routing |
| `m5-review.test.ts` | `@certischolar/api` | Review queue endpoints, dossier retrieval, field corrections, 3-way decisions, resubmission |
| `m6-academic.test.ts` | `@certischolar/api` | Percentage precision, math discrepancy tiers, SGPA/CGPA, value precedence, timeline checks |
| `m7-verification.test.ts` | `@certischolar/api` | Verification adapter registry, DigiLocker, CBSE, Revenue, production guardrail, manual attestation |
| `mock-scanner.adapter.spec.ts` | `@certischolar/worker` | Antivirus quarantine, EICAR detection, production guardrails |
| `clamav-scanner.adapter.spec.ts` | `@certischolar/worker` | TCP streaming socket protocol, scanner health checks |
| `scan-document.processor.spec.ts` | `@certischolar/worker` | Idempotent worker execution, scan clearance, M1-to-M2 handoff |
| `ocr-document.processor.spec.ts` | `@certischolar/worker` | OCR job consumption, FastAPI communication, result persistence |
| `document-classifier.service.spec.ts` | `@certischolar/worker` | Multi-signal category scoring, marksheet, income certificate, Aadhaar classification |
| `classify-document.processor.spec.ts` | `@certischolar/worker` | BullMQ classification pipeline, state transitions, downstream dispatch |
| `normalizers.spec.ts` | `@certischolar/worker` | Date (ISO), currency (INR), number, and percentage typed normalizers |
| `field-extractor.service.spec.ts` | `@certischolar/worker` | Profile-driven field extraction, coordinate mapping, confidence scoring |
| `extract-document.processor.spec.ts` | `@certischolar/worker` | BullMQ extraction pipeline, math consistency checks, fail-closed review escalation |

---

## 7. License

This project is licensed under the MIT License.
