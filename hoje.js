function mostrar() {
  return Promise.all([listar("remedios"), listar("historico")]).then(([remedios, hist]) => {
    const tomadas = new Set(hist.filter((h) => h.data === hojeISO()).map((h) => h.remedioId + "|" + h.hora));
    const doses = remedios
      .flatMap((r) => r.horarios.map((hora) => ({ r, hora })))
      .sort((a, b) => a.hora.localeCompare(b.hora));

    const feitas = doses.filter(({ r, hora }) => tomadas.has(r.id + "|" + hora)).length;
    document.querySelector("#resumo").textContent = doses.length
      ? `${feitas} de ${doses.length} doses tomadas hoje.`
      : "";

    document.querySelector("#hoje").innerHTML = doses.length
      ? doses.map(({ r, hora }) => {
          const feita = tomadas.has(r.id + "|" + hora);
          return `<p class="dose ${feita ? "feita" : ""}">
            <strong>${hora}</strong> ${esc(r.nome)} <small>${esc(r.dose)}</small>
            ${feita ? "<p>Tomado</p>" : `<button onclick="tomar('${r.id}','${hora}')">Tomei</button>`}</p>`;
        }).join("")
      : `<p>Nenhum remédio cadastrado. <a href="./adicionar.html">Adicione o primeiro</a>.</p>`;
  });
}

function tomar(remedioId, hora) {
  return buscar("remedios", remedioId)
    .then((r) => salvar("historico", {
      remedioId, hora, nome: r ? r.nome : "", data: hojeISO(), quando: Date.now(),
    }))
    .then(mostrar);
}

mostrar();
