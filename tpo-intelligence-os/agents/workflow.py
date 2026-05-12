"""
workflow.py
===========
LangGraph multi-agent orchestration for TPO Intelligence OS.

Agents:
  1. Ingestor      — Polls placement email inbox (simulated)
  2. DueDiligence  — Researches company via Tavily
  3. Matcher       — RAG-based candidate matching via Pinecone
  4. ResponseArch  — Drafts recruiter reply email

Human-in-the-Loop (HITL):
  A checkpoint is inserted before ResponseArchitect.
  The workflow pauses and waits for TPO approval via the dashboard.
"""

import os
import json
import operator
import requests
from typing import TypedDict, Annotated, Optional
from dotenv import load_dotenv

load_dotenv()

import groq
from langchain_tavily import TavilySearch
from sentence_transformers import SentenceTransformer
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
GROQ_EMBED_MODEL = os.getenv("GROQ_EMBED_MODEL", "nomic-embed-text-v1_5")

USE_OLLAMA = os.getenv("USE_OLLAMA", "false").lower() == "true"
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:1b") # smaller model recommended for CPU
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/chat")

groq_client = groq.Groq(api_key=GROQ_API_KEY)
tavily = TavilySearch(max_results=5)
_embedder = SentenceTransformer("all-MiniLM-L6-v2")


def groq_chat(prompt: str, temperature: float = 0.3, max_tokens: int = 2048) -> str:
    if USE_OLLAMA:
        payload = {
            "model": OLLAMA_MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens
            }
        }
        try:
            response = requests.post(OLLAMA_URL, json=payload)
            response.raise_for_status()
            return response.json()["message"]["content"]
        except Exception as e:
            print(f"[OLLAMA ERROR] {e}")
            return "{}"

    response = groq_client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=temperature,
        max_tokens=max_tokens,
    )
    return response.choices[0].message.content


def groq_embed(text: str) -> list[float]:
    return _embedder.encode(text, normalize_embeddings=True).tolist()

# ============================================================
# State Schema
# ============================================================

class DriveState(TypedDict):
    drive_id: str
    company_name: str
    role: str
    job_description: str
    recruiter_email: str
    recruiter_name: str

    # Agent outputs
    due_diligence_report: Optional[dict]
    trust_score: Optional[float]
    matched_candidates: Annotated[list, operator.add]
    email_draft: Optional[dict]

    # HITL
    hitl_approved: bool
    agent_logs: Annotated[list, operator.add]


# ============================================================
# Agent Nodes
# ============================================================

def ingestor_node(state: DriveState) -> dict:
    """Already handled by Node.js ingestor. This node validates the state."""
    log = f"[INGESTOR] Drive received: {state['company_name']} — {state['role']}"
    print(log)
    return {"agent_logs": [{"agent": "INGESTOR", "message": log}]}


def due_diligence_node(state: DriveState) -> dict:
    company = state["company_name"]
    print(f"[DUE_DILIGENCE] Researching {company}...")

    results = tavily.invoke(f"{company} Glassdoor reviews employee rating India")
    results2 = tavily.invoke(f"{company} layoffs news 2024 2025")
    results3 = tavily.invoke(f"{company} office locations India Chandigarh")

    context = "\n\n".join([
        f"Reviews:\n{results}",
        f"News:\n{results2}",
        f"Offices:\n{results3}",
    ])

    prompt = f"""You are a Corporate Due Diligence Agent for a college Placement Office.
Analyze this data for "{company}" and return a JSON trust report:
{{
  "trust_score": 0-100,
  "glassdoor_rating": null or float,
  "green_flags": [...],
  "red_flags": [...],
  "verdict": "Recommended|Neutral|Proceed with Caution",
  "recent_news_summary": "..."
}}

Data:
{context}

Return JSON only."""

    response_text = groq_chat(prompt)
    try:
        report = json.loads(response_text)
    except Exception:
        report = {"trust_score": 50, "verdict": "Neutral", "error": "Parse failed"}

    log = f"[DUE_DILIGENCE] Trust Score: {report.get('trust_score')}/100 — {report.get('verdict')}"
    print(log)
    return {
        "due_diligence_report": report,
        "trust_score": report.get("trust_score", 50),
        "agent_logs": [{"agent": "DUE_DILIGENCE", "message": log}],
    }


def matcher_node(state: DriveState) -> dict:
    from pinecone import Pinecone
    pc = Pinecone(api_key=os.environ["PINECONE_API_KEY"])
    index = pc.Index(os.environ.get("PINECONE_INDEX", "tpo-resumes"))

    jd_embedding = groq_embed(state["job_description"])
    results = index.query(vector=jd_embedding, top_k=10, include_metadata=True)

    candidates = [
        {**m.metadata, "student_id": m.id, "score": round(m.score * 100, 1)}
        for m in results.matches
    ]

    log = f"[MATCHER] Found {len(candidates)} matching candidates for {state['role']}"
    print(log)
    return {
        "matched_candidates": candidates,
        "agent_logs": [{"agent": "MATCHER", "message": log}],
    }


def hitl_checkpoint_node(state: DriveState) -> dict:
    """
    HITL: Pause here. The workflow will not proceed to ResponseArchitect
    until hitl_approved is set to True by the TPO via the dashboard.
    """
    log = "[HITL] Waiting for TPO approval before sending email..."
    print(log)
    return {"agent_logs": [{"agent": "SYSTEM", "message": log}]}


def response_architect_node(state: DriveState) -> dict:
    candidates_list = "\n".join([
        f"{i+1}. {c.get('name')} | {c.get('branch')} | CGPA: {c.get('cgpa', 'N/A')} | Match: {c.get('score')}%"
        for i, c in enumerate(state["matched_candidates"][:10])
    ])

    prompt = f"""You are a TPO Email Drafter. Write a professional email to a recruiter.
Return JSON: {{"subject": "...", "body": "..."}}

Context:
- Recruiter: {state['recruiter_name']} at {state['company_name']}
- Role: {state['role']}
- Shortlisted Candidates:
{candidates_list}

JSON only."""

    response_text = groq_chat(prompt)
    try:
        draft = json.loads(response_text)
    except Exception:
        draft = {"subject": f"Re: {state['role']} — Candidate Shortlist", "body": response_text}

    log = f"[RESPONSE_ARCHITECT] Email draft ready for {state['company_name']}"
    print(log)
    return {
        "email_draft": draft,
        "agent_logs": [{"agent": "RESPONSE_ARCHITECT", "message": log}],
    }


# ============================================================
# Conditional Edge: HITL Gate
# ============================================================

def should_draft_email(state: DriveState) -> str:
    return "response_architect" if state.get("hitl_approved") else END


# ============================================================
# Build the Graph
# ============================================================

def build_workflow() -> StateGraph:
    checkpointer = MemorySaver()
    graph = StateGraph(DriveState)

    graph.add_node("ingestor", ingestor_node)
    graph.add_node("due_diligence", due_diligence_node)
    graph.add_node("matcher", matcher_node)
    graph.add_node("hitl_checkpoint", hitl_checkpoint_node)
    graph.add_node("response_architect", response_architect_node)

    graph.set_entry_point("ingestor")
    graph.add_edge("ingestor", "due_diligence")
    graph.add_edge("due_diligence", "matcher")
    graph.add_edge("matcher", "hitl_checkpoint")
    graph.add_conditional_edges("hitl_checkpoint", should_draft_email)
    graph.add_edge("response_architect", END)

    return graph.compile(checkpointer=checkpointer, interrupt_before=["response_architect"])


# ============================================================
# Main
# ============================================================

if __name__ == "__main__":
    workflow = build_workflow()

    initial_state: DriveState = {
        "drive_id": "demo-001",
        "company_name": "Infosys",
        "role": "Software Engineer",
        "job_description": "Looking for a software engineer with strong Python, REST APIs, and SQL skills.",
        "recruiter_email": "hr@infosys.com",
        "recruiter_name": "Priya Sharma",
        "due_diligence_report": None,
        "trust_score": None,
        "matched_candidates": [],
        "email_draft": None,
        "hitl_approved": False,
        "agent_logs": [],
    }

    config = {"configurable": {"thread_id": "demo-001"}}

    print("\n=== TPO Intelligence OS — Workflow Starting ===\n")
    for step in workflow.stream(initial_state, config):
        print(f"[STEP] {list(step.keys())}")

    print("\n⏸  Workflow paused at HITL checkpoint. Awaiting TPO approval...\n")

    # Simulate TPO approval
    approval_update = {"hitl_approved": True}
    for step in workflow.stream(approval_update, config):
        print(f"[STEP] {list(step.keys())}")

    final = workflow.get_state(config)
    print("\n=== Workflow Complete ===")
    print(f"Email Draft: {json.dumps(final.values.get('email_draft'), indent=2)}")
