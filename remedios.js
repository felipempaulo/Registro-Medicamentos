const busca = document.querySelector("#busca");

function mostrar() {
  const termo = busca.value.trim().toLowerCase();
  return listar("remedios").then((lista) => {
    const filtrados = lista
      .filter((r) => r.nome.toLowerCase().includes(termo))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    document.querySelector("#lista").innerHTML = filtrados.length
      ? filtrados.map((r) => `<p><strong>${esc(r.nome)}</strong> ${selo(r.validade)}<br>
          <small>${esc(r.dose)} · ${r.horarios.join(", ")}${r.lote ? " · lote " + esc(r.lote) : ""}</small><br>
          <button class="secundario" onclick="remover('${r.id}')">Excluir</button></p>`).join("")
      : `<p>Nenhum remédio encontrado. <a href="./adicionar.html">Adicionar</a></p>`;
  });
}

function remover(id) {
  if (!confirm("Excluir este remédio?")) return;
  return excluir("remedios", id).then(mostrar);
}

busca.addEventListener("input", mostrar);
mostrar();
