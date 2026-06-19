// =============================================================
//  Granulometria de Moagem — PWA offline-first
//  Borborema / Beneficiamento
//
//  - Login obrigatório (Firebase Auth, conta compartilhada)
//  - Firestore com cache offline persistente: dados digitados sem internet
//    ficam na fila e SINCRONIZAM sozinhos ao reconectar
//  - Atualização em tempo real (onSnapshot): todos veem a mesma coisa
//  - Cálculo granulométrico idêntico ao dashboard original
// =============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, addDoc, deleteDoc, doc, setDoc, onSnapshot, query, orderBy
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { firebaseConfig, malhasPadrao } from "./firebase-config.js";

// ---------- Inicialização ----------
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Cache offline persistente em IndexedDB (chave do funcionamento offline).
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

const ensaiosCol = collection(db, "ensaios");
const configDoc = doc(db, "config", "malhas");

// ---------- Estado ----------
let malhas = [...malhasPadrao];
let allEnsaios = [];
let chart = null;
let unsubEnsaios = null;
let unsubConfig = null;

// ---------- Helpers de UI ----------
const $ = (id) => document.getElementById(id);

function setStatus(kind, text) {
  const bar = $("status");
  bar.className = "status-bar " + kind;
  $("status-text").textContent = text;
}

function refreshStatus(snapMeta) {
  if (!navigator.onLine) {
    setStatus("offline", "Sem conexão — os dados estão sendo salvos no aparelho e serão enviados ao reconectar.");
    return;
  }
  if (snapMeta && snapMeta.hasPendingWrites) {
    setStatus("pending", "Conectado — enviando alterações pendentes…");
    return;
  }
  setStatus("online", "Conectado e sincronizado.");
}

window.addEventListener("online", () => refreshStatus());
window.addEventListener("offline", () => refreshStatus());

// ---------- Autenticação ----------
$("login-btn").addEventListener("click", doLogin);
$("login-pass").addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
$("logout-btn").addEventListener("click", () => signOut(auth));

async function doLogin() {
  const email = $("login-email").value.trim();
  const pass = $("login-pass").value;
  $("login-error").textContent = "";
  $("login-btn").disabled = true;
  try {
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    const map = {
      "auth/invalid-credential": "E-mail ou senha incorretos.",
      "auth/invalid-email": "E-mail inválido.",
      "auth/network-request-failed": "Sem conexão para fazer o primeiro login. Conecte-se uma vez para entrar.",
      "auth/too-many-requests": "Muitas tentativas. Aguarde um momento."
    };
    $("login-error").textContent = map[err.code] || ("Erro ao entrar: " + err.code);
  } finally {
    $("login-btn").disabled = false;
  }
}

onAuthStateChanged(auth, (user) => {
  if (user) {
    $("login").classList.add("hidden");
    $("app").classList.remove("hidden");
    startApp(user);
  } else {
    $("app").classList.add("hidden");
    $("login").classList.remove("hidden");
    if (unsubEnsaios) unsubEnsaios();
    if (unsubConfig) unsubConfig();
  }
});

// ---------- App ----------
function startApp(user) {
  $("data").valueAsDate = new Date();
  refreshStatus();

  // Config de malhas em tempo real
  unsubConfig = onSnapshot(configDoc, (snap) => {
    if (snap.exists() && Array.isArray(snap.data().valores) && snap.data().valores.length) {
      malhas = snap.data().valores.slice();
    }
    renderMalhasConfig();
    renderMassasInputs();
    renderAll();
  });

  // Ensaios em tempo real (ordenados por timestamp do cliente, estável offline)
  const q = query(ensaiosCol, orderBy("ts"));
  unsubEnsaios = onSnapshot(q, (snap) => {
    allEnsaios = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    refreshStatus(snap.metadata);
    renderAll();
  }, (err) => {
    console.error("Erro no Firestore:", err);
    setStatus("pending", "Problema ao ler dados: " + err.code);
  });

  // Botões
  $("save-btn").onclick = saveEnsaio;
  $("add-malha-btn").onclick = () => { malhas.push(0); renderMalhasConfig(); };
  $("save-malhas-btn").onclick = saveMalhas;
}

// ---------- Cálculo granulométrico (igual ao original) ----------
function calcular(massas) {
  const total = massas.reduce((a, b) => a + b, 0);
  const freq = massas.map((m) => (total > 0 ? (m / total) * 100 : 0));
  const ac_ret = freq.map((_, i) => freq.slice(0, i + 1).reduce((a, b) => a + b, 0));
  const ac_pass = ac_ret.map((r) => 100 - r);
  return { total, freq, ac_ret, ac_pass };
}

// ---------- Entrada de dados ----------
function renderMassasInputs() {
  const c = $("massas-container");
  c.innerHTML = "";
  malhas.forEach((m, i) => {
    const div = document.createElement("div");
    div.className = "form-group";
    div.innerHTML = `<label>Massa retida ${m} mm (g)</label>
      <input type="number" id="massa_${i}" placeholder="0" step="0.01" min="0">`;
    c.appendChild(div);
  });
}

async function saveEnsaio() {
  const nome = $("nome").value.trim();
  const data = $("data").value;
  const umidade = parseFloat($("umidade").value) || 0;
  const massas = malhas.map((_, i) => parseFloat($(`massa_${i}`).value) || 0);

  if (!nome || !data) { alert("Preencha nome e data."); return; }

  const novo = {
    nome, data, umidade, massas,
    malhas: malhas.slice(),
    calc: calcular(massas),
    ts: Date.now(),                       // ordenação estável (inclusive offline)
    criadoPor: auth.currentUser?.email || "desconhecido"
  };

  // addDoc resolve só quando sincroniza; offline ele NÃO resolve, mas o dado
  // já fica salvo localmente e aparece na tela. Por isso não usamos await aqui.
  addDoc(ensaiosCol, novo).catch((e) => console.error("Falha ao salvar:", e));

  // Limpa o formulário
  $("nome").value = "";
  $("umidade").value = "";
  $("data").valueAsDate = new Date();
  malhas.forEach((_, i) => { $(`massa_${i}`).value = ""; });
}

async function deleteEnsaio(id) {
  if (!confirm("Deletar este ensaio?")) return;
  deleteDoc(doc(db, "ensaios", id)).catch((e) => console.error("Falha ao deletar:", e));
}
window.deleteEnsaio = deleteEnsaio;

// ---------- Configuração de malhas ----------
function renderMalhasConfig() {
  const c = $("malhas-config");
  c.innerHTML = "";
  malhas.forEach((m, i) => {
    const row = document.createElement("div");
    row.className = "config-row";
    row.innerHTML = `<input type="number" step="0.001" min="0" value="${m}" id="malha_${i}">
      <button title="Remover" onclick="removeMalha(${i})">×</button>`;
    c.appendChild(row);
  });
}

window.removeMalha = (i) => { malhas.splice(i, 1); renderMalhasConfig(); };

async function saveMalhas() {
  const novas = malhas.map((_, i) => parseFloat($(`malha_${i}`).value) || 0).filter((v) => v > 0);
  if (!novas.length) { alert("Defina pelo menos uma malha válida."); return; }
  malhas = novas;
  setDoc(configDoc, { valores: novas }).catch((e) => console.error("Falha ao salvar malhas:", e));
  renderMalhasConfig();
  renderMassasInputs();
}

// ---------- Renderização ----------
function renderAll() {
  renderDashboard();
  renderChart();
  renderEnsaiosDetail();
  renderEnsaiosSidebar();
}

function renderDashboard() {
  const el = $("dashboard");
  if (!allEnsaios.length) { el.innerHTML = '<p class="muted">Nenhum ensaio adicionado ainda</p>'; return; }
  const ult = allEnsaios[allEnsaios.length - 1];
  const calc = ult.calc || {};
  const finos = calc.ac_pass ? calc.ac_pass[calc.ac_pass.length - 1] : 0;
  const retido = calc.ac_ret ? calc.ac_ret[calc.ac_ret.length - 1] : 0;
  el.innerHTML = `<div class="grid">
    <div class="metric"><div class="metric-value">${(calc.total || 0).toFixed(2)}g</div><div class="metric-label">Massa Total (último)</div></div>
    <div class="metric"><div class="metric-value">${finos.toFixed(2)}%</div><div class="metric-label">Finos / Passante (último)</div></div>
    <div class="metric"><div class="metric-value">${retido.toFixed(2)}%</div><div class="metric-label">Retido (último)</div></div>
    <div class="metric"><div class="metric-value">${allEnsaios.length}</div><div class="metric-label">Nº de Ensaios</div></div>
  </div>`;
}

function renderChart() {
  const canvas = $("granChart");
  const cores = ["#E05840", "#2A9B8E", "#7C3AED", "#F59E0B", "#10B981", "#667eea"];
  const datasets = allEnsaios.map((e, i) => ({
    label: `${e.nome} (${e.data})`,
    data: e.calc ? e.calc.ac_pass : [],
    borderColor: cores[i % cores.length],
    borderWidth: 2, fill: false, tension: 0.3
  }));
  if (chart) chart.destroy();
  chart = new Chart(canvas, {
    type: "line",
    data: { labels: malhas.map((m) => m + " mm"), datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: "top" }, title: { display: true, text: "% Passante acumulado por abertura" } },
      scales: { y: { beginAtZero: true, max: 100, title: { display: true, text: "% Passante" } } }
    }
  });
}

function renderEnsaiosDetail() {
  let html = "";
  allEnsaios.forEach((e) => {
    const calc = e.calc || {};
    const ms = e.malhas || malhas;
    const pendente = e._pending; // marcado abaixo
    let t = '<table><tr><th>Abertura (mm)</th><th>Massa (g)</th><th>Freq. (%)</th><th>Ac. Retido (%)</th><th>Ac. Passante (%)</th></tr>';
    ms.forEach((m, i) => {
      t += `<tr><td>${m}</td><td>${(e.massas?.[i] || 0).toFixed(2)}</td>
        <td>${(calc.freq?.[i] || 0).toFixed(2)}</td>
        <td>${(calc.ac_ret?.[i] || 0).toFixed(2)}</td>
        <td>${(calc.ac_pass?.[i] || 0).toFixed(2)}</td></tr>`;
    });
    t += "</table>";
    html += `<div class="ensaio-card${pendente ? " pendente" : ""}">
      <div class="ensaio-header">
        <h3>${escapeHtml(e.nome)} ${pendente ? '<span class="badge">aguardando envio</span>' : ""}</h3>
        <button class="delete-btn" onclick="deleteEnsaio('${e.id}')">🗑️ Deletar</button>
      </div>
      <div class="ensaio-meta">
        <div class="meta-item"><strong>Data:</strong> ${e.data}</div>
        <div class="meta-item"><strong>Umidade:</strong> ${e.umidade}%</div>
        <div class="meta-item"><strong>Massa Total:</strong> ${(calc.total || 0).toFixed(2)}g</div>
        <div class="meta-item"><strong>Por:</strong> ${escapeHtml(e.criadoPor || "—")}</div>
      </div>${t}</div>`;
  });
  $("ensaios-list").innerHTML = html;
}

function renderEnsaiosSidebar() {
  let html = "";
  allEnsaios.forEach((e, i) => {
    html += `<div style="padding:10px;background:white;margin-bottom:8px;border-radius:4px;font-size:12px;cursor:pointer"
      onclick="scrollToEnsaio(${i})"><strong>${escapeHtml(e.nome)}</strong><br><small>${e.data}</small></div>`;
  });
  $("ensaios-sidebar").innerHTML = html || '<p style="color:#999;font-size:12px">Nenhum ensaio</p>';
}

window.scrollToEnsaio = (i) =>
  document.querySelectorAll(".ensaio-card")[i]?.scrollIntoView({ behavior: "smooth" });

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------- Service worker (instalável / carrega offline) ----------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("./sw.js").catch((e) => console.warn("SW:", e)));
}
