# MemOrg — Institutional Memory Simplified

AI-powered knowledge base for student organizations. Upload past documents (SOPs, event reports, sponsor decks) and chat with an AI that retrieves precise answers from your organization's history.

## Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────────────┐
│   Next.js    │────▶│   FastAPI     │────▶│   Supabase           │
│   Frontend   │◀────│   Backend     │◀────│   PostgreSQL +       │
│   :3000      │     │   :8000       │     │   pgvector           │
└──────────────┘     └──────┬───────┘     └──────────────────────┘
                            │
                     ┌──────▼───────┐
                     │  Google       │
                     │  Gemini API   │
                     └──────────────┘
```

## Quick Start

### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
# Edit .env and fill in:
#   SUPABASE_SERVICE_KEY  → from Supabase Dashboard > Settings > API > service_role
#   GEMINI_API_KEY        → from Google AI Studio (aistudio.google.com)

# Run the server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies (already done if you ran create-next-app)
npm install

# Run development server
npm run dev
```

### 3. Open the app

Visit **http://localhost:3000** — upload a document and start asking questions!

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL (already set) |
| `SUPABASE_SERVICE_KEY` | Service role key from Supabase Dashboard |
| `GEMINI_API_KEY` | API key from Google AI Studio |

### Frontend (`frontend/.env.local`)
| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | FastAPI backend URL (default: `http://localhost:8000`) |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/upload` | Upload and ingest a PDF/TXT document |
| `POST` | `/query` | Ask a question (RAG retrieval + generation) |
| `GET` | `/documents` | List all uploaded documents |
| `DELETE` | `/documents/{id}` | Delete a document and its chunks |
| `GET` | `/health` | Health check |

## Tech Stack

- **Frontend:** Next.js 15 (App Router) + TailwindCSS
- **Backend:** Python FastAPI
- **Database:** Supabase PostgreSQL + pgvector
- **AI:** Google Gemini (text-embedding-004 + gemini-1.5-flash)
