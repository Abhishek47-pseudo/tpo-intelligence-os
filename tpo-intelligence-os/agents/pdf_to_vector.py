"""
pdf_to_vector.py
================
Processes student resume PDFs and upserts their embeddings into Pinecone.

Usage:
    python pdf_to_vector.py --dir ./resumes --batch-size 20

Each PDF filename should follow the format:
    <student_id>_<name>_<branch>_<year>.pdf
    e.g. uuid123_Arjun_Sharma_CSE_2025.pdf

Or pass a CSV manifest:
    python pdf_to_vector.py --manifest students.csv
"""

import os
import sys
import uuid
import argparse
import csv
from pathlib import Path

from dotenv import load_dotenv
load_dotenv()

import PyPDF2
from openai import OpenAI
from pinecone import Pinecone, ServerlessSpec

# --- Clients ---
openai_client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
pc = Pinecone(api_key=os.environ["PINECONE_API_KEY"])
INDEX_NAME = os.environ.get("PINECONE_INDEX", "tpo-resumes")


def get_or_create_index() -> object:
    existing = [i.name for i in pc.list_indexes()]
    if INDEX_NAME not in existing:
        pc.create_index(
            name=INDEX_NAME,
            dimension=1536,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        print(f"[Pinecone] Created index '{INDEX_NAME}'")
    return pc.Index(INDEX_NAME)


def extract_text_from_pdf(path: str) -> str:
    text = ""
    with open(path, "rb") as f:
        reader = PyPDF2.PdfReader(f)
        for page in reader.pages:
            text += page.extract_text() or ""
    return text[:6000]  # Limit tokens


def embed_text(text: str) -> list[float]:
    response = openai_client.embeddings.create(
        model="text-embedding-3-small",
        input=text,
    )
    return response.data[0].embedding


def process_pdf(path: str, metadata: dict, index) -> str:
    student_id = metadata.get("id") or str(uuid.uuid4())
    raw_text = extract_text_from_pdf(path)
    enriched = (
        f"Name: {metadata.get('name', '')}\n"
        f"Branch: {metadata.get('branch', '')}\n"
        f"Skills: {metadata.get('skills', '')}\n"
        f"CGPA: {metadata.get('cgpa', '')}\n"
        f"Graduation Year: {metadata.get('graduation_year', '')}\n\n"
        f"{raw_text}"
    )
    embedding = embed_text(enriched)
    index.upsert(vectors=[{"id": student_id, "values": embedding, "metadata": metadata}])
    print(f"  ✓ Upserted: {metadata.get('name')} ({student_id[:8]}...)")
    return student_id


def process_directory(dir_path: str, batch_size: int):
    index = get_or_create_index()
    pdfs = list(Path(dir_path).glob("*.pdf"))
    print(f"[pdf_to_vector] Found {len(pdfs)} PDFs in '{dir_path}'")

    for i, pdf_path in enumerate(pdfs, 1):
        # Parse filename: id_name_branch_year.pdf (best-effort)
        parts = pdf_path.stem.split("_")
        metadata = {
            "id": parts[0] if len(parts) > 0 else str(uuid.uuid4()),
            "name": parts[1].replace("-", " ") if len(parts) > 1 else "Unknown",
            "branch": parts[2] if len(parts) > 2 else "Unknown",
            "graduation_year": int(parts[3]) if len(parts) > 3 and parts[3].isdigit() else 2025,
        }
        try:
            process_pdf(str(pdf_path), metadata, index)
        except Exception as e:
            print(f"  ✗ Failed {pdf_path.name}: {e}")

        if i % batch_size == 0:
            print(f"  Progress: {i}/{len(pdfs)}")

    print(f"\n[pdf_to_vector] Done. Processed {len(pdfs)} resumes.")


def process_manifest(manifest_path: str):
    index = get_or_create_index()
    with open(manifest_path, newline="") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    print(f"[pdf_to_vector] Found {len(rows)} entries in manifest '{manifest_path}'")
    for row in rows:
        pdf_path = row.get("pdf_path", "")
        if not Path(pdf_path).exists():
            print(f"  ✗ File not found: {pdf_path}")
            continue
        try:
            process_pdf(pdf_path, row, index)
        except Exception as e:
            print(f"  ✗ Failed {pdf_path}: {e}")

    print("\n[pdf_to_vector] Done.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Vectorize student resumes into Pinecone")
    parser.add_argument("--dir", type=str, help="Directory containing PDF resumes")
    parser.add_argument("--manifest", type=str, help="CSV manifest file with student data + pdf_path column")
    parser.add_argument("--batch-size", type=int, default=20)
    args = parser.parse_args()

    if args.dir:
        process_directory(args.dir, args.batch_size)
    elif args.manifest:
        process_manifest(args.manifest)
    else:
        print("Error: Provide --dir or --manifest")
        sys.exit(1)
