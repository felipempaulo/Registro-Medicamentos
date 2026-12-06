const form = document.querySelector("#form-remedio");
const dialogo = document.querySelector("#dlg-scan");
const avisados = new Set(); // lembretes já disparados hoje

function hojeISO() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function diasParaVencer(validade) {
  return Math.ceil((new Date(validade + "T23:59:59") - new Date()) / 86400000);
}

function selo(validade) {
  if (!validade) return "";
  const d = diasParaVencer(validade);
  if (d < 0) return `<span class="selo vencido">Vencido</span>`;
  if (d <= 30) return `<span class="selo breve">Vence em ${d} dia(s)</span>`;
  return `<span class="selo ok">Validade ${validade.split("-").reverse().join("/")}</span>`;
}

function mostrar() {
  return Promise.all([listar("remedios"), listar("historico")]).then(([remedios, hist]) => {
    const tomadas = new Set(
      hist.filter((h) => h.data === hojeISO()).map((h) => h.remedioId + "|" + h.hora),
    );

    const doses = remedios
      .flatMap((r) => r.horarios.map((hora) => ({ r, hora })))
      .sort((a, b) => a.hora.localeCompare(b.hora));

    document.querySelector("#hoje").innerHTML = doses.length
      ? doses.map(({ r, hora }) => {
          const feita = tomadas.has(r.id + "|" + hora);
          return `<p class="dose ${feita ? "feita" : ""}">
            <strong>${hora}</strong> ${r.nome} <small>${r.dose || ""}</small>
            ${feita ? "<span>Tomado</span>"
              : `<button onclick="tomar('${r.id}','${hora}')">Tomei</button>`}</p>`;
        }).join("")
      : "<p>Nenhum remédio cadastrado. Escaneie uma caixa para começar.</p>";

    document.querySelector("#lista").innerHTML = remedios
      .map((r) => `<p>${r.nome} ${selo(r.validade)}
        <button class="secundario" onclick="remover('${r.id}')">Excluir</button></p>`)
      .join("");
  });
}

function tomar(remedioId, hora) {
  return salvar("historico", { remedioId, hora, data: hojeISO(), quando: Date.now() }).then(mostrar);
}

function remover(id) {
  if (!confirm("Excluir este remédio?")) return;
  return excluir("remedios", id).then(mostrar);
}

const TEXTO_DICA = "Aponte para a caixa e afaste um pouco o celular.";

document.querySelector("#btn-scan").addEventListener("click", () => {
  const dica = document.querySelector("#dica");
  dica.textContent = TEXTO_DICA;
  dialogo.showModal();
  iniciarScan(
    document.querySelector("#video"),
    aoLerCodigo,
    (texto) => { dica.textContent = texto; },
    (erro) => { dialogo.close(); aviso("Falha ao ler o código: " + erro.message); },
  ).catch((erro) => {
    if (!dialogo.open) return; 
    dialogo.close();
    if (!navigator.mediaDevices) aviso("A câmera exige HTTPS (ou localhost).");
    else if (erro.name === "NotAllowedError") aviso("Permissão da câmera negada. Libere nas configurações do navegador.");
    else aviso("Não foi possível iniciar o leitor: " + erro.message);
  });
});

document.querySelector("#btn-cancelar").addEventListener("click", () => dialogo.close());
dialogo.addEventListener("close", pararScan);

function procurarRemedio(gtin) {
  return buscar("gtins", gtin).then((g) => {
    if (g) return { nome: g.nome };
    return buscar("catalogo", gtin.replace(/^0+/, "")).then((c) => c || null);
  });
}

function aoLerCodigo(textos) {
  dialogo.close();
  const d = Object.assign({}, ...textos.map(interpretarCodigo));
  form.scrollIntoView({ behavior: "smooth" });
  if (!d.gtin) return aviso("Código lido, mas não reconhecido. Preencha manualmente.");

  form.gtin.value = d.gtin;
  if (d.validade) form.validade.value = d.validade;
  if (d.lote) form.lote.value = d.lote;

  const extra = d.validade
    ? "Validade e lote preenchidos."
    : "Este código não traz validade nem lote: preencha à mão.";
  procurarRemedio(d.gtin).then((g) => {
    if (g) form.nome.value = g.nome;
    aviso(g ? `Reconhecido: ${g.nome}${g.apresentacao ? " (" + g.apresentacao + ")" : ""}. ${extra} Confira os dados.`
            : `Código lido (${d.gtin}). ${extra} Digite o nome do remédio.`);
    (g ? form.horarios : form.nome).focus();
  });
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const horarios = form.horarios.value.split(",").map((h) => h.trim()).filter(Boolean);
  if (!horarios.every((h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h))) {
    return aviso("Use horários no formato 08:00, 20:00");
  }
  const remedio = {
    id: crypto.randomUUID(),
    nome: form.nome.value.trim(),
    dose: form.dose.value.trim(),
    horarios,
    validade: form.validade.value,
    lote: form.lote.value,
    gtin: form.gtin.value,
  };
  const guardar = remedio.gtin
    ? salvar("gtins", { gtin: remedio.gtin, nome: remedio.nome })
    : Promise.resolve();
  guardar.then(() => salvar("remedios", remedio)).then(mostrar).then(() => {
    form.reset();
    aviso("Remédio salvo");
  });
});

document.querySelector("#btn-notificar").addEventListener("click", () => {
  pedirPermissao().then((estado) => aviso("Lembretes: " + estado));
});

function checarLembretes() {
  const agora = new Date().toTimeString().slice(0, 5);
  Promise.all([listar("remedios"), listar("historico")]).then(([remedios, hist]) => {
    remedios.forEach((r) => {
      const chave = hojeISO() + r.id + agora;
      const feita = hist.some((h) => h.remedioId === r.id && h.hora === agora && h.data === hojeISO());
      if (r.horarios.includes(agora) && !feita && !avisados.has(chave)) {
        avisados.add(chave);
        notificar("Hora do remédio", `${r.nome} ${r.dose || ""}`, chave);
      }
    });
  });
}
setInterval(checarLembretes, 30000);

if ("serviceWorker" in navigator) {
  const tinhaSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (tinhaSW) location.reload(); // versão nova do app assumiu: recarrega uma vez
  });
  navigator.serviceWorker.register("./sw.js").catch((e) => console.error("SW:", e));
}

function atualizarStatus() {
  const s = document.querySelector("#status");
  s.textContent = navigator.onLine ? "Online" : "Offline";
  s.className = navigator.onLine ? "online" : "offline";
}
window.addEventListener("online", atualizarStatus);
window.addEventListener("offline", atualizarStatus);

atualizarStatus();
mostrar();
