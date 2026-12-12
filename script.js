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

const modalPix = document.querySelector("#modal-pix");
const tituloModalPix = document.querySelector("#modal-pix-titulo");
const chaveModalPix = modalPix.querySelector(".pix-chave");
const canvasPix = modalPix.querySelector("#pix-codigo-qr");
const statusQrPix = modalPix.querySelector("#status-qr-pix");
const qrPixFixo = document.querySelector("#qr-pix-fixo");
const statusPix = document.querySelector("#status-pix");
const codigoPixFixo = document.querySelector("#pix-chave").textContent.trim();

function gerarQrPix(elemento, codigoPix) {
  elemento.textContent = "";
  new QRCode(elemento, {
    text: codigoPix,
    width: 240,
    height: 240,
    colorDark: "#000000",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.M
  });
}

async function abrirPix(botao) {
  const card = botao.closest(".presente");
  const nome = card.dataset.nome;
  const valor = Number(card.dataset.valor);
  const codigoPix = card.dataset.pix;

  if (!codigoPix) return;

  tituloModalPix.textContent = `${nome} — R$ ${valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
  chaveModalPix.textContent = codigoPix;
  modalPix.querySelector(".copiar-pix-card").textContent = "Copiar código PIX";
  canvasPix.textContent = "";
  canvasPix.hidden = true;
  statusQrPix.hidden = true;
  modalPix.showModal();

  try {
    gerarQrPix(canvasPix, codigoPix);
    canvasPix.hidden = false;
  } catch (erro) {
    console.error("Erro ao gerar QR Code PIX:", erro);
    statusQrPix.textContent = "Não foi possível gerar o QR Code. Você ainda pode copiar o código PIX.";
    statusQrPix.hidden = false;
  }
}

try {
  gerarQrPix(qrPixFixo, codigoPixFixo);
} catch (erro) {
  console.error("Erro ao gerar QR Code PIX fixo:", erro);
  statusPix.textContent = "Não foi possível gerar o QR Code. Você ainda pode copiar o código PIX.";
  statusPix.style.display = "block";
}

document.querySelectorAll(".presente-botao").forEach((botao) => {
  botao.addEventListener("click", () => abrirPix(botao));
});

carregarCodigosPix();

const listaPresentes = document.querySelector("#lista-presentes");
const botaoAnterior = document.querySelector(".carrossel-anterior");
const botaoProximo = document.querySelector(".carrossel-proximo");
const indicadores = document.querySelector(".carrossel-indicadores");
const cardsPresentes = Array.from(listaPresentes?.querySelectorAll(".presente") || []);

function quantidadeVisivel() {
  return 2;
}

function criarIndicadores() {
  if (!indicadores) return;

  indicadores.innerHTML = "";
  const quantidadeIndicadores = Math.ceil(cardsPresentes.length / quantidadeVisivel());

  for (let indice = 0; indice < quantidadeIndicadores; indice++) {
    const indicador = document.createElement("button");
    indicador.className = "carrossel-indicador";
    indicador.type = "button";
    indicador.setAttribute("aria-label", `Ir para o grupo ${indice + 1}`);
    indicador.addEventListener("click", () => {
      const card = cardsPresentes[indice * quantidadeVisivel()];
      card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
    });
    indicadores.appendChild(indicador);
  }

  atualizarIndicador();
}

function atualizarIndicador() {
  if (!indicadores || cardsPresentes.length === 0) return;

  const primeiroCard = cardsPresentes[0];
  const larguraCard = primeiroCard.getBoundingClientRect().width;
  const grupo = Math.round(listaPresentes.scrollLeft / (larguraCard + 14));
  const indice = Math.min(
    Math.floor(grupo / quantidadeVisivel()),
    indicadores.children.length - 1
  );

  Array.from(indicadores.children).forEach((indicador, indiceIndicador) => {
    indicador.classList.toggle("ativo", indiceIndicador === indice);
  });
}

function moverCarrossel(direcao) {
  if (!listaPresentes) return;
  const primeiroCard = cardsPresentes[0];
  if (!primeiroCard) return;

  const deslocamento = (primeiroCard.getBoundingClientRect().width + 14) * quantidadeVisivel() * direcao;
  listaPresentes.scrollBy({ left: deslocamento, behavior: "smooth" });
}

botaoAnterior?.addEventListener("click", () => moverCarrossel(-1));
botaoProximo?.addEventListener("click", () => moverCarrossel(1));
listaPresentes?.addEventListener("scroll", atualizarIndicador);
window.addEventListener("resize", criarIndicadores);

criarIndicadores();
