import streamlit as st
import re
import fitz  # PyMuPDF

st.set_page_config(page_title="Resume Parser")

st.title("📄 AI Resume Parser")

# ----------- Helper Functions -----------

def extract_text(file):
    doc = fitz.open(stream=file.read(), filetype="pdf")
    text = ""
    for page in doc:
        text += page.get_text()
    return text


def extract_email(text):
    match = re.search(r"[a-zA-Z0-9+_.-]+@[a-zA-Z0-9.-]+", text)
    return match.group(0) if match else "Not found"


def extract_name(text):
    lines = text.strip().split("\n")
    for line in lines[:5]:  # check first few lines
        if len(line.split()) <= 4 and not any(char.isdigit() for char in line):
            return line.strip()
    return "Not found"


def extract_skills(text):
    skills_db = [
        "python", "java", "c++", "javascript", "react", "node", "sql",
        "machine learning", "deep learning", "nlp", "tensorflow",
        "pytorch", "docker", "kubernetes", "aws", "azure", "git"
    ]
    text_lower = text.lower()
    found = [skill for skill in skills_db if skill in text_lower]
    return list(set(found)) if found else ["Not found"]


def extract_education(text):
    keywords = ["b.tech", "bachelor", "m.tech", "master", "b.e", "degree"]
    lines = text.lower().split("\n")
    edu = [line.strip() for line in lines if any(k in line for k in keywords)]
    return edu[:3] if edu else ["Not found"]


# ----------- UI -----------

uploaded_file = st.file_uploader("Upload Resume (PDF)", type=["pdf"])

if uploaded_file:
    text = extract_text(uploaded_file)

    st.subheader("📄 Extracted Text (Preview)")
    st.text_area("Resume Content", text[:2000], height=200)

    st.subheader("🔍 Parsed Information")

    name = extract_name(text)
    email = extract_email(text)
    skills = extract_skills(text)
    education = extract_education(text)

    st.write("**Name:**", name)
    st.write("**Email:**", email)
    st.write("**Skills:**", ", ".join(skills))
    st.write("**Education:**")
    for e in education:
        st.write("-", e)