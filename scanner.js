let stream = null;
let sessao = 0;

function pararScan() {
  sessao++;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  const v = document.querySelector("#video");
  if (v) v.srcObject = null;
}

async function iniciarScan(video, aoLer, aoStatus, aoErro) {
  pararScan();
  const minha = ++sessao;
  const cam = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
    audio: false,
  });
  if (minha !== sessao) { cam.getTracks().forEach((t) => t.stop()); return; }
  stream = cam;
  video.srcObject = cam;
  await video.play();
  if (minha !== sessao) return;

  let nativo = null;
  if ("BarcodeDetector" in window) {
    const suportados = await BarcodeDetector.getSupportedFormats();
    if (["ean_13", "data_matrix"].every((f) => suportados.includes(f))) {
      nativo = new BarcodeDetector({ formats: ["ean_13", "data_matrix"] });
    }
  }
  const zx = nativo ? null : await import("https://cdn.jsdelivr.net/npm/zxing-wasm@2/+esm");
  if (minha !== sessao) return;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const achados = {};
  let limite = null;
  let falhas = 0;

  const terminar = () => {
    pararScan();
    if (navigator.vibrate) navigator.vibrate(80);
    aoLer([achados.ean, achados.dm].filter(Boolean));
  };

  const ciclo = async () => {
    if (minha !== sessao) return;
    let lidos = [];
    try {
      if (nativo) {
        const c = await nativo.detect(video);
        lidos = c.map((x) => ({ formato: x.format, texto: x.rawValue }));
      } else {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const r = await zx.readBarcodes(img, { formats: ["EAN-13", "DataMatrix"], tryHarder: true });
        lidos = r.map((x) => ({ formato: x.format, texto: x.text }));
      }
      falhas = 0;
    } catch (e) {
      console.error("Erro ao ler o quadro:", e);
      if (++falhas >= 10) { pararScan(); return aoErro(e); }
    }

    if (minha !== sessao) return;
    lidos.forEach((l) => { achados[/data.?matrix/i.test(l.formato) ? "dm" : "ean"] = l.texto; });

    if (achados.dm) return terminar();
    if (achados.ean && !limite) {
      limite = Date.now() + 5000;
      aoStatus("Código de barras lido. Procurando o código quadrado (validade e lote)...");
    }
    if (achados.ean && Date.now() > limite) return terminar();
    setTimeout(ciclo, 200);
  };
  ciclo();
}

function interpretarCodigo(bruto) {
  if (/^\d{13}$/.test(bruto)) return { gtin: "0" + bruto };
  const r = {};
  if (/^\(\d{2,4}\)/.test(bruto)) { // alguns leitores devolvem "(01)...(17)..."
    for (const [, ai, v] of bruto.matchAll(/\((\d{2,4})\)([^(]*)/g)) {
      if (ai === "01") r.gtin = v;
      if (ai === "10") r.lote = v;
      if (ai === "17") return Object.assign(r, interpretarCodigo("17" + v), { gtin: r.gtin, lote: r.lote });
    }
    return r;
  }
  let s = bruto.replace(/^\]d2/, "");
  while (s.length) {
    const ai = s.slice(0, 2);
    if (ai === "01") { r.gtin = s.slice(2, 16); s = s.slice(16); }
    else if (ai === "17") {
      const aa = 2000 + +s.slice(2, 4), mm = +s.slice(4, 6);
      let dd = +s.slice(6, 8);
      if (dd === 0) dd = new Date(aa, mm, 0).getDate(); // dia 00 = fim do mês
      r.validade = `${aa}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
      s = s.slice(8);
    } else if (ai === "10" || ai === "21") {
      const fim = s.indexOf("\x1D");
      const valor = fim === -1 ? s.slice(2) : s.slice(2, fim);
      if (ai === "10") r.lote = valor;
      s = fim === -1 ? "" : s.slice(fim + 1);
    } else break;
  }
  return r;
}
