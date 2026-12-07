function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function diasParaVencer(validade) {
  return Math.ceil((new Date(validade + "T23:59:59") - new Date()) / 86400000);
}

function selo(validade) {
  if (!validade) return "";
  const d = diasParaVencer(validade);
  if (d < 0) return `<p class="selo vencido">Vencido</p>`;
  if (d <= 30) return `<p class="selo breve">Vence em ${d} dia(s)</p>`;
  return `<p class="selo ok">Validade ${validade.split("-").reverse().join("/")}</p>`;
}

const avisados = new Set();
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
    if (tinhaSW) location.reload();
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
