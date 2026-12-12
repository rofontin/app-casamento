// Substitua esta URL pela URL publicada do Google Apps Script.
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbz0YTzJUdfzN-ZpOjdvFo2w9jOhsHkGE-MSU8u2iReSJ3FL5SfeMUi_yE4MBVFDR9Sm/exec";

const formPresenca = document.querySelector("#form-presenca");
const statusPresenca = document.querySelector("#status-presenca");

formPresenca.addEventListener("submit", async (event) => {
  event.preventDefault();

  const dados = Object.fromEntries(new FormData(formPresenca));
  const botao = formPresenca.querySelector("button[type='submit']");
  botao.disabled = true;

  try {
    if (SCRIPT_URL) {
      await fetch(SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(dados)
      });
    }

    statusPresenca.textContent = "Presença confirmada! Obrigado por fazer parte desse momento.";
    statusPresenca.style.display = "block";
    formPresenca.style.display = "none";
    formPresenca.reset();
  } catch (erro) {
    statusPresenca.textContent = "Não foi possível enviar. Atualize a página e tente novamente.";
    statusPresenca.style.display = "block";
  } finally {
    botao.disabled = false;
  }
});

document.addEventListener("click", async (event) => {
  const botao = event.target.closest(".copiar-pix-card");
  if (!botao) return;

  const chave = botao.previousElementSibling.textContent;

  try {
    await navigator.clipboard.writeText(chave);
    botao.textContent = "Chave PIX copiada!";
    setTimeout(() => { botao.textContent = "Copiar código PIX"; }, 2000);
  } catch (erro) {
    botao.textContent = "Selecione a chave acima";
  }
});

let pixPorPresente = {};

function normalizarNomePix(nome) {
  return String(nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function extrairPixPresentes(dados) {
  if (!dados) return [];
  if (Array.isArray(dados)) return dados;
  if (Array.isArray(dados.presentes)) return dados.presentes;
  if (Array.isArray(dados.values)) return dados.values;
  if (Array.isArray(dados.data)) return dados.data;
  if (Array.isArray(dados.rows)) return dados.rows;

  for (const valor of Object.values(dados)) {
    if (Array.isArray(valor)) return valor;
  }

  return [];
}

async function carregarCodigosPix() {
  configurarBotoesPix(true);

  try {
    const resposta = await fetch(`${SCRIPT_URL}?acao=presentes`, {
      cache: "no-store"
    });

    if (!resposta.ok) throw new Error("Não foi possível consultar os presentes.");

    const dados = await resposta.json();
    const linhas = extrairPixPresentes(dados);

    linhas.forEach((linha) => {
      let nome;
      let valor;
      let codigoPix;

      if (Array.isArray(linha)) {
        nome = linha[0];
        valor = Number(String(linha[1] || "").replace(/[^0-9.,]/g, "").replace(".", "").replace(",", "."));
        codigoPix = linha[2];
      } else {
        nome = linha.nome || linha.presente;
        valor = Number(linha.valor);
        codigoPix = linha.pixCopiaECola || linha.pix || linha.codigoPix || linha.codigo;
      }

      if (nome && codigoPix) {
        pixPorPresente[normalizarNomePix(nome)] = {
          valor: valor || 0,
          codigoPix: String(codigoPix).trim()
        };
      }
    });

    document.querySelectorAll(".presente").forEach((card) => {
      const nome = normalizarNomePix(card.dataset.nome);
      const pix = pixPorPresente[nome];

      if (pix) card.dataset.pix = pix.codigoPix;
    });

    configurarBotoesPix(false);
  } catch (erro) {
    console.error("Erro ao carregar códigos PIX:", erro);
    configurarBotoesPix(false);
  }
}

function configurarBotoesPix(carregando) {
  document.querySelectorAll(".presente-botao").forEach((botao) => {
    const card = botao.closest(".presente");
    const temPix = Boolean(card?.dataset.pix);

    if (carregando) {
      botao.disabled = true;
      botao.textContent = "Carregando PIX...";
    } else {
      botao.disabled = !temPix;
      botao.textContent = temPix ? "Presentear" : "PIX indisponível";
    }
  });
}

function restaurarBotaoPresentear() {
  document.querySelectorAll(".presente-pix").forEach((painel) => {
    const card = painel.closest(".presente");
    const conteudo = card?.querySelector(".presente-conteudo");

    painel.remove();

    if (conteudo && !conteudo.querySelector(".presente-botao")) {
      const botao = document.createElement("button");
      botao.className = "botao presente-botao";
      botao.type = "button";
      botao.textContent = "Presentear";
      botao.disabled = !card.dataset.pix;

      if (!card.dataset.pix) botao.textContent = "PIX indisponível";

      conteudo.appendChild(botao);
      botao.addEventListener("click", () => abrirPix(botao));
    }
  });
}

function abrirPix(botao) {
  const card = botao.closest(".presente");
  const nome = card.dataset.nome;
  const valor = Number(card.dataset.valor);
  const codigoPix = card.dataset.pix;

  if (!codigoPix) return;

  restaurarBotaoPresentear();

  const painelPix = document.createElement("div");
  painelPix.className = "presente-pix ativo";
  painelPix.innerHTML = `
    <strong>${nome} — R$ ${valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</strong>
    <div class="pix-chave">${codigoPix}</div>
    <button class="botao copiar-pix-card" type="button">Copiar código PIX</button>
  `;

  botao.insertAdjacentElement("beforebegin", painelPix);
  botao.remove();
}

document.querySelectorAll(".presente-botao").forEach((botao) => {
  botao.addEventListener("click", () => abrirPix(botao));
});

carregarCodigosPix();
