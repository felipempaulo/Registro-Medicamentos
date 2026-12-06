function promessa(pedido) {
  return new Promise((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

function abrirBanco() {
  const pedido = indexedDB.open("remedios-db", 2);
  pedido.onupgradeneeded = (evento) => {
    const db = pedido.result;
    if (evento.oldVersion < 1) {
      db.createObjectStore("remedios", { keyPath: "id" });
      db.createObjectStore("historico", { keyPath: "id", autoIncrement: true });
      db.createObjectStore("gtins", { keyPath: "gtin" }); // GTIN -> nome já conhecido
    }
    if (evento.oldVersion < 2) {
      db.createObjectStore("catalogo", { keyPath: "gtin" }); // lista importada da CMED
    }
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
function contar(nome) {
  return store(nome, "readonly").then((s) => promessa(s.count()));
}
// grava milhares de registros em uma única transação (rápido)
function salvarVarios(nome, lista) {
  return abrirBanco().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(nome, "readwrite");
    const s = tx.objectStore(nome);
    lista.forEach((item) => s.put(item));
    tx.oncomplete = () => resolve(lista.length);
    tx.onerror = () => reject(tx.error);
  }));
}
