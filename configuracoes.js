const ESTADOS = { granted: "ativados", denied: "bloqueados no navegador", default: "não respondido", indisponível: "indisponível neste aparelho" };

document.querySelector("#btn-notificar").addEventListener("click", () => {
  pedirPermissao().then((estado) => aviso("Lembretes " + (ESTADOS[estado] || estado)));
});

document.querySelector("#btn-apagar").addEventListener("click", () => {
  if (!confirm("Apagar todos os remédios e o histórico deste aparelho? Não dá para desfazer.")) return;
  Promise.all(["remedios", "historico", "gtins"].map(limpar)).then(() => aviso("Seus dados foram apagados."));
});
