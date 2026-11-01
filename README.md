# CertiScholar

> **OCR-Based Document Verification and Explainable Scholarship Eligibility Platform**  
> *Track J: Next.js + Node.js + Express + TypeScript + MongoDB + BullMQ + Redis (Python OCR Service in M2)*

---

## 1. Project Overview

CertiScholar is an enterprise-grade document intake, OCR verification, and explainable scholarship eligibility platform designed to eliminate fraudulent scholarship submissions, automate document intake, and provide explainable, auditable recommendation decisions.

### Core Constraint & System Boundary
> **Essential Architectural Constraint:**  
> **OCR and internal consistency checks do NOT establish document authenticity.**  
> Only an authentic, affirmative response from an authorised issuing authority or trusted credential provider (e.g., DigiLocker, academic examination boards, university registries) can support an authenticity verification claim.  
> The system treats all document extraction and internal mathematical calculations as **extraction and consistency assessment only**, never as verified authenticity proof.

---

## 2. Technology Stack (Track J)

| Tier | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Radix UI, Framer Motion, TanStack Query v5, React Hook Form, Zod, Sonner, Lucide React |
| **Backend API** | Node.js, Express.js, TypeScript, Mongoose, Zod, BullMQ, IORedis, Winston, Helmet, CORS, Multer, `file-type` |
| **Background Worker** | Node.js, BullMQ, Redis, Winston, Mongoose |
| **Database** | MongoDB Atlas (Production) / Local MongoDB |
| **Cache & Queues**| Redis 7 (BullMQ async processing pipelines) |
| **Security & Antivirus** | ClamAV TCP Daemon (Production) / Isolated Mock Scanner (Development only) |
| **Storage** | Private Local Storage (Development) / AWS S3 Pre-signed URLs (Production) |

---

## 3. Monorepo Architecture

The project is structured as a `pnpm` workspace monorepo:

```text
CertiScholar/
├── apps/
│   ├── web/           # Next.js 15 App Router Frontend
│   ├── api/           # Express.js REST API (/api/v1)
│   ├── worker/        # BullMQ Background Processing Worker
│   └── ocr-service/   # (Phase 2 / M2: Python FastAPI OCR Service)
├── packages/
│   ├── shared/        # Enums, Types, Zod Schemas, API Contracts
│   └── config/        # Shared tsconfig, ESLint rules
├── docker-compose.yml # Redis 7, ClamAV
├── package.json       # Root scripts and Turbo pipelines
└── README.md
```

---

## 4. Current Status: Module M1 Completed

### Functional Module M1: Secure Document Intake (COMPLETED)

- **Deep Magic-Byte Inspection:** Real content validation using `file-type` to detect MIME spoofing and extension discrepancies.
- **Fail-Closed Malware Isolation:** Quarantine-first staging with streaming ClamAV socket integration. Development mock scanner crashes if active in production (`NODE_ENV === 'production'`).
- **Private Storage:** Files stored strictly outside public web root with time-limited HMAC-signed URLs.
- **Asynchronous BullMQ Pipeline:** Background worker decoupled from HTTP endpoints with 3-attempt exponential backoff retries.
- **Immutable Audit Trail:** Append-only database collection recording every upload, scan, access, and status transition.
- **M1-to-M2 Handoff Contract:** Ready-for-OCR event published to BullMQ queue `document.ready-for-ocr`.

---

## 5. Getting Started & Running Locally

### Prerequisites
- Node.js >= 20.x
- pnpm >= 9.x
- Docker & Docker Compose (for local Redis and ClamAV)

### 1. Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Ensure variables are set:
```env
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/certischolar
REDIS_HOST=localhost
REDIS_PORT=6379
API_PORT=4000
WEB_URL=http://localhost:3000
API_URL=http://localhost:4000
JWT_ACCESS_SECRET=certischolar-development-access-secret-key-32chars
JWT_REFRESH_SECRET=certischolar-development-refresh-secret-key-32chars
STORAGE_PROVIDER=local
STORAGE_LOCAL_PATH=./storage
SCANNER_PROVIDER=mock
CLAMAV_HOST=localhost
CLAMAV_PORT=3310
```

### 2. Start Supporting Infrastructure (Redis & ClamAV)
```bash
docker compose up -d
```

### 3. Install Dependencies
```bash
pnpm install
```

### 4. Build Workspace Packages
```bash
pnpm run build
```

### 5. Run Typechecks & Automated Tests
```bash
# Typecheck all packages
pnpm run typecheck

# Run Vitest test suites
pnpm run test
```

### 6. Start Development Servers
```bash
# Start all services concurrently (Web on :3000, API on :4000, Worker in background)
pnpm run dev
```

---

## 6. Automated Test Suite

| Test Suite | Package | Tests | Description |
| :--- | :--- | :--- | :--- |
| `m1.test.ts` | `@certischolar/api` | 11 Passed | File validation, magic bytes, SHA-256 checksums, path-traversal prevention, signed URLs, AppError |
| `mock-scanner.adapter.spec.ts` | `@certischolar/worker` | 4 Passed | EICAR detection, clean buffers, production fatal guardrail |
| `clamav-scanner.adapter.spec.ts` | `@certischolar/worker` | 5 Passed | TCP INSTREAM streaming, threat parsing, health check |
| `local-storage.adapter.spec.ts` | `@certischolar/worker` | 6 Passed | Quarantine upload, atomic file move, signed URL generation, path-traversal guard |
| `scan-document.processor.spec.ts` | `@certischolar/worker` | 4 Passed | Idempotent skip, clean scan & M1-to-M2 handoff, infected isolation, fail-closed retries |
| **Total** | **All Packages** | **30 Passed** | **100% Pass Rate (0 failures)** |

---

## 7. Next Step: Phase 2 / Module M2 (OCR & Text Extraction)

*Awaiting explicit user authorization before initiating Module M2.*
