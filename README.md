# Dokan Assistant

POS + AI agent for stationery / general stores (Phitron final project).

## What the agent does / who it is for

**Who:** shop owners, managers, and cashiers at stationery or general stores.

**Problem:** paper ledgers, missed stock, unclear profit, and no owner visibility when staff run the counter.

**What the agent does:**
- Answers shop questions in chat using **live DB tools** (stock, sales, dues, reorder, expiry).
- Answers **shop policy** questions with **RAG** over markdown knowledge in Postgres/pgvector.
- Exposes the same capabilities over **MCP** for external AI clients.
- Powers a Next.js portal: POS, products, customers/loyalty, shifts, dashboard, and shop alerts.

## Links (Section 2)

| Item | URL |
| --- | --- |
| Git repo | https://github.com/tanvir-pr/automation |
| Live Swagger | https://dokan-auto-api.vercel.app/docs |

Also live:
- Frontend: https://dokan-auto.vercel.app
- API health: https://dokan-auto-api.vercel.app/health

## Multi-tenant auth (Phase 1)

- `POST /api/v1/auth/signup-shop` — creates a shop + owner (`admin`) and returns JWT (`sub`, `shop_id`, `role`).
- `POST /api/v1/auth/invite` — owner/manager invites staff/manager (returns invite token).
- `POST /api/v1/auth/accept-invite` — set password and join the shop.
- `POST /api/v1/auth/login` — shop-scoped JWT; suspended shops are blocked.
- All business queries filter by `shop_id` (cross-tenant IDs → 404).

## Billing (hybrid: plan + usage, pay month-end)

Shop portal: **/billing** and **/settings**. Public: **/pricing**, **/tos**, **/privacy**.

- SMS and AI chat usage are metered per shop.
- Overview shows included quota vs overage + estimated month total.
- Checkout uses **SSLCommerz** when `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` are set; otherwise portal sandbox confirm.
- IPN: `POST /api/v1/billing/sslcommerz/ipn`
- Month-end cron: `GET /api/v1/billing/cron/run-cycle` (Vercel cron + `CRON_SECRET` Bearer) → invoices + `past_due` soft-lock (AI/SMS blocked).
- Plans: `basic` / `pro` / `business` (seeded). Full matrix on **/pricing**.

### New shop signup — what you get

1. **Create shop** on `/login` → owner is `admin` for that shop only.
2. **1 month access** (`access_ends_at` = now + 30 days) with POS + AI + RAG + SMS features **on** by default.
3. Plan row starts as **Basic** (billing estimate); platform admin can change plan, extend days, or toggle any feature.
4. Shop **Settings** shows access end date, days left, features, and **Invite staff** (role: staff/manager) with shareable `/accept-invite` link.
5. **Products**: add manually, or **Add by photo** (scan packaging → edit → pick category → image-match → save).
6. Portal modules: Dashboard, POS, Sales, Returns, Products, Purchases, Suppliers, Stock, Customers, Shifts, Commissions, Insights, Logistics, Ops, Automation, Billing, Settings, invites.
7. **Platform** (`/platform/shops`, only `PLATFORM_ADMIN_EMAILS`): extend access days, toggle features, grant free, suspend, invoices.
8. Paying an invoice renews access by another month.

### Plans (seeded)

| | Basic ৳499 | Pro ৳999 | Business ৳1999 |
| --- | --- | --- | --- |
| POS / inventory / sales | Yes | Yes | Yes |
| AI chat | No* | Yes | Yes |
| RAG | No* | Yes | Yes |
| Mobile API flag | No | Yes | Yes |
| Storefront flag | No | No | Yes |
| SMS included / mo | 0 | 50 | 200 |
| AI requests included / mo | 0 | 500 | 2000 |
| SMS overage | ৳0.50 | ৳0.45 | ৳0.40 |
| AI overage | ৳0.20 | ৳0.15 | ৳0.10 |
| Staff max | 5 | 15 | 50 |
| Branches max | 1 | 2 | 10 |

\*During the 14-day trial, AI/RAG are unlocked even if the plan row is still Basic.

### Roles

| Role | Access |
| --- | --- |
| Admin (owner) | Full shop: billing, plan change, invites, all modules, AI if plan/trial allows |
| Manager | Ops + AI (if allowed) + invite staff |
| Staff | Day-to-day POS modules; no billing/plan |
| Platform admin | Emails in `PLATFORM_ADMIN_EMAILS` → `/platform` across shops |

## Platform admin (our main ops portal)

UI: **/platform** (stats) and **/platform/shops** (grant free, plan, suspend, invoices).

Set `PLATFORM_ADMIN_EMAILS=you@example.com` (comma-separated). Only those logins can call `/api/v1/platform/*`.

## Security & ops

- Production: `/docs` disabled; rate limits on login/signup/chat; `/health` pings DB.
- Set `REQUIRE_STRONG_JWT=true` with a long `JWT_SECRET_KEY`.
- Email: `EMAIL_PROVIDER=resend|smtp|mock`. SMS: `SMS_PROVIDER=mock|http` (daily SMS requires opt-in).
- Sentry: `SENTRY_DSN` (API), `NEXT_PUBLIC_SENTRY_DSN` (web).
- **Neon backup:** Neon console → project → Branches/Backups (PITR on paid plans). Restore drill: create a branch from a point-in-time, point a staging `DATABASE_URL` at it, run `alembic current` + login smoke test, then delete the branch.

## Setup

### 1. Clone

```bash
git clone https://github.com/tanvir-pr/automation.git
cd automation
```

### 2. Backend `.env`

```bash
cd backend
cp .env.example .env
```

Edit at least:

```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:55432/dokan_assistant
JWT_SECRET_KEY=change-me-to-a-long-random-string
DEFAULT_TRIAL_DAYS=14
CORS_ORIGINS=http://localhost:3000,https://dokan-auto.vercel.app
PLATFORM_ADMIN_EMAILS=admin@dokan.example

# Optional — real LLM/embeddings (empty → mock)
LLM_API_KEY=
LLM_BASE_URL=
LLM_MODEL=
EMBEDDING_PROVIDER=gemini
EMBEDDING_API_KEY=
MCP_API_KEY=change-me-mcp-key
```

### 3. Docker (Postgres + pgvector)

```bash
# from backend/
docker compose up -d db
```

Host port: **55432** → container `5432`.

Full stack (DB + API):

```bash
docker compose up --build
```

### 4. Install, migrate, seed, ingest

```bash
# from backend/
uv sync
uv run alembic upgrade head
uv run python scripts/seed_users.py
uv run python scripts/seed_demo.py
uv run python scripts/ingest_knowledge.py
uv run uvicorn app.main:app --reload --port 8000
```

### 5. Frontend

```bash
cd ../frontend
cp .env.local.example .env.local
# NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
npm install
npm run dev
```

Portal: http://localhost:3000  
Swagger: http://localhost:8000/docs

### Seed logins

| Email | Password | Role |
| --- | --- | --- |
| `admin@dokan.example` | `Admin123!` | admin |
| `manager@dokan.example` | `Manager123!` | manager |
| `staff@dokan.example` | `Staff123!` | staff |

## Example API requests

Base URL local: `http://127.0.0.1:8000`  
Base URL live: `https://dokan-auto-api.vercel.app`

### Login

```bash
curl -X POST "http://127.0.0.1:8000/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@dokan.example\",\"password\":\"Admin123!\"}"
```

Save `access_token` from the response as `TOKEN`.

### CRUD — list products (Read)

```bash
curl "http://127.0.0.1:8000/api/v1/products?limit=10" \
  -H "Authorization: Bearer TOKEN"
```

### CRUD — create product (Create)

```bash
curl -X POST "http://127.0.0.1:8000/api/v1/products" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"Demo Pen\",
    \"category\": \"Stationery\",
    \"variants\": [
      {\"sku\": \"PEN-DEMO-1\", \"barcode\": \"SEED-PEN-DEMO\", \"unit\": \"pcs\", \"sale_price\": 15}
    ]
  }"
```

### CRUD — update product (Update)

```bash
curl -X PATCH "http://127.0.0.1:8000/api/v1/products/PRODUCT_UUID" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"Demo Pen Pro\"}"
```

### Chat (tools + RAG)

```bash
# Tool example — low stock
curl -X POST "http://127.0.0.1:8000/api/v1/chat" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"What products are low on stock?\"}"

# RAG example — policy docs
curl -X POST "http://127.0.0.1:8000/api/v1/chat" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"What is our return policy?\"}"
```

Admin/manager roles can use chat. Tools include `check_stock`, `low_stock_list`, `sales_summary`, `search_policy`, and more.

## Project layout

```
backend/     FastAPI, Alembic, knowledge/, MCP
frontend/    Next.js portal
```
