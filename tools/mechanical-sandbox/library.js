import { trackPath, railPart } from "./tracks.js";
import { gallery } from "./gallery.js";
import { example, assemble, wheel, radius } from "./mechanics.js";
import { render } from "./draw.js";

const $ = (id) => document.getElementById(id);
export const choices = Object.values(gallery).flat();
const byKey = new Map(choices.map((row) => [row[0], row]));
function read(key) {
  try {
    const rows = JSON.parse(localStorage.getItem("mechanics." + key));
    return rows.filter((id) => byKey.has(id));
  } catch {
    return [];
  }
}
function write(key, rows) {
  try {
    localStorage.setItem("mechanics." + key, JSON.stringify(rows));
  } catch {}
}
const stars = new Set(read("stars"));
let recent = read("recent");
export function showExample(name) {
  const row = byKey.get(name);
  $("example").textContent =
    row?.[1] || (name === "empty" ? "Blank workbench" : "My design");
  if (row) {
    recent = [name, ...recent.filter((k) => k !== name)].slice(0, 12);
    write("recent", recent);
  }
}
function preview(canvas) {
  const { model } = example(canvas.dataset.id);
  const sim = assemble(model);
  const bodies = model.parts
    .filter((p) => !p.a)
    .flatMap((p) => (railPart(p) ? trackPath(p) : [p]));
  const extent = (p) =>
    wheel(p) ? radius(p) + 16 : p.kind === "slider" ? 64 : 26;
  const range = (k) => [
    Math.min(...bodies.map((p) => p[k] - extent(p))),
    Math.max(...bodies.map((p) => p[k] + extent(p))),
  ];
  const [l, r] = range("x"),
    [t, b] = range("y");
  const view = {
    x: (l + r) / 2,
    y: (t + b) / 2,
    z: Math.min(206 / (r - l), 112 / (b - t)),
    w: 224,
    h: 128,
    dpr: 1.5,
  };
  render(canvas.getContext("2d"), { view, model, sim, rails: new Map() });
}
export function library(load) {
  const dialog = $("library"),
    cards = $("cards");
  for (const key of Object.keys(gallery))
    $("category").append(new Option(key, key));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          preview(entry.target);
        }
    },
    { root: cards, rootMargin: "100px" },
  );
  let filtered = [];
  function pick(id) {
    dialog.close();
    load(id);
  }
  function refresh() {
    const filter = $("category").value;
    const query = $("search").value.toLowerCase().trim();
    const rows =
      filter === "star"
        ? [...stars].map((k) => byKey.get(k))
        : filter === "recent"
          ? recent.map((k) => byKey.get(k))
          : gallery[filter] || choices;
    filtered = rows.filter((row) =>
      row.slice(1).join(" ").toLowerCase().includes(query),
    );
    observer.disconnect();
    cards.replaceChildren();
    cards.scrollTop = 0;
    $("random").disabled = !filtered.length;
    if (!filtered.length)
      cards.textContent =
        filter === "star"
          ? "Select a star to save an example here."
          : "No matching examples.";
    for (const [id, title, hint] of filtered) {
      const card = document.createElement("div");
      const button = document.createElement("button");
      button.className = "preview";
      button.title = hint;
      button.onclick = () => pick(id);
      const canvas = document.createElement("canvas");
      canvas.width = 336;
      canvas.height = 192;
      canvas.dataset.id = id;
      button.append(canvas, title);
      const star = document.createElement("button");
      star.className = "star";
      star.textContent = "★";
      star.setAttribute("aria-label", "Favourite " + title);
      star.setAttribute("aria-pressed", stars.has(id));
      star.onclick = () => {
        if (stars.has(id)) stars.delete(id);
        else stars.add(id);
        write("stars", [...stars]);
        star.setAttribute("aria-pressed", stars.has(id));
        if (filter === "star") refresh();
      };
      card.append(button, star);
      cards.append(card);
      observer.observe(canvas);
    }
  }
  $("browse").onclick = () => {
    dialog.showModal();
    refresh();
  };
  $("dismiss").onclick = () => dialog.close();
  $("search").oninput = $("category").onchange = refresh;
  $("random").onclick = () =>
    pick(filtered[Math.floor(Math.random() * filtered.length)][0]);
}
