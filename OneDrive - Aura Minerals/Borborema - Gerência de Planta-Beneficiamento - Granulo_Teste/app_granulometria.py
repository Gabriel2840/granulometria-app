import streamlit as st
import pandas as pd
import plotly.graph_objects as go
from datetime import datetime
import json

st.set_page_config(page_title="Granulometria de Moagem", layout="wide", initial_sidebar_state="expanded")

if "ensaios" not in st.session_state:
    st.session_state.ensaios = []

if "malhas" not in st.session_state:
    st.session_state.malhas = ["50,8", "38,1", "25,4", "15,9", "9,52", "6,35", "<6,35"]

# Calcula granulometria
def calc_ensaio(massas):
    total = sum(massas)
    freq = [m / total * 100 if total > 0 else 0 for m in massas]
    ac_ret = [sum(freq[:i+1]) for i in range(len(freq))]
    ac_pass = [100 - r for r in ac_ret]
    return {"total": total, "freq": freq, "ac_ret": ac_ret, "ac_pass": ac_pass}

st.sidebar.markdown("## ⚙️ Painel de Administração")
tab_admin, tab_config = st.sidebar.tabs(["Ensaios", "Configuração"])

with tab_admin:
    st.subheader("Adicionar Ensaio")

    col1, col2 = st.columns(2)
    with col1:
        nome_ensaio = st.text_input("Nome do ensaio", placeholder="ex: Ensaio 5")
    with col2:
        data_ensaio = st.date_input("Data do ensaio")

    umidade = st.number_input("Umidade (%)", min_value=0.0, step=0.1)

    st.markdown("**Massa retida por peneira (g):**")
    massas = []
    cols = st.columns(4)
    for i, malha in enumerate(st.session_state.malhas):
        with cols[i % 4]:
            m = st.number_input(f"{malha} mm", key=f"massa_{i}", min_value=0.0, step=0.01)
            massas.append(m)

    if st.button("➕ Salvar Ensaio", use_container_width=True, type="primary"):
        novo_ensaio = {
            "nome": nome_ensaio or f"Ensaio {len(st.session_state.ensaios) + 1}",
            "data": data_ensaio.strftime("%d/%m/%Y"),
            "umidade": umidade,
            "massas": massas
        }
        st.session_state.ensaios.append(novo_ensaio)
        st.success(f"✓ {novo_ensaio['nome']} salvo!")
        st.rerun()

    st.divider()
    st.subheader("Ensaios Salvos")
    if len(st.session_state.ensaios) > 0:
        for idx, ensaio in enumerate(st.session_state.ensaios):
            col1, col2, col3 = st.columns([2, 2, 1])
            with col1:
                st.write(f"**{ensaio['nome']}** — {ensaio['data']}")
            with col2:
                st.write(f"Umidade: {ensaio['umidade']}%  |  Total: {sum(ensaio['massas']):.2f}g")
            with col3:
                if st.button("🗑️", key=f"del_{idx}"):
                    st.session_state.ensaios.pop(idx)
                    st.rerun()
    else:
        st.info("Nenhum ensaio salvo ainda")

with tab_config:
    st.subheader("Configurar Aberturas")
    st.write("**Peneiras (aberturas em mm):**")

    new_malhas = []
    for i, malha in enumerate(st.session_state.malhas):
        val = st.text_input(f"Peneira {i+1}", value=malha, key=f"malha_{i}")
        new_malhas.append(val)

    if st.button("💾 Salvar Configuração"):
        st.session_state.malhas = new_malhas
        st.success("✓ Configuração atualizada!")
        st.rerun()

st.markdown("# 📊 Distribuição Granulométrica de Moagem — 1025 TC 02")
st.markdown("Acompanhamento temporal da granulometria do produto")

if len(st.session_state.ensaios) == 0:
    st.warning("⏳ Nenhum ensaio adicionado ainda. Use o painel de administração para começar!")
else:
    st.subheader("📅 Linha do Tempo")
    cols = st.columns(len(st.session_state.ensaios))
    for i, ensaio in enumerate(st.session_state.ensaios):
        with cols[i]:
            total = sum(ensaio['massas'])
            st.metric(label=ensaio['nome'], value=f"{total:.2f}g", delta=ensaio['data'])

    st.subheader("📈 Indicadores-Chave")
    kpi_cols = st.columns(4)

    ultimo = st.session_state.ensaios[-1]
    calc = calc_ensaio(ultimo['massas'])

    with kpi_cols[0]:
        st.metric("Massa Total (último)", f"{calc['total']:.2f} g")
    with kpi_cols[1]:
        st.metric("Finos (último)", f"{calc['ac_pass'][-1]:.2f}%")
    with kpi_cols[2]:
        st.metric("Retido (último)", f"{calc['ac_ret'][-1]:.2f}%")
    with kpi_cols[3]:
        st.metric("Número de Ensaios", len(st.session_state.ensaios))

    st.subheader("📊 Curvas por Ensaio")
    fig = go.Figure()
    colors = ["#E05840", "#2A9B8E", "#7C3AED", "#F59E0B", "#10B981"]

    for idx, ensaio in enumerate(st.session_state.ensaios):
        calc = calc_ensaio(ensaio['massas'])
        x_labels = [str(m).replace('.', ',') for m in st.session_state.malhas]

        fig.add_trace(go.Scatter(
            x=x_labels,
            y=calc['ac_pass'],
            mode='lines+markers',
            name=f"{ensaio['nome']} ({ensaio['data']})",
            line=dict(color=colors[idx % len(colors)], width=2),
            marker=dict(size=8)
        ))

    fig.update_layout(
        title="Acumulado Passante (%)",
        xaxis_title="Abertura (mm)",
        yaxis_title="Acumulado Passante (%)",
        height=400,
        template="plotly_white"
    )
    st.plotly_chart(fig, use_container_width=True)

    st.subheader("📋 Dados Detalhados")
    for ensaio in st.session_state.ensaios:
        with st.expander(f"📄 {ensaio['nome']} — {ensaio['data']}"):
            calc = calc_ensaio(ensaio['massas'])

            table_data = {
                "Abertura (mm)": st.session_state.malhas,
                "Massa (g)": [f"{m:.2f}" for m in ensaio['massas']],
                "Freq. Simples (%)": [f"{f:.2f}" for f in calc['freq']],
                "Ac. Retido (%)": [f"{r:.2f}" for r in calc['ac_ret']],
                "Ac. Passante (%)": [f"{p:.2f}" for p in calc['ac_pass']]
            }

            st.dataframe(pd.DataFrame(table_data), use_container_width=True, hide_index=True)

            col1, col2 = st.columns(2)
            with col1:
                csv = pd.DataFrame(table_data).to_csv(index=False)
                st.download_button("📥 Download CSV", csv, f"{ensaio['nome']}.csv")

    st.divider()
    st.caption("✨ App criado com Streamlit | Dados em tempo real")
