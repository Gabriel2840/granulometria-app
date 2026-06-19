// =============================================================
//  CONFIGURAÇÃO DO FIREBASE  —  PREENCHA COM OS DADOS DO SEU PROJETO
// =============================================================
//
//  Onde conseguir: Firebase Console > Configurações do projeto (engrenagem)
//  > "Seus aplicativos" > app Web > "Configuração do SDK".
//
//  IMPORTANTE (compliance/segurança):
//  Estes valores NÃO são segredos. Na arquitetura Web do Firebase, a "apiKey"
//  é apenas um IDENTIFICADOR PÚBLICO do projeto — é normal e seguro ela ficar
//  no código do navegador. A proteção REAL dos dados NÃO vem de esconder esta
//  chave, e sim de:
//    1) Login obrigatório (Firebase Authentication), e
//    2) Regras de segurança do Firestore (veja firestore.rules).
//  Por isso aqui não há senha nem token secreto. Nunca cole senhas/tokens
//  de outros sistemas neste arquivo.
//
export const firebaseConfig = {
  apiKey: "COLE_AQUI",
  authDomain: "SEU-PROJETO.firebaseapp.com",
  projectId: "SEU-PROJETO",
  storageBucket: "SEU-PROJETO.appspot.com",
  messagingSenderId: "COLE_AQUI",
  appId: "COLE_AQUI"
};

// Malhas padrão (abertura em mm). Você pode editar pela própria tela do app;
// estes valores só são usados na primeira vez, antes de salvar a configuração.
export const malhasPadrao = [0.300, 0.212, 0.150, 0.106, 0.075, 0.053, 0.038];
