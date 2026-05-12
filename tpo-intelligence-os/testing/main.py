import streamlit as st
from PyPDF2 import PdfReader

st.set_page_config(page_title="PDF Text Extractor")

st.title("📄 PDF Text Extractor")

uploaded_file = st.file_uploader("Upload a PDF", type=["pdf"])

if uploaded_file is not None:
    reader = PdfReader(uploaded_file)

    text = ""
    for page in reader.pages:
        text += page.extract_text() or ""

    st.subheader("Extracted Text")
    st.text_area("Content", text, height=400)