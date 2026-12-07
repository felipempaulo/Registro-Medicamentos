const form = document.querySelector("#form-remedio");
const dialogo = document.querySelector("#dlg-scan");

document.querySelector("#btn-scan").addEventListener("click", () => {
  const dica = document.querySelector("#dica");
  dica.textContent = "Aponte para a caixa e afaste um pouco o celular.";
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
            : `Código lido (${d.gtin}). ${extra} Digite o nome do remédio. Dica: importe a lista CMED em Configurações.`);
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
  guardar.then(() => salvar("remedios", remedio)).then(() => {
    form.reset();
    aviso("Remédio salvo! Veja em Hoje ou em Remédios.");
  });
});
