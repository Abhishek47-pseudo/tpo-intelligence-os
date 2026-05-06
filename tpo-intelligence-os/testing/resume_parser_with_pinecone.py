import streamlit as st
import re
import fitz  # PyMuPDF
from sentence_transformers import SentenceTransformer
import numpy as np
import os
import logging

# ---------------------------------------------------
# PAGE CONFIG
# ---------------------------------------------------


os.environ["TRANSFORMERS_NO_ADVISORY_WARNINGS"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
logging.getLogger("transformers").setLevel(logging.ERROR)

st.set_page_config(
    page_title="Semantic AI Resume Parser",
    page_icon="📄",
    layout="wide"
)

st.title("📄 Semantic AI Resume Parser")

st.markdown(
    """
Upload resumes and perform semantic candidate search
using sentence embeddings.
"""
)

# ---------------------------------------------------
# LOAD EMBEDDING MODEL
# ---------------------------------------------------

@st.cache_resource
def load_model():
    """
    Load sentence transformer model once.
    """

    return SentenceTransformer(
        "sentence-transformers/all-MiniLM-L6-v2"
    )


model = load_model()

# ---------------------------------------------------
# SKILLS DATABASE
# ---------------------------------------------------

SKILLS_DB = {
    "python",
    "java",
    "c++",
    "javascript",
    "react",
    "node",
    "sql",
    "machine learning",
    "deep learning",
    "nlp",
    "tensorflow",
    "pytorch",
    "docker",
    "kubernetes",
    "aws",
    "azure",
    "git",
    "html",
    "css",
    "flask",
    "django",
    "mongodb",
    "mysql",
    "pandas",
    "numpy",
    "opencv",
    "power bi",
    "tableau"
}

# ---------------------------------------------------
# HELPER FUNCTIONS
# ---------------------------------------------------

@st.cache_data
def extract_text(file_bytes):
    """
    Extract text from PDF.
    """

    doc = fitz.open(
        stream=file_bytes,
        filetype="pdf"
    )

    text = ""

    for page in doc:
        text += page.get_text()

    return text


def clean_text(text):
    """
    Remove extra spaces/newlines.
    """

    text = re.sub(r"\s+", " ", text)

    return text.strip()


def extract_email(text):

    pattern = r"[a-zA-Z0-9+_.-]+@[a-zA-Z0-9.-]+"

    match = re.search(pattern, text)

    return match.group(0) if match else "Not found"


def extract_phone(text):

    pattern = r"(\+91[\-\s]?)?[6-9]\d{9}"

    match = re.search(pattern, text)

    return match.group(0) if match else "Not found"


def extract_name(text):

    blacklist = [
        "resume",
        "curriculum vitae",
        "developer",
        "engineer",
        "email",
        "phone"
    ]

    lines = text.split("\n")

    for line in lines[:10]:

        line = line.strip()

        if (
            1 < len(line.split()) <= 4
            and not any(char.isdigit() for char in line)
            and line.lower() not in blacklist
        ):
            return line

    return "Not found"


def extract_skills(text):

    text_lower = text.lower()

    found_skills = []

    for skill in SKILLS_DB:

        pattern = r"\b" + re.escape(skill) + r"\b"

        if re.search(pattern, text_lower):
            found_skills.append(skill)

    return sorted(list(set(found_skills)))


def extract_education(text):

    keywords = [
        "b.tech",
        "bachelor",
        "m.tech",
        "master",
        "b.e",
        "degree",
        "college",
        "university"
    ]

    lines = text.split("\n")

    education = []

    for line in lines:

        if any(
            keyword in line.lower()
            for keyword in keywords
        ):
            education.append(line.strip())

    return education[:5] if education else ["Not found"]


def extract_links(text):

    pattern = r"(https?://[^\s]+)"

    links = re.findall(pattern, text)

    return links if links else ["Not found"]


# ---------------------------------------------------
# SEMANTIC FUNCTIONS
# ---------------------------------------------------

def generate_embedding(text):
    """
    Convert text into vector embedding.
    """

    embedding = model.encode(text)

    return embedding


def cosine_similarity(vec1, vec2):
    """
    Calculate cosine similarity.
    """

    vec1 = np.array(vec1)

    vec2 = np.array(vec2)

    similarity = np.dot(vec1, vec2) / (
        np.linalg.norm(vec1)
        * np.linalg.norm(vec2)
    )

    return similarity


# ---------------------------------------------------
# FILE UPLOAD
# ---------------------------------------------------

uploaded_files = st.file_uploader(
    "Upload Resume PDFs",
    type=["pdf"],
    accept_multiple_files=True
)

# ---------------------------------------------------
# SEMANTIC SEARCH QUERY
# ---------------------------------------------------

search_query = st.text_input(
    "🔎 Semantic Search Query",
    placeholder=(
        "Example: ML engineer with NLP and Docker experience"
    )
)

# ---------------------------------------------------
# PROCESS RESUMES
# ---------------------------------------------------

if uploaded_files:

    parsed_resumes = []

    for uploaded_file in uploaded_files:

        file_bytes = uploaded_file.read()

        raw_text = extract_text(file_bytes)

        cleaned_text = clean_text(raw_text)

        # ---------------------------------------------
        # GENERATE EMBEDDING
        # ---------------------------------------------

        embedding = generate_embedding(cleaned_text)

        # ---------------------------------------------
        # EXTRACT DATA
        # ---------------------------------------------

        parsed_data = {
            "filename": uploaded_file.name,
            "name": extract_name(raw_text),
            "email": extract_email(cleaned_text),
            "phone": extract_phone(cleaned_text),
            "skills": extract_skills(cleaned_text),
            "education": extract_education(raw_text),
            "links": extract_links(cleaned_text),
            "raw_text": cleaned_text,
            "embedding": embedding
        }

        parsed_resumes.append(parsed_data)

    # ------------------------------------------------
    # SEMANTIC SEARCH
    # ------------------------------------------------

    if search_query:

        query_embedding = generate_embedding(
            search_query
        )

        for candidate in parsed_resumes:

            similarity = cosine_similarity(
                query_embedding,
                candidate["embedding"]
            )

            candidate["similarity"] = round(
                similarity * 100,
                2
            )

        # Sort by semantic similarity

        parsed_resumes = sorted(
            parsed_resumes,
            key=lambda x: x["similarity"],
            reverse=True
        )

        st.subheader(
            "🧠 Semantic Search Results"
        )

    else:

        for candidate in parsed_resumes:
            candidate["similarity"] = None

        st.subheader(
            "📋 Parsed Resume Data"
        )

    # ------------------------------------------------
    # DISPLAY RESULTS
    # ------------------------------------------------

    for candidate in parsed_resumes:

        with st.container():

            st.markdown("---")

            col1, col2 = st.columns([3, 2])

            with col1:

                st.subheader(candidate["name"])

                st.write(
                    f"📄 Filename: {candidate['filename']}"
                )

                st.write(
                    f"📧 Email: {candidate['email']}"
                )

                st.write(
                    f"📱 Phone: {candidate['phone']}"
                )

            with col2:

                if candidate["similarity"] is not None:

                    st.metric(
                        "Semantic Match",
                        f"{candidate['similarity']}%"
                    )

                    st.progress(
                        float(candidate["similarity"] / 100)
                    )

            # -----------------------------------------
            # SKILLS
            # -----------------------------------------

            st.write("🛠️ Skills:")

            if candidate["skills"]:
                st.write(
                    ", ".join(candidate["skills"])
                )
            else:
                st.write("No skills found")

            # -----------------------------------------
            # EDUCATION
            # -----------------------------------------

            st.write("🎓 Education:")

            for edu in candidate["education"]:
                st.write("-", edu)

            # -----------------------------------------
            # LINKS
            # -----------------------------------------

            st.write("🔗 Links:")

            for link in candidate["links"]:
                st.write("-", link)

            # -----------------------------------------
            # RAW TEXT
            # -----------------------------------------

            with st.expander(
                "📄 Resume Preview"
            ):

                st.text_area(
                    "Resume Text",
                    candidate["raw_text"][:3000],
                    height=250
                )

# ---------------------------------------------------
# FOOTER
# ---------------------------------------------------

st.markdown("---")

st.caption(
    """
Current Pipeline:
PDF → Text Extraction → Embeddings → Semantic Search

Next Step:
Store embeddings in Pinecone Vector DB
"""
)