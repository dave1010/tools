// V8 CPU profiles are sampled call trees. Attribute descendant samples to
// each caller → callee edge. No timings, source text or absolute paths leave
// this function. A sample can contribute to several edges in its stack.
export function traffic(profile, paths) {
  if (
    !Array.isArray(profile?.nodes) ||
    !profile.nodes.length ||
    profile.nodes.length > 150000
  ) {
    throw Error("Choose a V8 .cpuprofile with up to 150,000 nodes.");
  }
  const roots = new Set(Array.from(paths).filter((p) => !p.includes("/")));
  function match(url) {
    if (!url || typeof url !== "string" || url.length > 4096) return;
    let path;
    try {
      path = decodeURIComponent(
        new URL(url, "https://local.invalid/").pathname,
      );
    } catch {
      return;
    }
    if (path.includes("/node_modules/")) return;
    path = path.replace(/^\/+/, "");
    while (path.includes("/")) {
      if (paths.has(path)) return path;
      path = path.slice(path.indexOf("/") + 1);
    }
    if (roots.has(path)) return path;
  }
  const frames = new Map();
  for (const node of profile.nodes) {
    if (
      !Number.isSafeInteger(node?.id) ||
      frames.has(node.id) ||
      !Array.isArray(node.children ?? [])
    )
      throw Error("Invalid profile node.");
    frames.set(node.id, {
      path: match(node.callFrame?.url),
      count: 0,
      remaining: node.children?.length || 0,
    });
  }
  const leaves = [];
  for (const node of profile.nodes) {
    const parent = frames.get(node.id);
    for (const id of node.children || []) {
      const child = frames.get(id);
      if (!child || child.parent) throw Error("Invalid profile tree.");
      child.parent = parent;
    }
    if (!parent.remaining) leaves.push(parent);
    if (
      !Array.isArray(profile.samples) &&
      Number.isSafeInteger(node.hitCount) &&
      node.hitCount > 0
    )
      parent.count = node.hitCount;
  }
  if (Array.isArray(profile.samples)) {
    for (const id of profile.samples) {
      const frame = frames.get(id);
      if (frame) frame.count++;
    }
  }
  const edges = new Map();
  // Walk from the leaves towards the root without recursing over deep stacks.
  for (const frame of leaves) {
    const parent = frame.parent;
    if (!parent) continue;
    parent.count += frame.count;
    if (--parent.remaining === 0) leaves.push(parent);
    if (
      !frame.count ||
      !parent.path ||
      !frame.path ||
      parent.path === frame.path
    )
      continue;
    const key = parent.path + "\0" + frame.path;
    const edge = edges.get(key) ?? {
      from: parent.path,
      to: frame.path,
      samples: 0,
    };
    edge.samples += frame.count;
    edges.set(key, edge);
  }
  if (leaves.length !== frames.size) throw Error("Invalid profile tree.");
  if (!edges.size)
    throw Error(
      "No sampled calls between matching files. Check the repo and source paths.",
    );
  return [...edges.values()].sort((a, b) => b.samples - a.samples);
}
