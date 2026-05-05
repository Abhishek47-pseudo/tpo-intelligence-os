# TPO Intelligence OS — API Reference

Base URL: `http://localhost:4000/api`

All endpoints except `/auth/login` require:
```
Authorization: Bearer <jwt_token>
```

---

## Auth

### POST /auth/login
```json
{ "email": "tpo@college.edu", "password": "secret" }
```
Response: `{ "token": "...", "user": { "id": "...", "email": "..." } }`

### GET /auth/me
Response: `{ "user": { "id": "...", "email": "..." } }`

---

## Placement Drives

### GET /drives
Returns all drives ordered by `created_at` DESC.

### GET /drives/:id
Returns drive with `matched_candidates` joined.

### POST /drives
```json
{
  "company_name": "Infosys",
  "role": "Software Engineer",
  "job_description": "...",
  "recruiter_name": "Priya Sharma",
  "recruiter_email": "hr@infosys.com"
}
```

### POST /drives/:id/due-diligence
Triggers the Due Diligence Agent. Returns `DueDiligenceReport`.

### POST /drives/:id/match
Triggers the Matcher Agent. Returns array of matched candidates.

### POST /drives/:id/approve
**HITL checkpoint.** Sets `status = 'approved'`. Required before sending email.

### GET /drives/:id/draft-email
Triggers Response Architect. Returns `{ subject, body }`.

### POST /drives/:id/send-email
Sends email via a delivery placeholder. **Requires `status = 'approved'`** (HITL guard).

---

## Students

### GET /students?page=1&limit=20&search=Arjun
Paginated list. Returns `{ data, total, page, limit }`.

### GET /students/stats
Returns `{ total_students, vector_count }`.

### POST /students/upload
Multipart form data:
- `resume` (PDF file, max 5MB)
- `name`, `email`, `branch`, `cgpa`, `graduation_year`, `skills`

### DELETE /students/:id
Removes from Supabase and Pinecone.

---

## Agents

### POST /agents/ingest
Manually triggers the email ingestor simulation. Returns parsed email data.

---

## WebSocket

`ws://localhost:4000/ws/agents`

Events emitted:
```json
{
  "type": "AGENT_LOG",
  "agent": "MATCHER",
  "level": "success",
  "message": "Found 10 matching candidates.",
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```
