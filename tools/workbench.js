export const $ = (id) => document.getElementById(id);
export const num = (id) => Number($(id).value);
export function report(message) {
  $("status").textContent = message;
}
export function live(render) {
  function update() {
    for (const output of document.querySelectorAll("output[for]"))
      output.value = $(output.htmlFor[0]).value;
    render();
  }
  document.querySelector("section").addEventListener("input", (e) => {
    if (e.target.type !== "file") update();
  });
  update();
}
export function download(blob, name) {
  if (!blob) return report("Export failed. Try a smaller size.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function png(name) {
  $("save").onclick = () =>
    $("view").toBlob((blob) => download(blob, name + ".png"));
}
export async function photo(file, limit = 1600) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}
export function sample(shift = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");
  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, "#477cca");
  sky.addColorStop(1, "#ffe4b8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 480);
  ctx.fillStyle = "#ffefaf";
  ctx.beginPath();
  ctx.arc(660 + shift, 166, 96, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = ["#ad96b1", "#847daa", "#566399", "#354776", "#15284a"][i];
    ctx.beginPath();
    ctx.moveTo(0, 480);
    for (let x = 0; x <= 960; x++)
      ctx.lineTo(
        x,
        230 +
          i * 48 +
          48 * Math.sin(x / 123 + i * 2) +
          14 * Math.sin(x / 34 + i),
      );
    ctx.lineTo(960, 480);
    ctx.fill();
  }
  return canvas;
}

export function bar(label, segments) {
  const row = document.createElement("div");
  row.textContent = label;
  const track = document.createElement("div");
  track.className =
    "flex rounded-lg overflow-hidden bg-gray-100 h-6 my-2";
  for (const [width, color] of segments) {
    const block = document.createElement("div");
    block.style.width = width + "%";
    block.style.background = color;
    track.append(block);
  }
  row.append(track);
  $("chart").append(row);
}
