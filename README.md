# Atelier — Freelancer Marketplace API & Web App

A full-stack, Upwork-style freelance marketplace platform built with **FastAPI**, **PostgreSQL**, **SQLAlchemy 2.0**, **Alembic**, **Supabase** (Auth, Storage, Edge Functions), **Stripe** (Checkout, Webhooks, Refunds, Invoices), **WebSockets**, and a bespoke **React + TypeScript + Tailwind CSS** frontend.

---

## Highlights & Features

### Core Marketplace Workflow
- **Role-Based Auth (`CLIENT`, `FREELANCER`, `ADMIN`):** Supabase Auth with JWKS asymmetric JWT verification (`ES256`/`RS256` allowlist), expiry-based token revocation on logout, production-secure HttpOnly cookies, and account suspension enforcement.
- **Jobs & PostgreSQL Full-Text Search:** Create, publish, close, and delete job briefs; ranked `tsvector` full-text search on PostgreSQL (with automatic `ILIKE` fallback for SQLite tests), skill tags, budget range filters, sorting, and pagination.
- **Freelancer Profiles & Talent Discovery:** Manage headlines, bios, hourly rates, experience, availability (`AVAILABLE`, `BUSY`, `NOT_AVAILABLE`), and reusable skill tags.
- **Proposals & Contracts:** Freelancers submit, withdraw, or delete proposals; clients accept (automatically creating a contract and closing the job) or reject; contracts enforce milestone completion rules before closing.
- **Milestones & Deliverables:** Strict role-based state transitions (`PENDING` → `SUBMITTED` → `APPROVED` / `REJECTED`), deliverable uploads, and active-contract guards.

### Real-Time, Payments, Trust & Engagement
- **Real-Time WebSocket Chat:** Contract-scoped WebSocket rooms (`/ws/chat/{contract_id}`) with live messaging, typing indicators, REST message history, and unread counts.
- **Stripe Payments, Platform Fees, Refunds & Invoices:** Stripe Checkout for milestones, configurable platform commission (`PLATFORM_FEE_PERCENT`, default `10%`), net freelancer payout calculation, webhook signature verification with metadata fallback, payment history, refunds, and printable invoices.
- **Dispute Resolution & Admin Panel:** Contract participants can raise disputes with evidence; `ADMIN` users view platform-wide metrics, resolve disputes, and suspend/reinstate accounts.
- **Saved Jobs & Direct Invitations:** Freelancers can bookmark jobs; clients can directly invite freelancers to published jobs.
- **Private File Vault:** Authenticated file uploads (PDF, DOCX, images up to 10 MB) to private Supabase Storage with temporary signed download URLs.
- **Event-Driven Notifications (Transactional Outbox):** Background dispatcher with retry/backoff, idempotency keys, delivery history, and per-category preferences (Supabase Edge Function email + SMS support).
- **Analytics & Trends:** Role-aware dashboards, performance metrics, contract/milestone rates, top skills, and 6-month activity trends.

### Production Infrastructure & Frontend
- **Atelier Web Frontend (`frontend/`):** React 19 + Vite + TypeScript + Tailwind CSS v4 + Recharts with a custom light/dark editorial theme (`Fraunces` + `Bricolage Grotesque` + `JetBrains Mono`), staggered animations, skeleton loaders, and responsive sidebar navigation.
- **Rate Limiting & Redis-Ready Cache:** Sliding-window rate limiter on auth and public search endpoints, plus an optional Redis cache backend with automatic in-memory fallback.
- **CI/CD & Testing:** 80 automated Pytest tests + GitHub Actions workflow (`.github/workflows/ci.yml`) running backend tests and frontend type-check/build on every push.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python 3.12+, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, Uvicorn, `uv` |
| **Database & Storage** | PostgreSQL (Supabase), Supabase Storage, optional Redis |
| **Auth & Payments** | Supabase Auth (JWKS), Stripe Checkout / Webhooks / Refunds |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Lucide Icons |
| **Testing & DevOps** | Pytest, Docker, Docker Compose, GitHub Actions |

---

## Project Structure

```text
freelancer-marketplace-api/
├── alembic/                 # Database migrations (Alembic)
├── app/
│   ├── core/                # Config, JWT security, cache, rate limiter, exceptions
│   ├── db/                  # SQLAlchemy engine, session management, Base
│   ├── dependencies/        # Auth guards (client/freelancer/admin) & pagination
│   ├── models/              # SQLAlchemy ORM models & enums
│   ├── notifications/       # Event catalog, templates, providers
│   ├── repositories/        # Data access layer (PostgreSQL FTS, queries)
│   ├── routers/             # FastAPI REST & WebSocket routers
│   ├── schemas/             # Pydantic request/response schemas
│   ├── services/            # Business logic (auth, jobs, contracts, payments, etc.)
│   ├── storage/             # Private Supabase Storage client
│   ├── tests/               # 80 Pytest unit & integration tests
│   └── main.py              # FastAPI app, CORS, rate limit, lifespan worker
├── frontend/                # React + Vite + TypeScript + Tailwind CSS app
├── supabase/functions/      # Edge Function (`send-email`)
├── .github/workflows/ci.yml # CI pipeline (Pytest + Frontend build)
├── Dockerfile
└── docker-compose.yml
```

---

## Quick Start

### 1. Clone & Configure Environment

```bash
git clone https://github.com/Moeed009/Freelancer-Marketplace-API.git
cd Freelancer-Marketplace-API
cp .env.example .env
```

Fill in your `.env` values (`DATABASE_URL`, `SUPABASE_*`, `STRIPE_*`, etc.).

### 2. Run Backend (Port `8000`)

```bash
# Install dependencies (using uv)
uv sync

# Apply database migrations
uv run alembic upgrade head

# Start FastAPI server
uv run uvicorn app.main:app --reload --port 8000
```

Interactive Swagger docs are available at `http://localhost:8000/docs`.

### 3. Run Frontend (Port `5173`)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Run with Docker

```bash
docker compose up --build
```

The container automatically runs `alembic upgrade head` before starting Uvicorn.

---

## Key API Endpoints

| Area | Endpoints |
|---|---|
| **Auth** | `POST /Register`, `POST /Login`, `POST /Refresh_Token`, `POST /Logout` |
| **Users & Profiles** | `GET /Account_Info`, `PATCH /Update_Profile`, `POST /Upload_Pic`, `GET /search_freelancer_profiles` |
| **Jobs & Skills** | `GET /Search_job`, `POST /Create_job`, `PATCH /job_status`, `GET /List_skills`, `POST /Create_Skill` |
| **Proposals** | `POST /Submit_proposal`, `GET /List_proposals`, `GET /received_proposals`, `POST /Accept_proposal` |
| **Contracts & Milestones** | `GET /List_contracts`, `PATCH /Contract_Status`, `POST /Add_milestone`, `PATCH /Milestone_Status`, `POST /Submit_deliverable_file` |
| **Payments** | `POST /payments/checkout`, `POST /payments/webhook`, `GET /payments/history`, `POST /payments/{id}/refund`, `GET /payments/{id}/invoice` |
| **Real-Time Chat** | `WS /ws/chat/{contract_id}?token=...`, `GET/POST /api/chat/contracts/{id}/messages`, `GET /api/chat/unread-count` |
| **Disputes & Engagement** | `GET/POST /api/disputes`, `PATCH /api/disputes/{id}/resolve`, `GET/POST/DELETE /api/saved-jobs`, `GET/POST/PATCH /api/invitations` |
| **Files & Notifications** | `POST /Upload_file`, `GET /List_files`, `GET /Download_file`, `GET /api/notifications`, `GET/PATCH /api/notifications/preferences` |
| **Analytics & Admin** | `GET /analytics/{dashboard,performance,trends,contracts,skills}`, `GET /api/admin/overview`, `GET /api/admin/users`, `PATCH /api/admin/users/{id}/suspend` |

---

## Testing & Verification

### Backend Tests (80 tests)
```bash
pytest -v
```
Tests run against an isolated in-memory SQLite database with mocked notification/payment providers.

### Frontend Type-Check & Build
```bash
cd frontend
npm run build
```

---

## Notifications Setup (Supabase Edge Function)

1. Deploy the email Edge Function:
   ```bash
   supabase functions deploy send-email
   ```
2. Set `NOTIFICATION_EMAIL_BACKEND=supabase`, `SUPABASE_FUNCTIONS_URL`, and `NOTIFICATION_EMAIL_FUNCTION=send-email`.
3. For local development, use `NOTIFICATION_EMAIL_BACKEND=console` and `NOTIFICATION_SMS_BACKEND=console`.
