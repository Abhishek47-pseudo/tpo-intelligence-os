"""
seed_synthetic_data.py
======================
Generates synthetic student records and populates:
  1. Pinecone  — resume text embeddings for semantic matching
  2. Supabase  — student metadata rows in the `students` table

Usage:
    python seed_synthetic_data.py                  # 50 students (default)
    python seed_synthetic_data.py --count 200      # custom count
    python seed_synthetic_data.py --count 50 --dry-run   # preview only, no writes

Requirements: same .venv as the rest of the agents/ directory.
"""

import argparse
import os
import random
import uuid
from typing import Optional

from dotenv import load_dotenv

load_dotenv()

# ── Heavy imports after env is loaded ────────────────────────────────────────
from pinecone import Pinecone, ServerlessSpec
from sentence_transformers import SentenceTransformer
from supabase import create_client

# ── Clients ───────────────────────────────────────────────────────────────────
PINECONE_API_KEY = os.environ["PINECONE_API_KEY"]
PINECONE_INDEX   = os.environ.get("PINECONE_INDEX", "tpo-app")
SUPABASE_URL     = os.environ["SUPABASE_URL"]
SUPABASE_KEY     = os.environ["SUPABASE_SERVICE_KEY"]

pc        = Pinecone(api_key=PINECONE_API_KEY)
supabase  = create_client(SUPABASE_URL, SUPABASE_KEY)
embedder  = SentenceTransformer("all-MiniLM-L6-v2")

EMBED_DIM = 384
BATCH_SIZE = 50   # Pinecone upsert batch size


# ── Synthetic Data Pools ──────────────────────────────────────────────────────

FIRST_NAMES = [
    "Aarav", "Arjun", "Aditya", "Ananya", "Bhavya", "Chirag", "Deepika",
    "Divya", "Gaurav", "Harshit", "Ishaan", "Jasleen", "Karan", "Kavya",
    "Kunal", "Lavanya", "Manav", "Meera", "Mohit", "Neha", "Nikhil",
    "Nisha", "Pankaj", "Pooja", "Pranav", "Priya", "Rahul", "Riya",
    "Rohan", "Sakshi", "Sarthak", "Shivam", "Shreya", "Simran", "Tanvi",
    "Tushar", "Uday", "Vaibhav", "Vedant", "Vidya", "Vikram", "Yash",
    "Zara", "Abhishek", "Aishwarya", "Akash", "Alisha", "Amit", "Ankita",
]

LAST_NAMES = [
    "Sharma", "Verma", "Singh", "Gupta", "Kumar", "Patel", "Joshi",
    "Mehta", "Rao", "Nair", "Reddy", "Iyer", "Bhat", "Desai", "Shah",
    "Malhotra", "Kapoor", "Chopra", "Srivastava", "Mishra", "Pandey",
    "Tiwari", "Chauhan", "Rajput", "Choudhary", "Agarwal", "Bansal",
    "Saxena", "Yadav", "Jain",
]

BRANCHES = ["CSE", "ECE", "IT", "Mechanical", "Civil", "EEE", "Chemical", "Biotechnology"]

BRANCH_SKILL_MAP = {
    "CSE": [
        "Python", "Java", "C++", "JavaScript", "React", "Node.js", "Django",
        "FastAPI", "SQL", "PostgreSQL", "MongoDB", "Docker", "Kubernetes",
        "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch",
        "Data Structures", "Algorithms", "System Design", "REST APIs",
        "Git", "Linux", "AWS", "Azure", "LangChain", "RAG", "LLMs",
    ],
    "ECE": [
        "Embedded C", "VHDL", "Verilog", "MATLAB", "Simulink", "IoT",
        "Arduino", "Raspberry Pi", "Signal Processing", "PCB Design",
        "Microcontrollers", "Python", "C++", "FPGA", "Communication Systems",
    ],
    "IT": [
        "Python", "Java", "Web Development", "React", "Angular", "Node.js",
        "SQL", "NoSQL", "Cloud Computing", "DevOps", "Docker", "REST APIs",
        "Cybersecurity", "Networking", "Linux", "Git", "Agile", "Scrum",
    ],
    "Mechanical": [
        "AutoCAD", "SolidWorks", "ANSYS", "CATIA", "MATLAB",
        "Thermodynamics", "Fluid Mechanics", "Manufacturing Processes",
        "Six Sigma", "Lean Manufacturing", "CNC Machining", "3D Printing",
    ],
    "Civil": [
        "AutoCAD", "STAAD Pro", "ETABS", "SAP2000", "Revit",
        "Structural Analysis", "Surveying", "GIS", "Primavera", "MS Project",
        "Concrete Design", "Steel Design", "Soil Mechanics",
    ],
    "EEE": [
        "PLC", "SCADA", "MATLAB", "Power Systems", "Control Systems",
        "Electrical Machines", "Power Electronics", "Embedded Systems",
        "AutoCAD Electrical", "Python", "Circuit Design",
    ],
    "Chemical": [
        "ASPEN Plus", "HYSYS", "MATLAB", "Process Simulation",
        "Heat Transfer", "Mass Transfer", "Reaction Engineering",
        "Process Safety", "Six Sigma", "Python",
    ],
    "Biotechnology": [
        "PCR", "Gel Electrophoresis", "Cell Culture", "Bioinformatics",
        "Python", "R", "BLAST", "Protein Modelling", "ELISA",
        "Molecular Biology", "Genetic Engineering",
    ],
}

PROJECT_TEMPLATES = {
    "CSE": [
        "Built a RAG-based Q&A chatbot using LangChain, Pinecone, and Groq LLM achieving 90%+ answer accuracy",
        "Developed a real-time collaborative code editor with React and WebSockets supporting 500+ concurrent users",
        "Implemented a distributed task queue using Celery and Redis processing 10k+ jobs/minute",
        "Created an ML pipeline for fraud detection with XGBoost achieving 97% AUC on imbalanced dataset",
        "Built a microservices e-commerce platform with Docker and Kubernetes on AWS EKS",
        "Designed a semantic search engine using sentence-transformers and FAISS for 1M+ document corpus",
        "Developed a CI/CD pipeline with GitHub Actions reducing deployment time by 70%",
        "Implemented a recommendation system using collaborative filtering for an OTT platform",
    ],
    "ECE": [
        "Designed a smart irrigation system using IoT sensors and MQTT protocol with cloud dashboard",
        "Built a real-time object detection system on Raspberry Pi using YOLOv8 and OpenCV",
        "Implemented UART/SPI/I2C communication protocols on STM32 microcontroller",
        "Designed a 4-layer PCB for a battery management system for EVs",
        "Developed a MATLAB Simulink model for a PID-controlled DC motor speed regulator",
    ],
    "IT": [
        "Built a full-stack hospital management system with React, Node.js, and PostgreSQL",
        "Developed a cybersecurity dashboard for network anomaly detection using ML",
        "Created a cloud-native SaaS application on Azure with auto-scaling and 99.9% uptime",
        "Implemented OAuth2 and JWT authentication for a multi-tenant SaaS platform",
    ],
    "Mechanical": [
        "Simulated stress analysis of a suspension system using ANSYS with 15% weight reduction",
        "Designed and fabricated an automated conveyor system reducing manual labour by 40%",
        "Optimised CNC machining parameters using Taguchi method reducing cycle time by 20%",
    ],
    "Civil": [
        "Analysed a G+10 residential building using ETABS and STAAD Pro for seismic zone III",
        "Designed a water treatment plant for a 50,000-population town using EPA guidelines",
        "Conducted topographic survey using Total Station and GIS for 50 acres of land",
    ],
    "EEE": [
        "Designed a solar MPPT controller with 98% efficiency using Arduino and boost converter",
        "Developed a SCADA system for a sub-station monitoring 11KV/415V distribution network",
        "Implemented a speed control system for 3-phase induction motor using VFD and PLC",
    ],
    "Chemical": [
        "Simulated a crude distillation unit using ASPEN Plus achieving 95% separation efficiency",
        "Designed a heat exchanger network reducing energy consumption by 30% using pinch analysis",
    ],
    "Biotechnology": [
        "Performed molecular docking of COVID-19 protease inhibitors using AutoDock Vina",
        "Developed a bioinformatics pipeline for SNP analysis using Python and GATK",
    ],
}

INTERNSHIP_COMPANIES = [
    "Infosys", "TCS", "Wipro", "HCL Technologies", "Tech Mahindra",
    "Accenture", "Capgemini", "IBM", "Microsoft", "Google", "Amazon",
    "Flipkart", "Paytm", "Zomato", "Swiggy", "Razorpay", "PhonePe",
    "DRDO", "ISRO", "ONGC", "BHEL", "NTPC", "L&T",
    "Tata Motors", "Mahindra", "Hero MotoCorp", "Bosch India",
    "Startup (EdTech)", "Startup (FinTech)", "Startup (HealthTech)",
]

CERTIFICATIONS = [
    "AWS Certified Solutions Architect", "Google Cloud Professional",
    "Microsoft Azure Fundamentals", "Cisco CCNA", "CompTIA Security+",
    "Oracle Java SE 11 Developer", "Certified Kubernetes Administrator",
    "TensorFlow Developer Certificate", "Databricks Certified Associate",
    "NPTEL — Data Structures and Algorithms", "NPTEL — Machine Learning",
    "Coursera Deep Learning Specialization", "Udemy Full Stack Web Dev",
    "Scrum Master Certified (SMC)", "Six Sigma Green Belt",
]

ACHIEVEMENTS = [
    "Winner, Smart India Hackathon 2024",
    "Top 10, Google Kickstart 2024",
    "AIR 1234 in GATE CS 2025",
    "Published research paper in IEEE ICACCI 2024",
    "Open source contributor to Apache Kafka (5 merged PRs)",
    "LeetCode: 800+ problems solved, Global Rank < 5000",
    "Gold Medal, Annual Technical Fest",
    "1st Place, Inter-college Robotics Competition",
    "Selected for Google Summer of Code 2024",
    "Microsoft Learn Student Ambassador",
    "Best Paper Award, ISTE National Conference",
    "Codeforces Expert (1600+ rating)",
]


# ── Generator Functions ───────────────────────────────────────────────────────

def make_email(name: str, grad_year: int) -> str:
    slug = name.lower().replace(" ", ".").replace("'", "")
    domains = ["gmail.com", "outlook.com", "yahoo.com",
               f"student.pec.edu.in", f"chandigarh.edu", f"chitkara.edu.in"]
    return f"{slug}{random.randint(1, 99)}@{random.choice(domains)}"


def pick_skills(branch: str, n: int = None) -> str:
    pool = BRANCH_SKILL_MAP.get(branch, BRANCH_SKILL_MAP["CSE"])
    n = n or random.randint(5, 12)
    return ", ".join(random.sample(pool, min(n, len(pool))))


def make_resume_text(student: dict) -> str:
    branch   = student["branch"]
    projects = PROJECT_TEMPLATES.get(branch, PROJECT_TEMPLATES["CSE"])

    selected_projects = random.sample(projects, min(2, len(projects)))
    internship = random.choice(INTERNSHIP_COMPANIES)
    certs      = random.sample(CERTIFICATIONS, random.randint(1, 3))
    achiev     = random.sample(ACHIEVEMENTS, random.randint(0, 2))

    resume = f"""
RESUME

Name              : {student['name']}
Email             : {student['email']}
Branch            : {student['branch']}
CGPA              : {student['cgpa']}
Graduation Year   : {student['graduation_year']}

TECHNICAL SKILLS
{student['skills']}

INTERNSHIP EXPERIENCE
Company   : {internship}
Duration  : {random.randint(1, 6)} months
Role      : {random.choice(['Software Engineer Intern', 'Data Science Intern', 'Backend Dev Intern', 'ML Intern', 'Research Intern'])}
Work done : Contributed to production systems, improved pipeline efficiency by {random.randint(10, 60)}%.

PROJECTS
{''.join(f"• {p}" + chr(10) for p in selected_projects)}
CERTIFICATIONS
{''.join(f"• {c}" + chr(10) for c in certs)}
{"ACHIEVEMENTS" + chr(10) + chr(10).join(f"• {a}" for a in achiev) if achiev else ""}

EDUCATION
B.Tech in {student['branch']} | {student['graduation_year']}
Panjab Engineering College / Chitkara University / Chandigarh University
""".strip()
    return resume


def generate_student() -> dict:
    first  = random.choice(FIRST_NAMES)
    last   = random.choice(LAST_NAMES)
    name   = f"{first} {last}"
    branch = random.choice(BRANCHES)
    year   = random.choice([2025, 2026])
    cgpa   = round(random.uniform(6.0, 9.8), 2)
    skills = pick_skills(branch)
    email  = make_email(name, year)

    student = {
        "id":              str(uuid.uuid4()),
        "name":            name,
        "email":           email,
        "branch":          branch,
        "cgpa":            cgpa,
        "graduation_year": year,
        "skills":          skills,
        "vector_indexed":  True,
    }
    return student


# ── Pinecone Helpers ──────────────────────────────────────────────────────────

def get_or_create_index():
    existing = [i.name for i in pc.list_indexes()]
    if PINECONE_INDEX not in existing:
        pc.create_index(
            name=PINECONE_INDEX,
            dimension=EMBED_DIM,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        print(f"[Pinecone] Created index '{PINECONE_INDEX}'")
    else:
        print(f"[Pinecone] Using existing index '{PINECONE_INDEX}'")
    return pc.Index(PINECONE_INDEX)


def embed(text: str) -> list[float]:
    return embedder.encode(text, normalize_embeddings=True).tolist()


def upsert_batch(index, vectors: list[dict]):
    """Upsert in chunks to respect Pinecone's payload limits."""
    for i in range(0, len(vectors), BATCH_SIZE):
        chunk = vectors[i : i + BATCH_SIZE]
        index.upsert(vectors=chunk)
        print(f"  [Pinecone] Upserted records {i+1}–{i+len(chunk)}")


# ── Supabase Helper ───────────────────────────────────────────────────────────

def insert_supabase_batch(rows: list[dict]):
    """Insert student rows. Uses upsert to handle re-runs gracefully."""
    try:
        supabase.table("students").upsert(rows, on_conflict="email").execute()
        print(f"  [Supabase] Upserted {len(rows)} student records")
    except Exception as exc:
        print(f"  [Supabase] Error: {exc}")


# ── Main ──────────────────────────────────────────────────────────────────────

def run(count: int, dry_run: bool):
    print(f"\n{'='*60}")
    print(f"  TPO Intelligence OS — Synthetic Data Ingestor")
    print(f"  Generating {count} student records | dry_run={dry_run}")
    print(f"{'='*60}\n")

    students   = [generate_student() for _ in range(count)]
    pinecone_vectors: list[dict] = []
    supabase_rows:    list[dict] = []

    print(f"[1/3] Building embeddings for {count} students...")
    for i, s in enumerate(students, 1):
        resume_text = make_resume_text(s)
        enriched    = (
            f"Name: {s['name']}\n"
            f"Branch: {s['branch']}\n"
            f"Skills: {s['skills']}\n"
            f"CGPA: {s['cgpa']}\n"
            f"Graduation Year: {s['graduation_year']}\n\n"
            f"{resume_text}"
        )
        embedding = embed(enriched)

        pinecone_vectors.append({
            "id":       s["id"],
            "values":   embedding,
            "metadata": {
                "name":            s["name"],
                "email":           s["email"],
                "branch":          s["branch"],
                "cgpa":            float(s["cgpa"]),
                "graduation_year": s["graduation_year"],
                "skills":          s["skills"],
            },
        })

        # Supabase row (no embedding — stored in Pinecone)
        supabase_rows.append({
            "id":              s["id"],
            "name":            s["name"],
            "email":           s["email"],
            "branch":          s["branch"],
            "cgpa":            float(s["cgpa"]),
            "graduation_year": s["graduation_year"],
            "skills":          s["skills"],
            "vector_indexed":  True,
        })

        if i % 10 == 0 or i == count:
            print(f"  Embedded {i}/{count}: {s['name']} ({s['branch']}, CGPA {s['cgpa']})")

    if dry_run:
        print("\n[DRY RUN] No data written. Sample record:")
        import json
        print(json.dumps(supabase_rows[0], indent=2))
        print(f"\n  Would insert {len(supabase_rows)} rows into Supabase")
        print(f"  Would upsert {len(pinecone_vectors)} vectors into Pinecone '{PINECONE_INDEX}'")
        return

    print(f"\n[2/3] Upserting {len(pinecone_vectors)} vectors into Pinecone...")
    index = get_or_create_index()
    upsert_batch(index, pinecone_vectors)

    print(f"\n[3/3] Inserting {len(supabase_rows)} rows into Supabase `students` table...")
    # Supabase has a row limit per request — chunk it
    chunk_size = 100
    for i in range(0, len(supabase_rows), chunk_size):
        insert_supabase_batch(supabase_rows[i : i + chunk_size])

    print(f"\n{'='*60}")
    print(f"  ✅  Done! {count} synthetic students seeded successfully.")
    print(f"  Pinecone index : {PINECONE_INDEX}")
    print(f"  Supabase table : students")
    print(f"{'='*60}\n")

    # Quick summary stats
    branches = {}
    for s in students:
        branches[s["branch"]] = branches.get(s["branch"], 0) + 1
    print("Branch distribution:")
    for branch, cnt in sorted(branches.items(), key=lambda x: -x[1]):
        bar = "█" * (cnt * 30 // count)
        print(f"  {branch:<15} {bar} {cnt}")
    avg_cgpa = sum(s["cgpa"] for s in students) / len(students)
    print(f"\nAverage CGPA : {avg_cgpa:.2f}")
    print(f"Grad years   : {set(s['graduation_year'] for s in students)}\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Seed synthetic student data into Pinecone + Supabase"
    )
    parser.add_argument(
        "--count", type=int, default=50,
        help="Number of synthetic students to generate (default: 50)"
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="Preview generated data without writing to any database"
    )
    args = parser.parse_args()
    run(count=args.count, dry_run=args.dry_run)
