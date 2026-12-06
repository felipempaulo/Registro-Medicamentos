let stream = null;
let rodando = false;

function pararScan() {
  rodando = false;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}

// Abre a câmera e lê os códigos da caixa. Caixas têm dois: o de barras (só o GTIN)
// e o quadrado DataMatrix (GTIN + validade + lote). Se achar só o de barras, continua
// procurando o quadrado por alguns segundos antes de desistir.
async function iniciarScan(video, aoLer, aoStatus, aoErro) {
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  rodando = true;

  // Só usa o leitor nativo se ele ler os DOIS formatos; senão usa o zxing (WebAssembly)
  let nativo = null;
  if ("BarcodeDetector" in window) {
    const suportados = await BarcodeDetector.getSupportedFormats();
    if (["ean_13", "data_matrix"].every((f) => suportados.includes(f))) {
      nativo = new BarcodeDetector({ formats: ["ean_13", "data_matrix"] });
    }
  }
  const zx = nativo ? null : await import("https://cdn.jsdelivr.net/npm/zxing-wasm@2/+esm");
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
    if (!rodando) return;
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

// EAN-13 simples ou GS1 DataMatrix: (01) GTIN, (17) validade, (10) lote
function interpretarCodigo(bruto) {
  if (/^\d{13}$/.test(bruto)) return { gtin: "0" + bruto };
  const r = {};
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
