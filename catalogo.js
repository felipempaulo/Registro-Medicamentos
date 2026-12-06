// Importa a planilha de preços CMED (Anvisa) para o IndexedDB: GTIN -> nome do remédio.
const infoCatalogo = document.querySelector("#info-catalogo");

function carregarLeitorPlanilha() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("conecte-se à internet para importar (só na primeira vez)"));
    document.head.appendChild(s);
  });
}

function titulo(texto) {
  return String(texto).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

// Procura, em todas as abas, a linha de cabeçalho que contém "EAN 1"
function extrairRegistros(wb) {
  for (const nomeAba of wb.SheetNames) {
    const linhas = XLSX.utils.sheet_to_json(wb.Sheets[nomeAba], { header: 1, raw: true, defval: "" });
    const topo = linhas.findIndex((l) => l.some((c) => String(c).trim().toUpperCase() === "EAN 1"));
    if (topo === -1) continue;

    const cab = linhas[topo].map((c) => String(c).trim().toUpperCase());
    const achar = (parte) => cab.findIndex((c) => c.includes(parte));
    const colEan = ["EAN 1", "EAN 2", "EAN 3"].map((n) => cab.indexOf(n)).filter((i) => i >= 0);
    const [cProd, cApr, cSub] = [achar("PRODUTO"), achar("APRESENTA"), achar("SUBST")];

    const registros = {};
    linhas.slice(topo + 1).forEach((l) => {
      colEan.forEach((i) => {
        const gtin = String(l[i]).replace(/\D/g, "").replace(/^0+/, "");
        if (gtin) {
          registros[gtin] = {
            gtin,
            nome: titulo(l[cProd]),
            apresentacao: String(l[cApr]).trim(),
            substancia: titulo(l[cSub]),
          };
        }
      });
    });
    return Object.values(registros);
  }
  throw new Error('não achei a coluna "EAN 1". Confira se é a planilha de preços da CMED.');
}

function importarPlanilha(arquivo) {
  infoCatalogo.textContent = "Lendo planilha... pode levar alguns segundos.";
  return carregarLeitorPlanilha()
    .then(() => arquivo.arrayBuffer())
    .then((buf) => extrairRegistros(XLSX.read(buf, { type: "array" })))
    .then((registros) => salvarVarios("catalogo", registros))
    .then((n) => { infoCatalogo.textContent = `${n} medicamentos importados.`; })
    .catch((e) => { infoCatalogo.textContent = "Não foi possível importar: " + e.message; });
}

document.querySelector("#arq-cmed").addEventListener("change", (e) => {
  if (e.target.files[0]) importarPlanilha(e.target.files[0]);
});

contar("catalogo").then((n) => {
  infoCatalogo.textContent = n ? `${n} medicamentos na lista.` : "Nenhuma lista importada ainda.";
});
