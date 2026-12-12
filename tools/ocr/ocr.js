import { $, report, download, photo } from "/tools/workbench.js";

const canvas = $("preview");
const ctx = canvas.getContext("2d");
const output = $("text");
const cdn = "https://cdn.jsdelivr.net/npm/";
const tesseract = cdn + "tesseract.js@6.0.1/dist/";
const pdfBase = cdn + "pdfjs-dist@4.4.168/build/";
const maxEdge = 2800;
let pdfTask;
let pdf;
let name;
let scan;

function updateOutput() {
  $("copy").disabled = $("save").disabled =
    output.readOnly || !output.value.trim();
  $("count").textContent = output.value.length.toLocaleString() + " characters";
}

function busy(value) {
  $("controls").disabled = $("clear").disabled = output.readOnly = value;
  $("cancel").hidden = !scan;
  $("progress").hidden = !value;
  $("progress").removeAttribute("value");
  updateOutput();
}

function clear() {
  pdfTask?.destroy().catch(console.error);
  pdfTask = pdf = null;
  name = "";
  canvas.hidden = true;
  canvas.width = canvas.height = 1;
  $("filename").textContent = output.value = $("file").value = "";
  $("range").hidden = $("start").disabled = true;
  $("intro").hidden = false;
  updateOutput();
  report("Choose a file to begin.");
}

function resize(width, height) {
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

async function renderPage(number) {
  const page = await pdf.getPage(number);
  try {
    const { width, height } = page.getViewport({ scale: 1 });
    const scale = Math.min(3, maxEdge / Math.max(width, height));
    const viewport = page.getViewport({ scale });
    resize(viewport.width, viewport.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
  } finally {
    page.cleanup();
  }
}

async function select(file) {
  if (!file || $("controls").disabled) return;
  clear();
  busy(true);
  report("Opening document…");
  try {
    name = file.name;
    if (file.type === "application/pdf" || /\.pdf$/i.test(name)) {
      const lib = await import(pdfBase + "pdf.min.mjs");
      lib.GlobalWorkerOptions.workerSrc = pdfBase + "pdf.worker.min.mjs";
      pdfTask = lib.getDocument({ data: await file.arrayBuffer() });
      pdf = await pdfTask.promise;
      $("first").max = $("last").max = $("last").value = pdf.numPages;
      $("first").value = 1;
      $("total").textContent = "of " + pdf.numPages;
      $("range").hidden = pdf.numPages === 1;
      await renderPage(1);
    } else {
      const image = await photo(file, maxEdge);
      resize(image.width, image.height);
      ctx.drawImage(image, 0, 0);
    }
    $("filename").textContent = name + " · Choose another file";
    $("intro").hidden = true;
    canvas.hidden = $("start").disabled = false;
    report(
      pdf
        ? "Previewing page 1. Choose the document language."
        : "Ready to extract text.",
    );
  } catch (error) {
    console.error(error);
    clear();
    report(
      error.name === "PasswordException"
        ? "Choose an unlocked PDF."
        : "Could not open the file. Check the format and your connection.",
    );
  } finally {
    busy(false);
  }
}

$("file").onchange = (event) => select(event.target.files[0]);
document.addEventListener("dragover", (event) => event.preventDefault());
document.addEventListener("drop", (event) => {
  event.preventDefault();
  select(event.dataTransfer.files[0]);
});
document.addEventListener("paste", (event) => {
  const file = event.clipboardData.files[0];
  if (file) {
    event.preventDefault();
    select(file);
  }
});

$("sample").onclick = () => {
  const sample = document.createElement("canvas");
  sample.width = 1100;
  sample.height = 350;
  const pen = sample.getContext("2d");
  pen.fillStyle = "white";
  pen.fillRect(0, 0, 1100, 350);
  pen.fillStyle = "#182e55";
  pen.font = "bold 54px sans-serif";
  pen.fillText("Field notes", 70, 95);
  pen.font = "44px sans-serif";
  pen.fillText("The first train leaves at 08:45.", 70, 185);
  pen.fillText("Meet on platform 3 by the clock.", 70, 260);
  $("language").value = "eng";
  sample.toBlob((blob) =>
    select(new File([blob], "field-notes.png", { type: "image/png" })),
  );
};

async function recognize() {
  const first = pdf ? $("first").valueAsNumber : 1;
  const last = pdf ? $("last").valueAsNumber : 1;
  if (
    !Number.isInteger(first) ||
    !Number.isInteger(last) ||
    first < 1 ||
    last < first ||
    last > (pdf?.numPages ?? 1)
  ) {
    report("Choose a valid page range.");
    return;
  }
  const controller = new AbortController();
  const { signal } = controller;
  scan = controller;
  busy(true);
  const progress = $("progress");
  const language = $("language").value;
  let worker;
  let page = first;
  let empty = 0;
  let timeout;
  // Terminating a Tesseract worker can leave its pending promise unresolved.
  const stopped = new Promise((_, reject) => {
    signal.onabort = () => reject(signal.reason);
  });
  try {
    report("Loading OCR engine and language data…");
    timeout = setTimeout(
      () => controller.abort(new Error("Load timeout")),
      120000,
    );
    const library = await Promise.race([
      import(tesseract + "tesseract.min.js"),
      stopped,
    ]);
    const api = library.default ?? window.Tesseract;
    const loading = api.createWorker(language, 1, {
      workerPath: tesseract + "worker.min.js",
      corePath: cdn + "tesseract.js-core@6.0.0",
      langPath: cdn + "@tesseract.js-data/" + language + "/4.0.0_best_int",
      errorHandler: (error) => controller.abort(new Error(String(error))),
      logger: ({ status, progress: fraction }) => {
        if (signal.aborted || status !== "recognizing text") return;
        progress.value = (page - first + fraction) / (last - first + 1);
      },
    });
    loading.then(
      (instance) => {
        if (signal.aborted) instance.terminate();
      },
      () => {},
    );
    worker = await Promise.race([loading, stopped]);
    clearTimeout(timeout);
    output.value = "";
    for (; page <= last; page++) {
      report(
        pdf ? "Reading page " + page + " of " + last + "…" : "Reading image…",
      );
      if (pdf) await renderPage(page);
      signal.throwIfAborted();
      const { data } = await Promise.race([worker.recognize(canvas), stopped]);
      const text = data.text.trim();
      if (!text) empty++;
      if (last > first)
        output.value +=
          (page > first ? "\n\n" : "") + "--- Page " + page + " ---\n";
      output.value += text;
      updateOutput();
    }
    if (empty === last - first + 1) {
      output.value = "";
      report("No text detected. Try a sharper image or another language.");
    } else {
      report(
        "Done. Review the text for mistakes." +
          (empty ? " Pages without text: " + empty + "." : ""),
      );
    }
  } catch (error) {
    if (error.name === "AbortError")
      report("Stopped. Completed pages are kept.");
    else {
      console.error(error);
      report(
        worker
          ? "Could not read this page. Try a smaller image."
          : "Could not load OCR. Check your connection and retry.",
      );
    }
  } finally {
    clearTimeout(timeout);
    worker?.terminate();
    scan = null;
    busy(false);
  }
}

$("start").onclick = recognize;
$("stop").onclick = () => scan?.abort();
$("clear").onclick = clear;
output.oninput = updateOutput;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    report("Text copied.");
  } catch {
    output.select();
    report("Text selected. Use your device’s copy command.");
  }
};
$("save").onclick = () =>
  download(
    new Blob([output.value], { type: "text/plain;charset=utf-8" }),
    (name?.replace(/\.[^.]+$/, "") || "ocr") + ".txt",
  );
