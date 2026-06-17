import streamlit as st

st.set_page_config(page_title="Granulometria", layout="wide")

st.title("Granulometria de Moagem")

col1, col2 = st.columns(2)
with col1:
    st.write("Teste do app")
    nome = st.text_input("Nome do ensaio")

with col2:
    st.write("Status: OK")

if nome:
    st.success(f"Ensaio: {nome}")
