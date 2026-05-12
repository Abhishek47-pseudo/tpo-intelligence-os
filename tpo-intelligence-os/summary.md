# TPO Intelligence OS - Project Summary

## Project Overview
**TPO Intelligence OS** is a B2B enterprise application designed specifically for college Training and Placement Offices (TPO). It leverages a multi-agent AI architecture to automate and streamline the entire campus placement workflow—from ingesting placement drive emails and performing corporate due diligence, to vectorizing student resumes, matching candidates to job descriptions, and drafting recruiter communications.

## Tech Stack & Infrastructure
The project is built as a full-stack AI platform, combining modern web technologies with agentic orchestration:

- **Frontend**: React.js, Tailwind CSS, Shadcn UI, and Lucide Icons. Features real-time agent monitoring via WebSockets.
- **Backend**: Python-based REST API built with **FastAPI** (originally transitioned from Node.js/Express, now running via Uvicorn).
- **Database & Auth**: **Supabase** (PostgreSQL) handles relational data (users, placement drives) and OAuth/JWT-based authentication with role-based access control (e.g., TPO, Admin, Student).
- **Vector Database**: **Pinecone** is used to store and query vectorized student resumes for RAG-based matching.
- **AI Orchestration**: **LangGraph** (Python) orchestrates a multi-agent state graph pipeline.
- **LLM Provider**: **Groq** (Llama-3.3-70b/Llama-3.1-70b) serves as the primary fast inference engine, with local **Ollama** models as an offline/CPU-only fallback.
- **Embeddings**: Local HuggingFace Transformers (`sentence-transformers/all-MiniLM-L6-v2`) handles vector embeddings, completely decoupling from OpenAI.
- **Web Tools**: **Tavily API** is utilized for real-time web search and corporate due diligence.
- **Package Management**: **uv** is utilized for fast Python dependency resolution and isolated virtual environments.

## Multi-Agent Workflow
The core intelligence of the platform runs via a LangGraph state graph (`agents/workflow.py`) composed of several AI agents:

1. **Ingestor Node**: Polls and parses placement emails to extract structured job drive data (Company, Role, Job Description, Recruiter Info).
2. **Due Diligence Agent**: Conducts automated web research using Tavily (Glassdoor ratings, recent layoffs, office locations, financial health) to generate a "Trust Score" and corporate verdict for the TPO.
3. **Matcher Agent (RAG)**: Generates embeddings for the parsed Job Description using local SentenceTransformers, then queries the Pinecone vector database to retrieve the top 10 best-matching student resumes based on semantic similarity.
4. **Human-In-The-Loop (HITL) Checkpoint**: Pauses the workflow. The system requires manual TPO approval from the web dashboard before any external communication is drafted.
5. **Response Architect**: Once approved, drafts a highly personalized response email to the recruiter containing the shortlisted candidate summary and a secure dashboard link.

## Key Features
- **Live Agent Feed**: A real-time WebSocket connection streams the internal thoughts and execution logs of the AI agents directly to the frontend dashboard.
- **Automated Corporate Vetting**: Protects students by automatically flagging risky companies or recent mass layoffs via the Due Diligence Agent.
- **Student Vault**: A searchable, vectorized repository of student resumes built using `PyPDF2` and local HuggingFace embeddings.
- **Role-Based Workflows**: Multi-role infrastructure allowing distinct views and permissions for TPOs vs. Students.

## Recent Architectural Milestones (Project History)
Based on recent development logs, the project has undergone significant hardening:
- **Decoupling from OpenAI**: Completely replaced OpenAI with Groq for LLM tasks and local HuggingFace (`sentence-transformers`) for embedding generation.
- **Backend Migration**: Shifted towards a Python FastAPI backend for seamless integration with AI tooling, resolving legacy node.js deprecated API responses.
- **Supabase Integration**: Finalized user profile tables and synchronized multi-role JWT authentication flow between the frontend and backend.
- **Local Fallbacks**: Implemented logic to allow CPU-only execution using local Ollama models.

## Project Structure
```text
tpo-intelligence-os/
├── frontend/               # React Application (UI, Dashboards, Hooks)
├── backend/                # FastAPI Application
│   ├── main.py             # Core API endpoints, Supabase Auth, WebSockets, RAG logic
│   ├── package.json        # Contains execution scripts leveraging virtual environments
│   └── .venv/              # Isolated uv virtual environment
├── agents/                 # AI Logic & Pipelines
│   ├── workflow.py         # LangGraph multi-agent pipeline definition
│   ├── pdf_to_vector.py    # Batch processing script for parsing and embedding PDFs
│   └── requirements.txt    # LangChain, LangGraph, Pinecone, Groq dependencies
├── testing/                # Sandbox environments and evaluation scripts
│   ├── requirements.txt    # Testing dependencies (Streamlit, PyMuPDF, etc.)
│   └── ...
└── docs/                   # System references (Architecture, SQL schemas, APIs)
```
