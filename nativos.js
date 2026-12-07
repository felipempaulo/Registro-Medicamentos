function aviso(texto) {
  const el = document.querySelector("#aviso");
  if (el) el.textContent = texto;
}

function pedirPermissao() {
  if (!("Notification" in window)) return Promise.resolve("indisponível");
  return Notification.requestPermission();
}

function notificar(titulo, corpo, tag) {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  navigator.serviceWorker.ready.then((reg) =>
    reg.showNotification(titulo, {
      body: corpo,
      icon: "./icons/icon-192.png",
      tag: tag || "lembrete",
    }),
  );
}
