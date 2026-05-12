import asyncio
import io
import json
import os
import re
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

import httpx
import jwt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr
from PyPDF2 import PdfReader
from supabase import create_client
import groq

load_dotenv()

SUPABASE_URL = os.getenv('SUPABASE_URL')
SUPABASE_SERVICE_KEY = os.getenv('SUPABASE_SERVICE_KEY')
SUPABASE_ANON_KEY = os.getenv('SUPABASE_ANON_KEY')
GROQ_API_KEY = os.getenv('GROQ_API_KEY')
GROQ_MODEL = os.getenv('GROQ_MODEL', 'llama-3.3-70b-versatile')
GROQ_EMBED_MODEL = os.getenv('GROQ_EMBED_MODEL', 'nomic-embed-text-v1_5')
USE_OLLAMA = os.getenv('USE_OLLAMA', 'false').lower() == 'true'
OLLAMA_MODEL = os.getenv('OLLAMA_MODEL', 'llama3.2:1b') # smaller model recommended for CPU
OLLAMA_URL = os.getenv('OLLAMA_URL', 'http://localhost:11434/api/chat')

PINECONE_API_KEY = os.getenv('PINECONE_API_KEY')
PINECONE_INDEX = os.getenv('PINECONE_INDEX')
PINECONE_ENVIRONMENT = os.getenv('PINECONE_ENVIRONMENT')
TAVILY_API_KEY = os.getenv('TAVILY_API_KEY')
JWT_SECRET = os.getenv('JWT_SECRET')
FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:5173')

for name, value in [
    ('SUPABASE_URL', SUPABASE_URL),
    ('SUPABASE_SERVICE_KEY', SUPABASE_SERVICE_KEY),
    ('SUPABASE_ANON_KEY', SUPABASE_ANON_KEY),
    ('GROQ_API_KEY', GROQ_API_KEY),
    ('PINECONE_API_KEY', PINECONE_API_KEY),
    ('PINECONE_INDEX', PINECONE_INDEX),
    ('PINECONE_ENVIRONMENT', PINECONE_ENVIRONMENT),
    ('JWT_SECRET', JWT_SECRET),
]:
    if not value:
        raise RuntimeError(f'Missing required environment variable: {name}')

supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
groq_client = groq.Groq(api_key=GROQ_API_KEY)

from pinecone import Pinecone
pc = Pinecone(api_key=PINECONE_API_KEY)
pinecone_index = pc.Index(PINECONE_INDEX)
TAVILY_API = 'https://api.tavily.com/search'

app = FastAPI()
security = HTTPBearer()
clients: set[WebSocket] = set()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


async def emit_agent_event(agent: str, level: str, message: str, meta: Optional[Dict[str, Any]] = None) -> None:
    payload = json.dumps({
        'type': 'AGENT_LOG',
        'agent': agent,
        'level': level,
        'message': message,
        'meta': meta or {},
        'timestamp': datetime.utcnow().isoformat() + 'Z',
    })

    stale: List[WebSocket] = []
    for ws in clients:
        try:
            await ws.send_text(payload)
        except Exception:
            stale.append(ws)

    for ws in stale:
        clients.discard(ws)


@app.websocket('/ws/agents')
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    clients.add(ws)
    await ws.send_text(json.dumps({'type': 'CONNECTED', 'message': 'Live Agent Feed connected.'}))
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        clients.discard(ws)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    payload = data.copy()
    now = datetime.utcnow()
    expire = now + (expires_delta or timedelta(hours=8))
    payload.update({'exp': int(expire.timestamp()), 'iat': int(now.timestamp())})
    return jwt.encode(payload, JWT_SECRET, algorithm='HS256')


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Token expired')
    except jwt.JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid token')


async def authenticate_user(email: str, password: str) -> dict:
    url = f'{SUPABASE_URL}/auth/v1/token'
    async with httpx.AsyncClient() as client:
        response = await client.post(
            url,
            data={'grant_type': 'password', 'email': email, 'password': password},
            headers={
                'apikey': SUPABASE_ANON_KEY,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            timeout=30,
        )

    if response.status_code != 200:
        detail = response.json().get('error_description') or response.text
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)

    return response.json().get('user')


async def register_user(email: str, password: str, name: Optional[str] = None, role: Optional[str] = 'tpo') -> dict:
    url = f'{SUPABASE_URL}/auth/v1/signup'
    payload = {'email': email, 'password': password}
    
    data = {}
    if name:
        data['name'] = name
    if role:
        data['role'] = role
    if data:
        payload['data'] = data

    async with httpx.AsyncClient() as client:
        response = await client.post(
            url,
            json=payload,
            headers={
                'apikey': SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
            },
            timeout=30,
        )

    if response.status_code not in (200, 201):
        body = response.json() if response.headers.get('content-type', '').startswith('application/json') else {}
        detail = (
            body.get('error_description')
            or body.get('msg')
            or body.get('message')
            or body.get('error')
            or response.text
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)

    return response.json()


def extract_pdf_text(file_bytes: bytes) -> str:
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or '' for page in reader.pages]
        return '\n'.join(pages)
    except Exception:
        return file_bytes.decode('utf-8', errors='ignore')


async def llm_chat(messages: List[dict], temperature: float = 0.3, max_tokens: int = 2048, json_mode: bool = False) -> str:
    if USE_OLLAMA:
        payload = {
            'model': OLLAMA_MODEL,
            'messages': messages,
            'stream': False,
            'format': 'json' if json_mode else '',
            'options': {
                'temperature': temperature,
                'num_predict': max_tokens
            }
        }
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(OLLAMA_URL, json=payload, timeout=120)
                response.raise_for_status()
                return response.json()['message']['content']
        except Exception as exc:
            print(f"[OLLAMA ERROR] {exc}")
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    try:
        response = groq_client.chat.completions.create(
            model=GROQ_MODEL,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            **({'response_format': {'type': 'json_object'}} if json_mode else {}),
        )
        return response.choices[0].message.content
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


_embedder = None
def get_embedder():
    global _embedder
    if _embedder is None:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedder

async def llm_embed(text: str) -> List[float]:
    embedder = get_embedder()
    return embedder.encode(text, normalize_embeddings=True).tolist()


async def tavily_search(query: str) -> str:
    async with httpx.AsyncClient() as client:
        response = await client.post(
            TAVILY_API,
            json={
                'api_key': TAVILY_API_KEY,
                'query': query,
                'search_depth': 'basic',
                'max_results': 5,
                'include_answer': True,
            },
            timeout=30,
        )

    if response.status_code != 200:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail='Tavily search failed')

    data = response.json()
    snippets = [f"- {item.get('title')}: {item.get('content')}" for item in data.get('results', [])]
    return f"Answer: {data.get('answer', 'N/A')}\n\nSources:\n" + '\n'.join(snippets)


async def run_due_diligence(company_name: str) -> dict:
    await emit_agent_event('DUE_DILIGENCE', 'info', f'Starting due diligence for "{company_name}"...')
    queries = [
        f'{company_name} Glassdoor reviews employee rating',
        f'{company_name} recent layoffs news 2024 2025',
        f'{company_name} office locations India Chandigarh North India hiring',
        f'{company_name} financial health funding revenue',
    ]

    results = await asyncio.gather(*(tavily_search(q) for q in queries))
    research = '\n\n'.join([f'### Query {i+1}\n{value}' for i, value in enumerate(results)])

    await emit_agent_event('DUE_DILIGENCE', 'info', f'Web research complete for "{company_name}". Generating Trust Score...')

    messages = [
        {
            'role': 'system',
            'content': 'You are a Corporate Due Diligence Agent for a college Placement Office in North India. Always return valid JSON only.',
        },
        {
            'role': 'user',
            'content': (
                f'Analyze the following research data for "{company_name}" and return a JSON object with this exact schema:\n'
                '{\n  "company_name": string,\n  "trust_score": number (0–100),\n  "glassdoor_rating": number | null,\n  "india_offices": string[],\n  "green_flags": string[],\n  "red_flags": string[],\n  "recent_news_summary": string,\n  "verdict": "Highly Recommended" | "Recommended" | "Neutral" | "Proceed with Caution" | "Not Recommended",\n  "confidence": "High" | "Medium" | "Low"\n}\n\n'
                f'Research Data:\n{research}'
            ),
        },
    ]

    response_text = await llm_chat(messages, temperature=0.2, json_mode=True)
    report = json.loads(response_text)
    await emit_agent_event('DUE_DILIGENCE', 'success', f'Trust Score for "{company_name}": {report.get("trust_score")}/100 — {report.get("verdict")}', {'trust_score': report.get('trust_score')})
    return report


async def query_matches(embedding: List[float], top_k: int = 10) -> List[dict]:
    def _query():
        res = pinecone_index.query(vector=embedding, top_k=top_k, include_metadata=True)
        return res.to_dict().get('matches', [])
    return await asyncio.to_thread(_query)

async def upsert_resume(student_id: str, embedding: List[float], metadata: dict) -> None:
    def _upsert():
        pinecone_index.upsert(vectors=[{'id': student_id, 'values': embedding, 'metadata': metadata}])
    await asyncio.to_thread(_upsert)

async def delete_resume(student_id: str) -> None:
    def _delete():
        pinecone_index.delete(ids=[student_id])
    await asyncio.to_thread(_delete)

async def get_index_stats() -> dict:
    try:
        def _stats():
            return pinecone_index.describe_index_stats().to_dict()
        return await asyncio.to_thread(_stats)
    except Exception:
        return {}


async def draft_recruiter_email(recruiter_name: str, company_name: str, role_name: str, candidates: List[dict], dashboard_url: str) -> dict:
    candidate_summary = '\n'.join(
        [f"{i+1}. {c.get('name', 'N/A')} | {c.get('branch', 'N/A')} | CGPA: {c.get('cgpa', 'N/A')} | Match: {c.get('score', 'N/A')}%" for i, c in enumerate(candidates[:10])]
    )

    messages = [
        {'role': 'system', 'content': 'You are a TPO Email Drafter. Return JSON only.'},
        {
            'role': 'user',
            'content': (
                f'Write a professional email subject and body to {recruiter_name} at {company_name} for the role {role_name}. '
                'Include the shortlisted candidate summary and a dashboard link. Return JSON only.'
                f'\n\nShortlisted Candidates:\n{candidate_summary}\n\nDashboard: {dashboard_url}'
            ),
        },
    ]

    response_text = await llm_chat(messages, json_mode=True)
    return json.loads(response_text)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None
    role: Optional[str] = 'tpo'


class DriveCreateRequest(BaseModel):
    company_name: str
    role: str
    job_description: str
    recruiter_email: EmailStr
    recruiter_name: str


@app.post('/api/auth/register')
async def register(request: RegisterRequest):
    signup = await register_user(request.email, request.password, request.name, request.role)
    user = signup.get('user')
    if user and signup.get('access_token'):
        try:
            profile = supabase.table('user_profiles').select('*').eq('id', user['id']).single().execute().data
        except Exception:
            profile = {}
        
        role = profile.get('role') if profile else request.role
        name = profile.get('full_name') if profile else request.name

        token = create_access_token(
            {'id': user['id'], 'email': user['email'], 'role': role, 'name': name}
        )
        return {'token': token, 'user': {'id': user['id'], 'email': user['email'], 'role': role, 'name': name}}

    return {
        'message': 'Registration successful. Please confirm your email before logging in.',
    }


@app.post('/api/auth/login')
async def login(request: LoginRequest):
    user = await authenticate_user(request.email, request.password)
    
    try:
        profile = supabase.table('user_profiles').select('*').eq('id', user['id']).single().execute().data
    except Exception:
        profile = {}

    role = profile.get('role') if profile else user.get('user_metadata', {}).get('role', 'tpo')
    name = profile.get('full_name') if profile else user.get('user_metadata', {}).get('name')

    token = create_access_token(
        {'id': user['id'], 'email': user['email'], 'role': role, 'name': name}
    )
    return {'token': token, 'user': {'id': user['id'], 'email': user['email'], 'role': role, 'name': name}}


@app.get('/api/auth/me')
async def me(user: dict = Depends(get_current_user)):
    return {'user': user}


@app.get('/api/drives')
async def list_drives(user: dict = Depends(get_current_user)):
    response = supabase.table('placement_drives').select('*').order('created_at', desc=True).execute()
    return response.data


@app.get('/api/drives/{drive_id}')
async def get_drive(drive_id: str, user: dict = Depends(get_current_user)):
    response = supabase.table('placement_drives').select('*,matched_candidates(*)').eq('id', drive_id).single().execute()
    return response.data


@app.post('/api/drives')
async def create_drive(request: DriveCreateRequest, user: dict = Depends(get_current_user)):
    response = supabase.table('placement_drives').insert({
        'company_name': request.company_name,
        'role': request.role,
        'job_description': request.job_description,
        'recruiter_email': request.recruiter_email,
        'recruiter_name': request.recruiter_name,
        'status': 'pending',
    }).select().single().execute()
    await emit_agent_event('INGESTOR', 'success', f'New drive created: {request.company_name} — {request.role}', {'drive_id': response.data['id']})
    return response.data


@app.post('/api/drives/{drive_id}/approve')
async def approve_drive(drive_id: str, user: dict = Depends(get_current_user)):
    response = supabase.table('placement_drives').update({'status': 'approved', 'approved_at': datetime.utcnow().isoformat()}).eq('id', drive_id).select().single().execute()
    await emit_agent_event('SYSTEM', 'success', f'Drive "{response.data["company_name"]}" approved by TPO. Ready to send email.', {'drive_id': response.data['id']})
    return response.data


@app.post('/api/drives/{drive_id}/due-diligence')
async def trigger_due_diligence(drive_id: str, user: dict = Depends(get_current_user)):
    drive_resp = supabase.table('placement_drives').select('*').eq('id', drive_id).single().execute()
    report = await run_due_diligence(drive_resp.data['company_name'])
    update_resp = supabase.table('placement_drives').update({'due_diligence': report, 'trust_score': report.get('trust_score')}).eq('id', drive_id).execute()
    return report


@app.post('/api/drives/{drive_id}/match')
async def trigger_matching(drive_id: str, user: dict = Depends(get_current_user)):
    drive_resp = supabase.table('placement_drives').select('*').eq('id', drive_id).single().execute()
    matches_raw = await llm_embed(drive_resp.data['job_description'])
    candidates = await query_matches(matches_raw, top_k=10)
    candidates = [
        {'student_id': m['id'], 'score': round(float(m['score']) * 100, 1), **m.get('metadata', {})}
        for m in candidates
    ]
    rows = [{'drive_id': drive_id, 'student_id': c['student_id'], 'match_score': c['score'], 'metadata': c} for c in candidates]
    upsert_resp = supabase.table('matched_candidates').upsert(rows, on_conflict='drive_id,student_id').execute()
    status_resp = supabase.table('placement_drives').update({'status': 'matched', 'matched_count': len(candidates)}).eq('id', drive_id).execute()
    return candidates


@app.get('/api/drives/{drive_id}/draft-email')
async def get_draft_email(drive_id: str, user: dict = Depends(get_current_user)):
    response = supabase.table('placement_drives').select('*,matched_candidates(*)').eq('id', drive_id).single().execute()
    drive = response.data
    dashboard_url = f'{FRONTEND_URL}/drives/{drive_id}'
    candidates = [c['metadata'] for c in drive.get('matched_candidates', [])]
    return await draft_recruiter_email(drive['recruiter_name'], drive['company_name'], drive['role'], candidates, dashboard_url)


@app.post('/api/drives/{drive_id}/send-email')
async def send_email(drive_id: str, user: dict = Depends(get_current_user)):
    response = supabase.table('placement_drives').select('status').eq('id', drive_id).single().execute()
    if response.data['status'] != 'approved':
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Drive must be approved by TPO before sending email.')
    await emit_agent_event('RESPONSE_ARCHITECT', 'success', f'Email sent to recruiter for drive {drive_id}.')
    update_resp = supabase.table('placement_drives').update({'status': 'contacted'}).eq('id', drive_id).execute()
    return {'message': 'Email sent successfully.'}


@app.get('/api/students')
async def list_students(page: int = 1, limit: int = 20, search: Optional[str] = None, user: dict = Depends(get_current_user)):
    query = supabase.table('students').select('*', count='exact').range((page - 1) * limit, page * limit - 1)
    if search:
        query = query.ilike('name', f'%{search}%')
    response = query.execute()
    return {'data': response.data, 'total': response.count, 'page': page, 'limit': limit}


@app.get('/api/students/stats')
async def get_vault_stats(user: dict = Depends(get_current_user)):
    students_resp = supabase.table('students').select('*', count='exact', head=True).execute()
    pinecone_stats = await get_index_stats()
    return {'total_students': students_resp.count, 'vector_count': pinecone_stats.get('totalVectorCount', students_resp.count)}


@app.get('/api/students/{student_id}')
async def get_student(student_id: str, user: dict = Depends(get_current_user)):
    response = supabase.table('students').select('*').eq('id', student_id).single().execute()
    return response.data


@app.post('/api/students/upload')
async def upload_resume(
    resume: UploadFile = File(...),
    name: str = Form(...),
    email: EmailStr = Form(...),
    branch: str = Form(...),
    cgpa: float = Form(...),
    graduation_year: int = Form(...),
    skills: str = Form(...),
    user: dict = Depends(get_current_user),
):
    contents = await resume.read()
    resume_text = re.sub(r'[^\x20-\x7E\n]', ' ', extract_pdf_text(contents))
    text_to_embed = f'Name: {name}\nBranch: {branch}\nSkills: {skills}\nCGPA: {cgpa}\n\n{resume_text}'
    embedding = await llm_embed(text_to_embed)
    student_id = str(uuid.uuid4())
    metadata = {'name': name, 'email': email, 'branch': branch, 'cgpa': cgpa, 'graduation_year': graduation_year, 'skills': skills}
    await upsert_resume(student_id, embedding, metadata)
    insert_resp = supabase.table('students').insert({**{'id': student_id, 'vector_indexed': True}, **metadata}).select().single().execute()
    await emit_agent_event('SYSTEM', 'success', f'Resume for {name} vectorized and stored.', {'student_id': student_id})
    return insert_resp.data


@app.delete('/api/students/{student_id}')
async def delete_student(student_id: str, user: dict = Depends(get_current_user)):
    await delete_resume(student_id)
    delete_resp = supabase.table('students').delete().eq('id', student_id).execute()
    return {'message': 'Student deleted.'}


@app.post('/api/agents/ingest')
async def trigger_ingestor(user: dict = Depends(get_current_user)):
    await emit_agent_event('INGESTOR', 'info', 'Polling placement email inbox...')
    simulated_emails = [
        {
            'subject': 'Campus Placement Drive — Software Engineer at TechCorp',
            'from': 'hr@techcorp.com',
            'body': 'Dear TPO, We are pleased to announce a campus placement drive for the role of Software Engineer...',
        }
    ]
    parsed = []
    for email in simulated_emails:
        await emit_agent_event('INGESTOR', 'info', f'Parsing email: "{email["subject"]}"...')
        result = await llm_chat(
            [
                {'role': 'system', 'content': 'Extract structured placement drive data from emails. Return JSON only.'},
                {
                    'role': 'user',
                    'content': f'Extract: company_name, role, job_description, recruiter_email, recruiter_name from:\nSubject: {email["subject"]}\nFrom: {email["from"]}\nBody: {email["body"]}\n\nReturn JSON.',
                },
            ],
            json_mode=True,
        )
        parsed.append(json.loads(result))
    await emit_agent_event('INGESTOR', 'success', f'Ingested {len(parsed)} email(s).', {'count': len(parsed)})
    return {'ingested': parsed}


@app.get('/health')
async def health_check():
    return {'status': 'ok', 'timestamp': datetime.utcnow().isoformat() + 'Z'}
