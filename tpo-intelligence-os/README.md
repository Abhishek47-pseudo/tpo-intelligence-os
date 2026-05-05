# TPO Intelligence OS

> A B2B enterprise system for college Placement Offices using multi-agent AI architecture.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Tailwind CSS, Shadcn UI, Lucide Icons |
| Backend | Node.js, Express.js |
| Database | Supabase (PostgreSQL + Auth) |
| AI Orchestration | LangGraph (Python) |
| Vector Search | Pinecone |
| Tools | Tavily API |
| LLM | Groq Llama-3.1 (primary) |

---

## Agentic Architecture

```
Email Ingestor (simulated) → Due Diligence (Tavily) → Matcher (RAG/Pinecone)
       → ⏸ HITL Checkpoint → Response Architect → Email Sent
```

See [docs/architecture.md](./docs/architecture.md) for full diagram.

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/your-org/tpo-intelligence-os.git
cd tpo-intelligence-os
npm run install:all
```

### 2. Environment Variables

```bash
cp .env.example .env
# Fill in all values in .env
```

Required keys:
- `SUPABASE_URL` + `SUPABASE_SERVICE_KEY` + `SUPABASE_ANON_KEY`
- `PINECONE_API_KEY` + `PINECONE_INDEX` + `PINECONE_ENVIRONMENT`
- `GROQ_API_KEY`
- `TAVILY_API_KEY`
- `JWT_SECRET` (any random string)

Supabase Auth supports OAuth sign-in providers without Google Cloud dependencies.

Copy `.env` to `backend/.env` as well (or symlink).

### 3. Set Up Supabase Database

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Open the SQL Editor and run [`docs/schema.sql`](./docs/schema.sql)
3. Create a TPO user in **Authentication → Users**

### 4. Set Up Pinecone

1. Create a Pinecone account and a new index named `tpo-resumes`
2. Set dimension to **1536** (for `text-embedding-3-small`)
3. Set metric to **cosine**

### 5. Run the Application

```bash
# Start both frontend and backend
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000
- WebSocket: ws://localhost:4000/ws/agents

### 6. Vectorize Student Resumes (Python Agents)

```bash
cd agents
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Process a directory of PDFs
python pdf_to_vector.py --dir ./resumes

# Or process via CSV manifest
python pdf_to_vector.py --manifest students.csv
```

### 7. Run the LangGraph Workflow (Optional)

```bash
cd agents
python workflow.py
```

---

## Project Structure

```
tpo-intelligence-os/
├── frontend/               # React + Tailwind + Lucide
│   └── src/
│       ├── components/     # UI + Dashboard components
│       ├── pages/          # Route pages
│       ├── hooks/          # useAgentFeed (WebSocket)
│       └── lib/            # API client, Auth context
├── backend/                # Node.js + Express
│   └── src/
│       ├── routes/         # API route definitions
│       ├── controllers/    # Request handlers
│       ├── services/       # LLM, Pinecone, agents, WS
│       ├── middleware/     # Auth, error handler
│       └── config/         # Supabase client
├── agents/                 # Python LangGraph workflows
│   ├── workflow.py         # Full multi-agent pipeline
│   ├── pdf_to_vector.py    # Resume vectorization
│   └── requirements.txt
└── docs/
    ├── schema.sql          # Supabase DB schema
    ├── architecture.md     # System design
    └── api.md              # API reference
```

---

## Key Features

- **Live Agent Feed** — Real-time WebSocket log panel showing every agent action
- **Due Diligence** — Automated company research with Glassdoor rating + Trust Score
- **RAG Matching** — Embeds JD, queries Pinecone for top-10 student matches
- **Human-in-the-Loop** — TPO must click "Approve Shortlist" before any email is sent
- **LLM Provider** — Groq Llama-3.1-70b
- **Student Vault** — Paginated, searchable table of 500+ vectorized resumes

---

## Documentation

- [Architecture](./docs/architecture.md)
- [API Reference](./docs/api.md)
- [Database Schema](./docs/schema.sql)
