listar("historico").then((hs) => {
  const el = document.querySelector("#historico");
  if (!hs.length) {
    el.innerHTML = "<p>Nenhuma dose registrada ainda. Toque em “Tomei” na página Hoje.</p>";
    return;
  }
  const porDia = {};
  hs.sort((a, b) => b.quando - a.quando).forEach((h) => (porDia[h.data] = porDia[h.data] || []).push(h));
  el.innerHTML = Object.keys(porDia).sort().reverse().map((dia) =>
    `<h3>${dia.split("-").reverse().join("/")}</h3>` +
    porDia[dia].map((h) => `<p class="dose"><strong>${h.hora}</strong> ${esc(h.nome || "Remédio removido")}
      <small>tomado às ${new Date(h.quando).toTimeString().slice(0, 5)}</small></p>`).join(""),
  ).join("");
});
