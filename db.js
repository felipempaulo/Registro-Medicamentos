function promessa(pedido) {
  return new Promise((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

function abrirBanco() {
  const pedido = indexedDB.open("remedios-db", 1);
  pedido.onupgradeneeded = () => {
    const db = pedido.result;
    db.createObjectStore("remedios", { keyPath: "id" });
    db.createObjectStore("historico", { keyPath: "id", autoIncrement: true });
    db.createObjectStore("gtins", { keyPath: "gtin" }); // GTIN -> nome já conhecido
  };
  return promessa(pedido);
}

function store(nome, modo) {
  return abrirBanco().then((db) => db.transaction(nome, modo).objectStore(nome));
}
function listar(nome) {
  return store(nome, "readonly").then((s) => promessa(s.getAll()));
}
function buscar(nome, id) {
  return store(nome, "readonly").then((s) => promessa(s.get(id)));
}
function salvar(nome, objeto) {
  return store(nome, "readwrite").then((s) => promessa(s.put(objeto)));
}
function excluir(nome, id) {
  return store(nome, "readwrite").then((s) => promessa(s.delete(id)));
}
