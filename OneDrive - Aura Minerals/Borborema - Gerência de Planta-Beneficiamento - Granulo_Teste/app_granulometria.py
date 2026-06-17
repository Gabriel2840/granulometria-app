import streamlit as st
import pandas as pd
import plotly.graph_objects as go
from datetime import datetime
import json
import os

# Config
st.set_page_config(page_title="Granulometria de Moagem", layout="wide", initial_sidebar_state="expanded")

DATA_FILE = "granulometria_dados.csv"
CONFIG_FILE = "granulometria_config.json"

# Inicializa dados
def load_data():
    if os.path.exists(DATA_FILE):
        return pd.read_csv(DATA_FILE)
    return pd.DataFrame(columns=["nome", "data", "umidade", "massas_json"])

def load_config():
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE) as f:
            return json.load(f)
    return {"malhas": ["50,8", "38,1", "25,4", "15,9", "9,52", "6,35", "<6,35"]}

def save_data(df):
    df.to_csv(DATA_FILE, index=False)

def save_config(config):
    with open(CONFIG_FILE, "w") as f:
        json.dump(config, f, indent=2)

# Calcula granulometria
def calc_ensaio(massas):
    total = sum(massas)
    freq = [m / total * 100 if total > 0 else 0 for m in massas]
    ac_ret = [sum(freq[:i+1]) for i in range(len(freq))]
    ac_pass = [100 - r for r in ac_ret]
    return {"total": total, "freq": freq, "ac_ret": ac_ret, "ac_pass": ac_pass}

# ===== SIDEBAR: ADMIN =====
st.sidebar.markdown("## ⚙️ Painel de Administração")
tab_admin, tab_config = st.sidebar.tabs(["Ensaios", "Configuração"])

with tab_admin:
    st.subheader("Adicionar Ensaio")

    df = load_data()
    config = load_config()
    malhas = config["malhas"]

    col1, col2 = st.columns(2)
    with col1:
        nome_ensaio = st.text_input("Nome do ensaio", placeholder="ex: Ensaio 5")
    with col2:
        data_ensaio = st.date_input("Data do ensaio")

    umidade = st.number_input("Umidade (%)", min_value=0.0, step=0.1)

    st.markdown("**Massa retida por peneira (g):**")
    massas = []
    cols = st.columns(4)
    for i, malha in enumerate(malhas):
        with cols[i % 4]:
            m = st.number_input(f"{malha} mm", key=f"massa_{i}", min_value=0.0, step=0.01)
            massas.append(m)

    if st.button("➕ Salvar Ensaio", use_container_width=True, type="primary"):
        novo_ensaio = {
            "nome": nome_ensaio or f"Ensaio {len(df) + 1}",
            "data": data_ensaio.strftime("%d/%m/%Y"),
            "umidade": umidade,
            "massas_json": json.dumps(massas)
        }
        df = pd.concat([df, pd.DataFrame([novo_ensaio])], ignore_index=True)
        save_data(df)
        st.success(f"✓ {novo_ensaio['nome']} salvo!")
        st.rerun()

    st.divider()
    st.subheader("Ensaios Salvos")
    if len(df) > 0:
        for idx, row in df.iterrows():
            col1, col2, col3 = st.columns([2, 2, 1])
            with col1:
                st.write(f"**{row['nome']}** — {row['data']}")
            with col2:
                st.write(f"Umidade: {row['umidade']}%  |  Total: {sum(json.loads(row['massas_json'])):.2f}g")
            with col3:
                if st.button("🗑️", key=f"del_{idx}"):
                    df = df.drop(idx).reset_index(drop=True)
                    save_data(df)
                    st.rerun()
    else:
        st.info("Nenhum ensaio salvo ainda")

with tab_config:
    st.subheader("Configurar Aberturas")
    st.write("**Peneiras (aberturas em mm):**")

    new_malhas = []
    for i, malha in enumerate(malhas):
        val = st.text_input(f"Peneira {i+1}", value=malha, key=f"malha_{i}")
        new_malhas.append(val)

    if st.button("💾 Salvar Configuração"):
        config["malhas"] = new_malhas
        save_config(config)
        st.success("✓ Configuração atualizada!")
        st.rerun()

# ===== MAIN: DASHBOARD =====
st.markdown("# 📊 Distribuição Granulométrica de Moagem — 1025 TC 02")
st.markdown("Acompanhamento temporal da granulometria do produto")

df = load_data()
config = load_config()
malhas = config["malhas"]

if len(df) == 0:
    st.warning("⏳ Nenhum ensaio adicionado ainda. Use o painel de administração para começar!")
else:
    # Timeline
    st.subheader("📅 Linha do Tempo")
    cols = st.columns(len(df))
    for i, (idx, row) in enumerate(df.iterrows()):
        with cols[i]:
            massas = json.loads(row['massas_json'])
            total = sum(massas)
            st.metric(
                label=row['nome'],
                value=f"{total:.2f}g",
                delta=row['data']
            )

    # KPIs
    st.subheader("📈 Indicadores-Chave")
    kpi_cols = st.columns(4)

    with kpi_cols[0]:
        ultimo = df.iloc[-1]
        massas = json.loads(ultimo['massas_json'])
        calc = calc_ensaio(massas)
        st.metric("Massa Total (último)", f"{calc['total']:.2f} g")

    with kpi_cols[1]:
        st.metric("Finos (último)", f"{calc['ac_pass'][-1]:.2f}%")

    with kpi_cols[2]:
        st.metric("Retido (último)", f"{calc['ac_ret'][-1]:.2f}%")

    with kpi_cols[3]:
        st.metric("Número de Ensaios", len(df))

    # Gráficos
    st.subheader("📊 Curvas por Ensaio")

    fig = go.Figure()
    colors = ["#E05840", "#2A9B8E", "#7C3AED", "#F59E0B", "#10B981"]

    for idx, row in df.iterrows():
        massas = json.loads(row['massas_json'])
        calc = calc_ensaio(massas)

        x_labels = [str(m).replace('.', ',') for m in malhas]

        fig.add_trace(go.Scatter(
            x=x_labels,
            y=calc['ac_pass'],
            mode='lines+markers',
            name=f"{row['nome']} ({row['data']})",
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

    # Tabela detalhada
    st.subheader("📋 Dados Detalhados")
    for idx, row in df.iterrows():
        with st.expander(f"📄 {row['nome']} — {row['data']}"):
            massas = json.loads(row['massas_json'])
            calc = calc_ensaio(massas)

            table_data = {
                "Abertura (mm)": malhas,
                "Massa (g)": [f"{m:.2f}" for m in massas],
                "Freq. Simples (%)": [f"{f:.2f}" for f in calc['freq']],
                "Ac. Retido (%)": [f"{r:.2f}" for r in calc['ac_ret']],
                "Ac. Passante (%)": [f"{p:.2f}" for p in calc['ac_pass']]
            }

            st.dataframe(pd.DataFrame(table_data), use_container_width=True, hide_index=True)

            # Download Excel
            col1, col2 = st.columns(2)
            with col1:
                csv = pd.DataFrame(table_data).to_csv(index=False)
                st.download_button("📥 Download CSV", csv, f"{row['nome']}.csv")

    st.divider()
    st.caption("✨ App criado com Streamlit | Dados sincronizados em tempo real")
