export const limit = 1500;
export const analyzable = (f) =>
  /\.(?:[cm]?[jt]sx?|py|css|html?)$/i.test(f.path) && f.size <= 250000;
export const folder = (path) =>
  path.slice(0, path.lastIndexOf("/") + 1).replace(/\/$/, "") || "/";
export const fileName = (path) => path.split("/").pop();
export const kind = (path) =>
  fileName(path).split(".").pop().toLowerCase().slice(0, 12);
export const bytes = (n) =>
  n >= 1000000
    ? (n / 1000000).toFixed(1) + " MB"
    : n >= 1000
      ? (n / 1000).toFixed(1) + " kB"
      : n + " B";
const hash = /^[a-f0-9]{40}$/;
export function slug(input) {
  const repo = input
    .trim()
    .replace(/^https?:\/\/(?:www\.)?github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/i, "");
  if (
    !/^[\w-]+\/[\w.-]+$/.test(repo) ||
    repo.endsWith("/.") ||
    repo.endsWith("/..")
  )
    throw Error("Enter a public GitHub URL or owner/repo.");
  return repo;
}
export const safePath = (path) =>
  path.split("/").map(encodeURIComponent).join("/");
async function api(repo, endpoint, signal) {
  const r = await fetch(
    "https://api.github.com/repos/" + repo + "/" + endpoint,
    { signal },
  );
  if (!r.ok) {
    if (r.status === 403 || r.status === 429)
      throw Error("GitHub API limit. Retry later or open a saved city.");
    if (r.status === 404)
      throw Error("Repository unavailable. Check the public owner/repo.");
    throw Error(
      "GitHub returned " +
        r.status +
        ". Check that the repository has commits.",
    );
  }
  return r.json();
}
export async function commits(repo, start, count, signal) {
  const history = await api(
    repo,
    "commits?per_page=" + count + (start ? "&sha=" + start : ""),
    signal,
  );
  if (!history.length) throw Error("No commits found.");
  return {
    refs: history.map((x) => ({
      sha: x.sha,
      message: x.commit.message.split("\n")[0],
      date: x.commit.author.date,
      tree: x.commit.tree.sha,
    })),
    older: history.at(-1).parents[0]?.sha,
  };
}
export async function snapshot(repo, ref, signal) {
  const tree = await api(
    repo,
    "git/trees/" + ref.tree + "?recursive=1",
    signal,
  );
  const blobs = tree.tree.filter((x) => x.type === "blob");
  if (!blobs.length) throw Error("No files found in this commit.");
  return {
    ...ref,
    truncated: tree.truncated || blobs.length > limit,
    files: blobs
      .slice(0, limit)
      .map((x) => ({ path: x.path, size: x.size || 0, id: x.sha })),
  };
}
export async function source(repo, snap, f, signal) {
  if (!repo) return sampleCode(f);
  if (f.size > 250000) throw Error("Over 250 kB. View the file on GitHub.");
  const response = await fetch(
    "https://raw.githubusercontent.com/" +
      repo +
      "/" +
      snap.sha +
      "/" +
      safePath(f.path),
    { signal },
  );
  if (!response.ok) throw Error("Source unavailable. View on GitHub.");
  const text = await response.text();
  if (text.includes("\0")) throw Error("Binary file. View it on GitHub.");
  return text;
}
// Explicitly local static references only. Resolve against known file paths.
export function analyze(text, file, paths) {
  const refs = new Set();
  const resolve = (dots, spec) => {
    if (spec.startsWith("//")) return;
    spec = spec.split(/[?#]/, 1)[0];
    const parts =
      spec.startsWith("/") || folder(file.path) === "/"
        ? []
        : folder(file.path).split("/");
    for (let i = 1; i < dots; i++) parts.pop();
    for (const p of spec.split("/")) {
      if (p === "..") parts.pop();
      else if (p !== "." && p) parts.push(p);
    }
    const base = parts.join("/");
    for (const ext of [
      "",
      ".ts",
      ".tsx",
      ".js",
      ".jsx",
      ".mjs",
      ".py",
      ".css",
      "/index.ts",
      "/index.tsx",
      "/index.js",
      "/__init__.py",
    ]) {
      if (paths.has(base + ext)) {
        refs.add(base + ext);
        break;
      }
    }
  };
  if (kind(file.path) === "py") {
    for (const m of text.matchAll(/^\s*from\s+(\.+)([\w.]+)\s+import/gm))
      resolve(m[1].length, m[2].replaceAll(".", "/"));
  } else {
    for (const m of text.matchAll(
      /(?:\bfrom|\bimport|\brequire|@import)\s*\(?\s*['"]((?:\.{1,2})?\/[^'"]+)['"]/g,
    ))
      resolve(1, m[1]);
    if (/\.html?$/i.test(file.path)) {
      for (const m of text.matchAll(
        /<(?:script|link)\b[^>]*?\s(?:src|href)\s*=\s*['"]([^'"]+)['"]/gi,
      )) {
        if (!/^[a-z]+:/i.test(m[1])) resolve(1, m[1]);
      }
    }
  }
  return {
    imports: [...refs],
    branches: (
      text.match(/\b(if|else|elif|case|catch|except|for|while)\b|&&|\|\|/g) ||
      []
    ).length,
  };
}
export function calculate(snapshots, index) {
  const snap = snapshots[index];
  const paths = new Map(
    snap.files.map((f) => [
      f.path,
      {
        ...f,
        degree: f.imports?.length || 0,
        incoming: [],
        edits: 0,
        changed: [],
        cycle: false,
      },
    ]),
  );
  for (let i = 1; i <= index; i++) {
    const previous = new Map(snapshots[i - 1].files.map((f) => [f.path, f.id]));
    for (const file of snapshots[i].files) {
      const f = paths.get(file.path);
      if (f && previous.get(file.path) !== file.id) {
        f.edits++;
        f.changed.push(i);
      }
    }
  }
  for (const f of paths.values()) {
    f.imports = f.imports?.filter((p) => paths.has(p));
    for (const p of f.imports || []) paths.get(p).incoming.push(f.path);
  }
  // Tarjan components mark files in cycles in the scanned subgraph.
  let counter = 0;
  const stack = [];
  function visit(f) {
    f.order = f.low = ++counter;
    stack.push(f);
    f.active = true;
    for (const name of f.imports || []) {
      const next = paths.get(name);
      if (!next.order) {
        visit(next);
        f.low = Math.min(f.low, next.low);
      } else if (next.active) f.low = Math.min(f.low, next.order);
    }
    if (f.low === f.order) {
      const component = [];
      let member;
      do {
        member = stack.pop();
        member.active = false;
        component.push(member);
      } while (member !== f);
      if (component.length > 1 || f.imports?.includes(f.path))
        for (const node of component) node.cycle = true;
    }
  }
  for (const f of paths.values()) if (!f.order) visit(f);
  return paths;
}

const groups = {
  app: [
    "workspace",
    "menu",
    "session",
    "navigation",
    "editor",
    "modes",
    "settings",
    "commands",
    "updates",
    "theme",
    "layout",
    "routing",
    "tabs",
    "history",
    "shortcuts",
  ],
  data: [
    "store",
    "sync",
    "queries",
    "mutations",
    "cache",
    "connection",
    "queue",
    "tables",
    "models",
    "adapters",
    "tasks",
    "migrate",
    "types",
    "schema",
    "relations",
    "serialization",
    "preferences",
    "batch",
    "session",
  ],
  render: [
    "engine",
    "shaders",
    "particles",
    "lighting",
    "materials",
    "composer",
    "post",
    "fog",
    "geometry",
    "meshes",
    "vectors",
    "buffer",
    "texture",
    "shadows",
    "canvas",
    "animation",
    "timeline",
    "world",
    "sprites",
    "depth",
    "vertex",
    "lod",
    "occlusion",
    "graph",
  ],
  audio: [
    "mix",
    "wave",
    "effects",
    "tracks",
    "synth",
    "sample",
    "mixer",
    "output",
    "record",
    "meter",
    "gain",
    "delay",
    "reverb",
    "nodes",
    "stream",
    "volume",
  ],
  widgets: [
    "inspector",
    "sidebar",
    "toolbar",
    "dialog",
    "radio",
    "field",
    "button",
    "range",
    "tree",
    "zoom",
    "finder",
    "palette",
    "list",
    "card",
    "modal",
    "notice",
    "legend",
    "picker",
    "stats",
    "alert",
    "console",
    "tooltip",
  ],
  math: [
    "matrix",
    "random",
    "vector",
    "quaternion",
    "box",
    "ray",
    "color",
    "noise",
    "distance",
    "lerp",
    "easing",
    "angle",
    "plane",
    "sphere",
  ],
  io: [
    "exporter",
    "images",
    "video",
    "gltf",
    "svg",
    "json",
    "reader",
    "writer",
    "encoder",
    "decoder",
    "parse",
    "validator",
    "imports",
    "files",
    "drag",
    "drop",
  ],
  services: [
    "api",
    "clients",
    "upload",
    "response",
    "events",
    "timer",
    "routes",
    "log",
    "worker",
    "pool",
    "jobs",
    "cancel",
    "status",
    "retry",
    "metrics",
    "bridge",
    "storage",
  ],
};
const examples = Object.entries(groups).flatMap(([dir, list]) =>
  list.map((n) => dir + "/" + n + ".js"),
);
function sampleCode(f) {
  const idx = examples.indexOf(f.path);
  if (idx < 0) throw Error("Unknown example file.");
  const refs =
    idx === 0
      ? [1, 15, 34, 58, 74, 96, 110, 126]
      : idx === 1
        ? [0, 15]
        : [0, 1, 2]
            .slice(0, idx % 4)
            .map((k) => Math.floor((idx * (k + 1)) / 4));
  const imports = refs.map(
    (i) =>
      "import { transform as step" + i + ' } from "../' + examples[i] + '";',
  );
  const body = Array.from(
    { length: (Number(f.id) % 29) + 1 },
    (_, k) =>
      "  if (value < " + (k + 1) + ") value += " + ((idx + k) % 9) + ";",
  );
  return [
    "// Simulated module · " + f.path,
    ...imports,
    "",
    "export function transform(value) {",
    ...body,
    "  return value;",
    "}",
  ].join("\n");
}
export function demo() {
  const changes = [
    "First prototype",
    "Add toolbar",
    "Revise shaders",
    "Sync project data",
    "Adjust audio levels",
    "Introduce lighting",
    "Cache editor layout",
    "Update theme",
    "Rework timeline",
    "Draw active nodes",
    "Tune mixer",
    "Add command palette",
  ];
  const snapshots = changes.map((message, t) => {
    const files = examples.slice(0, examples.length - 11 + t).map((path, i) => {
      const period = (i % 7) + 2;
      const id = String(
        (((i * 47) % 29) + Math.floor((t + (i % 3)) / period) * 3) % 29,
      );
      const f = { path, id };
      f.size = sampleCode(f).length;
      return f;
    });
    const paths = new Set(files.map((f) => f.path));
    for (const f of files) Object.assign(f, analyze(sampleCode(f), f, paths));
    return {
      message,
      date: "2026-01-" + String(t + 1).padStart(2, "0"),
      files,
    };
  });
  return { snapshots, repo: null };
}
export function validate(project) {
  if (!project.repo) return demo();
  if (
    typeof project.repo !== "string" ||
    slug(project.repo) !== project.repo ||
    !Array.isArray(project.snapshots) ||
    !project.snapshots.length ||
    project.snapshots.length > 100 ||
    (project.older && !hash.test(project.older))
  )
    throw Error();
  for (const s of project.snapshots) {
    if (
      !hash.test(s.sha) ||
      typeof s.sha !== "string" ||
      typeof s.message !== "string" ||
      typeof s.date !== "string" ||
      !Array.isArray(s.files) ||
      !s.files.length ||
      s.files.length > limit
    )
      throw Error();
    const names = new Set();
    for (const f of s.files) {
      if (
        typeof f.path !== "string" ||
        !f.path ||
        f.path.length > 4096 ||
        names.has(f.path) ||
        f.path.split("/").some((part) => ["", ".", ".."].includes(part)) ||
        !Number.isSafeInteger(f.size) ||
        f.size < 0 ||
        !hash.test(f.id) ||
        (f.imports &&
          (!Array.isArray(f.imports) ||
            f.imports.some((p) => typeof p !== "string"))) ||
        (f.branches != null &&
          (!Number.isSafeInteger(f.branches) || f.branches < 0))
      )
        throw Error();
      names.add(f.path);
    }
  }
  return project;
}
