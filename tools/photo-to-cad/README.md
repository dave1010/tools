---
title: Photo to CAD
description: Trace and measure flat parts from photographs
category: Measurement & Sensors
---

# Photo to CAD · Reverse Engineering Workbench

Turn a photograph of a flat object into an editable outline and a starting drawing for fabrication. Photos are processed locally and scaled to a maximum long edge of 2,000 pixels.

1. Open a photo, drop it onto the page, or paste an image. Use a contrasting plain background and place a ruler or a known rectangle on the same flat surface as the object.
2. For a straight overhead shot, click two points a known distance apart. Enter the distance in millimetres and apply. For oblique shots, choose **Perspective** and mark all four corners of a known rectangle clockwise from the top left. Enter its actual width and height and apply. This resamples the entire photo, replacing previous geometry. Undo restores it.
3. **Trace edges** extracts the largest connected silhouette and its interior cutouts. Adjust the brightness threshold or reverse the background for light parts. Tracing replaces earlier traced contours, retaining hand-drawn polygons, circles and measurements.
4. Pick any contour in **Edit**, drag handles or move the shape. Double-click an edge to insert a vertex. Alt-click a vertex to remove it. Resize a selection numerically. **Circle** uses a centre point and rim point. **Polygon** closes when you click the start point. **Measure** adds a two-point distance.
5. Save an editable JSON project with the current image, geometry and scale. Reopen it with the same file chooser.

## Exports

- SVG has physical millimetre dimensions with optional dimension annotations. Leave annotations off when cutting.
- DXF contains closed polylines and native circles, in millimetres.
- OpenSCAD extrudes the silhouette at the specified thickness, approximating drawn circles with 96 segments.

Use simple non-intersecting outlines. Nested profiles become holes. Eliminate duplicate or intersecting edges before exporting. Measurements are separate from fabrication geometry. Results are estimates affected by lens distortion, resolution, edge contrast and calibration. Verify against the physical part before manufacture. Perspective correction assumes a single plane and does not infer hidden geometry or thickness.

## Shortcuts

E edit · H pan · M measure · C circle · P polygon · S set scale · F fit · + and − zoom · Escape cancel · Delete remove · Ctrl/⌘ Z undo · Ctrl/⌘ Shift Z redo · Ctrl/⌘ S save. Shift-drag to pan while drawing.

For a circular hole, select its contour and choose **Replace with fitted circle**. The starting diameter is the average width and height. Edit the diameter for an exact value. A new trace replaces circles fitted from traced contours along with the contours themselves. The export preview shows the extruded shape using the current thickness.
