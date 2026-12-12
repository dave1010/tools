import { bounds, distance } from "./geometry.js";
export function outline({ kind, p }) {
  if (kind !== "circle") return p;
  const radius = distance(...p);
  return Array.from({ length: 96 }, (_, i) => ({
    x: p[0].x + radius * Math.cos((i * Math.PI) / 48),
    y: p[0].y + radius * Math.sin((i * Math.PI) / 48),
  }));
}
const num = (n) => +n.toFixed(5);
export function drawing(objects, scale, format, thickness, annotate) {
  const profiles = objects.filter((o) => o.kind !== "measure");
  const measures = objects.filter((o) => o.kind === "measure");
  const rings = profiles.map(outline);
  const box = bounds(rings.flat());
  if (!rings.length || !(box.w && box.h))
    throw Error("Create a closed outline first.");
  const X = (x) => num((x - box.x) * scale),
    Y = (y) => num((box.h + box.y - y) * scale);
  const w = X(box.x + box.w),
    h = Y(box.y);
  const svgPoint = (p) => X(p.x) + " " + num((p.y - box.y) * scale);
  if (format === "svg") {
    const paths = profiles
      .map((o, i) => {
        if (o.kind !== "circle")
          return "M " + rings[i].map(svgPoint).join(" L ") + " Z";
        const [x, y] = svgPoint(o.p[0]).split(" ").map(Number);
        const r = num(distance(...o.p) * scale);
        return (
          "M " +
          num(x - r) +
          " " +
          y +
          " a " +
          r +
          " " +
          r +
          " 0 1 0 " +
          2 * r +
          " 0 a " +
          r +
          " " +
          r +
          " 0 1 0 " +
          -2 * r +
          " 0 Z"
        );
      })
      .join(" ");
    let labels = "",
      margin = 0;
    if (annotate) {
      const size = Math.max(w, h) / 32;
      margin = 3 * size;
      const line = (x, y, x2, y2, value) =>
        '<path stroke="#2563eb" stroke-width="' +
        size / 22 +
        '" d="M ' +
        x +
        " " +
        y +
        " L " +
        x2 +
        " " +
        y2 +
        '"/><text fill="#1d4ed8" text-anchor="middle" font-size="' +
        size +
        '" x="' +
        (x + x2) / 2 +
        '" y="' +
        ((y + y2) / 2 - size / 4) +
        '">' +
        value +
        " mm</text>";
      labels =
        line(0, -size, w, -size, w) +
        '<g transform="translate(' +
        -size +
        "," +
        h +
        ') rotate(-90)">' +
        line(0, 0, h, 0, h) +
        "</g>";
      for (const {
        p: [a, b],
      } of measures) {
        labels += line(
          X(a.x),
          h - Y(a.y),
          X(b.x),
          h - Y(b.y),
          num(distance(a, b) * scale),
        );
      }
    }
    const extra = annotate
      ? bounds([...rings.flat(), ...measures.flatMap((m) => m.p)])
      : box;
    const sw = extra.w * scale + margin * 2,
      sh = extra.h * scale + margin * 2;
    const origin = [X(extra.x) - margin, h - Y(extra.y) - margin];
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      sw +
      'mm" height="' +
      sh +
      'mm" viewBox="' +
      [...origin, sw, sh].join(" ") +
      '">\n<path d="' +
      paths +
      '" fill-rule="evenodd" fill="#21344a"/>\n' +
      labels +
      "\n</svg>"
    );
  }
  if (format === "dxf") {
    const codes = [
      0,
      "SECTION",
      2,
      "HEADER",
      9,
      "$ACADVER",
      1,
      "AC1015",
      9,
      "$INSUNITS",
      70,
      4,
      0,
      "ENDSEC",
      0,
      "SECTION",
      2,
      "ENTITIES",
    ];
    for (const { kind, p } of profiles) {
      const circle = kind === "circle";
      codes.push(
        0,
        circle ? "CIRCLE" : "LWPOLYLINE",
        100,
        "AcDbEntity",
        8,
        "0",
        100,
        circle ? "AcDbCircle" : "AcDbPolyline",
      );
      if (circle)
        codes.push(
          10,
          X(p[0].x),
          20,
          Y(p[0].y),
          40,
          num(scale * distance(...p)),
        );
      else {
        codes.push(90, p.length, 70, 1);
        for (const point of p) codes.push(10, X(point.x), 20, Y(point.y));
      }
    }
    codes.push(0, "ENDSEC", 0, "EOF", "");
    return codes.join("\r\n");
  }
  let index = 0;
  const paths = rings.map((r) => r.map(() => index++));
  const points = rings.flat().map((pt) => [X(pt.x), Y(pt.y)]);
  return (
    "// Photo to CAD · dimensions in mm\nthickness = " +
    thickness +
    ";\nlinear_extrude(height=thickness, convexity=10)\n  polygon(points=" +
    JSON.stringify(points) +
    ",\n    paths=" +
    JSON.stringify(paths) +
    ");\n"
  );
}
