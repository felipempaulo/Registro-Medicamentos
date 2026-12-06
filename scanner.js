let stream = null;
let rodando = false;

function pararScan() {
  rodando = false;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}

async function iniciarScan(video, aoLer) {
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  rodando = true;

  const nativo = "BarcodeDetector" in window
    ? new BarcodeDetector({ formats: ["ean_13", "data_matrix"] })
    : null;
  const zx = nativo ? null : await import("https://cdn.jsdelivr.net/npm/zxing-wasm@2/+esm");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const ciclo = async () => {
    if (!rodando) return;
    let texto = null;
    try {
      if (nativo) {
        const codigos = await nativo.detect(video);
        texto = codigos[0] ? codigos[0].rawValue : null;
      } else {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const r = await zx.readBarcodes(img, { formats: ["EAN-13", "DataMatrix"], tryHarder: true });
        texto = r[0] ? r[0].text : null;
      }
    } catch (e) {}

    if (texto) {
      pararScan();
      if (navigator.vibrate) navigator.vibrate(80);
      return aoLer(texto);
    }
    setTimeout(ciclo, 200);
  };
  ciclo();
}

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
      if (dd === 0) dd = new Date(aa, mm, 0).getDate();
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
