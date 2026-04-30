# TPO Intelligence OS — Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     TPO Intelligence OS                       │
│                                                              │
│  ┌──────────────┐    ┌─────────────────┐    ┌────────────┐  │
│  │   Frontend   │    │    Backend API   │    │  Agents    │  │
│  │  React + TW  │◄──►│  Node/Express   │◄──►│  LangGraph │  │
│  │  Port 5173   │    │   Port 4000     │    │  (Python)  │  │
│  └──────┬───────┘    └────────┬────────┘    └─────┬──────┘  │
│         │                     │                   │          │
│         │ WebSocket           │                   │          │
│         │ /ws/agents          ▼                   ▼          │
│         │            ┌────────────────┐   ┌──────────────┐  │
│         │            │   Supabase     │   │   Pinecone   │  │
│         └───────────►│  PostgreSQL    │   │  Vector DB   │  │
│                      │  + Auth        │   │  (Resumes)   │  │
│                      └────────────────┘   └──────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Agent Pipeline

```
Gmail Ingestor
      │
      ▼
Due Diligence Agent (Tavily)
      │
      ▼
Matcher Agent (RAG → Pinecone)
      │
      ▼
  ⏸ HITL CHECKPOINT ⏸
  (TPO Approves via UI)
      │
      ▼
Response Architect
(Draft + Send Email)
```

## LLM Strategy

| Layer         | Primary     | Fallback |
|---------------|-------------|----------|
| Chat/Analysis | OpenAI GPT-4o | Groq Llama-3.1-70b |
| Embeddings    | text-embedding-3-small | — |

## Data Flow

1. **Resume Ingestion**: PDF → Text → Embedding → Pinecone + Supabase
2. **Email Ingestion**: Gmail API → LLM Parsing → `placement_drives` table
3. **Due Diligence**: Tavily x4 queries → LLM → Trust Score → stored in drive
4. **Matching**: JD → Embedding → Pinecone query → top-10 students
5. **HITL**: Drive status = `matched` → TPO approves → status = `approved`
6. **Outreach**: LLM drafts email → Gmail API sends (only post-approval)

## WebSocket Events

```json
{
  "type": "AGENT_LOG",
  "agent": "MATCHER",
  "level": "success",
  "message": "Found 10 matching candidates.",
  "meta": { "count": 10 },
  "timestamp": "2025-01-01T10:00:00Z"
}
```

Agents: `INGESTOR` | `DUE_DILIGENCE` | `MATCHER` | `RESPONSE_ARCHITECT` | `SYSTEM`
Levels: `info` | `success` | `warning` | `error`
