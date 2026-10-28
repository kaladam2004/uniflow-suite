# SMART UMS — Production Python Asynchronous Backend

Self-hosted, high-concurrency FastAPI asynchronous backend replacing Supabase for the Smart UMS (Tajikistan University Management System).

---

## Architecture Overview

```
                                      +---------------------------------------------+
                                      |                Smart UMS SPA                |
                                      |             (React / TypeScript)            |
                                      +---------------------------------------------+
                                                             |
                                                             | REST (JWT Bearer)
                                                             v
+-----------------------------------------------------------------------------------------------------------------------+
|                                                   FastAPI (App)                                                       |
|                                                                                                                       |
|  - Auth & RBAC (15 System Roles)            - Schedule & Conflict Analysis          - Contracts & Payments            |
|  - Academic Core (Faculties/Depts/Groups)   - Journal & Attendance (NB Engine)      - Dormitory Deterministic Scoring |
|  - Registrar & Students (Auto-Archive)      - Exams & Live Auto-Grading             - Library (RAG & Chunking)        |
|  - Ratings (Formula ((R1+R2)/4-1)+(E/2+1))  - Announcements Feed                    - AI Voice & Chat Engine          |
+-----------------------------------------------------------------------------------------------------------------------+
            |                                         |                                            |
            | asyncpg (RLS session GUCs)              | Redis                                      | S3 API
            v                                         v                                            v
+-----------------------+                 +-----------------------+                    +-----------------------+
|       PgBouncer       |                 |     Redis 7 Cluster   |                    |         MinIO         |
| (Transaction Pooling) |                 |  - Session / Cache    |                    |  - Books & Syllabi    |
+-----------------------+                 |  - Celery Broker      |                    |  - Document Storage   |
            |                             +-----------------------+                    +-----------------------+
            v                                         |
+-----------------------------------+                 v
|   PostgreSQL 16 + pgvector        |     +-------------------------------------+
|  - 135 App Tables (+alembic_ver)  |     |      Celery Workers & Beat          |
|  - 312 Active RLS Policies        |     |  - Schedule Optimization            |
|  - 264 Stored Functions & Triggers|     |  - Library Book Chunker             |
|  - Native auth.uid() Session GUC  |     |  - Daily NB Attendance Recalc       |
+-----------------------------------+     |  - Nightly Data Exports (02:00)     |
                                          +-------------------------------------+
```

---

## Key Technical Decisions & Highlights

1. **Native PostgreSQL RLS Preservation (100%)**:
   - **135 Application Base Tables** (136 including `alembic_version`), **312 active RLS policies**, **264 functions**, and **54 custom enums** are preserved directly in PostgreSQL. (See [VERIFICATION_LOG.md](VERIFICATION_LOG.md) for live query verification output and policy count reconciliation).
   - For every authenticated request, the database session executes inside a transaction:
     ```sql
     SET LOCAL request.jwt.claim.sub = '<user_uuid>';
     SET LOCAL request.jwt.claims = '{"sub": "...", "role": "authenticated", ...}';
     ```
   - This ensures PostgreSQL's native `auth.uid()` and `auth.jwt()` work seamlessly without modification.

2. **Official Tajikistan University Grading Formula**:
   $$\text{final\_score} = \left(\frac{R_1 + R_2}{4} - 1\right) + \left(\frac{E}{2} + 1\right)$$
   - Converted to ECTS letter grades (A, A-, B+, B, B-, C+, C, C-, D, F), GPA (0.0 – 4.0), and official Tajik verbal marks (*Аъло*, *Хуб*, *Қаноатбахш*, *Ғайриқаноатбахш*).
   - Anti-tampering triggers on `final_results` enforce strict audit tracking (`recalculated_by`, `recalculated_at`, `recalculated_count`).

3. **Ported Edge Functions (30 Functions Consolidated)**:
   - Schedule Conflict Matrix & Classroom Type Matching (`app/schedule/`)
   - Schedule Readiness Indicator (`app/schedule/`)
   - Live Exam Answer Auto-Grading with deterministic & fuzzy scoring (`app/exams/`)
   - Dormitory Deterministic Priority Scorer with Haversine distance, gazetteer matching, and fairness tracking (`app/dormitory/`)
   - Library RAG Hybrid Retrieval & Semantic Search with chunking (`app/library/`)
   - Library RAG Evaluation engine computing Semantic, Keyword, and Reciprocal Rank Fusion (`app/library/`)
   - AI Multi-Provider Ops Status, Voice-to-Text, Voice Command Router & Role-Scoped Chat Assistant (`app/ai/`)

---

## Complete API Surface (57 Endpoints)

| Domain | Method | Endpoint | Description |
|---|---|---|---|
| **Health** | `GET` | `/health` | Application status |
| | `GET` | `/ready` | Database & Redis readiness check |
| **Auth** | `POST` | `/api/v1/auth/login` | Multi-role authentication & JWT issuance |
| | `POST` | `/api/v1/auth/refresh` | Token refresh |
| | `POST` | `/api/v1/auth/logout` | Session revocation |
| | `GET` | `/api/v1/auth/me` | Current user context & active role |
| | `POST` | `/api/v1/auth/change-password` | Password change |
| | `POST` | `/api/v1/auth/switch-role` | Instant role switching for multi-role users |
| **Users** | `GET` | `/api/v1/users/profile` | Self profile |
| | `PUT` | `/api/v1/users/profile` | Self profile update |
| | `GET` | `/api/v1/users/admin-manage` | Admin user listing |
| | `PATCH` | `/api/v1/users/admin-manage/{id}/status`| User activation/deactivation |
| **Academic** | `GET/POST` | `/api/v1/academic/faculties` | Faculties listing & creation |
| | `GET/POST` | `/api/v1/academic/departments` | Departments listing & creation |
| | `GET/POST` | `/api/v1/academic/groups` | Groups listing & creation |
| | `GET/POST` | `/api/v1/academic/subjects` | Subjects listing & creation |
| | `GET/POST` | `/api/v1/academic/curriculum-plans` | Academic curriculum plans |
| | `GET/POST` | `/api/v1/academic/syllabi` | Syllabi management |
| **Registrar**| `GET/POST` | `/api/v1/registrar/students` | Student records CRUD |
| | `GET` | `/api/v1/registrar/students/{id}` | Single student details |
| | `PATCH` | `/api/v1/registrar/students/{id}/status` | Status change (triggers auto-archive) |
| | `GET` | `/api/v1/registrar/student-archives` | Expelled/graduated student archives |
| | `GET/POST` | `/api/v1/registrar/intake-requests` | Intake applications |
| | `PATCH` | `/api/v1/registrar/intake-requests/{id}/status` | Accept/reject intake request |
| **Ratings** | `GET` | `/api/v1/ratings/periods` | Rating periods (R1, R2) |
| | `POST` | `/api/v1/ratings` | Teacher grade entry |
| | `GET` | `/api/v1/ratings/student/{id}` | Student ratings |
| | `POST` | `/api/v1/ratings/calculate-final` | Official Tajikistan final grade formula calculation |
| **Schedule** | `GET` | `/api/v1/schedule/time-slots` | Schedule time slots |
| | `GET/POST` | `/api/v1/schedule/classrooms` | Classrooms & equipment tags |
| | `GET/POST` | `/api/v1/schedule/lessons` | Individual lesson management |
| | `POST` | `/api/v1/schedule/save-transaction` | Atomic bulk lesson schedule commit |
| | `POST` | `/api/v1/schedule/conflicts` | Hard & warning conflict detector |
| | `POST` | `/api/v1/schedule/readiness` | Faculty schedule readiness engine |
| **Journal** | `GET/POST` | `/api/v1/journal/instances` | Journal instances |
| | `POST` | `/api/v1/journal/attendance` | Bulk attendance & NB tracking |
| | `GET` | `/api/v1/journal/grid` | Journal grid view |
| **Exams** | `GET/POST` | `/api/v1/exams` | Exam listing & scheduling |
| | `GET/POST` | `/api/v1/exams/{id}/results` | Student exam results |
| | `POST` | `/api/v1/exams/{id}/lock` | Bulk lock & finalize exam grades |
| | `POST` | `/api/v1/exams/grade-live-answer` | Live exam grading engine |
| **Dormitory**| `GET/POST` | `/api/v1/dormitory/dormitories` | Dormitory buildings |
| | `GET/POST` | `/api/v1/dormitory/rooms` | Dormitory rooms & capacity |
| | `GET/POST` | `/api/v1/dormitory/applications` | Student room applications |
| | `POST` | `/api/v1/dormitory/allocations` | Room allocations |
| | `POST` | `/api/v1/dormitory/priority-score` | Deterministic priority scoring engine |
| **Library** | `GET/POST` | `/api/v1/library/categories` | Book categories |
| | `GET/POST` | `/api/v1/library/books` | Books catalogue |
| | `POST` | `/api/v1/library/chat` | RAG hybrid book chat with citations |
| | `POST` | `/api/v1/library/eval` | RAG evaluation (Semantic, Keyword, Reciprocal Rank Fusion) |
| **Contracts**| `GET/POST` | `/api/v1/contracts` | Student tuition contracts |
| | `POST` | `/api/v1/contracts/{id}/payments` | Tuition payment recording |
| **Announcements**| `GET/POST`| `/api/v1/announcements` | Announcements feed |
| | `POST` | `/api/v1/announcements/{id}/acknowledge` | Acknowledgment tracking |
| **AI** | `POST` | `/api/v1/ai/chat` | Role-scoped AI chat assistant |
| | `GET` | `/api/v1/ai/ops-status` | AI provider diagnostic & secret check |
| | `POST` | `/api/v1/ai/voice-to-text` | Multimodal audio transcription (Gemini 1.5 Flash) |
| | `POST` | `/api/v1/ai/voice-command` | Voice intent parser & navigation router |

---

## Quick Start (Local Development)

### 1. Requirements
- Python 3.12+
- PostgreSQL 16 (with `pgvector` extension)
- Redis 7+

### 2. Environment Setup
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

### 3. Run Migrations & Seeding
```bash
# 1. Apply historical SQL migrations (160 files) & bootstrap shims:
python scripts/run_migrations.py

# 2. Check Alembic baseline revision state:
alembic current
# Expected: 0001_initial_baseline (head)

# 3. Seed demo accounts (Smart2026 default password):
python scripts/seed_demo_users.py
```

### 4. Run Development Server
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 5. Run Celery Background Workers
```bash
# In worker terminal:
celery -A workers.celery_app.celery_app worker --loglevel=info

# In beat scheduler terminal:
celery -A workers.celery_app.celery_app beat --loglevel=info
```

---

## Running Verification & Tests

### Pytest Async Test Suite
```bash
pytest tests/ -v
```

### Load Testing (Locust)
```bash
locust -f tests/load/locustfile.py --host http://localhost:8000
```

---

## Docker Compose Deployment

To deploy the entire production stack including PgBouncer, Redis, MinIO, Celery Workers, and FastAPI:

```bash
docker compose up -d --build
```

Access:
- **API Documentation**: http://localhost:8000/docs
- **Health Check**: http://localhost:8000/health
- **Readiness Probe**: http://localhost:8000/ready
- **MinIO Console**: http://localhost:9001 (Credentials: `minioadmin` / `minioadmin`)
